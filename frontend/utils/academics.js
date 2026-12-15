import { getGradeFromPercentage } from "../services/teacherService";

const TONE_BY_STATUS = {
  Safe: "safe",
  Warning: "warning",
  "At Risk": "warning",
  Short: "short",
  "No Sessions": "neutral",
  Pending: "neutral",
  "Needs Improvement": "warning",
  Active: "safe",
  Inactive: "short",
};

export function statusTone(status) {
  return TONE_BY_STATUS[status] || "neutral";
}

export function gradeTone(grade) {
  if (!grade || grade === "-" || grade === "Pending") return "neutral";
  if (grade === "F") return "short";
  if (grade === "D" || grade === "D+") return "warning";
  return "safe";
}

export function roundPct(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return null;
  return Number(numeric.toFixed(1));
}

/**
 * Weighted standing for one student across the assessments recorded for a section.
 * Mirrors the backend rule: only assessed weight counts toward the running percentage.
 */
export function computeWeightedStanding(studentId, sectionAssessments, policy) {
  let earnedWeight = 0;
  let assessedWeight = 0;

  (sectionAssessments || []).forEach((assessment) => {
    const mark = assessment.marks?.[studentId];
    const total = Number(assessment.totalMarks);
    if (mark === undefined || mark === null || !Number.isFinite(Number(mark)) || total <= 0) {
      return;
    }
    earnedWeight += (Number(mark) / total) * Number(assessment.weight || 0);
    assessedWeight += Number(assessment.weight || 0);
  });

  const pct = assessedWeight > 0 ? roundPct((earnedWeight / assessedWeight) * 100) : null;
  const grade = pct !== null ? getGradeFromPercentage(pct, policy).grade : "-";

  return { pct, grade, assessedWeight: roundPct(assessedWeight) };
}

export function computeSectionWeight(sectionAssessments) {
  return (sectionAssessments || []).reduce((sum, item) => sum + Number(item.weight || 0), 0);
}

export function getSessionCounts(session, students) {
  const list = students || [];
  const present = list.filter((student) => session.records?.[student.id] === "Present").length;
  const absent = list.length - present;
  const pct = list.length > 0 ? Math.round((present / list.length) * 100) : 0;
  return { present, absent, pct };
}

export function formatAuditStamp(name, isoDate) {
  if (!isoDate) return name || "—";
  const parsed = new Date(isoDate);
  const dateLabel = Number.isNaN(parsed.getTime()) ? isoDate : parsed.toLocaleDateString();
  return `${name || "—"} · ${dateLabel}`;
}

export function formatDateTime(isoDate) {
  if (!isoDate) return "—";
  const parsed = new Date(isoDate);
  return Number.isNaN(parsed.getTime()) ? isoDate : parsed.toLocaleString();
}

export function formatDateLabel(isoDate) {
  if (!isoDate) return "—";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function percentLabel(value) {
  return value === null || value === undefined ? "—" : `${value}%`;
}
