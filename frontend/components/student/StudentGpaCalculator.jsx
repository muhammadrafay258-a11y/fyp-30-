import { useEffect, useMemo, useState } from "react";
import { predictStudentCourse } from "../../services/studentService";
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  SelectInput,
  StatusBanner,
  TextInput,
} from "../ui";

const UNTAKEN_TYPES = ["Quiz", "Assignment", "Lab", "Mid-Term", "Project", "Final"];

function buildDefaultUntaken(coursePred) {
  if (!coursePred || !coursePred.hasData) return [];
  const remaining = Math.max(0, 100 - coursePred.assessedWeight);
  if (remaining <= 0) return [];

  const existingQuizzes = (coursePred.assessments || []).filter((a) => a.type === "Quiz").length;
  const defaults = [];
  let left = remaining;

  if (existingQuizzes >= 1 && existingQuizzes < 4 && left >= 10) {
    const qNum1 = existingQuizzes + 1;
    defaults.push({
      id: `ut-q-${qNum1}`,
      type: "Quiz",
      title: `Quiz ${qNum1} (Untaken)`,
      totalMarks: 20,
      weight: 5,
    });
    left -= 5;

    if (qNum1 < 4 && left >= 10) {
      defaults.push({
        id: `ut-q-${qNum1 + 1}`,
        type: "Quiz",
        title: `Quiz ${qNum1 + 1} (Untaken)`,
        totalMarks: 20,
        weight: 5,
      });
      left -= 5;
    }
  }

  const hasAssignment = (coursePred.assessments || []).some((a) => a.type === "Assignment");
  if (hasAssignment && left >= 15) {
    defaults.push({
      id: "ut-asg-next",
      type: "Assignment",
      title: "Upcoming Assignment (Untaken)",
      totalMarks: 20,
      weight: 10,
    });
    left -= 10;
  }

  if (coursePred.hasLab && left >= 15) {
    defaults.push({
      id: "ut-lab-next",
      type: "Lab",
      title: "Lab Evaluation / Lab Mid (Untaken)",
      totalMarks: 25,
      weight: 10,
    });
    left -= 10;
  }

  if (left > 0) {
    defaults.push({
      id: "ut-final",
      type: "Final",
      title: "Final Exam (Remaining)",
      totalMarks: 50,
      weight: Number(left.toFixed(1)),
    });
  }

  return defaults;
}

