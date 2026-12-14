// Pure rule-based calculation engine aligned with AIMS SRDS Section 5.6

export function getSortedGradeScale(policy) {
  const scale = policy?.gradeScale || [];
  return [...scale].sort((a, b) => Number(b.minPct) - Number(a.minPct));
}

export function getMaxGradePoints(policy) {
  const scale = getSortedGradeScale(policy);
  if (scale.length === 0) return 4.0;
  return Math.max(...scale.map((entry) => Number(entry.gradePoints) || 0));
}

export function convertPctToGrade(pct, policy) {
  const numeric = Number(pct);
  if (Number.isNaN(numeric)) {
    return { grade: "-", gradePoints: 0 };
  }
  const scale = getSortedGradeScale(policy);
  const match = scale.find((entry) => numeric >= Number(entry.minPct));
  if (match) {
    return { grade: match.grade, gradePoints: Number(match.gradePoints) };
  }
  return { grade: "F", gradePoints: 0.0 };
}

export function getPointsForGrade(gradeLabel, policy) {
  if (!gradeLabel) return null;
  const scale = policy?.gradeScale || [];
  const found = scale.find(
    (entry) => entry.grade.toUpperCase() === String(gradeLabel).trim().toUpperCase()
  );
  return found ? Number(found.gradePoints) : null;
}

/**
 * Exact Binomial tail probability P(X > k) where X ~ Binomial(n, p)
 * Used for SRDS 5.6.1 attendance risk forecast.
 */
function binomialTailGt(n, p, k) {
  if (n <= 0 || k < 0) return k < 0 && n > 0 ? 1 : 0;
  if (k >= n) return 0;
  if (p <= 0) return 0;
  if (p >= 1) return 1;

  // Compute P(X <= k) by iterative binomial PMF recurrence
  let pmf = Math.pow(1 - p, n);
  let cdf = pmf;
  const ratio = p / (1 - p);

  for (let i = 0; i < k; i += 1) {
    pmf = pmf * ((n - i) / (i + 1)) * ratio;
    cdf += pmf;
  }

  return Math.max(0, Math.min(1, Number((1 - cdf).toFixed(3))));
}

/**
 * SRDS 5.6.1 Rule-based attendance standing + smoothed risk forecast
 * Returns held, attended, absentCount, planned, pct, minRequired, maxAbsent, allowedAbsences, forecastRisk, status, message
 */
export function computeAttendanceStatus({
  attended,
  held,
  planned,
  threshold = 80,
  warningMargin = 2,
}) {
  const safePlanned = Math.max(1, Number(planned) || 32);
  const safeHeld = Math.max(0, Number(held) || 0);
  const safeAttended = Math.max(0, Math.min(safeHeld, Number(attended) || 0));
  const absentCount = safeHeld - safeAttended;
  const safeThreshold = Number(threshold) || 80;
  const safeMargin = Number(warningMargin ?? 2);

  const minRequired = Math.ceil((safeThreshold * safePlanned) / 100);
  const maxAbsent = Math.max(0, safePlanned - minRequired);
  const allowedAbsences = maxAbsent - absentCount;
  const remainingClasses = Math.max(0, safePlanned - safeHeld);

  if (safeHeld === 0) {
    return {
      held: 0,
      attended: 0,
      absentCount: 0,
      planned: safePlanned,
      remainingClasses: safePlanned,
      minRequired,
      maxAbsent,
      allowedAbsences: maxAbsent,
      forecastRisk: 0,
      pct: 100,
      status: "Safe",
      message: `No sessions held yet. You can miss up to ${maxAbsent} session(s) out of ${safePlanned} planned.`,
    };
  }

  const pct = Number(((100 * safeAttended) / safeHeld).toFixed(1));
  const maxPossiblePct = Number(
    ((100 * (safeAttended + remainingClasses)) / safePlanned).toFixed(1)
  );

  // SRDS 5.6.1 smoothed absence rate (alpha=1, beta=9) & binomial projection
  const smoothedAbsRate = (absentCount + 1) / (safeHeld + 10);
  const forecastRisk = binomialTailGt(remainingClasses, smoothedAbsRate, allowedAbsences);

  let status = "Safe";
  let message = `Good standing (${pct}%). You have ${allowedAbsences} allowed absence(s) remaining.`;

  if (allowedAbsences < 0) {
    status = "Short";
    message = `Short attendance (${pct}%). Absences (${absentCount}) exceeded maximum allowed (${maxAbsent}); max reachable is ${maxPossiblePct}%.`;
  } else if (allowedAbsences === 0) {
    status = "At Risk";
    message = `No absences remain (${pct}%). Missing the next session drops you below ${safeThreshold}%.`;
  } else if (allowedAbsences <= safeMargin || forecastRisk > 0.5) {
    status = "Warning";
    message =
      allowedAbsences <= safeMargin
        ? `Only ${allowedAbsences} allowed absence(s) remaining out of ${maxAbsent} max allowed.`
        : `${allowedAbsences} absence(s) left, but your recent absence trend carries high risk (${Math.round(forecastRisk * 100)}%).`;
  }

  return {
    held: safeHeld,
    attended: safeAttended,
    absentCount,
    planned: safePlanned,
    remainingClasses,
    minRequired,
    maxAbsent,
    allowedAbsences: Math.max(0, allowedAbsences),
    forecastRisk,
    pct,
    status,
    message,
  };
}

