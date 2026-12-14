import {
  getActivePolicy,
  readAimsStore,
  resetAimsStore,
  writeAimsStore,
} from "./aimsStore";
import { convertPctToGrade, computeAttendanceStatus } from "./academicRules";
import { isSupabaseConfigured, supabase } from "./supabaseClient";

export function getActiveTeacherPolicy() {
  return getActivePolicy(readAimsStore());
}

export function getGradeFromPercentage(pct) {
  const policy = getActiveTeacherPolicy();
  const res = convertPctToGrade(pct, policy);
  return { grade: res.grade, points: res.gradePoints };
}

export function getDaysSinceDate(dateStr) {
  if (!dateStr) return 0;
  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  return Math.floor((todayMidnight - target) / (1000 * 60 * 60 * 24));
}

export function isWithinEditWindow(dateStr) {
  const policy = getActiveTeacherPolicy();
  const windowDays = Number(policy.attendanceEditWindowDays ?? 7);
  return getDaysSinceDate(dateStr) <= windowDays;
}

export async function loadTeacherWorkspace(session = null) {
  const store = readAimsStore();
  const policy = getActivePolicy(store);

  const courseByCode = new Map(store.courses.map((c) => [c.code, c]));
  const studentById = new Map(store.students.map((s) => [s.id, s]));

  // Resolve logged-in teacher profile so teacher sees only assigned sections (TP-1)
  const teachers = store.teachers || [];
  let matchedTeacher = null;
  if (session) {
    const idLower = String(session.identifier || session.email || "").trim().toLowerCase();
    const nameLower = String(session.name || "").trim().toLowerCase();
    matchedTeacher =
      teachers.find((t) => session.teacherId && t.id === session.teacherId) ||
      teachers.find((t) => String(t.email || "").toLowerCase() === idLower) ||
      teachers.find((t) => String(t.name || "").toLowerCase() === nameLower) ||
      null;
  }

  const assignedRawSections = matchedTeacher
    ? store.sections.filter(
        (sec) =>
          sec.teacherId === matchedTeacher.id ||
          String(sec.teacherName || "").toLowerCase() === matchedTeacher.name.toLowerCase()
      )
    : session?.name
      ? store.sections.filter(
          (sec) =>
            String(sec.teacherName || "").toLowerCase() ===
            String(session.name).trim().toLowerCase()
        )
      : store.sections;

  const sections = assignedRawSections.map((sec) => {
    const course = courseByCode.get(sec.courseCode) || {};
    const enrolledStudents = store.enrollments
      .filter((enr) => enr.sectionId === sec.id && enr.status !== "dropped")
      .map((enr) => studentById.get(enr.studentId))
      .filter(Boolean);

    return {
      id: sec.id,
      courseCode: sec.courseCode,
      courseTitle: course.title || sec.courseCode,
      sectionName: sec.sectionName,
      term: sec.term,
      teacherName: sec.teacherName,
      creditHours: course.creditHours || 3,
      hasLab: Boolean(course.hasLab),
      plannedSessions: sec.plannedSessions || 20,
      students: enrolledStudents,
    };
  });

  const sectionIdSet = new Set(sections.map((s) => s.id));

  return {
    mode: isSupabaseConfigured() && supabase ? "supabase" : "local-demo",
    policy,
    teacher: matchedTeacher,
    sections,
    attendanceSessions: (store.attendanceSessions || []).filter((s) =>
      sectionIdSet.has(s.sectionId)
    ),
    assessments: (store.assessments || []).filter((a) => sectionIdSet.has(a.sectionId)),
  };
}

export async function saveAttendanceSession({
  section,
  sessionDate,
  sessionType,
  records,
  enteredBy,
  editingSessionId = null,
}) {
  if (!section || !sessionDate || !sessionType) {
    return { ok: false, error: "Please select a section, date, and session type." };
  }

  const store = readAimsStore();
  const policy = getActivePolicy(store);
  const windowDays = Number(policy.attendanceEditWindowDays ?? 7);

  if (editingSessionId && getDaysSinceDate(sessionDate) > windowDays) {
    return {
      ok: false,
      error: `Attendance edits are locked after ${windowDays} days per active policy.`,
    };
  }

  const duplicate = (store.attendanceSessions || []).find(
    (s) =>
      s.sectionId === section.id &&
      s.sessionDate === sessionDate &&
      s.sessionType === sessionType &&
      s.id !== editingSessionId
  );

  if (duplicate) {
    return {
      ok: false,
      duplicateSession: duplicate,
      error: `Attendance for ${section.courseCode} (${section.sectionName}) on ${sessionDate} (${sessionType}) already exists.`,
    };
  }

  const nowIso = new Date().toISOString();

  let updatedSessions;
  if (editingSessionId) {
    updatedSessions = (store.attendanceSessions || []).map((s) =>
      s.id === editingSessionId
        ? {
            ...s,
            sessionDate,
            sessionType,
            records: { ...records },
            enteredBy,
            updatedAt: nowIso,
          }
        : s
    );
  } else {
    const newSession = {
      id: `att-${Date.now()}`,
      sectionId: section.id,
      sessionDate,
      sessionType,
      records: { ...records },
      enteredBy,
      updatedAt: nowIso,
    };
    updatedSessions = [newSession, ...(store.attendanceSessions || [])];
  }

  writeAimsStore({ ...store, attendanceSessions: updatedSessions });
  return { ok: true, sessions: updatedSessions };
}

