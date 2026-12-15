import { useEffect, useMemo, useRef, useState } from "react";
import {
  getGradeFromPercentage,
  saveAssessmentAndMarks,
} from "../../services/teacherService";
import {
  Badge,
  DataTable,
  EmptyState,
  FormField,
  PageHeader,
  SelectInput,
  StatusBanner,
  TextInput,
} from "../ui";
import {
  computeSectionWeight,
  computeWeightedStanding,
  formatDateLabel,
  gradeTone,
  roundPct,
} from "../../utils/academics";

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
  const editorRef = useRef(null);
  const titleInputRef = useRef(null);

  const [editingAssessmentId, setEditingAssessmentId] = useState(null);
  const [type, setType] = useState("Quiz");
  const [title, setTitle] = useState("");
  const [totalMarks, setTotalMarks] = useState("10");
  const [weight, setWeight] = useState("5");
  const [assessmentDate, setAssessmentDate] = useState(todayStr);
  const [marksByStudent, setMarksByStudent] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);

  const sectionAssessments = useMemo(
    () =>
      assessments
        .filter((a) => a.sectionId === section?.id)
        .sort((a, b) => String(b.assessmentDate).localeCompare(String(a.assessmentDate))),
    [assessments, section]
  );

  const totalUsedWeight = useMemo(
    () => computeSectionWeight(sectionAssessments),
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
    setFeedback(null);
  };

  useEffect(() => {
    if (!section) return;
    resetForm(section);
    setSearchQuery("");
  }, [section?.id]);

  const focusEditor = () => {
    resetForm(section);
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => titleInputRef.current?.focus(), 250);
  };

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
      text: `Editing "${asm.title}". Update marks or assessment details below, then save your changes.`,
    });
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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
  const remainingWeight = roundPct(100 - totalUsedWeight) || 0;
  const filteredStudents = section.students.filter((stu) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;
    return (
      stu.name.toLowerCase().includes(query) || stu.regNo.toLowerCase().includes(query)
    );
  });

  const assessmentColumns = [
    {
      key: "title",
      header: "Assessment",
      render: (asm) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">{asm.title}</span>
          <span className="aims-cell-sub">
            {asm.type} · {formatDateLabel(asm.assessmentDate)}
          </span>
        </div>
      ),
    },
    {
      key: "marks",
      header: "Marks",
      align: "right",
      numeric: true,
      render: (asm) => (
        <div className="aims-cell-stack is-end">
          <span className="aims-cell-strong">{asm.totalMarks}</span>
          <span className="aims-cell-sub">total</span>
        </div>
      ),
    },
    {
      key: "weight",
      header: "Weight",
      align: "right",
      numeric: true,
      render: (asm) => <Badge tone="info">{asm.weight}%</Badge>,
    },
    {
      key: "average",
      header: "Class Average",
      align: "right",
      numeric: true,
      render: (asm) => {
        const values = section.students
          .map((student) => asm.marks?.[student.id])
          .filter((value) => value !== undefined && value !== null);
        const average =
          values.length > 0 && Number(asm.totalMarks) > 0
            ? (
                (values.reduce((sum, value) => sum + Number(value), 0) /
                  values.length /
                  Number(asm.totalMarks)) *
                100
              ).toFixed(1)
            : null;
        return average !== null ? (
          <span className="tabular-nums aims-cell-strong">{average}%</span>
        ) : (
          <span className="aims-cell-sub">No marks</span>
        );
      },
    },
    {
      key: "audit",
      header: "Updated",
      render: (asm) => (
        <div className="aims-cell-stack">
          <span>{asm.enteredBy}</span>
          <span className="aims-cell-sub">{new Date(asm.updatedAt).toLocaleDateString()}</span>
        </div>
      ),
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (asm) => (
        <button
          type="button"
          className={`aims-btn aims-btn--sm ${
            editingAssessmentId === asm.id ? "aims-btn--primary" : "aims-btn--secondary"
          }`}
          onClick={() => startEditAssessment(asm)}
        >
          {editingAssessmentId === asm.id ? "Editing" : "Edit Grades"}
        </button>
      ),
    },
  ];

  const marksColumns = [
    {
      key: "student",
      header: "Student",
      render: (stu) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">{stu.name}</span>
          <span className="aims-cell-sub mono">{stu.regNo}</span>
        </div>
      ),
    },
    {
      key: "marks",
      header: `Obtained Marks (out of ${numericTotal || "—"})`,
      width: "190px",
      render: (stu) => {
        const rawVal = marksByStudent[stu.id];
        const hasValue = rawVal !== "" && rawVal !== undefined;
        const numeric = Number(rawVal);
        const invalid =
          hasValue && (Number.isNaN(numeric) || numeric < 0 || numeric > numericTotal);
        return (
          <input
            type="number"
            className={`aims-control aims-mark-input ${invalid ? "is-invalid" : ""}`.trim()}
            min="0"
            max={numericTotal || undefined}
            step="0.5"
            placeholder="0"
            value={rawVal ?? ""}
            onChange={(e) => handleMarkChange(stu.id, e.target.value)}
            aria-label={`Marks for ${stu.name}`}
            aria-invalid={invalid || undefined}
            required
          />
        );
      },
    },
    {
      key: "percentage",
      header: "Percentage",
      align: "right",
      numeric: true,
      render: (stu) => {
        const rawVal = marksByStudent[stu.id];
        const hasValue = rawVal !== "" && rawVal !== undefined;
        const numeric = Number(rawVal);
        const valid = hasValue && !Number.isNaN(numeric) && numeric >= 0 && numeric <= numericTotal;
        const pct = valid && numericTotal > 0 ? ((numeric / numericTotal) * 100).toFixed(1) : null;
        return pct !== null ? (
          <span className="aims-cell-strong tabular-nums">{pct}%</span>
        ) : (
          <span className="aims-cell-sub">—</span>
        );
      },
    },
    {
      key: "grade",
      header: "Grade",
      align: "right",
      render: (stu) => {
        const rawVal = marksByStudent[stu.id];
        const hasValue = rawVal !== "" && rawVal !== undefined;
        const numeric = Number(rawVal);
        const valid = hasValue && !Number.isNaN(numeric) && numeric >= 0 && numeric <= numericTotal;
        const pct = valid && numericTotal > 0 ? (numeric / numericTotal) * 100 : null;
        const gradeInfo = pct !== null ? getGradeFromPercentage(pct, policy) : { grade: "—" };
        return <Badge tone={gradeTone(gradeInfo.grade)}>{gradeInfo.grade}</Badge>;
      },
    },
  ];

  const gradebookColumns = [
    {
      key: "student",
      header: "Student",
      render: (stu) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">{stu.name}</span>
          <span className="aims-cell-sub mono">{stu.regNo}</span>
        </div>
      ),
    },
    ...sectionAssessments.map((asm) => ({
      key: `asm-${asm.id}`,
      header: `${asm.title} (${asm.weight}%)`,
      align: "right",
      render: (stu) =>
        asm.marks?.[stu.id] !== undefined && asm.marks?.[stu.id] !== null ? (
          <span className="tabular-nums">
            {asm.marks[stu.id]} / {asm.totalMarks}
          </span>
        ) : (
          <span className="aims-cell-sub">—</span>
        ),
    })),
    {
      key: "weighted",
      header: "Weighted %",
      align: "right",
      numeric: true,
      render: (stu) => {
        const standing = computeWeightedStanding(stu.id, sectionAssessments, policy);
        return standing.pct !== null ? (
          <span className="aims-cell-strong tabular-nums">{standing.pct}%</span>
        ) : (
          <span className="aims-cell-sub">—</span>
        );
      },
    },
    {
      key: "grade",
      header: "Current Grade",
      align: "right",
      render: (stu) => {
        const standing = computeWeightedStanding(stu.id, sectionAssessments, policy);
        return <Badge tone={gradeTone(standing.grade)}>{standing.grade}</Badge>;
      },
    },
  ];

  return (
    <div className="aims-stack">
      <PageHeader
        title="Assessments &amp; Grades"
        description={
          <>
            Manage assessments and enter obtained marks for {section.courseCode} — Section{" "}
            {section.sectionName}. Weighted standing updates automatically.
          </>
        }
        actions={
          <>
            {editingAssessmentId && (
              <button
                type="button"
                className="aims-btn aims-btn--secondary aims-btn--sm"
                onClick={() => resetForm(section)}
              >
                Cancel Edit
              </button>
            )}
            <button type="button" className="aims-btn aims-btn--primary aims-btn--sm" onClick={focusEditor}>
              New Assessment
            </button>
          </>
        }
      />

      <section className="aims-surface" aria-labelledby="grades-toolbar-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="grades-toolbar-title" className="aims-surface-title">
              Section Gradebook
            </h2>
            <p className="aims-surface-subtitle">
              {sectionAssessments.length} assessment
              {sectionAssessments.length === 1 ? "" : "s"} · {totalUsedWeight}% of assessment weight
              assigned
            </p>
          </div>
          <Badge tone={totalUsedWeight >= 100 ? "safe" : totalUsedWeight > 0 ? "info" : "neutral"}>
            {totalUsedWeight >= 100
              ? "Weight complete"
              : totalUsedWeight > 0
                ? `${remainingWeight}% remaining`
                : "Not started"}
          </Badge>
        </div>

        <div className="aims-toolbar">
          <FormField label="Assigned Section" htmlFor="grades-section" className="aims-toolbar-field">
            <SelectInput
              id="grades-section"
              value={section.id}
              onChange={(e) => onSelectSection(e.target.value)}
              disabled={Boolean(editingAssessmentId)}
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.courseCode} — {s.courseTitle} ({s.sectionName})
                </option>
              ))}
            </SelectInput>
          </FormField>

          <div className="aims-toolbar-field is-weight">
            <span className="aims-field-label">Assessment Weight Used</span>
            <div className="aims-weight-block">
              <div className="aims-cell-inline">
                <span className="aims-cell-strong tabular-nums">
                  {totalUsedWeight}% / 100%
                </span>
                <span className="aims-cell-sub tabular-nums">{remainingWeight}% remaining</span>
              </div>
              <div className="aims-meter">
                <div
                  className={`aims-meter-fill ${
                    totalUsedWeight >= 100 ? "is-safe" : totalUsedWeight > 0 ? "" : "is-neutral"
                  }`.trim()}
                  style={{
                    transform: `scaleX(${Math.min(100, Math.max(0, totalUsedWeight)) / 100})`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="aims-toolbar-stats">
            <div className="aims-toolbar-stat">
              <span className="aims-toolbar-stat-label">Students</span>
              <span className="aims-toolbar-stat-value tabular-nums">{section.students.length}</span>
            </div>
            <div className="aims-toolbar-stat">
              <span className="aims-toolbar-stat-label">Assessments</span>
              <span className="aims-toolbar-stat-value tabular-nums">
                {sectionAssessments.length}
              </span>
            </div>
            <div className="aims-toolbar-stat">
              <span className="aims-toolbar-stat-label">Grading Scale</span>
              <span className="aims-toolbar-stat-value tabular-nums">
                {(policy?.gradeScale || []).length} tiers
              </span>
            </div>
          </div>
        </div>

        {feedback && !editingAssessmentId && feedback.type !== "info" && (
          <StatusBanner tone={feedback.type === "error" ? "danger" : "safe"}>
            {feedback.text}
          </StatusBanner>
        )}

        <DataTable
          columns={assessmentColumns}
          rows={sectionAssessments}
          rowKey="id"
          emptyState={
            <EmptyState
              title="No Assessments Recorded"
              description="Create the first quiz, assignment, or exam below. Marks entered here feed the student gradebook and portal."
              action={
                <button type="button" className="aims-btn aims-btn--primary aims-btn--sm" onClick={focusEditor}>
                  Create Assessment
                </button>
              }
            />
          }
        />
      </section>

      <section className="aims-surface" aria-labelledby="marks-entry-title" ref={editorRef}>
        <div className="aims-surface-header">
          <div>
            <h2 id="marks-entry-title" className="aims-surface-title">
              {editingAssessmentId ? "Edit Assessment & Student Marks" : "Record Assessment Marks"}
            </h2>
            <p className="aims-surface-subtitle">
              Define the assessment once, then enter obtained marks per student. Total section
              weight cannot exceed 100%.
            </p>
          </div>
          {editingAssessmentId && <Badge tone="warning">Editing existing assessment</Badge>}
        </div>

        {feedback && (editingAssessmentId || feedback.type === "info") && (
          <StatusBanner tone={feedback.type === "error" ? "danger" : "info"}>
            {feedback.text}
          </StatusBanner>
        )}

        <form onSubmit={handleSubmit}>
          <div className="aims-form-grid">
            <FormField label="Assessment Type" htmlFor="assessment-type">
              <SelectInput
                id="assessment-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                {ASSESSMENT_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Assessment Title" htmlFor="assessment-title" required>
              <TextInput
                id="assessment-title"
                ref={titleInputRef}
                type="text"
                placeholder="e.g. Quiz 2 — Inheritance"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Total Marks" htmlFor="assessment-total" required>
              <TextInput
                id="assessment-total"
                type="number"
                min="1"
                step="0.5"
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Weight (%)" htmlFor="assessment-weight" required hint={`${remainingWeight}% available`}>
              <TextInput
                id="assessment-weight"
                type="number"
                min="0.5"
                max="100"
                step="0.5"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Assessment Date" htmlFor="assessment-date" required>
              <TextInput
                id="assessment-date"
                type="date"
                value={assessmentDate}
                onChange={(e) => setAssessmentDate(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Filter Students" htmlFor="marks-filter" hint="Search by name or registration number">
              <TextInput
                id="marks-filter"
                type="search"
                placeholder="Search roster..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </FormField>
          </div>

          <DataTable
            columns={marksColumns}
            rows={filteredStudents}
            rowKey="id"
            emptyState={
              <EmptyState
                title="No Students Match"
                description="Clear the roster search to see every enrolled student."
              />
            }
          />

          <div className="aims-action-bar">
            <span className="aims-cell-sub">
              Audit trail: saved as <strong>{teacherName}</strong>
            </span>
            <div className="aims-row-actions">
              {editingAssessmentId && (
                <button
                  type="button"
                  className="aims-btn aims-btn--secondary"
                  onClick={() => resetForm(section)}
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="aims-btn aims-btn--primary" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingAssessmentId
                    ? "Save Changes"
                    : "Save Assessment & Grades"}
              </button>
            </div>
          </div>
        </form>
      </section>

      {sectionAssessments.length > 0 && (
        <section className="aims-surface" aria-labelledby="gradebook-summary-title">
          <div className="aims-surface-header">
            <div>
              <h2 id="gradebook-summary-title" className="aims-surface-title">
                Student Gradebook Summary
              </h2>
              <p className="aims-surface-subtitle">
                Current weighted standing across the {totalUsedWeight}% assessed so far.
              </p>
            </div>
          </div>

          <DataTable
            columns={gradebookColumns}
            rows={section.students}
            rowKey="id"
            emptyState={
              <EmptyState
                title="No Enrolled Students"
                description="Marks and grades appear here once students are enrolled in this section."
              />
            }
          />
        </section>
      )}
    </div>
  );
}

export default TeacherGrades;