/**
 * SRDS 5.6.2 Semester GPA: sum(gradePoints * credits) / sum(credits)
 * Excludes incomplete/withdrawn courses (SG-3)
 */
export function computeSemesterGPA(courseEntries, policy) {
  let totalQualityPoints = 0;
  let totalCredits = 0;
  const breakdown = [];

  for (const item of courseEntries) {
    const status = (item.status || "completed").toLowerCase();
    if (status === "incomplete" || status === "withdrawn" || status === "dropped") {
      breakdown.push({ ...item, included: false, gradePoints: null });
      continue;
    }

    const credits = Number(item.creditHours) || 0;
    if (credits <= 0) continue;

    let grade = item.grade;
    let gradePoints = getPointsForGrade(grade, policy);

    if (gradePoints === null && item.percentage !== null && item.percentage !== undefined) {
      const converted = convertPctToGrade(item.percentage, policy);
      grade = converted.grade;
      gradePoints = converted.gradePoints;
    }

    if (gradePoints === null) {
      breakdown.push({ ...item, included: false, gradePoints: null });
      continue;
    }

    const qp = gradePoints * credits;
    totalQualityPoints += qp;
    totalCredits += credits;
    breakdown.push({
      ...item,
      grade,
      gradePoints,
      qualityPoints: Number(qp.toFixed(2)),
      included: true,
    });
  }

  const gpa = totalCredits > 0 ? Number((totalQualityPoints / totalCredits).toFixed(2)) : 0.0;

  return {
    gpa,
    totalCredits,
    totalQualityPoints: Number(totalQualityPoints.toFixed(2)),
    breakdown,
  };
}

/**
 * SRDS SG-2: CGPA across completed semesters applying repeat-course rule
 * (latest/best attempt replaces earlier attempt for the same courseCode)
 */
export function computeCGPA(completedCourses, policy) {
  const byCourse = new Map();

  for (const entry of completedCourses) {
    const status = (entry.status || "completed").toLowerCase();
    if (status === "incomplete" || status === "withdrawn" || status === "dropped") {
      continue;
    }

    let gradePoints = getPointsForGrade(entry.grade, policy);
    let grade = entry.grade;
    if (gradePoints === null && entry.percentage !== undefined && entry.percentage !== null) {
      const converted = convertPctToGrade(entry.percentage, policy);
      grade = converted.grade;
      gradePoints = converted.gradePoints;
    }
    if (gradePoints === null) continue;

    const code = String(entry.courseCode).trim().toUpperCase();
    const existing = byCourse.get(code);
    // Repeat-course rule: keep higher grade points (or latest term on tie)
    if (!existing || gradePoints >= existing.gradePoints) {
      byCourse.set(code, {
        ...entry,
        courseCode: code,
        grade,
        gradePoints,
      });
    }
  }

  return computeSemesterGPA(Array.from(byCourse.values()), policy);
}

/**
 * SRDS 5.6.4 Probation: Required Semester GPA
 * g = (cutoff * (C + cs) - Q) / cs
 */
