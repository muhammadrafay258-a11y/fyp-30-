import {
  COMSATS_DEFAULT_POLICY,
  getActivePolicy,
  readAimsStore,
  resetAimsStore,
  writeAimsStore,
} from "./aimsStore";
import {
  computeAttendanceStatus,
  computeCGPA,
  computeRequiredProbationGPA,
  computeSemesterGPA,
  convertPctToGrade,
  getMaxGradePoints,
} from "./academicRules";

// ---------------- POLICY SETTINGS (PS-1 to PS-7) ----------------

export function validatePolicyConfig(policyDraft) {
  const classThr = Number(policyDraft.classAttendanceThreshold);
  const labThr = Number(policyDraft.labAttendanceThreshold);
  const margin = Number(policyDraft.warningAbsencesMargin);
  const editWin = Number(policyDraft.attendanceEditWindowDays);
  const probCgpa = Number(policyDraft.probationCgpa);

  if (Number.isNaN(classThr) || classThr < 1 || classThr > 100) {
    return "Class attendance threshold must be between 1% and 100%.";
  }
  if (Number.isNaN(labThr) || labThr < 1 || labThr > 100) {
    return "Lab attendance threshold must be between 1% and 100%.";
  }
  if (Number.isNaN(margin) || margin < 0 || margin > 15) {
    return "Warning absences margin must be between 0 and 15.";
  }
  if (Number.isNaN(editWin) || editWin < 1 || editWin > 60) {
    return "Attendance edit window must be between 1 and 60 days.";
  }
  if (Number.isNaN(probCgpa) || probCgpa < 0 || probCgpa > 4) {
    return "Probation CGPA cutoff must be between 0.00 and 4.00.";
  }

  const scale = policyDraft.gradeScale || [];
  if (scale.length === 0) {
    return "Grading scale must contain at least one grade entry.";
  }

  const seenGrades = new Set();
  const seenMinPcts = new Set();

  for (const row of scale) {
    const label = String(row.grade || "").trim();
    const minPct = Number(row.minPct);
    const gp = Number(row.gradePoints);

    if (!label) return "Every grading scale row must have a grade label.";
    if (seenGrades.has(label.toUpperCase())) {
      return `Duplicate grade "${label}" in grading scale.`;
    }
    seenGrades.add(label.toUpperCase());

    if (Number.isNaN(minPct) || minPct < 0 || minPct > 100) {
      return `Invalid min percentage for grade ${label} (must be 0–100).`;
    }
    if (seenMinPcts.has(minPct)) {
      return `Overlapping minimum percentage ${minPct}% in grading scale.`;
    }
    seenMinPcts.add(minPct);

    if (Number.isNaN(gp) || gp < 0 || gp > 4) {
      return `Invalid grade points for grade ${label} (must be 0.00–4.00).`;
    }
  }

  return null;
}

export function savePolicyChanges(updatedPolicy, adminName = "AIMS Administrator") {
  const err = validatePolicyConfig(updatedPolicy);
  if (err) return { ok: false, error: err };

  const store = readAimsStore();
  const prevPolicy = store.policies.find((p) => p.id === updatedPolicy.id) || getActivePolicy(store);

  const normalizedScale = [...updatedPolicy.gradeScale]
    .map((r) => ({
      minPct: Number(r.minPct),
      grade: String(r.grade).trim(),
      gradePoints: Number(r.gradePoints),
    }))
    .sort((a, b) => b.minPct - a.minPct);

  const cleanPolicy = {
    ...updatedPolicy,
    classAttendanceThreshold: Number(updatedPolicy.classAttendanceThreshold),
    labAttendanceThreshold: Number(updatedPolicy.labAttendanceThreshold),
    warningAbsencesMargin: Number(updatedPolicy.warningAbsencesMargin),
    attendanceEditWindowDays: Number(updatedPolicy.attendanceEditWindowDays),
    probationCgpa: Number(updatedPolicy.probationCgpa),
    probationAlertMargin: Number(updatedPolicy.probationAlertMargin || 0.25),
    gradeScale: normalizedScale,
  };

  const logs = [...(store.policyLogs || [])];
  const nowIso = new Date().toISOString();

  const trackedFields = [
    ["classAttendanceThreshold", "Class Attendance %"],
    ["labAttendanceThreshold", "Lab Attendance %"],
    ["warningAbsencesMargin", "Warning Absences Margin"],
    ["attendanceEditWindowDays", "Attendance Edit Window (Days)"],
    ["probationCgpa", "Probation CGPA Cutoff"],
  ];

  trackedFields.forEach(([key, label]) => {
    if (String(prevPolicy[key]) !== String(cleanPolicy[key])) {
      logs.unshift({
        id: `plog-${Date.now()}-${key}`,
        changedBy: adminName,
        changedAt: nowIso,
        field: `${cleanPolicy.name} · ${label}`,
        oldValue: String(prevPolicy[key]),
        newValue: String(cleanPolicy[key]),
      });
    }
  });

  if (JSON.stringify(prevPolicy.gradeScale) !== JSON.stringify(cleanPolicy.gradeScale)) {
    logs.unshift({
      id: `plog-${Date.now()}-scale`,
      changedBy: adminName,
      changedAt: nowIso,
      field: `${cleanPolicy.name} · Grading Scale`,
      oldValue: `${prevPolicy.gradeScale.length} tiers`,
      newValue: `${cleanPolicy.gradeScale.length} tiers updated`,
    });
  }

  const nextPolicies = store.policies.map((p) => (p.id === cleanPolicy.id ? cleanPolicy : p));
  const nextStore = {
    ...store,
    policies: nextPolicies,
    activePolicyId: cleanPolicy.id,
    policyLogs: logs.slice(0, 50),
  };

  writeAimsStore(nextStore);
  return { ok: true, store: nextStore };
}

