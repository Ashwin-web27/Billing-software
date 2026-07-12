import uuid
from decimal import Decimal
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password
from app.db.base import UserRole, UserStatus, ExpenseCategory, ExpenseStatus
from app.db.models.company import Company, User, Vendor, Expense


@pytest.mark.asyncio(loop_scope="session")
async def test_company_endpoints(client: AsyncClient, db_session: AsyncSession):
    """
    Test Company profile lifecycle.
    """
    # 1. Setup Admin credentials
    raw_pwd = "SecurePassword123!"
    admin_hash = hash_password(raw_pwd)

    # We need a company first to associate with user
    company = Company(
        company_name="Test Base Company",
        gstin="27AAACH1111A1Z1",
        pan="AAACH1111A",
        address="123 Road",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9999999999",
        email="base@company.com"
    )
    db_session.add(company)
    await db_session.flush()

    admin = User(
        company_id=company.id,
        full_name="Admin User",
        email="admin@company.com",
        phone="9999999998",
        password_hash=admin_hash,
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    db_session.add(admin)
    await db_session.flush()

    # Login
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@company.com", "password": raw_pwd}
    )
    assert login_resp.status_code == 200
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # 2. Test Single Company Rule on Create
    new_company_data = {
        "company_name": "Second Company Ltd",
        "gstin": "27BBBBH2222B2Z2",
        "pan": "BBBBH2222B",
        "address": "456 Avenue",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400001",
        "phone=": "8888888888",
        "phone": "8888888888",
        "email": "info@second.com"
    }
    create_resp = await client.post("/api/v1/company/", json=new_company_data, headers=headers)
    assert create_resp.status_code == 409
    assert "already exists" in create_resp.json()["detail"].lower()

    # 3. Test Invalid GSTIN validation (Pydantic validation happens first)
    bad_company_data = new_company_data.copy()
    bad_company_data["gstin"] = "INVALIDGST"
    create_bad_resp = await client.post("/api/v1/company/", json=bad_company_data, headers=headers)
    assert create_bad_resp.status_code == 422

    # 4. Test Single Company Rule on Create (returns 409)
    valid_company_data = new_company_data.copy()
    valid_company_data["gstin"] = "27BBBBH2222B2Z2"
    create_fail_resp = await client.post("/api/v1/company/", json=valid_company_data, headers=headers)
    assert create_fail_resp.status_code == 409


    # 5. Test Get Profile List
    list_resp = await client.get("/api/v1/company/", headers=headers)
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    # 6. Test Update Profile
    update_data = {"company_name": "Updated Name Ltd"}
    update_resp = await client.put(f"/api/v1/company/{company.id}", json=update_data, headers=headers)
    assert update_resp.status_code == 200
    assert update_resp.json()["company_name"] == "Updated Name Ltd"



