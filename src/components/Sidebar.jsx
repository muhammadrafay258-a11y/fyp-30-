import { Link, useNavigate } from "react-router-dom";
import { clearUserSession, getUserSession } from "../services/authSession";

function NavIcon({ id }) {
  switch (id) {
    case "dashboard":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "attendance":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4" />
        </svg>
      );
    case "gpa":
    case "grades":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 3v18h18" />
          <path d="M7 14l4-4 4 3 5-6" />
        </svg>
      );
    case "probation":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 9v4m0 4h.01" />
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        </svg>
      );
    case "prerequisites":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="6" cy="6" r="3" />
          <circle cx="18" cy="12" r="3" />
          <circle cx="6" cy="18" r="3" />
          <path d="M8.7 7.3l6.6 3.4M8.7 16.7l6.6-3.4" />
        </svg>
      );
    case "students":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "teachers":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case "policy":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "import":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      );
    default:
      return null;
  }
}

const MENUS = {
  student: [
    { id: "dashboard", label: "My Courses" },
    { id: "attendance", label: "Attendance Alerts" },
    { id: "gpa", label: "GPA & Predictor" },
    { id: "probation", label: "Probation Alert" },
    { id: "prerequisites", label: "Prerequisites" },
  ],
  teacher: [
    { id: "dashboard", label: "My Sections" },
    { id: "attendance", label: "Add Attendance" },
    { id: "grades", label: "Add Marks & Grades" },
  ],
  admin: [
    { id: "dashboard", label: "Overview" },
    { id: "students", label: "Students & Classes" },
    { id: "teachers", label: "Teachers & Logins" },
    { id: "policy", label: "University Policies" },
    { id: "import", label: "Data Import" },
  ],
};

function Sidebar({ role, activeTab = "dashboard", onSelectTab }) {
  const navigate = useNavigate();
  const items = MENUS[role] || [];
  const session = getUserSession();

  const handleLogout = () => {
    clearUserSession();
    navigate("/");
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-crest">A</div>
        <div className="sidebar-brand-text">
          <h2>AIMS LMS</h2>
          <p className="sidebar-role">{role.toUpperCase()} PORTAL</p>
        </div>
      </div>

      <span className="sidebar-section-label">Navigation</span>

      <nav>
        {items.map((item) =>
          onSelectTab ? (
            <button
              key={item.id}
              type="button"
              className={`sidebar-link ${activeTab === item.id ? "active" : ""}`}
              onClick={() => onSelectTab(item.id)}
            >
              <NavIcon id={item.id} />
              <span>{item.label}</span>
            </button>
          ) : (
            <Link
              key={item.id}
              to="#"
              className={`sidebar-link ${activeTab === item.id ? "active" : ""}`}
            >
              <NavIcon id={item.id} />
              <span>{item.label}</span>
            </Link>
          )
        )}
      </nav>

      <div className="sidebar-footer">
        {session?.name && (
          <div className="sidebar-user-card">
            <p className="sidebar-user-name">{session.name}</p>
            <p className="sidebar-user-meta">{session.identifier || role}</p>
          </div>
        )}
        <button type="button" onClick={handleLogout} className="logout-link">
          Sign Out
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