export function activatePolicyPreset(policyId, adminName = "AIMS Administrator") {
  const store = readAimsStore();
  const target = store.policies.find((p) => p.id === policyId);
  if (!target) return { ok: false, error: "Preset not found." };

  const prev = getActivePolicy(store);
  const logs = [...(store.policyLogs || [])];
  if (prev.id !== target.id) {
    logs.unshift({
      id: `plog-${Date.now()}-preset`,
      changedBy: adminName,
      changedAt: new Date().toISOString(),
      field: "Active Policy Preset",
      oldValue: prev.name,
      newValue: target.name,
    });
  }

  const nextStore = {
    ...store,
    activePolicyId: target.id,
    policyLogs: logs.slice(0, 50),
  };
  writeAimsStore(nextStore);
  return { ok: true, store: nextStore };
}

export function createPolicyPreset(name, basePolicy, adminName = "AIMS Administrator") {
  const cleanName = String(name || "").trim();
  if (!cleanName) return { ok: false, error: "Please enter a name for the new preset." };

  const store = readAimsStore();
  const newPreset = {
    ...(basePolicy || COMSATS_DEFAULT_POLICY),
    id: `policy-${Date.now()}`,
    name: cleanName,
    isDefault: false,
  };

  const logs = [
    {
      id: `plog-${Date.now()}-create`,
      changedBy: adminName,
      changedAt: new Date().toISOString(),
      field: "Created Policy Preset",
      oldValue: "-",
      newValue: cleanName,
    },
    ...(store.policyLogs || []),
  ];

  const nextStore = {
    ...store,
    policies: [...store.policies, newPreset],
    activePolicyId: newPreset.id,
    policyLogs: logs.slice(0, 50),
  };
  writeAimsStore(nextStore);
  return { ok: true, store: nextStore, preset: newPreset };
}

// ---------------- PREREQUISITE MAP (PS-4) ----------------

function createsCycle(prerequisites, courseCode, prereqCode) {
  // Adding edge: courseCode requires prereqCode.
  // Cycle exists if courseCode is already reachable as a prerequisite of prereqCode.
  const queue = [prereqCode];
  const visited = new Set();
  while (queue.length > 0) {
    const curr = queue.shift();
    if (curr === courseCode) return true;
    if (visited.has(curr)) continue;
    visited.add(curr);
    prerequisites
      .filter((e) => e.courseCode === curr)
      .forEach((e) => queue.push(e.prereqCode));
  }
  return false;
}

