import pytest
from datetime import datetime, timezone, timedelta
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password, verify_password
from app.db.base import UserRole, UserStatus
from app.db.models.company import Company, User
from app.db.models.enterprise_auth import RefreshToken, EmailVerification, PasswordResetRequest, UserActivityLog
from app.config import get_settings


async def setup_test_data(db: AsyncSession) -> tuple[Company, User]:
    """Creates a company and an Admin user for testing."""
    company = Company(
        company_name="Enterprise Test Company Ltd",
        gstin="27AAACH1111A1Z1",
        pan="AAACH1111A",
        address="123, Enterprise St",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9876543200",
        email="company@enterprisetest.in"
    )
    db.add(company)
    await db.flush()

    raw_password = "SecurePassword123!"
    hashed_pwd = hash_password(raw_password)

    admin = User(
        company_id=company.id,
        full_name="Enterprise Admin",
        email="admin@enterprisetest.in",
        phone="9876543201",
        password_hash=hashed_pwd,
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    db.add(admin)
    await db.flush()

    return company, admin


@pytest.mark.asyncio(loop_scope="session")
async def test_refresh_token_flow(client: AsyncClient, db_session: AsyncSession):
    """Test full refresh token lifecycle: login, refresh, rotation, revocation, and logout."""
    _, admin = await setup_test_data(db_session)

    # 1. Login
    resp = await client.post(
        "/api/v1/auth/login",
        data={"username": admin.email, "password": "SecurePassword123!"}
    )
    assert resp.status_code == 200
    login_data = resp.json()
    assert "access_token" in login_data
    assert "refresh_token" in login_data
    assert login_data["refresh_token"] is not None

    raw_refresh_token = login_data["refresh_token"]

    # 2. Refresh exchange
    resp_refresh = await client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": raw_refresh_token}
    )
    assert resp_refresh.status_code == 200
    refresh_data = resp_refresh.json()
    assert "access_token" in refresh_data
    assert "refresh_token" in refresh_data
    assert refresh_data["refresh_token"] != raw_refresh_token

    new_refresh_token = refresh_data["refresh_token"]

    # 3. Old token rotation validation (old token must be invalid/revoked)
    resp_refresh_old = await client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": raw_refresh_token}
    )
    assert resp_refresh_old.status_code == 401

    # 4. Logout (revokes current refresh token)
    resp_logout = await client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": new_refresh_token}
    )
    assert resp_logout.status_code == 200
    assert resp_logout.json() == {"message": "Logged out successfully."}

    # 5. Exchanging revoked refresh token fails
    resp_refresh_revoked = await client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": new_refresh_token}
    )
    assert resp_refresh_revoked.status_code == 401


@pytest.mark.asyncio(loop_scope="session")
async def test_failed_login_and_lockout(client: AsyncClient, db_session: AsyncSession):
    """Test failed logins increment count and lock user account."""
    settings = get_settings()
    _, admin = await setup_test_data(db_session)

    # 1. Failed attempts
    for _ in range(settings.MAX_LOGIN_ATTEMPTS - 1):
        resp = await client.post(
            "/api/v1/auth/login",
            data={"username": admin.email, "password": "WrongPassword"}
        )
        assert resp.status_code == 401

    # Check database model counter state
    await db_session.refresh(admin)
    assert admin.failed_login_attempts == settings.MAX_LOGIN_ATTEMPTS - 1
    assert admin.account_locked_until is None

    # Final failed attempt locks the account
    resp_lock = await client.post(
        "/api/v1/auth/login",
        data={"username": admin.email, "password": "WrongPassword"}
    )
    assert resp_lock.status_code == 401
    assert "lock" in resp_lock.json()["detail"].lower()

    await db_session.refresh(admin)
    assert admin.failed_login_attempts == settings.MAX_LOGIN_ATTEMPTS
    assert admin.account_locked_until is not None

    # Correct password during lockout should fail
    resp_correct_locked = await client.post(
        "/api/v1/auth/login",
        data={"username": admin.email, "password": "SecurePassword123!"}
    )
    assert resp_correct_locked.status_code == 401
    assert "locked" in resp_correct_locked.json()["detail"].lower()


