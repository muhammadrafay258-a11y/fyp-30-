
function RoleDropdown({ role, setRole }) {
  return (
    <div className="input-group">
      <label>Select Role</label>

      <select
        value={role}
        onChange={(e) => setRole(e.target.value)}
        required
      >
        <option value="">Choose your role</option>
        <option value="teacher">Teacher</option>
        <option value="student">Student</option>
        <option value="admin">Admin</option>
      </select>
    </div>
  );
}

export default RoleDropdown;
