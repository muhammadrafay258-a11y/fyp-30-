from datetime import date, datetime, timezone
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.helpers import get_active_policy_dict
from app.models import (
    Assessment,
    AttendanceRecord,
    Course,
    Enrollment,
    Mark,
    Section,
    Student,
    Teacher,
    User,
)
from app.security import require_teacher

router = APIRouter(prefix="/api/teacher", tags=["Teacher"])


class SaveAttendanceRequest(BaseModel):
    sectionId: str
    sessionDate: str
    sessionType: str
    records: Dict[str, str]
    editingSessionId: Optional[str] = None


class SaveAssessmentRequest(BaseModel):
    sectionId: str
    assessmentId: Optional[str] = None
    type: str
    title: str
    totalMarks: float
    weight: float
    assessmentDate: str
    marksByStudent: Dict[str, float]


def _resolve_teacher(db: Session, current_user: dict) -> Optional[Teacher]:
    if current_user.get("teacherId"):
        t = db.query(Teacher).filter(Teacher.teacher_id == current_user["teacherId"]).first()
        if t:
            return t
    email = str(current_user.get("email") or current_user.get("identifier") or "").strip().lower()
    if email:
        u = db.query(User).filter(func.lower(User.email) == email).first()
        if u:
            t = db.query(Teacher).filter(Teacher.user_id == u.user_id).first()
            if t:
                return t
    return None


def _build_workspace(db: Session, teacher: Optional[Teacher]) -> dict:
    policy = get_active_policy_dict(db)
    if not teacher:
        return {"mode": "api", "policy": policy, "sections": [], "attendanceSessions": [], "assessments": []}

    teacher_user = db.query(User).filter(User.user_id == teacher.user_id).first()
    sec_rows = (
        db.query(Section, Course)
        .join(Course, Section.course_id == Course.course_id)
        .filter(Section.teacher_id == teacher.teacher_id)
        .order_by(Course.code, Section.section_name)
        .all()
    )

    sections = []
    section_ids = []
    enrollment_to_student = {}

    for sec, course in sec_rows:
        section_ids.append(sec.section_id)
        enr_rows = (
            db.query(Enrollment, Student, User)
            .join(Student, Enrollment.student_id == Student.student_id)
            .join(User, Student.user_id == User.user_id)
            .filter(Enrollment.section_id == sec.section_id, Enrollment.status != "dropped")
            .order_by(Student.reg_no)
            .all()
        )
        students = []
        for enr, st, u in enr_rows:
            enrollment_to_student[enr.enrollment_id] = str(st.student_id)
            students.append(
                {
                    "id": str(st.student_id),
                    "regNo": st.reg_no,
                    "name": u.name,
                    "email": u.email,
                }
            )
        sections.append(
            {
                "id": str(sec.section_id),
                "courseCode": course.code,
                "courseTitle": course.title,
                "sectionName": sec.section_name,
                "term": sec.term,
                "teacherName": teacher_user.name if teacher_user else "Teacher",
                "creditHours": int(course.credit_hours),
                "hasLab": bool(course.has_lab),
                "plannedSessions": int(sec.planned_sessions),
                "students": students,
            }
        )

    # Group attendance_records by (section_id, session_date, session_type)
    sessions_map: Dict[tuple, dict] = {}
    if section_ids:
        att_rows = (
            db.query(AttendanceRecord, Enrollment)
            .join(Enrollment, AttendanceRecord.enrollment_id == Enrollment.enrollment_id)
            .filter(Enrollment.section_id.in_(section_ids))
            .all()
        )
        for att, enr in att_rows:
            key = (str(enr.section_id), att.session_date.isoformat(), att.session_type)
            if key not in sessions_map:
                sessions_map[key] = {
                    "id": f"{enr.section_id}__{att.session_date.isoformat()}__{att.session_type}",
                    "sectionId": str(enr.section_id),
                    "sessionDate": att.session_date.isoformat(),
                    "sessionType": att.session_type,
                    "enteredBy": att.entered_by,
                    "updatedAt": att.updated_at.isoformat() if att.updated_at else "",
                    "records": {},
                }
            stu_id = enrollment_to_student.get(enr.enrollment_id)
            if stu_id:
                sessions_map[key]["records"][stu_id] = att.status

    attendance_sessions = sorted(
        sessions_map.values(), key=lambda s: s["sessionDate"], reverse=True
    )

    # Assessments & marks
    assessments_list = []
    if section_ids:
        asm_rows = (
            db.query(Assessment)
            .filter(Assessment.section_id.in_(section_ids))
            .order_by(Assessment.assessment_date.desc())
            .all()
        )
        for asm in asm_rows:
            mark_rows = db.query(Mark).filter(Mark.assessment_id == asm.assessment_id).all()
            marks_dict = {}
            for m in mark_rows:
                stu_id = enrollment_to_student.get(m.enrollment_id)
                if stu_id:
                    marks_dict[stu_id] = float(m.obtained)
            assessments_list.append(
                {
                    "id": str(asm.assessment_id),
                    "sectionId": str(asm.section_id),
                    "type": asm.type,
                    "title": asm.title,
                    "totalMarks": float(asm.total_marks),
                    "weight": float(asm.weight),
                    "assessmentDate": asm.assessment_date.isoformat(),
                    "enteredBy": asm.entered_by,
                    "updatedAt": asm.updated_at.isoformat() if asm.updated_at else "",
                    "marks": marks_dict,
                }
            )

    return {
        "mode": "api",
        "policy": policy,
        "sections": sections,
        "attendanceSessions": attendance_sessions,
        "assessments": assessments_list,
    }


