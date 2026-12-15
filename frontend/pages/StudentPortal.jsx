import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import InputField from "../components/InputField";
import StudentOverview from "../components/student/StudentOverview";
import StudentCourses from "../components/student/StudentCourses";
import StudentAttendance from "../components/student/StudentAttendance";
import StudentGpaCalculator from "../components/student/StudentGpaCalculator";
import StudentProbation from "../components/student/StudentProbation";
import StudentPrerequisites from "../components/student/StudentPrerequisites";
import { Button, EmptyState, ErrorState, LoadingState, StatusBanner } from "../components/ui";
import { useAimsSession } from "../services/authSession";
import { getStudentDashboardData } from "../services/studentService";
import "../styles/Dashboard.css";

function getStudentBreadcrumbs(pathname) {
  const base = [{ label: "AIMS" }, { label: "Student Portal", to: "/student" }];
  if (pathname === "/student" || pathname === "/student/") {
    return [...base, { label: "Overview" }];
  }
  if (pathname.startsWith("/student/courses/")) {
    const code = decodeURIComponent(pathname.replace("/student/courses/", "").split("/")[0] || "");
    return [...base, { label: "My Courses", to: "/student/courses" }, { label: code || "Course Detail" }];
  }
  if (pathname.startsWith("/student/courses")) {
    return [...base, { label: "My Courses" }];
  }
  if (pathname.startsWith("/student/attendance")) {
    return [...base, { label: "Attendance" }];
  }
  if (pathname.startsWith("/student/grades")) {
    return [...base, { label: "Grades & GPA" }];
  }
  if (pathname.startsWith("/student/standing")) {
    return [...base, { label: "Academic Standing" }];
  }
  if (pathname.startsWith("/student/prerequisites")) {
    return [...base, { label: "Prerequisites & Drop" }];
  }
  return base;
}

