import uuid
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class User(Base):
    __tablename__ = "users"

    user_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    clerk_id = Column(Text, unique=True, nullable=True, index=True)
    name = Column(Text, nullable=False)
    email = Column(Text, unique=True, nullable=False)
    reg_no = Column(Text, unique=True, nullable=True)
    password_hash = Column(Text, nullable=True)
    role = Column(Text, nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Teacher(Base):
    __tablename__ = "teachers"

    teacher_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), unique=True, nullable=False)
    department = Column(Text, nullable=False)


class Student(Base):
    __tablename__ = "students"

    student_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), unique=True, nullable=False)
    reg_no = Column(Text, unique=True, nullable=False)
    department = Column(Text, nullable=False)
    program = Column(Text, nullable=False)
    class_name = Column(Text, nullable=False)
    semester = Column(Integer, nullable=False, default=1)
    cgpa = Column(Numeric(3, 2), nullable=False, default=0.00)


class Course(Base):
    __tablename__ = "courses"

    course_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code = Column(Text, unique=True, nullable=False)
    title = Column(Text, nullable=False)
    credit_hours = Column(Integer, nullable=False)
    has_lab = Column(Boolean, nullable=False, default=False)


class Prerequisite(Base):
    __tablename__ = "prerequisites"
    __table_args__ = (UniqueConstraint("course_id", "prereq_course_id"),)

    prereq_rule_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("courses.course_id", ondelete="CASCADE"), nullable=False)
    prereq_course_id = Column(UUID(as_uuid=True), ForeignKey("courses.course_id", ondelete="CASCADE"), nullable=False)


class Section(Base):
    __tablename__ = "sections"

    section_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    course_id = Column(UUID(as_uuid=True), ForeignKey("courses.course_id", ondelete="CASCADE"), nullable=False)
    teacher_id = Column(UUID(as_uuid=True), ForeignKey("teachers.teacher_id", ondelete="RESTRICT"), nullable=False)
    section_name = Column(Text, nullable=False)
    term = Column(Text, nullable=False)
    planned_sessions = Column(Integer, nullable=False, default=32)


class Enrollment(Base):
    __tablename__ = "enrollments"
    __table_args__ = (UniqueConstraint("student_id", "section_id"),)

    enrollment_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("students.student_id", ondelete="CASCADE"), nullable=False)
    section_id = Column(UUID(as_uuid=True), ForeignKey("sections.section_id", ondelete="CASCADE"), nullable=False)
    status = Column(Text, nullable=False, default="enrolled")
    final_grade = Column(Text, nullable=True)


class PastResult(Base):
    __tablename__ = "past_results"
    __table_args__ = (UniqueConstraint("student_id", "course_id", "term"),)

    result_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("students.student_id", ondelete="CASCADE"), nullable=False)
    course_id = Column(UUID(as_uuid=True), ForeignKey("courses.course_id", ondelete="CASCADE"), nullable=False)
    term = Column(Text, nullable=False)
    grade = Column(Text, nullable=True)
    status = Column(Text, nullable=False, default="completed")


class AttendanceRecord(Base):
    __tablename__ = "attendance_records"
    __table_args__ = (UniqueConstraint("enrollment_id", "session_date", "session_type"),)

    att_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    enrollment_id = Column(UUID(as_uuid=True), ForeignKey("enrollments.enrollment_id", ondelete="CASCADE"), nullable=False)
    session_date = Column(Date, nullable=False)
    session_type = Column(Text, nullable=False)
    status = Column(Text, nullable=False)
    entered_by = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Assessment(Base):
    __tablename__ = "assessments"

    assessment_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    section_id = Column(UUID(as_uuid=True), ForeignKey("sections.section_id", ondelete="CASCADE"), nullable=False)
    type = Column(Text, nullable=False)
    title = Column(Text, nullable=False)
    total_marks = Column(Numeric(6, 2), nullable=False)
    weight = Column(Numeric(5, 2), nullable=False)
    assessment_date = Column(Date, nullable=False, server_default=func.current_date())
    entered_by = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Mark(Base):
    __tablename__ = "marks"
    __table_args__ = (UniqueConstraint("assessment_id", "enrollment_id"),)

    mark_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assessment_id = Column(UUID(as_uuid=True), ForeignKey("assessments.assessment_id", ondelete="CASCADE"), nullable=False)
    enrollment_id = Column(UUID(as_uuid=True), ForeignKey("enrollments.enrollment_id", ondelete="CASCADE"), nullable=False)
    obtained = Column(Numeric(6, 2), nullable=False)
    entered_by = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class PolicyConfig(Base):
    __tablename__ = "policy_config"

    policy_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(Text, nullable=False)
    class_attendance_threshold = Column(Numeric(5, 2), nullable=False, default=80.00)
    lab_attendance_threshold = Column(Numeric(5, 2), nullable=False, default=80.00)
    warning_absences_margin = Column(Integer, nullable=False, default=2)
    attendance_edit_window_days = Column(Integer, nullable=False, default=7)
    probation_cgpa = Column(Numeric(3, 2), nullable=False, default=2.00)
    is_default = Column(Boolean, nullable=False, default=False)


class GradeScale(Base):
    __tablename__ = "grade_scale"

    scale_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    policy_id = Column(UUID(as_uuid=True), ForeignKey("policy_config.policy_id", ondelete="CASCADE"), nullable=False)
    min_pct = Column(Numeric(5, 2), nullable=False)
    grade = Column(Text, nullable=False)
    grade_points = Column(Numeric(3, 2), nullable=False)


class PolicyLog(Base):
    __tablename__ = "policy_logs"

    log_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    changed_by = Column(Text, nullable=False)
    field = Column(Text, nullable=False)
    old_value = Column(Text, nullable=True)
    new_value = Column(Text, nullable=True)
    changed_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())


class ImportHistory(Base):
    __tablename__ = "import_history"

    import_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    data_type = Column(Text, nullable=False)
    file_name = Column(Text, nullable=False)
    imported_by = Column(Text, nullable=False)
    rows_ok = Column(Integer, nullable=False, default=0)
    rows_failed = Column(Integer, nullable=False, default=0)
    imported_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
