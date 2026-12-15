function getBadgeClass(status) {
  if (status === "Short" || status === "At Risk") return "short";
  if (status === "Warning") return "warning";
  return "safe";
}

function StudentAttendance({ attendanceSummaries, policy }) {
  return (
    <div>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Attendance Alerts &amp; Remaining Absences</h2>
            <p>
              Minimum required: <strong>{policy.classAttendanceThreshold}%</strong> (Class) ·{" "}
              <strong>{policy.labAttendanceThreshold}%</strong> (Lab) · Warning at{" "}
              <strong>{policy.warningAbsencesMargin}</strong> or fewer absences left
            </p>
          </div>
        </div>

        {attendanceSummaries.length === 0 ? (
          <p className="summary-text">You are not enrolled in any active courses yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Attended / Held</th>
                  <th>Attendance %</th>
                  <th>Absences Left</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {attendanceSummaries.map((item) => {
                  const statusClass = getBadgeClass(item.status);
                  const barWidth = Math.min(100, Math.max(0, item.pct));
                  return (
                    <tr key={item.sectionId}>
                      <td>
                        <strong>{item.courseCode}</strong> — {item.courseTitle}
                        <div className="summary-text">
                          Section {item.sectionName} · {item.held}/{item.planned} sessions held
                          {item.hasLab && item.labHeld > 0
                            ? ` · Lab: ${item.labAttended}/${item.labHeld}`
                            : ""}
                        </div>
                      </td>
                      <td>
                        {item.attended} / {item.held}
                        <div className="summary-text">Need {item.minRequired} total</div>
                      </td>
                      <td style={{ minWidth: "145px" }}>
                        <strong>{item.held > 0 ? `${item.pct}%` : "No Sessions"}</strong>
                        <div className="weight-bar-track" style={{ marginTop: "6px" }}>
                          <div
                            className={`weight-bar-fill ${statusClass}`}
                            style={{ width: `${item.held > 0 ? barWidth : 100}%` }}
                          />
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${statusClass}`}>
                          {item.status === "Short"
                            ? "0 left (Short)"
                            : `${item.allowedAbsences} left (of ${item.maxAbsent})`}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${statusClass}`}>{item.status}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {attendanceSummaries.length > 0 && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Course-by-Course Advice</h2>
              <p>Clear guidance so you stay eligible for final exams.</p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {attendanceSummaries.map((item) => {
              const bannerType =
                item.status === "Short" || item.status === "At Risk"
                  ? "error"
                  : item.status === "Warning"
                    ? "warning"
                    : "success";
              return (
                <div
                  key={item.sectionId}
                  className={`banner ${bannerType}`}
                  style={{ marginBottom: 0 }}
                >
                  <div>
                    <strong>
                      {item.courseCode} — {item.courseTitle}:
                    </strong>{" "}
                    {item.message}
                  </div>
                  <span className={`badge ${getBadgeClass(item.status)}`}>
                    {item.status === "Short"
                      ? "Short"
                      : `${item.allowedAbsences} absence(s) left`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default StudentAttendance;
