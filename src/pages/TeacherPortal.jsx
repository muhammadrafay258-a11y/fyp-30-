import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import TeacherAttendance from "../components/teacher/TeacherAttendance";
import TeacherGrades from "../components/teacher/TeacherGrades";
import { getUserSession } from "../services/authSession";
import {
  loadTeacherWorkspace,
  resetTeacherDemoData,
} from "../services/teacherService";
import "../styles/Dashboard.css";

const BANNER_TONES = ["", "teal", "indigo", "amber"];

function TeacherPortal() {
  const session = getUserSession();
  const teacherName = session?.name || "Laraib Saeed";

  const [activeTab, setActiveTab] = useState("dashboard");
  const [sections, setSections] = useState([]);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [attendanceSessions, setAttendanceSessions] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [storageMode, setStorageMode] = useState("local-demo");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadTeacherWorkspace(session).then((data) => {
      if (!active) return;
      setSections(data.sections || []);
      setSelectedSectionId(data.sections?.[0]?.id || "");
      setAttendanceSessions(data.attendanceSessions || []);
      setAssessments(data.assessments || []);
      setStorageMode(data.mode || "local-demo");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [session?.identifier, session?.name]);

  const openSectionAction = (sectionId, targetTab) => {
    setSelectedSectionId(sectionId);
    setActiveTab(targetTab);
  };

  const handleResetDemo = async () => {
    resetTeacherDemoData();
    const fresh = await loadTeacherWorkspace(session);
    setSections(fresh.sections || []);
    setAttendanceSessions(fresh.attendanceSessions || []);
    setAssessments(fresh.assessments || []);
    setSelectedSectionId(fresh.sections?.[0]?.id || "");
  };

  return (
    <div className="dashboard">
      <Sidebar role="teacher" activeTab={activeTab} onSelectTab={setActiveTab} />

      <div className="workspace-shell">
        <header className="lms-topbar">
          <div className="lms-campus-title">
            <span>COMSATS University Islamabad · Wah Campus</span>
            <span className="lms-term-pill">Fall 2026</span>
          </div>

          <div className="header-actions">
            <span className={`mode-pill ${storageMode === "supabase" ? "connected" : ""}`}>
              {storageMode === "supabase" ? "Supabase Connected" : "Local Store"}
            </span>
            {storageMode !== "supabase" && (
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={handleResetDemo}
              >
                Reset Demo Data
              </button>
            )}
          </div>
        </header>

        <main className="dashboard-content">
          {loading ? (
            <div className="panel">
              <p className="summary-text">Loading assigned sections...</p>
            </div>
          ) : sections.length === 0 ? (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <h2>No Sections Assigned Yet</h2>
                  <p>
                    No course sections are assigned to <strong>{teacherName}</strong>. Ask the
                    Admin to assign sections under Teachers &amp; Logins.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {activeTab === "dashboard" && (
                <>
                  <div className="portal-header">
                    <div>
                      <h1>My Teaching Sections</h1>
                      <p className="portal-subtitle">
                        Welcome, <strong>{teacherName}</strong> — select a section to record
                        attendance or marks.
                      </p>
                    </div>
                  </div>

                  <div className="course-grid">
                    {sections.map((sec, idx) => {
                      const sessCount = attendanceSessions.filter(
                        (s) => s.sectionId === sec.id
                      ).length;
                      const usedWeight = assessments
                        .filter((a) => a.sectionId === sec.id)
                        .reduce((sum, a) => sum + Number(a.weight || 0), 0);
                      const tone = BANNER_TONES[idx % BANNER_TONES.length];

                      return (
                        <div key={sec.id} className="course-card" style={{ cursor: "default" }}>
                          <div className={`course-card-banner ${tone}`} />
                          <div className="course-card-body">
                            <div className="course-card-top">
                              <span className="course-code-tag">
                                {sec.courseCode} · {sec.sectionName}
                              </span>
                              <span className="badge neutral">{sec.students.length} Students</span>
                            </div>

                            <div>
                              <h3 className="course-card-title">{sec.courseTitle}</h3>
                              <p className="course-card-meta">
                                {sec.term} · {sec.creditHours} Credit Hours
                              </p>
                            </div>

                            <div className="course-card-metrics">
                              <div>
                                <div className="course-metric-label">Sessions Logged</div>
                                <div className="course-metric-value">
                                  {sessCount} / {sec.plannedSessions}
                                </div>
                              </div>
                              <div>
                                <div className="course-metric-label">Weight Assessed</div>
                                <div className="course-metric-value">{usedWeight}% / 100%</div>
                              </div>
                            </div>
                          </div>

                          <div
                            className="course-card-footer"
                            style={{ gap: "10px", justifyContent: "flex-start" }}
                          >
                            <button
                              type="button"
                              className="btn-primary btn-sm"
                              onClick={() => openSectionAction(sec.id, "attendance")}
                            >
                              Add Attendance
                            </button>
                            <button
                              type="button"
                              className="btn-outline btn-sm"
                              onClick={() => openSectionAction(sec.id, "grades")}
                            >
                              Add Marks
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {activeTab === "attendance" && (
                <TeacherAttendance
                  sections={sections}
                  selectedSectionId={selectedSectionId}
                  onSelectSection={setSelectedSectionId}
                  attendanceSessions={attendanceSessions}
                  teacherName={teacherName}
                  onSessionsUpdated={setAttendanceSessions}
                />
              )}

              {activeTab === "grades" && (
                <TeacherGrades
                  sections={sections}
                  selectedSectionId={selectedSectionId}
                  onSelectSection={setSelectedSectionId}
                  assessments={assessments}
                  teacherName={teacherName}
                  onAssessmentsUpdated={setAssessments}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default TeacherPortal;
