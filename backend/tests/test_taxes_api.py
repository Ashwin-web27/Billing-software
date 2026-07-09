import uuid
from decimal import Decimal
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.auth.password import hash_password
from app.db.base import UserRole, UserStatus
from app.models.company import Company, User, Vendor
from app.models.tax_configuration import TaxConfiguration
from app.models.inventory import Product
from app.models.invoicing import Invoice, InvoiceItem


async def _setup_test_env(db_session: AsyncSession, company_name: str, email_domain: str):
    """Helper to register a company, admin user, staff user."""
    # Note: company creation triggers default tax seeding in our company_service
    # But since we instantiate Company directly in some tests to bypass service overhead:
    company = Company(
        company_name=company_name,
        gstin="27AAACH" + str(uuid.uuid4().hex[:3]).upper() + "1A1" + "Z" + str(uuid.uuid4().hex[:1]).upper(),
        pan="AAACH" + str(uuid.uuid4().hex[:4]).upper() + "A",
        address="123 Road",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9999999999",
        email=f"base@{email_domain}.com"
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "SecurePassword123!"
    passwd_hash = hash_password(raw_pwd)

    admin = User(
        company_id=company.id,
        full_name=f"{company_name} Admin",
        email=f"admin@{email_domain}.com",
        phone="9999999998",
        password_hash=passwd_hash,
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    staff = User(
        company_id=company.id,
        full_name=f"{company_name} Staff",
        email=f"staff@{email_domain}.com",
        phone="9999999997",
        password_hash=passwd_hash,
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE
    )
    db_session.add_all([admin, staff])
    await db_session.flush()

    # Manually seed default taxes for companies created directly in tests
    from app.repositories.tax_configuration_repository import TaxConfigurationRepository
    from app.services.tax_configuration_service import TaxConfigurationService
    tax_service = TaxConfigurationService(TaxConfigurationRepository())
    await tax_service.seed_default_taxes(db_session, company_id=company.id)
    await db_session.flush()

    return company, admin, staff, raw_pwd


@pytest.mark.asyncio(loop_scope="session")
async def test_tax_configuration_crud_and_rbac(client: AsyncClient, db_session: AsyncSession):
    # 1. Setup Env
    company, admin, staff, pwd = await _setup_test_env(db_session, "Tax Company A", "taxa")

    # Login Admin
    resp = await client.post("/api/v1/auth/login", data={"username": admin.email, "password": pwd})
    assert resp.status_code == 200
    admin_headers = {"Authorization": f"Bearer {resp.json()['access_token']}"}

    # Login Staff
    resp = await client.post("/api/v1/auth/login", data={"username": staff.email, "password": pwd})
    assert resp.status_code == 200
    staff_headers = {"Authorization": f"Bearer {resp.json()['access_token']}"}

    # 2. Get list of taxes (pre-seeded via helper setup)
    list_resp = await client.get("/api/v1/taxes/", headers=staff_headers)
    assert list_resp.status_code == 200
    data = list_resp.json()
    assert data["total"] == 5  # Pre-seeded: Exempt, 5, 12, 18, 28
    
    # 3. Create new tax - ADMIN role
    new_tax_data = {
        "tax_name": "GST 15%",
        "tax_type": "GST",
        "tax_percentage": 15.00,
        "status": "Active",
        "is_default": False,
        "description": "Custom GST 15% rate",
        "display_order": 10
    }
    create_resp = await client.post("/api/v1/taxes/", json=new_tax_data, headers=admin_headers)
    assert create_resp.status_code == 201
    created_tax = create_resp.json()
    assert created_tax["tax_name"] == "GST 15%"
    assert float(created_tax["tax_percentage"]) == 15.00

    # 4. Create new tax - STAFF role (should be forbidden)
    forbidden_resp = await client.post("/api/v1/taxes/", json=new_tax_data, headers=staff_headers)
    assert forbidden_resp.status_code == 403

    # 5. Get Single Tax
    get_resp = await client.get(f"/api/v1/taxes/{created_tax['id']}", headers=staff_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["tax_name"] == "GST 15%"

    # 6. Update Tax - ADMIN
    update_data = {"description": "Updated custom tax description", "is_default": True}
    update_resp = await client.put(f"/api/v1/taxes/{created_tax['id']}", json=update_data, headers=admin_headers)
    assert update_resp.status_code == 200
    assert update_resp.json()["description"] == "Updated custom tax description"
    assert update_resp.json()["is_default"] is True

    # 7. Check that former default is now False (single-default constraint)
    # The default was GST Exempt (pre-seeded with is_default=True)
    list_resp = await client.get("/api/v1/taxes/?is_default=true", headers=staff_headers)
    assert list_resp.status_code == 200
    defaults = list_resp.json()["items"]
    assert len(defaults) == 1
    assert defaults[0]["id"] == created_tax["id"]

    # 8. Unique Name Constraint Validation
    dup_tax = new_tax_data.copy()
    dup_tax["tax_name"] = "GST 15%"  # Already created
    dup_resp = await client.post("/api/v1/taxes/", json=dup_tax, headers=admin_headers)
    assert dup_resp.status_code == 409

    # 9. Invalid percentage validation
    bad_pct_tax = new_tax_data.copy()
    bad_pct_tax["tax_name"] = "GST 150%"
    bad_pct_tax["tax_percentage"] = 150.00
    bad_resp = await client.post("/api/v1/taxes/", json=bad_pct_tax, headers=admin_headers)
    assert bad_resp.status_code == 422


@pytest.mark.asyncio(loop_scope="session")
async def test_tax_configuration_delete_guards(client: AsyncClient, db_session: AsyncSession):
    # Setup
    company, admin, staff, pwd = await _setup_test_env(db_session, "Tax Company B", "taxb")
    resp = await client.post("/api/v1/auth/login", data={"username": admin.email, "password": pwd})
    admin_headers = {"Authorization": f"Bearer {resp.json()['access_token']}"}

    # Fetch pre-seeded GST 18%
    list_resp = await client.get("/api/v1/taxes/?search=GST 18%", headers=admin_headers)
    assert list_resp.status_code == 200
    gst_18_tax = list_resp.json()["items"][0]

    # Try to delete GST 18% when not in use - should succeed
    del_resp = await client.delete(f"/api/v1/taxes/{gst_18_tax['id']}", headers=admin_headers)
    assert del_resp.status_code == 200

    # Fetch pre-seeded GST 12%
    list_resp = await client.get("/api/v1/taxes/?search=GST 12%", headers=admin_headers)
    gst_12_tax = list_resp.json()["items"][0]

    # Create a product that uses GST 12%
    product = Product(
        company_id=company.id,
        sku="TAX-PROD-001",
        product_name="Tax Test Product",
        hsn_sac_code="123456",
        gst_rate=Decimal("12.00"),
        purchase_price=Decimal("100.00"),
        selling_price=Decimal("150.00"),
        mrp=Decimal("200.00"),
        unit_of_measure="PCS"
    )
    db_session.add(product)
    await db_session.flush()

    # Try to delete GST 12% (now in use by product) - should raise 400 Validation Error
    del_fail_resp = await client.delete(f"/api/v1/taxes/{gst_12_tax['id']}", headers=admin_headers)
    assert del_fail_resp.status_code == 422
    assert "currently in use by one or more products" in del_fail_resp.json()["detail"]
