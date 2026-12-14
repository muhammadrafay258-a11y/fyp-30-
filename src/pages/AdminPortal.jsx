import { useMemo, useState } from "react";
import Sidebar from "../components/Sidebar";
import AdminStudents from "../components/admin/AdminStudents";
import AdminTeachers from "../components/admin/AdminTeachers";
import CsvImport from "../components/admin/CsvImport";
import PolicySettings from "../components/admin/PolicySettings";
import { getAdminStudentDirectory, resetAllAdminData } from "../services/adminService";
import { getActivePolicy, getStorageModeLabel, readAimsStore } from "../services/aimsStore";
import { getUserSession } from "../services/authSession";
import "../styles/Dashboard.css";

function AdminPortal() {
  const session = getUserSession();
  const adminName = session?.name || "AIMS Administrator";

  const [activeTab, setActiveTab] = useState("dashboard");
  const [store, setStore] = useState(() => readAimsStore());
  const activePolicy = getActivePolicy(store);
  const directory = useMemo(() => getAdminStudentDirectory(store), [store]);

  const handleReset = () => {
    const fresh = resetAllAdminData();
    setStore(fresh);
  };

  return (
    <div className="dashboard">
      <Sidebar role="admin" activeTab={activeTab} onSelectTab={setActiveTab} />

      <div className="workspace-shell">
        <header className="lms-topbar">
          <div className="lms-campus-title">
            <span>COMSATS University Islamabad · Wah Campus</span>
            <span className="lms-term-pill">Admin Console</span>
          </div>

          <div className="header-actions">
            <span className="mode-pill">{getStorageModeLabel()}</span>
            <button type="button" className="btn-outline btn-sm" onClick={handleReset}>
              Reset Seed Data
            </button>
          </div>
        </header>

        <main className="dashboard-content">
          {activeTab === "dashboard" && (
            <>
              <div className="portal-header">
                <div>
                  <h1>Administration Overview</h1>
                  <p className="portal-subtitle">
                    Manage departments, classes, teacher login access, and university policies.
                  </p>
                </div>
                <div className="btn-group">
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={() => setActiveTab("students")}
                  >
                    Students &amp; Classes
                  </button>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => setActiveTab("teachers")}
                  >
                    Assign Teacher Login
                  </button>
                </div>
              </div>

              <div className="dashboard-cards">
                <div className="dashboard-card">
                  <h3>Total Students</h3>
                  <h2>{store.students.length}</h2>
                  <p>
                    {directory.departments.length} departments · {directory.classes.length} classes
                  </p>
                </div>

                <div className="dashboard-card">
                  <h3>Faculty &amp; Sections</h3>
                  <h2>
                    {(store.teachers || []).length} / {store.sections.length}
                  </h2>
                  <p>Active teachers / course sections</p>
                </div>

                <div className="dashboard-card">
                  <h3>Exam Attendance Rule</h3>
                  <h2>{activePolicy.classAttendanceThreshold}%</h2>
                  <p>{activePolicy.name}</p>
                </div>

                <div className="dashboard-card">
                  <h3>Probation Cutoff</h3>
                  <h2>{Number(activePolicy.probationCgpa).toFixed(2)}</h2>
                  <p>{store.prerequisites.length} prerequisite rules</p>
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h2>Departments at a Glance</h2>
                    <p>Click Students &amp; Classes to filter by class or inspect full records.</p>
                  </div>
                </div>

                <div className="mini-grid">
                  {directory.departments.map((dept) => (
                    <div
                      key={dept.name}
                      className="mini-card clickable"
                      onClick={() => setActiveTab("students")}
                    >
                      <strong>{dept.name}</strong>
                      <div
                        style={{
                          fontSize: "22px",
                          fontWeight: 700,
                          color: "#1e40af",
                          margin: "6px 0 4px",
                        }}
                      >
                        {dept.studentCount} Students
                      </div>
                      <div className="summary-text">Classes: {dept.classes.join(", ")}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === "students" && <AdminStudents store={store} />}

          {activeTab === "teachers" && (
            <AdminTeachers
              store={store}
              adminName={adminName}
              onStoreUpdated={setStore}
            />
          )}

          {activeTab === "policy" && (
            <PolicySettings
              store={store}
              adminName={adminName}
              onStoreUpdated={setStore}
            />
          )}

          {activeTab === "import" && (
            <CsvImport
              store={store}
              adminName={adminName}
              onStoreUpdated={setStore}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default AdminPortal;
