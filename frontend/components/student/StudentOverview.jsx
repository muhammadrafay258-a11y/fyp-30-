import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Badge, DataTable, EmptyState, StatusBanner } from "../ui";

function statusTone(status) {
  if (status === "Short" || status === "At Risk") return "short";
  if (status === "Warning" || status === "Needs Improvement") return "warning";
  if (status === "Safe") return "safe";
  return "neutral";
}

function StudentOverview({
  student,
  attendanceSummaries,
  coursePredictions,
  currentCourseResults,
  pastCgpaResult,
  semesterGpaResult,
  predictedSemesterGpaResult,
  probationResult,
  policy,
}) {
  const avgAttendance = useMemo(() => {
    const heldCourses = attendanceSummaries.filter((a) => a.held > 0);
    if (heldCourses.length === 0) return null;
    const sum = heldCourses.reduce((acc, a) => acc + Number(a.pct || 0), 0);
    return Math.round(sum / heldCourses.length);
  }, [attendanceSummaries]);

  const attentionCourses = useMemo(
    () =>
      attendanceSummaries.filter(
        (a) => a.status === "Short" || a.status === "At Risk" || a.status === "Warning"
      ),
    [attendanceSummaries]
  );

  const recentAssessments = useMemo(() => {
    const list = [];
    (currentCourseResults || []).forEach((course) => {
      (course.assessments || []).forEach((asm) => {
        list.push({
          ...asm,
          courseCode: course.courseCode,
          courseTitle: course.courseTitle,
        });
      });
    });
    return list
      .sort((a, b) => String(b.assessmentDate || "").localeCompare(String(a.assessmentDate || "")))
      .slice(0, 6);
  }, [currentCourseResults]);

  const totalCredits = useMemo(
    () => attendanceSummaries.reduce((sum, c) => sum + Number(c.creditHours || 0), 0),
    [attendanceSummaries]
  );

  const hasPredictedGpa = (predictedSemesterGpaResult?.totalCredits || 0) > 0;
  const activeSemGpa = hasPredictedGpa ? predictedSemesterGpaResult.gpa : semesterGpaResult.gpa;

  const courseColumns = [
    {
      key: "course",
      header: "Course",
      render: (att) => (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span className="mono" style={{ fontWeight: 600, fontSize: "12px", color: "var(--accent-text)" }}>
              {att.courseCode}
            </span>
            <strong style={{ color: "var(--text-primary)" }}>{att.courseTitle}</strong>
          </div>
          <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "2px" }}>
            Section {att.sectionName} · {att.teacherName} · {att.creditHours} cr
          </div>
        </div>
      ),
    },
    {
      key: "attendance",
      header: "Attendance",
      width: "180px",
      render: (att) => {
        const tone = statusTone(att.status);
        const ratio = att.held > 0 ? Math.min(1, Math.max(0, att.pct / 100)) : 1;
        return (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "5px" }}>
              <span className="tabular-nums" style={{ fontWeight: 600 }}>
                {att.held > 0 ? `${att.pct}%` : "No sessions"}
              </span>
              <span className="tabular-nums" style={{ color: "var(--text-secondary)" }}>
                {att.held > 0 ? `${att.attended}/${att.held}` : "-"}
              </span>
            </div>
            <div className="aims-meter" aria-hidden="true">
              <div
                className={`aims-meter-fill is-${tone}`}
                style={{ transform: `scaleX(${ratio})` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: "absences",
      header: "Buffer",
      numeric: true,
      render: (att) => (
        <Badge tone={statusTone(att.status)}>
          {att.status === "Short" ? "0 left" : `${att.allowedAbsences} left`}
        </Badge>
      ),
    },
    {
      key: "predicted",
      header: "Forecast",
      render: (att) => {
        const pred = coursePredictions.find((c) => c.courseCode === att.courseCode);
        if (!pred || !pred.hasData) {
          return <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>Pending</span>;
        }
        return (
          <span className="tabular-nums" style={{ fontWeight: 600 }}>
            {pred.predictedGrade} ({pred.predictedPct}%)
          </span>
        );
      },
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (att) => (
        <Link
          to={`/student/courses/${encodeURIComponent(att.courseCode)}`}
          className="aims-btn aims-btn--secondary aims-btn--sm"
        >
          Details
        </Link>
      ),
    },
  ];

  return (
    <div className="aims-stack">
      <div className="aims-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="aims-page-title">{student ? `Welcome, ${student.name}` : "Student Overview"}</h1>
          <p className="aims-page-subtitle">
            {student ? (
              <>
                <span className="mono">{student.regNo}</span> · {student.program} · Semester{" "}
                {student.semester}
              </>
            ) : (
              "Academic standing, enrolled courses, and attendance status."
            )}
          </p>
        </div>

        <div className="btn-group">
          <Link to="/student/grades" className="aims-btn aims-btn--secondary aims-btn--sm">
            GPA Forecast
          </Link>
          <Link to="/student/prerequisites" className="aims-btn aims-btn--primary aims-btn--sm">
            Drop &amp; Prereq Check
          </Link>
        </div>
      </div>

      {/* 4-Column Flat Metric Strip */}
      <section className="aims-metric-strip" aria-label="Academic summary metrics">
        <div className="aims-metric-cell">
          <span className="aims-metric-label">Completed CGPA</span>
          <span className="aims-metric-value">{Number(pastCgpaResult?.gpa || 0).toFixed(2)}</span>
          <span className="aims-metric-meta">{pastCgpaResult?.totalCredits || 0} completed credits</span>
        </div>

        <div className="aims-metric-cell">
          <span className="aims-metric-label">
            {hasPredictedGpa ? "Projected Sem GPA" : "Current Sem GPA"}
          </span>
          <span className="aims-metric-value">
            {(predictedSemesterGpaResult?.totalCredits || semesterGpaResult?.totalCredits) > 0
              ? Number(activeSemGpa || 0).toFixed(2)
              : "-"}
          </span>
          <span className="aims-metric-meta">{totalCredits} enrolled credit hours</span>
        </div>

        <div className="aims-metric-cell">
          <span className="aims-metric-label">Average Attendance</span>
          <span className="aims-metric-value">
            {avgAttendance !== null ? `${avgAttendance}%` : "-"}
          </span>
          <span className="aims-metric-meta">
            {attentionCourses.length > 0
              ? `${attentionCourses.length} course(s) need attention`
              : `Meets ${policy.classAttendanceThreshold}% threshold`}
          </span>
        </div>

        <div className="aims-metric-cell">
          <span className="aims-metric-label">Probation Standing</span>
          <div style={{ marginTop: "4px", marginBottom: "2px" }}>
            <Badge tone={statusTone(probationResult?.status || "Safe")} dot>
              {probationResult?.status || "Safe"}
            </Badge>
          </div>
          <span className="aims-metric-meta">
            Need {Number(probationResult?.requiredGpa || 0).toFixed(2)} GPA (min{" "}
            {Number(policy.probationCgpa ?? 2.0).toFixed(2)})
          </span>
        </div>
      </section>

      {/* Primary Two-Column Workspace */}
      <div className="aims-workspace-grid">
        <section className="aims-surface" aria-labelledby="enrolled-courses-heading">
          <div className="aims-surface-header">
            <div>
              <h2 id="enrolled-courses-heading" className="aims-surface-title">
                Enrolled Courses ({attendanceSummaries.length})
              </h2>
              <p className="aims-surface-subtitle">
                Current attendance buffers and mid-semester grade projections.
              </p>
            </div>
            <Link to="/student/courses" className="aims-btn aims-btn--ghost aims-btn--sm">
              View All
            </Link>
          </div>

          <DataTable
            columns={courseColumns}
            rows={attendanceSummaries}
            rowKey="sectionId"
            emptyState={
              <EmptyState
                title="No Active Enrollments"
                description="You are not enrolled in any courses for this term."
              />
            }
          />
        </section>

        <div className="aims-stack">
          <section className="aims-surface" aria-labelledby="alerts-heading">
            <div className="aims-surface-header">
              <div>
                <h2 id="alerts-heading" className="aims-surface-title">
                  Attention &amp; Standing
                </h2>
                <p className="aims-surface-subtitle">Live eligibility and probation checks.</p>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {probationResult && probationResult.status !== "Safe" && (
                <StatusBanner
                  tone={probationResult.status === "Needs Improvement" ? "warning" : "danger"}
                  title={`Academic Standing: ${probationResult.status}.`}
                  action={
                    <Link to="/student/standing" className="aims-btn aims-btn--secondary aims-btn--sm">
                      Review
                    </Link>
                  }
                >
                  Minimum {probationResult.requiredGpa.toFixed(2)} semester GPA required.
                </StatusBanner>
              )}

              {attentionCourses.length > 0 ? (
                attentionCourses.map((att) => (
                  <StatusBanner
                    key={att.sectionId}
                    tone={att.status === "Short" ? "danger" : "warning"}
                    title={`${att.courseCode}:`}
                    action={
                      <Link
                        to={`/student/courses/${encodeURIComponent(att.courseCode)}`}
                        className="aims-btn aims-btn--secondary aims-btn--sm"
                      >
                        Inspect
                      </Link>
                    }
                  >
                    {att.status === "Short"
                      ? `Attendance ${att.pct}% (below ${att.threshold}% minimum).`
                      : `${att.allowedAbsences} absence(s) remaining (${att.pct}%).`}
                  </StatusBanner>
                ))
              ) : (
                (!probationResult || probationResult.status === "Safe") && (
                  <StatusBanner tone="safe" title="All clear.">
                    All enrolled courses meet attendance thresholds and academic standing is Safe.
                  </StatusBanner>
                )
              )}
            </div>
          </section>

          <section className="aims-surface" aria-labelledby="recent-assessments-heading">
            <div className="aims-surface-header">
              <div>
                <h2 id="recent-assessments-heading" className="aims-surface-title">
                  Recent Graded Assessments
                </h2>
                <p className="aims-surface-subtitle">Latest marks recorded by course instructors.</p>
              </div>
              <Link to="/student/grades" className="aims-btn aims-btn--ghost aims-btn--sm">
                Full Breakdown
              </Link>
            </div>

            {recentAssessments.length === 0 ? (
              <EmptyState
                title="No Assessments Graded Yet"
                description="Assessments will appear here once your instructors enter quiz, assignment, or exam marks."
              />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {recentAssessments.map((asm) => {
                  const pct =
                    asm.totalMarks > 0
                      ? ((Number(asm.obtained) / Number(asm.totalMarks)) * 100).toFixed(0)
                      : "0";
                  return (
                    <div
                      key={`${asm.courseCode}-${asm.id}`}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        padding: "10px 12px",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border-subtle)",
                        background: "var(--bg-canvas)",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>
                          <span className="mono" style={{ color: "var(--accent-text)", marginRight: "6px" }}>
                            {asm.courseCode}
                          </span>
                          {asm.title}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                          {asm.type} · Weight {asm.weight}% · {asm.assessmentDate}
                        </div>
                      </div>
                      <div className="tabular-nums" style={{ textAlign: "right", flexShrink: 0 }}>
                        <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-primary)" }}>
                          {asm.obtained} / {asm.totalMarks}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{pct}%</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default StudentOverview;
