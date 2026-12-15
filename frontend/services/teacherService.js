import { apiRequest } from "./apiClient";

export function getGradeFromPercentage(pct, policy) {
  const numeric = Number(pct);
  if (Number.isNaN(numeric)) return { grade: "-", points: 0 };
  const scale = [...(policy?.gradeScale || [])].sort(
    (a, b) => Number(b.minPct) - Number(a.minPct)
  );
  const match = scale.find((entry) => numeric >= Number(entry.minPct));
  return match
    ? { grade: match.grade, points: Number(match.gradePoints) }
    : { grade: "F", points: 0 };
}

export function getDaysSinceDate(dateStr) {
  if (!dateStr) return 0;
  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  return Math.floor((todayMidnight - target) / (1000 * 60 * 60 * 24));
}

export function isWithinEditWindow(dateStr, policy) {
  const windowDays = Number(policy?.attendanceEditWindowDays ?? 7);
  return getDaysSinceDate(dateStr) <= windowDays;
}

export function computeStudentAttendanceSummary(
  studentId,
  sectionSessions,
  plannedSessions = 20,
  policy = null
) {
  let held = 0;
  let attended = 0;

  (sectionSessions || []).forEach((session) => {
    const status = session.records?.[studentId];
    if (status === "Present" || status === "Absent") {
      held += 1;
      if (status === "Present") attended += 1;
    }
  });

  if (held === 0) {
    return { held: 0, attended: 0, pct: 100, statusLabel: "No Sessions" };
  }

  const pct = Number(((100 * attended) / held).toFixed(1));
  const threshold = Number(policy?.classAttendanceThreshold ?? 80);
  const minReq = Math.ceil((threshold * Math.max(1, Number(plannedSessions) || 20)) / 100);
  const maxAbs = Math.max(0, (Number(plannedSessions) || 20) - minReq);
  const allowed = maxAbs - (held - attended);
  const margin = Number(policy?.warningAbsencesMargin ?? 2);

  let statusLabel = "Safe";
  if (allowed < 0) statusLabel = "Short";
  else if (allowed === 0) statusLabel = "At Risk";
  else if (allowed <= margin) statusLabel = "Warning";

  return { held, attended, pct, statusLabel };
}

export async function loadTeacherWorkspace() {
  return apiRequest("/api/teacher/workspace");
}

export async function saveAttendanceSession({
  section,
  sessionDate,
  sessionType,
  records,
  editingSessionId = null,
}) {
  try {
    const workspace = await apiRequest("/api/teacher/attendance", {
      method: "POST",
      body: {
        sectionId: section.id,
        sessionDate,
        sessionType,
        records,
        editingSessionId,
      },
    });
    return { ok: true, workspace, sessions: workspace.attendanceSessions };
  } catch (err) {
    return { ok: false, error: err.message };
  }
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
}) {
  const numericMarks = {};
  for (const stu of section.students || []) {
    const raw = marksByStudent[stu.id];
    if (raw === "" || raw === undefined || raw === null) {
      return { ok: false, error: `Please enter marks for ${stu.name} (${stu.regNo}).` };
    }
    const num = Number(raw);
    if (Number.isNaN(num)) {
      return { ok: false, error: `Invalid marks for ${stu.name}.` };
    }
    numericMarks[stu.id] = num;
  }

  try {
    const workspace = await apiRequest("/api/teacher/assessments", {
      method: "POST",
      body: {
        sectionId: section.id,
        assessmentId,
        type,
        title,
        totalMarks: Number(totalMarks),
        weight: Number(weight),
        assessmentDate,
        marksByStudent: numericMarks,
      },
    });
    return { ok: true, workspace, assessments: workspace.assessments };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}
