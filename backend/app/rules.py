import math
from typing import Any, Dict, List, Optional


def get_sorted_grade_scale(policy: Dict[str, Any]) -> List[Dict[str, Any]]:
    scale = policy.get("gradeScale") or []
    return sorted(scale, key=lambda x: float(x["minPct"]), reverse=True)


def get_max_grade_points(policy: Dict[str, Any]) -> float:
    scale = get_sorted_grade_scale(policy)
    if not scale:
        return 4.0
    return max(float(entry.get("gradePoints", 0)) for entry in scale)


def convert_pct_to_grade(pct: Optional[float], policy: Dict[str, Any]) -> Dict[str, Any]:
    if pct is None:
        return {"grade": "-", "gradePoints": 0.0}
    try:
        numeric = float(pct)
    except (TypeError, ValueError):
        return {"grade": "-", "gradePoints": 0.0}

    for entry in get_sorted_grade_scale(policy):
        if numeric >= float(entry["minPct"]):
            return {"grade": entry["grade"], "gradePoints": float(entry["gradePoints"])}
    return {"grade": "F", "gradePoints": 0.0}


def get_points_for_grade(grade_label: Optional[str], policy: Dict[str, Any]) -> Optional[float]:
    if not grade_label:
        return None
    target = str(grade_label).strip().upper()
    for entry in policy.get("gradeScale") or []:
        if str(entry["grade"]).strip().upper() == target:
            return float(entry["gradePoints"])
    return None


def _binomial_tail_gt(n: int, p: float, k: int) -> float:
    if n <= 0:
        return 0.0
    if k < 0:
        return 1.0
    if k >= n:
        return 0.0
    if p <= 0:
        return 0.0
    if p >= 1:
        return 1.0

    pmf = (1.0 - p) ** n
    cdf = pmf
    ratio = p / (1.0 - p)
    for i in range(k):
        pmf = pmf * ((n - i) / (i + 1)) * ratio
        cdf += pmf

    return round(max(0.0, min(1.0, 1.0 - cdf)), 3)


def compute_attendance_status(
    attended: int,
    held: int,
    planned: int,
    threshold: float = 80.0,
    warning_margin: int = 2,
) -> Dict[str, Any]:
    safe_planned = max(1, int(planned or 32))
    safe_held = max(0, int(held or 0))
    safe_attended = max(0, min(safe_held, int(attended or 0)))
    absent_count = safe_held - safe_attended
    safe_threshold = float(threshold or 80.0)
    safe_margin = int(warning_margin if warning_margin is not None else 2)

    min_required = math.ceil((safe_threshold * safe_planned) / 100.0)
    max_absent = max(0, safe_planned - min_required)
    allowed_absences = max_absent - absent_count
    remaining_classes = max(0, safe_planned - safe_held)

    if safe_held == 0:
        return {
            "held": 0,
            "attended": 0,
            "absentCount": 0,
            "planned": safe_planned,
            "remainingClasses": safe_planned,
            "minRequired": min_required,
            "maxAbsent": max_absent,
            "allowedAbsences": max_absent,
            "forecastRisk": 0.0,
            "pct": 100.0,
            "status": "Safe",
            "message": f"No sessions held yet. You can miss up to {max_absent} session(s) out of {safe_planned} planned.",
        }

    pct = round((100.0 * safe_attended) / safe_held, 1)
    max_possible_pct = round((100.0 * (safe_attended + remaining_classes)) / safe_planned, 1)

    smoothed_abs_rate = (absent_count + 1) / (safe_held + 10)
    forecast_risk = _binomial_tail_gt(remaining_classes, smoothed_abs_rate, allowed_absences)

    status = "Safe"
    message = f"Good standing ({pct}%). You have {allowed_absences} allowed absence(s) remaining."

    if allowed_absences < 0:
        status = "Short"
        message = (
            f"Short attendance ({pct}%). Absences ({absent_count}) exceeded maximum allowed "
            f"({max_absent}); max reachable is {max_possible_pct}%."
        )
    elif allowed_absences == 0:
        status = "At Risk"
        message = (
            f"No absences remain ({pct}%). Missing the next session drops you below {safe_threshold}%."
        )
    elif allowed_absences <= safe_margin or forecast_risk > 0.5:
        status = "Warning"
        if allowed_absences <= safe_margin:
            message = f"Only {allowed_absences} allowed absence(s) remaining out of {max_absent} max allowed."
        else:
            message = (
                f"{allowed_absences} absence(s) left, but your recent absence trend carries high risk "
                f"({round(forecast_risk * 100)}%)."
            )

    return {
        "held": safe_held,
        "attended": safe_attended,
        "absentCount": absent_count,
        "planned": safe_planned,
        "remainingClasses": remaining_classes,
        "minRequired": min_required,
        "maxAbsent": max_absent,
        "allowedAbsences": max(0, allowed_absences),
        "forecastRisk": forecast_risk,
        "pct": pct,
        "status": status,
        "message": message,
    }


