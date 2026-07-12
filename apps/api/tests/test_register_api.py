import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password, verify_password
from app.db.base import UserRole, UserStatus
from app.db.models.company import Company, User


async def setup_test_data(db: AsyncSession) -> tuple[Company, User, User]:
    """
    Creates a company and two users (one ADMIN, one STAFF) for testing.
    """
    company = Company(
        company_name="Register Test Company Ltd",
        gstin="27AAACH1111A1Z1",
        pan="AAACH1111A",
        address="123, Registration St",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9876543200",
        email="company@registertest.in"
    )
    db.add(company)
    await db.flush()

    raw_password = "SecurePassword123!"
    hashed_pwd = hash_password(raw_password)

    admin = User(
        company_id=company.id,
        full_name="Test Administrator",
        email="admin@registertest.in",
        phone="9876543201",
        password_hash=hashed_pwd,
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )

    staff = User(
        company_id=company.id,
        full_name="Test Staff Member",
        email="staff@registertest.in",
        phone="9876543202",
        password_hash=hashed_pwd,
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE
    )

    db.add_all([admin, staff])
    await db.flush()

    return company, admin, staff


async def get_auth_headers(client: AsyncClient, email: str, password: str = "SecurePassword123!") -> dict[str, str]:
    """
    Authenticates a user and returns their JWT authorization header.
    """
    resp = await client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": password}
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio(loop_scope="session")
async def test_admin_can_register_staff(client: AsyncClient, db_session: AsyncSession):
    """
    Test that an authenticated Admin can successfully register a new staff user.
    """
    _, admin, _ = await setup_test_data(db_session)
    admin_headers = await get_auth_headers(client, admin.email)

    payload = {
        "full_name": "New Staff Member",
        "email": "new.staff@registertest.in",
        "phone": "9876543210",
        "password": "NewSecurePassword123!"
    }

    resp = await client.post("/api/v1/auth/register", json=payload, headers=admin_headers)
    assert resp.status_code == 201
    res_data = resp.json()
    assert res_data["message"] == "Staff registered successfully."
    assert res_data["user"]["full_name"] == "New Staff Member"
    assert res_data["user"]["email"] == "new.staff@registertest.in"
    assert res_data["user"]["phone"] == "9876543210"
    assert res_data["user"]["role"] == "STAFF"
    assert res_data["user"]["status"] == "ACTIVE"
    assert res_data["user"]["company_id"] == str(admin.company_id)

    # Verify database state
    user_res = await db_session.execute(
        select(User).filter(User.email == "new.staff@registertest.in")
    )
    new_user = user_res.scalars().first()
    assert new_user is not None
    assert verify_password("NewSecurePassword123!", new_user.password_hash) is True


@pytest.mark.asyncio(loop_scope="session")
async def test_staff_cannot_register_staff(client: AsyncClient, db_session: AsyncSession):
    """
    Test that a Staff member cannot register other staff (receives 403 Forbidden).
    """
    _, _, staff = await setup_test_data(db_session)
    staff_headers = await get_auth_headers(client, staff.email)

    payload = {
        "full_name": "Invalid Staff Member",
        "email": "invalid.staff@registertest.in",
        "phone": "9876543211",
        "password": "NewSecurePassword123!"
    }

    resp = await client.post("/api/v1/auth/register", json=payload, headers=staff_headers)
    assert resp.status_code == 403
    assert resp.json()["error_code"] == "FORBIDDEN"


@pytest.mark.asyncio(loop_scope="session")
async def test_register_duplicate_email(client: AsyncClient, db_session: AsyncSession):
    """
    Test that registering an email that already exists returns a 409 Conflict error.
    """
    _, admin, staff = await setup_test_data(db_session)
    admin_headers = await get_auth_headers(client, admin.email)

    # Try to register using staff's email
    payload = {
        "full_name": "Duplicate Email Staff",
        "email": staff.email,
        "phone": "9876543222",
        "password": "NewSecurePassword123!"
    }

    resp = await client.post("/api/v1/auth/register", json=payload, headers=admin_headers)
    assert resp.status_code == 409
    assert resp.json()["error_code"] == "RESOURCE_CONFLICT"
    assert "email" in resp.json()["detail"].lower()


