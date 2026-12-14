import csv
import io
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.helpers import get_active_policy_dict, serialize_policy
from app.models import (
    Assessment,
    AttendanceRecord,
    Course,
    Enrollment,
    GradeScale,
    ImportHistory,
    Mark,
    PastResult,
    PolicyConfig,
    PolicyLog,
    Prerequisite,
    Section,
    Student,
    Teacher,
    User,
)
from app.rules import (
    compute_attendance_status,
    compute_cgpa,
    compute_required_probation_gpa,
    compute_semester_gpa,
    convert_pct_to_grade,
    get_max_grade_points,
)
from app.security import get_clerk_client, hash_password, require_admin
from app.seed import reset_seed_data

router = APIRouter(prefix="/api/admin", tags=["Admin"])

CSV_SCHEMAS = {
    "students": {
        "label": "Students",
        "requiredHeaders": ["reg_no", "name", "email", "program", "semester"],
        "sampleCsv": (
            "reg_no,name,email,program,semester\n"
            "CIIT/FA24-BSE-088/WAH,Zara Tariq,zara@cuiwah.edu.pk,BS Software Engineering,4\n"
            "CIIT/FA24-BSE-091/WAH,Usman Ali,usman@cuiwah.edu.pk,BS Software Engineering,4"
        ),
    },
    "courses": {
        "label": "Courses",
        "requiredHeaders": ["code", "title", "credit_hours", "has_lab"],
        "sampleCsv": (
            "code,title,credit_hours,has_lab\n"
            "CSC350,Operating Systems,4,true\n"
            "SEN320,Software Quality Engineering,3,false"
        ),
    },
    "sections": {
        "label": "Sections",
        "requiredHeaders": ["course_code", "section_name", "term", "teacher_name", "planned_sessions"],
        "sampleCsv": (
            "course_code,section_name,term,teacher_name,planned_sessions\n"
            "CSC271,BSE-5A,Fall 2026,Laraib Saeed,24\n"
            "CSC312,BSE-6A,Fall 2026,Laraib Saeed,20"
        ),
    },
    "enrollments": {
        "label": "Enrollments",
        "requiredHeaders": ["reg_no", "course_code", "section_name", "term", "status"],
        "sampleCsv": (
            "reg_no,course_code,section_name,term,status\n"
            "CIIT/FA23-BSE-048/WAH,CSC271,BSE-5A,Fall 2026,enrolled\n"
            "CIIT/FA23-BSE-075/WAH,CSC271,BSE-5A,Fall 2026,enrolled"
        ),
    },
    "past_results": {
        "label": "Past Completed Results",
        "requiredHeaders": ["reg_no", "term", "course_code", "grade", "status"],
        "sampleCsv": (
            "reg_no,term,course_code,grade,status\n"
            "CIIT/FA23-BSE-048/WAH,Fall 2025,SEN210,A,completed\n"
            "CIIT/FA24-BSE-027/WAH,Fall 2025,CSC241,D+,completed"
        ),
    },
}


class GradeScaleRow(BaseModel):
    minPct: float
    grade: str
    gradePoints: float


class PolicyUpdateRequest(BaseModel):
    id: str
    name: str
    classAttendanceThreshold: float
    labAttendanceThreshold: float
    warningAbsencesMargin: int
    attendanceEditWindowDays: int
    probationCgpa: float
    gradeScale: List[GradeScaleRow]


class CreatePresetRequest(BaseModel):
    name: str
    basePolicy: PolicyUpdateRequest


class PrerequisiteRequest(BaseModel):
    courseCode: str
    prereqCode: str


class CreateTeacherRequest(BaseModel):
    name: str
    email: str
    department: str
    password: str
    sectionIds: List[str] = []


class ResetPasswordRequest(BaseModel):
    newPassword: str


class AssignTeacherRequest(BaseModel):
    teacherId: str


class CsvValidateRequest(BaseModel):
    dataType: str
    csvText: str


class CsvCommitRequest(BaseModel):
    dataType: str
    fileName: str
    rows: List[Dict[str, Any]]


