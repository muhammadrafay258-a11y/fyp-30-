from datetime import date, timedelta
from sqlalchemy import text
from sqlalchemy.orm import Session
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
from app.security import hash_password

COMSATS_GRADE_SCALE = [
    (85, "A", 4.00),
    (80, "A-", 3.66),
    (75, "B+", 3.33),
    (71, "B", 3.00),
    (68, "B-", 2.66),
    (64, "C+", 2.33),
    (61, "C", 2.00),
    (58, "C-", 1.66),
    (54, "D+", 1.33),
    (50, "D", 1.00),
    (0, "F", 0.00),
]


def ensure_seed_data(db: Session) -> None:
    if db.query(PolicyConfig).count() > 0 and db.query(User).count() > 0:
        return
    seed_all(db)


def enroll_student_with_starter_data(db: Session, student: Student) -> None:
    """
    Populates a newly provisioned Clerk student with starter Fall 2026 enrollments,
    past completed results, attendance records, and assessment marks in PostgreSQL
    so their Student Portal shows real data immediately.
    """
    if db.query(Enrollment).filter(Enrollment.student_id == student.student_id).count() > 0:
        return

    course_by_code = {c.code: c for c in db.query(Course).all()}
    sec_csc241 = (
        db.query(Section)
        .filter(Section.course_id == course_by_code["CSC241"].course_id)
        .first()
        if "CSC241" in course_by_code
        else None
    )
    sec_sen210 = (
        db.query(Section)
        .filter(Section.course_id == course_by_code["SEN210"].course_id)
        .first()
        if "SEN210" in course_by_code
        else None
    )

    today = date.today()
    for sec, sessions in [
        (sec_csc241, [(10, "Class", "Present"), (6, "Lab", "Present"), (4, "Class", "Absent"), (2, "Class", "Present")]),
        (sec_sen210, [(2, "Class", "Present")]),
    ]:
        if not sec:
            continue
        enr = Enrollment(student_id=student.student_id, section_id=sec.section_id, status="enrolled")
        db.add(enr)
        db.flush()

        for offset, s_type, s_status in sessions:
            db.add(
                AttendanceRecord(
                    enrollment_id=enr.enrollment_id,
                    session_date=today - timedelta(days=offset),
                    session_type=s_type,
                    status=s_status,
                    entered_by="Laraib Saeed",
                )
            )

        # Match existing assessments in this section with starter marks
        sec_assessments = db.query(Assessment).filter(Assessment.section_id == sec.section_id).all()
        for asm in sec_assessments:
            default_ratio = 0.5 if "Quiz 1" in asm.title else (0.75 if "Quiz 2" in asm.title else 0.82)
            obtained = round(float(asm.total_marks) * default_ratio, 1)
            db.add(
                Mark(
                    assessment_id=asm.assessment_id,
                    enrollment_id=enr.enrollment_id,
                    obtained=obtained,
                    entered_by=asm.entered_by,
                )
            )

    if db.query(PastResult).filter(PastResult.student_id == student.student_id).count() == 0:
        for code, term, grade in [("CSC103", "Spring 2026", "A-"), ("MTH104", "Spring 2026", "B+")]:
            if code in course_by_code:
                db.add(
                    PastResult(
                        student_id=student.student_id,
                        course_id=course_by_code[code].course_id,
                        term=term,
                        grade=grade,
                        status="completed",
                    )
                )

    student.semester = max(int(student.semester or 1), 4)
    student.cgpa = 3.71
    db.flush()


def reset_seed_data(db: Session) -> None:
    # Clear tables in dependency-safe order
    db.execute(
        text(
            "TRUNCATE TABLE marks, assessments, attendance_records, past_results, "
            "enrollments, sections, prerequisites, courses, students, teachers, "
            "users, grade_scale, policy_config, policy_logs, import_history CASCADE"
        )
    )
    db.commit()
    seed_all(db)
    try:
        sync_clerk_demo_accounts(db)
    except Exception:
        pass