@pytest.mark.asyncio(loop_scope="session")
async def test_users_endpoints(client: AsyncClient, db_session: AsyncSession):
    """
    Test User management lifecycle, unique email enforcement, password hashing, and admin protection rules.
    """
    # 1. Setup Company and active admin
    company = Company(
        company_name="User Test Company",
        gstin="27AAACH2222A1Z1",
        pan="AAACH2222A",
        address="123 Road",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9999999999",
        email="users@company.com"
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "SecurePassword123!"
    admin_hash = hash_password(raw_pwd)

    admin = User(
        company_id=company.id,
        full_name="Admin User",
        email="admin@userstest.com",
        phone="9999999998",
        password_hash=admin_hash,
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    db_session.add(admin)
    await db_session.flush()

    # Login
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@userstest.com", "password": raw_pwd}
    )
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # 2. Test User Creation
    new_user_data = {
        "company_id": str(company.id),
        "full_name": "New Employee",
        "email": "staff@userstest.com",
        "phone": "9998887776",
        "password": "NewStaffPassword1!",
        "role": "STAFF",
        "status": "ACTIVE"
    }
    create_resp = await client.post("/api/v1/users/", json=new_user_data, headers=headers)
    assert create_resp.status_code == 201
    created_id = create_resp.json()["id"]

    # 3. Test Email Uniqueness
    dup_resp = await client.post("/api/v1/users/", json=new_user_data, headers=headers)
    assert dup_resp.status_code == 409

    # 4. Test Paginated List
    list_resp = await client.get("/api/v1/users/?page=1&page_size=10", headers=headers)
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 2
    assert len(list_resp.json()["items"]) == 2

    # 5. Test Update details
    update_data = {"full_name": "Updated Staff Name"}
    update_resp = await client.put(f"/api/v1/users/{created_id}", json=update_data, headers=headers)
    assert update_resp.status_code == 200
    assert update_resp.json()["full_name"] == "Updated Staff Name"

    # 6. Test Admin self-delete block
    del_self_resp = await client.delete(f"/api/v1/users/{admin.id}", headers=headers)
    assert del_self_resp.status_code == 422

    # 7. Test Admin delete staff success
    del_staff_resp = await client.delete(f"/api/v1/users/{created_id}", headers=headers)
    assert del_staff_resp.status_code == 200


@pytest.mark.asyncio(loop_scope="session")
async def test_vendors_endpoints(client: AsyncClient, db_session: AsyncSession):
    """
    Test Vendor management lifecycle, pagination, searching, sorting, and reference integrity checks.
    """
    # 1. Setup Company and active admin
    company = Company(
        company_name="Vendor Test Company",
        gstin="27AAACH3333A1Z1",
        pan="AAACH3333A",
        address="123 Road",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9999999999",
        email="vendors@company.com"
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "SecurePassword123!"
    admin_hash = hash_password(raw_pwd)

    admin = User(
        company_id=company.id,
        full_name="Admin User",
        email="admin@vendorstest.com",
        phone="9999999998",
        password_hash=admin_hash,
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    db_session.add(admin)
    await db_session.flush()

    # Login
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@vendorstest.com", "password": raw_pwd}
    )
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # 2. Test Vendor Creation
    vendor_data = {
        "company_id": str(company.id),
        "vendor_name": "Supplier Ind",
        "gstin": "27SUPPL1111A1Z1",
        "pan": "SUPPL1111A",
        "phone": "9000000001",
        "email": "supplier@ind.com"
    }
    create_resp = await client.post("/api/v1/vendors/", json=vendor_data, headers=headers)
    assert create_resp.status_code == 201
    created_id = create_resp.json()["id"]

    # 3. Test Paginated and Filtered/Sorted list
    list_resp = await client.get("/api/v1/vendors/?search=Supplier&sort_by=vendor_name&sort_order=asc", headers=headers)
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 1
    assert list_resp.json()["items"][0]["vendor_name"] == "Supplier Ind"

    # 4. Test Update
    update_data = {"vendor_name": "Supplier India Private Ltd"}
    update_resp = await client.put(f"/api/v1/vendors/{created_id}", json=update_data, headers=headers)
    assert update_resp.status_code == 200
    assert update_resp.json()["vendor_name"] == "Supplier India Private Ltd"

    # 5. Test Dependency Delete Block (with an expense record)
    expense = Expense(
        company_id=company.id,
        vendor_id=uuid.UUID(created_id),
        category=ExpenseCategory.OFFICE_SUPPLIES,
        description="Office paper expense",
        amount=Decimal("1500.00"),
        gst_amount=Decimal("270.00"),
        status=ExpenseStatus.APPROVED
    )
    db_session.add(expense)
    await db_session.flush()

    del_fail_resp = await client.delete(f"/api/v1/vendors/{created_id}", headers=headers)
    assert del_fail_resp.status_code == 200
    assert del_fail_resp.json()["status"] == "INACTIVE"

    # Clean up expense first
    await db_session.delete(expense)
    await db_session.flush()

    # Success Delete
    del_ok_resp = await client.delete(f"/api/v1/vendors/{created_id}", headers=headers)
    assert del_ok_resp.status_code == 200


@pytest.mark.asyncio(loop_scope="session")
async def test_expenses_endpoints(client: AsyncClient, db_session: AsyncSession):
    """
    Test Expense lifecycle, negative checks, filtering by status, date, category and vendor.
    """
    # 1. Setup Company and active admin
    company = Company(
        company_name="Expense Test Company",
        gstin="27AAACH4444A1Z1",
        pan="AAACH4444A",
        address="123 Road",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9999999999",
        email="expenses@company.com"
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "SecurePassword123!"
    admin_hash = hash_password(raw_pwd)

    admin = User(
        company_id=company.id,
        full_name="Admin User",
        email="admin@expensestest.com",
        phone="9999999998",
        password_hash=admin_hash,
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    db_session.add(admin)
    await db_session.flush()

    # Login
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@expensestest.com", "password": raw_pwd}
    )
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # 2. Test Negative Amount Validation
    invalid_expense_data = {
        "company_id": str(company.id),
        "category": "RENT",
        "description": "Office rent",
        "amount": -5000,
        "gst_amount": 0
    }
    create_fail_resp = await client.post("/api/v1/expenses/", json=invalid_expense_data, headers=headers)
    assert create_fail_resp.status_code == 422

    # 3. Test Successful Creation
    valid_expense_data = {
        "company_id": str(company.id),
        "category": "RENT",
        "description": "Office rent payment",
        "amount": 25000,
        "gst_amount": 4500,
        "status": "APPROVED",
        "expense_date": "2026-07-07"
    }
    create_ok_resp = await client.post("/api/v1/expenses/", json=valid_expense_data, headers=headers)
    assert create_ok_resp.status_code == 201
    created_id = create_ok_resp.json()["id"]

    # 4. Test Filtering list (Status & Category)
    list_resp = await client.get(
        "/api/v1/expenses/?category=RENT&status=APPROVED&min_amount=20000&max_amount=30000",
        headers=headers
    )
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 1
    assert list_resp.json()["items"][0]["description"] == "Office rent payment"

    # 5. Test Update details
    update_data = {"description": "Updated rent payment desc"}
    update_resp = await client.put(f"/api/v1/expenses/{created_id}", json=update_data, headers=headers)
    assert update_resp.status_code == 200
    assert update_resp.json()["description"] == "Updated rent payment desc"

    # 6. Test Delete Expense
    del_resp = await client.delete(f"/api/v1/expenses/{created_id}", headers=headers)
    assert del_resp.status_code == 200


@pytest.mark.asyncio(loop_scope="session")
async def test_company_upgrades(client: AsyncClient, db_session: AsyncSession):
    """
    Test Company Management system upgrades.
    """
    # 1. Setup Admin credentials
    raw_pwd = "SecurePassword123!"
    admin_hash = hash_password(raw_pwd)

    company = Company(
        company_name="Upgrade Test Company",
        gstin="27AAACH5555A1Z1",
        pan="AAACH5555A",
        address="999 Road",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9999999997",
        email="upgrade@company.com"
    )
    db_session.add(company)
    await db_session.flush()

    admin = User(
        company_id=company.id,
        full_name="Admin Upgrade User",
        email="admin@upgrade.com",
        phone="9999999996",
        password_hash=admin_hash,
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    staff = User(
        company_id=company.id,
        full_name="Staff Upgrade User",
        email="staff@upgrade.com",
        phone="9999999995",
        password_hash=admin_hash,
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE
    )
    db_session.add(admin)
    db_session.add(staff)
    await db_session.flush()

    # Login Admin
    login_admin_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@upgrade.com", "password": raw_pwd}
    )
    admin_headers = {"Authorization": f"Bearer {login_admin_resp.json()['access_token']}"}

    # Login Staff
    login_staff_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "staff@upgrade.com", "password": raw_pwd}
    )
    staff_headers = {"Authorization": f"Bearer {login_staff_resp.json()['access_token']}"}

    # 2. Test Get Upgraded Company Settings
    get_resp = await client.get(f"/api/v1/company/{company.id}", headers=admin_headers)
    assert get_resp.status_code == 200
    res_data = get_resp.json()
    assert res_data["currency"] == "INR"
    assert res_data["timezone"] == "Asia/Kolkata"

    # 3. Test Admin Updates Company Details with new fields
    update_data = {
        "legal_business_name": "Upgraded Legal Ltd",
        "business_type": "LLP",
        "bank_name": "ICICI Bank",
        "bank_ifsc_code": "ICIC0000123",
        "invoice_prefix": "BILL-",
        "auto_increment_number": 100,
        "default_gst_rate": 18.00,
        "primary_color": "#FF0000",
        "alternate_phone": "9998887776",
        "website": "https://upgrade-test.com",
    }
    update_resp = await client.put(f"/api/v1/company/{company.id}", json=update_data, headers=admin_headers)
    assert update_resp.status_code == 200
    updated_res = update_resp.json()
    assert updated_res["legal_business_name"] == "Upgraded Legal Ltd"
    assert updated_res["business_type"] == "LLP"
    assert updated_res["bank_name"] == "ICICI Bank"
    assert updated_res["invoice_prefix"] == "BILL-"
    assert updated_res["bank_ifsc_code"] == "ICIC0000123"

    # 4. Test Staff Update Block (Forbidden)
    staff_update_resp = await client.put(f"/api/v1/company/{company.id}", json=update_data, headers=staff_headers)
    assert staff_update_resp.status_code == 403

    # 5. Test Validation Checks
    # 5a. Invalid IFSC Code
    invalid_ifsc_data = {"bank_ifsc_code": "INVALIDIFSC1"}
    val_resp_ifsc = await client.put(f"/api/v1/company/{company.id}", json=invalid_ifsc_data, headers=admin_headers)
    assert val_resp_ifsc.status_code == 422

    # 5b. Invalid PAN Code
    invalid_pan_data = {"pan": "INVALIDPAN"}
    val_resp_pan = await client.put(f"/api/v1/company/{company.id}", json=invalid_pan_data, headers=admin_headers)
    assert val_resp_pan.status_code == 422

    # 5c. Invalid Website URL
    invalid_web_data = {"website": "invalid-url"}
    val_resp_web = await client.put(f"/api/v1/company/{company.id}", json=invalid_web_data, headers=admin_headers)
    assert val_resp_web.status_code == 422

    # 6. Test File Upload Endpoint for Company Assets
    upload_files = {"file": ("test_logo.png", b"dummy_content", "image/png")}
    upload_resp = await client.post(
        f"/api/v1/company/{company.id}/upload/logo",
        files=upload_files,
        headers=admin_headers
    )
    assert upload_resp.status_code == 200
    assert "logo_url" in upload_resp.json()
    assert "/api/v1/uploads/company_logo/" in upload_resp.json()["logo_url"]

    # 7. Test Staff Asset Upload Block (Forbidden)
    staff_upload_resp = await client.post(
        f"/api/v1/company/{company.id}/upload/logo",
        files=upload_files,
        headers=staff_headers
    )
    assert staff_upload_resp.status_code == 403