def _build_admin_overview(db: Session) -> dict:
    all_policies = db.query(PolicyConfig).order_by(PolicyConfig.name).all()
    all_scales = db.query(GradeScale).all()
    scales_by_pol: Dict[Any, List[GradeScale]] = {}
    for s in all_scales:
        scales_by_pol.setdefault(s.policy_id, []).append(s)

    policies = [serialize_policy(p, scales_by_pol.get(p.policy_id, [])) for p in all_policies]
    active_policy = get_active_policy_dict(db)

    courses_rows = db.query(Course).order_by(Course.code).all()
    courses = [
        {
            "id": str(c.course_id),
            "code": c.code,
            "title": c.title,
            "creditHours": int(c.credit_hours),
            "hasLab": bool(c.has_lab),
        }
        for c in courses_rows
    ]
    course_by_id = {c.course_id: c for c in courses_rows}

    prereqs = [
        {
            "id": str(p.prereq_rule_id),
            "courseCode": course_by_id[p.course_id].code,
            "prereqCode": course_by_id[p.prereq_course_id].code,
        }
        for p in db.query(Prerequisite).all()
        if p.course_id in course_by_id and p.prereq_course_id in course_by_id
    ]

    users_rows = db.query(User).order_by(User.created_at.desc()).all()
    user_by_id = {u.user_id: u for u in users_rows}

    teachers_rows = db.query(Teacher).all()
    teacher_by_id = {t.teacher_id: t for t in teachers_rows}
    teachers = [
        {
            "id": str(t.teacher_id),
            "userId": str(t.user_id),
            "name": user_by_id[t.user_id].name if t.user_id in user_by_id else "",
            "email": user_by_id[t.user_id].email if t.user_id in user_by_id else "",
            "department": t.department,
        }
        for t in teachers_rows
    ]

    users = [
        {
            "id": str(u.user_id),
            "clerkId": u.clerk_id,
            "name": u.name,
            "email": u.email,
            "regNo": u.reg_no,
            "role": u.role,
            "isActive": bool(u.is_active),
            "createdAt": u.created_at.isoformat() if u.created_at else "",
        }
        for u in users_rows
    ]

    sec_rows = db.query(Section).all()
    sections = []
    sec_by_id = {}
    for sec in sec_rows:
        c = course_by_id.get(sec.course_id)
        t = teacher_by_id.get(sec.teacher_id)
        tu = user_by_id.get(t.user_id) if t else None
        sec_dict = {
            "id": str(sec.section_id),
            "courseCode": c.code if c else "",
            "courseTitle": c.title if c else "",
            "sectionName": sec.section_name,
            "term": sec.term,
            "teacherId": str(sec.teacher_id),
            "teacherName": tu.name if tu else "",
            "plannedSessions": int(sec.planned_sessions),
        }
        sections.append(sec_dict)
        sec_by_id[sec.section_id] = sec_dict

    # Enriched Student Directory + Department & Class Counts
    students_rows = db.query(Student).order_by(Student.reg_no).all()
    dept_counts: Dict[str, int] = {}
    class_counts: Dict[str, int] = {}
    student_directory = []

    for st in students_rows:
        u = user_by_id.get(st.user_id)
        dept = st.department or "General"
        cls_name = st.class_name or f"Sem-{st.semester}"
        dept_counts[dept] = dept_counts.get(dept, 0) + 1
        class_counts[cls_name] = class_counts.get(cls_name, 0) + 1

        enr_rows = (
            db.query(Enrollment)
            .filter(Enrollment.student_id == st.student_id, Enrollment.status == "enrolled")
            .all()
        )
        held_total = 0
        attended_total = 0
        has_short_or_risk = False
        course_details = []

        for enr in enr_rows:
            sec_obj = db.query(Section).filter(Section.section_id == enr.section_id).first()
            c_obj = course_by_id.get(sec_obj.course_id) if sec_obj else None
            if not sec_obj or not c_obj:
                continue

            att_rows = db.query(AttendanceRecord).filter(AttendanceRecord.enrollment_id == enr.enrollment_id).all()
            held = len(att_rows)
            attended = sum(1 for a in att_rows if a.status == "Present")
            held_total += held
            attended_total += attended

            att_res = compute_attendance_status(
                attended=attended,
                held=held,
                planned=int(sec_obj.planned_sessions),
                threshold=float(active_policy["classAttendanceThreshold"]),
                warning_margin=int(active_policy["warningAbsencesMargin"]),
            )
            if att_res["status"] in ("Short", "At Risk"):
                has_short_or_risk = True

            asm_rows = db.query(Assessment).filter(Assessment.section_id == sec_obj.section_id).all()
            mark_rows = db.query(Mark).filter(Mark.enrollment_id == enr.enrollment_id).all()
            marks_map = {m.assessment_id: float(m.obtained) for m in mark_rows}
            earned_w = 0.0
            assessed_w = 0.0
            for asm in asm_rows:
                if asm.assessment_id in marks_map and float(asm.total_marks) > 0:
                    earned_w += (marks_map[asm.assessment_id] / float(asm.total_marks)) * float(asm.weight)
                    assessed_w += float(asm.weight)

            pct = round((earned_w / assessed_w) * 100.0, 1) if assessed_w > 0 else None
            conv = convert_pct_to_grade(pct, active_policy) if pct is not None else {"grade": "Pending", "gradePoints": None}

            course_details.append(
                {
                    "courseCode": c_obj.code,
                    "courseTitle": c_obj.title,
                    "sectionName": sec_obj.section_name,
                    "creditHours": int(c_obj.credit_hours),
                    "attendancePct": att_res["pct"],
                    "attendanceStatus": att_res["status"],
                    "allowedAbsences": att_res["allowedAbsences"],
                    "marksPct": pct,
                    "grade": conv["grade"],
                    "gradePoints": conv["gradePoints"],
                    "status": "completed" if pct is not None else "incomplete",
                }
            )

        avg_att = round((attended_total / held_total) * 100.0, 1) if held_total > 0 else 100.0
        sem_gpa = compute_semester_gpa(course_details, active_policy)

        past_rows = (
            db.query(PastResult, Course)
            .join(Course, PastResult.course_id == Course.course_id)
            .filter(PastResult.student_id == st.student_id)
            .all()
        )
        past_list = [
            {
                "id": str(pr.result_id),
                "term": pr.term,
                "courseCode": c.code,
                "courseTitle": c.title,
                "creditHours": int(c.credit_hours),
                "grade": pr.grade,
                "status": pr.status,
            }
            for pr, c in past_rows
        ]
        past_cgpa = compute_cgpa(past_list, active_policy)
        curr_credits = sum(c["creditHours"] for c in course_details)
        prob = compute_required_probation_gpa(
            quality_points_so_far=past_cgpa["totalQualityPoints"],
            credits_so_far=past_cgpa["totalCredits"],
            current_semester_credits=curr_credits,
            probation_cutoff=float(active_policy["probationCgpa"]),
            max_grade_points=get_max_grade_points(active_policy),
        )

        student_directory.append(
            {
                "id": str(st.student_id),
                "regNo": st.reg_no,
                "name": u.name if u else st.reg_no,
                "email": u.email if u else "",
                "department": dept,
                "program": st.program,
                "className": cls_name,
                "semester": int(st.semester),
                "enrolledCount": len(course_details),
                "courseDetails": course_details,
                "avgAttendancePct": avg_att,
                "hasShortOrRisk": has_short_or_risk,
                "semesterGpa": sem_gpa["gpa"],
                "priorCgpa": past_cgpa["gpa"],
                "probationStatus": prob["status"],
                "requiredGpa": prob["requiredGpa"],
                "pastResults": past_list,
            }
        )

    departments = []
    for name in sorted(dept_counts.keys()):
        cls_in_dept = sorted({s["className"] for s in student_directory if s["department"] == name})
        departments.append(
            {
                "name": name,
                "studentCount": dept_counts[name],
                "classCount": len(cls_in_dept),
                "classes": cls_in_dept,
            }
        )

    classes = []
    for name in sorted(class_counts.keys()):
        sample = next((s for s in student_directory if s["className"] == name), None)
        classes.append(
            {
                "name": name,
                "department": sample["department"] if sample else "General",
                "semester": sample["semester"] if sample else 1,
                "studentCount": class_counts[name],
            }
        )

    logs = [
        {
            "id": str(l.log_id),
            "changedBy": l.changed_by,
            "field": l.field,
            "oldValue": l.old_value,
            "newValue": l.new_value,
            "changedAt": l.changed_at.isoformat() if l.changed_at else "",
        }
        for l in db.query(PolicyLog).order_by(PolicyLog.changed_at.desc()).limit(30).all()
    ]

    imports = [
        {
            "id": str(i.import_id),
            "dataType": i.data_type,
            "fileName": i.file_name,
            "importedBy": i.imported_by,
            "rowsOk": i.rows_ok,
            "rowsFailed": i.rows_failed,
            "importedAt": i.imported_at.isoformat() if i.imported_at else "",
        }
        for i in db.query(ImportHistory).order_by(ImportHistory.imported_at.desc()).limit(30).all()
    ]

    return {
        "activePolicyId": active_policy["id"],
        "policies": policies,
        "policyLogs": logs,
        "courses": courses,
        "prerequisites": prereqs,
        "students": student_directory,
        "departments": departments,
        "classes": classes,
        "teachers": teachers,
        "users": users,
        "sections": sections,
        "importHistory": imports,
        "csvSchemas": CSV_SCHEMAS,
    }


