import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  predictStudentCourse,
  simulateDropCourse,
} from "../../services/studentService";
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  SelectInput,
  StatusBanner,
  TextInput,
} from "../ui";

function statusTone(status) {
  if (status === "Short" || status === "At Risk") return "short";
  if (status === "Warning") return "warning";
  return "safe";
}

function StudentCourses({
  student,
  attendanceSummaries,
  coursePredictions,
  policy,
}) {
  const { courseCode } = useParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [detailTab, setDetailTab] = useState("attendance");
  const [targetGrade, setTargetGrade] = useState("A");

  const [courseDropImpact, setCourseDropImpact] = useState(null);
  const [dropError, setDropError] = useState("");
  const [dropLoading, setDropLoading] = useState(false);

  const [targetAdvice, setTargetAdvice] = useState(null);
  const [adviceError, setAdviceError] = useState("");

  const decodedCode = courseCode ? decodeURIComponent(courseCode) : null;

  const selectedCourseAtt = useMemo(
    () => attendanceSummaries.find((a) => a.courseCode === decodedCode) || null,
    [attendanceSummaries, decodedCode]
  );

  const selectedCoursePred = useMemo(
    () => coursePredictions.find((c) => c.courseCode === decodedCode) || null,
    [coursePredictions, decodedCode]
  );

  const gradeOptions = useMemo(
    () =>
      [...(policy?.gradeScale || [])]
        .sort((a, b) => Number(b.minPct) - Number(a.minPct))
        .map((g) => g.grade),
    [policy]
  );

  useEffect(() => {
    if (!decodedCode) {
      setCourseDropImpact(null);
      setDropError("");
      return;
    }
    let active = true;
    setDropLoading(true);
    setDropError("");
    simulateDropCourse(decodedCode)
      .then((res) => {
        if (!active) return;
        setCourseDropImpact(res);
        setDropLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setCourseDropImpact(null);
        setDropError(err.message || "Failed to load prerequisite drop impact.");
        setDropLoading(false);
      });
    return () => {
      active = false;
    };
  }, [decodedCode]);

  useEffect(() => {
    if (!decodedCode || !student?.id || !selectedCoursePred?.hasData) {
      setTargetAdvice(null);
      setAdviceError("");
      return;
    }
    let active = true;
    setAdviceError("");
    predictStudentCourse({
      studentId: student.id,
      courseCode: decodedCode,
      untakenAssessments: [],
      targetGrade,
    })
      .then((res) => {
        if (active) setTargetAdvice(res.targetAdvice);
      })
      .catch((err) => {
        if (active) {
          setTargetAdvice(null);
          setAdviceError(err.message || "Unable to compute target grade advice.");
        }
      });
    return () => {
      active = false;
    };
  }, [decodedCode, targetGrade, student?.id, selectedCoursePred?.hasData]);

  const filteredCourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attendanceSummaries.filter((att) => {
      if (statusFilter === "attention" && att.status === "Safe") return false;
      if (statusFilter === "safe" && att.status !== "Safe") return false;
      if (q) {
        const hit =
          att.courseCode.toLowerCase().includes(q) ||
          att.courseTitle.toLowerCase().includes(q) ||
          att.teacherName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [attendanceSummaries, query, statusFilter]);

  /* ---------------- Course Detail View ---------------- */
  if (decodedCode) {
    if (!selectedCourseAtt) {
      return (
        <EmptyState
          title={`Course "${decodedCode}" Not Found`}
          description="This course code is not part of your active enrollments for the current semester."
          action={
            <Link to="/student/courses" className="aims-btn aims-btn--primary aims-btn--md">
              Back to My Courses
            </Link>
          }
        />
      );
    }

    const attTone = statusTone(selectedCourseAtt.status);
    const attRatio =
      selectedCourseAtt.held > 0
        ? Math.min(1, Math.max(0, selectedCourseAtt.pct / 100))
        : 1;
    const thresholdPos = Math.min(100, Math.max(0, Number(selectedCourseAtt.threshold || 80)));

    const assessmentColumns = [
      {
        key: "title",
        header: "Assessment",
        render: (asm) => <strong>{asm.title}</strong>,
      },
      { key: "type", header: "Type" },
      {
        key: "weight",
        header: "Weight",
        align: "right",
        numeric: true,
        render: (asm) => `${asm.weight}%`,
      },
      {
        key: "obtained",
        header: "Score",
        align: "right",
        numeric: true,
        render: (asm) => `${asm.obtained} / ${asm.totalMarks}`,
      },
      {
        key: "pct",
        header: "Percentage",
        align: "right",
        numeric: true,
        render: (asm) => `${((asm.obtained / asm.totalMarks) * 100).toFixed(1)}%`,
      },
    ];

    const dropColumns = [
      {
        key: "course",
        header: "Affected Course",
        render: (dep) => (
          <span>
            <strong className="mono">{dep.code}</strong> — {dep.title}
          </span>
        ),
      },
      {
        key: "impact",
        header: "Impact Level",
        render: (dep) => (
          <Badge tone={dep.depth === 1 ? "short" : "warning"}>
            {dep.depth === 1 ? "Direct" : `Step ${dep.depth}`}
          </Badge>
        ),
      },
      {
        key: "chain",
        header: "Prerequisite Chain",
        render: (dep, idx) => (
          <span className="mono" style={{ fontSize: "12px" }}>
            {(courseDropImpact?.chains?.[idx] || []).join(" -> ")}
          </span>
        ),
      },
    ];

    return (
      <div className="aims-stack">
        <div>
          <button
            type="button"
            className="aims-btn aims-btn--secondary aims-btn--sm"
            onClick={() => navigate("/student/courses")}
          >
            ← Back to My Courses
          </button>
        </div>

        <section className="aims-surface">
          <div className="aims-surface-header" style={{ marginBottom: 0 }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" }}>
                <span className="course-code-tag">
                  {selectedCourseAtt.courseCode} · Section {selectedCourseAtt.sectionName}
                </span>
                <Badge tone={attTone} dot>
                  {selectedCourseAtt.status === "Short"
                    ? "Short Attendance"
                    : `${selectedCourseAtt.allowedAbsences} Absence(s) Left`}
                </Badge>
                {selectedCoursePred?.hasData && (
                  <Badge tone="info">
                    Predicted: {selectedCoursePred.predictedGrade} ({selectedCoursePred.predictedPct}%)
                  </Badge>
                )}
              </div>
              <h1 className="aims-page-title" style={{ fontSize: "var(--text-xl)" }}>
                {selectedCourseAtt.courseTitle}
              </h1>
              <p className="aims-page-subtitle">
                Instructor: <strong>{selectedCourseAtt.teacherName}</strong> ·{" "}
                {selectedCourseAtt.creditHours} Credit Hours · {selectedCourseAtt.term}
              </p>
            </div>
          </div>
        </section>

        <div className="aims-tabs" role="tablist" aria-label="Course sections">
          <button
            type="button"
            role="tab"
            aria-selected={detailTab === "attendance"}
            className={`aims-tab-btn ${detailTab === "attendance" ? "is-active" : ""}`}
            onClick={() => setDetailTab("attendance")}
          >
            Attendance &amp; Buffer
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={detailTab === "marks"}
            className={`aims-tab-btn ${detailTab === "marks" ? "is-active" : ""}`}
            onClick={() => setDetailTab("marks")}
          >
            Assessments &amp; Prediction
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={detailTab === "prerequisites"}
            className={`aims-tab-btn ${detailTab === "prerequisites" ? "is-active" : ""}`}
            onClick={() => setDetailTab("prerequisites")}
          >
            Drop Impact
          </button>
        </div>

        {detailTab === "attendance" && (
          <section className="aims-surface" aria-label="Course attendance details">
            <div className="aims-surface-header">
              <div>
                <h2 className="aims-surface-title">Attendance Standing</h2>
                <p className="aims-surface-subtitle">
                  Minimum required for exam eligibility: <strong>{selectedCourseAtt.threshold}%</strong> (
                  {selectedCourseAtt.minRequired} of {selectedCourseAtt.planned} planned sessions)
                </p>
              </div>
              <Badge tone={attTone}>{selectedCourseAtt.status}</Badge>
            </div>

            <div className="aims-viz-box" style={{ marginBottom: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: 600, marginBottom: "8px" }}>
                <span>Current Attendance Progress</span>
                <span className="tabular-nums">
                  {selectedCourseAtt.held > 0 ? `${selectedCourseAtt.pct}%` : "No sessions held yet"} (Threshold{" "}
                  {selectedCourseAtt.threshold}%)
                </span>
              </div>
              <div className="aims-meter" style={{ height: "10px" }}>
                <div
                  className={`aims-meter-fill is-${attTone}`}
                  style={{ transform: `scaleX(${attRatio})` }}
                />
                <div
                  className="aims-meter-threshold"
                  style={{ left: `${thresholdPos}%` }}
                  title={`Required minimum: ${thresholdPos}%`}
                />
              </div>
            </div>

            <div className="aims-metric-strip" style={{ marginBottom: "16px" }}>
              <div className="aims-metric-cell">
                <span className="aims-metric-label">Current Percentage</span>
                <span className="aims-metric-value">
                  {selectedCourseAtt.held > 0 ? `${selectedCourseAtt.pct}%` : "-"}
                </span>
              </div>
              <div className="aims-metric-cell">
                <span className="aims-metric-label">Attended / Held</span>
                <span className="aims-metric-value">
                  {selectedCourseAtt.attended} / {selectedCourseAtt.held}
                </span>
              </div>
              <div className="aims-metric-cell">
                <span className="aims-metric-label">Absences Left</span>
                <span className="aims-metric-value">
                  {selectedCourseAtt.allowedAbsences} of {selectedCourseAtt.maxAbsent}
                </span>
              </div>
              <div className="aims-metric-cell">
                <span className="aims-metric-label">Remaining Planned</span>
                <span className="aims-metric-value">{selectedCourseAtt.remainingClasses}</span>
              </div>
            </div>

            <StatusBanner tone={attTone}>{selectedCourseAtt.message}</StatusBanner>
          </section>
        )}

        {detailTab === "marks" && (
          <section className="aims-surface" aria-label="Assessments and grade prediction">
            <div className="aims-surface-header">
              <div>
                <h2 className="aims-surface-title">Assessments &amp; Mid-Semester Prediction</h2>
                <p className="aims-surface-subtitle">
                  Official marks recorded so far and projected course outcome.
                </p>
              </div>
              {selectedCoursePred?.hasData && (
                <Link to="/student/grades" className="aims-btn aims-btn--secondary aims-btn--sm">
                  Open Full GPA Simulator
                </Link>
              )}
            </div>

            {!selectedCoursePred?.hasData ? (
              <EmptyState
                title="No Marks Entered Yet"
                description="Assessments and course grade predictions will appear here once your instructor records graded work."
              />
            ) : (
              <div className="aims-stack">
                <DataTable
                  columns={assessmentColumns}
                  rows={selectedCoursePred.assessments || []}
                  rowKey="id"
                />

                <div className="aims-metric-strip" style={{ marginBottom: 0 }}>
                  <div className="aims-metric-cell">
                    <span className="aims-metric-label">Weighted Score So Far</span>
                    <span className="aims-metric-value">{selectedCoursePred.weightedScoreSoFar}%</span>
                    <span className="aims-metric-meta">{selectedCoursePred.assessedWeight}% weight assessed</span>
                  </div>
                  <div className="aims-metric-cell">
                    <span className="aims-metric-label">Predicted Final %</span>
                    <span className="aims-metric-value">{selectedCoursePred.predictedPct}%</span>
                    <span className="aims-metric-meta">±{selectedCoursePred.errorMarginPct}% margin</span>
                  </div>
                  <div className="aims-metric-cell">
                    <span className="aims-metric-label">Predicted Grade</span>
                    <span className="aims-metric-value">{selectedCoursePred.predictedGrade}</span>
                    <span className="aims-metric-meta">
                      {selectedCoursePred.predictedGradePoints?.toFixed(2)} grade points
                    </span>
                  </div>
                  <div className="aims-metric-cell">
                    <FormField label="Target Grade Advisor">
                      {(fieldProps) => (
                        <SelectInput
                          {...fieldProps}
                          value={targetGrade}
                          onChange={(e) => setTargetGrade(e.target.value)}
                        >
                          {gradeOptions.map((g) => (
                            <option key={g} value={g}>
                              Target: {g}
                            </option>
                          ))}
                        </SelectInput>
                      )}
                    </FormField>
                  </div>
                </div>

                {adviceError ? (
                  <ErrorState title="Advisor Unavailable" message={adviceError} />
                ) : (
                  <StatusBanner tone="info" title="Target Grade Advisor:">
                    {targetAdvice ? targetAdvice.message : "Calculating target requirement..."}
                  </StatusBanner>
                )}
              </div>
            )}
          </section>
        )}

        {detailTab === "prerequisites" && (
          <section className="aims-surface" aria-label="Course drop prerequisite impact">
            <div className="aims-surface-header">
              <div>
                <h2 className="aims-surface-title">If You Drop {selectedCourseAtt.courseCode}</h2>
                <p className="aims-surface-subtitle">
                  Downstream courses blocked directly or through multi-semester prerequisite chains.
                </p>
              </div>
              <Link to="/student/prerequisites" className="aims-btn aims-btn--secondary aims-btn--sm">
                Full Prerequisite Planner
              </Link>
            </div>

            {dropLoading ? (
              <LoadingState label={`Checking prerequisite chains for ${selectedCourseAtt.courseCode}...`} rows={2} />
            ) : dropError ? (
              <ErrorState title="Prerequisite Check Failed" message={dropError} />
            ) : !courseDropImpact || courseDropImpact.allAffected.length === 0 ? (
              <StatusBanner tone="safe">
                No downstream courses depend on <strong>{selectedCourseAtt.courseCode}</strong>.
              </StatusBanner>
            ) : (
              <div className="aims-stack">
                <StatusBanner tone="warning" title="Caution:">
                  Dropping <strong>{selectedCourseAtt.courseCode}</strong> affects{" "}
                  <strong>{courseDropImpact.allAffected.length}</strong> later course(s).
                </StatusBanner>

                <DataTable
                  columns={dropColumns}
                  rows={courseDropImpact.allAffected}
                  rowKey="code"
                />
              </div>
            )}
          </section>
        )}
      </div>
    );
  }

  /* ---------------- Course Index View ---------------- */
  const indexColumns = [
    {
      key: "course",
      header: "Course & Section",
      render: (att) => (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span className="mono" style={{ fontWeight: 600, fontSize: "12px", color: "var(--accent-text)" }}>
              {att.courseCode}
            </span>
            <strong>{att.courseTitle}</strong>
          </div>
          <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "2px" }}>
            Section {att.sectionName} · {att.teacherName}
          </div>
        </div>
      ),
    },
    {
      key: "credits",
      header: "Credits",
      align: "right",
      numeric: true,
      render: (att) => att.creditHours,
    },
    {
      key: "attendance",
      header: "Attendance",
      width: "190px",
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
                {att.attended}/{att.held}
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
      key: "status",
      header: "Eligibility",
      render: (att) => (
        <Badge tone={statusTone(att.status)}>
          {att.status === "Short" ? "Short (0 left)" : `${att.status} (${att.allowedAbsences} left)`}
        </Badge>
      ),
    },
    {
      key: "predicted",
      header: "Predicted Grade",
      render: (att) => {
        const pred = coursePredictions.find((c) => c.courseCode === att.courseCode);
        return pred && pred.hasData ? (
          <span className="tabular-nums" style={{ fontWeight: 600 }}>
            {pred.predictedGrade} ({pred.predictedPct}%)
          </span>
        ) : (
          <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>Pending</span>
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
          Inspect
        </Link>
      ),
    },
  ];

  return (
    <div className="aims-stack">
      <div className="aims-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="aims-page-title">My Courses</h1>
          <p className="aims-page-subtitle">
            {student
              ? `${student.program} · Semester ${student.semester} · ${attendanceSummaries.length} enrolled course(s)`
              : "Active semester enrollments."}
          </p>
        </div>
      </div>

      <section className="aims-surface">
        <div className="aims-filter-row">
          <div className="aims-pill-group" role="group" aria-label="Filter courses by status">
            {[
              { id: "all", label: `All (${attendanceSummaries.length})` },
              {
                id: "attention",
                label: `Attention Needed (${attendanceSummaries.filter((a) => a.status !== "Safe").length})`,
              },
              {
                id: "safe",
                label: `Safe (${attendanceSummaries.filter((a) => a.status === "Safe").length})`,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`aims-filter-pill ${statusFilter === item.id ? "is-active" : ""}`}
                aria-pressed={statusFilter === item.id}
                onClick={() => setStatusFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div style={{ width: "260px", maxWidth: "100%" }}>
            <FormField label="Search courses" className="aims-search-inline">
              {(fieldProps) => (
                <TextInput
                  {...fieldProps}
                  placeholder="Code, title, or instructor..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              )}
            </FormField>
          </div>
        </div>

        <DataTable
          columns={indexColumns}
          rows={filteredCourses}
          rowKey="sectionId"
          emptyState={
            <EmptyState
              title="No Courses Match Your Filter"
              description="Clear the search query or switch the status filter to view all enrolled courses."
            />
          }
        />
      </section>
    </div>
  );
}

export default StudentCourses;
