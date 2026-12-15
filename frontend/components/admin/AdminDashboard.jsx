import { useMemo } from "react";
import {
  Badge,
  DataTable,
  EmptyState,
  MetricCell,
  MetricStrip,
  PageHeader,
  StatusBanner,
} from "../ui";
import { formatDateTime } from "../../utils/academics";

function AdminDashboard({ store, onNavigate }) {
  const students = store.students || [];
  const teachers = store.teachers || [];
  const sections = store.sections || [];
  const departments = store.departments || [];
  const users = store.users || [];
  const imports = store.importHistory || [];
  const policyLogs = store.policyLogs || [];
  const activePolicy =
    (store.policies || []).find((policy) => policy.id === store.activePolicyId) ||
    (store.policies || [])[0] ||
    null;

  const operations = useMemo(() => {
    const unassignedSections = sections.filter((section) => !section.teacherName);
    const inactiveUsers = users.filter((user) => user.isActive === false);
    const atRiskStudents = students.filter((student) => student.hasShortOrRisk);
    const ungradedStudents = students.filter((student) =>
      (student.courseDetails || []).some((course) => course.marksPct === null)
    );
    return {
      unassignedSections,
      inactiveUsers,
      atRiskStudents,
      ungradedStudents,
    };
  }, [sections, users, students]);

  const departmentColumns = [
    {
      key: "name",
      header: "Department",
      render: (dept) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">{dept.name}</span>
          <span className="aims-cell-sub">
            {dept.classCount} class{dept.classCount === 1 ? "" : "es"}
          </span>
        </div>
      ),
    },
    {
      key: "students",
      header: "Students",
      align: "right",
      numeric: true,
      width: "90px",
      render: (dept) => <span className="aims-cell-strong tabular-nums">{dept.studentCount}</span>,
    },
    {
      key: "classes",
      header: "Active Classes",
      render: (dept) => (
        <div className="aims-chip-row">
          {(dept.classes || []).slice(0, 3).map((className) => (
            <Badge key={className} tone="neutral">
              {className}
            </Badge>
          ))}
          {(dept.classes || []).length > 3 && (
            <Badge tone="info">+{dept.classes.length - 3}</Badge>
          )}
        </div>
      ),
    },
  ];

  const policyLogColumns = [
    {
      key: "change",
      header: "Change",
      render: (log) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">{log.field}</span>
          <span className="aims-cell-sub">{log.changedBy}</span>
        </div>
      ),
    },
    {
      key: "values",
      header: "Value",
      render: (log) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-sub">
            <span className="aims-muted-label">From</span> {log.oldValue || "—"}
          </span>
          <span className="aims-cell-strong">
            <span className="aims-muted-label">To</span> {log.newValue || "—"}
          </span>
        </div>
      ),
    },
    {
      key: "time",
      header: "When",
      align: "right",
      render: (log) => <span className="aims-cell-sub">{formatDateTime(log.changedAt)}</span>,
    },
  ];

  return (
    <div className="aims-stack">
      <PageHeader
        title="Administration Overview"
        description="University-wide records, faculty access, sections, and academic policy in one console."
        actions={
          <>
            <button
              type="button"
              className="aims-btn aims-btn--secondary aims-btn--sm"
              onClick={() => onNavigate("import")}
            >
              Import Data
            </button>
            <button
              type="button"
              className="aims-btn aims-btn--primary aims-btn--sm"
              onClick={() => onNavigate("teachers")}
            >
              Add Teacher Login
            </button>
          </>
        }
      />

      <MetricStrip label="University records summary">
        <MetricCell
          label="Students"
          value={students.length}
          meta={`${departments.length} departments · ${(store.classes || []).length} classes`}
        />
        <MetricCell
          label="Faculty Accounts"
          value={users.filter((user) => user.role === "teacher").length}
          meta={`${teachers.length} faculty profiles`}
        />
        <MetricCell
          label="Course Sections"
          value={sections.length}
          meta={`${(store.courses || []).length} courses defined`}
        />
        <MetricCell
          label="Active Policy"
          value={`${Number(activePolicy?.classAttendanceThreshold ?? 80)}%`}
          meta={activePolicy?.name || "No policy configured"}
        />
      </MetricStrip>

      <div className="aims-workspace-grid">
        <div className="aims-stack">
          <section className="aims-surface" aria-labelledby="admin-departments-title">
            <div className="aims-surface-header">
              <div>
                <h2 id="admin-departments-title" className="aims-surface-title">
                  Departments &amp; Classes
                </h2>
                <p className="aims-surface-subtitle">
                  Enrollment distribution across academic departments.
                </p>
              </div>
              <button
                type="button"
                className="aims-btn aims-btn--ghost aims-btn--sm"
                onClick={() => onNavigate("students")}
              >
                Open Student Directory
              </button>
            </div>

            <DataTable
              columns={departmentColumns}
              rows={departments}
              rowKey="name"
              emptyState={
                <EmptyState
                  title="No Departments Configured"
                  description="Departments appear once student records are imported or seeded."
                />
              }
            />
          </section>

          <section className="aims-surface" aria-labelledby="admin-policy-log-title">
            <div className="aims-surface-header">
              <div>
                <h2 id="admin-policy-log-title" className="aims-surface-title">
                  Recent Policy Changes
                </h2>
                <p className="aims-surface-subtitle">
                  Audit trail of the latest academic policy updates.
                </p>
              </div>
              <button
                type="button"
                className="aims-btn aims-btn--ghost aims-btn--sm"
                onClick={() => onNavigate("policy")}
              >
                Manage Policies
              </button>
            </div>

            <DataTable
              columns={policyLogColumns}
              rows={policyLogs.slice(0, 5)}
              rowKey="id"
              emptyState={
                <EmptyState
                  title="No Policy Changes Recorded"
                  description="Policy updates made from the governance console will appear here."
                />
              }
            />
          </section>
        </div>

        <div className="aims-stack">
          <section className="aims-surface" aria-labelledby="admin-operations-title">
            <div className="aims-surface-header">
              <div>
                <h2 id="admin-operations-title" className="aims-surface-title">
                  Operational Status
                </h2>
                <p className="aims-surface-subtitle">
                  Live records that may need administrative follow-up.
                </p>
              </div>
            </div>

            {operations.unassignedSections.length === 0 &&
            operations.inactiveUsers.length === 0 &&
            operations.atRiskStudents.length === 0 ? (
              <StatusBanner tone="safe" title="No outstanding records.">
                Every section has a teacher, all accounts are active, and no student is below the
                attendance threshold.
              </StatusBanner>
            ) : (
              <ul className="aims-data-list">
                {operations.unassignedSections.length > 0 && (
                  <li className="aims-data-list-item">
                    <div className="aims-cell-stack">
                      <span className="aims-cell-strong">
                        {operations.unassignedSections.length} section
                        {operations.unassignedSections.length === 1 ? "" : "s"} without a teacher
                      </span>
                      <span className="aims-cell-sub">
                        Students cannot access attendance or grades for these sections.
                      </span>
                    </div>
                    <button
                      type="button"
                      className="aims-btn aims-btn--secondary aims-btn--sm"
                      onClick={() => onNavigate("teachers")}
                    >
                      Assign
                    </button>
                  </li>
                )}

                {operations.inactiveUsers.length > 0 && (
                  <li className="aims-data-list-item">
                    <div className="aims-cell-stack">
                      <span className="aims-cell-strong">
                        {operations.inactiveUsers.length} inactive user account
                        {operations.inactiveUsers.length === 1 ? "" : "s"}
                      </span>
                      <span className="aims-cell-sub">
                        Sign-in is blocked until the account is reactivated.
                      </span>
                    </div>
                    <button
                      type="button"
                      className="aims-btn aims-btn--secondary aims-btn--sm"
                      onClick={() => onNavigate("users")}
                    >
                      Review
                    </button>
                  </li>
                )}

                {operations.atRiskStudents.length > 0 && (
                  <li className="aims-data-list-item">
                    <div className="aims-cell-stack">
                      <span className="aims-cell-strong">
                        {operations.atRiskStudents.length} student
                        {operations.atRiskStudents.length === 1 ? "" : "s"} below attendance
                        threshold
                      </span>
                      <span className="aims-cell-sub">
                        Based on the {Number(activePolicy?.classAttendanceThreshold ?? 80)}% exam
                        attendance rule.
                      </span>
                    </div>
                    <button
                      type="button"
                      className="aims-btn aims-btn--secondary aims-btn--sm"
                      onClick={() => onNavigate("students")}
                    >
                      Inspect
                    </button>
                  </li>
                )}

                {operations.ungradedStudents.length > 0 && (
                  <li className="aims-data-list-item">
                    <div className="aims-cell-stack">
                      <span className="aims-cell-strong">
                        {operations.ungradedStudents.length} student
                        {operations.ungradedStudents.length === 1 ? "" : "s"} with pending marks
                      </span>
                      <span className="aims-cell-sub">
                        At least one enrolled course has no recorded assessment marks.
                      </span>
                    </div>
                    <button
                      type="button"
                      className="aims-btn aims-btn--secondary aims-btn--sm"
                      onClick={() => onNavigate("students")}
                    >
                      Inspect
                    </button>
                  </li>
                )}
              </ul>
            )}
          </section>

          <section className="aims-surface" aria-labelledby="admin-imports-title">
            <div className="aims-surface-header">
              <div>
                <h2 id="admin-imports-title" className="aims-surface-title">
                  Recent Data Imports
                </h2>
                <p className="aims-surface-subtitle">Latest CSV commits to the AIMS database.</p>
              </div>
              <button
                type="button"
                className="aims-btn aims-btn--ghost aims-btn--sm"
                onClick={() => onNavigate("import")}
              >
                Import
              </button>
            </div>

            {imports.length === 0 ? (
              <EmptyState
                title="No Imports Yet"
                description="Upload official student, course, section, or result exports from Data Import."
              />
            ) : (
              <ul className="aims-data-list">
                {imports.slice(0, 4).map((entry) => (
                  <li key={entry.id} className="aims-data-list-item">
                    <div className="aims-cell-stack">
                      <span className="aims-cell-strong">
                        {store.csvSchemas?.[entry.dataType]?.label || entry.dataType}
                      </span>
                      <span className="aims-cell-sub">
                        {entry.fileName} · {entry.importedBy}
                      </span>
                    </div>
                    <div className="aims-cell-stack is-end">
                      <Badge tone={entry.rowsFailed > 0 ? "warning" : "safe"}>
                        {entry.rowsOk} saved
                      </Badge>
                      <span className="aims-cell-sub">{formatDateTime(entry.importedAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;
