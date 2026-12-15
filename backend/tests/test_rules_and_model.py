import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from app import rules
from app.ml import gpa_model

POLICY = {
    "gradeScale": [
        {"minPct": 85, "grade": "A", "gradePoints": 4.0},
        {"minPct": 71, "grade": "B", "gradePoints": 3.0},
        {"minPct": 50, "grade": "D", "gradePoints": 1.0},
        {"minPct": 0, "grade": "F", "gradePoints": 0.0},
    ]
}


# ---------- attendance ----------
def test_attendance_safe_when_no_sessions_held():
    r = rules.compute_attendance_status(0, 0, 32, 80)
    assert r["status"] == "Safe" and r["maxAbsent"] == 6  # 32 - ceil(25.6)=26


def test_attendance_short_when_over_limit():
    r = rules.compute_attendance_status(attended=20, held=30, planned=32, threshold=80)
    assert r["status"] == "Short"  # 10 absences > 6 allowed


def test_attendance_at_risk_when_no_absences_left():
    r = rules.compute_attendance_status(attended=24, held=30, planned=32, threshold=80)
    assert r["allowedAbsences"] == 0 and r["status"] == "At Risk"


# ---------- probation ----------
def test_probation_required_gpa_formula():
    # 60 credits at 1.5 CGPA (90 QP), 15 credits now, cutoff 2.0
    r = rules.compute_required_probation_gpa(90, 60, 15, 2.0, 4.0)
    assert r["requiredGpa"] == pytest.approx((2.0 * 75 - 90) / 15, abs=0.01)
    assert r["status"] == "Needs Improvement"


def test_probation_not_achievable():
    r = rules.compute_required_probation_gpa(40, 60, 3, 2.0, 4.0)
    assert r["status"] == "Not Achievable This Semester"


# ---------- prerequisites ----------
def test_drop_impact_follows_chain():
    courses = [{"code": c, "title": c, "creditHours": 3} for c in ("A", "B", "C")]
    edges = [{"courseCode": "B", "prereqCode": "A"}, {"courseCode": "C", "prereqCode": "B"}]
    r = rules.get_affected_courses_on_drop("A", courses, edges)
    assert [x["code"] for x in r["allAffected"]] == ["B", "C"]


def test_eligibility_reports_missing():
    edges = [{"courseCode": "B", "prereqCode": "A"}]
    assert rules.check_course_prerequisites("B", [], edges)["eligible"] is False
    assert rules.check_course_prerequisites("B", ["A"], edges)["eligible"] is True


# ---------- GPA ----------
def test_semester_gpa_weighted_by_credits():
    entries = [
        {"grade": "A", "creditHours": 3, "status": "completed"},
        {"grade": "D", "creditHours": 1, "status": "completed"},
    ]
    assert rules.compute_semester_gpa(entries, POLICY)["gpa"] == pytest.approx(3.25)


# ---------- trained model ----------
ASM = [
    {"type": "Quiz", "obtained": 15, "totalMarks": 20, "weight": 5},
    {"type": "Assignment", "obtained": 17, "totalMarks": 20, "weight": 10},
    {"type": "Mid-Term", "obtained": 20, "totalMarks": 25, "weight": 25},
]


def test_features_need_early_and_mid():
    assert gpa_model.build_features(ASM[:2], 0, 0) is None  # no mid-term yet
    assert gpa_model.build_features(ASM[2:], 0, 0) is None  # no early work
    f = gpa_model.build_features(ASM, 3, 1)
    assert f["mid_pct"] == 80.0 and f["absences"] == 3 and f["failures"] == 1


@pytest.mark.skipif(not gpa_model.model_available(), reason="model not trained")
def test_model_replaces_heuristic_and_keeps_it():
    base = rules.predict_course_performance(ASM, attendance_pct=90, policy=POLICY)
    out = gpa_model.apply_trained_model(base, ASM, absences=2, failures=0, policy=POLICY)
    assert out["methodLabel"].startswith("Trained model")
    assert 0 <= out["predictedRange"][0] <= out["predictedPct"] <= out["predictedRange"][1] <= 100
    assert out["heuristic"]["predictedPct"] == base["predictedPct"]


def test_more_absences_never_raise_prediction_a_lot():
    if not gpa_model.model_available():
        pytest.skip("model not trained")
    base = rules.predict_course_performance(ASM, attendance_pct=90, policy=POLICY)
    lo = gpa_model.apply_trained_model(base, ASM, absences=0, failures=0, policy=POLICY)
    hi = gpa_model.apply_trained_model(base, ASM, absences=20, failures=0, policy=POLICY)
    assert hi["predictedPct"] <= lo["predictedPct"] + 3


def test_falls_back_when_model_file_missing(monkeypatch):
    gpa_model._load_bundle.cache_clear()
    monkeypatch.setattr(gpa_model, "MODEL_PATH", Path("/nonexistent/model.joblib"))
    base = rules.predict_course_performance(ASM, attendance_pct=90, policy=POLICY)
    out = gpa_model.apply_trained_model(base, ASM, absences=2, failures=0, policy=POLICY)
    assert out is base  # unchanged heuristic result
    gpa_model._load_bundle.cache_clear()
