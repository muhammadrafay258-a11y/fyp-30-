import { useEffect, useMemo, useState } from "react";
import {
  computeStudentAttendanceSummary,
  isWithinEditWindow,
  saveAttendanceSession,
} from "../../services/teacherService";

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
      text: `Editing saved attendance for ${session.sessionDate} (${session.sessionType}). Make corrections below and click Update Attendance.`,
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
        ? `Attendance updated for ${section.courseCode} (${sessionDate}, ${sessionType}).`
        : `Attendance saved for ${section.courseCode} (${sessionDate}, ${sessionType}).`,
    });

    if (editingSessionId) {
      setEditingSessionId(null);
    }
  };

  if (!section) return null;

  return (
    <div>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>{editingSessionId ? "Edit Attendance Record" : "Enter Attendance"}</h2>
            <p>
              Select section, date, and session type. Records can be edited within{" "}
              {editWindowDays} days.
            </p>
          </div>
          {editingSessionId && (
            <button type="button" className="btn-secondary" onClick={cancelEdit}>
              Cancel Edit
            </button>
          )}
        </div>

        {feedback && (
          <div className={`banner ${feedback.type}`}>
            <span>{feedback.text}</span>
            {duplicateCandidate && (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => startEditSession(duplicateCandidate)}
              >
                Load Existing Session to Edit
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field-group">
              <label>Assigned Section</label>
              <select
                value={section.id}
                onChange={(e) => onSelectSection(e.target.value)}
                disabled={Boolean(editingSessionId)}
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.courseCode} — {s.courseTitle} ({s.sectionName})
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label>Session Date</label>
              <input
                type="date"
                value={sessionDate}
                max={todayStr}
                onChange={(e) => setSessionDate(e.target.value)}
                disabled={Boolean(editingSessionId)}
                required
              />
            </div>

            <div className="field-group">
              <label>Session Type</label>
              <div className="segmented-group">
                <button
                  type="button"
                  className={`seg-btn ${sessionType === "Class" ? "active" : ""}`}
                  onClick={() => setSessionType("Class")}
                  disabled={Boolean(editingSessionId)}
                >
                  Class
                </button>
                <button
                  type="button"
                  className={`seg-btn ${sessionType === "Lab" ? "active" : ""}`}
                  onClick={() => setSessionType("Lab")}
                  disabled={Boolean(editingSessionId) || !section.hasLab}
                  title={!section.hasLab ? "This course does not have a lab component" : ""}
                >
                  Lab
                </button>
              </div>
            </div>
          </div>

          <div className="panel-header" style={{ marginBottom: "12px" }}>
            <span className="summary-text">
              Enrolled Students: <strong>{section.students.length}</strong> | Present:{" "}
              <strong>{presentCount}</strong> | Absent: <strong>{absentCount}</strong>
            </span>
            <div className="btn-group">
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => markAll("Present")}
              >
                Mark All Present
              </button>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => markAll("Absent")}
              >
                Mark All Absent
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reg. Number</th>
                  <th>Student Name</th>
                  <th>Overall Standing</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {section.students.map((stu) => {
                  const summary = computeStudentAttendanceSummary(
                    stu.id,
                    sectionSessions,
                    section.plannedSessions,
                    policy
                  );
                  const badgeClass =
                    summary.statusLabel === "Short"
                      ? "short"
                      : summary.statusLabel === "Warning"
                        ? "warning"
                        : summary.statusLabel === "Safe"
                          ? "safe"
                          : "neutral";

                  return (
                    <tr key={stu.id}>
                      <td>{stu.regNo}</td>
                      <td>{stu.name}</td>
                      <td>
                        <span className={`badge ${badgeClass}`}>
                          {summary.held > 0
                            ? `${summary.pct}% (${summary.attended}/${summary.held}) · ${summary.statusLabel}`
                            : "No Sessions Yet"}
                        </span>
                      </td>
                      <td>
                        <div className="segmented-group">
                          <button
                            type="button"
                            className={`seg-btn present ${
                              records[stu.id] === "Present" ? "active" : ""
                            }`}
                            onClick={() => toggleStudentStatus(stu.id, "Present")}
                          >
                            Present
                          </button>
                          <button
                            type="button"
                            className={`seg-btn absent ${
                              records[stu.id] === "Absent" ? "active" : ""
                            }`}
                            onClick={() => toggleStudentStatus(stu.id, "Absent")}
                          >
                            Absent
                          </button>
                        </div>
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
              {editingSessionId && (
                <button type="button" className="btn-secondary" onClick={cancelEdit}>
                  Cancel
                </button>
              )}
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingSessionId
                    ? "Update Attendance"
                    : "Save Attendance"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Saved Attendance History with Edit Option */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Saved Attendance Sessions — {section.courseCode} ({section.sectionName})</h2>
            <p>Click Edit on any session within the {editWindowDays}-day window to correct entries.</p>
          </div>
        </div>

        {sectionSessions.length === 0 ? (
          <p className="summary-text">No attendance sessions recorded for this section yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Session Type</th>
                  <th>Present / Total</th>
                  <th>Entered / Updated By</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {sectionSessions.map((sess) => {
                  const total = section.students.length;
                  const present = section.students.filter(
                    (stu) => sess.records?.[stu.id] === "Present"
                  ).length;
                  const editable = isWithinEditWindow(sess.sessionDate, policy);
                  const isBeingEdited = editingSessionId === sess.id;

                  return (
                    <tr key={sess.id}>
                      <td>{sess.sessionDate}</td>
                      <td>{sess.sessionType}</td>
                      <td>
                        {present} / {total} ({total ? Math.round((present / total) * 100) : 0}%)
                      </td>
                      <td>
                        {sess.enteredBy} · {new Date(sess.updatedAt).toLocaleDateString()}
                      </td>
                      <td>
                        {editable ? (
                          <button
                            type="button"
                            className={`btn-sm ${isBeingEdited ? "btn-primary" : "btn-outline"}`}
                            onClick={() => startEditSession(sess)}
                          >
                            {isBeingEdited ? "Editing..." : "Edit"}
                          </button>
                        ) : (
                          <span className="badge neutral">
                            Locked (&gt;{editWindowDays} days)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default TeacherAttendance;
