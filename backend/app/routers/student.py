from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.database import get_db
from app.helpers import get_active_policy_dict
from app.models import (
    Assessment,
    AttendanceRecord,
    Course,
    Enrollment,
    Mark,
    PastResult,
    Prerequisite,
    Section,
    Student,
    Teacher,
    User,
)
from app.rules import (
    check_course_prerequisites,
    compute_attendance_status,
    compute_cgpa,
    compute_required_probation_gpa,
    compute_required_remaining_score,
    compute_semester_gpa,
    convert_pct_to_grade,
    get_affected_courses_on_drop,
    get_max_grade_points,
    predict_course_performance,
)
from app.ml.gpa_model import apply_trained_model
from app.security import get_current_user, require_role

router = APIRouter(prefix="/api/student", tags=["Student"])


class UntakenItem(BaseModel):
    id: str
    type: str
    title: str
    totalMarks: float
    weight: float


class PredictCourseRequest(BaseModel):
    studentId: Optional[str] = None
    courseCode: str
    untakenAssessments: List[UntakenItem] = []
    targetGrade: Optional[str] = "A"


class EligibilityRequest(BaseModel):
    courseCode: str
    passedCourseCodes: List[str] = []


def _resolve_student(db: Session, current_user: dict, student_id: Optional[str] = None) -> Optional[Student]:
    # Students can only view their own authorized student record (ignore client-supplied student_id)
    if current_user.get("role") == "student":
        if current_user.get("studentId"):
            return db.query(Student).filter(Student.student_id == current_user["studentId"]).first()
        return None
    if student_id:
        st = db.query(Student).filter(Student.student_id == student_id).first()
        if st:
            return st
    return db.query(Student).order_by(Student.reg_no).first()


def _serialize_student(st: Student, user: Optional[User]) -> Dict[str, Any]:
    return {
        "id": str(st.student_id),
        "regNo": st.reg_no,
        "name": user.name if user else st.reg_no,
        "email": user.email if user else "",
        "department": st.department,
        "program": st.program,
        "className": st.class_name,
        "semester": int(st.semester),
    }


