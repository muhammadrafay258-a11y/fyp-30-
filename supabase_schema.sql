-- AIMS (Academic Intelligence & Management Suite)
-- Complete Relational Schema for Supabase (PostgreSQL)

-- 1. Users & Roles
create table if not exists public.users (
  user_id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique not null,
  reg_no text unique,
  password_hash text,
  role text not null check (role in ('student', 'teacher', 'admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.teachers (
  teacher_id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(user_id) on delete cascade,
  department text not null
);

create table if not exists public.students (
  student_id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(user_id) on delete cascade,
  reg_no text not null unique,
  department text not null,
  program text not null,
  class_name text not null,
  semester int not null default 1,
  cgpa numeric(3, 2) not null default 0.00
);

-- 2. Courses, Prerequisites, Sections & Enrollments
create table if not exists public.courses (
  course_id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  credit_hours int not null,
  has_lab boolean not null default false
);

create table if not exists public.prerequisites (
  prereq_rule_id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(course_id) on delete cascade,
  prereq_course_id uuid not null references public.courses(course_id) on delete cascade,
  unique (course_id, prereq_course_id)
);

create table if not exists public.sections (
  section_id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(course_id) on delete cascade,
  teacher_id uuid not null references public.teachers(teacher_id) on delete restrict,
  section_name text not null,
  term text not null,
  planned_sessions int not null default 32
);

create table if not exists public.enrollments (
  enrollment_id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(student_id) on delete cascade,
  section_id uuid not null references public.sections(section_id) on delete cascade,
  status text not null default 'enrolled' check (status in ('enrolled', 'dropped', 'completed')),
  final_grade text,
  unique (student_id, section_id)
);

-- 3. Completed Past Results (for Semester GPA, CGPA & Probation)
create table if not exists public.past_results (
  result_id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(student_id) on delete cascade,
  course_id uuid not null references public.courses(course_id) on delete cascade,
  term text not null,
  grade text,
  status text not null default 'completed' check (status in ('completed', 'incomplete', 'withdrawn')),
  unique (student_id, course_id, term)
);

-- 4. Teacher Portal: Attendance Records
create table if not exists public.attendance_records (
  att_id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments(enrollment_id) on delete cascade,
  session_date date not null,
  session_type text not null check (session_type in ('Class', 'Lab')),
  status text not null check (status in ('Present', 'Absent')),
  entered_by text not null,
  updated_at timestamptz not null default now(),
  unique (enrollment_id, session_date, session_type)
);

-- 5. Teacher Portal: Assessments & Marks
create table if not exists public.assessments (
  assessment_id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections(section_id) on delete cascade,
  type text not null check (type in ('Quiz', 'Assignment', 'Mid-Term', 'Lab', 'Project', 'Final')),
  title text not null,
  total_marks numeric(6, 2) not null check (total_marks > 0),
  weight numeric(5, 2) not null check (weight > 0 and weight <= 100),
  assessment_date date not null default current_date,
  entered_by text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.marks (
  mark_id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(assessment_id) on delete cascade,
  enrollment_id uuid not null references public.enrollments(enrollment_id) on delete cascade,
  obtained numeric(6, 2) not null check (obtained >= 0),
  entered_by text not null,
  updated_at timestamptz not null default now(),
  unique (assessment_id, enrollment_id)
);

-- 6. Policy Settings & Audit Logs
create table if not exists public.policy_config (
  policy_id uuid primary key default gen_random_uuid(),
  name text not null,
  class_attendance_threshold numeric(5, 2) not null default 80.00,
  lab_attendance_threshold numeric(5, 2) not null default 80.00,
  warning_absences_margin int not null default 2,
  attendance_edit_window_days int not null default 7,
  probation_cgpa numeric(3, 2) not null default 2.00,
  is_default boolean not null default false
);

create table if not exists public.grade_scale (
  scale_id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.policy_config(policy_id) on delete cascade,
  min_pct numeric(5, 2) not null,
  grade text not null,
  grade_points numeric(3, 2) not null
);

create table if not exists public.policy_logs (
  log_id uuid primary key default gen_random_uuid(),
  changed_by text not null,
  field text not null,
  old_value text,
  new_value text,
  changed_at timestamptz not null default now()
);

create table if not exists public.import_history (
  import_id uuid primary key default gen_random_uuid(),
  data_type text not null,
  file_name text not null,
  imported_by text not null,
  rows_ok int not null default 0,
  rows_failed int not null default 0,
  imported_at timestamptz not null default now()
);