export function addPrerequisiteRule(courseCode, prereqCode, adminName = "AIMS Administrator") {
  const cCode = String(courseCode || "").trim().toUpperCase();
  const pCode = String(prereqCode || "").trim().toUpperCase();

  if (!cCode || !pCode) return { ok: false, error: "Select both course and prerequisite." };
  if (cCode === pCode) return { ok: false, error: "A course cannot be its own prerequisite." };

  const store = readAimsStore();
  const exists = store.prerequisites.some(
    (e) => e.courseCode === cCode && e.prereqCode === pCode
  );
  if (exists) return { ok: false, error: `${pCode} is already a prerequisite for ${cCode}.` };

  if (createsCycle(store.prerequisites, cCode, pCode)) {
    return {
      ok: false,
      error: `Adding ${pCode} → ${cCode} creates a circular prerequisite loop.`,
    };
  }

  const nextPrereqs = [
    ...store.prerequisites,
    { id: `pr-${Date.now()}`, courseCode: cCode, prereqCode: pCode },
  ];

  const logs = [
    {
      id: `plog-${Date.now()}-prereq`,
      changedBy: adminName,
      changedAt: new Date().toISOString(),
      field: "Prerequisite Added",
      oldValue: "-",
      newValue: `${cCode} requires ${pCode}`,
    },
    ...(store.policyLogs || []),
  ];

  const nextStore = { ...store, prerequisites: nextPrereqs, policyLogs: logs.slice(0, 50) };
  writeAimsStore(nextStore);
  return { ok: true, store: nextStore };
}

export function removePrerequisiteRule(ruleId, adminName = "AIMS Administrator") {
  const store = readAimsStore();
  const target = store.prerequisites.find((e) => e.id === ruleId);
  if (!target) return { ok: false, error: "Prerequisite rule not found." };

  const nextPrereqs = store.prerequisites.filter((e) => e.id !== ruleId);
  const logs = [
    {
      id: `plog-${Date.now()}-prereq-rm`,
      changedBy: adminName,
      changedAt: new Date().toISOString(),
      field: "Prerequisite Removed",
      oldValue: `${target.courseCode} requires ${target.prereqCode}`,
      newValue: "-",
    },
    ...(store.policyLogs || []),
  ];

  const nextStore = { ...store, prerequisites: nextPrereqs, policyLogs: logs.slice(0, 50) };
  writeAimsStore(nextStore);
  return { ok: true, store: nextStore };
}

// ---------------- CSV IMPORT & VALIDATION (DI-1 to DI-6) ----------------

