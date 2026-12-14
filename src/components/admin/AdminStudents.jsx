import { useMemo, useState } from "react";
import { getAdminStudentDirectory } from "../../services/adminService";

function AdminStudents({ store }) {
  const directory = useMemo(() => getAdminStudentDirectory(store), [store]);

  const [selectedDept, setSelectedDept] = useState("ALL");
  const [selectedClass, setSelectedClass] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState(
    directory.students[0]?.id || ""
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directory.students.filter((stu) => {
      if (selectedDept !== "ALL" && stu.department !== selectedDept) return false;
      if (selectedClass !== "ALL" && stu.className !== selectedClass) return false;
      if (q) {
        const match =
          stu.name.toLowerCase().includes(q) ||
          stu.regNo.toLowerCase().includes(q) ||
          stu.email.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [directory.students, selectedDept, selectedClass, searchQuery]);

  const inspectedStudent = useMemo(
    () =>
      directory.students.find((s) => s.id === selectedStudentId) ||
      filteredStudents[0] ||
      null,
    [directory.students, filteredStudents, selectedStudentId]
  );

  const handleDeptClick = (deptName) => {
    setSelectedDept((prev) => (prev === deptName ? "ALL" : deptName));
    setSelectedClass("ALL");
  };

  const handleClassClick = (className) => {
    setSelectedClass((prev) => (prev === className ? "ALL" : className));
  };

  return (
    <div>
      {/* Department Summary */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Students by Department</h2>
            <p>Click any department card to filter the student directory below.</p>
          </div>
          {selectedDept !== "ALL" && (
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => setSelectedDept("ALL")}
            >
              Show All Departments
            </button>
          )}
        </div>

        <div className="mini-grid">
          {directory.departments.map((dept) => (
            <div
              key={dept.name}
              className={`mini-card clickable ${selectedDept === dept.name ? "active" : ""}`}
              onClick={() => handleDeptClick(dept.name)}
            >
              <div style={{ fontSize: "13px", fontWeight: 600, color: "#475569" }}>
                {dept.name}
              </div>
              <div
                style={{
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#2f4dd0",
                  margin: "6px 0 4px",
                }}
              >
                {dept.studentCount} Student{dept.studentCount === 1 ? "" : "s"}
              </div>
              <div className="summary-text">
                {dept.classCount} Class{dept.classCount === 1 ? "" : "es"}:{" "}
                {dept.classes.join(", ")}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Class Summary */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Students by Class</h2>
            <p>Total student count in each active class/batch. Click a class to filter.</p>
          </div>
          {selectedClass !== "ALL" && (
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => setSelectedClass("ALL")}
            >
              Show All Classes
            </button>
          )}
        </div>

        <div className="mini-grid">
          {directory.classes.map((cls) => (
            <div
              key={cls.name}
              className={`mini-card clickable ${selectedClass === cls.name ? "active" : ""}`}
              onClick={() => handleClassClick(cls.name)}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <strong>{cls.name}</strong>
                <span className="badge info">{cls.studentCount} students</span>
              </div>
              <div className="summary-text" style={{ marginTop: "6px" }}>
                {cls.department} · Semester {cls.semester}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Full Student Directory */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>All Student Data ({filteredStudents.length})</h2>
            <p>Search or filter students and inspect their attendance, GPA, and courses.</p>
          </div>
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label>Search Student</label>
            <input
              type="text"
              placeholder="Name, Reg No, or Email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label>Department</label>
            <select
              value={selectedDept}
              onChange={(e) => {
                setSelectedDept(e.target.value);
                setSelectedClass("ALL");
              }}
            >
              <option value="ALL">All Departments ({directory.students.length})</option>
              {directory.departments.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name} ({d.studentCount})
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label>Class</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
            >
              <option value="ALL">All Classes</option>
              {directory.classes.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.studentCount})
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <p className="summary-text">No students match the selected filters.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reg. Number</th>
                  <th>Name</th>
                  <th>Department &amp; Class</th>
                  <th>Attendance</th>
                  <th>Sem GPA / CGPA</th>
                  <th>Probation</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((stu) => (
                  <tr
                    key={stu.id}
                    style={{
                      background: inspectedStudent?.id === stu.id ? "#f5f7ff" : undefined,
                    }}
                  >
                    <td>
                      <strong>{stu.regNo}</strong>
                    </td>
                    <td>
                      {stu.name}
                      <div className="summary-text">{stu.email}</div>
                    </td>
                    <td>
                      {stu.department}
                      <div className="summary-text">
                        {stu.className} · Sem {stu.semester}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${stu.hasShortOrRisk ? "short" : "safe"}`}>
                        {stu.avgAttendancePct}%
                      </span>
                    </td>
                    <td>
                      {stu.semesterGpa.toFixed(2)} / {stu.priorCgpa.toFixed(2)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          stu.probationStatus === "Safe"
                            ? "safe"
                            : stu.probationStatus === "Needs Improvement"
                              ? "warning"
                              : "short"
                        }`}
                      >
                        {stu.probationStatus}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-outline btn-sm"
                        onClick={() => setSelectedStudentId(stu.id)}
                      >
                        {inspectedStudent?.id === stu.id ? "Viewing" : "View Data"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Selected Student Detailed Academic Record */}
      {inspectedStudent && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>
                Student Record — {inspectedStudent.name} ({inspectedStudent.regNo})
              </h2>
              <p>
                {inspectedStudent.program} · {inspectedStudent.department} · Class{" "}
                {inspectedStudent.className} · Semester {inspectedStudent.semester}
              </p>
            </div>
            <span className="badge info">
              Prior CGPA: {inspectedStudent.priorCgpa.toFixed(2)} · Required GPA:{" "}
              {inspectedStudent.requiredGpa.toFixed(2)}
            </span>
          </div>

          <div className="table-wrap" style={{ marginBottom: "16px" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Current Course</th>
                  <th>Section</th>
                  <th>Attendance %</th>
                  <th>Absences Left</th>
                  <th>Current Marks %</th>
                  <th>Current Grade</th>
                </tr>
              </thead>
              <tbody>
                {inspectedStudent.courseDetails.map((cd) => (
                  <tr key={`${inspectedStudent.id}-${cd.courseCode}`}>
                    <td>
                      <strong>{cd.courseCode}</strong> — {cd.courseTitle}
                    </td>
                    <td>{cd.sectionName}</td>
                    <td>{cd.attendancePct}%</td>
                    <td>{cd.allowedAbsences}</td>
                    <td>{cd.marksPct !== null ? `${cd.marksPct}%` : "Pending"}</td>
                    <td>
                      <span
                        className={`badge ${
                          cd.grade === "F"
                            ? "short"
                            : cd.grade === "Pending"
                              ? "neutral"
                              : "safe"
                        }`}
                      >
                        {cd.grade}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {inspectedStudent.pastResults.length > 0 && (
            <div>
              <h3 style={{ fontSize: "14px", marginBottom: "8px", color: "#334155" }}>
                Completed Past Courses
              </h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {inspectedStudent.pastResults.map((pr) => (
                  <span key={pr.id} className="badge neutral" style={{ padding: "6px 10px" }}>
                    {pr.term}: {pr.courseCode} — <strong>{pr.grade}</strong> ({pr.creditHours} cr)
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AdminStudents;