def seed_all(db: Session) -> None:
    today = date.today()
    d_minus_2 = today - timedelta(days=2)
    d_minus_3 = today - timedelta(days=3)
    d_minus_4 = today - timedelta(days=4)
    d_minus_6 = today - timedelta(days=6)
    d_minus_10 = today - timedelta(days=10)

    # 1. Policies & Grade Scales
    p_comsats = PolicyConfig(
        name="COMSATS University Islamabad (Default)",
        class_attendance_threshold=80.00,
        lab_attendance_threshold=80.00,
        warning_absences_margin=2,
        attendance_edit_window_days=7,
        probation_cgpa=2.00,
        is_default=True,
    )
    p_pilot = PolicyConfig(
        name="75% Attendance Pilot Preset",
        class_attendance_threshold=75.00,
        lab_attendance_threshold=80.00,
        warning_absences_margin=2,
        attendance_edit_window_days=7,
        probation_cgpa=2.00,
        is_default=False,
    )
    db.add_all([p_comsats, p_pilot])
    db.flush()

    for pol in (p_comsats, p_pilot):
        for min_pct, grade, gp in COMSATS_GRADE_SCALE:
            db.add(GradeScale(policy_id=pol.policy_id, min_pct=min_pct, grade=grade, grade_points=gp))

    db.add(
        PolicyLog(
            changed_by="AIMS System",
            field="Active Preset",
            old_value="-",
            new_value="COMSATS University Islamabad (Default)",
        )
    )

    # 2. Users (Admin + Teachers + Students)
    demo_pw = hash_password("demo1234")

    u_admin = User(
        name="AIMS Administrator",
        email="admin@cuiwah.edu.pk",
        reg_no=None,
        password_hash=demo_pw,
        role="admin",
        is_active=True,
    )
    u_laraib = User(
        name="Laraib Saeed",
        email="laraib.saeed@cuiwah.edu.pk",
        reg_no=None,
        password_hash=demo_pw,
        role="teacher",
        is_active=True,
    )
    u_kamran = User(
        name="Dr. Kamran Malik",
        email="kamran.malik@cuiwah.edu.pk",
        reg_no=None,
        password_hash=demo_pw,
        role="teacher",
        is_active=True,
    )
    db.add_all([u_admin, u_laraib, u_kamran])
    db.flush()

    t_laraib = Teacher(user_id=u_laraib.user_id, department="Software Engineering")
    t_kamran = Teacher(user_id=u_kamran.user_id, department="Computer Science")
    db.add_all([t_laraib, t_kamran])
    db.flush()

    student_defs = [
        ("CIIT/FA23-BSE-048/WAH", "Muhammad Rafay", "rafay@cuiwah.edu.pk", "Software Engineering", "BS Software Engineering", "BSE-4A", 4, 3.71),
        ("CIIT/FA23-BSE-075/WAH", "Mian M. Noor Zakriya Shah", "noor@cuiwah.edu.pk", "Software Engineering", "BS Software Engineering", "BSE-4A", 4, 3.57),
        ("CIIT/FA24-BSE-027/WAH", "Bilal Ahmed", "bilal@cuiwah.edu.pk", "Software Engineering", "BS Software Engineering", "BSE-3B", 3, 1.81),
        ("CIIT/FA24-BSE-019/WAH", "Ayesha Siddiqui", "ayesha@cuiwah.edu.pk", "Software Engineering", "BS Software Engineering", "BSE-3B", 3, 3.33),
        ("CIIT/FA24-BCS-012/WAH", "Ali Hassan", "ali@cuiwah.edu.pk", "Computer Science", "BS Computer Science", "BCS-3A", 3, 2.33),
        ("CIIT/FA24-BCS-034/WAH", "Hira Naveed", "hira@cuiwah.edu.pk", "Computer Science", "BS Computer Science", "BCS-3A", 3, 4.00),
    ]
    students_by_reg = {}
    for reg_no, name, email, dept, prog, cls, sem, cgpa in student_defs:
        u = User(
            name=name,
            email=email,
            reg_no=reg_no,
            password_hash=demo_pw,
            role="student",
            is_active=True,
        )
        db.add(u)
        db.flush()
        st = Student(
            user_id=u.user_id,
            reg_no=reg_no,
            department=dept,
            program=prog,
            class_name=cls,
            semester=sem,
            cgpa=cgpa,
        )
        db.add(st)
        db.flush()
        students_by_reg[reg_no] = st

    # 3. Courses & Prerequisites
    course_defs = [
        ("CSC103", "Programming Fundamentals", 4, True),
        ("CSC241", "Object Oriented Programming", 4, True),
        ("CSC301", "Data Structures & Algorithms", 4, True),
        ("CSC312", "Design & Analysis of Algorithms", 3, False),
        ("SEN210", "Software Engineering", 3, False),
        ("CSC271", "Database Systems", 4, True),
        ("SEN310", "Software Design & Architecture", 3, False),
        ("MTH104", "Calculus & Analytic Geometry", 3, False),
    ]
    courses_by_code = {}
    for code, title, ch, has_lab in course_defs:
        c = Course(code=code, title=title, credit_hours=ch, has_lab=has_lab)
        db.add(c)
        db.flush()
        courses_by_code[code] = c

    prereq_pairs = [
        ("CSC241", "CSC103"),
        ("CSC301", "CSC241"),
        ("CSC312", "CSC301"),
        ("CSC271", "CSC241"),
        ("SEN310", "SEN210"),
        ("SEN310", "CSC241"),
    ]
    for c_code, p_code in prereq_pairs:
        db.add(
            Prerequisite(
                course_id=courses_by_code[c_code].course_id,
                prereq_course_id=courses_by_code[p_code].course_id,
            )
        )

    # 4. Sections
    sec_csc241 = Section(
        course_id=courses_by_code["CSC241"].course_id,
        teacher_id=t_laraib.teacher_id,
        section_name="BSE-4A",
        term="Fall 2026",
        planned_sessions=20,
    )
    sec_csc301 = Section(
        course_id=courses_by_code["CSC301"].course_id,
        teacher_id=t_laraib.teacher_id,
        section_name="BSE-3B",
        term="Fall 2026",
        planned_sessions=20,
    )
    sec_sen210 = Section(
        course_id=courses_by_code["SEN210"].course_id,
        teacher_id=t_laraib.teacher_id,
        section_name="BSE-4A",
        term="Fall 2026",
        planned_sessions=18,
    )
    sec_csc271 = Section(
        course_id=courses_by_code["CSC271"].course_id,
        teacher_id=t_kamran.teacher_id,
        section_name="BCS-3A",
        term="Fall 2026",
        planned_sessions=20,
    )
    db.add_all([sec_csc241, sec_csc301, sec_sen210, sec_csc271])
    db.flush()

    # 5. Enrollments
    rafay = students_by_reg["CIIT/FA23-BSE-048/WAH"]
    noor = students_by_reg["CIIT/FA23-BSE-075/WAH"]
    bilal = students_by_reg["CIIT/FA24-BSE-027/WAH"]
    ayesha = students_by_reg["CIIT/FA24-BSE-019/WAH"]
    ali = students_by_reg["CIIT/FA24-BCS-012/WAH"]
    hira = students_by_reg["CIIT/FA24-BCS-034/WAH"]

    enrollment_pairs = [
        (rafay, sec_csc241),
        (rafay, sec_sen210),
        (noor, sec_csc241),
        (noor, sec_sen210),
        (bilal, sec_csc241),
        (bilal, sec_csc301),
        (ayesha, sec_csc241),
        (ayesha, sec_csc301),
        (ali, sec_csc271),
        (ali, sec_csc301),
        (hira, sec_csc271),
    ]
    enr_map = {}
    for st, sec in enrollment_pairs:
        e = Enrollment(student_id=st.student_id, section_id=sec.section_id, status="enrolled")
        db.add(e)
        db.flush()
        enr_map[(st.student_id, sec.section_id)] = e

    # 6. Past Results
    past_rows = [
        (rafay, "CSC103", "Spring 2026", "A-"),
        (rafay, "MTH104", "Spring 2026", "B+"),
        (noor, "CSC103", "Spring 2026", "A"),
        (noor, "MTH104", "Spring 2026", "B"),
        (bilal, "CSC103", "Spring 2026", "C-"),
        (bilal, "MTH104", "Spring 2026", "C"),
        (ayesha, "CSC103", "Spring 2026", "B+"),
        (ali, "CSC103", "Spring 2026", "C+"),
        (hira, "CSC103", "Spring 2026", "A"),
    ]
    for st, code, term, grade in past_rows:
        db.add(
            PastResult(
                student_id=st.student_id,
                course_id=courses_by_code[code].course_id,
                term=term,
                grade=grade,
                status="completed",
            )
        )

    # 7. Attendance Records
    att_seed = [
        (sec_csc241, d_minus_10, "Class", "Laraib Saeed", {rafay: "Present", noor: "Present", bilal: "Absent", ayesha: "Present"}),
        (sec_csc241, d_minus_6, "Lab", "Laraib Saeed", {rafay: "Present", noor: "Present", bilal: "Absent", ayesha: "Present"}),
        (sec_csc241, d_minus_4, "Class", "Laraib Saeed", {rafay: "Absent", noor: "Present", bilal: "Absent", ayesha: "Present"}),
        (sec_csc241, d_minus_2, "Class", "Laraib Saeed", {rafay: "Present", noor: "Present", bilal: "Absent", ayesha: "Absent"}),
        (sec_sen210, d_minus_2, "Class", "Laraib Saeed", {rafay: "Present", noor: "Absent"}),
        (sec_csc301, today, "Class", "Laraib Saeed", {bilal: "Present", ayesha: "Present", ali: "Absent"}),
        (sec_csc271, d_minus_2, "Class", "Dr. Kamran Malik", {ali: "Present", hira: "Present"}),
    ]
    for sec, s_date, s_type, by_name, rec_dict in att_seed:
        for st, st_val in rec_dict.items():
            db.add(
                AttendanceRecord(
                    enrollment_id=enr_map[(st.student_id, sec.section_id)].enrollment_id,
                    session_date=s_date,
                    session_type=s_type,
                    status=st_val,
                    entered_by=by_name,
                )
            )

    # 8. Assessments & Marks
    asm_seed = [
        (sec_csc241, "Quiz", "Quiz 1 — Classes & Objects", 20, 5, d_minus_6, "Laraib Saeed", {rafay: 10, noor: 17, bilal: 9, ayesha: 18}),
        (sec_csc241, "Quiz", "Quiz 2 — Inheritance", 20, 5, d_minus_4, "Laraib Saeed", {rafay: 15, noor: 18, bilal: 11, ayesha: 19}),
        (sec_csc241, "Assignment", "Assignment 1 — Polymorphism", 20, 10, d_minus_3, "Laraib Saeed", {rafay: 17, noor: 18, bilal: 12, ayesha: 18.5}),
        (sec_csc241, "Mid-Term", "Mid-Term Exam", 25, 25, d_minus_2, "Laraib Saeed", {rafay: 20, noor: 22, bilal: 13, ayesha: 23}),
        (sec_sen210, "Assignment", "Assignment 1 — SRDS Draft", 20, 15, d_minus_2, "Laraib Saeed", {rafay: 18, noor: 17.5}),
        (sec_csc301, "Quiz", "Quiz 1 — Linked Lists", 15, 10, today, "Laraib Saeed", {bilal: 9, ayesha: 14, ali: 11}),
        (sec_csc271, "Quiz", "Quiz 1 — ER Modeling", 20, 10, d_minus_2, "Dr. Kamran Malik", {ali: 15, hira: 18}),
    ]
    for sec, a_type, title, total, weight, a_date, by_name, marks_dict in asm_seed:
        asm = Assessment(
            section_id=sec.section_id,
            type=a_type,
            title=title,
            total_marks=total,
            weight=weight,
            assessment_date=a_date,
            entered_by=by_name,
        )
        db.add(asm)
        db.flush()
        for st, val in marks_dict.items():
            db.add(
                Mark(
                    assessment_id=asm.assessment_id,
                    enrollment_id=enr_map[(st.student_id, sec.section_id)].enrollment_id,
                    obtained=val,
                    entered_by=by_name,
                )
            )

    db.add(
        ImportHistory(
            data_type="Initial University Seed",
            file_name="comsats_wah_fall2026_seed.csv",
            imported_by="AIMS Administrator",
            rows_ok=19,
            rows_failed=0,
        )
    )
    db.commit()