export const CSV_SCHEMAS = {
  students: {
    label: "Students",
    requiredHeaders: ["reg_no", "name", "email", "program", "semester"],
    sampleCsv:
      "reg_no,name,email,program,semester\n" +
      "CIIT/FA24-BSE-088/WAH,Zara Tariq,zara@cuiwah.edu.pk,BS Software Engineering,4\n" +
      "CIIT/FA24-BSE-091/WAH,Usman Ali,usman@cuiwah.edu.pk,BS Software Engineering,4",
  },
  courses: {
    label: "Courses",
    requiredHeaders: ["code", "title", "credit_hours", "has_lab"],
    sampleCsv:
      "code,title,credit_hours,has_lab\n" +
      "CSC350,Operating Systems,4,true\n" +
      "SEN320,Software Quality Engineering,3,false",
  },
  sections: {
    label: "Sections",
    requiredHeaders: ["course_code", "section_name", "term", "teacher_name", "planned_sessions"],
    sampleCsv:
      "course_code,section_name,term,teacher_name,planned_sessions\n" +
      "CSC271,BSE-5A,Fall 2026,Laraib Saeed,24\n" +
      "CSC312,BSE-6A,Fall 2026,Laraib Saeed,20",
  },
  enrollments: {
    label: "Enrollments",
    requiredHeaders: ["reg_no", "course_code", "section_name", "term", "status"],
    sampleCsv:
      "reg_no,course_code,section_name,term,status\n" +
      "CIIT/FA23-BSE-048/WAH,CSC271,BSE-5A,Fall 2026,enrolled\n" +
      "CIIT/FA23-BSE-075/WAH,CSC271,BSE-5A,Fall 2026,enrolled",
  },
  past_results: {
    label: "Past Completed Results",
    requiredHeaders: ["reg_no", "term", "course_code", "grade", "status"],
    sampleCsv:
      "reg_no,term,course_code,grade,status\n" +
      "CIIT/FA23-BSE-048/WAH,Fall 2025,SEN210,A,completed\n" +
      "CIIT/FA24-BSE-027/WAH,Fall 2025,CSC241,D+,completed",
  },
};

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function validateCsvImport(dataType, csvText) {
  const schema = CSV_SCHEMAS[dataType];
  if (!schema) {
    return { ok: false, error: "Unsupported import type." };
  }

  const lines = String(csvText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      ok: false,
      error: "CSV must include a header row and at least one data row.",
    };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const missingHeaders = schema.requiredHeaders.filter((req) => !headers.includes(req));

  if (missingHeaders.length > 0) {
    return {
      ok: false,
      error: `Missing required CSV column(s): ${missingHeaders.join(", ")}. Expected: ${schema.requiredHeaders.join(", ")}.`,
    };
  }

  const store = readAimsStore();
  const knownCourses = new Set(store.courses.map((c) => c.code.toUpperCase()));
  const knownStudents = new Set(store.students.map((s) => s.regNo.toUpperCase()));
  const knownSections = new Set(
    store.sections.map(
      (sec) => `${sec.courseCode.toUpperCase()}__${sec.sectionName.toUpperCase()}__${sec.term.toUpperCase()}`
    )
  );
  const validGrades = new Set(getActivePolicy(store).gradeScale.map((g) => g.grade.toUpperCase()));

  const seenKeys = new Set();
  const rows = [];

  for (let idx = 1; idx < lines.length; idx += 1) {
    const values = parseCsvLine(lines[idx]);
    const rowObj = {};
    headers.forEach((h, colIdx) => {
      rowObj[h] = values[colIdx] ?? "";
    });

    const errors = [];
    let naturalKey = "";

    if (dataType === "students") {
      const regNo = rowObj.reg_no?.toUpperCase();
      const sem = Number(rowObj.semester);
      if (!regNo) errors.push("reg_no is required");
      if (!rowObj.name) errors.push("name is required");
      if (!rowObj.email || !rowObj.email.includes("@")) errors.push("valid email is required");
      if (Number.isNaN(sem) || sem < 1 || sem > 12) errors.push("semester must be 1–12");
      naturalKey = regNo;
    } else if (dataType === "courses") {
      const code = rowObj.code?.toUpperCase();
      const ch = Number(rowObj.credit_hours);
      if (!code) errors.push("code is required");
      if (!rowObj.title) errors.push("title is required");
      if (Number.isNaN(ch) || ch < 1 || ch > 6) errors.push("credit_hours must be 1–6");
      naturalKey = code;
    } else if (dataType === "sections") {
      const cCode = rowObj.course_code?.toUpperCase();
      const sName = rowObj.section_name?.toUpperCase();
      const term = rowObj.term?.toUpperCase();
      const planned = Number(rowObj.planned_sessions);
      if (!cCode || !knownCourses.has(cCode)) errors.push(`unknown course_code "${rowObj.course_code}"`);
      if (!sName) errors.push("section_name is required");
      if (!term) errors.push("term is required");
      if (!rowObj.teacher_name) errors.push("teacher_name is required");
      if (Number.isNaN(planned) || planned < 1) errors.push("planned_sessions must be >= 1");
      naturalKey = `${cCode}__${sName}__${term}`;
    } else if (dataType === "enrollments") {
      const regNo = rowObj.reg_no?.toUpperCase();
      const cCode = rowObj.course_code?.toUpperCase();
      const sName = rowObj.section_name?.toUpperCase();
      const term = rowObj.term?.toUpperCase();
      const secKey = `${cCode}__${sName}__${term}`;
      if (!regNo || !knownStudents.has(regNo)) errors.push(`unknown student "${rowObj.reg_no}"`);
      if (!knownSections.has(secKey)) {
        errors.push(`unknown section ${rowObj.course_code} ${rowObj.section_name} (${rowObj.term})`);
      }
      if (!["enrolled", "dropped", "completed"].includes((rowObj.status || "").toLowerCase())) {
        errors.push("status must be enrolled, dropped, or completed");
      }
      naturalKey = `${regNo}__${secKey}`;
    } else if (dataType === "past_results") {
      const regNo = rowObj.reg_no?.toUpperCase();
      const cCode = rowObj.course_code?.toUpperCase();
      const term = rowObj.term?.toUpperCase();
      const grade = rowObj.grade?.toUpperCase();
      const status = (rowObj.status || "").toLowerCase();
      if (!regNo || !knownStudents.has(regNo)) errors.push(`unknown student "${rowObj.reg_no}"`);
      if (!cCode || !knownCourses.has(cCode)) errors.push(`unknown course "${rowObj.course_code}"`);
      if (!term) errors.push("term is required");
      if (status === "completed" && !validGrades.has(grade)) {
        errors.push(`grade "${rowObj.grade}" not in active grading scale`);
      }
      if (!["completed", "incomplete", "withdrawn"].includes(status)) {
        errors.push("status must be completed, incomplete, or withdrawn");
      }
      naturalKey = `${regNo}__${term}__${cCode}`;
    }

    if (naturalKey && seenKeys.has(naturalKey)) {
      errors.push("duplicate row in file");
    }
    if (naturalKey) seenKeys.add(naturalKey);

    rows.push({
      rowNumber: idx + 1,
      raw: rowObj,
      valid: errors.length === 0,
      errors,
    });
  }

  return {
    ok: true,
    rows,
    validCount: rows.filter((r) => r.valid).length,
    errorCount: rows.filter((r) => !r.valid).length,
  };
}