def compute_semester_gpa(course_entries: List[Dict[str, Any]], policy: Dict[str, Any]) -> Dict[str, Any]:
    total_qp = 0.0
    total_credits = 0
    breakdown = []

    for item in course_entries:
        st = str(item.get("status") or "completed").lower()
        if st in ("incomplete", "withdrawn", "dropped"):
            breakdown.append({**item, "included": False, "gradePoints": None})
            continue

        credits = int(item.get("creditHours") or 0)
        if credits <= 0:
            continue

        grade = item.get("grade")
        gp = get_points_for_grade(grade, policy)

        if gp is None and item.get("percentage") is not None:
            converted = convert_pct_to_grade(item["percentage"], policy)
            grade = converted["grade"]
            gp = converted["gradePoints"]

        if gp is None:
            breakdown.append({**item, "included": False, "gradePoints": None})
            continue

        qp = gp * credits
        total_qp += qp
        total_credits += credits
        breakdown.append(
            {
                **item,
                "grade": grade,
                "gradePoints": gp,
                "qualityPoints": round(qp, 2),
                "included": True,
            }
        )

    gpa = round(total_qp / total_credits, 2) if total_credits > 0 else 0.0
    return {
        "gpa": gpa,
        "totalCredits": total_credits,
        "totalQualityPoints": round(total_qp, 2),
        "breakdown": breakdown,
    }


def compute_cgpa(completed_courses: List[Dict[str, Any]], policy: Dict[str, Any]) -> Dict[str, Any]:
    by_course: Dict[str, Dict[str, Any]] = {}

    for entry in completed_courses:
        st = str(entry.get("status") or "completed").lower()
        if st in ("incomplete", "withdrawn", "dropped"):
            continue

        grade = entry.get("grade")
        gp = get_points_for_grade(grade, policy)
        if gp is None and entry.get("percentage") is not None:
            converted = convert_pct_to_grade(entry["percentage"], policy)
            grade = converted["grade"]
            gp = converted["gradePoints"]
        if gp is None:
            continue

        code = str(entry["courseCode"]).strip().upper()
        existing = by_course.get(code)
        if not existing or gp >= existing["gradePoints"]:
            by_course[code] = {
                **entry,
                "courseCode": code,
                "grade": grade,
                "gradePoints": gp,
            }

    return compute_semester_gpa(list(by_course.values()), policy)


