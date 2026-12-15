import { useCallback, useEffect, useRef, useState } from "react";
import AppShell from "../components/layout/AppShell";
import AdminDashboard from "../components/admin/AdminDashboard";
import AdminUsers from "../components/admin/AdminUsers";
import AdminStudents from "../components/admin/AdminStudents";
import AdminTeachers from "../components/admin/AdminTeachers";
import CsvImport from "../components/admin/CsvImport";
import PolicySettings from "../components/admin/PolicySettings";
import {
  ConfirmDialog,
  ErrorState,
  LoadingState,
  StatusBanner,
} from "../components/ui";
import { fetchAdminOverview, resetAllAdminData } from "../services/adminService";

const ADMIN_TAB_LABELS = {
  dashboard: "Overview",
  users: "Users & Roles",
  students: "Students",
  teachers: "Teachers",
  policy: "University Policies",
  import: "Data Import",
};

function AdminPortal() {
  const activeRef = useRef(true);

  const [activeTab, setActiveTab] = useState("dashboard");
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchAdminOverview();
      if (!activeRef.current) return;
      setStore(res);
    } catch (err) {
      if (!activeRef.current) return;
      setError(err.message || "Failed to load administration records.");
    } finally {
      if (activeRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    activeRef.current = true;
    loadOverview();
    return () => {
      activeRef.current = false;
    };
  }, [loadOverview]);

  const handleReset = async () => {
    setResetting(true);
    try {
      const fresh = await resetAllAdminData();
      setStore(fresh);
      setResetOpen(false);
      setNotice({
        type: "success",
        text: "Seed data restored. Students, sections, policies, and import history now match the baseline dataset.",
      });
    } catch (err) {
      setResetOpen(false);
      setNotice({ type: "error", text: err.message });
    } finally {
      setResetting(false);
    }
  };

  const handleTabSelect = (tabId) => {
    setActiveTab(tabId);
    setNotice(null);
  };

  return (
    <AppShell
      role="admin"
      activeTab={activeTab}
      onSelectTab={handleTabSelect}
      termLabel="Admin Console"
      breadcrumbs={[
        { label: "AIMS" },
        { label: "Administration" },
        { label: ADMIN_TAB_LABELS[activeTab] || "Overview" },
      ]}
      topbarActions={
        store ? (
          <button
            type="button"
            className="aims-btn aims-btn--secondary aims-btn--sm"
            onClick={() => setResetOpen(true)}
          >
            Reset Seed Data
          </button>
        ) : null
      }
    >
      {loading ? (
        <LoadingState label="Loading administration records from the AIMS database..." rows={6} />
      ) : error ? (
        <ErrorState
          title="Could Not Load the Admin Console"
          message={error}
          onRetry={loadOverview}
        />
      ) : (
        store && (
          <div className="aims-stack">
            {notice && (
              <StatusBanner
                tone={notice.type === "error" ? "danger" : "safe"}
                action={
                  <button
                    type="button"
                    className="aims-btn aims-btn--ghost aims-btn--sm"
                    onClick={() => setNotice(null)}
                  >
                    Dismiss
                  </button>
                }
              >
                {notice.text}
              </StatusBanner>
            )}

            {activeTab === "dashboard" && (
              <AdminDashboard store={store} onNavigate={handleTabSelect} />
            )}

            {activeTab === "users" && <AdminUsers store={store} onStoreUpdated={setStore} />}

            {activeTab === "students" && <AdminStudents store={store} />}

            {activeTab === "teachers" && (
              <AdminTeachers store={store} onStoreUpdated={setStore} />
            )}

            {activeTab === "policy" && (
              <PolicySettings store={store} onStoreUpdated={setStore} />
            )}

            {activeTab === "import" && <CsvImport store={store} onStoreUpdated={setStore} />}
          </div>
        )
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleReset}
        title="Reset all seed data"
        description="This restores students, courses, sections, enrollments, attendance, assessments, policies, and import history to the baseline dataset. Any data entered during testing will be replaced."
        confirmLabel="Reset Data"
        tone="danger"
        loading={resetting}
      />
    </AppShell>
  );
}

export default AdminPortal;