def sync_clerk_demo_accounts(db: Session, demo_password: str = "AimsDemo@2026!") -> dict:
    """
    Ensures real Clerk accounts exist for the Student, Teacher, and Admin demo users
    and binds their Clerk IDs to PostgreSQL public.users, and populates starter data
    for any existing Clerk-provisioned student with 0 enrollments.
    """
    from sqlalchemy import func as sqla_func
    from app.security import get_clerk_client

    # Clear any stale test clerk_id from previous test runs
    stale = db.query(User).filter(User.clerk_id == "user_test_link_001").first()
    if stale:
        stale.clerk_id = None

    # Populate starter courses/marks/attendance for any existing student without enrollments
    for st in db.query(Student).all():
        enroll_student_with_starter_data(db, st)

    client = get_clerk_client()
    all_clerk_users = client.users.list(request={"limit": 100}) or []
    clerk_by_email = {}
    for cu in all_clerk_users:
        for em in getattr(cu, "email_addresses", None) or []:
            addr = (getattr(em, "email_address", "") or "").strip().lower()
            if addr:
                clerk_by_email[addr] = cu.id

    target_emails = [
        ("rafay@cuiwah.edu.pk", "Muhammad", "Rafay"),
        ("laraib.saeed@cuiwah.edu.pk", "Laraib", "Saeed"),
        ("kamran.malik@cuiwah.edu.pk", "Kamran", "Malik"),
        ("admin@cuiwah.edu.pk", "AIMS", "Administrator"),
    ]

    linked = {}
    for email, first_name, last_name in target_emails:
        clerk_id = clerk_by_email.get(email)
        if not clerk_id:
            created = client.users.create(
                first_name=first_name,
                last_name=last_name,
                email_address=[email],
                password=demo_password,
                skip_password_checks=True,
                bypass_client_trust=True,
            )
            clerk_id = created.id

        db_user = db.query(User).filter(sqla_func.lower(User.email) == email).first()
        if db_user:
            db_user.clerk_id = clerk_id
            linked[email] = {"clerk_id": clerk_id, "role": db_user.role}

    db.commit()
    return linked
