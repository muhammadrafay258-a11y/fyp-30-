import os
import sys
import time
from pathlib import Path
from unittest.mock import patch
import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent))

# Generate temporary RSA keypair for cryptographic RS256 Clerk JWT verification tests
private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
private_pem = private_key.private_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PrivateFormat.PKCS8,
    encryption_algorithm=serialization.NoEncryption(),
)
public_pem = private_key.public_key().public_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PublicFormat.SubjectPublicKeyInfo,
).decode("utf-8")

# Override CLERK_JWT_KEY in-process so Clerk's authenticate_request verifies against our test RSA keypair
os.environ["CLERK_JWT_KEY"] = public_pem
os.environ["CLERK_AUTHORIZED_PARTIES"] = "http://localhost:5173,http://localhost:3000"

from app.database import SessionLocal
from app.main import app
from app.models import Enrollment, Student, User
from app.seed import ensure_seed_data


def make_clerk_jwt(sub: str, exp_offset: int = 300, azp: str = "http://localhost:5173") -> str:
    now = int(time.time())
    payload = {
        "sub": sub,
        "iat": now,
        "nbf": now - 5,
        "exp": now + exp_offset,
        "azp": azp,
        "iss": "https://moral-basilisk-1889.clerk.accounts.dev",
    }
    return jwt.encode(payload, private_pem, algorithm="RS256")