export function commitCsvImport(dataType, fileName, validatedRows, adminName = "AIMS Administrator") {
  const validRows = (validatedRows || []).filter((r) => r.valid);
  const failedCount = (validatedRows || []).length - validRows.length;

  if (validRows.length === 0) {
    return { ok: false, error: "No valid rows to import." };
  }

  const store = readAimsStore();
  let nextStore = { ...store };

  if (dataType === "students") {
    const list = [...store.students];
    validRows.forEach(({ raw }) => {
      const regNo = raw.reg_no.trim().toUpperCase();
      const idx = list.findIndex((s) => s.regNo.toUpperCase() === regNo);
      const program = raw.program.trim();
      const semester = Number(raw.semester);
      const inferredDept =
        raw.department?.trim() ||
        (program.toLowerCase().includes("computer science")
          ? "Computer Science"
          : program.toLowerCase().includes("software")
            ? "Software Engineering"
            : program);
      const inferredClass =
        raw.class_name?.trim() ||
        `${program.toLowerCase().includes("computer") ? "BCS" : "BSE"}-${semester}A`;

      const record = {
        id: idx >= 0 ? list[idx].id : `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        regNo,
        name: raw.name.trim(),
        email: raw.email.trim(),
        department: inferredDept,
        program,
        className: inferredClass,
        semester,
      };
      if (idx >= 0) list[idx] = record;
      else list.push(record);
    });
    nextStore.students = list;
  } else if (dataType === "courses") {
    const list = [...store.courses];
    validRows.forEach(({ raw }) => {
      const code = raw.code.trim().toUpperCase();
      const idx = list.findIndex((c) => c.code.toUpperCase() === code);
      const hasLab = ["true", "1", "yes"].includes(String(raw.has_lab).toLowerCase());
      const record = {
        code,
        title: raw.title.trim(),
        creditHours: Number(raw.credit_hours),
        hasLab,
      };
      if (idx >= 0) list[idx] = record;
      else list.push(record);
    });
    nextStore.courses = list;
  } else if (dataType === "sections") {
    const list = [...store.sections];
    validRows.forEach(({ raw }) => {
      const courseCode = raw.course_code.trim().toUpperCase();
      const sectionName = raw.section_name.trim().toUpperCase();
      const term = raw.term.trim();
      const idx = list.findIndex(
        (s) =>
          s.courseCode.toUpperCase() === courseCode &&
          s.sectionName.toUpperCase() === sectionName &&
          s.term.toUpperCase() === term.toUpperCase()
      );
      const record = {
        id: idx >= 0 ? list[idx].id : `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        courseCode,
        sectionName,
        term,
        teacherName: raw.teacher_name.trim(),
        plannedSessions: Number(raw.planned_sessions),
      };
      if (idx >= 0) list[idx] = record;
      else list.push(record);
    });
    nextStore.sections = list;
  } else if (dataType === "enrollments") {
    const list = [...store.enrollments];
    validRows.forEach(({ raw }) => {
      const stu = store.students.find(
        (s) => s.regNo.toUpperCase() === raw.reg_no.trim().toUpperCase()
      );
      const sec = store.sections.find(
        (s) =>
          s.courseCode.toUpperCase() === raw.course_code.trim().toUpperCase() &&
          s.sectionName.toUpperCase() === raw.section_name.trim().toUpperCase() &&
          s.term.toUpperCase() === raw.term.trim().toUpperCase()
      );
      if (!stu || !sec) return;
      const idx = list.findIndex((e) => e.studentId === stu.id && e.sectionId === sec.id);
      const record = {
        id: idx >= 0 ? list[idx].id : `enr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentId: stu.id,
        sectionId: sec.id,
        status: raw.status.trim().toLowerCase(),
      };
      if (idx >= 0) list[idx] = record;
      else list.push(record);
    });
    nextStore.enrollments = list;
  } else if (dataType === "past_results") {
    const list = [...(store.pastResults || [])];
    const courseMap = new Map(store.courses.map((c) => [c.code.toUpperCase(), c]));
    validRows.forEach(({ raw }) => {
      const stu = store.students.find(
        (s) => s.regNo.toUpperCase() === raw.reg_no.trim().toUpperCase()
      );
      const cCode = raw.course_code.trim().toUpperCase();
      const course = courseMap.get(cCode);
      if (!stu || !course) return;
      const term = raw.term.trim();
      const idx = list.findIndex(
        (r) =>
          r.studentId === stu.id &&
          r.courseCode.toUpperCase() === cCode &&
          r.term.toUpperCase() === term.toUpperCase()
      );
      const record = {
        id: idx >= 0 ? list[idx].id : `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentId: stu.id,
        term,
        courseCode: cCode,
        courseTitle: course.title,
        creditHours: course.creditHours,
        grade: raw.grade.trim().toUpperCase(),
        status: raw.status.trim().toLowerCase(),
      };
      if (idx >= 0) list[idx] = record;
      else list.push(record);
    });
    nextStore.pastResults = list;
  }

  nextStore.importHistory = [
    {
      id: `imp-${Date.now()}`,
      dataType: CSV_SCHEMAS[dataType].label,
      fileName: fileName || `${dataType}.csv`,
      importedBy: adminName,
      importedAt: new Date().toISOString(),
      rowsOk: validRows.length,
      rowsFailed: failedCount,
    },
    ...(store.importHistory || []),
  ];

  writeAimsStore(nextStore);
  return {
    ok: true,
    store: nextStore,
    importedCount: validRows.length,
    skippedCount: failedCount,
  };
}

