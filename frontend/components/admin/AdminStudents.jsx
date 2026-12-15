import { useEffect, useMemo, useState } from "react";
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
import { statusTone } from "../../utils/academics";

const PAGE_SIZE = 12;

function AdminStudents({ store }) {
  const departments = store.departments || [];
  const classes = store.classes || [];
  const students = store.students || [];

  const [selectedDept, setSelectedDept] = useState("ALL");
  const [selectedClass, setSelectedClass] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedStudentId, setSelectedStudentId] = useState(null);

  const classOptions = useMemo(
    () =>
      selectedDept === "ALL"
        ? classes
        : classes.filter((item) => item.department === selectedDept),
    [classes, selectedDept]
  );

  useEffect(() => {
    if (selectedClass === "ALL") return;
    if (!classOptions.some((item) => item.name === selectedClass)) {
      setSelectedClass("ALL");
    }
  }, [classOptions, selectedClass]);

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return students.filter((student) => {
      if (selectedDept !== "ALL" && student.department !== selectedDept) return false;
      if (selectedClass !== "ALL" && student.className !== selectedClass) return false;
      if (query) {
        const matches =
          student.name.toLowerCase().includes(query) ||
          student.regNo.toLowerCase().includes(query) ||
          String(student.email || "")
            .toLowerCase()
            .includes(query);
        if (!matches) return false;
      }
      return true;
    });
  }, [students, selectedDept, selectedClass, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleStudents = filteredStudents.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const inspectedStudent = useMemo(
    () => students.find((student) => student.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const atRiskCount = useMemo(
    () => students.filter((student) => student.hasShortOrRisk).length,
    [students]
  );

  const resetPage = () => setPage(1);

  const columns = [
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
      key: "academic",
      header: "Department & Class",
      render: (student) => (
        <div className="aims-cell-stack">
          <span>{student.department}</span>
          <span className="aims-cell-sub">
            {student.className} · Semester {student.semester}
          </span>
        </div>
      ),
    },
    {
      key: "attendance",
      header: "Attendance",
      align: "right",
      numeric: true,
      render: (student) => (
        <div className="aims-cell-stack is-end">
          <Badge tone={student.hasShortOrRisk ? "short" : "safe"} dot>
            {student.avgAttendancePct}%
          </Badge>
          <span className="aims-cell-sub">
            {student.hasShortOrRisk ? "Below threshold" : "Within policy"}
          </span>
        </div>
      ),
    },
    {
      key: "gpa",
      header: "Sem GPA / CGPA",
      align: "right",
      numeric: true,
      render: (student) => (
        <div className="aims-cell-stack is-end">
          <span className="aims-cell-strong tabular-nums">
            {Number(student.semesterGpa).toFixed(2)} / {Number(student.priorCgpa).toFixed(2)}
          </span>
          <span className="aims-cell-sub">
            {student.enrolledCount} enrolled course{student.enrolledCount === 1 ? "" : "s"}
          </span>
        </div>
      ),
    },
    {
      key: "probation",
      header: "Standing",
      render: (student) => (
        <Badge tone={statusTone(student.probationStatus)} dot>
          {student.probationStatus}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (student) => (
        <button
          type="button"
          className="aims-btn aims-btn--secondary aims-btn--sm"
          onClick={() => setSelectedStudentId(student.id)}
        >
          View Record
        </button>
      ),
    },
  ];

  const courseColumns = [
    {
      key: "course",
      header: "Current Course",
      render: (course) => (
        <div className="aims-cell-stack">
          <span className="aims-cell-strong">
            <span className="aims-code">{course.courseCode}</span> {course.courseTitle}
          </span>
          <span className="aims-cell-sub">
            Section {course.sectionName} · {course.creditHours} credit hours
          </span>
        </div>
      ),
    },
    {
      key: "attendance",
      header: "Attendance",
      align: "right",
      numeric: true,
      render: (course) => (
        <div className="aims-cell-stack is-end">
          <Badge tone={statusTone(course.attendanceStatus)}>{course.attendancePct}%</Badge>
          <span className="aims-cell-sub">{course.allowedAbsences} absences left</span>
        </div>
      ),
    },
    {
      key: "marks",
      header: "Marks",
      align: "right",
      numeric: true,
      render: (course) =>
        course.marksPct !== null ? (
          <span className="aims-cell-strong tabular-nums">{course.marksPct}%</span>
        ) : (
          <span className="aims-cell-sub">Pending</span>
        ),
    },
    {
      key: "grade",
      header: "Grade",
      align: "right",
      render: (course) => (
        <Badge
          tone={
            course.grade === "F"
              ? "short"
              : course.grade === "Pending"
                ? "neutral"
                : course.grade === "D" || course.grade === "D+"
                  ? "warning"
                  : "safe"
          }
        >
          {course.grade}
        </Badge>
      ),
    },
  ];

  return (
    <div className="aims-stack">
      <PageHeader
        title="Student Directory"
        description="Search, filter, and inspect every student record, enrollment, attendance status, and result."
      />

      <MetricStrip label="Student directory summary">
        <MetricCell label="Total Students" value={students.length} meta="Across all departments" />
        <MetricCell label="Departments" value={departments.length} meta="Academic units" />
        <MetricCell label="Classes" value={classes.length} meta="Active batches" />
        <MetricCell
          label="Attendance Alerts"
          value={atRiskCount}
          meta="Students below or near the threshold"
        />
      </MetricStrip>

      <section className="aims-surface" aria-labelledby="student-directory-title">
        <div className="aims-surface-header">
          <div>
            <h2 id="student-directory-title" className="aims-surface-title">
              Student Records ({filteredStudents.length})
            </h2>
            <p className="aims-surface-subtitle">
              Department and class filters apply to the full directory.
            </p>
          </div>
          {(selectedDept !== "ALL" || selectedClass !== "ALL" || searchQuery) && (
            <button
              type="button"
              className="aims-btn aims-btn--ghost aims-btn--sm"
              onClick={() => {
                setSelectedDept("ALL");
                setSelectedClass("ALL");
                setSearchQuery("");
                resetPage();
              }}
            >
              Clear Filters
            </button>
          )}
        </div>

        <div className="aims-toolbar">
          <FormField label="Search Students" htmlFor="student-search" className="aims-toolbar-field">
            <TextInput
              id="student-search"
              type="search"
              placeholder="Name, registration no., or email"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                resetPage();
              }}
            />
          </FormField>

          <FormField label="Department" htmlFor="student-department" className="aims-toolbar-field">
            <SelectInput
              id="student-department"
              value={selectedDept}
              onChange={(event) => {
                setSelectedDept(event.target.value);
                setSelectedClass("ALL");
                resetPage();
              }}
            >
              <option value="ALL">All Departments ({students.length})</option>
              {departments.map((dept) => (
                <option key={dept.name} value={dept.name}>
                  {dept.name} ({dept.studentCount})
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Class" htmlFor="student-class" className="aims-toolbar-field">
            <SelectInput
              id="student-class"
              value={selectedClass}
              onChange={(event) => {
                setSelectedClass(event.target.value);
                resetPage();
              }}
            >
              <option value="ALL">All Classes</option>
              {classOptions.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name} ({item.studentCount})
                </option>
              ))}
            </SelectInput>
          </FormField>
        </div>

        <DataTable
          columns={columns}
          rows={visibleStudents}
          rowKey="id"
          emptyState={
            <EmptyState
              title="No Students Match"
              description="Adjust the department, class, or search text to find a student record."
            />
          }
        />

        <Pagination
          page={safePage}
          pageCount={totalPages}
          onPageChange={setPage}
          totalItems={filteredStudents.length}
          pageSize={PAGE_SIZE}
          itemLabel="students"
        />
      </section>

      <Modal
        open={Boolean(inspectedStudent)}
        onClose={() => setSelectedStudentId(null)}
        title={inspectedStudent ? inspectedStudent.name : "Student Record"}
        subtitle={
          inspectedStudent
            ? `${inspectedStudent.regNo} · ${inspectedStudent.program} · ${inspectedStudent.department}`
            : undefined
        }
        size="xl"
      >
        {inspectedStudent && (
          <div className="aims-stack">
            <div className="aims-detail-strip">
              <div className="aims-detail-cell">
                <span className="aims-metric-label">Average Attendance</span>
                <span className="aims-detail-value tabular-nums">
                  {inspectedStudent.avgAttendancePct}%
                </span>
                <Badge tone={inspectedStudent.hasShortOrRisk ? "short" : "safe"} dot>
                  {inspectedStudent.hasShortOrRisk ? "Needs attention" : "Within policy"}
                </Badge>
              </div>
              <div className="aims-detail-cell">
                <span className="aims-metric-label">Semester GPA</span>
                <span className="aims-detail-value tabular-nums">
                  {Number(inspectedStudent.semesterGpa).toFixed(2)}
                </span>
                <span className="aims-metric-meta">
                  {inspectedStudent.enrolledCount} enrolled courses
                </span>
              </div>
              <div className="aims-detail-cell">
                <span className="aims-metric-label">Prior CGPA</span>
                <span className="aims-detail-value tabular-nums">
                  {Number(inspectedStudent.priorCgpa).toFixed(2)}
                </span>
                <span className="aims-metric-meta">
                  Required GPA {Number(inspectedStudent.requiredGpa).toFixed(2)}
                </span>
              </div>
              <div className="aims-detail-cell">
                <span className="aims-metric-label">Academic Standing</span>
                <Badge tone={statusTone(inspectedStudent.probationStatus)} dot>
                  {inspectedStudent.probationStatus}
                </Badge>
                <span className="aims-metric-meta">
                  {inspectedStudent.className} · Semester {inspectedStudent.semester}
                </span>
              </div>
            </div>

            {(inspectedStudent.courseDetails || []).length === 0 ? (
              <StatusBanner tone="info">
                This student has no active course enrollments for the current term.
              </StatusBanner>
            ) : (
              <div>
                <h3 className="aims-detail-heading">Current Enrollments</h3>
                <DataTable
                  columns={courseColumns}
                  rows={inspectedStudent.courseDetails}
                  rowKey="courseCode"
                />
              </div>
            )}

            <div>
              <h3 className="aims-detail-heading">
                Completed Past Courses ({(inspectedStudent.pastResults || []).length})
              </h3>
              {(inspectedStudent.pastResults || []).length === 0 ? (
                <p className="aims-cell-sub">No completed past results recorded for this student.</p>
              ) : (
                <div className="aims-chip-row">
                  {inspectedStudent.pastResults.map((result) => (
                    <Badge key={result.id} tone="neutral">
                      {result.term}: {result.courseCode} — {result.grade} ({result.creditHours} cr)
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default AdminStudents;