def run_tests():
    db = SessionLocal()
    ensure_seed_data(db)

    student_user = db.query(User).filter(User.role == "student").first()
    teacher_user = db.query(User).filter(User.role == "teacher").first()
    admin_user = db.query(User).filter(User.role == "admin").first()

    orig_student_clerk = student_user.clerk_id
    orig_teacher_clerk = teacher_user.clerk_id
    orig_admin_clerk = admin_user.clerk_id

    test_student_clerk = "user_test_student_001"
    test_teacher_clerk = "user_test_teacher_001"
    test_admin_clerk = "user_test_admin_001"
    test_provision_clerk = "user_test_provision_001"
    test_link_clerk = "user_test_link_001"
    link_target = (
        db.query(User)
        .join(Student, Student.user_id == User.user_id)
        .join(Enrollment, Enrollment.student_id == Student.student_id)
        .filter(
            User.role == "student",
            User.clerk_id.is_(None),
            User.user_id != student_user.user_id,
        )
        .first()
    )
    assert link_target is not None
    link_target_student = db.query(Student).filter(Student.user_id == link_target.user_id).first()
    link_target_id = link_target.user_id
    link_target_clerk = link_target.clerk_id
    placeholder_user = User(
        clerk_id=test_link_clerk,
        name="Temporary Link Test",
        email="temporary.link.test@example.com",
        reg_no="CIIT/CLERK-TESTLINK/WAH",
        password_hash=None,
        role="student",
        is_active=True,
    )
    db.add(placeholder_user)
    db.flush()
    placeholder_user_id = placeholder_user.user_id
    db.add(
        Student(
            user_id=placeholder_user.user_id,
            reg_no=placeholder_user.reg_no,
            department="Software Engineering",
            program="BS Software Engineering",
            class_name="BSE-1A",
            semester=1,
            cgpa=0.00,
        )
    )

    try:
        student_user.clerk_id = test_student_clerk
        teacher_user.clerk_id = test_teacher_clerk
        admin_user.clerk_id = test_admin_clerk
        db.commit()

        with TestClient(app) as client:
            # 1. Health check
            r = client.get("/api/health")
            assert r.status_code == 200 and r.json()["status"] == "success", r.text
            print("PASS: /api/health connected to PostgreSQL demo")

            # 2. Missing Bearer token -> 401
            assert client.get("/api/auth/me").status_code == 401
            assert client.get("/api/users/me").status_code == 401
            assert client.get("/api/admin/users").status_code == 401
            print("PASS: Unauthenticated requests rejected with 401")

            # 3. Malformed / invalid signature JWT -> 401
            assert client.get("/api/auth/me", headers={"Authorization": "Bearer not.a.jwt"}).status_code == 401
            print("PASS: Invalid JWT rejected with 401")

            # 4. Expired JWT -> 401
            expired_tok = make_clerk_jwt(test_student_clerk, exp_offset=-60)
            assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_tok}"}).status_code == 401
            print("PASS: Expired JWT rejected with 401")

            # 5. Unauthorized party (azp) -> 401
            bad_azp_tok = make_clerk_jwt(test_student_clerk, azp="https://evil.example.com")
            assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {bad_azp_tok}"}).status_code == 401
            print("PASS: Unauthorized party (azp) rejected with 401")

            # 6. Valid Student JWT -> /api/auth/me & /api/users/me + RBAC checks
            stu_tok = make_clerk_jwt(test_student_clerk)
            r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {stu_tok}"})
            assert r.status_code == 200, r.text
            assert r.json()["role"] == "student" and r.json()["clerkId"] == test_student_clerk

            r2 = client.get("/api/users/me", headers={"Authorization": f"Bearer {stu_tok}"})
            assert r2.status_code == 200 and r2.json()["userId"] == str(student_user.user_id)

            assert client.get("/api/admin/users", headers={"Authorization": f"Bearer {stu_tok}"}).status_code == 403
            assert client.get("/api/teacher/workspace", headers={"Authorization": f"Bearer {stu_tok}"}).status_code == 403
            r_stu_dash = client.get("/api/student/dashboard", headers={"Authorization": f"Bearer {stu_tok}"})
            assert r_stu_dash.status_code == 200 and r_stu_dash.json()["student"]["regNo"] == student_user.reg_no
            print("PASS: Student JWT verified, DB role retrieved, student cannot access teacher/admin routes")

            # 7. Valid Teacher JWT -> RBAC checks
            tch_tok = make_clerk_jwt(test_teacher_clerk)
            r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {tch_tok}"})
            assert r.status_code == 200 and r.json()["role"] == "teacher"
            assert client.get("/api/admin/users", headers={"Authorization": f"Bearer {tch_tok}"}).status_code == 403
            assert client.get("/api/teacher/workspace", headers={"Authorization": f"Bearer {tch_tok}"}).status_code == 200
            print("PASS: Teacher JWT verified, teacher accesses teacher workspace, blocked from admin")

            # 8. Valid Admin JWT -> /api/admin/users
            adm_tok = make_clerk_jwt(test_admin_clerk)
            r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {adm_tok}"})
            assert r.status_code == 200 and r.json()["role"] == "admin"
            r_users = client.get("/api/admin/users", headers={"Authorization": f"Bearer {adm_tok}"})
            assert r_users.status_code == 200 and len(r_users.json()["users"]) >= 6
            assert "passwordHash" not in r_users.json()["users"][0]
            print("PASS: Admin JWT verified and /api/admin/users authorized")

            # 9. Controlled provisioning for unmapped Clerk user (must provision strictly as student)
            prov_tok = make_clerk_jwt(test_provision_clerk)
            assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {prov_tok}"}).status_code == 403
            r_prov = client.post(
                "/api/auth/provision",
                headers={"Authorization": f"Bearer {prov_tok}"},
                json={"firstName": "Test", "lastName": "Student", "email": "test.provision@cuiwah.edu.pk"},
            )
            assert r_prov.status_code == 200, r_prov.text
            assert r_prov.json()["role"] == "student" and r_prov.json()["clerkId"] == test_provision_clerk
            print("PASS: Controlled student provisioning works and never elevates privileges")

            # 10. Existing student records can only be linked with both matching registration number and verified email
            link_tok = make_clerk_jwt(test_link_clerk)
            profile_details = {
                "firstName": "",
                "lastName": "",
                "email": link_target.email,
                "verifiedEmail": link_target.email,
            }
            with patch(
                "app.routers.auth._fetch_clerk_profile_details",
                return_value={**profile_details, "verifiedEmail": "unmatched@example.com"},
            ):
                r_mismatch = client.post(
                    "/api/auth/link-student",
                    headers={"Authorization": f"Bearer {link_tok}"},
                    json={"regNo": link_target_student.reg_no},
                )
                assert r_mismatch.status_code == 404, r_mismatch.text

            with patch(
                "app.routers.auth._fetch_clerk_profile_details",
                return_value={**profile_details, "verifiedEmail": ""},
            ):
                r_unverified = client.post(
                    "/api/auth/link-student",
                    headers={"Authorization": f"Bearer {link_tok}"},
                    json={"regNo": link_target_student.reg_no},
                )
                assert r_unverified.status_code == 403, r_unverified.text

            with patch(
                "app.routers.auth._fetch_clerk_profile_details",
                return_value=profile_details,
            ):
                r_link = client.post(
                    "/api/auth/link-student",
                    headers={"Authorization": f"Bearer {link_tok}"},
                    json={"regNo": link_target_student.reg_no},
                )
                assert r_link.status_code == 200, r_link.text
                assert r_link.json()["userId"] == str(link_target_id)
                r_linked_dash = client.get(
                    "/api/student/dashboard",
                    headers={"Authorization": f"Bearer {link_tok}"},
                )
                assert r_linked_dash.status_code == 200, r_linked_dash.text
                assert r_linked_dash.json()["enrolledCourses"]
            unlinked_source = db.query(User).filter(User.user_id == placeholder_user_id).first()
            assert unlinked_source is not None and unlinked_source.clerk_id is None
            print("PASS: Student linking requires verified matching identity and loads only the linked student's records")

    finally:
        # Restore original clerk_id values and delete temporary provisioned test user
        temp_u = db.query(User).filter(User.clerk_id == test_provision_clerk).first()
        if temp_u:
            db.query(Student).filter(Student.user_id == temp_u.user_id).delete()
            db.delete(temp_u)
        linked_target = db.query(User).filter(User.user_id == link_target_id).first()
        if linked_target:
            linked_target.clerk_id = link_target_clerk
        placeholder_u = db.query(User).filter(User.user_id == placeholder_user_id).first()
        if placeholder_u:
            db.query(Student).filter(Student.user_id == placeholder_u.user_id).delete()
            db.delete(placeholder_u)
        student_user.clerk_id = orig_student_clerk
        teacher_user.clerk_id = orig_teacher_clerk
        admin_user.clerk_id = orig_admin_clerk
        db.commit()
        db.close()


if __name__ == "__main__":
    run_tests()
