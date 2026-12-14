import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import InputField from "./InputField";
import RoleSelector from "./RoleSelector";
import { authenticateUser, saveUserSession } from "../services/authSession";

const DEMO_USERS = {
  student: {
    identifier: "CIIT/FA23-BSE-048/WAH",
    name: "Muhammad Rafay",
    role: "student",
  },
  teacher: {
    identifier: "laraib.saeed@cuiwah.edu.pk",
    name: "Laraib Saeed",
    role: "teacher",
  },
  admin: {
    identifier: "admin@cuiwah.edu.pk",
    name: "AIMS Administrator",
    role: "admin",
  },
};

function LoginForm() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const navigateByRole = (selectedRole) => {
    if (selectedRole === "student") navigate("/student");
    else if (selectedRole === "teacher") navigate("/teacher");
    else if (selectedRole === "admin") navigate("/admin");
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setError("");

    if (!role) {
      setError("Please select your role.");
      return;
    }

    if (!identifier.trim() || !password) {
      setError("Please enter your email/registration number and password.");
      return;
    }

    if (password.length < 4) {
      setError("Password must be at least 4 characters.");
      return;
    }

    const authResult = authenticateUser({
      identifier: identifier.trim(),
      password,
      role,
    });

    if (!authResult.ok) {
      setError(authResult.error);
      return;
    }

    saveUserSession(authResult.user);
    navigateByRole(role);
  };

  const handleDemoLogin = (demoRole) => {
    const demo = DEMO_USERS[demoRole];
    setRole(demoRole);
    setIdentifier(demo.identifier);
    setPassword("demo1234");
    setError("");

    const authResult = authenticateUser({
      identifier: demo.identifier,
      password: "demo1234",
      role: demoRole,
    });
    saveUserSession(authResult.ok ? authResult.user : demo);
    navigateByRole(demoRole);
  };

  return (
    <form onSubmit={handleLogin}>
      <RoleSelector role={role} setRole={setRole} />

      <InputField
        label="Email or Registration No."
        type="text"
        placeholder="e.g. laraib.saeed@cuiwah.edu.pk or CIIT/FA23-BSE-048/WAH"
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
      />

      <InputField
        label="Password"
        type="password"
        placeholder="Enter your password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        allowToggle
      />

      {error && <div className="auth-alert error">{error}</div>}

      <div className="auth-actions">
        <button type="submit" className="login-btn">
          Login
        </button>

        <Link to="/register" className="secondary-btn">
          Create New Account
        </Link>
      </div>

      <div className="demo-section">
        <p className="demo-label">Quick Demo Access</p>
        <div className="demo-buttons">
          <button
            type="button"
            className="demo-btn"
            onClick={() => handleDemoLogin("student")}
          >
            Student Demo
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => handleDemoLogin("teacher")}
          >
            Teacher Demo
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => handleDemoLogin("admin")}
          >
            Admin Demo
          </button>
        </div>
      </div>
    </form>
  );
}

export default LoginForm;
