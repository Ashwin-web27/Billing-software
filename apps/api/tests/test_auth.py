import uuid
from decimal import Decimal
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password, verify_password, validate_password_strength
from app.shared.utils.jwt import create_access_token
from app.db.models.company import Company, User
from app.db.base import UserRole, UserStatus
from app.modules.auth.repository import AuthRepository


def test_password_utilities():
    """
    Test password hashing, verification and strength checker.
    """
    # 1. Hashing and verification
    pwd = "SecurePassword123!"
    hashed = hash_password(pwd)
    assert hashed != pwd
    assert verify_password(pwd, hashed) is True
    assert verify_password("WrongPassword123!", hashed) is False

    # 2. Strength Validation
    # Too short
    ok, err = validate_password_strength("Short1!")
    assert ok is False
    assert "at least 8" in err

    # No uppercase
    ok, err = validate_password_strength("lowercase123!")
    assert ok is False
    assert "uppercase" in err

    # No lowercase
    ok, err = validate_password_strength("UPPERCASE123!")
    assert ok is False
    assert "lowercase" in err

    # No digits
    ok, err = validate_password_strength("NoDigitsHere!")
    assert ok is False
    assert "number" in err

    # No special character
    ok, err = validate_password_strength("NoSpecialChar123")
    assert ok is False
    assert "special character" in err

    # Strong password
    ok, err = validate_password_strength("ValidPassword1!")
    assert ok is True
    assert err == ""


@pytest.mark.asyncio(loop_scope="session")
async def test_authentication_flow(client: AsyncClient, db_session: AsyncSession):
    """
    Test user authentication, token generation, profile retrieval,
    and Role-Based Access Control (RBAC).
    """
    # 1. Setup Company and Users (Admin & Staff)
    company = Company(
        company_name="Auth Test Company Ltd",
        gstin="27AAACH1111A1Z1",
        pan="AAACH1111A",
        address="789, Auth Lane",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9876543222",
        email="company@authtest.in"
    )
    db_session.add(company)
    await db_session.flush()

    raw_password = "SecurePassword123!"
    hashed_pwd = hash_password(raw_password)

    admin_user = User(
        company_id=company.id,
        full_name="System Administrator",
        email="admin@authtest.in",
        phone="9876543201",
        password_hash=hashed_pwd,
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    
    staff_user = User(
        company_id=company.id,
        full_name="Regular Staff member",
        email="staff@authtest.in",
        phone="9876543202",
        password_hash=hashed_pwd,
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE
    )

    inactive_user = User(
        company_id=company.id,
        full_name="Inactive user",
        email="inactive@authtest.in",
        phone="9876543203",
        password_hash=hashed_pwd,
        role=UserRole.STAFF,
        status=UserStatus.INACTIVE
    )

    db_session.add_all([admin_user, staff_user, inactive_user])
    await db_session.flush()

    # 2. Test Login: Inactive User
    login_inactive_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "inactive@authtest.in", "password": raw_password}
    )
    assert login_inactive_resp.status_code == 401
    assert login_inactive_resp.json()["error_code"] == "UNAUTHORIZED"
    assert "inactive" in login_inactive_resp.json()["detail"].lower()

    # 3. Test Login: Invalid Credentials
    login_wrong_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@authtest.in", "password": "WrongPassword123!"}
    )
    assert login_wrong_resp.status_code == 401
    assert login_wrong_resp.json()["error_code"] == "UNAUTHORIZED"

    # 4. Test Login: Admin Success
    login_admin_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@authtest.in", "password": raw_password}
    )
    assert login_admin_resp.status_code == 200
    admin_token_data = login_admin_resp.json()
    assert "access_token" in admin_token_data
    assert admin_token_data["token_type"] == "bearer"
    assert admin_token_data["user"]["role"] == "ADMIN"
    
    admin_token = admin_token_data["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 5. Test Login: Staff Success
    login_staff_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "staff@authtest.in", "password": raw_password}
    )
    assert login_staff_resp.status_code == 200
    staff_token_data = login_staff_resp.json()
    staff_token = staff_token_data["access_token"]
    staff_headers = {"Authorization": f"Bearer {staff_token}"}

    # 6. Test Profile Retrieval (/me)
    me_resp = await client.get("/api/v1/auth/me", headers=admin_headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "admin@authtest.in"
    assert me_resp.json()["full_name"] == "System Administrator"

    # 7. Test RBAC: Admin Test endpoint
    # Admin accesses admin-test (succeeds)
    admin_test_resp = await client.get("/api/v1/auth/admin-test", headers=admin_headers)
    assert admin_test_resp.status_code == 200
    assert admin_test_resp.json() == "admin check passed"

    # Staff accesses admin-test (fails with 403 Forbidden)
    staff_admin_test_resp = await client.get("/api/v1/auth/admin-test", headers=staff_headers)
    assert staff_admin_test_resp.status_code == 403
    assert staff_admin_test_resp.json()["error_code"] == "FORBIDDEN"

    # 8. Test RBAC: Staff Test endpoint
    # Staff accesses staff-test (succeeds)
    staff_test_resp = await client.get("/api/v1/auth/staff-test", headers=staff_headers)
    assert staff_test_resp.status_code == 200
    assert staff_test_resp.json() == "staff check passed"

    # Admin accesses staff-test (succeeds, admin inherits staff permissions)
    admin_staff_test_resp = await client.get("/api/v1/auth/staff-test", headers=admin_headers)
    assert admin_staff_test_resp.status_code == 200
    assert admin_staff_test_resp.json() == "staff check passed"

    # Unauthorized accesses staff-test (fails with 401 Unauthorized)
    unauthorized_test_resp = await client.get("/api/v1/auth/staff-test")
    assert unauthorized_test_resp.status_code == 401

    # 9. Test JWT signature validation/expiration error handling
    invalid_headers = {"Authorization": "Bearer invalid.jwt.signature"}
    invalid_resp = await client.get("/api/v1/auth/me", headers=invalid_headers)
    assert invalid_resp.status_code == 401
    assert invalid_resp.json()["error_code"] == "UNAUTHORIZED"