@router.get("/workspace")
def get_teacher_workspace(
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_teacher),
):
    teacher = _resolve_teacher(db, current_user)
    return _build_workspace(db, teacher)


@router.post("/attendance")
def save_attendance(
    payload: SaveAttendanceRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_teacher),
):
    teacher = _resolve_teacher(db, current_user)
    section = db.query(Section).filter(Section.section_id == payload.sectionId).first()
    if not section:
        raise HTTPException(status_code=404, detail="Section not found.")
    if teacher and section.teacher_id != teacher.teacher_id:
        raise HTTPException(status_code=403, detail="You are not assigned to this section.")

    try:
        parsed_date = date.fromisoformat(payload.sessionDate)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid session date format.")

    if payload.sessionType not in ("Class", "Lab"):
        raise HTTPException(status_code=400, detail="Session type must be Class or Lab.")

    policy = get_active_policy_dict(db)
    window_days = int(policy["attendanceEditWindowDays"])
    days_ago = (date.today() - parsed_date).days
    if payload.editingSessionId and days_ago > window_days:
        raise HTTPException(
            status_code=400,
            detail=f"Attendance edits are locked after {window_days} days per active policy.",
        )

    enrollments = (
        db.query(Enrollment)
        .filter(Enrollment.section_id == section.section_id, Enrollment.status != "dropped")
        .all()
    )
    enr_ids = [e.enrollment_id for e in enrollments]
    enr_by_student = {str(e.student_id): e for e in enrollments}

    existing_records = (
        db.query(AttendanceRecord)
        .filter(
            AttendanceRecord.enrollment_id.in_(enr_ids),
            AttendanceRecord.session_date == parsed_date,
            AttendanceRecord.session_type == payload.sessionType,
        )
        .all()
    )

    if existing_records and not payload.editingSessionId:
        raise HTTPException(
            status_code=409,
            detail=f"Attendance for {payload.sessionDate} ({payload.sessionType}) already exists.",
        )

    entered_by = current_user.get("name", "Teacher")
    now_ts = datetime.now(timezone.utc)
    existing_by_enr = {r.enrollment_id: r for r in existing_records}

    for stu_id, status_val in payload.records.items():
        if status_val not in ("Present", "Absent"):
            continue
        enr = enr_by_student.get(stu_id)
        if not enr:
            continue
        if enr.enrollment_id in existing_by_enr:
            rec = existing_by_enr[enr.enrollment_id]
            rec.status = status_val
            rec.entered_by = entered_by
            rec.updated_at = now_ts
        else:
            db.add(
                AttendanceRecord(
                    enrollment_id=enr.enrollment_id,
                    session_date=parsed_date,
                    session_type=payload.sessionType,
                    status=status_val,
                    entered_by=entered_by,
                    updated_at=now_ts,
                )
            )

    db.commit()
    return _build_workspace(db, teacher)


