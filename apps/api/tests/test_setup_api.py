import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import verify_password
from app.db.base import UserRole, UserStatus
from app.db.models.company import Company, User


@pytest.mark.asyncio(loop_scope="session")
async def test_setup_success(client: AsyncClient, db_session: AsyncSession):
    """
    Test first-time setup successfully initializes the database with a company and admin user.
    """
    payload = {
        "company_name": "Test Setup Company Ltd",
        "gstin": "27AAACH1111A1Z1",
        "pan": "AAACH1111A",
        "address": "123, Setup St",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400001",
        "phone": "9876543210",
        "company_email": "info@setuptest.in",
        "admin_name": "Setup Admin",
        "admin_email": "admin@setuptest.in",
        "admin_phone": "9876543211",
        "password": "SecurePassword123!"
    }

    # Verify tables are currently empty
    company_res = await db_session.execute(select(Company))
    assert len(company_res.scalars().all()) == 0
    user_res = await db_session.execute(select(User))
    assert len(user_res.scalars().all()) == 0

    # Execute setup
    resp = await client.post("/api/v1/setup/", json=payload)
    assert resp.status_code == 201
    assert resp.json() == {"message": "Application initialized successfully."}

    # Verify Company creation in DB
    company_res = await db_session.execute(select(Company))
    companies = company_res.scalars().all()
    assert len(companies) == 1
    company = companies[0]
    assert company.company_name == "Test Setup Company Ltd"
    assert company.gstin == "27AAACH1111A1Z1"
    assert company.pan == "AAACH1111A"
    assert company.email == "info@setuptest.in"

    # Verify Admin User creation in DB
    user_res = await db_session.execute(select(User))
    users = user_res.scalars().all()
    assert len(users) == 1
    user = users[0]
    assert user.company_id == company.id
    assert user.full_name == "Setup Admin"
    assert user.email == "admin@setuptest.in"
    assert user.phone == "9876543211"
    assert user.role == UserRole.ADMIN
    assert user.status == UserStatus.ACTIVE
    assert verify_password("SecurePassword123!", user.password_hash) is True


@pytest.mark.asyncio(loop_scope="session")
async def test_setup_forbidden_after_initialization(client: AsyncClient, db_session: AsyncSession):
    """
    Test setup endpoint returns 403 once initialized.
    """
    payload = {
        "company_name": "Test Setup Company Ltd",
        "gstin": "27AAACH1111A1Z1",
        "pan": "AAACH1111A",
        "address": "123, Setup St",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400001",
        "phone": "9876543210",
        "company_email": "info@setuptest.in",
        "admin_name": "Setup Admin",
        "admin_email": "admin@setuptest.in",
        "admin_phone": "9876543211",
        "password": "SecurePassword123!"
    }

    # First setup (should succeed)
    resp = await client.post("/api/v1/setup/", json=payload)
    assert resp.status_code == 201

    # Second setup (should fail)
    resp2 = await client.post("/api/v1/setup/", json=payload)
    assert resp2.status_code == 403
    assert resp2.json() == {"detail": "Application has already been initialized."}


@pytest.mark.asyncio(loop_scope="session")
async def test_setup_forbidden_if_only_company_exists(client: AsyncClient, db_session: AsyncSession):
    """
    Test setup returns 403 if a company exists even if no users exist.
    """
    company = Company(
        company_name="Pre-existing Company",
        gstin="27AAACH1111A1Z1",
        pan="AAACH1111A",
        address="123, Exist St",
        city="Mumbai",
        state="Maharashtra",
        pincode="400001",
        phone="9876543210",
        email="exist@company.in"
    )
    db_session.add(company)
    await db_session.flush()

    payload = {
        "company_name": "Test Setup Company Ltd",
        "gstin": "27AAACH1111A1Z2",
        "pan": "AAACH1111B",
        "address": "123, Setup St",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400001",
        "phone": "9876543210",
        "company_email": "info@setuptest.in",
        "admin_name": "Setup Admin",
        "admin_email": "admin@setuptest.in",
        "admin_phone": "9876543211",
        "password": "SecurePassword123!"
    }

    resp = await client.post("/api/v1/setup/", json=payload)
    assert resp.status_code == 403
    assert resp.json() == {"detail": "Application has already been initialized."}


@pytest.mark.asyncio(loop_scope="session")
async def test_setup_validation_failures(client: AsyncClient):
    """
    Test payload validation failures (e.g. invalid GSTIN, weak password).
    """
    # 1. Invalid GSTIN
    payload = {
        "company_name": "Test Setup Company Ltd",
        "gstin": "INVALID_GSTIN",
        "pan": "AAACH1111A",
        "address": "123, Setup St",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400001",
        "phone": "9876543210",
        "company_email": "info@setuptest.in",
        "admin_name": "Setup Admin",
        "admin_email": "admin@setuptest.in",
        "admin_phone": "9876543211",
        "password": "SecurePassword123!"
    }
    resp = await client.post("/api/v1/setup/", json=payload)
    assert resp.status_code == 422

    # 2. Weak Password
    payload["gstin"] = "27AAACH1111A1Z1"
    payload["password"] = "123"
    resp = await client.post("/api/v1/setup/", json=payload)
    assert resp.status_code == 422


@pytest.mark.asyncio(loop_scope="session")
async def test_setup_login_normally(client: AsyncClient, db_session: AsyncSession):
    """
    Test that the admin user created during setup can log in normally.
    """
    payload = {
        "company_name": "Test Login Company Ltd",
        "gstin": "27AAACH1111A1Z1",
        "pan": "AAACH1111A",
        "address": "123, Setup St",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400001",
        "phone": "9876543210",
        "company_email": "info@logintest.in",
        "admin_name": "Setup Login Admin",
        "admin_email": "admin@logintest.in",
        "admin_phone": "9876543211",
        "password": "SecurePassword123!"
    }

    # Setup
    resp = await client.post("/api/v1/setup/", json=payload)
    assert resp.status_code == 201

    # Login
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@logintest.in", "password": "SecurePassword123!"}
    )
    assert login_resp.status_code == 200
    token_data = login_resp.json()
    assert "access_token" in token_data
    assert token_data["token_type"] == "bearer"
    assert token_data["user"]["email"] == "admin@logintest.in"
    assert token_data["user"]["role"] == "ADMIN"
