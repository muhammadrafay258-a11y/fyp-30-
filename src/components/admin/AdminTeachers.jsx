import { useState } from "react";
import {
  assignTeacherToSection,
  createTeacherLogin,
  resetAccountPassword,
  toggleUserActiveStatus,
} from "../../services/adminService";

function AdminTeachers({ store, onStoreUpdated }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("Software Engineering");
  const [password, setPassword] = useState("teacher123");
  const [selectedSectionIds, setSelectedSectionIds] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);

  const teacherUsers = (store.users || []).filter((u) => u.role === "teacher");
  const teachers = store.teachers || [];

  const toggleSectionCheckbox = (sectionId) => {
    setSelectedSectionIds((prev) =>
      prev.includes(sectionId) ? prev.filter((id) => id !== sectionId) : [...prev, sectionId]
    );
  };

  const handleCreateTeacher = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);

    const res = await createTeacherLogin({
      name,
      email,
      department,
      password,
      sectionIds: selectedSectionIds,
    });
    setSaving(false);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }

    onStoreUpdated(res.store);
    setName("");
    setEmail("");
    setPassword("teacher123");
    setSelectedSectionIds([]);
    setFeedback({
      type: "success",
      text: `Teacher login created for ${name} (${email}) and saved in PostgreSQL.`,
    });
  };

  const handleToggleActive = async (userId) => {
    const res = await toggleUserActiveStatus(userId);
    if (res.ok) {
      onStoreUpdated(res.store);
      setFeedback({ type: "info", text: "Teacher account status updated." });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  const handleResetPassword = async (user) => {
    const nextPass = window.prompt(
      `Enter a new password (min 6 characters) for ${user.name}:`,
      "teacher123"
    );
    if (nextPass === null) return;
    const res = await resetAccountPassword(user.id, nextPass);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    onStoreUpdated(res.store);
    setFeedback({ type: "success", text: `Password updated for ${user.name}.` });
  };

  const handleSectionAssign = async (sectionId, teacherId) => {
    const res = await assignTeacherToSection(sectionId, teacherId);
    if (res.ok) {
      onStoreUpdated(res.store);
      setFeedback({ type: "success", text: "Section teacher assignment updated." });
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  return (
    <div>
      {feedback && (
        <div className={`banner ${feedback.type}`}>
          <span>{feedback.text}</span>
        </div>
      )}

      <form className="panel" onSubmit={handleCreateTeacher}>
        <div className="panel-header">
          <div>
            <h2>Assign a New Teacher Login</h2>
            <p>
              Create login credentials for a faculty member and optionally assign sections to them.
            </p>
          </div>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Creating..." : "Create Teacher Login"}
          </button>
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label>Teacher Full Name</label>
            <input
              type="text"
              placeholder="e.g. Dr. Sanaullah Khan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label>Login Email</label>
            <input
              type="email"
              placeholder="e.g. sanaullah@cuiwah.edu.pk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label>Department</label>
            <select value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="Software Engineering">Software Engineering</option>
              <option value="Computer Science">Computer Science</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Electrical Engineering">Electrical Engineering</option>
            </select>
          </div>

          <div className="field-group">
            <label>Initial Password</label>
            <input
              type="text"
              placeholder="Min 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
        </div>

        {(store.sections || []).length > 0 && (
          <div>
            <label
              style={{
                display: "block",
                fontSize: "12.5px",
                fontWeight: 600,
                color: "#334155",
                marginBottom: "8px",
              }}
            >
              Assign Sections (Optional)
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {store.sections.map((sec) => {
                const checked = selectedSectionIds.includes(sec.id);
                return (
                  <label
                    key={sec.id}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "7px 11px",
                      borderRadius: "8px",
                      border: `1px solid ${checked ? "#3b5bdb" : "#cbd5e1"}`,
                      background: checked ? "#edf2ff" : "#f8fafc",
                      fontSize: "13px",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSectionCheckbox(sec.id)}
                    />
                    <span>
                      <strong>{sec.courseCode}</strong> ({sec.sectionName})
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </form>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Teacher Accounts ({teacherUsers.length})</h2>
            <p>Manage faculty login access, status, and passwords.</p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Login Email</th>
                <th>Department</th>
                <th>Assigned Sections</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {teacherUsers.map((user) => {
                const teacherProfile = teachers.find((t) => t.userId === user.id);
                const assigned = (store.sections || []).filter(
                  (s) =>
                    (teacherProfile && s.teacherId === teacherProfile.id) ||
                    s.teacherName === user.name
                );

                return (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.name}</strong>
                    </td>
                    <td>{user.email}</td>
                    <td>{teacherProfile?.department || "-"}</td>
                    <td>
                      {assigned.length > 0
                        ? assigned.map((s) => `${s.courseCode} (${s.sectionName})`).join(", ")
                        : "None assigned"}
                    </td>
                    <td>
                      <span className={`badge ${user.isActive !== false ? "safe" : "short"}`}>
                        {user.isActive !== false ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="btn-group">
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          onClick={() => handleResetPassword(user)}
                        >
                          Reset Password
                        </button>
                        <button
                          type="button"
                          className={
                            user.isActive !== false ? "btn-danger-outline btn-sm" : "btn-outline btn-sm"
                          }
                          onClick={() => handleToggleActive(user.id)}
                        >
                          {user.isActive !== false ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Assign Teachers to Course Sections</h2>
            <p>Each teacher only sees the sections assigned to them in their Teacher Portal.</p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Course</th>
                <th>Section</th>
                <th>Term</th>
                <th>Assigned Teacher</th>
              </tr>
            </thead>
            <tbody>
              {(store.sections || []).map((sec) => (
                <tr key={sec.id}>
                  <td>
                    <strong>{sec.courseCode}</strong>
                  </td>
                  <td>{sec.sectionName}</td>
                  <td>{sec.term}</td>
                  <td>
                    <select
                      value={
                        sec.teacherId ||
                        teachers.find((t) => t.name === sec.teacherName)?.id ||
                        ""
                      }
                      onChange={(e) => handleSectionAssign(sec.id, e.target.value)}
                      style={{
                        padding: "7px 10px",
                        borderRadius: "6px",
                        border: "1px solid #cbd5e1",
                        fontSize: "13px",
                      }}
                    >
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.department})
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default AdminTeachers;
