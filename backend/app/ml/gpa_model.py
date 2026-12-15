"""
Runtime wrapper for the trained final-result model.

`apply_trained_model` upgrades the heuristic result from rules.py when:
  * the model file loads, and
  * the student has at least one quiz/assignment AND a mid-term mark.
Otherwise it returns the heuristic result unchanged, so the API never breaks.
"""
import logging
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd

from app.rules import convert_pct_to_grade

log = logging.getLogger(__name__)
MODEL_PATH = Path(__file__).resolve().parent / "artifacts" / "gpa_model.joblib"
MID_TYPES = {"mid-term", "mid", "midterm", "mid term"}
FINAL_TYPES = {"final", "final-term", "final exam"}


@lru_cache(maxsize=1)
def _load_bundle() -> Optional[Dict[str, Any]]:
    try:
        import joblib

        return joblib.load(MODEL_PATH)
    except Exception as exc:  # missing file, version mismatch, etc.
        log.warning("Trained GPA model unavailable (%s); using heuristic only.", exc)
        return None


def model_available() -> bool:
    return _load_bundle() is not None


def build_features(
    assessments: List[Dict[str, Any]], absences: int, failures: int
) -> Optional[Dict[str, float]]:
    early_w = early_pts = 0.0
    mid_pct: Optional[float] = None
    for a in assessments:
        total = float(a.get("totalMarks") or 0)
        if a.get("obtained") in (None, "") or total <= 0:
            continue
        pct = max(0.0, min(100.0, float(a["obtained"]) / total * 100.0))
        t = str(a.get("type", "")).strip().lower()
        if t in MID_TYPES:
            mid_pct = pct
        elif t in FINAL_TYPES:
            continue  # final already taken: nothing left to predict
        else:
            w = float(a.get("weight") or 0)
            early_w += w
            early_pts += pct * w
    if mid_pct is None or early_w <= 0:
        return None
    return {
        "early_pct": early_pts / early_w,
        "mid_pct": mid_pct,
        "absences": float(max(0, absences)),
        "failures": float(max(0, failures)),
    }


def apply_trained_model(
    pred: Dict[str, Any],
    assessments: List[Dict[str, Any]],
    absences: int,
    failures: int,
    policy: Dict[str, Any],
) -> Dict[str, Any]:
    bundle = _load_bundle()
    if not bundle or not pred.get("hasData"):
        return pred
    feats = build_features(assessments, absences, failures)
    if feats is None:
        return pred

    X = pd.DataFrame([feats])[bundle["features"]]
    raw = float(bundle["model"].predict(X)[0])
    pct = round(max(0.0, min(100.0, raw)), 1)
    lo = round(max(0.0, pct + bundle["interval_lo"]), 1)
    hi = round(min(100.0, pct + bundle["interval_hi"]), 1)
    graded = convert_pct_to_grade(pct, policy)

    return {
        **pred,
        "predictedPct": pct,
        "predictedRange": [lo, hi],
        "errorMarginPct": round((hi - lo) / 2, 1),
        "predictedGrade": graded["grade"],
        "predictedGradePoints": graded["gradePoints"],
        "methodLabel": "Trained model (Gradient Boosting) · 80% interval",
        "heuristic": {
            "predictedPct": pred.get("predictedPct"),
            "methodLabel": pred.get("methodLabel"),
        },
        "modelInputs": {k: round(v, 1) for k, v in feats.items()},
    }
