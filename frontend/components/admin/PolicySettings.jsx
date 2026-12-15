import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  FormField,
  PageHeader,
  SelectInput,
  StatusBanner,
  TextInput,
} from "../ui";
import {
  activatePolicyPreset,
  addPrerequisiteRule,
  createPolicyPreset,
  removePrerequisiteRule,
  savePolicyChanges,
} from "../../services/adminService";
import { formatDateTime } from "../../utils/academics";

const POLICY_TABS = [
  { id: "rules", label: "Attendance & Probation" },
  { id: "grading", label: "Grading Scale" },
  { id: "prereqs", label: "Course Prerequisites" },
  { id: "logs", label: "Change History" },
];

function PolicySettings({ store, onStoreUpdated }) {
  const policies = store.policies || [];
  const courses = store.courses || [];
  const prerequisites = store.prerequisites || [];
  const policyLogs = store.policyLogs || [];

  const activePolicy = policies.find((policy) => policy.id === store.activePolicyId) || policies[0];

  const [subTab, setSubTab] = useState("rules");
  const [draft, setDraft] = useState(activePolicy || null);
  const [newPresetName, setNewPresetName] = useState("");
  const [courseCode, setCourseCode] = useState(courses[0]?.code || "");
  const [prereqCode, setPrereqCode] = useState(courses[1]?.code || courses[0]?.code || "");
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingPresetId, setPendingPresetId] = useState(null);
  const [pendingRemoveRule, setPendingRemoveRule] = useState(null);

  useEffect(() => {
    if (activePolicy) {
      setDraft(JSON.parse(JSON.stringify(activePolicy)));
    }
  }, [activePolicy?.id, store.policies]);

  useEffect(() => {
    if (!courseCode && courses[0]) setCourseCode(courses[0].code);
    if (!prereqCode && courses[0]) setPrereqCode(courses[0].code);
  }, [courses, courseCode, prereqCode]);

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

  const handleSavePolicy = async (event) => {
    event.preventDefault();
    setFeedback(null);
    setSaving(true);
    const res = await savePolicyChanges(draft);
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    onStoreUpdated(res.store);
    setFeedback({
      type: "success",
      text: `Policy "${draft.name}" saved. Attendance, grading, and standing modules now follow these rules.`,
    });
  };

  const handlePresetSwitch = async () => {
    if (!pendingPresetId) return;
    setBusy(true);
    const res = await activatePolicyPreset(pendingPresetId);
    setBusy(false);
    setPendingPresetId(null);
    if (res.ok) {
      onStoreUpdated(res.store);
      setFeedback({ type: "success", text: "Active policy preset switched." });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  const handleCreatePreset = async () => {
    if (!newPresetName.trim()) {
      setFeedback({ type: "error", text: "Enter a name for the new policy preset." });
      return;
    }
    setBusy(true);
    const res = await createPolicyPreset(newPresetName.trim(), draft);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setNewPresetName("");
    onStoreUpdated(res.store);
    setFeedback({
      type: "success",
      text: `Created and activated preset "${newPresetName.trim()}".`,
    });
  };

  const handleAddPrerequisite = async (event) => {
    event.preventDefault();
    setFeedback(null);
    setBusy(true);
    const res = await addPrerequisiteRule(courseCode, prereqCode);
    setBusy(false);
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

  const handleRemovePrerequisite = async () => {
    if (!pendingRemoveRule) return;
    setBusy(true);
    const res = await removePrerequisiteRule(pendingRemoveRule.id);
    setBusy(false);
    if (res.ok) {
      onStoreUpdated(res.store);
      setFeedback({ type: "info", text: "Prerequisite rule removed." });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
    setPendingRemoveRule(null);
  };

  if (!draft) return null;

  const pendingPreset = policies.find((policy) => policy.id === pendingPresetId) || null;

  const gradeColumns = [
    {
      key: "minPct",
      header: "Minimum Percentage",
      render: (row, index) => (
        <TextInput
          type="number"
          className="aims-mark-input"
          min="0"
          max="100"
          step="0.5"
          value={row.minPct}
          onChange={(event) => handleGradeRowChange(index, "minPct", event.target.value)}
          aria-label={`Minimum percentage for tier ${index + 1}`}
        />
      ),
    },
    {
      key: "grade",
      header: "Letter Grade",
      render: (row, index) => (
        <TextInput
          type="text"
          className="aims-mark-input"
          value={row.grade}
          onChange={(event) => handleGradeRowChange(index, "grade", event.target.value)}
          aria-label={`Letter grade for tier ${index + 1}`}
        />
      ),
    },
    {
      key: "points",
      header: "Grade Points",
      render: (row, index) => (
        <TextInput
          type="number"
          className="aims-mark-input"
          min="0"
          max="4"
          step="0.01"
          value={row.gradePoints}
          onChange={(event) => handleGradeRowChange(index, "gradePoints", event.target.value)}
          aria-label={`Grade points for tier ${index + 1}`}
        />
      ),
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (row, index) => (
        <button
          type="button"
          className="aims-btn aims-btn--secondary aims-btn--sm"
          onClick={() => removeGradeRow(index)}
          disabled={draft.gradeScale.length <= 1}
        >
          Remove
        </button>
      ),
    },
  ];

  const prerequisiteColumns = [
    {
      key: "course",
      header: "Course",
      render: (rule) => {
        const course = courses.find((item) => item.code === rule.courseCode);
        return (
          <div className="aims-cell-stack">
            <span className="aims-cell-strong">
              <span className="aims-code">{rule.courseCode}</span>{" "}
              {course ? course.title : ""}
            </span>
          </div>
        );
      },
    },
    {
      key: "prereq",
      header: "Requires Prerequisite",
      render: (rule) => {
        const course = courses.find((item) => item.code === rule.prereqCode);
        return (
          <div className="aims-cell-stack">
            <span className="aims-cell-strong">
              <span className="aims-code">{rule.prereqCode}</span>{" "}
              {course ? course.title : ""}
            </span>
          </div>
        );
      },
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (rule) => (
        <button
          type="button"
          className="aims-btn aims-btn--danger aims-btn--sm"
          onClick={() => setPendingRemoveRule(rule)}
        >
          Remove
        </button>
      ),
    },
  ];

  const logColumns = [
    {
      key: "change",
      header: "Change",
      render: (log) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">{log.field}</span>
          <span className="aims-cell-sub">{log.changedBy}</span>
        </div>
      ),
    },
    {
      key: "values",
      header: "Previous → New",
      render: (log) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-sub">From: {log.oldValue || "—"}</span>
          <span className="aims-cell-strong">To: {log.newValue || "—"}</span>
        </div>
      ),
    },
    {
      key: "time",
      header: "When",
      align: "right",
      render: (log) => <span className="aims-cell-sub">{formatDateTime(log.changedAt)}</span>,
    },
  ];

  return (
    <div className="aims-stack">
      <PageHeader
        title="Academic Policies"
        description="Attendance thresholds, grade scale, probation rules, and prerequisite chains used across AIMS."
        meta={
          <Badge tone="info" dot>
            Active: {activePolicy?.name || "Not configured"}
          </Badge>
        }
      />

      {feedback && (
        <StatusBanner
          tone={
            feedback.type === "error"
              ? "danger"
              : feedback.type === "success"
                ? "safe"
                : "info"
          }
        >
          {feedback.text}
        </StatusBanner>
      )}

      <div className="aims-tabs" role="tablist" aria-label="Policy sections">
        {POLICY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={subTab === tab.id}
            className={`aims-tab-btn ${subTab === tab.id ? "is-active" : ""}`}
            onClick={() => setSubTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === "rules" && (
        <>
          <section className="aims-surface" aria-labelledby="policy-presets-title">
            <div className="aims-surface-header">
              <div>
                <h2 id="policy-presets-title" className="aims-surface-title">
                  Policy Presets
                </h2>
                <p className="aims-surface-subtitle">
                  Switch the university-wide rules or save the current draft as a new preset.
                </p>
              </div>
            </div>

            <div className="aims-form-grid">
              <FormField label="Active Policy Preset" htmlFor="active-policy-preset">
                <SelectInput
                  id="active-policy-preset"
                  value={store.activePolicyId}
                  onChange={(event) => {
                    if (event.target.value !== store.activePolicyId) {
                      setPendingPresetId(event.target.value);
                    }
                  }}
                >
                  {policies.map((policy) => (
                    <option key={policy.id} value={policy.id}>
                      {policy.name}
                    </option>
                  ))}
                </SelectInput>
              </FormField>

              <FormField
                label="Create New Preset"
                htmlFor="new-preset-name"
                hint="Saves the current draft values under a new name and activates it."
              >
                <div className="aims-inline-control">
                  <TextInput
                    id="new-preset-name"
                    type="text"
                    placeholder="e.g. Summer Term Policy"
                    value={newPresetName}
                    onChange={(event) => setNewPresetName(event.target.value)}
                  />
                  <Button variant="secondary" onClick={handleCreatePreset} loading={busy}>
                    Create
                  </Button>
                </div>
              </FormField>
            </div>
          </section>

          <form className="aims-surface" onSubmit={handleSavePolicy} aria-labelledby="policy-rules-title">
            <div className="aims-surface-header">
              <div>
                <h2 id="policy-rules-title" className="aims-surface-title">
                  Attendance &amp; Probation Rules
                </h2>
                <p className="aims-surface-subtitle">
                  Applies to every section, teacher attendance sheet, and student standing
                  calculation.
                </p>
              </div>
              <Button type="submit" variant="primary" size="sm" loading={saving}>
                Save Policy Settings
              </Button>
            </div>

            <div className="aims-form-grid">
              <FormField
                label="Class Attendance Required (%)"
                htmlFor="class-threshold"
                hint="Minimum attendance to sit for the final exam."
              >
                <TextInput
                  id="class-threshold"
                  type="number"
                  min="1"
                  max="100"
                  value={draft.classAttendanceThreshold}
                  onChange={(event) =>
                    handleFieldChange("classAttendanceThreshold", event.target.value)
                  }
                />
              </FormField>

              <FormField
                label="Lab Attendance Required (%)"
                htmlFor="lab-threshold"
                hint="Minimum lab attendance for lab-based courses."
              >
                <TextInput
                  id="lab-threshold"
                  type="number"
                  min="1"
                  max="100"
                  value={draft.labAttendanceThreshold}
                  onChange={(event) => handleFieldChange("labAttendanceThreshold", event.target.value)}
                />
              </FormField>

              <FormField
                label="Warning Alert (Absences Left)"
                htmlFor="warning-margin"
                hint="Students are warned when this many absences remain."
              >
                <TextInput
                  id="warning-margin"
                  type="number"
                  min="0"
                  max="15"
                  value={draft.warningAbsencesMargin}
                  onChange={(event) => handleFieldChange("warningAbsencesMargin", event.target.value)}
                />
              </FormField>

              <FormField
                label="Teacher Edit Window (Days)"
                htmlFor="edit-window"
                hint="How long teachers can correct saved attendance."
              >
                <TextInput
                  id="edit-window"
                  type="number"
                  min="1"
                  max="60"
                  value={draft.attendanceEditWindowDays}
                  onChange={(event) => handleFieldChange("attendanceEditWindowDays", event.target.value)}
                />
              </FormField>

              <FormField
                label="Probation CGPA Cutoff"
                htmlFor="probation-cutoff"
                hint="Students below this CGPA require a recovery semester."
              >
                <TextInput
                  id="probation-cutoff"
                  type="number"
                  min="0"
                  max="4"
                  step="0.01"
                  value={draft.probationCgpa}
                  onChange={(event) => handleFieldChange("probationCgpa", event.target.value)}
                />
              </FormField>
            </div>
          </form>
        </>
      )}

      {subTab === "grading" && (
        <form className="aims-surface" onSubmit={handleSavePolicy} aria-labelledby="grading-scale-title">
          <div className="aims-surface-header">
            <div>
              <h2 id="grading-scale-title" className="aims-surface-title">
                University Grading Scale
              </h2>
              <p className="aims-surface-subtitle">
                Used by the GPA calculator, grade forecasts, and teacher marks sheets ({draft.name}).
              </p>
            </div>
            <div className="aims-row-actions">
              <button type="button" className="aims-btn aims-btn--secondary aims-btn--sm" onClick={addGradeRow}>
                Add Tier
              </button>
              <Button type="submit" variant="primary" size="sm" loading={saving}>
                Save Grading Scale
              </Button>
            </div>
          </div>

          <DataTable
            columns={gradeColumns}
            rows={draft.gradeScale}
            rowKey={(row, index) => `${row.grade}-${index}`}
            emptyState={
              <EmptyState
                title="No Grade Tiers"
                description="Add at least one percentage tier to define the grading scale."
                action={
                  <button
                    type="button"
                    className="aims-btn aims-btn--primary aims-btn--sm"
                    onClick={addGradeRow}
                  >
                    Add Tier
                  </button>
                }
              />
            }
          />
        </form>
      )}

      {subTab === "prereqs" && (
        <section className="aims-surface" aria-labelledby="prereq-rules-title">
          <div className="aims-surface-header">
            <div>
              <h2 id="prereq-rules-title" className="aims-surface-title">
                Course Prerequisite Rules
              </h2>
              <p className="aims-surface-subtitle">
                Defines the course chains enforced by the student prerequisite checker.
              </p>
            </div>
          </div>

          <form className="aims-form-grid" onSubmit={handleAddPrerequisite}>
            <FormField label="Course" htmlFor="prereq-course">
              <SelectInput
                id="prereq-course"
                value={courseCode}
                onChange={(event) => setCourseCode(event.target.value)}
              >
                {courses.map((course) => (
                  <option key={course.code} value={course.code}>
                    {course.code} — {course.title}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Requires Prerequisite" htmlFor="prereq-required">
              <SelectInput
                id="prereq-required"
                value={prereqCode}
                onChange={(event) => setPrereqCode(event.target.value)}
              >
                {courses.map((course) => (
                  <option key={course.code} value={course.code}>
                    {course.code} — {course.title}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <div className="aims-field is-actions">
              <Button type="submit" variant="primary" loading={busy}>
                Add Prerequisite Rule
              </Button>
            </div>
          </form>

          <DataTable
            columns={prerequisiteColumns}
            rows={prerequisites}
            rowKey="id"
            emptyState={
              <EmptyState
                title="No Prerequisite Rules"
                description="Add a rule above to enforce a course dependency for students."
              />
            }
          />
        </section>
      )}

      {subTab === "logs" && (
        <section className="aims-surface" aria-labelledby="policy-logs-title">
          <div className="aims-surface-header">
            <div>
              <h2 id="policy-logs-title" className="aims-surface-title">
                Policy &amp; Account Change History
              </h2>
              <p className="aims-surface-subtitle">
                Audit log of recent changes made by administrators.
              </p>
            </div>
          </div>

          <DataTable
            columns={logColumns}
            rows={policyLogs.slice(0, 20)}
            rowKey="id"
            emptyState={
              <EmptyState
                title="No Changes Recorded"
                description="Policy and account changes will be listed here with the administrator and timestamp."
              />
            }
          />
        </section>
      )}

      <ConfirmDialog
        open={Boolean(pendingPreset)}
        onClose={() => setPendingPresetId(null)}
        onConfirm={handlePresetSwitch}
        title="Switch active policy preset"
        description={
          pendingPreset
            ? `"${pendingPreset.name}" will become the active university policy for attendance, grading, and probation. Existing saved attendance and marks are not changed.`
            : ""
        }
        confirmLabel="Activate Preset"
        loading={busy}
      />

      <ConfirmDialog
        open={Boolean(pendingRemoveRule)}
        onClose={() => setPendingRemoveRule(null)}
        onConfirm={handleRemovePrerequisite}
        title="Remove prerequisite rule"
        description={
          pendingRemoveRule
            ? `${pendingRemoveRule.courseCode} will no longer require ${pendingRemoveRule.prereqCode}. Students will see the updated eligibility immediately.`
            : ""
        }
        confirmLabel="Remove Rule"
        tone="danger"
        loading={busy}
      />
    </div>
  );
}

export default PolicySettings;