export function computeRequiredProbationGPA({
  qualityPointsSoFar,
  creditsSoFar,
  currentSemesterCredits,
  probationCutoff = 2.0,
  maxGradePoints = 4.0,
}) {
  const Q = Number(qualityPointsSoFar) || 0;
  const C = Number(creditsSoFar) || 0;
  const cs = Number(currentSemesterCredits) || 0;
  const cutoff = Number(probationCutoff) || 2.0;
  const maxGP = Number(maxGradePoints) || 4.0;

  if (cs <= 0) {
    const currentCgpa = C > 0 ? Number((Q / C).toFixed(2)) : 0;
    return {
      requiredGpa: 0,
      currentCgpa,
      status: currentCgpa >= cutoff || C === 0 ? "Safe" : "Needs Improvement",
      message: "No active credit hours in the current semester.",
    };
  }

  const currentCgpa = C > 0 ? Number((Q / C).toFixed(2)) : 0;
  const rawRequired = (cutoff * (C + cs) - Q) / cs;
  const requiredGpa = Number(rawRequired.toFixed(2));

  if (rawRequired <= 0) {
    return {
      requiredGpa: 0,
      currentCgpa,
      status: "Safe",
      message: `Your accumulated credits keep your CGPA above ${cutoff.toFixed(2)} regardless of this semester's GPA, though maintaining good grades is still advised.`,
    };
  }

  if (rawRequired > maxGP) {
    return {
      requiredGpa,
      currentCgpa,
      status: "Not Achievable This Semester",
      message: `Achieving a ${cutoff.toFixed(2)} CGPA requires ${requiredGpa.toFixed(2)} GPA this semester, which exceeds the maximum ${maxGP.toFixed(2)}. Plan a reduced load or repeat courses with your advisor.`,
    };
  }

  return {
    requiredGpa,
    currentCgpa,
    status: currentCgpa < cutoff ? "Needs Improvement" : "Safe",
    message: `You need at least a ${requiredGpa.toFixed(2)} GPA across your ${cs} current credit hours to keep your CGPA at or above ${cutoff.toFixed(2)}.`,
  };
}

/**
 * SRDS 5.6.3 Prerequisite Check (BFS traversal over prerequisite map)
 * prerequisites: Array<{ courseCode: string, prereqCode: string }>
 */
export function getAffectedCoursesOnDrop(targetCourseCode, courses, prerequisites) {
  const start = String(targetCourseCode || "").trim().toUpperCase();
  if (!start) return { directDependents: [], allAffected: [], chains: [] };

  const courseLookup = new Map(
    (courses || []).map((c) => [String(c.code).trim().toUpperCase(), c])
  );

  // Build adjacency: prereqCode -> list of courses that require it
  const dependentsMap = new Map();
  for (const edge of prerequisites || []) {
    const prereq = String(edge.prereqCode).trim().toUpperCase();
    const course = String(edge.courseCode).trim().toUpperCase();
    if (!dependentsMap.has(prereq)) dependentsMap.set(prereq, []);
    if (!dependentsMap.get(prereq).includes(course)) {
      dependentsMap.get(prereq).push(course);
    }
  }

  const directDependents = (dependentsMap.get(start) || []).map((code) => ({
    code,
    title: courseLookup.get(code)?.title || code,
    creditHours: courseLookup.get(code)?.creditHours || 3,
    depth: 1,
  }));

  const visited = new Set([start]);
  const queue = [{ code: start, path: [start] }];
  const allAffected = [];
  const chains = [];

  while (queue.length > 0) {
    const current = queue.shift();
    const nextCodes = dependentsMap.get(current.code) || [];

    for (const nextCode of nextCodes) {
      const nextPath = [...current.path, nextCode];
      if (!visited.has(nextCode)) {
        visited.add(nextCode);
        allAffected.push({
          code: nextCode,
          title: courseLookup.get(nextCode)?.title || nextCode,
          creditHours: courseLookup.get(nextCode)?.creditHours || 3,
          depth: nextPath.length - 1,
          via: current.code,
        });
        chains.push(nextPath);
        queue.push({ code: nextCode, path: nextPath });
      }
    }
  }

  return { directDependents, allAffected, chains };
}

/**
 * SRDS PA-3: Check whether a planned course has unmet prerequisites
 */
export function checkCoursePrerequisites(targetCourseCode, passedCourseCodes, prerequisites) {
  const target = String(targetCourseCode || "").trim().toUpperCase();
  const passedSet = new Set(
    (passedCourseCodes || []).map((c) => String(c).trim().toUpperCase())
  );

  const requiredPrereqs = (prerequisites || [])
    .filter((edge) => String(edge.courseCode).trim().toUpperCase() === target)
    .map((edge) => String(edge.prereqCode).trim().toUpperCase());

  const missingPrereqs = requiredPrereqs.filter((p) => !passedSet.has(p));

  return {
    eligible: missingPrereqs.length === 0,
    requiredPrereqs,
    missingPrereqs,
  };
}

/**
 * SRDS 3.1.6 & 5.6.5 Mid-Semester Course & GPA Predictor
 * Estimates final course percentage from completed assessments, score trend, attendance,
 * and prior CGPA, and automatically estimates untaken assessments (e.g., Quiz 3 & 4).
 */
