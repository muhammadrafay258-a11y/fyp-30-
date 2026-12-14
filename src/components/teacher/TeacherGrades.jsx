import { useEffect, useMemo, useState } from "react";
import {
  getGradeFromPercentage,
  saveAssessmentAndMarks,
} from "../../services/teacherService";

const ASSESSMENT_TYPES = ["Quiz", "Assignment", "Mid-Term", "Lab", "Project", "Final"];

function TeacherGrades({
  sections,
  selectedSectionId,
  onSelectSection,
  assessments,
  policy,
  teacherName,
  onAssessmentsUpdated,
}) {
  const section = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) || sections[0],
    [sections, selectedSectionId]
  );

  const todayStr = new Date().toISOString().slice(0, 10);

  const [editingAssessmentId, setEditingAssessmentId] = useState(null);
  const [type, setType] = useState("Quiz");
  const [title, setTitle] = useState("");
  const [totalMarks, setTotalMarks] = useState("10");
  const [weight, setWeight] = useState("5");
  const [assessmentDate, setAssessmentDate] = useState(todayStr);
  const [marksByStudent, setMarksByStudent] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);

  const sectionAssessments = useMemo(
    () => assessments.filter((a) => a.sectionId === section?.id),
    [assessments, section]
  );

  const totalUsedWeight = useMemo(
    () => sectionAssessments.reduce((sum, a) => sum + Number(a.weight || 0), 0),
    [sectionAssessments]
  );

  const resetForm = (targetSection = section) => {
    setEditingAssessmentId(null);
    setType("Quiz");
    setTitle("");
    setTotalMarks("10");
    setWeight("5");
    setAssessmentDate(todayStr);
    const blank = {};
    (targetSection?.students || []).forEach((stu) => {
      blank[stu.id] = "";
    });
    setMarksByStudent(blank);
  };

  useEffect(() => {
    if (!section) return;
    resetForm(section);
    setFeedback(null);
  }, [section?.id]);

  const startEditAssessment = (asm) => {
    setEditingAssessmentId(asm.id);
    setType(asm.type);
    setTitle(asm.title);
    setTotalMarks(String(asm.totalMarks));
    setWeight(String(asm.weight));
    setAssessmentDate(asm.assessmentDate || todayStr);

    const loaded = {};
    section.students.forEach((stu) => {
      const val = asm.marks?.[stu.id];
      loaded[stu.id] = val !== undefined && val !== null ? String(val) : "";
    });
    setMarksByStudent(loaded);
    setFeedback({
      type: "info",
      text: `Editing "${asm.title}". Update marks or assessment details below and click Save Changes.`,
    });
  };

  const handleMarkChange = (studentId, val) => {
    setMarksByStudent((prev) => ({
      ...prev,
      [studentId]: val,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!section) return;

    setSaving(true);
    setFeedback(null);

    const result = await saveAssessmentAndMarks({
      section,
      assessmentId: editingAssessmentId,
      type,
      title,
      totalMarks,
      weight,
      assessmentDate,
      marksByStudent,
      enteredBy: teacherName,
    });

    setSaving(false);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.error });
      return;
    }

    onAssessmentsUpdated(result.assessments);
    const savedTitle = title.trim();
    const wasEditing = Boolean(editingAssessmentId);
    resetForm(section);
    setFeedback({
      type: "success",
      text: wasEditing
        ? `Updated grades for "${savedTitle}" in ${section.courseCode} (${section.sectionName}).`
        : `Saved grades for "${savedTitle}" in ${section.courseCode} (${section.sectionName}).`,
    });
  };

  if (!section) return null;

  const numericTotal = Number(totalMarks) || 0;

  return (
    <div>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>
              {editingAssessmentId
                ? "Edit Assessment & Student Grades"
                : "Enter Grades / Assessment Marks"}
            </h2>
            <p>
              Define an assessment and enter obtained marks per student. Total section weight
              cannot exceed 100%.
            </p>
          </div>
          {editingAssessmentId && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                resetForm(section);
                setFeedback(null);
              }}
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="weight-bar-wrap">
          <div className="weight-bar-top">
            <span>
              Section Assessment Weight Used ({section.courseCode} — {section.sectionName})
            </span>
            <span>
              {totalUsedWeight}% / 100% ({Math.max(0, 100 - totalUsedWeight)}% remaining)
            </span>
          </div>
          <div className="weight-bar-track">
            <div
              className="weight-bar-fill"
              style={{ width: `${Math.min(100, totalUsedWeight)}%` }}
            />
          </div>
        </div>

        {feedback && (
          <div className={`banner ${feedback.type}`}>
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field-group">
              <label>Assigned Section</label>
              <select
                value={section.id}
                onChange={(e) => onSelectSection(e.target.value)}
                disabled={Boolean(editingAssessmentId)}
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.courseCode} — {s.courseTitle} ({s.sectionName})
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label>Assessment Type</label>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {ASSESSMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label>Assessment Title</label>
              <input
                type="text"
                placeholder="e.g. Quiz 2 — Inheritance"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label>Total Marks</label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label>Weight (%)</label>
              <input
                type="number"
                min="0.5"
                max="100"
                step="0.5"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label>Date</label>
              <input
                type="date"
                value={assessmentDate}
                onChange={(e) => setAssessmentDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reg. Number</th>
                  <th>Student Name</th>
                  <th>Obtained Marks (out of {numericTotal || "-"})</th>
                  <th>Percentage</th>
                  <th>Grade (COMSATS)</th>
                </tr>
              </thead>
              <tbody>
                {section.students.map((stu) => {
                  const rawVal = marksByStudent[stu.id];
                  const hasValue = rawVal !== "" && rawVal !== undefined;
                  const numVal = Number(rawVal);
                  const isValidNum =
                    hasValue && !Number.isNaN(numVal) && numVal >= 0 && numVal <= numericTotal && numericTotal > 0;
                  const pct = isValidNum ? ((numVal / numericTotal) * 100).toFixed(1) : null;
                  const gradeInfo = pct !== null ? getGradeFromPercentage(pct, policy) : { grade: "-" };

                  return (
                    <tr key={stu.id}>
                      <td>{stu.regNo}</td>
                      <td>{stu.name}</td>
                      <td>
                        <input
                          type="number"
                          className="marks-input"
                          min="0"
                          max={numericTotal || undefined}
                          step="0.5"
                          placeholder="0"
                          value={rawVal ?? ""}
                          onChange={(e) => handleMarkChange(stu.id, e.target.value)}
                          required
                        />
                      </td>
                      <td>{pct !== null ? `${pct}%` : "-"}</td>
                      <td>
                        <span
                          className={`badge ${
                            gradeInfo.grade === "F"
                              ? "short"
                              : gradeInfo.grade === "-"
                                ? "neutral"
                                : "safe"
                          }`}
                        >
                          {gradeInfo.grade}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="panel-footer">
            <span className="summary-text">
              Audit trail: Saved as <strong>{teacherName}</strong>
            </span>
            <div className="btn-group">
              {editingAssessmentId && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    resetForm(section);
                    setFeedback(null);
                  }}
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingAssessmentId
                    ? "Save Changes"
                    : "Save Assessment & Grades"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Saved Assessments with Re-Edit Option */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Saved Assessments & Grades — {section.courseCode} ({section.sectionName})</h2>
            <p>Click Edit Grades on any assessment if marks or details were entered incorrectly.</p>
          </div>
        </div>

        {sectionAssessments.length === 0 ? (
          <p className="summary-text">No assessments recorded for this section yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Date</th>
                  <th>Total Marks</th>
                  <th>Weight</th>
                  <th>Class Avg</th>
                  <th>Updated By</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {sectionAssessments.map((asm) => {
                  const vals = section.students
                    .map((s) => asm.marks?.[s.id])
                    .filter((v) => v !== undefined && v !== null);
                  const avgPct =
                    vals.length > 0 && asm.totalMarks > 0
                      ? (
                          (vals.reduce((a, b) => a + Number(b), 0) /
                            vals.length /
                            asm.totalMarks) *
                          100
                        ).toFixed(1)
                      : "-";
                  const isBeingEdited = editingAssessmentId === asm.id;

                  return (
                    <tr key={asm.id}>
                      <td>
                        <strong>{asm.title}</strong>
                      </td>
                      <td>{asm.type}</td>
                      <td>{asm.assessmentDate}</td>
                      <td>{asm.totalMarks}</td>
                      <td>{asm.weight}%</td>
                      <td>{avgPct !== "-" ? `${avgPct}%` : "-"}</td>
                      <td>
                        {asm.enteredBy} · {new Date(asm.updatedAt).toLocaleDateString()}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`btn-sm ${isBeingEdited ? "btn-primary" : "btn-outline"}`}
                          onClick={() => startEditAssessment(asm)}
                        >
                          {isBeingEdited ? "Editing..." : "Edit Grades"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cumulative Student Gradebook Summary */}
      {sectionAssessments.length > 0 && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Section Gradebook Summary</h2>
              <p>Current weighted standing across the {totalUsedWeight}% assessed so far.</p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reg. Number</th>
                  <th>Student Name</th>
                  {sectionAssessments.map((asm) => (
                    <th key={asm.id}>
                      {asm.title} ({asm.weight}%)
                    </th>
                  ))}
                  <th>Weighted %</th>
                  <th>Current Grade</th>
                </tr>
              </thead>
              <tbody>
                {section.students.map((stu) => {
                  let earnedWeight = 0;
                  let assessedWeight = 0;

                  sectionAssessments.forEach((asm) => {
                    const mark = asm.marks?.[stu.id];
                    if (mark !== undefined && mark !== null && asm.totalMarks > 0) {
                      earnedWeight += (Number(mark) / Number(asm.totalMarks)) * Number(asm.weight);
                      assessedWeight += Number(asm.weight);
                    }
                  });

                  const currentPct =
                    assessedWeight > 0 ? ((earnedWeight / assessedWeight) * 100).toFixed(1) : null;
                  const gradeInfo =
                    currentPct !== null ? getGradeFromPercentage(currentPct, policy) : { grade: "-" };

                  return (
                    <tr key={stu.id}>
                      <td>{stu.regNo}</td>
                      <td>{stu.name}</td>
                      {sectionAssessments.map((asm) => (
                        <td key={asm.id}>
                          {asm.marks?.[stu.id] !== undefined
                            ? `${asm.marks[stu.id]} / ${asm.totalMarks}`
                            : "-"}
                        </td>
                      ))}
                      <td>{currentPct !== null ? `${currentPct}%` : "-"}</td>
                      <td>
                        <span
                          className={`badge ${
                            gradeInfo.grade === "F"
                              ? "short"
                              : gradeInfo.grade === "-"
                                ? "neutral"
                                : "safe"
                          }`}
                        >
                          {gradeInfo.grade}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherGrades;