@pytest.mark.asyncio(loop_scope="session")
async def test_register_duplicate_phone(client: AsyncClient, db_session: AsyncSession):
    """
    Test that registering a phone number that already exists returns a 409 Conflict error.
    """
    _, admin, staff = await setup_test_data(db_session)
    admin_headers = await get_auth_headers(client, admin.email)

    # Try to register using staff's phone
    payload = {
        "full_name": "Duplicate Phone Staff",
        "email": "unique.email@registertest.in",
        "phone": staff.phone,
        "password": "NewSecurePassword123!"
    }

    resp = await client.post("/api/v1/auth/register", json=payload, headers=admin_headers)
    assert resp.status_code == 409
    assert resp.json()["error_code"] == "RESOURCE_CONFLICT"
    assert "phone" in resp.json()["detail"].lower()


@pytest.mark.asyncio(loop_scope="session")
async def test_register_weak_password(client: AsyncClient, db_session: AsyncSession):
    """
    Test that registering with a weak password returns a 422 validation error.
    """
    _, admin, _ = await setup_test_data(db_session)
    admin_headers = await get_auth_headers(client, admin.email)

    payload = {
        "full_name": "Weak Password Staff",
        "email": "weak.pwd@registertest.in",
        "phone": "9876543233",
        "password": "123"  # Too weak/short
    }

    resp = await client.post("/api/v1/auth/register", json=payload, headers=admin_headers)
    assert resp.status_code == 422


@pytest.mark.asyncio(loop_scope="session")
async def test_register_invalid_phone_format(client: AsyncClient, db_session: AsyncSession):
    """
    Test that registering with an invalid phone format returns a 422 validation error.
    """
    _, admin, _ = await setup_test_data(db_session)
    admin_headers = await get_auth_headers(client, admin.email)

    payload = {
        "full_name": "Bad Phone Staff",
        "email": "bad.phone@registertest.in",
        "phone": "123",  # Too short
        "password": "NewSecurePassword123!"
    }

    resp = await client.post("/api/v1/auth/register", json=payload, headers=admin_headers)
    assert resp.status_code == 422


@pytest.mark.asyncio(loop_scope="session")
async def test_register_invalid_email_format(client: AsyncClient, db_session: AsyncSession):
    """
    Test that registering with an invalid email format returns a 422 validation error.
    """
    _, admin, _ = await setup_test_data(db_session)
    admin_headers = await get_auth_headers(client, admin.email)

    payload = {
        "full_name": "Bad Email Staff",
        "email": "invalid-email-format",
        "phone": "9876543244",
        "password": "NewSecurePassword123!"
    }

    resp = await client.post("/api/v1/auth/register", json=payload, headers=admin_headers)
    assert resp.status_code == 422


@pytest.mark.asyncio(loop_scope="session")
async def test_register_company_isolation(client: AsyncClient, db_session: AsyncSession):
    """
    Test company isolation: registers staff under the admin's company, even if request payload is sent.
    Also ensures company_id is not custom set by the payload.
    """
    _, admin, _ = await setup_test_data(db_session)
    admin_headers = await get_auth_headers(client, admin.email)

    payload = {
        "full_name": "Isolated Staff",
        "email": "isolated.staff@registertest.in",
        "phone": "9876543255",
        "password": "NewSecurePassword123!",
        "company_id": "00000000-0000-0000-0000-000000000000",  # Payload attempting to set random ID
        "role": "ADMIN",  # Payload attempting to escalate privilege
        "status": "INACTIVE"  # Payload attempting to deactivate
    }

    resp = await client.post("/api/v1/auth/register", json=payload, headers=admin_headers)
    assert resp.status_code == 201
    res_data = resp.json()
    # Confirm role, status and company_id ignored the request payload and assigned correct values
    assert res_data["user"]["company_id"] == str(admin.company_id)
    assert res_data["user"]["role"] == "ADMIN"
    assert res_data["user"]["status"] == "ACTIVE"
