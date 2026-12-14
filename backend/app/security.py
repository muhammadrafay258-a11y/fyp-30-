import hashlib
import hmac
import os
import secrets
from pathlib import Path
from typing import Any, Dict, List, Optional
from clerk_backend_api import Clerk
from clerk_backend_api.security import AuthenticateRequestOptions
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Student, Teacher, User

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)


def _clean_env_value(val: Optional[str]) -> str:
    if not val:
        return ""
    cleaned = val.strip()
    while cleaned.endswith("\\"):
        cleaned = cleaned[:-1].strip()
    return cleaned


def get_clerk_secret_key() -> str:
    return _clean_env_value(os.getenv("CLERK_SECRET_KEY"))


def get_clerk_jwt_key() -> Optional[str]:
    raw = _clean_env_value(os.getenv("CLERK_JWT_KEY"))
    if not raw:
        return None
    normalized = raw.replace("\\n", "\n").strip()
    return normalized or None


def get_authorized_parties() -> List[str]:
    raw = _clean_env_value(os.getenv("CLERK_AUTHORIZED_PARTIES"))
    if not raw:
        return []
    return [part.strip().rstrip("\\").rstrip("/") for part in raw.split(",") if part.strip()]


def get_clerk_client() -> Clerk:
    secret = get_clerk_secret_key()
    return Clerk(bearer_auth=secret)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"pbkdf2_sha256${salt}${digest.hex()}"


def verify_password(password: str, stored_hash: Optional[str]) -> bool:
    if not stored_hash:
        return False
    if stored_hash.startswith("pbkdf2_sha256$"):
        parts = stored_hash.split("$")
        if len(parts) != 3:
            return False
        _, salt, expected_hex = parts
        digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
        return hmac.compare_digest(digest.hex(), expected_hex)
    return hmac.compare_digest(password, stored_hash)


def _extract_bearer_token(request: Request) -> str:
    auth_header = request.headers.get("authorization") or request.headers.get("Authorization")
    if not auth_header:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer token.",
        )
    parts = auth_header.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Authorization header format.",
        )
    return parts[1].strip()


def verify_clerk_request(request: Request) -> Dict[str, Any]:
    _extract_bearer_token(request)

    secret_key = get_clerk_secret_key()
    jwt_key = get_clerk_jwt_key()
    authorized_parties = get_authorized_parties()

    if not secret_key and not jwt_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Clerk backend verification keys are not configured.",
        )

    options = AuthenticateRequestOptions(
        secret_key=secret_key or None,
        jwt_key=jwt_key,
        authorized_parties=authorized_parties or None,
    )

    try:
        client = get_clerk_client()
        request_state = client.authenticate_request(request, options)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Token verification failed: {exc}",
        )

    if not getattr(request_state, "is_signed_in", False) or not getattr(request_state, "payload", None):
        reason = getattr(request_state, "reason", None) or "Invalid or expired token"
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Authentication failed: {reason}",
        )

    payload = dict(request_state.payload)
    if not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing verified subject claim.",
        )
    return payload


def serialize_db_user(user: User, db: Session) -> Dict[str, Any]:
    parts = (user.name or "").strip().split(" ", 1)
    first_name = parts[0] if parts and parts[0] else ""
    last_name = parts[1] if len(parts) > 1 else ""

    teacher_id = None
    student_id = None
    department = "Administration" if user.role == "admin" else ""

    if user.role == "teacher":
        t = db.query(Teacher).filter(Teacher.user_id == user.user_id).first()
        if t:
            teacher_id = str(t.teacher_id)
            department = t.department
    elif user.role == "student":
        st = db.query(Student).filter(Student.user_id == user.user_id).first()
        if st:
            student_id = str(st.student_id)
            department = st.department

    return {
        "userId": str(user.user_id),
        "clerkId": user.clerk_id,
        "teacherId": teacher_id,
        "studentId": student_id,
        "identifier": user.reg_no or user.email,
        "name": user.name,
        "firstName": first_name,
        "lastName": last_name,
        "email": user.email,
        "role": user.role,
        "isActive": bool(user.is_active),
        "department": department,
    }


def get_current_user(
    claims: Dict[str, Any] = Depends(verify_clerk_request),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    clerk_user_id = str(claims["sub"])
    user = db.query(User).filter(User.clerk_id == clerk_user_id).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Authenticated Clerk account is not linked to an AIMS user profile yet.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated by the Admin.",
        )

    return serialize_db_user(user, db)


def require_student(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if current_user.get("role") != "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Student access required.",
        )
    return current_user


def require_teacher(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if current_user.get("role") != "teacher":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Teacher access required.",
        )
    return current_user


def require_admin(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required.",
        )
    return current_user


def require_role(*allowed_roles: str):
    def _checker(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if user.get("role") not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return user

    return _checker
