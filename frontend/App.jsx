import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { AuthSessionProvider } from "./services/authSession";
import ProtectedRoute from "./components/ProtectedRoute";
import { EmptyState } from "./components/ui";

import Login from "./pages/Login";
import Register from "./pages/Register";

import StudentPortal from "./pages/StudentPortal";
import TeacherPortal from "./pages/TeacherPortal";
import AdminPortal from "./pages/AdminPortal";

function NotFoundPage() {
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
      <div style={{ width: "100%", maxWidth: "480px" }}>
        <EmptyState
          title="Page Not Found"
          description="The route you requested does not exist in AIMS. Return to sign in or your assigned portal."
          action={
            <Link to="/" className="aims-btn aims-btn--primary aims-btn--md">
              Return to Sign In
            </Link>
          }
        />
      </div>
    </main>
  );
}

function App() {
  return (
    <AuthSessionProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            path="/student/*"
            element={
              <ProtectedRoute allowedRoles={["student"]}>
                <StudentPortal />
              </ProtectedRoute>
            }
          />

          <Route
            path="/teacher/*"
            element={
              <ProtectedRoute allowedRoles={["teacher"]}>
                <TeacherPortal />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminPortal />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthSessionProvider>
  );
}

export default App;
