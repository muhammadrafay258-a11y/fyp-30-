import { Badge, DataTable, EmptyState, StatusBanner } from "../ui";

function ProbationScaleGauge({ currentCgpa, requiredGpa, activeGpa, cutoff }) {
  const max = 4.0;
  const pct = (val) => Math.min(100, Math.max(0, (Number(val || 0) / max) * 100));
  const cutoffPos = pct(cutoff);
  const cgpaPos = pct(currentCgpa);
  const reqPos = pct(requiredGpa);
  const activePos = activeGpa > 0 ? pct(activeGpa) : null;

  return (
    <div className="aims-viz-box" role="region" aria-label="Academic standing scale">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "8px" }}>
        <strong style={{ fontSize: "13px", color: "var(--text-primary)" }}>
          GPA Standing Scale (0.00 – 4.00)
        </strong>
        <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
          University probation cutoff: <strong className="tabular-nums">{cutoff.toFixed(2)}</strong>
        </span>
      </div>

      <div style={{ position: "relative", paddingTop: "24px", paddingBottom: "22px" }}>
        <div
          style={{
            height: "12px",
            borderRadius: "var(--radius-pill)",
            background: `linear-gradient(to right, var(--status-danger-border) 0%, var(--status-danger-border) ${cutoffPos}%, var(--status-safe-border) ${cutoffPos}%, var(--status-safe-border) 100%)`,
            border: "1px solid var(--border-subtle)",
            position: "relative",
          }}
        >
          {/* Cutoff tick */}
          <div
            style={{
              position: "absolute",
              left: `${cutoffPos}%`,
              top: "-4px",
              bottom: "-4px",
              width: "2px",
              background: "var(--status-danger-solid)",
            }}
            title={`Probation cutoff: ${cutoff.toFixed(2)}`}
          />

          {/* Current CGPA marker */}
          <div
            style={{
              position: "absolute",
              left: `${cgpaPos}%`,
              top: "50%",
              transform: "translate(-50%, -50%)",
              width: "14px",
              height: "14px",
              borderRadius: "50%",
              background: "var(--text-secondary)",
              border: "2px solid var(--bg-surface)",
              boxShadow: "var(--shadow-xs)",
            }}
            title={`Current CGPA: ${currentCgpa.toFixed(2)}`}
          />

          {/* Required GPA marker */}
          <div
            style={{
              position: "absolute",
              left: `${reqPos}%`,
              top: "50%",
              transform: "translate(-50%, -50%)",
              width: "14px",
              height: "14px",
              borderRadius: "50%",
              background: "var(--status-warn-solid)",
              border: "2px solid var(--bg-surface)",
              boxShadow: "var(--shadow-xs)",
            }}
            title={`Required Sem GPA: ${requiredGpa.toFixed(2)}`}
          />

          {/* Projected Sem GPA marker */}
          {activePos !== null && (
            <div
              style={{
                position: "absolute",
                left: `${activePos}%`,
                top: "50%",
                transform: "translate(-50%, -50%)",
                width: "14px",
                height: "14px",
                borderRadius: "50%",
                background: "var(--accent)",
                border: "2px solid var(--bg-surface)",
                boxShadow: "var(--shadow-xs)",
              }}
              title={`Projected Sem GPA: ${activeGpa.toFixed(2)}`}
            />
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "var(--text-muted)", marginTop: "6px" }} className="tabular-nums">
          <span>0.00</span>
          <span>1.00</span>
          <span>2.00</span>
          <span>3.00</span>
          <span>4.00</span>
        </div>
      </div>

      <div className="aims-viz-legend">
        <span className="aims-legend-item">
          <span className="aims-legend-swatch" style={{ background: "var(--text-secondary)" }} />
          Prior CGPA ({currentCgpa.toFixed(2)})
        </span>
        <span className="aims-legend-item">
          <span className="aims-legend-swatch" style={{ background: "var(--status-warn-solid)" }} />
          Required Sem GPA ({requiredGpa.toFixed(2)})
        </span>
        {activePos !== null && (
          <span className="aims-legend-item">
            <span className="aims-legend-swatch" style={{ background: "var(--accent)" }} />
            Projected Sem GPA ({activeGpa.toFixed(2)})
          </span>
        )}
        <span className="aims-legend-item">
          <span className="aims-legend-swatch" style={{ background: "var(--status-danger-solid)" }} />
          Cutoff ({cutoff.toFixed(2)})
        </span>
      </div>
    </div>
  );
}