export function predictCoursePerformance({
  assessments = [],
  untakenAssessments = [],
  attendancePct = 100,
  priorCgpa = null,
  policy,
  minWeightThreshold = 20,
}) {
  const validTaken = assessments
    .filter(
      (a) =>
        a.obtained !== null &&
        a.obtained !== undefined &&
        a.obtained !== "" &&
        Number(a.totalMarks) > 0 &&
        Number(a.weight) > 0
    )
    .map((a) => ({
      ...a,
      obtained: Number(a.obtained),
      totalMarks: Number(a.totalMarks),
      weight: Number(a.weight),
      pct: Math.max(0, Math.min(100, (Number(a.obtained) / Number(a.totalMarks)) * 100)),
    }));

  if (validTaken.length === 0) {
    return {
      hasData: false,
      assessedWeight: 0,
      remainingWeight: 100,
      weightedScoreSoFar: null,
      predictedPct: null,
      errorMarginPct: null,
      predictedGrade: "Pending",
      predictedGradePoints: null,
      methodLabel: "Insufficient Data",
      categoryAverages: {},
      estimatedAssessments: [],
    };
  }

  // 1. Weighted score so far & assessed weight
  let earnedWeighted = 0;
  let assessedWeight = 0;
  const byType = new Map();

  validTaken.forEach((a) => {
    earnedWeighted += (a.pct / 100) * a.weight;
    assessedWeight += a.weight;
    if (!byType.has(a.type)) byType.set(a.type, []);
    byType.get(a.type).push(a);
  });

  const weightedScoreSoFar = Number(((earnedWeighted / assessedWeight) * 100).toFixed(1));

  // 2. Category averages & trend per assessment type (e.g., Quiz 1 = 50%, Quiz 2 = 75% => trend +25%)
  const categoryAverages = {};
  const categoryEstimatedPct = {};

  byType.forEach((items, typeName) => {
    const avgPct = items.reduce((sum, x) => sum + x.pct, 0) / items.length;
    categoryAverages[typeName] = Number(avgPct.toFixed(1));

    if (items.length >= 2) {
      const firstPct = items[0].pct;
      const lastPct = items[items.length - 1].pct;
      // Dampened trend adjustment (35% of recent shift) clamped safely around category mean
      const trendShift = (lastPct - firstPct) * 0.35;
      categoryEstimatedPct[typeName] = Math.max(0, Math.min(100, avgPct + trendShift));
    } else {
      categoryEstimatedPct[typeName] = avgPct;
    }
  });

  // 3. Overall score trend across chronological assessments
  let overallTrendShift = 0;
  if (validTaken.length >= 2) {
    const half = Math.max(1, Math.floor(validTaken.length / 2));
    const earlyAvg =
      validTaken.slice(0, half).reduce((s, x) => s + x.pct, 0) / half;
    const recentAvg =
      validTaken.slice(-half).reduce((s, x) => s + x.pct, 0) / half;
    overallTrendShift = Math.max(-8, Math.min(8, (recentAvg - earlyAvg) * 0.25));
  }

  // Attendance & prior CGPA gentle calibration (SRDS Table 3.8 features)
  const attAdj = attendancePct < 75 ? -2.5 : attendancePct >= 90 ? 1.0 : 0;
  const cgpaAdj =
    priorCgpa && Number(priorCgpa) > 0
      ? Math.max(-3, Math.min(3, (Number(priorCgpa) * 25 - weightedScoreSoFar) * 0.08))
      : 0;

  // 4. Auto-estimate any explicitly defined untaken assessments (e.g. Quiz 3, Quiz 4, Lab Mid, Final)
  let projectedRemainingEarned = 0;
  let explicitUntakenWeight = 0;

  const estimatedAssessments = (untakenAssessments || [])
    .filter((u) => Number(u.weight) > 0 && Number(u.totalMarks) > 0)
    .map((u) => {
      const w = Number(u.weight);
      const tot = Number(u.totalMarks);
      const baseEst =
        categoryEstimatedPct[u.type] !== undefined
          ? categoryEstimatedPct[u.type]
          : weightedScoreSoFar + overallTrendShift + attAdj;
      const estPct = Number(Math.max(0, Math.min(100, baseEst)).toFixed(1));
      const estMarks = Number(((estPct / 100) * tot).toFixed(1));
      projectedRemainingEarned += (estPct / 100) * w;
      explicitUntakenWeight += w;

      return {
        ...u,
        estimatedPct: estPct,
        estimatedMarks: estMarks,
        source:
          categoryEstimatedPct[u.type] !== undefined
            ? `From ${u.type} trend`
            : "From overall standing",
      };
    });

  // 5. Remaining unallocated weight up to 100%
  const unallocatedWeight = Math.max(0, 100 - assessedWeight - explicitUntakenWeight);
  const totalEvaluatedWeight = assessedWeight + explicitUntakenWeight + unallocatedWeight;

  let predictedPctRaw;
  let methodLabel;

  if (assessedWeight < minWeightThreshold && explicitUntakenWeight === 0) {
    // SRDS GP-5: Baseline weighted projection when < 20% assessed
    predictedPctRaw = weightedScoreSoFar;
    methodLabel = "Baseline Weighted Projection";
  } else {
    const residualPct = Math.max(
      0,
      Math.min(100, weightedScoreSoFar + overallTrendShift + attAdj + cgpaAdj)
    );
    const totalEarned =
      earnedWeighted +
      projectedRemainingEarned +
      (residualPct / 100) * unallocatedWeight;
    predictedPctRaw =
      totalEvaluatedWeight > 0 ? (totalEarned / totalEvaluatedWeight) * 100 : weightedScoreSoFar;
    methodLabel = "Trend-Adjusted Projection";
  }

  const predictedPct = Number(Math.max(0, Math.min(100, predictedPctRaw)).toFixed(1));
  const errorMarginPct =
    assessedWeight >= 50 ? 3.5 : assessedWeight >= minWeightThreshold ? 5.5 : 8.0;

  const converted = convertPctToGrade(predictedPct, policy);

  return {
    hasData: true,
    assessedWeight: Number(assessedWeight.toFixed(1)),
    remainingWeight: Number(Math.max(0, 100 - assessedWeight).toFixed(1)),
    weightedScoreSoFar,
    predictedPct,
    errorMarginPct,
    predictedRange: [
      Number(Math.max(0, predictedPct - errorMarginPct).toFixed(1)),
      Number(Math.min(100, predictedPct + errorMarginPct).toFixed(1)),
    ],
    predictedGrade: converted.grade,
    predictedGradePoints: converted.gradePoints,
    methodLabel,
    categoryAverages,
    estimatedAssessments,
  };
}

