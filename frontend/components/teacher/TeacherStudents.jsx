import { useMemo, useState } from "react";
import {
  Badge,
  DataTable,
  EmptyState,
  FormField,
  MetricCell,
  MetricStrip,
  Modal,
  PageHeader,
  Pagination,
  SelectInput,
  StatusBanner,
  TextInput,
} from "../ui";
import { computeStudentAttendanceSummary, getGradeFromPercentage } from "../../services/teacherService";
import {
  computeWeightedStanding,
  formatDateLabel,
  gradeTone,
  statusTone,
} from "../../utils/academics";

const PAGE_SIZE = 10;

function TeacherStudents({
  sections,
  selectedSectionId,
  onSelectSection,
  attendanceSessions,
  assessments,
  policy,
}) {
  const section = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) || sections[0],
    [sections, selectedSectionId]
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [standingFilter, setStandingFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [inspectStudentId, setInspectStudentId] = useState(null);

  const sectionSessions = useMemo(
    () =>
      attendanceSessions
        .filter((session) => session.sectionId === section?.id)
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)),
    [attendanceSessions, section]
  );

  const sectionAssessments = useMemo(
    () =>
      assessments
        .filter((assessment) => assessment.sectionId === section?.id)
        .sort((a, b) => String(b.assessmentDate).localeCompare(String(a.assessmentDate))),
    [assessments, section]
  );

  const roster = useMemo(() => {
    if (!section) return [];
    return section.students.map((student) => {
      const attendance = computeStudentAttendanceSummary(
        student.id,
        sectionSessions,
        section.plannedSessions,
        policy
      );
      const standing = computeWeightedStanding(student.id, sectionAssessments, policy);
      const gradedCount = sectionAssessments.filter(
        (assessment) =>
          assessment.marks?.[student.id] !== undefined && assessment.marks?.[student.id] !== null
      ).length;
      return { ...student, attendance, standing, gradedCount };
    });
  }, [section, sectionSessions, sectionAssessments, policy]);

  const filteredRoster = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return roster.filter((student) => {
      if (query) {
        const matches =
          student.name.toLowerCase().includes(query) ||
          student.regNo.toLowerCase().includes(query) ||
          String(student.email || "")
            .toLowerCase()
            .includes(query);
        if (!matches) return false;
      }
      if (standingFilter === "attention") {
        return student.attendance.statusLabel !== "Safe" && student.attendance.held > 0;
      }
      if (standingFilter === "ungraded") {
        return student.gradedCount < sectionAssessments.length;
      }
      return true;
    });
  }, [roster, searchQuery, standingFilter, sectionAssessments.length]);

  const totalPages = Math.max(1, Math.ceil(filteredRoster.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRoster = filteredRoster.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const inspected = useMemo(
    () => roster.find((student) => student.id === inspectStudentId) || null,
    [roster, inspectStudentId]
  );

  const summary = useMemo(() => {
    const withSessions = roster.filter((student) => student.attendance.held > 0);
    const averageAttendance =
      withSessions.length > 0
        ? Math.round(
            withSessions.reduce((sum, student) => sum + student.attendance.pct, 0) /
              withSessions.length
          )
        : null;
    const attentionCount = withSessions.filter(
      (student) => student.attendance.statusLabel !== "Safe"
    ).length;
    const gradedStanding = roster
      .map((student) => student.standing.pct)
      .filter((value) => value !== null);
    const averageStanding =
      gradedStanding.length > 0
        ? Number(
            (
              gradedStanding.reduce((sum, value) => sum + value, 0) / gradedStanding.length
            ).toFixed(1)
          )
        : null;
    return { averageAttendance, attentionCount, averageStanding };
  }, [roster]);

  if (!section) return null;

  const rosterColumns = [
    {
      key: "student",
      header: "Student",
      render: (student) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">{student.name}</span>
          <span className="aims-cell-sub mono">{student.regNo}</span>
        </div>
      ),
    },
    {
      key: "attendance",
      header: "Attendance",
      width: "210px",
      render: (student) => {
        const { attendance } = student;
        const tone = statusTone(attendance.statusLabel);
        const ratio = attendance.held > 0 ? Math.min(1, attendance.pct / 100) : 0;
        return (
          <div className="aims-cell-stack">
            <div className="aims-cell-inline">
              <span className="aims-cell-strong tabular-nums">
                {attendance.held > 0 ? `${attendance.pct}%` : "No sessions"}
              </span>
              <Badge tone={tone} dot>
                {attendance.statusLabel}
              </Badge>
            </div>
            <div className="aims-meter" aria-hidden="true">
              <div
                className={`aims-meter-fill is-${tone}`}
                style={{ transform: `scaleX(${ratio})` }}
              />
            </div>
            <span className="aims-cell-sub tabular-nums">
              {attendance.held > 0 ? `${attendance.attended} of ${attendance.held} sessions` : "—"}
            </span>
          </div>
        );
      },
    },
    {
      key: "graded",
      header: "Assessments Graded",
      align: "right",
      numeric: true,
      render: (student) => (
        <div className="aims-cell-stack is-end">
          <span className="aims-cell-strong tabular-nums">
            {student.gradedCount} / {sectionAssessments.length}
          </span>
          <span className="aims-cell-sub">with marks</span>
        </div>
      ),
    },
    {
      key: "standing",
      header: "Weighted Standing",
      align: "right",
      numeric: true,
      render: (student) => {
        const { standing } = student;
        return (
          <div className="aims-cell-inline is-end">
            <span className="aims-cell-strong tabular-nums">
              {standing.pct !== null ? `${standing.pct}%` : "—"}
            </span>
            <Badge tone={gradeTone(standing.grade)}>{standing.grade}</Badge>
          </div>
        );
      },
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (student) => (
        <button
          type="button"
          className="aims-btn aims-btn--secondary aims-btn--sm"
          onClick={() => setInspectStudentId(student.id)}
        >
          View Record
        </button>
      ),
    },
  ];

  const detailAssessmentColumns = [
    {
      key: "assessment",
      header: "Assessment",
      render: (assessment) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">{assessment.title}</span>
          <span className="aims-cell-sub">
            {assessment.type} · {formatDateLabel(assessment.assessmentDate)} ·{" "}
            {assessment.weight}% weight
          </span>
        </div>
      ),
    },
    {
      key: "mark",
      header: "Marks",
      align: "right",
      numeric: true,
      render: (assessment) => {
        const mark = assessment.marks?.[inspected?.id];
        return mark !== undefined && mark !== null ? (
          <span className="tabular-nums">
            {mark} / {assessment.totalMarks}
          </span>
        ) : (
          <span className="aims-cell-sub">Pending</span>
        );
      },
    },
    {
      key: "pct",
      header: "Percent",
      align: "right",
      numeric: true,
      render: (assessment) => {
        const mark = assessment.marks?.[inspected?.id];
        if (mark === undefined || mark === null || Number(assessment.totalMarks) <= 0) {
          return <span className="aims-cell-sub">—</span>;
        }
        return (
          <span className="tabular-nums">
            {((Number(mark) / Number(assessment.totalMarks)) * 100).toFixed(1)}%
          </span>
        );
      },
    },
    {
      key: "grade",
      header: "Grade",
      align: "right",
      render: (assessment) => {
        const mark = assessment.marks?.[inspected?.id];
        if (mark === undefined || mark === null || Number(assessment.totalMarks) <= 0) {
          return <Badge tone="neutral">—</Badge>;
        }
        const pct = (Number(mark) / Number(assessment.totalMarks)) * 100;
        const grade = getGradeFromPercentage(pct, policy).grade;
        return <Badge tone={gradeTone(grade)}>{grade}</Badge>;
      },
    },
  ];

  return (
    <div className="aims-stack">
      <PageHeader
        title="Students &amp; Performance"
        description={
          <>
            Enrollment roster and academic performance for {section.courseCode} — Section{" "}
            {section.sectionName}, {section.term}.
          </>
        }
      />

      <MetricStrip label="Section roster summary">
        <MetricCell
          label="Enrolled Students"
          value={section.students.length}
          meta={`${section.creditHours} credit hour course`}
        />
        <MetricCell
          label="Average Attendance"
          value={summary.averageAttendance !== null ? `${summary.averageAttendance}%` : "—"}
          meta={`${sectionSessions.length} sessions recorded`}
        />
        <MetricCell
          label="Needs Attention"
          value={summary.attentionCount}
          meta={`Below ${Number(policy?.classAttendanceThreshold ?? 80)}% or close to it`}
        />
        <MetricCell
          label="Average Weighted Standing"
          value={summary.averageStanding !== null ? `${summary.averageStanding}%` : "—"}
          meta={`${sectionAssessments.length} assessments recorded`}
        />
      </MetricStrip>

      <section className="aims-surface" aria-labelledby="roster-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="roster-title" className="aims-surface-title">
              Section Roster
            </h2>
            <p className="aims-surface-subtitle">
              Attendance standing uses saved sessions; weighted standing uses graded assessments
              only.
            </p>
          </div>
        </div>

        <div className="aims-toolbar">
          <FormField label="Assigned Section" htmlFor="roster-section" className="aims-toolbar-field">
            <SelectInput
              id="roster-section"
              value={section.id}
              onChange={(e) => {
                onSelectSection(e.target.value);
                setPage(1);
                setInspectStudentId(null);
              }}
            >
              {sections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.courseCode} — {item.courseTitle} ({item.sectionName})
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Search Roster" htmlFor="roster-search" className="aims-toolbar-field">
            <TextInput
              id="roster-search"
              type="search"
              placeholder="Name, registration no, or email"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </FormField>

          <div className="aims-toolbar-field">
            <span className="aims-field-label">Standing Filter</span>
            <div className="aims-pill-group" role="group" aria-label="Filter roster by standing">
              {[
                { id: "all", label: "All Students" },
                { id: "attention", label: "Needs Attention" },
                { id: "ungraded", label: "Missing Marks" },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  className={`aims-filter-pill ${standingFilter === pill.id ? "is-active" : ""}`}
                  aria-pressed={standingFilter === pill.id}
                  onClick={() => {
                    setStandingFilter(pill.id);
                    setPage(1);
                  }}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <DataTable
          columns={rosterColumns}
          rows={visibleRoster}
          rowKey="id"
          emptyState={
            <EmptyState
              title="No Students Match This View"
              description="Adjust the search text or standing filter to see enrolled students."
            />
          }
        />

        <Pagination
          page={safePage}
          pageCount={totalPages}
          onPageChange={setPage}
          totalItems={filteredRoster.length}
          pageSize={PAGE_SIZE}
          itemLabel="students"
        />
      </section>

      <Modal
        open={Boolean(inspected)}
        onClose={() => setInspectStudentId(null)}
        title={inspected ? inspected.name : "Student Record"}
        subtitle={
          inspected
            ? `${inspected.regNo} · ${section.courseCode} (${section.sectionName})`
            : undefined
        }
        size="lg"
      >
        {inspected && (
          <div className="aims-stack">
            <div className="aims-detail-strip">
              <div className="aims-detail-cell">
                <span className="aims-metric-label">Attendance</span>
                <span className="aims-detail-value tabular-nums">
                  {inspected.attendance.held > 0 ? `${inspected.attendance.pct}%` : "—"}
                </span>
                <Badge tone={statusTone(inspected.attendance.statusLabel)} dot>
                  {inspected.attendance.statusLabel}
                </Badge>
              </div>
              <div className="aims-detail-cell">
                <span className="aims-metric-label">Weighted Standing</span>
                <span className="aims-detail-value tabular-nums">
                  {inspected.standing.pct !== null ? `${inspected.standing.pct}%` : "—"}
                </span>
                <Badge tone={gradeTone(inspected.standing.grade)}>
                  Grade {inspected.standing.grade}
                </Badge>
              </div>
              <div className="aims-detail-cell">
                <span className="aims-metric-label">Assessments Graded</span>
                <span className="aims-detail-value tabular-nums">
                  {inspected.gradedCount} / {sectionAssessments.length}
                </span>
                <span className="aims-metric-meta">{inspected.standing.assessedWeight}% weight assessed</span>
              </div>
            </div>

            {sectionAssessments.length === 0 ? (
              <StatusBanner tone="info">
                No assessments have been recorded for this section yet.
              </StatusBanner>
            ) : (
              <div>
                <h3 className="aims-detail-heading">Assessment Breakdown</h3>
                <DataTable columns={detailAssessmentColumns} rows={sectionAssessments} rowKey="id" />
              </div>
            )}

            <div>
              <h3 className="aims-detail-heading">Attendance Sessions</h3>
              {sectionSessions.length === 0 ? (
                <StatusBanner tone="info">
                  No attendance sessions have been recorded for this section yet.
                </StatusBanner>
              ) : (
                <ul className="aims-data-list">
                  {sectionSessions.slice(0, 8).map((session) => {
                    const status = session.records?.[inspected.id] || "Not marked";
                    return (
                      <li key={session.id} className="aims-data-list-item">
                        <div className="aims-cell-stack">
                          <span className="aims-cell-strong">
                            {formatDateLabel(session.sessionDate)}
                          </span>
                          <span className="aims-cell-sub">
                            {session.sessionType} session · entered by {session.enteredBy}
                          </span>
                        </div>
                        <Badge
                          tone={
                            status === "Present" ? "safe" : status === "Absent" ? "short" : "neutral"
                          }
                        >
                          {status}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default TeacherStudents;
