import LoginForm from "../components/LoginForm";
import "../styles/Login.css";

function Login() {
  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <span className="brand-badge">AIMS PORTAL</span>
          <h1>Welcome Back</h1>
          <p>Academic Intelligence & Management Suite</p>
        </div>

        <LoginForm />

        <p className="footer-text">
          COMSATS University Islamabad, Wah Campus
        </p>
      </div>
    </div>
  );
}

export default Login;