def compute_required_probation_gpa(
    quality_points_so_far: float,
    credits_so_far: int,
    current_semester_credits: int,
    probation_cutoff: float = 2.0,
    max_grade_points: float = 4.0,
) -> Dict[str, Any]:
    q = float(quality_points_so_far or 0.0)
    c = int(credits_so_far or 0)
    cs = int(current_semester_credits or 0)
    cutoff = float(probation_cutoff or 2.0)
    max_gp = float(max_grade_points or 4.0)

    current_cgpa = round(q / c, 2) if c > 0 else 0.0

    if cs <= 0:
        return {
            "requiredGpa": 0.0,
            "currentCgpa": current_cgpa,
            "status": "Safe" if (current_cgpa >= cutoff or c == 0) else "Needs Improvement",
            "message": "No active credit hours in the current semester.",
        }

    raw_required = (cutoff * (c + cs) - q) / cs
    required_gpa = round(raw_required, 2)

    if raw_required <= 0:
        return {
            "requiredGpa": 0.0,
            "currentCgpa": current_cgpa,
            "status": "Safe",
            "message": f"Your accumulated credits keep your CGPA above {cutoff:.2f} regardless of this semester's GPA.",
        }

    if raw_required > max_gp:
        return {
            "requiredGpa": required_gpa,
            "currentCgpa": current_cgpa,
            "status": "Not Achievable This Semester",
            "message": (
                f"Achieving a {cutoff:.2f} CGPA requires {required_gpa:.2f} GPA this semester, "
                f"which exceeds the maximum {max_gp:.2f}."
            ),
        }

    return {
        "requiredGpa": required_gpa,
        "currentCgpa": current_cgpa,
        "status": "Needs Improvement" if current_cgpa < cutoff else "Safe",
        "message": (
            f"You need at least a {required_gpa:.2f} GPA across your {cs} current credit hours "
            f"to keep your CGPA at or above {cutoff:.2f}."
        ),
    }


def get_affected_courses_on_drop(
    target_course_code: str,
    courses: List[Dict[str, Any]],
    prerequisites: List[Dict[str, Any]],
) -> Dict[str, Any]:
    start = str(target_course_code or "").strip().upper()
    if not start:
        return {"directDependents": [], "allAffected": [], "chains": []}

    course_lookup = {str(c["code"]).strip().upper(): c for c in courses}
    dependents_map: Dict[str, List[str]] = {}
    for edge in prerequisites:
        prereq = str(edge["prereqCode"]).strip().upper()
        course = str(edge["courseCode"]).strip().upper()
        dependents_map.setdefault(prereq, [])
        if course not in dependents_map[prereq]:
            dependents_map[prereq].append(course)

    direct_dependents = [
        {
            "code": code,
            "title": course_lookup.get(code, {}).get("title", code),
            "creditHours": course_lookup.get(code, {}).get("creditHours", 3),
            "depth": 1,
        }
        for code in dependents_map.get(start, [])
    ]

    visited = {start}
    queue = [{"code": start, "path": [start]}]
    all_affected = []
    chains = []

    while queue:
        current = queue.pop(0)
        for next_code in dependents_map.get(current["code"], []):
            next_path = [*current["path"], next_code]
            if next_code not in visited:
                visited.add(next_code)
                all_affected.append(
                    {
                        "code": next_code,
                        "title": course_lookup.get(next_code, {}).get("title", next_code),
                        "creditHours": course_lookup.get(next_code, {}).get("creditHours", 3),
                        "depth": len(next_path) - 1,
                        "via": current["code"],
                    }
                )
                chains.append(next_path)
                queue.append({"code": next_code, "path": next_path})

    return {"directDependents": direct_dependents, "allAffected": all_affected, "chains": chains}


def check_course_prerequisites(
    target_course_code: str,
    passed_course_codes: List[str],
    prerequisites: List[Dict[str, Any]],
) -> Dict[str, Any]:
    target = str(target_course_code or "").strip().upper()
    passed_set = {str(c).strip().upper() for c in passed_course_codes}
    required = [
        str(edge["prereqCode"]).strip().upper()
        for edge in prerequisites
        if str(edge["courseCode"]).strip().upper() == target
    ]
    missing = [p for p in required if p not in passed_set]
    return {"eligible": len(missing) == 0, "requiredPrereqs": required, "missingPrereqs": missing}


