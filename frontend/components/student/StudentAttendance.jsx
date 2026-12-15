import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, DataTable, EmptyState } from "../ui";

function getBadgeTone(status) {
  if (status === "Short" || status === "At Risk") return "short";
  if (status === "Warning") return "warning";
  return "safe";
}

function StudentAttendance({ attendanceSummaries, policy }) {
  const [filter, setFilter] = useState("all");

  const filtered = useMemo(() => {
    if (filter === "attention") {
      return attendanceSummaries.filter((a) => a.status !== "Safe");
    }
    if (filter === "safe") {
      return attendanceSummaries.filter((a) => a.status === "Safe");
    }
    return attendanceSummaries;
  }, [attendanceSummaries, filter]);

  const columns = [
    {
      key: "course",
      header: "Course",
      render: (item) => (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <Link
              to={`/student/courses/${encodeURIComponent(item.courseCode)}`}
              className="mono"
              style={{ fontWeight: 600, fontSize: "12px", color: "var(--accent-text)", textDecoration: "none" }}
            >
              {item.courseCode}
            </Link>
            <strong>{item.courseTitle}</strong>
          </div>
          <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "2px" }}>
            Section {item.sectionName} · {item.held}/{item.planned} sessions held
            {item.hasLab && item.labHeld > 0
              ? ` · Lab: ${item.labAttended}/${item.labHeld}`
              : ""}
          </div>
        </div>
      ),
    },
    {
      key: "attended",
      header: "Attended / Held",
      numeric: true,
      render: (item) => (
        <div>
          <strong className="tabular-nums">
            {item.attended} / {item.held}
          </strong>
          <div style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
            Need {item.minRequired} total
          </div>
        </div>
      ),
    },
    {
      key: "pct",
      header: "Attendance %",
      width: "170px",
      render: (item) => {
        const tone = getBadgeTone(item.status);
        const ratio = item.held > 0 ? Math.min(1, Math.max(0, item.pct / 100)) : 1;
        const thresholdPos = Math.min(100, Math.max(0, Number(item.threshold || 80)));
        return (
          <div>
            <div style={{ fontWeight: 700, fontSize: "13px", marginBottom: "5px" }} className="tabular-nums">
              {item.held > 0 ? `${item.pct}%` : "No Sessions"}
            </div>
            <div className="aims-meter" aria-hidden="true">
              <div
                className={`aims-meter-fill is-${tone}`}
                style={{ transform: `scaleX(${ratio})` }}
              />
              <div className="aims-meter-threshold" style={{ left: `${thresholdPos}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Standing & Buffer",
      render: (item) => {
        const tone = getBadgeTone(item.status);
        return (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "4px" }}>
            <Badge tone={tone} dot>
              {item.status}
            </Badge>
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }} className="tabular-nums">
              {item.status === "Short"
                ? `0 left (of ${item.maxAbsent})`
                : `${item.allowedAbsences} left (of ${item.maxAbsent})`}
            </span>
          </div>
        );
      },
    },
    {
      key: "guidance",
      header: "Eligibility Guidance",
      render: (item) => (
        <span style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.45 }}>
          {item.message}
        </span>
      ),
    },
  ];

  return (
    <div className="aims-stack">
      <div className="aims-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="aims-page-title">Attendance &amp; Eligibility</h1>
          <p className="aims-page-subtitle">
            Minimum required: <strong>{policy.classAttendanceThreshold}%</strong> (Class) ·{" "}
            <strong>{policy.labAttendanceThreshold}%</strong> (Lab) · Warning at{" "}
            <strong>{policy.warningAbsencesMargin}</strong> or fewer absences remaining.
          </p>
        </div>
      </div>

      <section className="aims-surface">
        <div className="aims-filter-row">
          <div className="aims-pill-group" role="group" aria-label="Filter attendance records">
            {[
              { id: "all", label: `All Courses (${attendanceSummaries.length})` },
              {
                id: "attention",
                label: `Attention Needed (${attendanceSummaries.filter((a) => a.status !== "Safe").length})`,
              },
              {
                id: "safe",
                label: `Safe (${attendanceSummaries.filter((a) => a.status === "Safe").length})`,
              },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                className={`aims-filter-pill ${filter === pill.id ? "is-active" : ""}`}
                aria-pressed={filter === pill.id}
                onClick={() => setFilter(pill.id)}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={filtered}
          rowKey="sectionId"
          emptyState={
            <EmptyState
              title="No Attendance Records in This View"
              description="You either have no enrolled courses or none match the selected filter."
            />
          }
        />
      </section>
    </div>
  );
}

export default StudentAttendance;
