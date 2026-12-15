import { NavLink } from "react-router-dom";

function NavIcon({ id }) {
  switch (id) {
    case "overview":
    case "dashboard":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "courses":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "attendance":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4" />
        </svg>
      );
    case "gpa":
    case "grades":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M3 3v18h18" />
          <path d="M7 14l4-4 4 3 5-6" />
        </svg>
      );
    case "standing":
    case "probation":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M12 8v4m0 4h.01" />
        </svg>
      );
    case "prerequisites":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="6" cy="6" r="2.75" />
          <circle cx="18" cy="12" r="2.75" />
          <circle cx="6" cy="18" r="2.75" />
          <path d="M8.6 7.3l6.8 3.4M8.6 16.7l6.8-3.4" />
        </svg>
      );
    case "users":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="9" cy="8" r="3.25" />
          <path d="M2.5 20v-1.5A4.5 4.5 0 0 1 7 14h4a4.5 4.5 0 0 1 4.5 4.5V20" />
          <path d="M16.5 5.2a3.25 3.25 0 0 1 0 5.6M18 14.2a4.5 4.5 0 0 1 3.5 4.3V20" />
        </svg>
      );
    case "students":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "teachers":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case "policy":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "import":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      );
    default:
      return null;
  }
}

export const PORTAL_NAV_GROUPS = {
  student: [
    {
      label: "Academic",
      items: [
        { id: "overview", label: "Overview", to: "/student", end: true },
        { id: "courses", label: "My Courses", to: "/student/courses" },
        { id: "attendance", label: "Attendance", to: "/student/attendance" },
        { id: "gpa", label: "Grades & GPA", to: "/student/grades" },
      ],
    },
    {
      label: "Planning & Risk",
      items: [
        { id: "standing", label: "Academic Standing", to: "/student/standing" },
        { id: "prerequisites", label: "Prerequisites & Drop", to: "/student/prerequisites" },
      ],
    },
  ],
  teacher: [
    {
      label: "Instruction",
      items: [
        { id: "dashboard", label: "My Sections" },
        { id: "attendance", label: "Attendance" },
        { id: "grades", label: "Marks & Grades" },
        { id: "students", label: "Students & Performance" },
      ],
    },
  ],
  admin: [
    {
      label: "Administration",
      items: [
        { id: "dashboard", label: "Overview" },
        { id: "users", label: "Users & Roles" },
        { id: "students", label: "Students" },
        { id: "teachers", label: "Teachers" },
      ],
    },
    {
      label: "Governance",
      items: [
        { id: "policy", label: "University Policies" },
        { id: "import", label: "Data Import" },
      ],
    },
  ],
};

const ROLE_LABELS = {
  student: "Student Portal",
  teacher: "Faculty Portal",
  admin: "Admin Console",
};

function Sidebar({
  role,
  activeTab = "dashboard",
  onSelectTab,
  navBadges = {},
  isOpen = false,
  onClose,
}) {
  const groups = PORTAL_NAV_GROUPS[role] || [];
  const roleLabel = ROLE_LABELS[role] || "Portal";

  const handleTabClick = (itemId) => {
    if (onSelectTab) onSelectTab(itemId);
    if (onClose) onClose();
  };

  return (
    <aside
      id="aims-sidebar"
      className={`aims-sidebar ${isOpen ? "is-open" : ""}`}
      aria-label={`${roleLabel} navigation`}
    >
      <div className="aims-sidebar-top">
        <div className="aims-brand">
          <div className="aims-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3L2 8l10 5 10-5-10-5z" />
              <path d="M6 10.5V16c0 1.8 2.7 3.5 6 3.5s6-1.7 6-3.5v-5.5" />
            </svg>
          </div>
          <div className="aims-brand-text">
            <p className="aims-brand-name">AIMS</p>
            <p className="aims-brand-portal">{roleLabel}</p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            className="aims-icon-btn aims-sidebar-close"
            aria-label="Close navigation menu"
            onClick={onClose}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      <nav className="aims-nav-groups" aria-label="Primary">
        {groups.map((group) => (
          <div key={group.label}>
            <span className="aims-nav-group-label">{group.label}</span>
            <div className="aims-nav-list">
              {group.items.map((item) => {
                const count = navBadges[item.id];
                if (item.to && !onSelectTab) {
                  return (
                    <NavLink
                      key={item.id}
                      to={item.to}
                      end={item.end}
                      onClick={() => onClose && onClose()}
                      className={({ isActive }) =>
                        `aims-nav-item ${isActive ? "is-active" : ""}`
                      }
                    >
                      <span className="aims-nav-item-main">
                        <NavIcon id={item.id} />
                        <span>{item.label}</span>
                      </span>
                      {count > 0 && (
                        <span className="aims-nav-count" aria-label={`${count} alerts`}>
                          {count}
                        </span>
                      )}
                    </NavLink>
                  );
                }

                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    className={`aims-nav-item ${isActive ? "is-active" : ""}`}
                    onClick={() => handleTabClick(item.id)}
                  >
                    <span className="aims-nav-item-main">
                      <NavIcon id={item.id} />
                      <span>{item.label}</span>
                    </span>
                    {count > 0 && (
                      <span className="aims-nav-count" aria-label={`${count} alerts`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="aims-sidebar-footer">
        <p className="aims-sidebar-campus">
          COMSATS University Islamabad
          <br />
          Wah Campus
        </p>
      </div>
    </aside>
  );
}

export default Sidebar;
