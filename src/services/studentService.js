import { getActivePolicy, readAimsStore } from "./aimsStore";
import {
  checkCoursePrerequisites,
  computeAttendanceStatus,
  computeCGPA,
  computeRequiredProbationGPA,
  computeSemesterGPA,
  convertPctToGrade,
  getAffectedCoursesOnDrop,
  getMaxGradePoints,
  predictCoursePerformance,
} from "./academicRules";

export function resolveStudentProfile(session, store = readAimsStore()) {
  const students = store.students || [];
  if (session?.identifier) {
    const idLower = session.identifier.trim().toLowerCase();
    const matched = students.find(
      (s) =>
        s.regNo.toLowerCase() === idLower ||
        s.email.toLowerCase() === idLower ||
        s.name.toLowerCase() === (session.name || "").trim().toLowerCase()
    );
    if (matched) return matched;
  }
  return students[0] || null;
}

export function getStudentDashboardData(studentId) {
  const store = readAimsStore();
  const policy = getActivePolicy(store);
  const student =
    store.students.find((s) => s.id === studentId) || store.students[0] || null;

  if (!student) {
    return {
      student: null,
      allStudents: [],
      policy,
      courses: store.courses || [],
      prerequisites: store.prerequisites || [],
      enrolledCourses: [],
      attendanceSummaries: [],
      currentCourseResults: [],
      coursePredictions: [],
      semesterGpaResult: { gpa: 0, totalCredits: 0, totalQualityPoints: 0, breakdown: [] },
      predictedSemesterGpaResult: { gpa: 0, totalCredits: 0, totalQualityPoints: 0, breakdown: [] },
      pastResults: [],
      pastCgpaResult: { gpa: 0, totalCredits: 0, totalQualityPoints: 0, breakdown: [] },
      combinedCgpaResult: { gpa: 0, totalCredits: 0, totalQualityPoints: 0, breakdown: [] },
      probationResult: null,
    };
  }

  const courseByCode = new Map(store.courses.map((c) => [c.code, c]));
  const sectionById = new Map(store.sections.map((s) => [s.id, s]));

  const studentEnrollments = (store.enrollments || []).filter(
    (e) => e.studentId === student.id && e.status === "enrolled"
  );

  const enrolledCourses = studentEnrollments
    .map((enr) => {
      const sec = sectionById.get(enr.sectionId);
      if (!sec) return null;
      const course = courseByCode.get(sec.courseCode) || {};
      return {
        enrollmentId: enr.id,
        sectionId: sec.id,
        courseCode: sec.courseCode,
        courseTitle: course.title || sec.courseCode,
        sectionName: sec.sectionName,
        term: sec.term,
        teacherName: sec.teacherName,
        creditHours: Number(course.creditHours) || 3,
        hasLab: Boolean(course.hasLab),
        plannedSessions: Number(sec.plannedSessions) || 20,
      };
    })
    .filter(Boolean);

  // 1. Attendance Alerts per enrolled course
  const attendanceSummaries = enrolledCourses.map((ec) => {
    const secSessions = (store.attendanceSessions || []).filter(
      (s) => s.sectionId === ec.sectionId
    );

    let classHeld = 0;
    let classAttended = 0;
    let labHeld = 0;
    let labAttended = 0;

    secSessions.forEach((sess) => {
      const mark = sess.records?.[student.id];
      if (mark !== "Present" && mark !== "Absent") return;
      if (sess.sessionType === "Lab") {
        labHeld += 1;
        if (mark === "Present") labAttended += 1;
      } else {
        classHeld += 1;
        if (mark === "Present") classAttended += 1;
      }
    });

    const totalHeld = classHeld + labHeld;
    const totalAttended = classAttended + labAttended;
    const threshold = Number(policy.classAttendanceThreshold ?? 80);

    const overall = computeAttendanceStatus({
      attended: totalAttended,
      held: totalHeld,
      planned: ec.plannedSessions,
      threshold,
      warningMargin: policy.warningAbsencesMargin ?? 2,
    });

    const labStatus =
      ec.hasLab && labHeld > 0
        ? computeAttendanceStatus({
            attended: labAttended,
            held: labHeld,
            planned: Math.max(labHeld, Math.round(ec.plannedSessions / 2)),
            threshold: Number(policy.labAttendanceThreshold ?? threshold),
            warningMargin: policy.warningAbsencesMargin ?? 2,
          })
        : null;

    return {
      ...ec,
      ...overall,
      classHeld,
      classAttended,
      labHeld,
      labAttended,
      labStatus,
      threshold,
    };
  });

  // 2. Past Completed Semesters & Prior CGPA
  const pastResults = (store.pastResults || []).filter((r) => r.studentId === student.id);
  const pastCgpaResult = computeCGPA(pastResults, policy);

  // 3. Current Semester Marks & Mid-Semester GPA Prediction
  const attendanceBySection = new Map(attendanceSummaries.map((a) => [a.sectionId, a]));

  const currentCourseResults = [];
  const coursePredictions = [];

  enrolledCourses.forEach((ec) => {
    const secAssessments = (store.assessments || [])
      .filter((a) => a.sectionId === ec.sectionId)
      .sort((a, b) => String(a.assessmentDate || "").localeCompare(String(b.assessmentDate || "")));

    let earnedWeighted = 0;
    let assessedWeight = 0;
    const studentAssessments = [];

    secAssessments.forEach((asm) => {
      const mark = asm.marks?.[student.id];
      if (mark !== undefined && mark !== null && Number(asm.totalMarks) > 0) {
        earnedWeighted += (Number(mark) / Number(asm.totalMarks)) * Number(asm.weight);
        assessedWeight += Number(asm.weight);
        studentAssessments.push({
          id: asm.id,
          type: asm.type,
          title: asm.title,
          obtained: Number(mark),
          totalMarks: Number(asm.totalMarks),
          weight: Number(asm.weight),
          assessmentDate: asm.assessmentDate,
        });
      }
    });

    const percentage =
      assessedWeight > 0 ? Number(((earnedWeighted / assessedWeight) * 100).toFixed(1)) : null;
    const converted =
      percentage !== null ? convertPctToGrade(percentage, policy) : { grade: "Pending", gradePoints: null };

    currentCourseResults.push({
      sectionId: ec.sectionId,
      courseCode: ec.courseCode,
      courseTitle: ec.courseTitle,
      creditHours: ec.creditHours,
      assessedWeight,
      percentage,
      grade: converted.grade,
      gradePoints: converted.gradePoints,
      assessments: studentAssessments,
      status: percentage !== null ? "completed" : "incomplete",
    });

    const attInfo = attendanceBySection.get(ec.sectionId);
    const pred = predictCoursePerformance({
      assessments: studentAssessments,
      attendancePct: attInfo ? attInfo.pct : 100,
      priorCgpa: pastCgpaResult.gpa,
      policy,
    });

    coursePredictions.push({
      sectionId: ec.sectionId,
      courseCode: ec.courseCode,
      courseTitle: ec.courseTitle,
      creditHours: ec.creditHours,
      hasLab: ec.hasLab,
      assessments: studentAssessments,
      ...pred,
      grade: pred.predictedGrade,
      percentage: pred.predictedPct,
      status: pred.hasData ? "completed" : "incomplete",
    });
  });

  const semesterGpaResult = computeSemesterGPA(currentCourseResults, policy);
  const predictedSemesterGpaResult = computeSemesterGPA(coursePredictions, policy);

  const allCompletedPlusCurrent = [
    ...pastResults,
    ...currentCourseResults.filter((c) => c.status === "completed"),
  ];
  const combinedCgpaResult = computeCGPA(allCompletedPlusCurrent, policy);

  // 4. Probation Alert
  const currentCredits = enrolledCourses.reduce((sum, c) => sum + c.creditHours, 0);
  const probationResult = computeRequiredProbationGPA({
    qualityPointsSoFar: pastCgpaResult.totalQualityPoints,
    creditsSoFar: pastCgpaResult.totalCredits,
    currentSemesterCredits: currentCredits,
    probationCutoff: policy.probationCgpa ?? 2.0,
    maxGradePoints: getMaxGradePoints(policy),
  });

  return {
    student,
    allStudents: store.students || [],
    policy,
    courses: store.courses || [],
    prerequisites: store.prerequisites || [],
    enrolledCourses,
    attendanceSummaries,
    currentCourseResults,
    coursePredictions,
    semesterGpaResult,
    predictedSemesterGpaResult,
    pastResults,
    pastCgpaResult,
    combinedCgpaResult,
    probationResult,
  };
}

export function simulateDropCourse(courseCode) {
  const store = readAimsStore();
  return getAffectedCoursesOnDrop(courseCode, store.courses, store.prerequisites);
}

export function checkPlannedCourseEligibility(courseCode, passedCourseCodes) {
  const store = readAimsStore();
  return checkCoursePrerequisites(courseCode, passedCourseCodes, store.prerequisites);
}