function GpaTrajectoryChart({ priorCgpa, predictedSemGpa, projectedCgpa, cutoff }) {
  const rows = [
    { label: "Prior Completed CGPA", value: Number(priorCgpa || 0), color: "var(--text-secondary)" },
    { label: "Projected Semester GPA", value: Number(predictedSemGpa || 0), color: "var(--accent)" },
    { label: "Projected Overall CGPA", value: Number(projectedCgpa || 0), color: "var(--status-safe-solid)" },
  ];
  const maxGpa = 4.0;
  const cutoffPct = Math.min(100, Math.max(0, (Number(cutoff || 2.0) / maxGpa) * 100));

  return (
    <div className="aims-viz-box" role="region" aria-label="GPA trajectory comparison">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", gap: "8px", flexWrap: "wrap" }}>
        <strong style={{ fontSize: "13px", color: "var(--text-primary)" }}>
          GPA Trajectory vs. Probation Cutoff ({Number(cutoff || 2.0).toFixed(2)})
        </strong>
        <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>Scale: 0.00 – 4.00</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "12px", position: "relative" }}>
        {rows.map((row) => {
          const widthPct = Math.min(100, Math.max(0, (row.value / maxGpa) * 100));
          return (
            <div key={row.label}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                <span style={{ color: "var(--text-secondary)", fontWeight: 500 }}>{row.label}</span>
                <strong className="tabular-nums" style={{ color: "var(--text-primary)" }}>
                  {row.value.toFixed(2)}
                </strong>
              </div>
              <div style={{ position: "relative", height: "10px", background: "var(--bg-subtle)", borderRadius: "var(--radius-pill)", overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%",
                    width: `${widthPct}%`,
                    background: row.color,
                    borderRadius: "var(--radius-pill)",
                    transition: "width var(--duration-base) var(--ease-out)",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: `${cutoffPct}%`,
                    width: "2px",
                    background: "var(--status-danger-solid)",
                  }}
                  title={`Probation cutoff: ${Number(cutoff || 2.0).toFixed(2)}`}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="aims-viz-legend">
        <span className="aims-legend-item">
          <span className="aims-legend-swatch" style={{ background: "var(--status-danger-solid)" }} />
          Probation cutoff ({Number(cutoff || 2.0).toFixed(2)})
        </span>
      </div>
    </div>
  );
}

function StudentGpaCalculator({
  studentId,
  currentCourseResults,
  coursePredictions,
  predictedSemesterGpaResult,
  pastCgpaResult,
  pastResults,
  policy,
}) {
  const [mode, setMode] = useState("predictor");

  const sortedScale = useMemo(
    () => [...(policy?.gradeScale || [])].sort((a, b) => Number(b.minPct) - Number(a.minPct)),
    [policy]
  );
  const gradeOptions = useMemo(() => sortedScale.map((g) => g.grade), [sortedScale]);
  const pointsByGrade = useMemo(
    () => new Map(sortedScale.map((g) => [g.grade.toUpperCase(), Number(g.gradePoints)])),
    [sortedScale]
  );

  const [selectedCourseCode, setSelectedCourseCode] = useState(
    coursePredictions[0]?.courseCode || ""
  );
  const [targetGrade, setTargetGrade] = useState(gradeOptions[0] || "A");
  const [untakenByCourse, setUntakenByCourse] = useState({});
  const [liveCoursePredsByCode, setLiveCoursePredsByCode] = useState({});
  const [targetAdvice, setTargetAdvice] = useState(null);
  const [predictError, setPredictError] = useState("");

  const [newType, setNewType] = useState("Quiz");
  const [newTitle, setNewTitle] = useState("");
  const [newTotal, setNewTotal] = useState("20");
  const [newWeight, setNewWeight] = useState("5");

  const [simulatedGrades, setSimulatedGrades] = useState({});

  useEffect(() => {
    const initial = {};
    currentCourseResults.forEach((c) => {
      initial[c.courseCode] = c.grade !== "Pending" ? c.grade : "";
    });
    setSimulatedGrades(initial);
  }, [currentCourseResults]);

  useEffect(() => {
    if (
      coursePredictions.length > 0 &&
      !coursePredictions.some((c) => c.courseCode === selectedCourseCode)
    ) {
      setSelectedCourseCode(coursePredictions[0].courseCode);
    }
  }, [coursePredictions, selectedCourseCode]);

  useEffect(() => {
    const defaults = {};
    coursePredictions.forEach((cp) => {
      defaults[cp.courseCode] = buildDefaultUntaken(cp);
    });
    setUntakenByCourse(defaults);
    setLiveCoursePredsByCode({});
  }, [coursePredictions]);

  const selectedCourseBase = useMemo(
    () =>
      coursePredictions.find((c) => c.courseCode === selectedCourseCode) ||
      coursePredictions[0] ||
      null,
    [coursePredictions, selectedCourseCode]
  );

  useEffect(() => {
    if (!studentId || !selectedCourseBase?.courseCode || !selectedCourseBase.hasData) {
      setTargetAdvice(null);
      setPredictError("");
      return;
    }
    let active = true;
    setPredictError("");
    const untaken = untakenByCourse[selectedCourseBase.courseCode] || [];
    predictStudentCourse({
      studentId,
      courseCode: selectedCourseBase.courseCode,
      untakenAssessments: untaken,
      targetGrade,
    })
      .then((res) => {
        if (!active) return;
        setLiveCoursePredsByCode((prev) => ({
          ...prev,
          [selectedCourseBase.courseCode]: res.prediction,
        }));
        setTargetAdvice(res.targetAdvice);
      })
      .catch((err) => {
        if (active) {
          setTargetAdvice(null);
          setPredictError(err.message || "Unable to recalculate course prediction.");
        }
      });

    return () => {
      active = false;
    };
  }, [studentId, selectedCourseBase, untakenByCourse, targetGrade]);

  const mergedPredictions = useMemo(
    () =>
      coursePredictions.map((cp) => {
        const override = liveCoursePredsByCode[cp.courseCode];
        if (!override) return cp;
        return {
          ...cp,
          ...override,
          grade: override.predictedGrade,
          percentage: override.predictedPct,
          status: override.hasData ? "completed" : "incomplete",
        };
      }),
    [coursePredictions, liveCoursePredsByCode]
  );

  const selectedCoursePred = useMemo(
    () =>
      mergedPredictions.find((c) => c.courseCode === selectedCourseCode) ||
      mergedPredictions[0] ||
      null,
    [mergedPredictions, selectedCourseCode]
  );

  const livePredictedSemGpa = useMemo(() => {
    let qp = 0;
    let cr = 0;
    mergedPredictions.forEach((c) => {
      if (c.hasData && c.predictedGradePoints !== null && c.creditHours > 0) {
        qp += Number(c.predictedGradePoints) * Number(c.creditHours);
        cr += Number(c.creditHours);
      }
    });
    return cr > 0 ? Number((qp / cr).toFixed(2)) : predictedSemesterGpaResult.gpa;
  }, [mergedPredictions, predictedSemesterGpaResult.gpa]);

  const predictedOverallCgpa = useMemo(() => {
    const baseQp = Number(pastCgpaResult.totalQualityPoints || 0);
    const baseCr = Number(pastCgpaResult.totalCredits || 0);
    let addQp = 0;
    let addCr = 0;
    mergedPredictions.forEach((c) => {
      if (c.hasData && c.predictedGradePoints !== null && c.creditHours > 0) {
        addQp += Number(c.predictedGradePoints) * Number(c.creditHours);
        addCr += Number(c.creditHours);
      }
    });
    const totCr = baseCr + addCr;
    return totCr > 0 ? Number(((baseQp + addQp) / totCr).toFixed(2)) : 0;
  }, [pastCgpaResult, mergedPredictions]);

  const handleAddUntaken = (e) => {
    e.preventDefault();
    if (!selectedCoursePred) return;
    const w = Number(newWeight);
    const t = Number(newTotal);
    if (!w || w <= 0 || !t || t <= 0) return;

    const item = {
      id: `ut-${Date.now()}`,
      type: newType,
      title: newTitle.trim() || `${newType} (Untaken)`,
      totalMarks: t,
      weight: w,
    };

    setUntakenByCourse((prev) => ({
      ...prev,
      [selectedCoursePred.courseCode]: [...(prev[selectedCoursePred.courseCode] || []), item],
    }));
    setNewTitle("");
  };

  const handleRemoveUntaken = (courseCode, itemId) => {
    setUntakenByCourse((prev) => ({
      ...prev,
      [courseCode]: (prev[courseCode] || []).filter((i) => i.id !== itemId),
    }));
  };

  const semesterBreakdown = useMemo(() => {
    let qpTotal = 0;
    let crTotal = 0;
    const rows = currentCourseResults.map((c) => {
      const chosen = simulatedGrades[c.courseCode];
      const gp = chosen ? pointsByGrade.get(chosen.toUpperCase()) ?? null : null;
      if (gp !== null && c.creditHours > 0) {
        const qp = gp * c.creditHours;
        qpTotal += qp;
        crTotal += c.creditHours;
        return { ...c, included: true, gradePoints: gp, qualityPoints: qp };
      }
      return { ...c, included: false, gradePoints: null, qualityPoints: null };
    });
    const gpa = crTotal > 0 ? Number((qpTotal / crTotal).toFixed(2)) : 0;
    return { gpa, totalCredits: crTotal, totalQualityPoints: qpTotal, rows };
  }, [currentCourseResults, simulatedGrades, pointsByGrade]);

  const simulatedOverallCgpa = useMemo(() => {
    const totCr = Number(pastCgpaResult.totalCredits || 0) + semesterBreakdown.totalCredits;
    const totQp = Number(pastCgpaResult.totalQualityPoints || 0) + semesterBreakdown.totalQualityPoints;
    return totCr > 0 ? Number((totQp / totCr).toFixed(2)) : 0;
  }, [pastCgpaResult, semesterBreakdown]);

  const handleResetToActual = () => {
    const reset = {};
    currentCourseResults.forEach((c) => {
      reset[c.courseCode] = c.grade !== "Pending" ? c.grade : "";
    });
    setSimulatedGrades(reset);
  };

  const forecastColumns = [
    {
      key: "course",
      header: "Course",
      render: (cp) => (
        <span>
          <strong className="mono" style={{ color: "var(--accent-text)", marginRight: "6px" }}>
            {cp.courseCode}
          </strong>
          {cp.courseTitle}
        </span>
      ),
    },
    {
      key: "weight",
      header: "Assessed",
      align: "right",
      numeric: true,
      render: (cp) => `${cp.assessedWeight}% / 100%`,
    },
    {
      key: "soFar",
      header: "Earned Weight",
      align: "right",
      numeric: true,
      render: (cp) => (cp.hasData ? `${cp.weightedScoreSoFar}%` : "No marks"),
    },
    {
      key: "predictedPct",
      header: "Projected Final",
      align: "right",
      numeric: true,
      render: (cp) =>
        cp.hasData ? (
          <span>
            <strong>{cp.predictedPct}%</strong>{" "}
            <span style={{ color: "var(--text-secondary)", fontSize: "12px" }}>
              (±{cp.errorMarginPct}%)
            </span>
          </span>
        ) : (
          "-"
        ),
    },
    {
      key: "grade",
      header: "Projected Grade",
      render: (cp) => (
        <Badge
          tone={
            cp.predictedGrade === "F"
              ? "short"
              : cp.predictedGrade === "Pending"
                ? "neutral"
                : "safe"
          }
        >
          {cp.predictedGrade}
          {cp.predictedGradePoints !== null ? ` (${cp.predictedGradePoints.toFixed(2)})` : ""}
        </Badge>
      ),
    },
    {
      key: "method",
      header: "Method",
      render: (cp) => (
        <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{cp.methodLabel}</span>
      ),
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (cp) => {
        const isCurrent = selectedCoursePred?.courseCode === cp.courseCode;
        return (
          <Button
            variant={isCurrent ? "primary" : "secondary"}
            size="sm"
            onClick={() => setSelectedCourseCode(cp.courseCode)}
          >
            {isCurrent ? "Selected" : "Inspect"}
          </Button>
        );
      },
    },
  ];

  const breakdownRows = useMemo(() => {
    if (!selectedCoursePred) return [];
    const official = (selectedCoursePred.assessments || []).map((a) => ({ ...a, kind: "official" }));
    const estimated = (selectedCoursePred.estimatedAssessments || []).map((e) => ({
      ...e,
      kind: "estimated",
    }));
    return [...official, ...estimated];
  }, [selectedCoursePred]);

  const breakdownColumns = [
    {
      key: "title",
      header: "Assessment",
      render: (row) => (
        <div>
          <strong>{row.title}</strong>
          {row.kind === "estimated" && row.source && (
            <div style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{row.source}</div>
          )}
        </div>
      ),
    },
    { key: "type", header: "Type" },
    {
      key: "weight",
      header: "Weight",
      align: "right",
      numeric: true,
      render: (row) => `${row.weight}%`,
    },
    {
      key: "score",
      header: "Score",
      align: "right",
      numeric: true,
      render: (row) =>
        row.kind === "official" ? (
          <span>
            <strong>
              {row.obtained} / {row.totalMarks}
            </strong>{" "}
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
              ({((row.obtained / row.totalMarks) * 100).toFixed(0)}%)
            </span>
          </span>
        ) : (
          <span>
            <strong>
              ~{row.estimatedMarks} / {row.totalMarks}
            </strong>{" "}
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
              ({row.estimatedPct}%)
            </span>
          </span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) =>
        row.kind === "official" ? (
          <Badge tone="safe">Entered</Badge>
        ) : (
          <Badge tone="info">Estimated</Badge>
        ),
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (row) =>
        row.kind === "official" ? (
          <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Official</span>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleRemoveUntaken(selectedCoursePred.courseCode, row.id)}
          >
            Remove
          </Button>
        ),
    },
  ];

  const calcColumns = [
    {
      key: "course",
      header: "Course",
      render: (row) => (
        <span>
          <strong className="mono" style={{ color: "var(--accent-text)", marginRight: "6px" }}>
            {row.courseCode}
          </strong>
          {row.courseTitle}
        </span>
      ),
    },
    { key: "creditHours", header: "Credits", align: "right", numeric: true },
    {
      key: "pct",
      header: "Current Marks",
      align: "right",
      numeric: true,
      render: (row) => (row.percentage !== null ? `${row.percentage}%` : "Pending"),
    },
    {
      key: "grade",
      header: "Simulated Grade",
      render: (row) => (
        <SelectInput
          aria-label={`Simulated grade for ${row.courseCode}`}
          value={simulatedGrades[row.courseCode] ?? ""}
          onChange={(e) =>
            setSimulatedGrades((prev) => ({
              ...prev,
              [row.courseCode]: e.target.value,
            }))
          }
          style={{ maxWidth: "180px" }}
        >
          <option value="">Excluded (Pending)</option>
          {gradeOptions.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </SelectInput>
      ),
    },
    {
      key: "gp",
      header: "Grade Points",
      align: "right",
      numeric: true,
      render: (row) => (row.included ? row.gradePoints.toFixed(2) : "-"),
    },
    {
      key: "qp",
      header: "Quality Points",
      align: "right",
      numeric: true,
      render: (row) => (row.included ? row.qualityPoints.toFixed(2) : "-"),
    },
  ];

  const pastColumns = [
    { key: "term", header: "Term" },
    {
      key: "course",
      header: "Course",
      render: (item) => (
        <span>
          <strong className="mono" style={{ marginRight: "6px" }}>{item.courseCode}</strong>
          {item.courseTitle}
        </span>
      ),
    },
    { key: "creditHours", header: "Credits", align: "right", numeric: true },
    {
      key: "grade",
      header: "Grade",
      render: (item) => (
        <Badge tone={item.grade === "F" ? "short" : "safe"}>{item.grade}</Badge>
      ),
    },
    {
      key: "gp",
      header: "Grade Points",
      align: "right",
      numeric: true,
      render: (item) => Number(item.gradePoints || 0).toFixed(2),
    },
    {
      key: "qp",
      header: "Quality Points",
      align: "right",
      numeric: true,
      render: (item) => Number(item.qualityPoints || 0).toFixed(2),
    },
  ];

  return (
    <div className="aims-stack">
      <div className="aims-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="aims-page-title">Grades &amp; GPA Forecasts</h1>
          <p className="aims-page-subtitle">
            Inspect mid-semester predictions, simulate untaken assessments, and test what-if semester GPAs.
          </p>
        </div>
      </div>

      <div className="aims-tabs" role="tablist" aria-label="Grades and GPA tools" style={{ marginBottom: 0 }}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "predictor"}
          className={`aims-tab-btn ${mode === "predictor" ? "is-active" : ""}`}
          onClick={() => setMode("predictor")}
        >
          Mid-Semester Forecast
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "calculator"}
          className={`aims-tab-btn ${mode === "calculator" ? "is-active" : ""}`}
          onClick={() => setMode("calculator")}
        >
          What-If GPA Calculator
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "transcript"}
          className={`aims-tab-btn ${mode === "transcript" ? "is-active" : ""}`}
          onClick={() => setMode("transcript")}
        >
          Completed Transcript ({(pastCgpaResult.breakdown || pastResults || []).length})
        </button>
      </div>

      {mode === "predictor" && (
        <>
          <section className="aims-metric-strip" style={{ marginBottom: 0 }}>
            <div className="aims-metric-cell">
              <span className="aims-metric-label">Predicted Semester GPA</span>
              <span className="aims-metric-value">{livePredictedSemGpa.toFixed(2)}</span>
              <span className="aims-metric-meta">Mid-semester weighted projection</span>
            </div>
            <div className="aims-metric-cell">
              <span className="aims-metric-label">Projected Overall CGPA</span>
              <span className="aims-metric-value">{predictedOverallCgpa.toFixed(2)}</span>
              <span className="aims-metric-meta">
                Includes {pastCgpaResult.totalCredits} prior credits
              </span>
            </div>
            <div className="aims-metric-cell">
              <span className="aims-metric-label">Courses With Marks</span>
              <span className="aims-metric-value">
                {mergedPredictions.filter((c) => c.hasData).length} / {mergedPredictions.length}
              </span>
              <span className="aims-metric-meta">Active semester courses</span>
            </div>
            <div className="aims-metric-cell">
              <span className="aims-metric-label">Prior Completed CGPA</span>
              <span className="aims-metric-value">{Number(pastCgpaResult?.gpa || 0).toFixed(2)}</span>
              <span className="aims-metric-meta">Baseline standing</span>
            </div>
          </section>

          <GpaTrajectoryChart
            priorCgpa={pastCgpaResult?.gpa}
            predictedSemGpa={livePredictedSemGpa}
            projectedCgpa={predictedOverallCgpa}
            cutoff={policy?.probationCgpa ?? 2.0}
          />

          <section className="aims-surface">
            <div className="aims-surface-header">
              <div>
                <h2 className="aims-surface-title">Predicted Course Grades</h2>
                <p className="aims-surface-subtitle">
                  Untaken assessments are estimated from your current trajectory. Select a course to customize untaken items.
                </p>
              </div>
            </div>

            <DataTable
              columns={forecastColumns}
              rows={mergedPredictions}
              rowKey="courseCode"
              selectedKey={selectedCoursePred?.courseCode}
              emptyState={
                <EmptyState
                  title="No Enrolled Courses"
                  description="Course grade forecasts appear once you are enrolled in semester sections."
                />
              }
            />
          </section>

          {selectedCoursePred && (
            <section className="aims-surface">
              <div className="aims-surface-header">
                <div>
                  <h2 className="aims-surface-title">
                    Assessment Breakdown — {selectedCoursePred.courseCode}
                  </h2>
                  <p className="aims-surface-subtitle">
                    Entered marks alongside estimated scores for remaining assessments.
                  </p>
                </div>

                <div style={{ minWidth: "240px" }}>
                  <FormField label="Selected Course">
                    {(fieldProps) => (
                      <SelectInput
                        {...fieldProps}
                        value={selectedCoursePred.courseCode}
                        onChange={(e) => setSelectedCourseCode(e.target.value)}
                      >
                        {mergedPredictions.map((cp) => (
                          <option key={cp.courseCode} value={cp.courseCode}>
                            {cp.courseCode} — {cp.courseTitle}
                          </option>
                        ))}
                      </SelectInput>
                    )}
                  </FormField>
                </div>
              </div>

              {!selectedCoursePred.hasData ? (
                <EmptyState
                  title={`No Marks Entered for ${selectedCoursePred.courseCode}`}
                  description="Predictions and target grade advice activate as soon as your instructor enters the first graded assessment."
                />
              ) : (
                <div className="aims-stack">
                  <DataTable
                    columns={breakdownColumns}
                    rows={breakdownRows}
                    rowKey={(r) => `${r.kind}-${r.id}`}
                  />

                  <form
                    onSubmit={handleAddUntaken}
                    className="aims-form-grid"
                    style={{
                      padding: "var(--space-4)",
                      background: "var(--bg-canvas)",
                      borderRadius: "var(--radius-md)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <FormField label="Untaken Type">
                      {(fieldProps) => (
                        <SelectInput
                          {...fieldProps}
                          value={newType}
                          onChange={(e) => setNewType(e.target.value)}
                        >
                          {UNTAKEN_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </SelectInput>
                      )}
                    </FormField>

                    <FormField label="Title">
                      {(fieldProps) => (
                        <TextInput
                          {...fieldProps}
                          placeholder="e.g. Quiz 3"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                        />
                      )}
                    </FormField>

                    <FormField label="Total Marks">
                      {(fieldProps) => (
                        <TextInput
                          {...fieldProps}
                          type="number"
                          min="1"
                          value={newTotal}
                          onChange={(e) => setNewTotal(e.target.value)}
                        />
                      )}
                    </FormField>

                    <FormField label="Weight (%)">
                      {(fieldProps) => (
                        <TextInput
                          {...fieldProps}
                          type="number"
                          min="1"
                          max="100"
                          value={newWeight}
                          onChange={(e) => setNewWeight(e.target.value)}
                        />
                      )}
                    </FormField>

                    <div>
                      <Button type="submit" variant="secondary" style={{ width: "100%" }}>
                        + Add Untaken Item
                      </Button>
                    </div>
                  </form>

                  {predictError && (
                    <ErrorState title="Forecast Calculation Failed" message={predictError} />
                  )}

                  <StatusBanner
                    tone="info"
                    title="Target Grade Advisor:"
                    action={
                      <div style={{ minWidth: "130px" }}>
                        <SelectInput
                          aria-label="Target grade"
                          value={targetGrade}
                          onChange={(e) => setTargetGrade(e.target.value)}
                        >
                          {gradeOptions.map((g) => (
                            <option key={g} value={g}>
                              Target: {g}
                            </option>
                          ))}
                        </SelectInput>
                      </div>
                    }
                  >
                    {targetAdvice ? targetAdvice.message : "Select a target grade to evaluate required remaining score."}
                  </StatusBanner>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {mode === "calculator" && (
        <>
          <section className="aims-metric-strip" style={{ marginBottom: 0 }}>
            <div className="aims-metric-cell">
              <span className="aims-metric-label">Simulated Semester GPA</span>
              <span className="aims-metric-value">{semesterBreakdown.gpa.toFixed(2)}</span>
              <span className="aims-metric-meta">{semesterBreakdown.totalCredits} credits counted</span>
            </div>
            <div className="aims-metric-cell">
              <span className="aims-metric-label">Prior Completed CGPA</span>
              <span className="aims-metric-value">{Number(pastCgpaResult.gpa || 0).toFixed(2)}</span>
              <span className="aims-metric-meta">{pastCgpaResult.totalCredits} completed credits</span>
            </div>
            <div className="aims-metric-cell">
              <span className="aims-metric-label">Projected Overall CGPA</span>
              <span className="aims-metric-value">{simulatedOverallCgpa.toFixed(2)}</span>
              <span className="aims-metric-meta">Combined prior + simulated semester</span>
            </div>
            <div className="aims-metric-cell">
              <span className="aims-metric-label">Total Quality Points</span>
              <span className="aims-metric-value">{semesterBreakdown.totalQualityPoints.toFixed(2)}</span>
              <span className="aims-metric-meta">Current semester total</span>
            </div>
          </section>

          <section className="aims-surface">
            <div className="aims-surface-header">
              <div>
                <h2 className="aims-surface-title">Semester GPA What-If Calculator</h2>
                <p className="aims-surface-subtitle">
                  Pre-filled from your current marks. Adjust any course grade to preview semester GPA and overall CGPA.
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={handleResetToActual}>
                Reset to Current Marks
              </Button>
            </div>

            <DataTable
              columns={calcColumns}
              rows={semesterBreakdown.rows}
              rowKey="courseCode"
              emptyState={
                <EmptyState
                  title="No Courses to Simulate"
                  description="Active enrolled courses will appear here for grade simulation."
                />
              }
            />
          </section>
        </>
      )}

      {mode === "transcript" && (
        <section className="aims-surface">
          <div className="aims-surface-header">
            <div>
              <h2 className="aims-surface-title">Completed Semesters Transcript</h2>
              <p className="aims-surface-subtitle">
                Official prior course results included in your {Number(pastCgpaResult.gpa || 0).toFixed(2)} CGPA.
              </p>
            </div>
          </div>

          <DataTable
            columns={pastColumns}
            rows={pastCgpaResult.breakdown || []}
            rowKey={(item) => `${item.term}-${item.courseCode}`}
            emptyState={
              <EmptyState
                title="No Completed Semesters Yet"
                description="Completed prior semester courses and grades will appear here once finalized."
              />
            }
          />
        </section>
      )}
    </div>
  );
}

export default StudentGpaCalculator;
