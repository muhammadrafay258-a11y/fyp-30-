import RegisterForm from "../components/RegisterForm";
import "../styles/Login.css";

function Register() {
  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <span className="brand-badge">AIMS PORTAL</span>
          <h1>Create Account</h1>
          <p>Register for Academic Intelligence & Management Suite</p>
        </div>

        <RegisterForm />

        <p className="footer-text">
          COMSATS University Islamabad, Wah Campus
        </p>
      </div>
    </div>
  );
}

export default Register;
