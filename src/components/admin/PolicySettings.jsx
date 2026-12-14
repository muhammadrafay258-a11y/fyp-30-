import { useEffect, useState } from "react";
import {
  activatePolicyPreset,
  addPrerequisiteRule,
  createPolicyPreset,
  removePrerequisiteRule,
  savePolicyChanges,
} from "../../services/adminService";
import { COMSATS_DEFAULT_POLICY } from "../../services/aimsStore";

function PolicySettings({ store, adminName, onStoreUpdated }) {
  const activePolicy =
    store.policies.find((p) => p.id === store.activePolicyId) ||
    store.policies[0] ||
    COMSATS_DEFAULT_POLICY;

  const [subTab, setSubTab] = useState("rules");
  const [draft, setDraft] = useState(activePolicy);
  const [newPresetName, setNewPresetName] = useState("");
  const [courseCode, setCourseCode] = useState(store.courses[0]?.code || "");
  const [prereqCode, setPrereqCode] = useState(store.courses[1]?.code || "");
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(activePolicy)));
  }, [activePolicy.id, store.policies]);

  const handleFieldChange = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handleGradeRowChange = (index, field, value) => {
    setDraft((prev) => {
      const nextScale = prev.gradeScale.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row
      );
      return { ...prev, gradeScale: nextScale };
    });
  };

  const addGradeRow = () => {
    setDraft((prev) => ({
      ...prev,
      gradeScale: [...prev.gradeScale, { minPct: 0, grade: "", gradePoints: 0 }],
    }));
  };

  const removeGradeRow = (index) => {
    setDraft((prev) => ({
      ...prev,
      gradeScale: prev.gradeScale.filter((_, idx) => idx !== index),
    }));
  };

  const handleSavePolicy = (e) => {
    e.preventDefault();
    setFeedback(null);
    const res = savePolicyChanges(draft, adminName);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    onStoreUpdated(res.store);
    setFeedback({
      type: "success",
      text: `Policy "${draft.name}" saved. All attendance, GPA, and probation modules now follow these rules.`,
    });
  };

  const handleRestoreComsats = () => {
    const restored = {
      ...COMSATS_DEFAULT_POLICY,
      id: draft.id,
      name: draft.name,
    };
    setDraft(restored);
    setFeedback({
      type: "info",
      text: "Loaded COMSATS defaults into the form. Click Save Policy Settings to apply.",
    });
  };

  const handlePresetSwitch = (presetId) => {
    const res = activatePolicyPreset(presetId, adminName);
    if (res.ok) {
      onStoreUpdated(res.store);
      setFeedback({ type: "success", text: "Active policy preset switched." });
    }
  };

  const handleCreatePreset = () => {
    const res = createPolicyPreset(newPresetName, draft, adminName);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setNewPresetName("");
    onStoreUpdated(res.store);
    setFeedback({ type: "success", text: `Created and activated preset "${res.preset.name}".` });
  };

  const handleAddPrerequisite = (e) => {
    e.preventDefault();
    const res = addPrerequisiteRule(courseCode, prereqCode, adminName);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    onStoreUpdated(res.store);
    setFeedback({
      type: "success",
      text: `Prerequisite added: ${courseCode} now requires ${prereqCode}.`,
    });
  };

  const handleRemovePrerequisite = (ruleId) => {
    const res = removePrerequisiteRule(ruleId, adminName);
    if (res.ok) {
      onStoreUpdated(res.store);
      setFeedback({ type: "info", text: "Prerequisite rule removed." });
    }
  };

  return (
    <div>
      {feedback && (
        <div className={`banner ${feedback.type}`}>
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${subTab === "rules" ? "active" : ""}`}
          onClick={() => setSubTab("rules")}
        >
          Attendance &amp; Probation Rules
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "grading" ? "active" : ""}`}
          onClick={() => setSubTab("grading")}
        >
          Grading Scale
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "prereqs" ? "active" : ""}`}
          onClick={() => setSubTab("prereqs")}
        >
          Course Prerequisites
        </button>
        <button
          type="button"
          className={`subtab-btn ${subTab === "logs" ? "active" : ""}`}
          onClick={() => setSubTab("logs")}
        >
          Change History
        </button>
      </div>

      {subTab === "rules" && (
        <>
          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>University Policy Presets</h2>
                <p>Switch active university rules or save a new policy preset.</p>
              </div>
              <button type="button" className="btn-outline btn-sm" onClick={handleRestoreComsats}>
                Restore COMSATS Defaults
              </button>
            </div>

            <div className="form-grid">
              <div className="field-group">
                <label>Active Policy Preset</label>
                <select
                  value={store.activePolicyId}
                  onChange={(e) => handlePresetSwitch(e.target.value)}
                >
                  {store.policies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label>Create New Preset</label>
                <div className="btn-group">
                  <input
                    type="text"
                    placeholder="e.g. Summer Term Policy"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button type="button" className="btn-outline" onClick={handleCreatePreset}>
                    Create
                  </button>
                </div>
              </div>
            </div>
          </div>

          <form className="panel" onSubmit={handleSavePolicy}>
            <div className="panel-header">
              <div>
                <h2>Exam Attendance &amp; Probation Policies</h2>
                <p>
                  Example: 80% minimum attendance required to appear in exams and 2.00 CGPA
                  probation threshold.
                </p>
              </div>
              <button type="submit" className="btn-primary">
                Save Policy Settings
              </button>
            </div>

            <div className="form-grid">
              <div className="field-group">
                <label>Class Attendance Required (%)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={draft.classAttendanceThreshold}
                  onChange={(e) => handleFieldChange("classAttendanceThreshold", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label>Lab Attendance Required (%)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={draft.labAttendanceThreshold}
                  onChange={(e) => handleFieldChange("labAttendanceThreshold", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label>Warning Alert (Absences Left)</label>
                <input
                  type="number"
                  min="0"
                  max="15"
                  value={draft.warningAbsencesMargin}
                  onChange={(e) => handleFieldChange("warningAbsencesMargin", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label>Teacher Edit Window (Days)</label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={draft.attendanceEditWindowDays}
                  onChange={(e) => handleFieldChange("attendanceEditWindowDays", e.target.value)}
                />
              </div>

              <div className="field-group">
                <label>Probation CGPA Cutoff</label>
                <input
                  type="number"
                  min="0"
                  max="4"
                  step="0.01"
                  value={draft.probationCgpa}
                  onChange={(e) => handleFieldChange("probationCgpa", e.target.value)}
                />
              </div>
            </div>
          </form>
        </>
      )}

      {subTab === "grading" && (
        <form className="panel" onSubmit={handleSavePolicy}>
          <div className="panel-header">
            <div>
              <h2>University Grading Scale ({draft.name})</h2>
              <p>Used across GPA Calculator, GPA Predictor, and Teacher Marks.</p>
            </div>
            <div className="btn-group">
              <button type="button" className="btn-outline btn-sm" onClick={addGradeRow}>
                + Add Tier
              </button>
              <button type="submit" className="btn-primary">
                Save Grading Scale
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Min Percentage (%)</th>
                  <th>Letter Grade</th>
                  <th>Grade Points</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {draft.gradeScale.map((row, index) => (
                  <tr key={`${index}-${row.grade}`}>
                    <td>
                      <input
                        type="number"
                        className="marks-input"
                        min="0"
                        max="100"
                        step="0.5"
                        value={row.minPct}
                        onChange={(e) => handleGradeRowChange(index, "minPct", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="marks-input"
                        value={row.grade}
                        onChange={(e) => handleGradeRowChange(index, "grade", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="marks-input"
                        min="0"
                        max="4"
                        step="0.01"
                        value={row.gradePoints}
                        onChange={(e) => handleGradeRowChange(index, "gradePoints", e.target.value)}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-outline btn-sm"
                        onClick={() => removeGradeRow(index)}
                        disabled={draft.gradeScale.length <= 1}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>
      )}

      {subTab === "prereqs" && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Course Prerequisite Rules</h2>
              <p>Defines course chains used by the Student Prerequisite Checker.</p>
            </div>
          </div>

          <form className="form-grid" onSubmit={handleAddPrerequisite}>
            <div className="field-group">
              <label>Course</label>
              <select value={courseCode} onChange={(e) => setCourseCode(e.target.value)}>
                {store.courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label>Requires Prerequisite</label>
              <select value={prereqCode} onChange={(e) => setPrereqCode(e.target.value)}>
                {store.courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group" style={{ justifyContent: "flex-end" }}>
              <button type="submit" className="btn-primary">
                Add Prerequisite Rule
              </button>
            </div>
          </form>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Requires Prerequisite</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {store.prerequisites.map((rule) => {
                  const c = store.courses.find((x) => x.code === rule.courseCode);
                  const p = store.courses.find((x) => x.code === rule.prereqCode);
                  return (
                    <tr key={rule.id}>
                      <td>
                        <strong>{rule.courseCode}</strong> {c ? `— ${c.title}` : ""}
                      </td>
                      <td>
                        <strong>{rule.prereqCode}</strong> {p ? `— ${p.title}` : ""}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          onClick={() => handleRemovePrerequisite(rule.id)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "logs" && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Policy &amp; Account Change History</h2>
              <p>Audit log of recent changes made by administrators.</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Change</th>
                  <th>Old Value</th>
                  <th>New Value</th>
                  <th>By</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {(store.policyLogs || []).slice(0, 15).map((log) => (
                  <tr key={log.id}>
                    <td>{log.field}</td>
                    <td>{log.oldValue}</td>
                    <td>{log.newValue}</td>
                    <td>{log.changedBy}</td>
                    <td>{new Date(log.changedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default PolicySettings;
