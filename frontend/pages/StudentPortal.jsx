import { useEffect, useMemo, useState } from "react";
import Sidebar from "../components/Sidebar";
import StudentAttendance from "../components/student/StudentAttendance";
import StudentGpaCalculator from "../components/student/StudentGpaCalculator";
import StudentPrerequisites from "../components/student/StudentPrerequisites";
import StudentProbation from "../components/student/StudentProbation";
import InputField from "../components/InputField";
import { useAimsSession } from "../services/authSession";
import {
  getStudentDashboardData,
  predictStudentCourse,
  simulateDropCourse,
} from "../services/studentService";
import "../styles/Dashboard.css";

const BANNER_TONES = ["", "teal", "indigo", "amber"];

function getStatusBadgeClass(status) {
  if (status === "Short" || status === "At Risk") return "short";
  if (status === "Warning") return "warning";
  return "safe";
}

function StudentPortal() {
  const { user, linkExistingStudentProfile } = useAimsSession();

  const [activeTab, setActiveTab] = useState("dashboard");
  const [selectedStudentId, setSelectedStudentId] = useState(user?.studentId || "");
  const [selectedCourseCode, setSelectedCourseCode] = useState(null);
  const [courseDetailTab, setCourseDetailTab] = useState("attendance");
  const [targetGrade, setTargetGrade] = useState("A");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [linkRegNo, setLinkRegNo] = useState("");
  const [linkError, setLinkError] = useState("");
  const [linkSuccess, setLinkSuccess] = useState("");
  const [linkingProfile, setLinkingProfile] = useState(false);
  const [courseDropImpact, setCourseDropImpact] = useState(null);
  const [targetAdvice, setTargetAdvice] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getStudentDashboardData(selectedStudentId)
      .then((res) => {
        if (!active) return;
        setData(res);
        if (!selectedStudentId && res?.student?.id) {
          setSelectedStudentId(res.student.id);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedStudentId]);

  useEffect(() => {
    if (!selectedCourseCode) {
      setCourseDropImpact(null);
      return;
    }
    let active = true;
    simulateDropCourse(selectedCourseCode)
      .then((res) => {
        if (active) setCourseDropImpact(res);
      })
      .catch(() => {
        if (active) setCourseDropImpact(null);
      });
    return () => {
      active = false;
    };
  }, [selectedCourseCode]);

  useEffect(() => {
    if (!selectedCourseCode || !data?.student?.id) {
      setTargetAdvice(null);
      return;
    }
    let active = true;
    predictStudentCourse({
      studentId: data.student.id,
      courseCode: selectedCourseCode,
      untakenAssessments: [],
      targetGrade,
    })
      .then((res) => {
        if (active) setTargetAdvice(res.targetAdvice);
      })
      .catch(() => {
        if (active) setTargetAdvice(null);
      });
    return () => {
      active = false;
    };
  }, [selectedCourseCode, targetGrade, data?.student?.id]);

  const handleSelectSidebarTab = (tabId) => {
    setActiveTab(tabId);
    if (tabId !== "dashboard") {
      setSelectedCourseCode(null);
    }
  };

  const handleOpenCourse = (courseCode) => {
    setSelectedCourseCode(courseCode);
    setCourseDetailTab("attendance");
  };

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
    setLinkSuccess("Student record linked. Your academic data is loading.");
  };

  const student = data?.student || null;
  const allStudents = data?.allStudents || [];
  const policy = data?.policy || { classAttendanceThreshold: 80, labAttendanceThreshold: 80, warningAbsencesMargin: 2, probationCgpa: 2.0, gradeScale: [] };
  const courses = data?.courses || [];
  const enrolledCourses = data?.enrolledCourses || [];
  const attendanceSummaries = data?.attendanceSummaries || [];
  const currentCourseResults = data?.currentCourseResults || [];
  const coursePredictions = data?.coursePredictions || [];
  const semesterGpaResult = data?.semesterGpaResult || { gpa: 0, totalCredits: 0, totalQualityPoints: 0, breakdown: [] };
  const predictedSemesterGpaResult = data?.predictedSemesterGpaResult || { gpa: 0, totalCredits: 0, totalQualityPoints: 0, breakdown: [] };
  const pastResults = data?.pastResults || [];
  const pastCgpaResult = data?.pastCgpaResult || { gpa: 0, totalCredits: 0, totalQualityPoints: 0, breakdown: [] };
  const probationResult = data?.probationResult || null;

  const selectedCourseAtt = useMemo(
    () => attendanceSummaries.find((a) => a.courseCode === selectedCourseCode) || null,
    [attendanceSummaries, selectedCourseCode]
  );

  const selectedCoursePred = useMemo(
    () => coursePredictions.find((c) => c.courseCode === selectedCourseCode) || null,
    [coursePredictions, selectedCourseCode]
  );

  const gradeOptions = useMemo(
    () => [...(policy.gradeScale || [])].sort((a, b) => b.minPct - a.minPct).map((g) => g.grade),
    [policy]
  );

  return (
    <div className="dashboard">
      <Sidebar role="student" activeTab={activeTab} onSelectTab={handleSelectSidebarTab} />

      <div className="workspace-shell">
        <header className="lms-topbar">
          <div className="lms-campus-title">
            <span>COMSATS University Islamabad · Wah Campus</span>
            <span className="lms-term-pill">Fall 2026</span>
          </div>

          {user?.role === "admin" && allStudents.length > 0 && (
            <div className="header-actions">
              <label style={{ fontSize: "12.5px", fontWeight: 600, color: "#64748b" }}>
                Student:
              </label>
              <select
                value={student?.id || ""}
                onChange={(e) => {
                  setSelectedStudentId(e.target.value);
                  setSelectedCourseCode(null);
                }}
                style={{
                  padding: "6px 11px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "13px",
                  background: "#fff",
                }}
              >
                {allStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.regNo})
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        <main className="dashboard-content">
          {loading ? (
            <div className="panel">
              <p className="summary-text">Loading academic records from PostgreSQL...</p>
            </div>
          ) : error ? (
            <div className="banner error">
              <span>{error}</span>
            </div>
          ) : (
            <>
              {activeTab === "dashboard" && !selectedCourseCode && (
                <>
                  <div className="portal-header">
                    <div>
                      <h1>My Courses</h1>
                      <p className="portal-subtitle">
                        {student
                          ? `${student.name} · ${student.regNo} · ${student.program} (Semester ${student.semester})`
                          : "No student profile loaded."}
                      </p>
                    </div>

                    {probationResult && probationResult.status !== "Safe" && (
                      <button
                        type="button"
                        className="btn-outline btn-sm"
                        style={{ borderColor: "#f59e0b", color: "#92400e", background: "#fffbeb" }}
                        onClick={() => setActiveTab("probation")}
                      >
                        Probation Alert: Need {probationResult.requiredGpa.toFixed(2)} GPA →
                      </button>
                    )}
                  </div>

                  {attendanceSummaries.length === 0 ? (
                    <div className="panel">
                      <p className="summary-text">You are not enrolled in any courses this semester.</p>
                      {user?.role === "student" && (
                        <div style={{ maxWidth: "520px", marginTop: "20px" }}>
                          <h2 style={{ fontSize: "18px", marginBottom: "8px" }}>Link your academic record</h2>
                          <p className="summary-text">
                            Enter your university registration number. For security, your verified Clerk email
                            must also match the email on that student record.
                          </p>
                          <form onSubmit={handleLinkStudentProfile}>
                            <InputField
                              label="University Registration Number"
                              placeholder="e.g. CIIT/FA24-BSE-099/WAH"
                              value={linkRegNo}
                              onChange={(event) => setLinkRegNo(event.target.value)}
                            />
                            {linkError && <div className="auth-alert error">{linkError}</div>}
                            {linkSuccess && <div className="auth-alert success">{linkSuccess}</div>}
                            <button type="submit" className="login-btn" disabled={linkingProfile}>
                              {linkingProfile ? "Linking..." : "Link Student Record"}
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="course-grid">
                      {attendanceSummaries.map((att, idx) => {
                        const pred = coursePredictions.find((c) => c.courseCode === att.courseCode);
                        const badgeClass = getStatusBadgeClass(att.status);
                        const tone = BANNER_TONES[idx % BANNER_TONES.length];

                        return (
                          <button
                            key={att.sectionId}
                            type="button"
                            className="course-card"
                            onClick={() => handleOpenCourse(att.courseCode)}
                          >
                            <div className={`course-card-banner ${tone}`} />
                            <div className="course-card-body">
                              <div className="course-card-top">
                                <span className="course-code-tag">
                                  {att.courseCode} · {att.sectionName}
                                </span>
                                <span className={`badge ${badgeClass}`}>{att.status}</span>
                              </div>

                              <div>
                                <h3 className="course-card-title">{att.courseTitle}</h3>
                                <p className="course-card-meta">
                                  {att.teacherName} · {att.creditHours} Credit Hours
                                </p>
                              </div>

                              <div>
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    fontSize: "12px",
                                    color: "#475569",
                                    marginBottom: "6px",
                                  }}
                                >
                                  <span>Attendance</span>
                                  <strong>
                                    {att.held > 0 ? `${att.pct}% (${att.attended}/${att.held})` : "No sessions"}
                                  </strong>
                                </div>
                                <div className="weight-bar-track">
                                  <div
                                    className={`weight-bar-fill ${badgeClass}`}
                                    style={{ width: `${att.held > 0 ? Math.min(100, att.pct) : 100}%` }}
                                  />
                                </div>
                              </div>

                              <div className="course-card-metrics">
                                <div>
                                  <div className="course-metric-label">Absences Left</div>
                                  <div className="course-metric-value">
                                    {att.status === "Short" ? "0 (Short)" : `${att.allowedAbsences} left`}
                                  </div>
                                </div>
                                <div>
                                  <div className="course-metric-label">Predicted Grade</div>
                                  <div className="course-metric-value">
                                    {pred && pred.hasData
                                      ? `${pred.predictedGrade} (${pred.predictedPct}%)`
                                      : "Pending"}
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="course-card-footer">
                              <span>View course details</span>
                              <span>→</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {activeTab === "dashboard" && selectedCourseCode && selectedCourseAtt && (
                <div>
                  <button
                    type="button"
                    className="back-link-btn"
                    onClick={() => setSelectedCourseCode(null)}
                  >
                    ← Back to My Courses
                  </button>

                  <div className="course-detail-hero">
                    <div>
                      <span className="course-code-tag" style={{ marginBottom: "8px" }}>
                        {selectedCourseAtt.courseCode} · Section {selectedCourseAtt.sectionName}
                      </span>
                      <h1 style={{ marginTop: "6px" }}>{selectedCourseAtt.courseTitle}</h1>
                      <p className="portal-subtitle">
                        Instructor: <strong>{selectedCourseAtt.teacherName}</strong> ·{" "}
                        {selectedCourseAtt.creditHours} Credit Hours · {selectedCourseAtt.term}
                      </p>
                    </div>

                    <div className="btn-group">
                      <span className={`badge ${getStatusBadgeClass(selectedCourseAtt.status)}`}>
                        {selectedCourseAtt.status === "Short"
                          ? "Short Attendance"
                          : `${selectedCourseAtt.allowedAbsences} Absence(s) Left`}
                      </span>
                      {selectedCoursePred?.hasData && (
                        <span className="badge info">
                          Predicted: {selectedCoursePred.predictedGrade} ({selectedCoursePred.predictedPct}%)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="subtab-bar">
                    <button
                      type="button"
                      className={`subtab-btn ${courseDetailTab === "attendance" ? "active" : ""}`}
                      onClick={() => setCourseDetailTab("attendance")}
                    >
                      Attendance &amp; Absences Left
                    </button>
                    <button
                      type="button"
                      className={`subtab-btn ${courseDetailTab === "marks" ? "active" : ""}`}
                      onClick={() => setCourseDetailTab("marks")}
                    >
                      Marks &amp; GPA Prediction
                    </button>
                    <button
                      type="button"
                      className={`subtab-btn ${courseDetailTab === "prerequisites" ? "active" : ""}`}
                      onClick={() => setCourseDetailTab("prerequisites")}
                    >
                      Drop Impact &amp; Prerequisites
                    </button>
                  </div>

                  {courseDetailTab === "attendance" && (
                    <div className="panel">
                      <div className="panel-header">
                        <div>
                          <h2>Attendance Standing</h2>
                          <p>
                            Minimum required to appear in exams:{" "}
                            <strong>{selectedCourseAtt.threshold}%</strong> (
                            {selectedCourseAtt.minRequired} of {selectedCourseAtt.planned} sessions)
                          </p>
                        </div>
                        <span className={`badge ${getStatusBadgeClass(selectedCourseAtt.status)}`}>
                          {selectedCourseAtt.status}
                        </span>
                      </div>

                      <div
                        className={`banner ${
                          selectedCourseAtt.status === "Short" || selectedCourseAtt.status === "At Risk"
                            ? "error"
                            : selectedCourseAtt.status === "Warning"
                              ? "warning"
                              : "success"
                        }`}
                      >
                        <span>{selectedCourseAtt.message}</span>
                      </div>

                      <div className="mini-grid">
                        <div className="mini-card">
                          <div className="course-metric-label">Current Percentage</div>
                          <div className="course-metric-value" style={{ fontSize: "22px" }}>
                            {selectedCourseAtt.held > 0 ? `${selectedCourseAtt.pct}%` : "No Sessions"}
                          </div>
                        </div>
                        <div className="mini-card">
                          <div className="course-metric-label">Sessions Attended / Held</div>
                          <div className="course-metric-value" style={{ fontSize: "22px" }}>
                            {selectedCourseAtt.attended} / {selectedCourseAtt.held}
                          </div>
                        </div>
                        <div className="mini-card">
                          <div className="course-metric-label">Absences Still Allowed</div>
                          <div className="course-metric-value" style={{ fontSize: "22px" }}>
                            {selectedCourseAtt.allowedAbsences} of {selectedCourseAtt.maxAbsent}
                          </div>
                        </div>
                        <div className="mini-card">
                          <div className="course-metric-label">Remaining Planned Sessions</div>
                          <div className="course-metric-value" style={{ fontSize: "22px" }}>
                            {selectedCourseAtt.remainingClasses}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {courseDetailTab === "marks" && (
                    <div className="panel">
                      <div className="panel-header">
                        <div>
                          <h2>Assessments &amp; Mid-Semester Prediction</h2>
                          <p>
                            Calculated by FastAPI from your entered quiz/assignment/mid marks.
                          </p>
                        </div>
                        {selectedCoursePred?.hasData && (
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            onClick={() => setActiveTab("gpa")}
                          >
                            Simulate Untaken Quizzes →
                          </button>
                        )}
                      </div>

                      {!selectedCoursePred?.hasData ? (
                        <div className="banner info" style={{ marginBottom: 0 }}>
                          <span>
                            No marks have been entered for this course yet. Predictions will appear once
                            your teacher saves your first assessment.
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className="table-wrap" style={{ marginBottom: "18px" }}>
                            <table className="data-table">
                              <thead>
                                <tr>
                                  <th>Assessment</th>
                                  <th>Type</th>
                                  <th>Weight</th>
                                  <th>Obtained</th>
                                  <th>Percentage</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedCoursePred.assessments.map((asm) => (
                                  <tr key={asm.id}>
                                    <td>
                                      <strong>{asm.title}</strong>
                                    </td>
                                    <td>{asm.type}</td>
                                    <td>{asm.weight}%</td>
                                    <td>
                                      {asm.obtained} / {asm.totalMarks}
                                    </td>
                                    <td>{((asm.obtained / asm.totalMarks) * 100).toFixed(1)}%</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="mini-grid" style={{ marginBottom: "18px" }}>
                            <div className="mini-card">
                              <div className="course-metric-label">Weighted Score So Far</div>
                              <div className="course-metric-value">
                                {selectedCoursePred.weightedScoreSoFar}% ({selectedCoursePred.assessedWeight}% weight)
                              </div>
                            </div>
                            <div className="mini-card">
                              <div className="course-metric-label">Predicted Final Percentage</div>
                              <div className="course-metric-value">
                                {selectedCoursePred.predictedPct}% (±{selectedCoursePred.errorMarginPct}%)
                              </div>
                            </div>
                            <div className="mini-card">
                              <div className="course-metric-label">Predicted Grade</div>
                              <div className="course-metric-value">
                                {selectedCoursePred.predictedGrade} (
                                {selectedCoursePred.predictedGradePoints?.toFixed(2)} GP)
                              </div>
                            </div>
                          </div>

                          <div className="banner info" style={{ marginBottom: 0 }}>
                            <div>
                              <strong>Target Grade Advisor:</strong>{" "}
                              {targetAdvice ? targetAdvice.message : "Calculating..."}
                            </div>
                            <div className="btn-group">
                              <label style={{ fontSize: "13px", fontWeight: 600 }}>Target:</label>
                              <select
                                value={targetGrade}
                                onChange={(e) => setTargetGrade(e.target.value)}
                                style={{
                                  padding: "6px 10px",
                                  borderRadius: "6px",
                                  border: "1px solid #93c5fd",
                                  background: "#fff",
                                  fontWeight: 600,
                                }}
                              >
                                {gradeOptions.map((g) => (
                                  <option key={g} value={g}>
                                    {g}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {courseDetailTab === "prerequisites" && (
                    <div className="panel">
                      <div className="panel-header">
                        <div>
                          <h2>If You Drop {selectedCourseCode}</h2>
                          <p>Shows later courses that require this course directly or in a chain.</p>
                        </div>
                      </div>

                      {!courseDropImpact || courseDropImpact.allAffected.length === 0 ? (
                        <div className="banner success" style={{ marginBottom: 0 }}>
                          <span>
                            No downstream courses depend on <strong>{selectedCourseCode}</strong>.
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className="banner warning">
                            <span>
                              <strong>Caution:</strong> Dropping <strong>{selectedCourseCode}</strong>{" "}
                              affects <strong>{courseDropImpact.allAffected.length}</strong>{" "}
                              later course(s).
                            </span>
                          </div>
                          <div className="table-wrap">
                            <table className="data-table">
                              <thead>
                                <tr>
                                  <th>Affected Course</th>
                                  <th>Impact</th>
                                  <th>Prerequisite Chain</th>
                                </tr>
                              </thead>
                              <tbody>
                                {courseDropImpact.allAffected.map((dep, idx) => (
                                  <tr key={dep.code}>
                                    <td>
                                      <strong>{dep.code}</strong> — {dep.title}
                                    </td>
                                    <td>
                                      <span className={`badge ${dep.depth === 1 ? "short" : "warning"}`}>
                                        {dep.depth === 1 ? "Direct" : `Chain (Step ${dep.depth})`}
                                      </span>
                                    </td>
                                    <td>{(courseDropImpact.chains[idx] || []).join(" → ")}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "attendance" && (
                <StudentAttendance attendanceSummaries={attendanceSummaries} policy={policy} />
              )}

              {activeTab === "gpa" && (
                <StudentGpaCalculator
                  studentId={student?.id}
                  currentCourseResults={currentCourseResults}
                  coursePredictions={coursePredictions}
                  predictedSemesterGpaResult={predictedSemesterGpaResult}
                  pastCgpaResult={pastCgpaResult}
                  pastResults={pastResults}
                  policy={policy}
                />
              )}

              {activeTab === "probation" && (
                <StudentProbation
                  probationResult={probationResult}
                  pastCgpaResult={pastCgpaResult}
                  semesterGpaResult={semesterGpaResult}
                  predictedSemesterGpaResult={predictedSemesterGpaResult}
                  enrolledCourses={enrolledCourses}
                  policy={policy}
                />
              )}

              {activeTab === "prerequisites" && (
                <StudentPrerequisites
                  courses={courses}
                  enrolledCourses={enrolledCourses}
                  pastResults={pastResults}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default StudentPortal;