def _build_student_dashboard(db: Session, student: Student) -> Dict[str, Any]:
    policy = get_active_policy_dict(db)

    all_students_rows = (
        db.query(Student, User)
        .join(User, Student.user_id == User.user_id)
        .order_by(Student.reg_no)
        .all()
    )
    all_students = [_serialize_student(s, u) for s, u in all_students_rows]
    student_user = next((u for s, u in all_students_rows if s.student_id == student.student_id), None)
    student_dict = _serialize_student(student, student_user)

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

    prereq_rows = db.query(Prerequisite).all()
    prerequisites = [
        {
            "id": str(p.prereq_rule_id),
            "courseCode": course_by_id[p.course_id].code,
            "prereqCode": course_by_id[p.prereq_course_id].code,
        }
        for p in prereq_rows
        if p.course_id in course_by_id and p.prereq_course_id in course_by_id
    ]

    enrollment_rows = (
        db.query(Enrollment, Section, Course, Teacher, User)
        .join(Section, Enrollment.section_id == Section.section_id)
        .join(Course, Section.course_id == Course.course_id)
        .join(Teacher, Section.teacher_id == Teacher.teacher_id)
        .join(User, Teacher.user_id == User.user_id)
        .filter(Enrollment.student_id == student.student_id, Enrollment.status == "enrolled")
        .all()
    )

    enrolled_courses = []
    attendance_summaries = []
    enrollment_map = {}

    for enr, sec, course, _tch, tch_user in enrollment_rows:
        ec = {
            "enrollmentId": str(enr.enrollment_id),
            "sectionId": str(sec.section_id),
            "courseCode": course.code,
            "courseTitle": course.title,
            "sectionName": sec.section_name,
            "term": sec.term,
            "teacherName": tch_user.name,
            "creditHours": int(course.credit_hours),
            "hasLab": bool(course.has_lab),
            "plannedSessions": int(sec.planned_sessions),
        }
        enrolled_courses.append(ec)
        enrollment_map[enr.enrollment_id] = ec

        att_rows = db.query(AttendanceRecord).filter(AttendanceRecord.enrollment_id == enr.enrollment_id).all()
        class_held = sum(1 for r in att_rows if r.session_type != "Lab")
        class_att = sum(1 for r in att_rows if r.session_type != "Lab" and r.status == "Present")
        lab_held = sum(1 for r in att_rows if r.session_type == "Lab")
        lab_att = sum(1 for r in att_rows if r.session_type == "Lab" and r.status == "Present")

        threshold = float(policy["classAttendanceThreshold"])
        overall = compute_attendance_status(
            attended=class_att + lab_att,
            held=class_held + lab_held,
            planned=ec["plannedSessions"],
            threshold=threshold,
            warning_margin=int(policy["warningAbsencesMargin"]),
        )
        lab_status = None
        if ec["hasLab"] and lab_held > 0:
            lab_status = compute_attendance_status(
                attended=lab_att,
                held=lab_held,
                planned=max(lab_held, round(ec["plannedSessions"] / 2)),
                threshold=float(policy["labAttendanceThreshold"]),
                warning_margin=int(policy["warningAbsencesMargin"]),
            )

        attendance_summaries.append(
            {
                **ec,
                **overall,
                "classHeld": class_held,
                "classAttended": class_att,
                "labHeld": lab_held,
                "labAttended": lab_att,
                "labStatus": lab_status,
                "threshold": threshold,
            }
        )

    # Past Results & Prior CGPA
    past_rows = (
        db.query(PastResult, Course)
        .join(Course, PastResult.course_id == Course.course_id)
        .filter(PastResult.student_id == student.student_id)
        .all()
    )
    past_results = [
        {
            "id": str(pr.result_id),
            "studentId": str(pr.student_id),
            "term": pr.term,
            "courseCode": c.code,
            "courseTitle": c.title,
            "creditHours": int(c.credit_hours),
            "grade": pr.grade,
            "status": pr.status,
        }
        for pr, c in past_rows
    ]
    past_cgpa_result = compute_cgpa(past_results, policy)

    # Current Marks & Mid-Semester GPA Predictions
    att_by_sec = {a["sectionId"]: a for a in attendance_summaries}
    current_course_results = []
    course_predictions = []

    for ec in enrolled_courses:
        asm_rows = (
            db.query(Assessment)
            .filter(Assessment.section_id == ec["sectionId"])
            .order_by(Assessment.assessment_date)
            .all()
        )
        mark_rows = (
            db.query(Mark)
            .filter(Mark.enrollment_id == ec["enrollmentId"])
            .all()
        )
        marks_by_asm = {m.assessment_id: float(m.obtained) for m in mark_rows}

        earned_weighted = 0.0
        assessed_weight = 0.0
        student_assessments = []

        for asm in asm_rows:
            if asm.assessment_id in marks_by_asm and float(asm.total_marks) > 0:
                obt = marks_by_asm[asm.assessment_id]
                tot = float(asm.total_marks)
                w = float(asm.weight)
                earned_weighted += (obt / tot) * w
                assessed_weight += w
                student_assessments.append(
                    {
                        "id": str(asm.assessment_id),
                        "type": asm.type,
                        "title": asm.title,
                        "obtained": obt,
                        "totalMarks": tot,
                        "weight": w,
                        "assessmentDate": asm.assessment_date.isoformat(),
                    }
                )

        pct = round((earned_weighted / assessed_weight) * 100.0, 1) if assessed_weight > 0 else None
        converted = convert_pct_to_grade(pct, policy) if pct is not None else {"grade": "Pending", "gradePoints": None}

        current_course_results.append(
            {
                "sectionId": ec["sectionId"],
                "courseCode": ec["courseCode"],
                "courseTitle": ec["courseTitle"],
                "creditHours": ec["creditHours"],
                "assessedWeight": round(assessed_weight, 1),
                "percentage": pct,
                "grade": converted["grade"],
                "gradePoints": converted["gradePoints"],
                "assessments": student_assessments,
                "status": "completed" if pct is not None else "incomplete",
            }
        )

        att_info = att_by_sec.get(ec["sectionId"])
        pred = predict_course_performance(
            assessments=student_assessments,
            attendance_pct=att_info["pct"] if att_info else 100.0,
            prior_cgpa=past_cgpa_result["gpa"],
            policy=policy,
        )
        pred = apply_trained_model(
            pred,
            student_assessments,
            absences=int(att_info["absentCount"]) if att_info else 0,
            failures=sum(1 for r in past_results if str(r.get("grade") or "").upper() == "F"),
            policy=policy,
        )
        course_predictions.append(
            {
                "sectionId": ec["sectionId"],
                "courseCode": ec["courseCode"],
                "courseTitle": ec["courseTitle"],
                "creditHours": ec["creditHours"],
                "hasLab": ec["hasLab"],
                "assessments": student_assessments,
                **pred,
                "grade": pred["predictedGrade"],
                "percentage": pred["predictedPct"],
                "status": "completed" if pred["hasData"] else "incomplete",
            }
        )

    semester_gpa_result = compute_semester_gpa(current_course_results, policy)
    predicted_semester_gpa_result = compute_semester_gpa(course_predictions, policy)
    combined_cgpa_result = compute_cgpa(
        [*past_results, *[c for c in current_course_results if c["status"] == "completed"]],
        policy,
    )

    current_credits = sum(c["creditHours"] for c in enrolled_courses)
    probation_result = compute_required_probation_gpa(
        quality_points_so_far=past_cgpa_result["totalQualityPoints"],
        credits_so_far=past_cgpa_result["totalCredits"],
        current_semester_credits=current_credits,
        probation_cutoff=float(policy["probationCgpa"]),
        max_grade_points=get_max_grade_points(policy),
    )

    return {
        "student": student_dict,
        "allStudents": all_students,
        "policy": policy,
        "courses": courses,
        "prerequisites": prerequisites,
        "enrolledCourses": enrolled_courses,
        "attendanceSummaries": attendance_summaries,
        "currentCourseResults": current_course_results,
        "coursePredictions": course_predictions,
        "semesterGpaResult": semester_gpa_result,
        "predictedSemesterGpaResult": predicted_semester_gpa_result,
        "pastResults": past_results,
        "pastCgpaResult": past_cgpa_result,
        "combinedCgpaResult": combined_cgpa_result,
        "probationResult": probation_result,
    }