export async function saveAssessmentAndMarks({
  section,
  assessmentId = null,
  type,
  title,
  totalMarks,
  weight,
  assessmentDate,
  marksByStudent,
  enteredBy,
}) {
  const cleanTitle = (title || "").trim();
  const parsedTotal = Number(totalMarks);
  const parsedWeight = Number(weight);

  if (!section) return { ok: false, error: "Please select a section." };
  if (!cleanTitle) return { ok: false, error: "Assessment title is required." };
  if (Number.isNaN(parsedTotal) || parsedTotal <= 0) {
    return { ok: false, error: "Total marks must be greater than 0." };
  }
  if (Number.isNaN(parsedWeight) || parsedWeight <= 0 || parsedWeight > 100) {
    return { ok: false, error: "Weightage must be between 0.1% and 100%." };
  }

  const store = readAimsStore();

  const otherWeight = (store.assessments || [])
    .filter((a) => a.sectionId === section.id && a.id !== assessmentId)
    .reduce((sum, a) => sum + Number(a.weight || 0), 0);

  if (otherWeight + parsedWeight > 100) {
    const remaining = Math.max(0, 100 - otherWeight);
    return {
      ok: false,
      error: `Total assessment weight for ${section.courseCode} (${section.sectionName}) cannot exceed 100%. Remaining available weight: ${remaining}%.`,
    };
  }

  const validatedMarks = {};
  for (const stu of section.students) {
    const raw = marksByStudent[stu.id];
    if (raw === "" || raw === undefined || raw === null) {
      return { ok: false, error: `Please enter marks for ${stu.name} (${stu.regNo}).` };
    }
    const num = Number(raw);
    if (Number.isNaN(num) || num < 0 || num > parsedTotal) {
      return {
        ok: false,
        error: `Invalid marks for ${stu.name}: must be between 0 and ${parsedTotal}.`,
      };
    }
    validatedMarks[stu.id] = num;
  }

  const nowIso = new Date().toISOString();
  let updatedAssessments;

  if (assessmentId) {
    updatedAssessments = (store.assessments || []).map((a) =>
      a.id === assessmentId
        ? {
            ...a,
            type,
            title: cleanTitle,
            totalMarks: parsedTotal,
            weight: parsedWeight,
            assessmentDate,
            marks: validatedMarks,
            enteredBy,
            updatedAt: nowIso,
          }
        : a
    );
  } else {
    const newAssessment = {
      id: `asm-${Date.now()}`,
      sectionId: section.id,
      type,
      title: cleanTitle,
      totalMarks: parsedTotal,
      weight: parsedWeight,
      assessmentDate,
      marks: validatedMarks,
      enteredBy,
      updatedAt: nowIso,
    };
    updatedAssessments = [newAssessment, ...(store.assessments || [])];
  }

  writeAimsStore({ ...store, assessments: updatedAssessments });
  return { ok: true, assessments: updatedAssessments };
}

export function computeStudentAttendanceSummary(studentId, sectionSessions, plannedSessions = 20) {
  const policy = getActiveTeacherPolicy();
  let held = 0;
  let attended = 0;

  sectionSessions.forEach((session) => {
    const status = session.records?.[studentId];
    if (status === "Present" || status === "Absent") {
      held += 1;
      if (status === "Present") attended += 1;
    }
  });

  if (held === 0) {
    return { held: 0, attended: 0, pct: 100, statusLabel: "No Sessions" };
  }

  const res = computeAttendanceStatus({
    attended,
    held,
    planned: plannedSessions,
    threshold: policy.classAttendanceThreshold ?? 80,
    warningMargin: policy.warningAbsencesMargin ?? 2,
  });

  return {
    held: res.held,
    attended: res.attended,
    pct: res.pct,
    statusLabel: res.status,
  };
}

export function resetTeacherDemoData() {
  return resetAimsStore();
}
