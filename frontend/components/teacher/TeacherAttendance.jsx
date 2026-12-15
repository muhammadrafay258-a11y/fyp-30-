import { useEffect, useMemo, useState } from "react";
import {
  computeStudentAttendanceSummary,
  isWithinEditWindow,
  saveAttendanceSession,
} from "../../services/teacherService";
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  FormField,
  PageHeader,
  SelectInput,
  StatusBanner,
  TextInput,
} from "../ui";
import { formatDateLabel, statusTone } from "../../utils/academics";

function TeacherAttendance({
  sections,
  selectedSectionId,
  onSelectSection,
  attendanceSessions,
  policy,
  teacherName,
  onSessionsUpdated,
}) {
  const section = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) || sections[0],
    [sections, selectedSectionId]
  );

  const editWindowDays = Number(policy?.attendanceEditWindowDays ?? 7);
  const todayStr = new Date().toISOString().slice(0, 10);
  const [sessionDate, setSessionDate] = useState(todayStr);
  const [sessionType, setSessionType] = useState("Class");
  const [records, setRecords] = useState({});
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [duplicateCandidate, setDuplicateCandidate] = useState(null);
  const [saving, setSaving] = useState(false);

  const sectionSessions = useMemo(
    () =>
      attendanceSessions
        .filter((s) => s.sectionId === section?.id)
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)),
    [attendanceSessions, section]
  );

  useEffect(() => {
    if (!section) return;
    const defaults = {};
    section.students.forEach((stu) => {
      defaults[stu.id] = "Present";
    });
    setRecords(defaults);
    setEditingSessionId(null);
    setDuplicateCandidate(null);
    setSessionDate(todayStr);
    if (!section.hasLab && sessionType === "Lab") {
      setSessionType("Class");
    }
  }, [section?.id]);

  const startEditSession = (session) => {
    setEditingSessionId(session.id);
    setSessionDate(session.sessionDate);
    setSessionType(session.sessionType);
    const loaded = {};
    section.students.forEach((stu) => {
      loaded[stu.id] = session.records?.[stu.id] || "Present";
    });
    setRecords(loaded);
    setDuplicateCandidate(null);
    setFeedback({
      type: "info",
      text: `Editing saved attendance for ${formatDateLabel(session.sessionDate)} (${
        session.sessionType
      }). Make corrections below and click Update Attendance.`,
    });
  };

  const cancelEdit = () => {
    setEditingSessionId(null);
    setSessionDate(todayStr);
    setSessionType("Class");
    const defaults = {};
    section.students.forEach((stu) => {
      defaults[stu.id] = "Present";
    });
    setRecords(defaults);
    setFeedback(null);
    setDuplicateCandidate(null);
  };

  const markAll = (status) => {
    const next = {};
    section.students.forEach((stu) => {
      next[stu.id] = status;
    });
    setRecords(next);
  };

  const toggleStudentStatus = (studentId, status) => {
    setRecords((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const presentCount = section
    ? section.students.filter((s) => records[s.id] === "Present").length
    : 0;
  const absentCount = section ? section.students.length - presentCount : 0;
  const presentPct = section?.students.length
    ? Math.round((presentCount / section.students.length) * 100)
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!section) return;

    setSaving(true);
    setFeedback(null);
    setDuplicateCandidate(null);

    const result = await saveAttendanceSession({
      section,
      sessionDate,
      sessionType,
      records,
      enteredBy: teacherName,
      editingSessionId,
    });

    setSaving(false);

    if (!result.ok) {
      setFeedback({ type: "error", text: result.error });
      if (result.duplicateSession) {
        setDuplicateCandidate(result.duplicateSession);
      }
      return;
    }

    onSessionsUpdated(result.sessions);
    setFeedback({
      type: "success",
      text: editingSessionId
        ? `Attendance updated for ${section.courseCode} (${formatDateLabel(
            sessionDate
          )}, ${sessionType}).`
        : `Attendance saved for ${section.courseCode} (${formatDateLabel(
            sessionDate
          )}, ${sessionType}).`,
    });

    if (editingSessionId) {
      setEditingSessionId(null);
    }
  };

  if (!section) return null;

  const rosterColumns = [
    {
      key: "student",
      header: "Student",
      render: (stu) => (
        <div className="aims-cell-stack">
          <div className="aims-cell-title">
            <span className="aims-cell-strong">{stu.name}</span>
          </div>
          <span className="aims-cell-sub mono">{stu.regNo}</span>
        </div>
      ),
    },
    {
      key: "standing",
      header: "Overall Standing",
      width: "220px",
      render: (stu) => {
        const summary = computeStudentAttendanceSummary(
          stu.id,
          sectionSessions,
          section.plannedSessions,
          policy
        );
        const tone = statusTone(summary.statusLabel);
        const ratio = summary.held > 0 ? Math.min(1, Math.max(0, summary.pct / 100)) : 0;
        return (
          <div className="aims-cell-stack">
            <div className="aims-cell-inline">
              <span className="aims-cell-strong tabular-nums">
                {summary.held > 0 ? `${summary.pct}%` : "No sessions"}
              </span>
              <Badge tone={tone} dot>
                {summary.statusLabel}
              </Badge>
            </div>
            <div className="aims-meter" aria-hidden="true">
              <div
                className={`aims-meter-fill is-${tone}`}
                style={{ transform: `scaleX(${ratio})` }}
              />
            </div>
            <span className="aims-cell-sub tabular-nums">
              {summary.held > 0 ? `${summary.attended} of ${summary.held} sessions attended` : "—"}
            </span>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "This Session",
      align: "right",
      render: (stu) => {
        const isPresent = records[stu.id] === "Present";
        return (
          <div className="aims-segmented" role="group" aria-label={`Attendance for ${stu.name}`}>
            <button
              type="button"
              className={`aims-segmented-btn is-safe ${isPresent ? "is-active" : ""}`}
              aria-pressed={isPresent}
              onClick={() => toggleStudentStatus(stu.id, "Present")}
            >
              Present
            </button>
            <button
              type="button"
              className={`aims-segmented-btn is-danger ${!isPresent ? "is-active" : ""}`}
              aria-pressed={!isPresent}
              onClick={() => toggleStudentStatus(stu.id, "Absent")}
            >
              Absent
            </button>
          </div>
        );
      },
    },
  ];

  const historyColumns = [
    {
      key: "date",
      header: "Date",
      render: (sess) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong tabular-nums">{formatDateLabel(sess.sessionDate)}</span>
          <span className="aims-cell-sub">{sess.sessionType}</span>
        </div>
      ),
    },
    {
      key: "present",
      header: "Present / Total",
      render: (sess) => {
        const total = section.students.length;
        const present = section.students.filter(
          (stu) => sess.records?.[stu.id] === "Present"
        ).length;
        const pct = total ? Math.round((present / total) * 100) : 0;
        return (
          <div className="aims-cell-stack">
            <span className="aims-cell-strong tabular-nums">
              {present} / {total}
            </span>
            <span className="aims-cell-sub tabular-nums">{pct}% attended</span>
          </div>
        );
      },
    },
    {
      key: "audit",
      header: "Entered / Updated By",
      render: (sess) => (
        <div className="aims-cell-stack">
          <span>{sess.enteredBy}</span>
          <span className="aims-cell-sub">{new Date(sess.updatedAt).toLocaleString()}</span>
        </div>
      ),
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (sess) => {
        const editable = isWithinEditWindow(sess.sessionDate, policy);
        const isBeingEdited = editingSessionId === sess.id;

        if (!editable) {
          return <Badge tone="neutral">Locked · {editWindowDays}d window</Badge>;
        }

        return (
          <button
            type="button"
            className={`aims-btn aims-btn--sm ${
              isBeingEdited ? "aims-btn--primary" : "aims-btn--secondary"
            }`}
            onClick={() => startEditSession(sess)}
          >
            {isBeingEdited ? "Editing" : "Edit"}
          </button>
        );
      },
    },
  ];

  return (
    <div className="aims-stack">
      <PageHeader
        title="Attendance"
        description={
          <>
            Record daily class and lab attendance for {section.courseCode} — Section{" "}
            {section.sectionName}. Saved sessions can be corrected within{" "}
            {editWindowDays} days.
          </>
        }
        actions={
          editingSessionId ? (
            <button type="button" className="aims-btn aims-btn--secondary aims-btn--sm" onClick={cancelEdit}>
              Cancel Edit
            </button>
          ) : null
        }
      />

      {feedback && (
        <StatusBanner
          tone={
            feedback.type === "error"
              ? "danger"
              : feedback.type === "success"
                ? "safe"
                : feedback.type === "warning"
                  ? "warning"
                  : "info"
          }
          action={
            duplicateCandidate ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => startEditSession(duplicateCandidate)}
              >
                Load Existing Session
              </Button>
            ) : null
          }
        >
          {feedback.text}
        </StatusBanner>
      )}

      <section className="aims-surface" aria-labelledby="attendance-entry-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="attendance-entry-title" className="aims-surface-title">
              {editingSessionId ? "Edit Attendance Session" : "New Attendance Session"}
            </h2>
            <p className="aims-surface-subtitle">
              Present is the default for every student. Flip only the absentees, then save.
            </p>
          </div>
          {editingSessionId && <Badge tone="warning">Editing saved session</Badge>}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="aims-toolbar">
            <FormField label="Assigned Section" htmlFor="attendance-section" className="aims-toolbar-field">
              <SelectInput
                id="attendance-section"
                value={section.id}
                onChange={(e) => onSelectSection(e.target.value)}
                disabled={Boolean(editingSessionId)}
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.courseCode} — {s.courseTitle} ({s.sectionName})
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Session Date" htmlFor="attendance-date" className="aims-toolbar-field">
              <TextInput
                id="attendance-date"
                type="date"
                value={sessionDate}
                max={todayStr}
                onChange={(e) => setSessionDate(e.target.value)}
                disabled={Boolean(editingSessionId)}
                required
              />
            </FormField>

            <div className="aims-toolbar-field">
              <span className="aims-field-label">Session Type</span>
              <div className="aims-segmented" role="group" aria-label="Session type">
                <button
                  type="button"
                  className={`aims-segmented-btn ${sessionType === "Class" ? "is-active" : ""}`}
                  aria-pressed={sessionType === "Class"}
                  onClick={() => setSessionType("Class")}
                  disabled={Boolean(editingSessionId)}
                >
                  Class
                </button>
                <button
                  type="button"
                  className={`aims-segmented-btn ${sessionType === "Lab" ? "is-active" : ""}`}
                  aria-pressed={sessionType === "Lab"}
                  onClick={() => setSessionType("Lab")}
                  disabled={Boolean(editingSessionId) || !section.hasLab}
                  title={!section.hasLab ? "This course does not have a lab component" : ""}
                >
                  Lab
                </button>
              </div>
            </div>

            <div className="aims-toolbar-stats">
              <div className="aims-toolbar-stat">
                <span className="aims-toolbar-stat-label">Enrolled</span>
                <span className="aims-toolbar-stat-value tabular-nums">{section.students.length}</span>
              </div>
              <div className="aims-toolbar-stat">
                <span className="aims-toolbar-stat-label">Present</span>
                <span className="aims-toolbar-stat-value tabular-nums is-safe">{presentCount}</span>
              </div>
              <div className="aims-toolbar-stat">
                <span className="aims-toolbar-stat-label">Absent</span>
                <span className="aims-toolbar-stat-value tabular-nums is-danger">{absentCount}</span>
              </div>
              <div className="aims-toolbar-stat">
                <span className="aims-toolbar-stat-label">Rate</span>
                <span className="aims-toolbar-stat-value tabular-nums">{presentPct}%</span>
              </div>
            </div>
          </div>

          <div className="aims-filter-row">
            <span className="aims-cell-sub">
              Overall standing reflects saved sessions; the toggle applies to this session only.
            </span>
            <div className="aims-row-actions">
              <button
                type="button"
                className="aims-btn aims-btn--secondary aims-btn--sm"
                onClick={() => markAll("Present")}
              >
                Mark All Present
              </button>
              <button
                type="button"
                className="aims-btn aims-btn--secondary aims-btn--sm"
                onClick={() => markAll("Absent")}
              >
                Mark All Absent
              </button>
            </div>
          </div>

          <DataTable
            columns={rosterColumns}
            rows={section.students}
            rowKey="id"
            emptyState={
              <EmptyState
                title="No Students Enrolled"
                description="This section has no enrolled students. Enrollment is managed by the administration."
              />
            }
          />

          <div className="aims-action-bar">
            <span className="aims-cell-sub">
              Audit trail: saved as <strong>{teacherName}</strong>
            </span>
            <div className="aims-row-actions">
              {editingSessionId && (
                <button type="button" className="aims-btn aims-btn--secondary" onClick={cancelEdit}>
                  Cancel
                </button>
              )}
              <button type="submit" className="aims-btn aims-btn--primary" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingSessionId
                    ? "Update Attendance"
                    : "Save Attendance"}
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="aims-surface" aria-labelledby="attendance-history-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="attendance-history-title" className="aims-surface-title">
              Saved Sessions — {section.courseCode} ({section.sectionName})
            </h2>
            <p className="aims-surface-subtitle">
              {sectionSessions.length} session{sectionSessions.length === 1 ? "" : "s"} recorded.
              Sessions older than {editWindowDays} days are locked.
            </p>
          </div>
        </div>

        <DataTable
          columns={historyColumns}
          rows={sectionSessions}
          rowKey="id"
          emptyState={
            <EmptyState
              title="No Attendance Sessions Yet"
              description="Use the form above to record the first class or lab session for this section."
            />
          }
        />
      </section>
    </div>
  );
}

export default TeacherAttendance;