@router.get("/dashboard")
def get_dashboard(
    student_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("student", "admin")),
):
    student = _resolve_student(db, current_user, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="No student profile found for this user.")
    return _build_student_dashboard(db, student)


@router.post("/predict-course")
def predict_single_course(
    payload: PredictCourseRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role("student", "admin")),
):
    student = _resolve_student(db, current_user, payload.studentId)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    dash = _build_student_dashboard(db, student)
    policy = dash["policy"]
    target_cp = next((c for c in dash["coursePredictions"] if c["courseCode"] == payload.courseCode), None)
    if not target_cp:
        raise HTTPException(status_code=404, detail="Course enrollment not found for student.")

    att_info = next((a for a in dash["attendanceSummaries"] if a["courseCode"] == payload.courseCode), None)
    pred = predict_course_performance(
        assessments=target_cp["assessments"],
        untaken_assessments=[u.model_dump() for u in payload.untakenAssessments],
        attendance_pct=att_info["pct"] if att_info else 100.0,
        prior_cgpa=dash["pastCgpaResult"]["gpa"],
        policy=policy,
    )
    pred = apply_trained_model(
        pred,
        target_cp["assessments"],
        absences=int(att_info["absentCount"]) if att_info else 0,
        failures=sum(1 for r in dash.get("pastResults", []) if str(r.get("grade") or "").upper() == "F"),
        policy=policy,
    )
    target_advice = compute_required_remaining_score(
        weighted_score_so_far=pred["weightedScoreSoFar"],
        assessed_weight=pred["assessedWeight"],
        target_grade=payload.targetGrade or "A",
        policy=policy,
    )
    return {"prediction": pred, "targetAdvice": target_advice}


@router.get("/prerequisites/drop/{course_code}")
def check_drop_impact(
    course_code: str,
    db: Session = Depends(get_db),
    _user: dict = Depends(get_current_user),
):
    courses_rows = db.query(Course).all()
    courses = [{"code": c.code, "title": c.title, "creditHours": int(c.credit_hours)} for c in courses_rows]
    course_by_id = {c.course_id: c for c in courses_rows}
    prereqs = [
        {"courseCode": course_by_id[p.course_id].code, "prereqCode": course_by_id[p.prereq_course_id].code}
        for p in db.query(Prerequisite).all()
        if p.course_id in course_by_id and p.prereq_course_id in course_by_id
    ]
    return get_affected_courses_on_drop(course_code, courses, prereqs)


@router.post("/prerequisites/eligibility")
def check_eligibility(
    payload: EligibilityRequest,
    db: Session = Depends(get_db),
    _user: dict = Depends(get_current_user),
):
    courses_rows = db.query(Course).all()
    course_by_id = {c.course_id: c for c in courses_rows}
    prereqs = [
        {"courseCode": course_by_id[p.course_id].code, "prereqCode": course_by_id[p.prereq_course_id].code}
        for p in db.query(Prerequisite).all()
        if p.course_id in course_by_id and p.prereq_course_id in course_by_id
    ]
    return check_course_prerequisites(payload.courseCode, payload.passedCourseCodes, prereqs)