export function resetAllAdminData() {
  return resetAimsStore();
}

// ---------------- STUDENTS, DEPARTMENTS & CLASSES DIRECTORY ----------------

export function getAdminStudentDirectory(store = readAimsStore()) {
  const policy = getActivePolicy(store);
  const coursesByCode = new Map((store.courses || []).map((c) => [c.code, c]));
  const sectionsById = new Map((store.sections || []).map((s) => [s.id, s]));

  const departmentCounts = new Map();
  const classCounts = new Map();

  const studentRows = (store.students || []).map((stu) => {
    const dept = stu.department || stu.program || "General";
    const className = stu.className || `Sem-${stu.semester}`;

    departmentCounts.set(dept, (departmentCounts.get(dept) || 0) + 1);
    classCounts.set(className, (classCounts.get(className) || 0) + 1);

    const activeEnrollments = (store.enrollments || []).filter(
      (e) => e.studentId === stu.id && e.status === "enrolled"
    );

    const enrolledSections = activeEnrollments
      .map((e) => sectionsById.get(e.sectionId))
      .filter(Boolean);

    // Compute student attendance standing across enrolled sections
    let heldTotal = 0;
    let attendedTotal = 0;
    let lowestAllowedAbsences = null;
    let hasShortOrRisk = false;

    const courseDetails = enrolledSections.map((sec) => {
      const course = coursesByCode.get(sec.courseCode) || {};
      const secSessions = (store.attendanceSessions || []).filter(
        (s) => s.sectionId === sec.id
      );
      let held = 0;
      let attended = 0;
      secSessions.forEach((sess) => {
        const mark = sess.records?.[stu.id];
        if (mark === "Present" || mark === "Absent") {
          held += 1;
          if (mark === "Present") attended += 1;
        }
      });
      heldTotal += held;
      attendedTotal += attended;

      const att = computeAttendanceStatus({
        attended,
        held,
        planned: sec.plannedSessions || 20,
        threshold: policy.classAttendanceThreshold ?? 80,
        warningMargin: policy.warningAbsencesMargin ?? 2,
      });
      if (lowestAllowedAbsences === null || att.allowedAbsences < lowestAllowedAbsences) {
        lowestAllowedAbsences = att.allowedAbsences;
      }
      if (att.status === "Short" || att.status === "At Risk") {
        hasShortOrRisk = true;
      }

      // Marks for this course
      const secAssessments = (store.assessments || []).filter((a) => a.sectionId === sec.id);
      let earnedWeight = 0;
      let assessedWeight = 0;
      secAssessments.forEach((asm) => {
        const mark = asm.marks?.[stu.id];
        if (mark !== undefined && mark !== null && Number(asm.totalMarks) > 0) {
          earnedWeight += (Number(mark) / Number(asm.totalMarks)) * Number(asm.weight);
          assessedWeight += Number(asm.weight);
        }
      });
      const pct =
        assessedWeight > 0 ? Number(((earnedWeight / assessedWeight) * 100).toFixed(1)) : null;
      const converted =
        pct !== null ? convertPctToGrade(pct, policy) : { grade: "Pending", gradePoints: null };

      return {
        courseCode: sec.courseCode,
        courseTitle: course.title || sec.courseCode,
        sectionName: sec.sectionName,
        creditHours: Number(course.creditHours) || 3,
        attendancePct: att.pct,
        attendanceStatus: att.status,
        allowedAbsences: att.allowedAbsences,
        marksPct: pct,
        grade: converted.grade,
        gradePoints: converted.gradePoints,
        status: pct !== null ? "completed" : "incomplete",
      };
    });

    const avgAttendancePct =
      heldTotal > 0 ? Number(((attendedTotal / heldTotal) * 100).toFixed(1)) : 100;
    const semesterGpa = computeSemesterGPA(courseDetails, policy);

    const pastResults = (store.pastResults || []).filter((r) => r.studentId === stu.id);
    const pastCgpa = computeCGPA(pastResults, policy);
    const currentCredits = courseDetails.reduce((s, c) => s + c.creditHours, 0);
    const probation = computeRequiredProbationGPA({
      qualityPointsSoFar: pastCgpa.totalQualityPoints,
      creditsSoFar: pastCgpa.totalCredits,
      currentSemesterCredits: currentCredits,
      probationCutoff: policy.probationCgpa ?? 2.0,
      maxGradePoints: getMaxGradePoints(policy),
    });

    return {
      ...stu,
      department: dept,
      className,
      enrolledCount: enrolledSections.length,
      enrolledSections: enrolledSections.map((s) => `${s.courseCode} (${s.sectionName})`),
      courseDetails,
      avgAttendancePct,
      hasShortOrRisk,
      semesterGpa: semesterGpa.gpa,
      priorCgpa: pastCgpa.gpa,
      probationStatus: probation.status,
      requiredGpa: probation.requiredGpa,
      pastResults,
    };
  });

  const departments = Array.from(departmentCounts.entries())
    .map(([name, studentCount]) => {
      const classesInDept = new Set(
        studentRows.filter((s) => s.department === name).map((s) => s.className)
      );
      return {
        name,
        studentCount,
        classCount: classesInDept.size,
        classes: Array.from(classesInDept).sort(),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const classes = Array.from(classCounts.entries())
    .map(([name, studentCount]) => {
      const sample = studentRows.find((s) => s.className === name);
      return {
        name,
        department: sample?.department || "General",
        semester: sample?.semester || 1,
        studentCount,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    departments,
    classes,
    students: studentRows,
  };
}

// ---------------- TEACHER LOGINS & SECTION ASSIGNMENT (AU-6) ----------------

export function createTeacherLogin(
  { name, email, department, password, sectionIds = [] },
  adminName = "AIMS Administrator"
) {
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanDept = String(department || "").trim() || "Computer Science";
  const cleanPass = String(password || "").trim();

  if (!cleanName) return { ok: false, error: "Teacher name is required." };
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { ok: false, error: "A valid email address is required." };
  }
  if (cleanPass.length < 6) {
    return { ok: false, error: "Password must be at least 6 characters." };
  }

  const store = readAimsStore();
  const duplicateUser = (store.users || []).some(
    (u) => String(u.email || "").toLowerCase() === cleanEmail
  );
  if (duplicateUser) {
    return { ok: false, error: `A login account for "${cleanEmail}" already exists.` };
  }

  const userId = `usr-tch-${Date.now()}`;
  const teacherId = `tch-${Date.now()}`;

  const newUser = {
    id: userId,
    name: cleanName,
    email: cleanEmail,
    regNo: null,
    role: "teacher",
    department: cleanDept,
    password: cleanPass,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  const newTeacher = {
    id: teacherId,
    userId,
    name: cleanName,
    email: cleanEmail,
    department: cleanDept,
  };

  const assignSet = new Set(sectionIds || []);
  const nextSections = (store.sections || []).map((sec) =>
    assignSet.has(sec.id) ? { ...sec, teacherId, teacherName: cleanName } : sec
  );

  const logs = [
    {
      id: `plog-${Date.now()}-tch`,
      changedBy: adminName,
      changedAt: new Date().toISOString(),
      field: "Teacher Login Assigned",
      oldValue: "-",
      newValue: `${cleanName} (${cleanEmail}) · ${cleanDept}`,
    },
    ...(store.policyLogs || []),
  ];

  const nextStore = {
    ...store,
    users: [newUser, ...(store.users || [])],
    teachers: [newTeacher, ...(store.teachers || [])],
    sections: nextSections,
    policyLogs: logs.slice(0, 50),
  };

  writeAimsStore(nextStore);
  return { ok: true, store: nextStore, teacher: newTeacher };
}

export function toggleUserActiveStatus(userId, adminName = "AIMS Administrator") {
  const store = readAimsStore();
  const target = (store.users || []).find((u) => u.id === userId);
  if (!target) return { ok: false, error: "User account not found." };

  const nextActive = target.isActive === false;
  const nextUsers = (store.users || []).map((u) =>
    u.id === userId ? { ...u, isActive: nextActive } : u
  );

  const logs = [
    {
      id: `plog-${Date.now()}-status`,
      changedBy: adminName,
      changedAt: new Date().toISOString(),
      field: `Account Status · ${target.name}`,
      oldValue: target.isActive === false ? "Inactive" : "Active",
      newValue: nextActive ? "Active" : "Inactive",
    },
    ...(store.policyLogs || []),
  ];

  const nextStore = { ...store, users: nextUsers, policyLogs: logs.slice(0, 50) };
  writeAimsStore(nextStore);
  return { ok: true, store: nextStore };
}

export function resetAccountPassword(userId, newPassword, adminName = "AIMS Administrator") {
  const cleanPass = String(newPassword || "").trim();
  if (cleanPass.length < 6) {
    return { ok: false, error: "New password must be at least 6 characters." };
  }

  const store = readAimsStore();
  const target = (store.users || []).find((u) => u.id === userId);
  if (!target) return { ok: false, error: "User account not found." };

  const nextUsers = (store.users || []).map((u) =>
    u.id === userId ? { ...u, password: cleanPass } : u
  );

  const logs = [
    {
      id: `plog-${Date.now()}-pwd`,
      changedBy: adminName,
      changedAt: new Date().toISOString(),
      field: `Password Reset · ${target.name}`,
      oldValue: "••••••••",
      newValue: "Reset by Admin",
    },
    ...(store.policyLogs || []),
  ];

  const nextStore = { ...store, users: nextUsers, policyLogs: logs.slice(0, 50) };
  writeAimsStore(nextStore);
  return { ok: true, store: nextStore };
}

export function assignTeacherToSection(sectionId, teacherId, adminName = "AIMS Administrator") {
  const store = readAimsStore();
  const teacher = (store.teachers || []).find((t) => t.id === teacherId);
  if (!teacher) return { ok: false, error: "Selected teacher not found." };

  const section = (store.sections || []).find((s) => s.id === sectionId);
  if (!section) return { ok: false, error: "Section not found." };

  const nextSections = (store.sections || []).map((s) =>
    s.id === sectionId ? { ...s, teacherId: teacher.id, teacherName: teacher.name } : s
  );

  const logs = [
    {
      id: `plog-${Date.now()}-sec`,
      changedBy: adminName,
      changedAt: new Date().toISOString(),
      field: `Section Assigned · ${section.courseCode} (${section.sectionName})`,
      oldValue: section.teacherName || "-",
      newValue: teacher.name,
    },
    ...(store.policyLogs || []),
  ];

  const nextStore = { ...store, sections: nextSections, policyLogs: logs.slice(0, 50) };
  writeAimsStore(nextStore);
  return { ok: true, store: nextStore };
}
