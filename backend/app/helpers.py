from typing import Any, Dict, List
from sqlalchemy.orm import Session
from app.models import GradeScale, PolicyConfig


def serialize_policy(policy: PolicyConfig, scale_rows: List[GradeScale]) -> Dict[str, Any]:
    return {
        "id": str(policy.policy_id),
        "name": policy.name,
        "isDefault": bool(policy.is_default),
        "classAttendanceThreshold": float(policy.class_attendance_threshold),
        "labAttendanceThreshold": float(policy.lab_attendance_threshold),
        "warningAbsencesMargin": int(policy.warning_absences_margin),
        "attendanceEditWindowDays": int(policy.attendance_edit_window_days),
        "probationCgpa": float(policy.probation_cgpa),
        "gradeScale": [
            {
                "minPct": float(s.min_pct),
                "grade": s.grade,
                "gradePoints": float(s.grade_points),
            }
            for s in sorted(scale_rows, key=lambda r: float(r.min_pct), reverse=True)
        ],
    }


def get_active_policy_record(db: Session) -> PolicyConfig:
    policy = db.query(PolicyConfig).filter(PolicyConfig.is_default.is_(True)).first()
    if not policy:
        policy = db.query(PolicyConfig).first()
    if not policy:
        raise RuntimeError("No policy_config rows found in database.")
    return policy


def get_active_policy_dict(db: Session) -> Dict[str, Any]:
    policy = get_active_policy_record(db)
    scales = db.query(GradeScale).filter(GradeScale.policy_id == policy.policy_id).all()
    return serialize_policy(policy, scales)