def predict_course_performance(
    assessments: List[Dict[str, Any]],
    untaken_assessments: Optional[List[Dict[str, Any]]] = None,
    attendance_pct: float = 100.0,
    prior_cgpa: Optional[float] = None,
    policy: Optional[Dict[str, Any]] = None,
    min_weight_threshold: float = 20.0,
) -> Dict[str, Any]:
    policy = policy or {"gradeScale": []}
    valid_taken = []
    for a in assessments:
        obtained = a.get("obtained")
        total = float(a.get("totalMarks") or 0)
        weight = float(a.get("weight") or 0)
        if obtained is not None and obtained != "" and total > 0 and weight > 0:
            pct = max(0.0, min(100.0, (float(obtained) / total) * 100.0))
            valid_taken.append({**a, "obtained": float(obtained), "totalMarks": total, "weight": weight, "pct": pct})

    if not valid_taken:
        return {
            "hasData": False,
            "assessedWeight": 0.0,
            "remainingWeight": 100.0,
            "weightedScoreSoFar": None,
            "predictedPct": None,
            "errorMarginPct": None,
            "predictedGrade": "Pending",
            "predictedGradePoints": None,
            "methodLabel": "Insufficient Data",
            "categoryAverages": {},
            "estimatedAssessments": [],
        }

    earned_weighted = 0.0
    assessed_weight = 0.0
    by_type: Dict[str, List[Dict[str, Any]]] = {}

    for a in valid_taken:
        earned_weighted += (a["pct"] / 100.0) * a["weight"]
        assessed_weight += a["weight"]
        by_type.setdefault(a["type"], []).append(a)

    weighted_score_so_far = round((earned_weighted / assessed_weight) * 100.0, 1)

    category_averages: Dict[str, float] = {}
    category_estimated_pct: Dict[str, float] = {}

    for type_name, items in by_type.items():
        avg_pct = sum(x["pct"] for x in items) / len(items)
        category_averages[type_name] = round(avg_pct, 1)
        if len(items) >= 2:
            trend_shift = (items[-1]["pct"] - items[0]["pct"]) * 0.35
            category_estimated_pct[type_name] = max(0.0, min(100.0, avg_pct + trend_shift))
        else:
            category_estimated_pct[type_name] = avg_pct

    overall_trend_shift = 0.0
    if len(valid_taken) >= 2:
        half = max(1, len(valid_taken) // 2)
        early_avg = sum(x["pct"] for x in valid_taken[:half]) / half
        recent_avg = sum(x["pct"] for x in valid_taken[-half:]) / half
        overall_trend_shift = max(-8.0, min(8.0, (recent_avg - early_avg) * 0.25))

    att_adj = -2.5 if attendance_pct < 75 else (1.0 if attendance_pct >= 90 else 0.0)
    cgpa_adj = 0.0
    if prior_cgpa and float(prior_cgpa) > 0:
        cgpa_adj = max(-3.0, min(3.0, (float(prior_cgpa) * 25.0 - weighted_score_so_far) * 0.08))

    projected_remaining_earned = 0.0
    explicit_untaken_weight = 0.0
    estimated_assessments = []

    for u in untaken_assessments or []:
        w = float(u.get("weight") or 0)
        tot = float(u.get("totalMarks") or 0)
        if w <= 0 or tot <= 0:
            continue
        t_name = u.get("type", "Quiz")
        base_est = category_estimated_pct.get(t_name, weighted_score_so_far + overall_trend_shift + att_adj)
        est_pct = round(max(0.0, min(100.0, base_est)), 1)
        est_marks = round((est_pct / 100.0) * tot, 1)
        projected_remaining_earned += (est_pct / 100.0) * w
        explicit_untaken_weight += w
        estimated_assessments.append(
            {
                **u,
                "estimatedPct": est_pct,
                "estimatedMarks": est_marks,
                "source": f"From {t_name} trend" if t_name in category_estimated_pct else "From overall standing",
            }
        )

    unallocated_weight = max(0.0, 100.0 - assessed_weight - explicit_untaken_weight)
    total_evaluated_weight = assessed_weight + explicit_untaken_weight + unallocated_weight

    if assessed_weight < min_weight_threshold and explicit_untaken_weight == 0:
        predicted_pct_raw = weighted_score_so_far
        method_label = "Baseline Weighted Projection"
    else:
        residual_pct = max(0.0, min(100.0, weighted_score_so_far + overall_trend_shift + att_adj + cgpa_adj))
        total_earned = earned_weighted + projected_remaining_earned + (residual_pct / 100.0) * unallocated_weight
        predicted_pct_raw = (total_earned / total_evaluated_weight) * 100.0 if total_evaluated_weight > 0 else weighted_score_so_far
        method_label = "Trend-Adjusted Projection"

    predicted_pct = round(max(0.0, min(100.0, predicted_pct_raw)), 1)
    error_margin_pct = 3.5 if assessed_weight >= 50 else (5.5 if assessed_weight >= min_weight_threshold else 8.0)
    converted = convert_pct_to_grade(predicted_pct, policy)

    return {
        "hasData": True,
        "assessedWeight": round(assessed_weight, 1),
        "remainingWeight": round(max(0.0, 100.0 - assessed_weight), 1),
        "weightedScoreSoFar": weighted_score_so_far,
        "predictedPct": predicted_pct,
        "errorMarginPct": error_margin_pct,
        "predictedRange": [round(max(0.0, predicted_pct - error_margin_pct), 1), round(min(100.0, predicted_pct + error_margin_pct), 1)],
        "predictedGrade": converted["grade"],
        "predictedGradePoints": converted["gradePoints"],
        "methodLabel": method_label,
        "categoryAverages": category_averages,
        "estimatedAssessments": estimated_assessments,
    }


def compute_required_remaining_score(
    weighted_score_so_far: Optional[float],
    assessed_weight: float,
    target_grade: str,
    policy: Dict[str, Any],
) -> Optional[Dict[str, Any]]:
    if weighted_score_so_far is None:
        return None
    target = str(target_grade or "").strip().upper()
    tier = next((g for g in get_sorted_grade_scale(policy) if str(g["grade"]).strip().upper() == target), None)
    if not tier:
        return None

    min_pct = float(tier["minPct"])
    remaining_weight = max(0.0, 100.0 - float(assessed_weight or 0))
    if remaining_weight <= 0:
        achieved = float(weighted_score_so_far) >= min_pct
        return {
            "targetPct": min_pct,
            "neededPct": None,
            "status": "Achieved" if achieved else "Missed",
            "message": f"All 100% assessed — you secured {tier['grade']}." if achieved else f"All 100% assessed — {tier['grade']} requires {min_pct}%.",
        }

    earned_points = (float(weighted_score_so_far) / 100.0) * float(assessed_weight)
    needed_in_remaining = round(((min_pct - earned_points) / remaining_weight) * 100.0, 1)

    if needed_in_remaining <= 0:
        return {
            "targetPct": min_pct,
            "neededPct": 0.0,
            "status": "Secured",
            "message": f"Already secured! Even 0% in the remaining {remaining_weight}% keeps you above {min_pct}%.",
        }
    if needed_in_remaining > 100:
        return {
            "targetPct": min_pct,
            "neededPct": needed_in_remaining,
            "status": "Not Achievable",
            "message": f"Needs {needed_in_remaining}% in the remaining {remaining_weight}% weight (above 100%).",
        }
    return {
        "targetPct": min_pct,
        "neededPct": needed_in_remaining,
        "status": "Achievable",
        "message": f"Score an average of {needed_in_remaining}% in the remaining {remaining_weight}% assessments to achieve {tier['grade']}.",
    }
