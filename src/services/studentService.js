import { apiRequest } from "./apiClient";

export async function getStudentDashboardData(studentId = "") {
  const query = studentId ? `?student_id=${encodeURIComponent(studentId)}` : "";
  return apiRequest(`/api/student/dashboard${query}`);
}

export async function predictStudentCourse({
  studentId,
  courseCode,
  untakenAssessments = [],
  targetGrade = "A",
}) {
  return apiRequest("/api/student/predict-course", {
    method: "POST",
    body: { studentId, courseCode, untakenAssessments, targetGrade },
  });
}

export async function simulateDropCourse(courseCode) {
  return apiRequest(`/api/student/prerequisites/drop/${encodeURIComponent(courseCode)}`);
}

export async function checkPlannedCourseEligibility(courseCode, passedCourseCodes) {
  return apiRequest("/api/student/prerequisites/eligibility", {
    method: "POST",
    body: { courseCode, passedCourseCodes },
  });
}
