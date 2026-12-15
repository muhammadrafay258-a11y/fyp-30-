import { useEffect, useRef, useState } from "react";
import Sidebar from "../Sidebar";
import Topbar from "./Topbar";

function AppShell({
  role,
  activeTab,
  onSelectTab,
  navBadges,
  breadcrumbs = [],
  termLabel = "Fall 2026",
  notifications = [],
  topbarActions = null,
  children,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuTriggerRef = useRef(null);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        menuTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    menuTriggerRef.current?.focus();
  };

  return (
    <div className="aims-shell">
      {drawerOpen && (
        <div
          className="aims-drawer-backdrop"
          aria-hidden="true"
          onClick={handleCloseDrawer}
        />
      )}

      <Sidebar
        role={role}
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        navBadges={navBadges}
        isOpen={drawerOpen}
        onClose={handleCloseDrawer}
      />

      <div className="aims-main-wrap">
        <Topbar
          breadcrumbs={breadcrumbs}
          termLabel={termLabel}
          notifications={notifications}
          actions={topbarActions}
          isDrawerOpen={drawerOpen}
          onOpenDrawer={() => setDrawerOpen(true)}
          menuTriggerRef={menuTriggerRef}
        />

        <main className="aims-main">{children}</main>
      </div>
    </div>
  );
}

export default AppShell;
