const ROLES = [
  { id: "student", label: "Student" },
  { id: "teacher", label: "Teacher" },
  { id: "admin", label: "Admin" },
];

function RoleSelector({ role, setRole }) {
  return (
    <div className="role-selector-group">
      <span className="role-selector-label">Select Role</span>
      <div className="role-buttons" role="group" aria-label="Select Role">
        {ROLES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`role-btn ${role === item.id ? "active" : ""}`}
            onClick={() => setRole(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default RoleSelector;
