import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import InputField from "./InputField";
import RoleSelector from "./RoleSelector";
import { registerNewUser, saveUserSession } from "../services/authSession";

function RegisterForm() {
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("student");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const navigate = useNavigate();

  const handleRegister = (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!name.trim() || !identifier.trim() || !password || !confirmPassword || !role) {
      setError("Please fill in all fields.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const res = registerNewUser({ name, identifier, password, role });
    if (!res.ok) {
      setError(res.error);
      return;
    }

    saveUserSession(res.user);
    setSuccess(`Account registered as ${role}. Redirecting to portal...`);
    setTimeout(() => {
      navigate(`/${role}`);
    }, 600);
  };

  return (
    <form onSubmit={handleRegister}>
      <RoleSelector role={role} setRole={setRole} />

      <InputField
        label="Full Name"
        type="text"
        placeholder="Enter your full name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <InputField
        label="Email or Registration No."
        type="text"
        placeholder="e.g. student@cuiwah.edu.pk"
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
      />

      <InputField
        label="Password"
        type="password"
        placeholder="Create password (min 6 characters)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        allowToggle
      />

      <InputField
        label="Confirm Password"
        type="password"
        placeholder="Confirm your password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        allowToggle
      />

      {error && <div className="auth-alert error">{error}</div>}
      {success && <div className="auth-alert success">{success}</div>}

      <div className="auth-actions">
        <button type="submit" className="login-btn">
          Register Account
        </button>

        <Link to="/" className="secondary-btn">
          Back to Login
        </Link>
      </div>
    </form>
  );
}

export default RegisterForm;