/**
 * SRDS GP-4: Deterministic score needed in remaining assessments to reach a target grade
 */
export function computeRequiredRemainingScore({
  weightedScoreSoFar,
  assessedWeight,
  targetGrade,
  policy,
}) {
  const scale = getSortedGradeScale(policy);
  const tier = scale.find(
    (g) => g.grade.toUpperCase() === String(targetGrade || "").trim().toUpperCase()
  );
  if (!tier || weightedScoreSoFar === null || weightedScoreSoFar === undefined) {
    return null;
  }

  const remainingWeight = Math.max(0, 100 - Number(assessedWeight || 0));
  if (remainingWeight <= 0) {
    return {
      targetPct: Number(tier.minPct),
      neededPct: null,
      status: weightedScoreSoFar >= Number(tier.minPct) ? "Achieved" : "Missed",
      message:
        weightedScoreSoFar >= Number(tier.minPct)
          ? `All 100% assessed — you secured ${tier.grade}.`
          : `All 100% assessed — ${tier.grade} requires ${tier.minPct}%.`,
    };
  }

  const earnedPoints = (Number(weightedScoreSoFar) / 100) * Number(assessedWeight);
  const neededInRemaining = ((Number(tier.minPct) - earnedPoints) / remainingWeight) * 100;
  const roundedNeeded = Number(neededInRemaining.toFixed(1));

  if (roundedNeeded <= 0) {
    return {
      targetPct: Number(tier.minPct),
      neededPct: 0,
      status: "Secured",
      message: `Already secured! Even 0% in the remaining ${remainingWeight}% keeps you above ${tier.minPct}%.`,
    };
  }

  if (roundedNeeded > 100) {
    return {
      targetPct: Number(tier.minPct),
      neededPct: roundedNeeded,
      status: "Not Achievable",
      message: `Needs ${roundedNeeded}% in the remaining ${remainingWeight}% weight (above 100%).`,
    };
  }

  return {
    targetPct: Number(tier.minPct),
    neededPct: roundedNeeded,
    status: "Achievable",
    message: `Score an average of ${roundedNeeded}% in the remaining ${remainingWeight}% assessments to achieve ${tier.grade}.`,
  };
}
