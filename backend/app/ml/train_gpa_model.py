"""
Train the AIMS final-result predictor.

Run from the backend folder:
    python -m app.ml.train_gpa_model

Data: UCI "Student Performance" (Cortez & Silva, 2008), mathematics course,
395 students. It is a PROXY dataset (Portuguese secondary school, 0-20 scale),
not COMSATS data. Real COMSATS records would be dropped in through the same
feature format and the model retrained with this same script.

Features (all computable from AIMS tables):
    early_pct  weighted % on quizzes/assignments so far   (dataset G1)
    mid_pct    % on the mid-term exam                      (dataset G2)
    absences   number of absent sessions                   (dataset absences)
    failures   number of previously failed courses         (dataset failures)
Target:
    final_pct  final result as a percentage                (dataset G3)

No leakage: every feature is known before the final exam, and the target (G3)
is never used as an input.
"""
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import KFold, cross_val_predict, train_test_split

HERE = Path(__file__).resolve().parent
DATA = HERE / "data" / "student-mat.csv"
OUT = HERE / "artifacts" / "gpa_model.joblib"
METRICS = HERE / "artifacts" / "gpa_model_metrics.json"
FEATURES = ["early_pct", "mid_pct", "absences", "failures"]
SEED = 42


def load_xy():
    df = pd.read_csv(DATA, sep=";")
    X = pd.DataFrame(
        {
            "early_pct": df.G1 / 20 * 100,
            "mid_pct": df.G2 / 20 * 100,
            "absences": df.absences,
            "failures": df.failures,
        }
    )[FEATURES]
    y = df.G3 / 20 * 100
    return X, y


def new_model():
    return GradientBoostingRegressor(
        n_estimators=200, max_depth=2, learning_rate=0.05, random_state=SEED
    )


def scores(truth, pred):
    return {
        "mae": round(float(mean_absolute_error(truth, pred)), 2),
        "rmse": round(float(mean_squared_error(truth, pred) ** 0.5), 2),
        "r2": round(float(r2_score(truth, pred)), 3),
    }


def main():
    X, y = load_xy()
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=SEED)

    model = new_model().fit(Xtr, ytr)
    holdout = scores(yte, model.predict(Xte))
    baseline_mid = scores(yte, Xte.mid_pct)

    kf = KFold(5, shuffle=True, random_state=SEED)
    cv_pred = cross_val_predict(new_model(), X, y, cv=kf)
    cv = scores(y, cv_pred)

    # Empirical 80% prediction interval from out-of-fold residuals
    resid = y.to_numpy() - cv_pred
    lo, hi = np.percentile(resid, [10, 90])

    # Final model uses all rows
    final = new_model().fit(X, y)
    bundle = {
        "model": final,
        "features": FEATURES,
        "interval_lo": float(lo),
        "interval_hi": float(hi),
        "sklearn_version": sklearn.__version__,
        "trained_on": "UCI Student Performance (math), n=%d" % len(X),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, OUT)

    report = {
        "n_rows": int(len(X)),
        "holdout_test": holdout,
        "holdout_baseline_final_equals_mid": baseline_mid,
        "cross_validation_5fold": cv,
        "interval_80pct": [round(float(lo), 1), round(float(hi), 1)],
        "feature_importance": dict(
            zip(FEATURES, [round(float(v), 3) for v in final.feature_importances_])
        ),
    }
    METRICS.write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    print("saved ->", OUT)


if __name__ == "__main__":
    main()
