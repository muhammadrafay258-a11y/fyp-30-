import os
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from svix.webhooks import Webhook, WebhookVerificationError
from app.database import get_db
from app.models import Student, User
from app.seed import enroll_student_with_starter_data

router = APIRouter(prefix="/api/webhooks", tags=["Webhooks"])


def _extract_primary_email(data: dict) -> str:
    primary_id = data.get("primary_email_address_id")
    for item in data.get("email_addresses") or []:
        if item.get("id") == primary_id and item.get("email_address"):
            return str(item["email_address"]).strip().lower()
    for item in data.get("email_addresses") or []:
        if item.get("email_address"):
            return str(item["email_address"]).strip().lower()
    return ""


@router.post("/clerk")
async def clerk_webhook(request: Request, db: Session = Depends(get_db)):
    webhook_secret = os.getenv("CLERK_WEBHOOK_SECRET", "").strip()
    if not webhook_secret:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="CLERK_WEBHOOK_SECRET is not configured.",
        )

    raw_body = await request.body()
    headers = {
        "svix-id": request.headers.get("svix-id", ""),
        "svix-timestamp": request.headers.get("svix-timestamp", ""),
        "svix-signature": request.headers.get("svix-signature", ""),
    }

    try:
        wh = Webhook(webhook_secret)
        event = wh.verify(raw_body, headers)
    except WebhookVerificationError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Clerk webhook signature.",
        )

    event_type = event.get("type")
    data = event.get("data") or {}
    clerk_id = data.get("id")
    if not clerk_id:
        return {"ok": True, "ignored": True}

    if event_type == "user.created":
        # Idempotent: ignore if already mapped
        if db.query(User).filter(User.clerk_id == clerk_id).first():
            return {"ok": True, "status": "already_exists"}

        email = _extract_primary_email(data) or f"{clerk_id}@clerk.local"
        # Do not auto-link by email alone
        if db.query(User).filter(func.lower(User.email) == email).first():
            return {"ok": True, "status": "email_conflict_skipped"}

        first = str(data.get("first_name") or "").strip()
        last = str(data.get("last_name") or "").strip()
        full_name = f"{first} {last}".strip() or email.split("@")[0]
        reg_no = f"CIIT/CLERK-{clerk_id[-8:].upper()}/WAH"

        new_user = User(
            clerk_id=clerk_id,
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
        return {"ok": True, "status": "created"}

    if event_type == "user.updated":
        user = db.query(User).filter(User.clerk_id == clerk_id).first()
        if not user:
            return {"ok": True, "status": "not_found"}

        first = str(data.get("first_name") or "").strip()
        last = str(data.get("last_name") or "").strip()
        full_name = f"{first} {last}".strip()
        if full_name:
            user.name = full_name

        email = _extract_primary_email(data)
        if email and email != user.email.lower():
            collision = db.query(User).filter(func.lower(User.email) == email, User.user_id != user.user_id).first()
            if not collision:
                user.email = email
        db.commit()
        return {"ok": True, "status": "updated"}

    if event_type == "user.deleted":
        user = db.query(User).filter(User.clerk_id == clerk_id).first()
        if user:
            # Preserve referential integrity for enrollments/marks/attendance by soft-deactivating
            user.is_active = False
            db.commit()
        return {"ok": True, "status": "deactivated"}

    return {"ok": True, "ignored": event_type}
