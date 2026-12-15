import { useEffect, useMemo, useState } from "react";
import {
  checkPlannedCourseEligibility,
  simulateDropCourse,
} from "../../services/studentService";
import {
  Badge,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  SelectInput,
  StatusBanner,
} from "../ui";

function ChainVisualizer({ chains = [] }) {
  if (!chains || chains.length === 0) return null;

  return (
    <div className="aims-chain-list" role="region" aria-label="Course prerequisite chains">
      {chains.map((chain, rowIdx) => (
        <div key={rowIdx} className="aims-chain-row">
          {chain.map((code, stepIdx) => (
            <div key={`${code}-${stepIdx}`} style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
              {stepIdx > 0 && (
                <svg
                  className="aims-chain-arrow"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              )}
              <span
                className={`aims-chain-node mono ${
                  stepIdx === 0 ? "is-root" : stepIdx === 1 ? "is-blocked" : ""
                }`}
              >
                {code}
                {stepIdx === 0 && (
                  <span style={{ fontFamily: "var(--font-sans)", fontWeight: 500 }}>(Dropped)</span>
                )}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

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
  const [dropLoading, setDropLoading] = useState(false);
  const [dropError, setDropError] = useState("");

  const [planCheck, setPlanCheck] = useState({ eligible: true, requiredPrereqs: [], missingPrereqs: [] });
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState("");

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
    setDropLoading(true);
    setDropError("");
    simulateDropCourse(dropCourseCode)
      .then((res) => {
        if (!active) return;
        if (res) setDropImpact(res);
        setDropLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setDropError(err.message || "Failed to simulate drop impact.");
        setDropLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dropCourseCode]);

  useEffect(() => {
    if (!planCourseCode) return;
    let active = true;
    setPlanLoading(true);
    setPlanError("");
    checkPlannedCourseEligibility(planCourseCode, passedCourseCodes)
      .then((res) => {
        if (!active) return;
        if (res) setPlanCheck(res);
        setPlanLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setPlanError(err.message || "Failed to check course eligibility.");
        setPlanLoading(false);
      });
    return () => {
      active = false;
    };
  }, [planCourseCode, passedCourseCodes]);

  const selectedCourseObj = courses.find((c) => c.code === dropCourseCode);

  const dropColumns = [
    {
      key: "course",
      header: "Blocked Course",
      render: (dep) => (
        <span>
          <strong className="mono" style={{ marginRight: "6px" }}>{dep.code}</strong>
          {dep.title}
        </span>
      ),
    },
    { key: "creditHours", header: "Credits", align: "right", numeric: true },
    {
      key: "impact",
      header: "Impact Level",
      render: (dep) => (
        <Badge tone={dep.depth === 1 ? "short" : "warning"}>
          {dep.depth === 1 ? "Direct Dependent" : `Chained (Step ${dep.depth})`}
        </Badge>
      ),
    },
    {
      key: "chain",
      header: "Dependency Path",
      render: (dep, idx) => (
        <span className="mono" style={{ fontSize: "12px" }}>
          {(dropImpact.chains[idx] || []).join(" -> ")}
        </span>
      ),
    },
  ];

  return (
    <div className="aims-stack">
      <div className="aims-page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="aims-page-title">Prerequisites &amp; Course Drop Impact</h1>
          <p className="aims-page-subtitle">
            Trace downstream degree delays before dropping a course and check eligibility for next semester.
          </p>
        </div>
      </div>

      {/* Section 1: Drop Impact */}
      <section className="aims-surface">
        <div className="aims-surface-header">
          <div>
            <h2 className="aims-surface-title">Before You Drop a Course</h2>
            <p className="aims-surface-subtitle">
              Shows every future course blocked directly or through multi-semester prerequisite chains.
            </p>
          </div>

          <div style={{ minWidth: "280px" }}>
            <FormField label="Course to Simulate Dropping">
              {(fieldProps) => (
                <SelectInput
                  {...fieldProps}
                  value={dropCourseCode}
                  onChange={(e) => setDropCourseCode(e.target.value)}
                >
                  {courses.map((c) => {
                    const isEnrolled = enrolledCourses.some((ec) => ec.courseCode === c.code);
                    return (
                      <option key={c.code} value={c.code}>
                        {c.code} — {c.title} {isEnrolled ? "(Enrolled)" : ""}
                      </option>
                    );
                  })}
                </SelectInput>
              )}
            </FormField>
          </div>
        </div>

        {dropLoading ? (
          <LoadingState label={`Analyzing dependency graph for ${dropCourseCode}...`} rows={3} />
        ) : dropError ? (
          <ErrorState title="Drop Simulation Failed" message={dropError} />
        ) : dropImpact.allAffected.length === 0 ? (
          <StatusBanner tone="safe">
            Dropping <strong>{dropCourseCode}</strong>{" "}
            {selectedCourseObj ? `(${selectedCourseObj.title})` : ""} does not block any downstream
            courses.
          </StatusBanner>
        ) : (
          <div className="aims-stack">
            <StatusBanner tone="warning" title="Impact Warning:">
              Dropping <strong>{dropCourseCode}</strong> ({selectedCourseObj?.title}) blocks{" "}
              <strong>{dropImpact.allAffected.length}</strong> downstream course(s), starting with{" "}
              <strong>
                {dropImpact.directDependents.map((d) => `${d.code} (${d.title})`).join(", ")}
              </strong>
              .
            </StatusBanner>

            <ChainVisualizer chains={dropImpact.chains} />

            <DataTable
              columns={dropColumns}
              rows={dropImpact.allAffected}
              rowKey="code"
            />
          </div>
        )}
      </section>

      {/* Section 2: Next-Semester Eligibility */}
      <section className="aims-surface">
        <div className="aims-surface-header">
          <div>
            <h2 className="aims-surface-title">Next-Semester Course Eligibility</h2>
            <p className="aims-surface-subtitle">
              Verify whether your passed and current courses satisfy the prerequisites for an upcoming course.
            </p>
          </div>

          <div style={{ minWidth: "280px" }}>
            <FormField label="Upcoming Course">
              {(fieldProps) => (
                <SelectInput
                  {...fieldProps}
                  value={planCourseCode}
                  onChange={(e) => setPlanCourseCode(e.target.value)}
                >
                  {courses.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </SelectInput>
              )}
            </FormField>
          </div>
        </div>

        {planLoading ? (
          <LoadingState label={`Checking prerequisites for ${planCourseCode}...`} rows={2} />
        ) : planError ? (
          <ErrorState title="Eligibility Check Failed" message={planError} />
        ) : courses.length === 0 ? (
          <EmptyState
            title="No Course Catalog Available"
            description="Courses will appear once the academic catalog is loaded."
          />
        ) : (
          <div className="aims-stack">
            {planCheck.requiredPrereqs.length === 0 ? (
              <StatusBanner tone="info">
                <strong>{planCourseCode}</strong> has no prerequisites — open for enrollment.
              </StatusBanner>
            ) : planCheck.eligible ? (
              <StatusBanner tone="safe" title="Eligible:">
                You satisfy all prerequisites for <strong>{planCourseCode}</strong>.
              </StatusBanner>
            ) : (
              <StatusBanner tone="danger" title="Not Eligible Yet:">
                <strong>{planCourseCode}</strong> requires clearing{" "}
                <strong>{planCheck.missingPrereqs.join(", ")}</strong> first.
              </StatusBanner>
            )}

            {planCheck.requiredPrereqs.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-secondary)" }}>
                  Required Prerequisites:
                </span>
                {planCheck.requiredPrereqs.map((code) => {
                  const isMissing = (planCheck.missingPrereqs || []).includes(code);
                  return (
                    <Badge key={code} tone={isMissing ? "short" : "safe"} dot>
                      <span className="mono">{code}</span> — {isMissing ? "Missing" : "Cleared"}
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export default StudentPrerequisites;
