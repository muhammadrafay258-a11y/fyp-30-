function StudentProbation({
  probationResult,
  pastCgpaResult,
  semesterGpaResult,
  predictedSemesterGpaResult,
  enrolledCourses,
  policy,
}) {
  if (!probationResult) return null;

  const currentCredits = enrolledCourses.reduce((sum, c) => sum + c.creditHours, 0);
  const cutoff = Number(policy.probationCgpa ?? 2.0);
  const hasPredicted = (predictedSemesterGpaResult?.totalCredits || 0) > 0;
  const activeGpa = hasPredicted ? predictedSemesterGpaResult.gpa : semesterGpaResult.gpa;
  const activeCredits = hasPredicted
    ? predictedSemesterGpaResult.totalCredits
    : semesterGpaResult.totalCredits;

  const badgeClass =
    probationResult.status === "Safe"
      ? "safe"
      : probationResult.status === "Needs Improvement"
        ? "warning"
        : "short";

  const bannerType =
    probationResult.status === "Safe"
      ? "success"
      : probationResult.status === "Needs Improvement"
        ? "warning"
        : "error";

  const belowRequired =
    activeCredits > 0 &&
    probationResult.requiredGpa > 0 &&
    activeGpa < probationResult.requiredGpa;

  return (
    <div>
      <div className="dashboard-cards">
        <div className="dashboard-card">
          <h3>Current CGPA</h3>
          <h2>{probationResult.currentCgpa.toFixed(2)}</h2>
          <p>{pastCgpaResult.totalCredits} completed credit hours</p>
        </div>

        <div className="dashboard-card">
          <h3>Minimum Safe CGPA</h3>
          <h2>{cutoff.toFixed(2)}</h2>
          <p>University probation cutoff</p>
        </div>

        <div className="dashboard-card">
          <h3>Required GPA This Semester</h3>
          <h2>{probationResult.requiredGpa.toFixed(2)}</h2>
          <p>Across {currentCredits} current credit hours</p>
        </div>

        <div className="dashboard-card">
          <h3>Predicted Semester GPA</h3>
          <h2>{activeCredits > 0 ? activeGpa.toFixed(2) : "-"}</h2>
          <p>
            <span className={`badge ${badgeClass}`}>{probationResult.status}</span>
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Probation Risk &amp; Target Standing</h2>
            <p>
              Shows the minimum GPA you must score this semester to stay at or above{" "}
              <strong>{cutoff.toFixed(2)}</strong> CGPA.
            </p>
          </div>
        </div>

        <div className={`banner ${bannerType}`}>
          <span>{probationResult.message}</span>
        </div>

        {belowRequired && (
          <div className="banner error">
            <span>
              <strong>Probation Warning:</strong> Your predicted semester GPA (
              <strong>{activeGpa.toFixed(2)}</strong>) is currently below the required{" "}
              <strong>{probationResult.requiredGpa.toFixed(2)}</strong> GPA needed to avoid
              probation. Focus on upcoming exams and assignments to raise your score.
            </span>
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Detail</th>
                <th>Value</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Quality Points Earned So Far</td>
                <td>{pastCgpaResult.totalQualityPoints.toFixed(2)}</td>
              </tr>
              <tr>
                <td>Completed Credit Hours</td>
                <td>{pastCgpaResult.totalCredits}</td>
              </tr>
              <tr>
                <td>Current Semester Credit Hours</td>
                <td>{currentCredits}</td>
              </tr>
              <tr>
                <td>Minimum GPA Needed This Semester</td>
                <td>
                  <strong>{probationResult.requiredGpa.toFixed(2)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default StudentProbation;
