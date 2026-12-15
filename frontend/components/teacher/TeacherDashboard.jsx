import { useMemo } from "react";
import { Badge, DataTable, MetricCell, MetricStrip, PageHeader, StatusBanner } from "../ui";
import {
  computeSectionWeight,
  roundPct,
} from "../../utils/academics";

function SectionMeter({ value, tone = "info" }) {
  const ratio = Math.min(1, Math.max(0, Number(value || 0) / 100));
  return (
    <div className="aims-meter" aria-hidden="true">
      <div className={`aims-meter-fill is-${tone}`} style={{ transform: `scaleX(${ratio})` }} />
    </div>
  );
}

function TeacherDashboard({
  sections,
  attendanceSessions,
  assessments,
  policy,
  teacherName,
  onRecordAttendance,
  onEnterMarks,
  onViewRoster,
}) {
  const summary = useMemo(() => {
    const sectionIds = new Set(sections.map((section) => section.id));
    const studentIds = new Set();
    sections.forEach((section) => {
      (section.students || []).forEach((student) => studentIds.add(student.id));
    });

    const sessionsForTeacher = attendanceSessions.filter((session) =>
      sectionIds.has(session.sectionId)
    );
    const assessmentsForTeacher = assessments.filter((assessment) =>
      sectionIds.has(assessment.sectionId)
    );
    const plannedSessions = sections.reduce(
      (sum, section) => sum + Number(section.plannedSessions || 0),
      0
    );
    const creditHours = sections.reduce(
      (sum, section) => sum + Number(section.creditHours || 0),
      0
    );

    return {
      studentCount: studentIds.size,
      sessionCount: sessionsForTeacher.length,
      assessmentCount: assessmentsForTeacher.length,
      plannedSessions,
      creditHours,
    };
  }, [sections, attendanceSessions, assessments]);

  const attentionItems = useMemo(() => {
    const items = [];
    sections.forEach((section) => {
      const sessions = attendanceSessions.filter((session) => session.sectionId === section.id);
      const sectionAssessments = assessments.filter(
        (assessment) => assessment.sectionId === section.id
      );
      const weightUsed = computeSectionWeight(sectionAssessments);

      if (sessions.length === 0) {
        items.push({
          id: `${section.id}-attendance`,
          title: `${section.courseCode} (${section.sectionName}) — attendance not started`,
          description: "No class or lab session has been recorded for this section yet.",
          actionLabel: "Record Attendance",
          onAction: () => onRecordAttendance(section.id),
        });
      }

      if (weightUsed < 100) {
        items.push({
          id: `${section.id}-weight`,
          title: `${section.courseCode} (${section.sectionName}) — ${roundPct(100 - weightUsed)}% weight open`,
          description: `Only ${roundPct(weightUsed)}% of the 100% assessment weight is assigned.`,
          actionLabel: "Enter Marks",
          onAction: () => onEnterMarks(section.id),
        });
      }
    });
    return items;
  }, [sections, attendanceSessions, assessments, onRecordAttendance, onEnterMarks]);

  const rows = sections.map((section) => {
    const sectionAssessments = assessments.filter(
      (assessment) => assessment.sectionId === section.id
    );
    const sessions = attendanceSessions.filter((session) => session.sectionId === section.id);
    return { ...section, sectionAssessments, sessions };
  });

  const columns = [
    {
      key: "course",
      header: "Course & Section",
      render: (section) => (
        <div className="aims-cell-stack">
          <div className="aims-cell-title">
            <span className="aims-code">{section.courseCode}</span>
            <span>{section.courseTitle}</span>
          </div>
          <span className="aims-cell-sub">
            Section {section.sectionName} · {section.creditHours} credit hours · {section.term}
          </span>
        </div>
      ),
    },
    {
      key: "students",
      header: "Students",
      align: "right",
      numeric: true,
      width: "96px",
      render: (section) => (
        <div className="aims-cell-stack is-end">
          <span className="aims-cell-strong">{section.students.length}</span>
          <span className="aims-cell-sub">enrolled</span>
        </div>
      ),
    },
    {
      key: "attendance",
      header: "Sessions Logged",
      width: "190px",
      render: (section) => {
        const planned = Number(section.plannedSessions || 0);
        const logged = section.sessions.length;
        const pct = planned > 0 ? Math.min(100, Math.round((logged / planned) * 100)) : 0;
        return (
          <div className="aims-cell-stack">
            <div className="aims-cell-inline">
              <span className="tabular-nums aims-cell-strong">
                {logged} / {planned}
              </span>
              <Badge tone={logged === 0 ? "neutral" : logged >= planned ? "safe" : "info"}>
                {logged === 0 ? "Not started" : logged >= planned ? "Complete" : `${pct}%`}
              </Badge>
            </div>
            <SectionMeter value={pct} tone={logged === 0 ? "neutral" : "info"} />
          </div>
        );
      },
    },
    {
      key: "weight",
      header: "Assessment Weight",
      width: "190px",
      render: (section) => {
        const used = roundPct(computeSectionWeight(section.sectionAssessments)) || 0;
        return (
          <div className="aims-cell-stack">
            <div className="aims-cell-inline">
              <span className="tabular-nums aims-cell-strong">{used}% / 100%</span>
              <Badge tone={used >= 100 ? "safe" : used > 0 ? "info" : "neutral"}>
                {used >= 100 ? "Complete" : used > 0 ? "In progress" : "Not started"}
              </Badge>
            </div>
            <SectionMeter value={used} tone={used >= 100 ? "safe" : "info"} />
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (section) => (
        <div className="aims-row-actions">
          <button
            type="button"
            className="aims-btn aims-btn--secondary aims-btn--sm"
            onClick={() => onRecordAttendance(section.id)}
          >
            Attendance
          </button>
          <button
            type="button"
            className="aims-btn aims-btn--secondary aims-btn--sm"
            onClick={() => onEnterMarks(section.id)}
          >
            Marks
          </button>
          <button
            type="button"
            className="aims-btn aims-btn--ghost aims-btn--sm"
            onClick={() => onViewRoster(section.id)}
          >
            Roster
          </button>
        </div>
      ),
    },
  ];

  const firstSection = sections[0];

  return (
    <div className="aims-stack">
      <PageHeader
        title="Teaching Workspace"
        description={
          <>
            Welcome, <strong>{teacherName}</strong> — {sections.length} assigned section
            {sections.length === 1 ? "" : "s"} for {firstSection?.term || "this term"}.
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="aims-btn aims-btn--secondary aims-btn--sm"
              onClick={() => onViewRoster(firstSection?.id)}
            >
              Student Roster
            </button>
            <button
              type="button"
              className="aims-btn aims-btn--primary aims-btn--sm"
              onClick={() => onRecordAttendance(firstSection?.id)}
            >
              Record Attendance
            </button>
          </>
        }
      />

      <MetricStrip label="Teaching summary">
        <MetricCell
          label="Assigned Sections"
          value={sections.length}
          meta={`${summary.creditHours} total credit hours`}
        />
        <MetricCell
          label="Enrolled Students"
          value={summary.studentCount}
          meta="Unique students across sections"
        />
        <MetricCell
          label="Sessions Logged"
          value={summary.sessionCount}
          meta={`of ${summary.plannedSessions} planned sessions`}
        />
        <MetricCell
          label="Assessments Recorded"
          value={summary.assessmentCount}
          meta="Quizzes, assignments, labs, and exams"
        />
      </MetricStrip>

      <div className="aims-workspace-grid">
        <section className="aims-surface" aria-labelledby="assigned-sections-title">
          <div className="aims-surface-header">
            <div>
              <h2 id="assigned-sections-title" className="aims-surface-title">
                Assigned Courses &amp; Sections
              </h2>
              <p className="aims-surface-subtitle">
                Attendance and grading progress for every section you teach.
              </p>
            </div>
          </div>

          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            emptyState={
              <div className="aims-empty-inline">
                No sections are assigned to your faculty account yet.
              </div>
            }
          />
        </section>

        <div className="aims-stack">
          <section className="aims-surface" aria-labelledby="teaching-attention-title">
            <div className="aims-surface-header">
              <div>
                <h2 id="teaching-attention-title" className="aims-surface-title">
                  Needs Your Attention
                </h2>
                <p className="aims-surface-subtitle">
                  Sections with attendance or assessment weight still to record.
                </p>
              </div>
            </div>

            {attentionItems.length === 0 ? (
              <StatusBanner tone="safe" title="All sections up to date.">
                Attendance has started and full assessment weight is assigned for every section.
              </StatusBanner>
            ) : (
              <ul className="aims-data-list">
                {attentionItems.slice(0, 6).map((item) => (
                  <li key={item.id} className="aims-data-list-item">
                    <div className="aims-cell-stack">
                      <span className="aims-cell-strong">{item.title}</span>
                      <span className="aims-cell-sub">{item.description}</span>
                    </div>
                    <button
                      type="button"
                      className="aims-btn aims-btn--secondary aims-btn--sm"
                      onClick={item.onAction}
                    >
                      {item.actionLabel}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="aims-surface" aria-labelledby="teaching-policy-title">
            <div className="aims-surface-header">
              <div>
                <h2 id="teaching-policy-title" className="aims-surface-title">
                  Active University Policy
                </h2>
                <p className="aims-surface-subtitle">
                  Rules applied to your attendance and grade calculations.
                </p>
              </div>
            </div>

            <dl className="aims-kv-list">
              <div className="aims-kv-row">
                <dt>Class attendance required</dt>
                <dd className="tabular-nums">{Number(policy?.classAttendanceThreshold ?? 80)}%</dd>
              </div>
              <div className="aims-kv-row">
                <dt>Lab attendance required</dt>
                <dd className="tabular-nums">{Number(policy?.labAttendanceThreshold ?? 80)}%</dd>
              </div>
              <div className="aims-kv-row">
                <dt>Attendance edit window</dt>
                <dd className="tabular-nums">
                  {Number(policy?.attendanceEditWindowDays ?? 7)} days
                </dd>
              </div>
              <div className="aims-kv-row">
                <dt>Probation CGPA cutoff</dt>
                <dd className="tabular-nums">{Number(policy?.probationCgpa ?? 2).toFixed(2)}</dd>
              </div>
              <div className="aims-kv-row">
                <dt>Grade scale tiers</dt>
                <dd className="tabular-nums">{(policy?.gradeScale || []).length}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

export default TeacherDashboard;
