import { Navigate } from "react-router-dom";
import { useAimsSession } from "../services/authSession";
import { LoadingState } from "./ui";

function ProtectedRoute({ allowedRoles, children }) {
  const { isSignedIn, user, loading, needsProvisioning } = useAimsSession();

  if (loading) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div style={{ width: "100%", maxWidth: "420px" }}>
          <LoadingState label="Verifying academic session and permissions..." rows={3} />
        </div>
      </main>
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