function StudentProbation({
  probationResult,
  pastCgpaResult,
  semesterGpaResult,
  predictedSemesterGpaResult,
  enrolledCourses,
  policy,
}) {
  if (!probationResult) {
    return (
      <EmptyState
        title="Standing Data Unavailable"
        description="Academic standing and probation calculations will appear once your student record loads."
      />
    );
  }

  const currentCredits = enrolledCourses.reduce((sum, c) => sum + c.creditHours, 0);
  const cutoff = Number(policy.probationCgpa ?? 2.0);
  const hasPredicted = (predictedSemesterGpaResult?.totalCredits || 0) > 0;
  const activeGpa = hasPredicted ? predictedSemesterGpaResult.gpa : semesterGpaResult.gpa;
  const activeCredits = hasPredicted
    ? predictedSemesterGpaResult.totalCredits
    : semesterGpaResult.totalCredits;

  const badgeTone =
    probationResult.status === "Safe"
      ? "safe"
      : probationResult.status === "Needs Improvement"
        ? "warning"
        : "short";

  const bannerTone =
    probationResult.status === "Safe"
      ? "safe"
      : probationResult.status === "Needs Improvement"
        ? "warning"
        : "danger";

  const belowRequired =
    activeCredits > 0 &&
    probationResult.requiredGpa > 0 &&
    activeGpa < probationResult.requiredGpa;

  const summaryRows = [
    {
      id: "qp",
      detail: "Quality Points Earned So Far",
      value: pastCgpaResult.totalQualityPoints.toFixed(2),
    },
    {
      id: "past-cr",
      detail: "Completed Credit Hours",
      value: String(pastCgpaResult.totalCredits),
    },
    {
      id: "cur-cr",
      detail: "Current Semester Credit Hours",
      value: String(currentCredits),
    },
    {
      id: "req-gpa",
      detail: "Minimum GPA Needed This Semester",
      value: probationResult.requiredGpa.toFixed(2),
      strong: true,
    },
  ];

  const columns = [
    { key: "detail", header: "Calculation Component" },
    {
      key: "value",
      header: "Value",
      align: "right",
      numeric: true,
      render: (r) => (r.strong ? <strong>{r.value}</strong> : r.value),
    },
  ];

  return (
    <div className="aims-stack">
      <div className="aims-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="aims-page-title">Academic Standing &amp; Probation Risk</h1>
          <p className="aims-page-subtitle">
            Minimum semester GPA required to remain at or above the{" "}
            <strong className="tabular-nums">{cutoff.toFixed(2)}</strong> university CGPA cutoff.
          </p>
        </div>
        <Badge tone={badgeTone} dot>
          Standing: {probationResult.status}
        </Badge>
      </div>

      <section className="aims-metric-strip" style={{ marginBottom: 0 }}>
        <div className="aims-metric-cell">
          <span className="aims-metric-label">Current CGPA</span>
          <span className="aims-metric-value">{probationResult.currentCgpa.toFixed(2)}</span>
          <span className="aims-metric-meta">{pastCgpaResult.totalCredits} completed credits</span>
        </div>

        <div className="aims-metric-cell">
          <span className="aims-metric-label">Minimum Safe CGPA</span>
          <span className="aims-metric-value">{cutoff.toFixed(2)}</span>
          <span className="aims-metric-meta">University probation cutoff</span>
        </div>

        <div className="aims-metric-cell">
          <span className="aims-metric-label">Required GPA This Semester</span>
          <span className="aims-metric-value">{probationResult.requiredGpa.toFixed(2)}</span>
          <span className="aims-metric-meta">Across {currentCredits} current credit hours</span>
        </div>

        <div className="aims-metric-cell">
          <span className="aims-metric-label">
            {hasPredicted ? "Predicted Semester GPA" : "Current Semester GPA"}
          </span>
          <span className="aims-metric-value">
            {activeCredits > 0 ? activeGpa.toFixed(2) : "-"}
          </span>
          <span className="aims-metric-meta">
            {activeCredits > 0 ? `${activeCredits} graded credits` : "No graded credits yet"}
          </span>
        </div>
      </section>

      <ProbationScaleGauge
        currentCgpa={probationResult.currentCgpa}
        requiredGpa={probationResult.requiredGpa}
        activeGpa={activeCredits > 0 ? activeGpa : 0}
        cutoff={cutoff}
      />

      <section className="aims-surface">
        <div className="aims-stack">
          <StatusBanner tone={bannerTone}>{probationResult.message}</StatusBanner>

          {belowRequired && (
            <StatusBanner tone="danger" title="Probation Warning:">
              Your predicted semester GPA (<strong>{activeGpa.toFixed(2)}</strong>) is below the{" "}
              <strong>{probationResult.requiredGpa.toFixed(2)}</strong> GPA required to clear
              probation risk. Prioritize upcoming assessments to raise your weighted score.
            </StatusBanner>
          )}

          <DataTable columns={columns} rows={summaryRows} rowKey="id" />
        </div>
      </section>
    </div>
  );
}

export default StudentProbation;
