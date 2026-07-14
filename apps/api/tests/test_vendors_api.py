import uuid
from decimal import Decimal
from datetime import date
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password
from app.db.base import UserRole, UserStatus, ExpenseStatus, ExpenseCategory
from app.db.models.company import Company, User, Vendor, Expense


async def _setup_test_env(db_session: AsyncSession, company_name: str, email_domain: str):
    """Helper to register a company, admin user, staff user and get their auth headers."""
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
    db_session.add(admin)
    db_session.add(staff)
    await db_session.flush()
    
    return company, admin, staff, raw_pwd


@pytest.mark.asyncio(loop_scope="session")
async def test_vendor_lifecycle(client: AsyncClient, db_session: AsyncSession):
    """
    Test vendor creation, validation, unique constraints, updating, 
    and deletion rules (including hard delete and soft delete).
    """
    # 1. Setup Company A and users
    company, admin, staff, pwd = await _setup_test_env(db_session, "Company A Vendor", "comp-a-vend")

    # Login as staff to perform basic actions
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": staff.email, "password": pwd}
    )
    assert login_resp.status_code == 200
    staff_headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # Login as admin to perform deletes
    login_admin_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": admin.email, "password": pwd}
    )
    assert login_admin_resp.status_code == 200
    admin_headers = {"Authorization": f"Bearer {login_admin_resp.json()['access_token']}"}

    # 2. Create vendor with valid data
    vend_data = {
        "company_id": str(company.id),
        "vendor_name": "Test Vendor",
        "business_name": "Test Business",
        "contact_person": "Contact Guy",
        "phone": "9876543210",
        "alternate_phone": "9876543219",
        "email": "vend@company.com",
        "website": "www.vendor.com",
        "gstin": "27AAAAA1111A1Z1",
        "pan": "AAAAA1111A",
        "vendor_type": "Distributor",
        "gst_treatment": "Registered Business",
        "msme_registered": False,
        "reverse_charge": False,
        "address_line1": "Billing road 1",
        "city": "Pune",
        "state": "Maharashtra",
        "pincode": "411001",
        "country": "India",
        "account_holder_name": "Test Bank Account",
        "bank_name": "HDFC Bank",
        "account_number": "1234567890",
        "ifsc_code": "HDFC0000123",
        "branch_name": "Kothrud",
        "upi_id": "vend@upi",
        "opening_balance": 0.00,
        "outstanding_balance": 0.00,
        "credit_days": 30,
        "payment_terms": "Net 30",
        "preferred_vendor": True,
        "supply_category": "Office Supplies",
        "notes": "Good vendor",
        "internal_notes": "Reliable",
        "status": "ACTIVE"
    }

    create_resp = await client.post("/api/v1/vendors/", json=vend_data, headers=staff_headers)
    assert create_resp.status_code == 201
    created_vend = create_resp.json()
    assert created_vend["vendor_name"] == "Test Vendor"
    assert created_vend["vendor_code"] == "VEND-00001"  # Auto generated code
    assert created_vend["status"] == "ACTIVE"
    assert created_vend["preferred_vendor"] is True

    # 3. Create second vendor to verify sequential code generation
    vend_data_2 = vend_data.copy()
    vend_data_2["vendor_name"] = "Second Vendor"
    vend_data_2["gstin"] = "27BBBBB2222B2Z2"
    vend_data_2["email"] = "vend2@company.com"
    vend_data_2["phone"] = "9876543211"

    create_resp_2 = await client.post("/api/v1/vendors/", json=vend_data_2, headers=staff_headers)
    assert create_resp_2.status_code == 201
    assert create_resp_2.json()["vendor_code"] == "VEND-00002"

    # 4. Test validation errors (invalid GSTIN/PAN/Pincode formats)
    bad_data = vend_data.copy()
    bad_data["gstin"] = "INVALIDGST"
    bad_data["pan"] = "INVALIDPAN"
    bad_data["pincode"] = "12345"
    bad_resp = await client.post("/api/v1/vendors/", json=bad_data, headers=staff_headers)
    assert bad_resp.status_code == 422

    # 5. Test uniqueness constraints (GSTIN/Email/Phone duplicate within same company)
    dup_data = vend_data.copy()
    dup_data["vendor_name"] = "Dup Vendor"
    dup_resp = await client.post("/api/v1/vendors/", json=dup_data, headers=staff_headers)
    assert dup_resp.status_code == 409

    # 6. Test company isolation (uniqueness check should allow same GSTIN in different company)
    company_b, admin_b, staff_b, pwd_b = await _setup_test_env(db_session, "Company B Vendor", "comp-b-vend")
    login_b_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": staff_b.email, "password": pwd_b}
    )
    staff_b_headers = {"Authorization": f"Bearer {login_b_resp.json()['access_token']}"}

    vend_data_b = vend_data.copy()
    vend_data_b["company_id"] = str(company_b.id)
    vend_data_b["email"] = "vend_b@company.com"
    vend_data_b["phone"] = "8765432109"

    create_b_resp = await client.post("/api/v1/vendors/", json=vend_data_b, headers=staff_b_headers)
    assert create_b_resp.status_code == 201
    assert create_b_resp.json()["vendor_code"] == "VEND-00001"  # Starts at 1 for Company B

    # 7. Test Retrieval (Get by ID and List)
    vend_id = created_vend["id"]
    get_resp = await client.get(f"/api/v1/vendors/{vend_id}", headers=staff_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["vendor_name"] == "Test Vendor"

    # Verify company B cannot read company A's vendor
    get_isolation_resp = await client.get(f"/api/v1/vendors/{vend_id}", headers=staff_b_headers)
    assert get_isolation_resp.status_code == 404

    # List vendors for company A
    list_resp = await client.get("/api/v1/vendors/", headers=staff_headers)
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 2

    # 8. Test Update Vendor
    update_data = {"vendor_name": "Updated Name"}
    update_resp = await client.put(f"/api/v1/vendors/{vend_id}", json=update_data, headers=staff_headers)
    assert update_resp.status_code == 200
    assert update_resp.json()["vendor_name"] == "Updated Name"

    # 9. Test Delete Access Control (Staff cannot delete)
    delete_staff_resp = await client.delete(f"/api/v1/vendors/{vend_id}", headers=staff_headers)
    assert delete_staff_resp.status_code == 403

    # 10. Test Hard Delete (Delete vendor 2 - no linked expenses/PO)
    vend_id_2 = create_resp_2.json()["id"]
    delete_admin_resp = await client.delete(f"/api/v1/vendors/{vend_id_2}", headers=admin_headers)
    assert delete_admin_resp.status_code == 200

    # Verify vendor 2 is permanently gone
    deleted_get_resp = await client.get(f"/api/v1/vendors/{vend_id_2}", headers=staff_headers)
    assert deleted_get_resp.status_code == 404

    # 11. Test Soft Delete (Vendor 1 - has linked expense)
    expense = Expense(
        company_id=company.id,
        vendor_id=uuid.UUID(vend_id),
        category=ExpenseCategory.RENT,
        description="Office rent",
        amount=Decimal("5000.00"),
        gst_amount=Decimal("900.00"),
        expense_date=date.today(),
        status=ExpenseStatus.DRAFT
    )
    db_session.add(expense)
    await db_session.flush()

    delete_admin_resp_2 = await client.delete(f"/api/v1/vendors/{vend_id}", headers=admin_headers)
    assert delete_admin_resp_2.status_code == 200
    assert delete_admin_resp_2.json()["status"] == "INACTIVE"  # Soft deleted!

    # Verify vendor 1 is still queryable but is INACTIVE
    get_resp_inactive = await client.get(f"/api/v1/vendors/{vend_id}", headers=staff_headers)
    assert get_resp_inactive.status_code == 200
    assert get_resp_inactive.json()["status"] == "INACTIVE"


@pytest.mark.asyncio(loop_scope="session")
async def test_vendor_list_sorting_filtering_searching(client: AsyncClient, db_session: AsyncSession):
    """
    Test paginated vendor listing with sorting, filtering, and search parameters.
    """
    company, admin, staff, pwd = await _setup_test_env(db_session, "Company C Vendor", "comp-c-vend")
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": staff.email, "password": pwd}
    )
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # Add 3 test vendors
    v1 = Vendor(
        company_id=company.id,
        vendor_code="VEND-00001",
        vendor_name="Alice Vendor",
        state="Maharashtra",
        vendor_type="Manufacturer",
        preferred_vendor=True,
        status="ACTIVE"
    )
    v2 = Vendor(
        company_id=company.id,
        vendor_code="VEND-00002",
        vendor_name="Bob Supplier",
        state="Karnataka",
        vendor_type="Wholesaler",
        preferred_vendor=False,
        status="ACTIVE"
    )
    v3 = Vendor(
        company_id=company.id,
        vendor_code="VEND-00003",
        vendor_name="Charlie Retail",
        state="Gujarat",
        vendor_type="Retailer",
        preferred_vendor=True,
        status="INACTIVE"
    )
    db_session.add_all([v1, v2, v3])
    await db_session.flush()

    # 1. Test Search by Name
    search_resp = await client.get("/api/v1/vendors/?search=Bob", headers=headers)
    assert search_resp.status_code == 200
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["vendor_name"] == "Bob Supplier"

    # 2. Test Filtering by Status
    filter_status_resp = await client.get("/api/v1/vendors/?status=INACTIVE", headers=headers)
    assert filter_status_resp.status_code == 200
    assert filter_status_resp.json()["total"] == 1
    assert filter_status_resp.json()["items"][0]["vendor_name"] == "Charlie Retail"

    # 3. Test Filtering by Preferred Status
    filter_pref_resp = await client.get("/api/v1/vendors/?preferred_vendor=true", headers=headers)
    assert filter_pref_resp.status_code == 200
    assert filter_pref_resp.json()["total"] == 2

    # 4. Test Sorting by Alphabetical
    sort_resp = await client.get("/api/v1/vendors/?sort_by=alphabetical", headers=headers)
    assert sort_resp.status_code == 200
    items = sort_resp.json()["items"]
    assert items[0]["vendor_name"] == "Alice Vendor"
    assert items[1]["vendor_name"] == "Bob Supplier"
    assert items[2]["vendor_name"] == "Charlie Retail"
