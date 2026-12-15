import { Navigate } from "react-router-dom";
import { useAimsSession } from "../services/authSession";

function ProtectedRoute({ allowedRoles, children }) {
  const { isSignedIn, user, loading, needsProvisioning } = useAimsSession();

  if (loading) {
    return (
      <div className="login-container">
        <div className="login-card" style={{ textAlign: "center" }}>
          <span className="brand-badge">AIMS PORTAL</span>
          <h1 style={{ fontSize: "19px", marginTop: "8px" }}>Verifying Session...</h1>
          <p style={{ color: "#64748b", fontSize: "14px", marginTop: "6px" }}>
            Loading your university profile and role permissions.
          </p>
        </div>
      </div>
    );
  }

  if (!isSignedIn || needsProvisioning || !user) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallbackRoute =
      user.role === "admin"
        ? "/admin"
        : user.role === "teacher"
          ? "/teacher"
          : "/student";
    return <Navigate to={fallbackRoute} replace />;
  }

  return children;
}

export default ProtectedRoute;