@router.get("/overview")
def get_overview(
    db: Session = Depends(get_db),
    _admin: dict = Depends(require_admin),
):
    return _build_admin_overview(db)


@router.get("/users")
def list_admin_users(
    db: Session = Depends(get_db),
    _admin: dict = Depends(require_admin),
):
    rows = db.query(User).order_by(User.created_at.desc()).all()
    return {
        "users": [
            {
                "id": str(u.user_id),
                "clerkId": u.clerk_id,
                "name": u.name,
                "email": u.email,
                "regNo": u.reg_no,
                "role": u.role,
                "isActive": bool(u.is_active),
                "createdAt": u.created_at.isoformat() if u.created_at else "",
            }
            for u in rows
        ]
    }


class LinkClerkRequest(BaseModel):
    clerkId: str


@router.patch("/users/{user_id}/link-clerk")
def link_clerk_user(
    user_id: str,
    payload: LinkClerkRequest,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    clerk_id = payload.clerkId.strip()
    if not clerk_id:
        raise HTTPException(status_code=400, detail="clerkId is required.")
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    conflict = db.query(User).filter(User.clerk_id == clerk_id, User.user_id != user.user_id).first()
    if conflict:
        raise HTTPException(status_code=409, detail="This Clerk ID is already linked to another user.")
    user.clerk_id = clerk_id
    db.add(
        PolicyLog(
            changed_by=admin.get("name", "AIMS Administrator"),
            field=f"Clerk Linked · {user.name}",
            old_value="-",
            new_value=clerk_id,
        )
    )
    db.commit()
    return _build_admin_overview(db)


@router.put("/policy")
def save_policy(
    payload: PolicyUpdateRequest,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    if not (1 <= payload.classAttendanceThreshold <= 100 and 1 <= payload.labAttendanceThreshold <= 100):
        raise HTTPException(status_code=400, detail="Attendance thresholds must be between 1% and 100%.")
    if not (0 <= payload.probationCgpa <= 4):
        raise HTTPException(status_code=400, detail="Probation CGPA cutoff must be between 0.00 and 4.00.")
    if not payload.gradeScale:
        raise HTTPException(status_code=400, detail="Grading scale cannot be empty.")

    seen_grades = set()
    seen_pcts = set()
    for row in payload.gradeScale:
        lbl = row.grade.strip().upper()
        if not lbl or lbl in seen_grades:
            raise HTTPException(status_code=400, detail=f"Invalid or duplicate grade '{row.grade}'.")
        if row.minPct in seen_pcts or not (0 <= row.minPct <= 100):
            raise HTTPException(status_code=400, detail=f"Invalid or overlapping min percentage {row.minPct}%.")
        if not (0 <= row.gradePoints <= 4):
            raise HTTPException(status_code=400, detail=f"Invalid grade points for {row.grade}.")
        seen_grades.add(lbl)
        seen_pcts.add(row.minPct)

    policy = db.query(PolicyConfig).filter(PolicyConfig.policy_id == payload.id).first()
    if not policy:
        raise HTTPException(status_code=404, detail="Policy preset not found.")

    admin_name = admin.get("name", "AIMS Administrator")
    tracked = [
        ("Class Attendance %", float(policy.class_attendance_threshold), payload.classAttendanceThreshold),
        ("Lab Attendance %", float(policy.lab_attendance_threshold), payload.labAttendanceThreshold),
        ("Warning Absences Margin", int(policy.warning_absences_margin), payload.warningAbsencesMargin),
        ("Attendance Edit Window", int(policy.attendance_edit_window_days), payload.attendanceEditWindowDays),
        ("Probation CGPA Cutoff", float(policy.probation_cgpa), payload.probationCgpa),
    ]
    for label, old_v, new_v in tracked:
        if old_v != new_v:
            db.add(
                PolicyLog(
                    changed_by=admin_name,
                    field=f"{policy.name} · {label}",
                    old_value=str(old_v),
                    new_value=str(new_v),
                )
            )

    policy.class_attendance_threshold = payload.classAttendanceThreshold
    policy.lab_attendance_threshold = payload.labAttendanceThreshold
    policy.warning_absences_margin = payload.warningAbsencesMargin
    policy.attendance_edit_window_days = payload.attendanceEditWindowDays
    policy.probation_cgpa = payload.probationCgpa

    # Make edited policy active
    db.query(PolicyConfig).update({PolicyConfig.is_default: False})
    policy.is_default = True

    # Replace grade scale rows
    db.query(GradeScale).filter(GradeScale.policy_id == policy.policy_id).delete()
    for row in payload.gradeScale:
        db.add(
            GradeScale(
                policy_id=policy.policy_id,
                min_pct=row.minPct,
                grade=row.grade.strip(),
                grade_points=row.gradePoints,
            )
        )

    db.commit()
    return _build_admin_overview(db)


@router.post("/policy/activate/{policy_id}")
def activate_policy(
    policy_id: str,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    target = db.query(PolicyConfig).filter(PolicyConfig.policy_id == policy_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Preset not found.")
    prev = db.query(PolicyConfig).filter(PolicyConfig.is_default.is_(True)).first()
    db.query(PolicyConfig).update({PolicyConfig.is_default: False})
    target.is_default = True
    if not prev or prev.policy_id != target.policy_id:
        db.add(
            PolicyLog(
                changed_by=admin.get("name", "AIMS Administrator"),
                field="Active Policy Preset",
                old_value=prev.name if prev else "-",
                new_value=target.name,
            )
        )
    db.commit()
    return _build_admin_overview(db)


@router.post("/policy/presets")
def create_preset(
    payload: CreatePresetRequest,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Preset name is required.")

    db.query(PolicyConfig).update({PolicyConfig.is_default: False})
    new_pol = PolicyConfig(
        name=clean_name,
        class_attendance_threshold=payload.basePolicy.classAttendanceThreshold,
        lab_attendance_threshold=payload.basePolicy.labAttendanceThreshold,
        warning_absences_margin=payload.basePolicy.warningAbsencesMargin,
        attendance_edit_window_days=payload.basePolicy.attendanceEditWindowDays,
        probation_cgpa=payload.basePolicy.probationCgpa,
        is_default=True,
    )
    db.add(new_pol)
    db.flush()

    for row in payload.basePolicy.gradeScale:
        db.add(
            GradeScale(
                policy_id=new_pol.policy_id,
                min_pct=row.minPct,
                grade=row.grade.strip(),
                grade_points=row.gradePoints,
            )
        )

    db.add(
        PolicyLog(
            changed_by=admin.get("name", "AIMS Administrator"),
            field="Created Policy Preset",
            old_value="-",
            new_value=clean_name,
        )
    )
    db.commit()
    return _build_admin_overview(db)


@router.post("/prerequisites")
def add_prerequisite(
    payload: PrerequisiteRequest,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    c_code = payload.courseCode.strip().upper()
    p_code = payload.prereqCode.strip().upper()
    if c_code == p_code:
        raise HTTPException(status_code=400, detail="A course cannot be its own prerequisite.")

    course = db.query(Course).filter(Course.code == c_code).first()
    prereq = db.query(Course).filter(Course.code == p_code).first()
    if not course or not prereq:
        raise HTTPException(status_code=404, detail="Selected course not found.")

    exists = (
        db.query(Prerequisite)
        .filter(Prerequisite.course_id == course.course_id, Prerequisite.prereq_course_id == prereq.course_id)
        .first()
    )
    if exists:
        raise HTTPException(status_code=409, detail=f"{p_code} is already a prerequisite for {c_code}.")

    # Cycle detection
    all_edges = db.query(Prerequisite).all()
    queue = [prereq.course_id]
    visited = set()
    while queue:
        curr = queue.pop(0)
        if curr == course.course_id:
            raise HTTPException(status_code=400, detail=f"Adding {p_code} -> {c_code} creates a circular loop.")
        if curr in visited:
            continue
        visited.add(curr)
        for e in all_edges:
            if e.course_id == curr:
                queue.append(e.prereq_course_id)

    db.add(Prerequisite(course_id=course.course_id, prereq_course_id=prereq.course_id))
    db.add(
        PolicyLog(
            changed_by=admin.get("name", "AIMS Administrator"),
            field="Prerequisite Added",
            old_value="-",
            new_value=f"{c_code} requires {p_code}",
        )
    )
    db.commit()
    return _build_admin_overview(db)


@router.delete("/prerequisites/{rule_id}")
def delete_prerequisite(
    rule_id: str,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    rule = db.query(Prerequisite).filter(Prerequisite.prereq_rule_id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Prerequisite rule not found.")
    c = db.query(Course).filter(Course.course_id == rule.course_id).first()
    p = db.query(Course).filter(Course.course_id == rule.prereq_course_id).first()
    db.delete(rule)
    db.add(
        PolicyLog(
            changed_by=admin.get("name", "AIMS Administrator"),
            field="Prerequisite Removed",
            old_value=f"{c.code if c else ''} requires {p.code if p else ''}",
            new_value="-",
        )
    )
    db.commit()
    return _build_admin_overview(db)


@router.post("/teachers")
def create_teacher(
    payload: CreateTeacherRequest,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    clean_name = payload.name.strip()
    clean_email = payload.email.strip().lower()
    clean_dept = payload.department.strip() or "Computer Science"

    if not clean_name:
        raise HTTPException(status_code=400, detail="Teacher name is required.")
    if "@" not in clean_email:
        raise HTTPException(status_code=400, detail="A valid email address is required.")
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")

    if db.query(User).filter(func.lower(User.email) == clean_email).first():
        raise HTTPException(status_code=409, detail=f"An account for '{clean_email}' already exists.")

    # Create or locate Clerk user so the newly assigned teacher can sign in via Clerk immediately
    clerk_id = None
    try:
        client = get_clerk_client()
        existing_clerk = client.users.list(request={"email_address": [clean_email]})
        if existing_clerk:
            clerk_id = existing_clerk[0].id
        else:
            name_parts = clean_name.split(" ", 1)
            created_clerk = client.users.create(
                first_name=name_parts[0],
                last_name=name_parts[1] if len(name_parts) > 1 else "",
                email_address=[clean_email],
                password=payload.password,
                skip_password_checks=True,
                bypass_client_trust=True,
            )
            clerk_id = created_clerk.id
    except Exception:
        clerk_id = None

    new_user = User(
        clerk_id=clerk_id,
        name=clean_name,
        email=clean_email,
        reg_no=None,
        password_hash=None,
        role="teacher",
        is_active=True,
    )
    db.add(new_user)
    db.flush()

    new_teacher = Teacher(user_id=new_user.user_id, department=clean_dept)
    db.add(new_teacher)
    db.flush()

    if payload.sectionIds:
        db.query(Section).filter(Section.section_id.in_(payload.sectionIds)).update(
            {Section.teacher_id: new_teacher.teacher_id}, synchronize_session=False
        )

    db.add(
        PolicyLog(
            changed_by=admin.get("name", "AIMS Administrator"),
            field="Teacher Login Assigned",
            old_value="-",
            new_value=f"{clean_name} ({clean_email}) · {clean_dept}",
        )
    )
    db.commit()
    return _build_admin_overview(db)


@router.patch("/users/{user_id}/toggle-active")
def toggle_user_active(
    user_id: str,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    old_st = "Active" if user.is_active else "Inactive"
    user.is_active = not bool(user.is_active)
    new_st = "Active" if user.is_active else "Inactive"
    db.add(
        PolicyLog(
            changed_by=admin.get("name", "AIMS Administrator"),
            field=f"Account Status · {user.name}",
            old_value=old_st,
            new_value=new_st,
        )
    )
    db.commit()
    return _build_admin_overview(db)


@router.patch("/users/{user_id}/reset-password")
def reset_user_password(
    user_id: str,
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    if len(payload.newPassword.strip()) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters.")
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.password_hash = hash_password(payload.newPassword.strip())
    db.add(
        PolicyLog(
            changed_by=admin.get("name", "AIMS Administrator"),
            field=f"Password Reset · {user.name}",
            old_value="••••••••",
            new_value="Reset by Admin",
        )
    )
    db.commit()
    return _build_admin_overview(db)


@router.patch("/sections/{section_id}/assign-teacher")
def assign_teacher_to_section(
    section_id: str,
    payload: AssignTeacherRequest,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    sec = db.query(Section).filter(Section.section_id == section_id).first()
    teacher = db.query(Teacher).filter(Teacher.teacher_id == payload.teacherId).first()
    if not sec or not teacher:
        raise HTTPException(status_code=404, detail="Section or teacher not found.")

    c = db.query(Course).filter(Course.course_id == sec.course_id).first()
    t_user = db.query(User).filter(User.user_id == teacher.user_id).first()
    sec.teacher_id = teacher.teacher_id
    db.add(
        PolicyLog(
            changed_by=admin.get("name", "AIMS Administrator"),
            field=f"Section Assigned · {c.code if c else ''} ({sec.section_name})",
            old_value="-",
            new_value=t_user.name if t_user else "",
        )
    )
    db.commit()
    return _build_admin_overview(db)


@router.post("/import/validate")
def validate_csv(
    payload: CsvValidateRequest,
    db: Session = Depends(get_db),
    _admin: dict = Depends(require_admin),
):
    schema = CSV_SCHEMAS.get(payload.dataType)
    if not schema:
        raise HTTPException(status_code=400, detail="Unsupported import type.")

    reader = csv.reader(io.StringIO(payload.csvText.strip()))
    all_rows = [r for r in reader if any(cell.strip() for cell in r)]
    if len(all_rows) < 2:
        raise HTTPException(status_code=400, detail="CSV must include a header row and at least one data row.")

    headers = [h.strip().lower() for h in all_rows[0]]
    missing = [req for req in schema["requiredHeaders"] if req not in headers]
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"Missing required column(s): {', '.join(missing)}.",
        )

    known_courses = {c.code.upper() for c in db.query(Course).all()}
    known_students = {s.reg_no.upper() for s in db.query(Student).all()}
    known_sections = set()
    for sec in db.query(Section).all():
        c = db.query(Course).filter(Course.course_id == sec.course_id).first()
        if c:
            known_sections.add(f"{c.code.upper()}__{sec.section_name.upper()}__{sec.term.upper()}")
    valid_grades = {g["grade"].upper() for g in get_active_policy_dict(db)["gradeScale"]}

    seen_keys = set()
    rows = []

    for idx, vals in enumerate(all_rows[1:], start=2):
        row_obj = {headers[i]: (vals[i].strip() if i < len(vals) else "") for i in range(len(headers))}
        errors = []
        natural_key = ""

        if payload.dataType == "students":
            reg_no = row_obj.get("reg_no", "").upper()
            try:
                sem = int(row_obj.get("semester", "0"))
            except ValueError:
                sem = 0
            if not reg_no:
                errors.append("reg_no is required")
            if not row_obj.get("name"):
                errors.append("name is required")
            if "@" not in row_obj.get("email", ""):
                errors.append("valid email is required")
            if not (1 <= sem <= 12):
                errors.append("semester must be 1–12")
            natural_key = reg_no

        elif payload.dataType == "courses":
            code = row_obj.get("code", "").upper()
            try:
                ch = int(row_obj.get("credit_hours", "0"))
            except ValueError:
                ch = 0
            if not code:
                errors.append("code is required")
            if not row_obj.get("title"):
                errors.append("title is required")
            if not (1 <= ch <= 6):
                errors.append("credit_hours must be 1–6")
            natural_key = code

        elif payload.dataType == "sections":
            c_code = row_obj.get("course_code", "").upper()
            s_name = row_obj.get("section_name", "").upper()
            term = row_obj.get("term", "").upper()
            try:
                planned = int(row_obj.get("planned_sessions", "0"))
            except ValueError:
                planned = 0
            if c_code not in known_courses:
                errors.append(f"unknown course_code '{row_obj.get('course_code', '')}'")
            if not s_name:
                errors.append("section_name is required")
            if not term:
                errors.append("term is required")
            if not row_obj.get("teacher_name"):
                errors.append("teacher_name is required")
            if planned < 1:
                errors.append("planned_sessions must be >= 1")
            natural_key = f"{c_code}__{s_name}__{term}"

        elif payload.dataType == "enrollments":
            reg_no = row_obj.get("reg_no", "").upper()
            c_code = row_obj.get("course_code", "").upper()
            s_name = row_obj.get("section_name", "").upper()
            term = row_obj.get("term", "").upper()
            sec_key = f"{c_code}__{s_name}__{term}"
            if reg_no not in known_students:
                errors.append(f"unknown student '{row_obj.get('reg_no', '')}'")
            if sec_key not in known_sections:
                errors.append(f"unknown section {c_code} {s_name} ({term})")
            if row_obj.get("status", "").lower() not in ("enrolled", "dropped", "completed"):
                errors.append("status must be enrolled, dropped, or completed")
            natural_key = f"{reg_no}__{sec_key}"

        elif payload.dataType == "past_results":
            reg_no = row_obj.get("reg_no", "").upper()
            c_code = row_obj.get("course_code", "").upper()
            term = row_obj.get("term", "")
            grade = row_obj.get("grade", "").upper()
            st_val = row_obj.get("status", "").lower()
            if reg_no not in known_students:
                errors.append(f"unknown student '{row_obj.get('reg_no', '')}'")
            if c_code not in known_courses:
                errors.append(f"unknown course '{row_obj.get('course_code', '')}'")
            if not term:
                errors.append("term is required")
            if st_val == "completed" and grade not in valid_grades:
                errors.append(f"grade '{grade}' not in active grading scale")
            if st_val not in ("completed", "incomplete", "withdrawn"):
                errors.append("status must be completed, incomplete, or withdrawn")
            natural_key = f"{reg_no}__{term.upper()}__{c_code}"

        if natural_key and natural_key in seen_keys:
            errors.append("duplicate row in file")
        if natural_key:
            seen_keys.add(natural_key)

        rows.append({"rowNumber": idx, "raw": row_obj, "valid": len(errors) == 0, "errors": errors})

    return {
        "ok": True,
        "rows": rows,
        "validCount": sum(1 for r in rows if r["valid"]),
        "errorCount": sum(1 for r in rows if not r["valid"]),
    }


@router.post("/import/commit")
def commit_csv(
    payload: CsvCommitRequest,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    valid_rows = [r for r in payload.rows if r.get("valid")]
    failed_count = len(payload.rows) - len(valid_rows)
    if not valid_rows:
        raise HTTPException(status_code=400, detail="No valid rows to import.")

    dt = payload.dataType
    if dt == "students":
        for item in valid_rows:
            raw = item["raw"]
            reg_no = raw["reg_no"].strip().upper()
            prog = raw["program"].strip()
            sem = int(raw["semester"])
            dept = raw.get("department", "").strip() or (
                "Computer Science" if "computer science" in prog.lower() else "Software Engineering"
            )
            cls_name = raw.get("class_name", "").strip() or (
                f"{'BCS' if 'computer' in prog.lower() else 'BSE'}-{sem}A"
            )
            st = db.query(Student).filter(Student.reg_no == reg_no).first()
            if st:
                u = db.query(User).filter(User.user_id == st.user_id).first()
                if u:
                    u.name = raw["name"].strip()
                    u.email = raw["email"].strip()
                st.department = dept
                st.program = prog
                st.class_name = cls_name
                st.semester = sem
            else:
                u = User(
                    name=raw["name"].strip(),
                    email=raw["email"].strip(),
                    reg_no=reg_no,
                    password_hash=hash_password("demo1234"),
                    role="student",
                    is_active=True,
                )
                db.add(u)
                db.flush()
                db.add(
                    Student(
                        user_id=u.user_id,
                        reg_no=reg_no,
                        department=dept,
                        program=prog,
                        class_name=cls_name,
                        semester=sem,
                        cgpa=0.00,
                    )
                )

    elif dt == "courses":
        for item in valid_rows:
            raw = item["raw"]
            code = raw["code"].strip().upper()
            has_lab = raw.get("has_lab", "").lower() in ("true", "1", "yes")
            c = db.query(Course).filter(Course.code == code).first()
            if c:
                c.title = raw["title"].strip()
                c.credit_hours = int(raw["credit_hours"])
                c.has_lab = has_lab
            else:
                db.add(
                    Course(
                        code=code,
                        title=raw["title"].strip(),
                        credit_hours=int(raw["credit_hours"]),
                        has_lab=has_lab,
                    )
                )

    elif dt == "sections":
        fallback_teacher = db.query(Teacher).first()
        for item in valid_rows:
            raw = item["raw"]
            c = db.query(Course).filter(Course.code == raw["course_code"].strip().upper()).first()
            if not c:
                continue
            t_user = db.query(User).filter(func.lower(User.name) == raw["teacher_name"].strip().lower()).first()
            t_obj = (
                db.query(Teacher).filter(Teacher.user_id == t_user.user_id).first()
                if t_user
                else fallback_teacher
            )
            sec = (
                db.query(Section)
                .filter(
                    Section.course_id == c.course_id,
                    func.upper(Section.section_name) == raw["section_name"].strip().upper(),
                    func.upper(Section.term) == raw["term"].strip().upper(),
                )
                .first()
            )
            if sec:
                sec.planned_sessions = int(raw["planned_sessions"])
                if t_obj:
                    sec.teacher_id = t_obj.teacher_id
            elif t_obj:
                db.add(
                    Section(
                        course_id=c.course_id,
                        teacher_id=t_obj.teacher_id,
                        section_name=raw["section_name"].strip().upper(),
                        term=raw["term"].strip(),
                        planned_sessions=int(raw["planned_sessions"]),
                    )
                )

    elif dt == "enrollments":
        for item in valid_rows:
            raw = item["raw"]
            st = db.query(Student).filter(Student.reg_no == raw["reg_no"].strip().upper()).first()
            c = db.query(Course).filter(Course.code == raw["course_code"].strip().upper()).first()
            if not st or not c:
                continue
            sec = (
                db.query(Section)
                .filter(
                    Section.course_id == c.course_id,
                    func.upper(Section.section_name) == raw["section_name"].strip().upper(),
                    func.upper(Section.term) == raw["term"].strip().upper(),
                )
                .first()
            )
            if not sec:
                continue
            enr = (
                db.query(Enrollment)
                .filter(Enrollment.student_id == st.student_id, Enrollment.section_id == sec.section_id)
                .first()
            )
            if enr:
                enr.status = raw["status"].strip().lower()
            else:
                db.add(
                    Enrollment(
                        student_id=st.student_id,
                        section_id=sec.section_id,
                        status=raw["status"].strip().lower(),
                    )
                )

    elif dt == "past_results":
        for item in valid_rows:
            raw = item["raw"]
            st = db.query(Student).filter(Student.reg_no == raw["reg_no"].strip().upper()).first()
            c = db.query(Course).filter(Course.code == raw["course_code"].strip().upper()).first()
            if not st or not c:
                continue
            term = raw["term"].strip()
            pr = (
                db.query(PastResult)
                .filter(
                    PastResult.student_id == st.student_id,
                    PastResult.course_id == c.course_id,
                    func.upper(PastResult.term) == term.upper(),
                )
                .first()
            )
            if pr:
                pr.grade = raw["grade"].strip().upper()
                pr.status = raw["status"].strip().lower()
            else:
                db.add(
                    PastResult(
                        student_id=st.student_id,
                        course_id=c.course_id,
                        term=term,
                        grade=raw["grade"].strip().upper(),
                        status=raw["status"].strip().lower(),
                    )
                )

    db.add(
        ImportHistory(
            data_type=CSV_SCHEMAS[dt]["label"],
            file_name=payload.fileName or f"{dt}.csv",
            imported_by=admin.get("name", "AIMS Administrator"),
            rows_ok=len(valid_rows),
            rows_failed=failed_count,
        )
    )
    db.commit()
    overview = _build_admin_overview(db)
    return {
        "ok": True,
        "importedCount": len(valid_rows),
        "skippedCount": failed_count,
        "overview": overview,
    }


@router.post("/reset-seed")
def reset_seed(
    db: Session = Depends(get_db),
    _admin: dict = Depends(require_admin),
):
    reset_seed_data(db)
    return _build_admin_overview(db)
