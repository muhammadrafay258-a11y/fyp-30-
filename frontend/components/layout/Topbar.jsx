import { Fragment, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAimsSession } from "../../services/authSession";
import { Badge, Button } from "../ui";

function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function Topbar({
  breadcrumbs = [],
  termLabel = "Fall 2026",
  notifications = [],
  actions = null,
  isDrawerOpen = false,
  onOpenDrawer,
  menuTriggerRef,
}) {
  const { user, logout } = useAimsSession();
  const [openMenu, setOpenMenu] = useState(null); // "notifications" | "account" | null
  const rightAreaRef = useRef(null);

  useEffect(() => {
    if (!openMenu) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    const onMouseDown = (e) => {
      if (rightAreaRef.current && !rightAreaRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [openMenu]);

  const userName = user?.name || "University User";
  const userMeta = user?.identifier || user?.email || user?.role || "";
  const hasUnread = notifications.length > 0;

  return (
    <header className="aims-topbar">
      <div className="aims-topbar-left">
        <button
          ref={menuTriggerRef}
          type="button"
          className="aims-icon-btn aims-mobile-menu-btn"
          aria-label="Open navigation menu"
          aria-controls="aims-sidebar"
          aria-expanded={isDrawerOpen}
          onClick={onOpenDrawer}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <nav className="aims-breadcrumbs" aria-label="Breadcrumb">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && (
                  <span className="aims-breadcrumb-sep" aria-hidden="true">
                    /
                  </span>
                )}
                {isLast ? (
                  <span className="aims-breadcrumb-current" aria-current="page">
                    {crumb.label}
                  </span>
                ) : crumb.to ? (
                  <Link to={crumb.to} className="aims-breadcrumb-link">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="aims-breadcrumb-link">{crumb.label}</span>
                )}
              </Fragment>
            );
          })}
        </nav>
      </div>

      <div className="aims-topbar-right" ref={rightAreaRef}>
        {actions}

        {termLabel && <span className="aims-term-tag">{termLabel}</span>}

        {notifications.length > 0 && (
          <div className="aims-notif-wrap">
            <button
              type="button"
              className="aims-icon-btn"
              aria-label={`Academic alerts (${notifications.length})`}
              aria-expanded={openMenu === "notifications"}
              onClick={() =>
                setOpenMenu((prev) => (prev === "notifications" ? null : "notifications"))
              }
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {hasUnread && <span className="aims-notif-dot" aria-hidden="true" />}
            </button>

            {openMenu === "notifications" && (
              <div className="aims-popover" role="region" aria-label="Academic alerts">
                <div className="aims-popover-header">
                  <div>
                    <p className="aims-popover-title">Academic Alerts</p>
                    <p className="aims-popover-sub">
                      {notifications.length} active item{notifications.length === 1 ? "" : "s"} requiring attention
                    </p>
                  </div>
                  <Badge tone="warning">{notifications.length}</Badge>
                </div>
                <div className="aims-popover-list">
                  {notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="aims-popover-item"
                      onClick={() => {
                        setOpenMenu(null);
                        if (item.onSelect) item.onSelect();
                      }}
                    >
                      <span className="aims-popover-item-title">{item.title}</span>
                      <span className="aims-popover-item-desc">{item.description}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="aims-account-wrap">
          <button
            type="button"
            className="aims-account-btn"
            aria-label="Account menu"
            aria-expanded={openMenu === "account"}
            onClick={() => setOpenMenu((prev) => (prev === "account" ? null : "account"))}
          >
            <span className="aims-avatar" aria-hidden="true">
              {getInitials(userName)}
            </span>
            <span className="aims-account-name">{userName}</span>
            <svg
              className="aims-account-chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          {openMenu === "account" && (
            <div className="aims-popover" role="menu" aria-label="User account">
              <div className="aims-popover-header">
                <div>
                  <p className="aims-popover-title">{userName}</p>
                  <p className="aims-popover-sub">{userMeta}</p>
                </div>
                <Badge tone="info">{user?.role || "member"}</Badge>
              </div>
              <div className="aims-popover-footer">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setOpenMenu(null);
                    logout();
                  }}
                >
                  Sign Out
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Topbar;
