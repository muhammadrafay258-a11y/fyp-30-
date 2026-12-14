import { isSupabaseConfigured, supabase } from "./supabaseClient";

const AIMS_STORE_KEY = "aims_unified_store_v2";

export const COMSATS_DEFAULT_POLICY = {
  id: "policy-comsats-default",
  name: "COMSATS University Islamabad (Default)",
  isDefault: true,
  classAttendanceThreshold: 80,
  labAttendanceThreshold: 80,
  warningAbsencesMargin: 2,
  attendanceEditWindowDays: 7,
  probationCgpa: 2.0,
  probationAlertMargin: 0.25,
  gradeScale: [
    { minPct: 85, grade: "A", gradePoints: 4.0 },
    { minPct: 80, grade: "A-", gradePoints: 3.66 },
    { minPct: 75, grade: "B+", gradePoints: 3.33 },
    { minPct: 71, grade: "B", gradePoints: 3.0 },
    { minPct: 68, grade: "B-", gradePoints: 2.66 },
    { minPct: 64, grade: "C+", gradePoints: 2.33 },
    { minPct: 61, grade: "C", gradePoints: 2.0 },
    { minPct: 58, grade: "C-", gradePoints: 1.66 },
    { minPct: 54, grade: "D+", gradePoints: 1.33 },
    { minPct: 50, grade: "D", gradePoints: 1.0 },
    { minPct: 0, grade: "F", gradePoints: 0.0 },
  ],
};

function dateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function buildInitialAimsStore() {
  const today = dateOffset(0);
  const twoDaysAgo = dateOffset(-2);
  const fourDaysAgo = dateOffset(-4);
  const sixDaysAgo = dateOffset(-6);
  const tenDaysAgo = dateOffset(-10);

  return {
    activePolicyId: COMSATS_DEFAULT_POLICY.id,
    policies: [
      COMSATS_DEFAULT_POLICY,
      {
        ...COMSATS_DEFAULT_POLICY,
        id: "policy-strict-75",
        name: "75% Attendance Pilot Preset",
        isDefault: false,
        classAttendanceThreshold: 75,
        labAttendanceThreshold: 80,
      },
    ],
    policyLogs: [
      {
        id: "plog-1",
        changedBy: "AIMS System",
        changedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
        field: "Active Preset",
        oldValue: "-",
        newValue: "COMSATS University Islamabad (Default)",
      },
    ],
    users: [
      {
        id: "usr-admin-1",
        name: "AIMS Administrator",
        email: "admin@cuiwah.edu.pk",
        regNo: null,
        role: "admin",
        department: "Administration",
        password: "demo1234",
        isActive: true,
        createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      },
      {
        id: "usr-tch-laraib",
        name: "Laraib Saeed",
        email: "laraib.saeed@cuiwah.edu.pk",
        regNo: null,
        role: "teacher",
        department: "Software Engineering",
        password: "demo1234",
        isActive: true,
        createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      },
      {
        id: "usr-tch-kamran",
        name: "Dr. Kamran Malik",
        email: "kamran.malik@cuiwah.edu.pk",
        regNo: null,
        role: "teacher",
        department: "Computer Science",
        password: "demo1234",
        isActive: true,
        createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      },
    ],
    teachers: [
      {
        id: "tch-laraib",
        userId: "usr-tch-laraib",
        name: "Laraib Saeed",
        email: "laraib.saeed@cuiwah.edu.pk",
        department: "Software Engineering",
      },
      {
        id: "tch-kamran",
        userId: "usr-tch-kamran",
        name: "Dr. Kamran Malik",
        email: "kamran.malik@cuiwah.edu.pk",
        department: "Computer Science",
      },
    ],
    courses: [
      { code: "CSC103", title: "Programming Fundamentals", creditHours: 4, hasLab: true },
      { code: "CSC241", title: "Object Oriented Programming", creditHours: 4, hasLab: true },
      { code: "CSC301", title: "Data Structures & Algorithms", creditHours: 4, hasLab: true },
      { code: "CSC312", title: "Design & Analysis of Algorithms", creditHours: 3, hasLab: false },
      { code: "SEN210", title: "Software Engineering", creditHours: 3, hasLab: false },
      { code: "CSC271", title: "Database Systems", creditHours: 4, hasLab: true },
      { code: "SEN310", title: "Software Design & Architecture", creditHours: 3, hasLab: false },
      { code: "MTH104", title: "Calculus & Analytic Geometry", creditHours: 3, hasLab: false },
    ],
    prerequisites: [
      { id: "pr-1", courseCode: "CSC241", prereqCode: "CSC103" },
      { id: "pr-2", courseCode: "CSC301", prereqCode: "CSC241" },
      { id: "pr-3", courseCode: "CSC312", prereqCode: "CSC301" },
      { id: "pr-4", courseCode: "CSC271", prereqCode: "CSC241" },
      { id: "pr-5", courseCode: "SEN310", prereqCode: "SEN210" },
      { id: "pr-6", courseCode: "SEN310", prereqCode: "CSC241" },
    ],
    students: [
      {
        id: "stu-rafay",
        regNo: "CIIT/FA23-BSE-048/WAH",
        name: "Muhammad Rafay",
        email: "rafay@cuiwah.edu.pk",
        department: "Software Engineering",
        program: "BS Software Engineering",
        className: "BSE-4A",
        semester: 4,
      },
      {
        id: "stu-noor",
        regNo: "CIIT/FA23-BSE-075/WAH",
        name: "Mian M. Noor Zakriya Shah",
        email: "noor@cuiwah.edu.pk",
        department: "Software Engineering",
        program: "BS Software Engineering",
        className: "BSE-4A",
        semester: 4,
      },
      {
        id: "stu-bilal",
        regNo: "CIIT/FA24-BSE-027/WAH",
        name: "Bilal Ahmed",
        email: "bilal@cuiwah.edu.pk",
        department: "Software Engineering",
        program: "BS Software Engineering",
        className: "BSE-3B",
        semester: 3,
      },
      {
        id: "stu-ayesha",
        regNo: "CIIT/FA24-BSE-019/WAH",
        name: "Ayesha Siddiqui",
        email: "ayesha@cuiwah.edu.pk",
        department: "Software Engineering",
        program: "BS Software Engineering",
        className: "BSE-3B",
        semester: 3,
      },
      {
        id: "stu-ali",
        regNo: "CIIT/FA24-BCS-012/WAH",
        name: "Ali Hassan",
        email: "ali@cuiwah.edu.pk",
        department: "Computer Science",
        program: "BS Computer Science",
        className: "BCS-3A",
        semester: 3,
      },
      {
        id: "stu-hira",
        regNo: "CIIT/FA24-BCS-034/WAH",
        name: "Hira Naveed",
        email: "hira@cuiwah.edu.pk",
        department: "Computer Science",
        program: "BS Computer Science",
        className: "BCS-3A",
        semester: 3,
      },
    ],
    sections: [
      {
        id: "sec-csc241-a",
        courseCode: "CSC241",
        sectionName: "BSE-4A",
        term: "Fall 2026",
        teacherId: "tch-laraib",
        teacherName: "Laraib Saeed",
        plannedSessions: 20,
      },
      {
        id: "sec-csc301-b",
        courseCode: "CSC301",
        sectionName: "BSE-3B",
        term: "Fall 2026",
        teacherId: "tch-laraib",
        teacherName: "Laraib Saeed",
        plannedSessions: 20,
      },
      {
        id: "sec-sen210-a",
        courseCode: "SEN210",
        sectionName: "BSE-4A",
        term: "Fall 2026",
        teacherId: "tch-laraib",
        teacherName: "Laraib Saeed",
        plannedSessions: 18,
      },
      {
        id: "sec-csc271-cs",
        courseCode: "CSC271",
        sectionName: "BCS-3A",
        term: "Fall 2026",
        teacherId: "tch-kamran",
        teacherName: "Dr. Kamran Malik",
        plannedSessions: 20,
      },
    ],
    enrollments: [
      { id: "enr-1", studentId: "stu-rafay", sectionId: "sec-csc241-a", status: "enrolled" },
      { id: "enr-2", studentId: "stu-rafay", sectionId: "sec-sen210-a", status: "enrolled" },
      { id: "enr-3", studentId: "stu-noor", sectionId: "sec-csc241-a", status: "enrolled" },
      { id: "enr-4", studentId: "stu-noor", sectionId: "sec-sen210-a", status: "enrolled" },
      { id: "enr-5", studentId: "stu-bilal", sectionId: "sec-csc241-a", status: "enrolled" },
      { id: "enr-6", studentId: "stu-bilal", sectionId: "sec-csc301-b", status: "enrolled" },
      { id: "enr-7", studentId: "stu-ayesha", sectionId: "sec-csc241-a", status: "enrolled" },
      { id: "enr-8", studentId: "stu-ayesha", sectionId: "sec-csc301-b", status: "enrolled" },
      { id: "enr-9", studentId: "stu-ali", sectionId: "sec-csc271-cs", status: "enrolled" },
      { id: "enr-10", studentId: "stu-ali", sectionId: "sec-csc301-b", status: "enrolled" },
      { id: "enr-11", studentId: "stu-hira", sectionId: "sec-csc271-cs", status: "enrolled" },
    ],
    pastResults: [
      {
        id: "res-1",
        studentId: "stu-rafay",
        term: "Spring 2026",
        courseCode: "CSC103",
        courseTitle: "Programming Fundamentals",
        creditHours: 4,
        grade: "A-",
        status: "completed",
      },
      {
        id: "res-2",
        studentId: "stu-rafay",
        term: "Spring 2026",
        courseCode: "MTH104",
        courseTitle: "Calculus & Analytic Geometry",
        creditHours: 3,
        grade: "B+",
        status: "completed",
      },
      {
        id: "res-3",
        studentId: "stu-noor",
        term: "Spring 2026",
        courseCode: "CSC103",
        courseTitle: "Programming Fundamentals",
        creditHours: 4,
        grade: "A",
        status: "completed",
      },
      {
        id: "res-4",
        studentId: "stu-noor",
        term: "Spring 2026",
        courseCode: "MTH104",
        courseTitle: "Calculus & Analytic Geometry",
        creditHours: 3,
        grade: "B",
        status: "completed",
      },
      {
        id: "res-5",
        studentId: "stu-bilal",
        term: "Spring 2026",
        courseCode: "CSC103",
        courseTitle: "Programming Fundamentals",
        creditHours: 4,
        grade: "C-",
        status: "completed",
      },
      {
        id: "res-6",
        studentId: "stu-bilal",
        term: "Spring 2026",
        courseCode: "MTH104",
        courseTitle: "Calculus & Analytic Geometry",
        creditHours: 3,
        grade: "C",
        status: "completed",
      },
      {
        id: "res-7",
        studentId: "stu-ayesha",
        term: "Spring 2026",
        courseCode: "CSC103",
        courseTitle: "Programming Fundamentals",
        creditHours: 4,
        grade: "B+",
        status: "completed",
      },
      {
        id: "res-8",
        studentId: "stu-ali",
        term: "Spring 2026",
        courseCode: "CSC103",
        courseTitle: "Programming Fundamentals",
        creditHours: 4,
        grade: "C+",
        status: "completed",
      },
      {
        id: "res-9",
        studentId: "stu-hira",
        term: "Spring 2026",
        courseCode: "CSC103",
        courseTitle: "Programming Fundamentals",
        creditHours: 4,
        grade: "A",
        status: "completed",
      },
    ],
    attendanceSessions: [
      {
        id: "att-1",
        sectionId: "sec-csc241-a",
        sessionDate: tenDaysAgo,
        sessionType: "Class",
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
        records: {
          "stu-rafay": "Present",
          "stu-noor": "Present",
          "stu-bilal": "Absent",
          "stu-ayesha": "Present",
        },
      },
      {
        id: "att-2",
        sectionId: "sec-csc241-a",
        sessionDate: sixDaysAgo,
        sessionType: "Lab",
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
        records: {
          "stu-rafay": "Present",
          "stu-noor": "Present",
          "stu-bilal": "Absent",
          "stu-ayesha": "Present",
        },
      },
      {
        id: "att-3",
        sectionId: "sec-csc241-a",
        sessionDate: fourDaysAgo,
        sessionType: "Class",
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
        records: {
          "stu-rafay": "Absent",
          "stu-noor": "Present",
          "stu-bilal": "Absent",
          "stu-ayesha": "Present",
        },
      },
      {
        id: "att-4",
        sectionId: "sec-csc241-a",
        sessionDate: twoDaysAgo,
        sessionType: "Class",
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        records: {
          "stu-rafay": "Present",
          "stu-noor": "Present",
          "stu-bilal": "Absent",
          "stu-ayesha": "Absent",
        },
      },
      {
        id: "att-5",
        sectionId: "sec-sen210-a",
        sessionDate: twoDaysAgo,
        sessionType: "Class",
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        records: {
          "stu-rafay": "Present",
          "stu-noor": "Absent",
        },
      },
      {
        id: "att-6",
        sectionId: "sec-csc301-b",
        sessionDate: today,
        sessionType: "Class",
        enteredBy: "Laraib Saeed",
        updatedAt: new Date().toISOString(),
        records: {
          "stu-bilal": "Present",
          "stu-ayesha": "Present",
          "stu-ali": "Absent",
        },
      },
      {
        id: "att-7",
        sectionId: "sec-csc271-cs",
        sessionDate: twoDaysAgo,
        sessionType: "Class",
        enteredBy: "Dr. Kamran Malik",
        updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        records: {
          "stu-ali": "Present",
          "stu-hira": "Present",
        },
      },
    ],
    assessments: [
      {
        id: "asm-1",
        sectionId: "sec-csc241-a",
        type: "Quiz",
        title: "Quiz 1 — Classes & Objects",
        totalMarks: 20,
        weight: 5,
        assessmentDate: sixDaysAgo,
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 6 * 86400000).toISOString(),
        marks: {
          "stu-rafay": 10,
          "stu-noor": 17,
          "stu-bilal": 9,
          "stu-ayesha": 18,
        },
      },
      {
        id: "asm-2",
        sectionId: "sec-csc241-a",
        type: "Quiz",
        title: "Quiz 2 — Inheritance",
        totalMarks: 20,
        weight: 5,
        assessmentDate: fourDaysAgo,
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
        marks: {
          "stu-rafay": 15,
          "stu-noor": 18,
          "stu-bilal": 11,
          "stu-ayesha": 19,
        },
      },
      {
        id: "asm-3",
        sectionId: "sec-csc241-a",
        type: "Assignment",
        title: "Assignment 1 — Polymorphism",
        totalMarks: 20,
        weight: 10,
        assessmentDate: threeDaysAgoOffset(fourDaysAgo),
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
        marks: {
          "stu-rafay": 17,
          "stu-noor": 18,
          "stu-bilal": 12,
          "stu-ayesha": 18.5,
        },
      },
      {
        id: "asm-4",
        sectionId: "sec-csc241-a",
        type: "Mid-Term",
        title: "Mid-Term Exam",
        totalMarks: 25,
        weight: 25,
        assessmentDate: twoDaysAgo,
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        marks: {
          "stu-rafay": 20,
          "stu-noor": 22,
          "stu-bilal": 13,
          "stu-ayesha": 23,
        },
      },
      {
        id: "asm-5",
        sectionId: "sec-sen210-a",
        type: "Assignment",
        title: "Assignment 1 — SRDS Draft",
        totalMarks: 20,
        weight: 15,
        assessmentDate: twoDaysAgo,
        enteredBy: "Laraib Saeed",
        updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        marks: {
          "stu-rafay": 18,
          "stu-noor": 17.5,
        },
      },
      {
        id: "asm-6",
        sectionId: "sec-csc301-b",
        type: "Quiz",
        title: "Quiz 1 — Linked Lists",
        totalMarks: 15,
        weight: 10,
        assessmentDate: today,
        enteredBy: "Laraib Saeed",
        updatedAt: new Date().toISOString(),
        marks: {
          "stu-bilal": 9,
          "stu-ayesha": 14,
          "stu-ali": 11,
        },
      },
      {
        id: "asm-7",
        sectionId: "sec-csc271-cs",
        type: "Quiz",
        title: "Quiz 1 — ER Modeling",
        totalMarks: 20,
        weight: 10,
        assessmentDate: twoDaysAgo,
        enteredBy: "Dr. Kamran Malik",
        updatedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        marks: {
          "stu-ali": 15,
          "stu-hira": 18,
        },
      },
    ],
    importHistory: [
      {
        id: "imp-1",
        dataType: "Initial University Seed",
        fileName: "comsats_wah_fall2026_seed.csv",
        importedBy: "AIMS Administrator",
        importedAt: new Date(Date.now() - 12 * 86400000).toISOString(),
        rowsOk: 19,
        rowsFailed: 0,
      },
    ],
  };
}

function threeDaysAgoOffset(fallback) {
  try {
    return dateOffset(-3);
  } catch {
    return fallback;
  }
}

export function readAimsStore() {
  try {
    const raw = localStorage.getItem(AIMS_STORE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // fall back to seed
  }
  const seed = buildInitialAimsStore();
  writeAimsStore(seed);
  return seed;
}

export function writeAimsStore(store) {
  try {
    localStorage.setItem(AIMS_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

export function resetAimsStore() {
  const seed = buildInitialAimsStore();
  writeAimsStore(seed);
  return seed;
}

export function getActivePolicy(store = readAimsStore()) {
  const active =
    store.policies?.find((p) => p.id === store.activePolicyId) ||
    store.policies?.[0] ||
    COMSATS_DEFAULT_POLICY;
  return active;
}

export function getStorageModeLabel() {
  return isSupabaseConfigured() && supabase ? "Supabase Connected" : "Local Store (Supabase Ready)";
}