function StudentPortal() {
  const { user, linkExistingStudentProfile } = useAimsSession();
  const location = useLocation();
  const navigate = useNavigate();

  const [selectedStudentId, setSelectedStudentId] = useState(user?.studentId || "");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [linkRegNo, setLinkRegNo] = useState("");
  const [linkError, setLinkError] = useState("");
  const [linkSuccess, setLinkSuccess] = useState("");
  const [linkingProfile, setLinkingProfile] = useState(false);

  const loadDashboard = useCallback(
    (targetId = selectedStudentId) => {
      let active = true;
      setLoading(true);
      setError("");
      getStudentDashboardData(targetId)
        .then((res) => {
          if (!active) return;
          setData(res);
          if (!targetId && res?.student?.id) {
            setSelectedStudentId(res.student.id);
          }
          setLoading(false);
        })
        .catch((err) => {
          if (!active) return;
          setError(err.message || "Failed to load student academic records.");
          setLoading(false);
        });
      return () => {
        active = false;
      };
    },
    [selectedStudentId]
  );

  useEffect(() => {
    const cleanup = loadDashboard(selectedStudentId);
    return cleanup;
  }, [loadDashboard, selectedStudentId]);

  const handleLinkStudentProfile = async (event) => {
    event.preventDefault();
    setLinkError("");
    setLinkSuccess("");
    setLinkingProfile(true);
    const result = await linkExistingStudentProfile(linkRegNo.trim());
    setLinkingProfile(false);
    if (!result.ok) {
      setLinkError(result.error);
      return;
    }
    setLinkRegNo("");
    setSelectedStudentId(result.user.studentId);
    setLinkSuccess("Student record linked. Loading your academic dashboard...");
  };

  const student = data?.student || null;
  const policy = data?.policy || {
    classAttendanceThreshold: 80,
    labAttendanceThreshold: 80,
    warningAbsencesMargin: 2,
    probationCgpa: 2.0,
    gradeScale: [],
  };
  const courses = data?.courses || [];
  const enrolledCourses = data?.enrolledCourses || [];
  const attendanceSummaries = data?.attendanceSummaries || [];
  const currentCourseResults = data?.currentCourseResults || [];
  const coursePredictions = data?.coursePredictions || [];
  const semesterGpaResult = data?.semesterGpaResult || {
    gpa: 0,
    totalCredits: 0,
    totalQualityPoints: 0,
    breakdown: [],
  };
  const predictedSemesterGpaResult = data?.predictedSemesterGpaResult || {
    gpa: 0,
    totalCredits: 0,
    totalQualityPoints: 0,
    breakdown: [],
  };
  const pastResults = data?.pastResults || [];
  const pastCgpaResult = data?.pastCgpaResult || {
    gpa: 0,
    totalCredits: 0,
    totalQualityPoints: 0,
    breakdown: [],
  };
  const probationResult = data?.probationResult || null;

  const attentionCount = useMemo(
    () =>
      attendanceSummaries.filter(
        (a) => a.status === "Short" || a.status === "At Risk" || a.status === "Warning"
      ).length,
    [attendanceSummaries]
  );

  const notifications = useMemo(() => {
    const list = [];
    if (probationResult && probationResult.status !== "Safe") {
      list.push({
        id: "probation",
        title: `Academic Standing: ${probationResult.status}`,
        description: `Minimum ${probationResult.requiredGpa.toFixed(2)} semester GPA needed.`,
        onSelect: () => navigate("/student/standing"),
      });
    }
    attendanceSummaries
      .filter((a) => a.status !== "Safe")
      .forEach((att) => {
        list.push({
          id: `att-${att.sectionId}`,
          title: `${att.courseCode} Attendance ${att.status}`,
          description:
            att.status === "Short"
              ? `${att.pct}% (below ${att.threshold}% minimum)`
              : `${att.allowedAbsences} absence(s) remaining (${att.pct}%)`,
          onSelect: () => navigate(`/student/courses/${encodeURIComponent(att.courseCode)}`),
        });
      });
    return list;
  }, [attendanceSummaries, probationResult, navigate]);

  const breadcrumbs = useMemo(
    () => getStudentBreadcrumbs(location.pathname),
    [location.pathname]
  );

  const renderUnlinkedState = () => (
    <div className="aims-stack">
      <EmptyState
        title="No Active Course Enrollments"
        description="Your account is signed in, but no enrolled courses were found for this semester."
      />
      {user?.role === "student" && (
        <section className="aims-surface" style={{ maxWidth: "540px" }}>
          <div className="aims-surface-header">
            <div>
              <h2 className="aims-surface-title">Link Your University Academic Record</h2>
              <p className="aims-surface-subtitle">
                Enter your COMSATS Registration No. Your verified email must match the student record on file.
              </p>
            </div>
          </div>

          <form onSubmit={handleLinkStudentProfile}>
            <InputField
              label="University Registration Number"
              placeholder="e.g. CIIT/FA24-BSE-099/WAH"
              value={linkRegNo}
              onChange={(event) => setLinkRegNo(event.target.value)}
            />
            {linkError && <StatusBanner tone="danger">{linkError}</StatusBanner>}
            {linkSuccess && <StatusBanner tone="safe">{linkSuccess}</StatusBanner>}
            <div style={{ marginTop: "14px" }}>
              <Button type="submit" loading={linkingProfile}>
                {linkingProfile ? "Linking..." : "Link Student Record"}
              </Button>
            </div>
          </form>
        </section>
      )}
    </div>
  );

  return (
    <AppShell
      role="student"
      termLabel="Fall 2026"
      breadcrumbs={breadcrumbs}
      notifications={notifications}
      navBadges={{
        attendance: attentionCount,
        standing: probationResult && probationResult.status !== "Safe" ? 1 : 0,
      }}
    >
      {loading ? (
        <LoadingState label="Loading your courses, attendance, and academic standing..." rows={5} />
      ) : error ? (
        <ErrorState
          title="Could Not Load Student Portal"
          message={error}
          onRetry={() => loadDashboard(selectedStudentId)}
        />
      ) : attendanceSummaries.length === 0 ? (
        renderUnlinkedState()
      ) : (
        <Routes>
          <Route
            index
            element={
              <StudentOverview
                student={student}
                attendanceSummaries={attendanceSummaries}
                coursePredictions={coursePredictions}
                currentCourseResults={currentCourseResults}
                pastCgpaResult={pastCgpaResult}
                semesterGpaResult={semesterGpaResult}
                predictedSemesterGpaResult={predictedSemesterGpaResult}
                probationResult={probationResult}
                policy={policy}
              />
            }
          />
          <Route
            path="courses"
            element={
              <StudentCourses
                student={student}
                attendanceSummaries={attendanceSummaries}
                coursePredictions={coursePredictions}
                policy={policy}
              />
            }
          />
          <Route
            path="courses/:courseCode"
            element={
              <StudentCourses
                student={student}
                attendanceSummaries={attendanceSummaries}
                coursePredictions={coursePredictions}
                policy={policy}
              />
            }
          />
          <Route
            path="attendance"
            element={
              <StudentAttendance attendanceSummaries={attendanceSummaries} policy={policy} />
            }
          />
          <Route
            path="grades"
            element={
              <StudentGpaCalculator
                studentId={student?.id}
                currentCourseResults={currentCourseResults}
                coursePredictions={coursePredictions}
                predictedSemesterGpaResult={predictedSemesterGpaResult}
                pastCgpaResult={pastCgpaResult}
                pastResults={pastResults}
                policy={policy}
              />
            }
          />
          <Route
            path="standing"
            element={
              <StudentProbation
                probationResult={probationResult}
                pastCgpaResult={pastCgpaResult}
                semesterGpaResult={semesterGpaResult}
                predictedSemesterGpaResult={predictedSemesterGpaResult}
                enrolledCourses={enrolledCourses}
                policy={policy}
              />
            }
          />
          <Route
            path="prerequisites"
            element={
              <StudentPrerequisites
                courses={courses}
                enrolledCourses={enrolledCourses}
                pastResults={pastResults}
              />
            }
          />
          <Route path="*" element={<Navigate to="/student" replace />} />
        </Routes>
      )}
    </AppShell>
  );
}

export default StudentPortal;
