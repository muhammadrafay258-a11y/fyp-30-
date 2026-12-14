import { useEffect, useMemo, useState } from "react";
import {
  checkPlannedCourseEligibility,
  simulateDropCourse,
} from "../../services/studentService";

function StudentPrerequisites({
  courses,
  enrolledCourses,
  pastResults,
}) {
  const defaultDrop =
    courses.find((c) => c.code === "CSC103")?.code ||
    enrolledCourses[0]?.courseCode ||
    courses[0]?.code ||
    "";
  const [dropCourseCode, setDropCourseCode] = useState(defaultDrop);
  const [planCourseCode, setPlanCourseCode] = useState(
    courses.find((c) => c.code === "CSC312")?.code || courses[0]?.code || ""
  );

  const [dropImpact, setDropImpact] = useState({ directDependents: [], allAffected: [], chains: [] });
  const [planCheck, setPlanCheck] = useState({ eligible: true, requiredPrereqs: [], missingPrereqs: [] });

  const passedCourseCodes = useMemo(() => {
    const passedPast = (pastResults || [])
      .filter((r) => r.status === "completed" && r.grade !== "F")
      .map((r) => r.courseCode);
    const current = (enrolledCourses || []).map((c) => c.courseCode);
    return Array.from(new Set([...passedPast, ...current]));
  }, [pastResults, enrolledCourses]);

  useEffect(() => {
    if (!dropCourseCode) return;
    let active = true;
    simulateDropCourse(dropCourseCode)
      .then((res) => {
        if (active && res) setDropImpact(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dropCourseCode]);

  useEffect(() => {
    if (!planCourseCode) return;
    let active = true;
    checkPlannedCourseEligibility(planCourseCode, passedCourseCodes)
      .then((res) => {
        if (active && res) setPlanCheck(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [planCourseCode, passedCourseCodes]);

  const selectedCourseObj = courses.find((c) => c.code === dropCourseCode);

  return (
    <div>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Before You Drop a Course</h2>
            <p>
              Check which future courses depend on a course before dropping it (including
              multi-semester chains).
            </p>
          </div>
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label>Select Course You Plan to Drop</label>
            <select
              value={dropCourseCode}
              onChange={(e) => setDropCourseCode(e.target.value)}
            >
              {courses.map((c) => {
                const isEnrolled = enrolledCourses.some((ec) => ec.courseCode === c.code);
                return (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.title} {isEnrolled ? "(Currently Enrolled)" : ""}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {dropImpact.allAffected.length === 0 ? (
          <div className="banner success">
            <span>
              Dropping <strong>{dropCourseCode}</strong>{" "}
              {selectedCourseObj ? `(${selectedCourseObj.title})` : ""} does not block any later
              courses.
            </span>
          </div>
        ) : (
          <>
            <div className="banner warning">
              <span>
                <strong>Do Not Drop Without Planning:</strong> Dropping{" "}
                <strong>{dropCourseCode}</strong> ({selectedCourseObj?.title}) blocks{" "}
                <strong>{dropImpact.allAffected.length}</strong> downstream course(s), starting
                with{" "}
                <strong>
                  {dropImpact.directDependents.map((d) => `${d.code} (${d.title})`).join(", ")}
                </strong>
                .
              </span>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Blocked Course</th>
                    <th>Credit Hours</th>
                    <th>Impact Level</th>
                    <th>Prerequisite Chain</th>
                  </tr>
                </thead>
                <tbody>
                  {dropImpact.allAffected.map((dep, idx) => (
                    <tr key={dep.code}>
                      <td>
                        <strong>{dep.code}</strong> — {dep.title}
                      </td>
                      <td>{dep.creditHours}</td>
                      <td>
                        <span className={`badge ${dep.depth === 1 ? "short" : "warning"}`}>
                          {dep.depth === 1 ? "Direct Dependent" : `Chained (Step ${dep.depth})`}
                        </span>
                      </td>
                      <td>{(dropImpact.chains[idx] || []).join(" → ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Check Eligibility for Next Semester</h2>
            <p>Verify if you have cleared the prerequisites for an upcoming course.</p>
          </div>
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label>Select Upcoming Course</label>
            <select
              value={planCourseCode}
              onChange={(e) => setPlanCourseCode(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {planCheck.requiredPrereqs.length === 0 ? (
          <div className="banner info">
            <span>
              <strong>{planCourseCode}</strong> has no prerequisites.
            </span>
          </div>
        ) : planCheck.eligible ? (
          <div className="banner success">
            <span>
              Eligible! You satisfy the prerequisites for <strong>{planCourseCode}</strong> (
              {planCheck.requiredPrereqs.join(", ")}).
            </span>
          </div>
        ) : (
          <div className="banner error">
            <span>
              <strong>Not Eligible Yet:</strong> {planCourseCode} requires{" "}
              <strong>{planCheck.missingPrereqs.join(", ")}</strong> first.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export default StudentPrerequisites;