@router.post("/assessments")
def save_assessment(
    payload: SaveAssessmentRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_teacher),
):
    teacher = _resolve_teacher(db, current_user)
    section = db.query(Section).filter(Section.section_id == payload.sectionId).first()
    if not section:
        raise HTTPException(status_code=404, detail="Section not found.")
    if teacher and section.teacher_id != teacher.teacher_id:
        raise HTTPException(status_code=403, detail="You are not assigned to this section.")

    clean_title = payload.title.strip()
    if not clean_title:
        raise HTTPException(status_code=400, detail="Assessment title is required.")
    if payload.totalMarks <= 0:
        raise HTTPException(status_code=400, detail="Total marks must be greater than 0.")
    if payload.weight <= 0 or payload.weight > 100:
        raise HTTPException(status_code=400, detail="Weightage must be between 0.1% and 100%.")

    other_weight = sum(
        float(a.weight)
        for a in db.query(Assessment).filter(Assessment.section_id == section.section_id).all()
        if str(a.assessment_id) != str(payload.assessmentId or "")
    )
    if other_weight + payload.weight > 100:
        remaining = max(0.0, 100.0 - other_weight)
        raise HTTPException(
            status_code=400,
            detail=f"Total assessment weight cannot exceed 100%. Remaining available weight: {remaining}%.",
        )

    enrollments = (
        db.query(Enrollment)
        .filter(Enrollment.section_id == section.section_id, Enrollment.status != "dropped")
        .all()
    )
    enr_by_student = {str(e.student_id): e for e in enrollments}

    for stu_id, enr in enr_by_student.items():
        if stu_id not in payload.marksByStudent:
            raise HTTPException(status_code=400, detail="Please enter marks for every enrolled student.")
        val = float(payload.marksByStudent[stu_id])
        if val < 0 or val > payload.totalMarks:
            raise HTTPException(
                status_code=400,
                detail=f"Marks must be between 0 and {payload.totalMarks}.",
            )

    try:
        asm_date = date.fromisoformat(payload.assessmentDate)
    except ValueError:
        asm_date = date.today()

    entered_by = current_user.get("name", "Teacher")
    now_ts = datetime.now(timezone.utc)

    if payload.assessmentId:
        asm = db.query(Assessment).filter(Assessment.assessment_id == payload.assessmentId).first()
        if not asm:
            raise HTTPException(status_code=404, detail="Assessment not found.")
        asm.type = payload.type
        asm.title = clean_title
        asm.total_marks = payload.totalMarks
        asm.weight = payload.weight
        asm.assessment_date = asm_date
        asm.entered_by = entered_by
        asm.updated_at = now_ts
    else:
        asm = Assessment(
            section_id=section.section_id,
            type=payload.type,
            title=clean_title,
            total_marks=payload.totalMarks,
            weight=payload.weight,
            assessment_date=asm_date,
            entered_by=entered_by,
            updated_at=now_ts,
        )
        db.add(asm)
        db.flush()

    existing_marks = {
        m.enrollment_id: m for m in db.query(Mark).filter(Mark.assessment_id == asm.assessment_id).all()
    }
    for stu_id, enr in enr_by_student.items():
        val = float(payload.marksByStudent[stu_id])
        if enr.enrollment_id in existing_marks:
            m = existing_marks[enr.enrollment_id]
            m.obtained = val
            m.entered_by = entered_by
            m.updated_at = now_ts
        else:
            db.add(
                Mark(
                    assessment_id=asm.assessment_id,
                    enrollment_id=enr.enrollment_id,
                    obtained=val,
                    entered_by=entered_by,
                    updated_at=now_ts,
                )
            )

    db.commit()
    return _build_workspace(db, teacher)
