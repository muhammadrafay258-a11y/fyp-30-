import { useEffect, useMemo, useState } from "react";
import { predictStudentCourse } from "../../services/studentService";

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

  // Ask FastAPI backend to evaluate updated prediction when untaken items or target grade change
  useEffect(() => {
    if (!studentId || !selectedCourseBase?.courseCode || !selectedCourseBase.hasData) {
      setTargetAdvice(null);
      return;
    }
    let active = true;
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
      .catch(() => {
        if (active) setTargetAdvice(null);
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

  // Interactive What-If Calculator breakdown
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

  return (
    <div>
      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${mode === "predictor" ? "active" : ""}`}
          onClick={() => setMode("predictor")}
        >
          Mid-Semester GPA Predictor
        </button>
        <button
          type="button"
          className={`subtab-btn ${mode === "calculator" ? "active" : ""}`}
          onClick={() => setMode("calculator")}
        >
          Semester GPA &amp; CGPA Calculator
        </button>
      </div>

      {mode === "predictor" && (
        <>
          <div className="dashboard-cards">
            <div className="dashboard-card">
              <h3>Predicted Semester GPA</h3>
              <h2>{livePredictedSemGpa.toFixed(2)}</h2>
              <p>Calculated by FastAPI from mid-semester marks</p>
            </div>

            <div className="dashboard-card">
              <h3>Projected Overall CGPA</h3>
              <h2>{predictedOverallCgpa.toFixed(2)}</h2>
              <p>Includes {pastCgpaResult.totalCredits} prior completed credits</p>
            </div>

            <div className="dashboard-card">
              <h3>Courses with Marks</h3>
              <h2>
                {mergedPredictions.filter((c) => c.hasData).length} / {mergedPredictions.length}
              </h2>
              <p>Live from PostgreSQL assessments</p>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Predicted Course Grades (Mid-Semester)</h2>
                <p>
                  Untaken quizzes, assignments, and exams are auto-estimated by the backend. Click
                  any course to inspect or add untaken items.
                </p>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Assessed Weight</th>
                    <th>Score So Far</th>
                    <th>Predicted Final %</th>
                    <th>Predicted Grade</th>
                    <th>Method</th>
                  </tr>
                </thead>
                <tbody>
                  {mergedPredictions.map((cp) => (
                    <tr
                      key={cp.courseCode}
                      onClick={() => setSelectedCourseCode(cp.courseCode)}
                      style={{
                        cursor: "pointer",
                        background:
                          selectedCoursePred?.courseCode === cp.courseCode ? "#f5f7ff" : undefined,
                      }}
                    >
                      <td>
                        <strong>{cp.courseCode}</strong> — {cp.courseTitle}
                      </td>
                      <td>{cp.assessedWeight}% / 100%</td>
                      <td>{cp.hasData ? `${cp.weightedScoreSoFar}%` : "No marks yet"}</td>
                      <td>
                        {cp.hasData ? (
                          <>
                            <strong>{cp.predictedPct}%</strong>{" "}
                            <span className="summary-text">(±{cp.errorMarginPct}%)</span>
                          </>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            cp.predictedGrade === "F"
                              ? "short"
                              : cp.predictedGrade === "Pending"
                                ? "neutral"
                                : "safe"
                          }`}
                        >
                          {cp.predictedGrade}
                          {cp.predictedGradePoints !== null
                            ? ` (${cp.predictedGradePoints.toFixed(2)})`
                            : ""}
                        </span>
                      </td>
                      <td>
                        <span className="summary-text">{cp.methodLabel}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {selectedCoursePred && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <h2>
                    Assessment Breakdown &amp; Auto-Prediction — {selectedCoursePred.courseCode}
                  </h2>
                  <p>
                    Entered marks from PostgreSQL alongside auto-estimated scores for untaken
                    assessments (e.g., Quiz 3, Quiz 4, Lab, Final).
                  </p>
                </div>

                <div className="field-group" style={{ minWidth: "240px" }}>
                  <select
                    value={selectedCoursePred.courseCode}
                    onChange={(e) => setSelectedCourseCode(e.target.value)}
                  >
                    {mergedPredictions.map((cp) => (
                      <option key={cp.courseCode} value={cp.courseCode}>
                        {cp.courseCode} — {cp.courseTitle}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!selectedCoursePred.hasData ? (
                <div className="banner info">
                  <span>
                    No marks have been entered for <strong>{selectedCoursePred.courseCode}</strong>{" "}
                    yet. Predictions will appear once your teacher saves an assessment.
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
                          <th>Score</th>
                          <th>Status</th>
                          <th>Action</th>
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
                              <strong>
                                {asm.obtained} / {asm.totalMarks}
                              </strong>{" "}
                              <span className="summary-text">
                                ({((asm.obtained / asm.totalMarks) * 100).toFixed(0)}%)
                              </span>
                            </td>
                            <td>
                              <span className="badge safe">Entered</span>
                            </td>
                            <td>
                              <span className="summary-text">Official</span>
                            </td>
                          </tr>
                        ))}

                        {(selectedCoursePred.estimatedAssessments || []).map((est) => (
                          <tr key={est.id} style={{ background: "#fafbff" }}>
                            <td>
                              <strong>{est.title}</strong>
                              <div className="summary-text">{est.source}</div>
                            </td>
                            <td>{est.type}</td>
                            <td>{est.weight}%</td>
                            <td>
                              <strong>
                                ~{est.estimatedMarks} / {est.totalMarks}
                              </strong>{" "}
                              <span className="summary-text">({est.estimatedPct}%)</span>
                            </td>
                            <td>
                              <span className="badge info">Auto-Estimated</span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-outline btn-sm"
                                onClick={() =>
                                  handleRemoveUntaken(selectedCoursePred.courseCode, est.id)
                                }
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <form
                    onSubmit={handleAddUntaken}
                    className="form-grid"
                    style={{
                      padding: "14px",
                      background: "#f8fafc",
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <div className="field-group">
                      <label>Add Untaken Assessment Type</label>
                      <select value={newType} onChange={(e) => setNewType(e.target.value)}>
                        {UNTAKEN_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field-group">
                      <label>Title (e.g. Quiz 3)</label>
                      <input
                        type="text"
                        placeholder="e.g. Quiz 3 or Lab Quiz 2"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                      />
                    </div>
                    <div className="field-group">
                      <label>Total Marks</label>
                      <input
                        type="number"
                        min="1"
                        value={newTotal}
                        onChange={(e) => setNewTotal(e.target.value)}
                      />
                    </div>
                    <div className="field-group">
                      <label>Weight (%)</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={newWeight}
                        onChange={(e) => setNewWeight(e.target.value)}
                      />
                    </div>
                    <div className="field-group" style={{ justifyContent: "flex-end" }}>
                      <button type="submit" className="btn-outline">
                        + Add &amp; Auto-Predict
                      </button>
                    </div>
                  </form>

                  <div
                    className="banner info"
                    style={{ marginTop: "14px", marginBottom: 0, alignItems: "center" }}
                  >
                    <div>
                      <strong>Target Grade Advisor:</strong>{" "}
                      {targetAdvice ? targetAdvice.message : "Select a target grade."}
                    </div>
                    <div className="btn-group">
                      <label style={{ fontSize: "13px", fontWeight: 600 }}>Target Grade:</label>
                      <select
                        value={targetGrade}
                        onChange={(e) => setTargetGrade(e.target.value)}
                        style={{
                          padding: "6px 10px",
                          borderRadius: "6px",
                          border: "1px solid #93c5fd",
                          background: "#ffffff",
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
        </>
      )}

      {mode === "calculator" && (
        <>
          <div className="dashboard-cards">
            <div className="dashboard-card">
              <h3>Semester GPA</h3>
              <h2>{semesterBreakdown.gpa.toFixed(2)}</h2>
              <p>{semesterBreakdown.totalCredits} credit hours counted</p>
            </div>

            <div className="dashboard-card">
              <h3>Prior CGPA</h3>
              <h2>{Number(pastCgpaResult.gpa || 0).toFixed(2)}</h2>
              <p>{pastCgpaResult.totalCredits} completed credit hours</p>
            </div>

            <div className="dashboard-card">
              <h3>Projected Overall CGPA</h3>
              <h2>{simulatedOverallCgpa.toFixed(2)}</h2>
              <p>Combined prior + current semester</p>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Semester GPA What-If Calculator</h2>
                <p>
                  Pre-filled from your current marks. Change any grade to test your semester GPA
                  and overall CGPA.
                </p>
              </div>
              <button type="button" className="btn-outline btn-sm" onClick={handleResetToActual}>
                Reset to Current Marks
              </button>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Course</th>
                    <th>Credits</th>
                    <th>Current Marks %</th>
                    <th>Grade</th>
                    <th>Grade Points</th>
                    <th>Quality Points</th>
                  </tr>
                </thead>
                <tbody>
                  {semesterBreakdown.rows.map((row) => (
                    <tr key={row.courseCode}>
                      <td>
                        <strong>{row.courseCode}</strong> — {row.courseTitle}
                      </td>
                      <td>{row.creditHours}</td>
                      <td>{row.percentage !== null ? `${row.percentage}%` : "Pending"}</td>
                      <td>
                        <select
                          value={simulatedGrades[row.courseCode] ?? ""}
                          onChange={(e) =>
                            setSimulatedGrades((prev) => ({
                              ...prev,
                              [row.courseCode]: e.target.value,
                            }))
                          }
                          style={{
                            padding: "6px 10px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                          }}
                        >
                          <option value="">Excluded (Pending)</option>
                          {gradeOptions.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>{row.included ? row.gradePoints.toFixed(2) : "-"}</td>
                      <td>{row.included ? row.qualityPoints.toFixed(2) : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Completed Semesters Breakdown</h2>
                <p>Official past results included in your CGPA calculation.</p>
              </div>
            </div>

            {(pastCgpaResult.breakdown || pastResults || []).length === 0 ? (
              <p className="summary-text">No completed semester results available yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Term</th>
                      <th>Course</th>
                      <th>Credits</th>
                      <th>Grade</th>
                      <th>Grade Points</th>
                      <th>Quality Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(pastCgpaResult.breakdown || []).map((item) => (
                      <tr key={`${item.term}-${item.courseCode}`}>
                        <td>{item.term}</td>
                        <td>
                          <strong>{item.courseCode}</strong> — {item.courseTitle}
                        </td>
                        <td>{item.creditHours}</td>
                        <td>
                          <span className={`badge ${item.grade === "F" ? "short" : "safe"}`}>
                            {item.grade}
                          </span>
                        </td>
                        <td>{Number(item.gradePoints || 0).toFixed(2)}</td>
                        <td>{Number(item.qualityPoints || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default StudentGpaCalculator;
