from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Enrollment, PastResult, Student, User
from app.security import (
    get_clerk_client,
    get_current_user,
    serialize_db_user,
    verify_clerk_request,
)
from app.seed import enroll_student_with_starter_data

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
users_router = APIRouter(prefix="/api/users", tags=["Users"])


class AuthUserResponse(BaseModel):
    userId: str
    clerkId: Optional[str] = None
    email: str
    firstName: str
    lastName: str
    name: str
    role: str
    isActive: bool
    studentId: Optional[str] = None
    teacherId: Optional[str] = None
    department: str = ""
    identifier: str


class ProvisionAccountRequest(BaseModel):
    firstName: Optional[str] = None
    lastName: Optional[str] = None
    email: Optional[str] = None
    regNo: Optional[str] = None


class LinkStudentRequest(BaseModel):
    regNo: str


def _fetch_clerk_profile_details(clerk_user_id: str) -> Dict[str, str]:
    try:
        client = get_clerk_client()
        cu = client.users.get(user_id=clerk_user_id)
        first_name = getattr(cu, "first_name", None) or ""
        last_name = getattr(cu, "last_name", None) or ""
        primary_email = ""
        verified_primary_email = ""
        primary_id = getattr(cu, "primary_email_address_id", None)
        for email_obj in getattr(cu, "email_addresses", None) or []:
            if getattr(email_obj, "id", None) == primary_id:
                primary_email = getattr(email_obj, "email_address", "") or ""
                verification = getattr(email_obj, "verification", None)
                verification_status = getattr(verification, "status", None)
                if getattr(verification_status, "value", verification_status) == "verified":
                    verified_primary_email = primary_email
                break
        if not primary_email and getattr(cu, "email_addresses", None):
            email_obj = cu.email_addresses[0]
            primary_email = getattr(email_obj, "email_address", "") or ""
            verification = getattr(email_obj, "verification", None)
            verification_status = getattr(verification, "status", None)
            if getattr(verification_status, "value", verification_status) == "verified":
                verified_primary_email = primary_email
        return {
            "firstName": first_name.strip(),
            "lastName": last_name.strip(),
            "email": primary_email.strip().lower(),
            "verifiedEmail": verified_primary_email.strip().lower(),
        }
    except Exception:
        return {"firstName": "", "lastName": "", "email": "", "verifiedEmail": ""}


@router.get("/me", response_model=AuthUserResponse)
def get_auth_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return AuthUserResponse(**current_user)


@users_router.get("/me", response_model=AuthUserResponse)
def get_users_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return AuthUserResponse(**current_user)


@router.post("/link-student", response_model=AuthUserResponse)
def link_clerk_to_student(
    payload: LinkStudentRequest,
    claims: Dict[str, Any] = Depends(verify_clerk_request),
    db: Session = Depends(get_db),
):
    clerk_user_id = str(claims["sub"])
    clean_reg = payload.regNo.strip().upper()
    if not clean_reg:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Registration number is required.")

    profile = _fetch_clerk_profile_details(clerk_user_id)
    verified_email = profile["verifiedEmail"]
    if not verified_email:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Verify your primary email address with Clerk before linking a student record.",
        )

    target_user = (
        db.query(User)
        .join(Student, Student.user_id == User.user_id)
        .filter(
            func.upper(Student.reg_no) == clean_reg,
            func.lower(User.email) == verified_email,
            User.role == "student",
        )
        .with_for_update()
        .first()
    )
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No student record matches that registration number and your verified Clerk email.",
        )
    if not target_user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This student account is inactive.")
    if target_user.clerk_id and target_user.clerk_id != clerk_user_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This student record is already linked to another Clerk account. Ask an Administrator for help.",
        )

    current_user = (
        db.query(User)
        .filter(User.clerk_id == clerk_user_id)
        .with_for_update()
        .first()
    )
    if current_user and not current_user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account has been deactivated by the Admin.")
    if current_user and current_user.user_id == target_user.user_id:
        return AuthUserResponse(**serialize_db_user(target_user, db))

    current_student = None
    if current_user:
        if current_user.role != "student":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This Clerk account is linked to another AIMS profile. Ask an Administrator to change the link.",
            )
        current_student = (
            db.query(Student)
            .filter(Student.user_id == current_user.user_id)
            .with_for_update()
            .first()
        )
        if not current_student:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="The current student profile is incomplete.")
        has_enrollments = db.query(Enrollment).filter(Enrollment.student_id == current_student.student_id).first()
        has_past_results = db.query(PastResult).filter(PastResult.student_id == current_student.student_id).first()
        if has_enrollments or has_past_results:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="The current student profile contains academic records and cannot be relinked.",
            )

    try:
        if current_user:
            current_user.clerk_id = None
            db.flush()
        target_user.clerk_id = clerk_user_id
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This Clerk account or student record was linked by another request. Refresh and try again.",
        )

    db.refresh(target_user)
    return AuthUserResponse(**serialize_db_user(target_user, db))


@router.post("/provision", response_model=AuthUserResponse)
def provision_clerk_user(
    payload: ProvisionAccountRequest,
    claims: Dict[str, Any] = Depends(verify_clerk_request),
    db: Session = Depends(get_db),
):
    """
    Controlled account provisioning for newly registered Clerk users.
    - Never overwrites existing users or roles.
    - Never links accounts solely by matching email address.
    - Never grants teacher or admin privileges (always provisions as 'student').
    """
    clerk_user_id = str(claims["sub"])

    existing = db.query(User).filter(User.clerk_id == clerk_user_id).first()
    if existing:
        if not existing.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account has been deactivated by the Admin.",
            )
        return AuthUserResponse(**serialize_db_user(existing, db))

    clerk_profile = _fetch_clerk_profile_details(clerk_user_id)
    email = (
        clerk_profile["email"]
        or str(claims.get("email") or "").strip().lower()
        or str(payload.email or "").strip().lower()
    )
    if not email:
        email = f"{clerk_user_id}@clerk.local"

    # Security rule: do not link accounts solely because email addresses match
    email_collision = db.query(User).filter(func.lower(User.email) == email).first()
    if email_collision:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "An existing AIMS account already uses this email. "
                "Ask an Administrator to link your Clerk account safely."
            ),
        )

    first_name = (
        clerk_profile["firstName"]
        or str(payload.firstName or "").strip()
        or str(claims.get("given_name") or "").strip()
    )
    last_name = (
        clerk_profile["lastName"]
        or str(payload.lastName or "").strip()
        or str(claims.get("family_name") or "").strip()
    )
    full_name = f"{first_name} {last_name}".strip() or email.split("@")[0]

    clean_reg = str(payload.regNo or "").strip().upper()
    if clean_reg and db.query(Student).filter(func.upper(Student.reg_no) == clean_reg).first():
        clean_reg = ""
    reg_no = clean_reg or f"CIIT/CLERK-{clerk_user_id[-8:].upper()}/WAH"

    new_user = User(
        clerk_id=clerk_user_id,
        name=full_name,
        email=email,
        reg_no=reg_no,
        password_hash=None,
        role="student",
        is_active=True,
    )
    db.add(new_user)
    db.flush()

    new_student = Student(
        user_id=new_user.user_id,
        reg_no=reg_no,
        department="Software Engineering",
        program="BS Software Engineering",
        class_name="BSE-4A",
        semester=4,
        cgpa=3.71,
    )
    db.add(new_student)
    db.flush()
    enroll_student_with_starter_data(db, new_student)
    db.commit()
    db.refresh(new_user)
    return AuthUserResponse(**serialize_db_user(new_user, db))