@pytest.mark.asyncio(loop_scope="session")
async def test_change_and_recover_password(client: AsyncClient, db_session: AsyncSession):
    """Test change-password and recovery workflow (forgot and reset)."""
    _, admin = await setup_test_data(db_session)

    # Login to get authorization headers
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": admin.email, "password": "SecurePassword123!"}
    )
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Change password
    resp_change = await client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "SecurePassword123!", "new_password": "NewSecurePassword123!"},
        headers=headers
    )
    assert resp_change.status_code == 200

    # Login with old password fails
    login_old_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": admin.email, "password": "SecurePassword123!"}
    )
    assert login_old_resp.status_code == 401

    # Login with new password succeeds
    login_new_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": admin.email, "password": "NewSecurePassword123!"}
    )
    assert login_new_resp.status_code == 200

    # 2. Forgot password request
    resp_forgot = await client.post(
        "/api/v1/auth/forgot-password",
        json={"email": admin.email}
    )
    assert resp_forgot.status_code == 200

    # Retrieve reset token from DB
    reset_res = await db_session.execute(
        select(PasswordResetRequest).filter(PasswordResetRequest.user_id == admin.id)
    )
    reset_req = reset_res.scalars().first()
    assert reset_req is not None
    assert reset_req.used is False

    # 3. Reset password using token
    resp_reset = await client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_req.reset_token, "new_password": "RecoveryPassword123!"}
    )
    assert resp_reset.status_code == 200

    # Verify token marked used
    await db_session.refresh(reset_req)
    assert reset_req.used is True

    # Login with recovery password succeeds
    login_rec_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": admin.email, "password": "RecoveryPassword123!"}
    )
    assert login_rec_resp.status_code == 200


@pytest.mark.asyncio(loop_scope="session")
async def test_email_verification(client: AsyncClient, db_session: AsyncSession):
    """Test requesting verification token and verifying email address."""
    _, admin = await setup_test_data(db_session)

    # email_verified should start as False (default)
    assert admin.email_verified is False

    # 1. Send verification request
    resp_send = await client.post(
        "/api/v1/auth/send-verification",
        json={"email": admin.email}
    )
    assert resp_send.status_code == 200

    # Retrieve verification request from DB
    verification_res = await db_session.execute(
        select(EmailVerification).filter(EmailVerification.user_id == admin.id)
    )
    verification_req = verification_res.scalars().first()
    assert verification_req is not None
    assert verification_req.verified is False

    # 2. Verify email
    resp_verify = await client.post(
        "/api/v1/auth/verify-email",
        json={"token": verification_req.verification_token}
    )
    assert resp_verify.status_code == 200

    # Verify columns in database
    await db_session.refresh(verification_req)
    await db_session.refresh(admin)
    assert verification_req.verified is True
    assert admin.email_verified is True


@pytest.mark.asyncio(loop_scope="session")
async def test_user_activity_logs(client: AsyncClient, db_session: AsyncSession):
    """Test user activities logins, logouts, etc. write audit history to user_activity_logs table."""
    _, admin = await setup_test_data(db_session)

    # Initial login triggers activity log
    resp = await client.post(
        "/api/v1/auth/login",
        data={"username": admin.email, "password": "SecurePassword123!"}
    )
    assert resp.status_code == 200
    refresh_token = resp.json()["refresh_token"]

    # Logout triggers activity log
    resp_logout = await client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": refresh_token}
    )
    assert resp_logout.status_code == 200

    # Query activity logs in database
    log_res = await db_session.execute(
        select(UserActivityLog).filter(UserActivityLog.user_id == admin.id)
    )
    logs = log_res.scalars().all()
    actions = [log.action for log in logs]

    assert "LOGIN" in actions
    assert "LOGOUT" in actions
