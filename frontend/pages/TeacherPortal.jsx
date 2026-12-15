import { useCallback, useEffect, useRef, useState } from "react";
import AppShell from "../components/layout/AppShell";
import TeacherDashboard from "../components/teacher/TeacherDashboard";
import TeacherAttendance from "../components/teacher/TeacherAttendance";
import TeacherGrades from "../components/teacher/TeacherGrades";
import TeacherStudents from "../components/teacher/TeacherStudents";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../components/ui";
import { useAimsSession } from "../services/authSession";
import { loadTeacherWorkspace } from "../services/teacherService";

const TEACHER_TAB_LABELS = {
  dashboard: "Teaching Workspace",
  attendance: "Attendance",
  grades: "Assessments & Grades",
  students: "Students & Performance",
};

function TeacherPortal() {
  const { user } = useAimsSession();
  const teacherName = user?.name || "Teacher";
  const activeRef = useRef(true);

  const [activeTab, setActiveTab] = useState("dashboard");
  const [sections, setSections] = useState([]);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [attendanceSessions, setAttendanceSessions] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await loadTeacherWorkspace();
      if (!activeRef.current) return;
      setSections(data.sections || []);
      setSelectedSectionId((current) => current || data.sections?.[0]?.id || "");
      setAttendanceSessions(data.attendanceSessions || []);
      setAssessments(data.assessments || []);
      setPolicy(data.policy || null);
    } catch (err) {
      if (!activeRef.current) return;
      setError(err.message || "Failed to load your teaching workspace.");
    } finally {
      if (activeRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    activeRef.current = true;
    loadWorkspace();
    return () => {
      activeRef.current = false;
    };
  }, [loadWorkspace]);

  const openSectionAction = (sectionId, targetTab) => {
    if (sectionId) setSelectedSectionId(sectionId);
    setActiveTab(targetTab);
  };

  const termLabel = sections[0]?.term || "Fall 2026";

  return (
    <AppShell
      role="teacher"
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      termLabel={termLabel}
      breadcrumbs={[
        { label: "AIMS" },
        { label: "Faculty Portal" },
        { label: TEACHER_TAB_LABELS[activeTab] || "Teaching Workspace" },
      ]}
    >
      {loading ? (
        <LoadingState label="Loading your assigned sections, attendance, and assessments..." rows={5} />
      ) : error ? (
        <ErrorState
          title="Could Not Load the Faculty Portal"
          message={error}
          onRetry={loadWorkspace}
        />
      ) : sections.length === 0 ? (
        <div className="aims-stack">
          <PageHeader
            title="Teaching Workspace"
            description={`Welcome, ${teacherName}. Your faculty account is active but no sections are assigned yet.`}
          />
          <EmptyState
            title="No Sections Assigned"
            description="No course sections are assigned to your faculty account for this term. Ask the administration to assign sections under Teachers & Logins."
          />
        </div>
      ) : (
        <>
          {activeTab === "dashboard" && (
            <TeacherDashboard
              sections={sections}
              attendanceSessions={attendanceSessions}
              assessments={assessments}
              policy={policy}
              teacherName={teacherName}
              onRecordAttendance={(sectionId) => openSectionAction(sectionId, "attendance")}
              onEnterMarks={(sectionId) => openSectionAction(sectionId, "grades")}
              onViewRoster={(sectionId) => openSectionAction(sectionId, "students")}
            />
          )}

          {activeTab === "attendance" && (
            <TeacherAttendance
              sections={sections}
              selectedSectionId={selectedSectionId}
              onSelectSection={setSelectedSectionId}
              attendanceSessions={attendanceSessions}
              policy={policy}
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
              policy={policy}
              teacherName={teacherName}
              onAssessmentsUpdated={setAssessments}
            />
          )}

          {activeTab === "students" && (
            <TeacherStudents
              sections={sections}
              selectedSectionId={selectedSectionId}
              onSelectSection={setSelectedSectionId}
              attendanceSessions={attendanceSessions}
              assessments={assessments}
              policy={policy}
            />
          )}
        </>
      )}
    </AppShell>
  );
}

export default TeacherPortal;
