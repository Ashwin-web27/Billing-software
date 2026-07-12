import uuid
from decimal import Decimal
from datetime import date
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password
from app.db.base import UserRole, UserStatus, InvoiceStatus
from app.db.models.company import Company, User
from app.db.models.invoicing import Customer, Invoice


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
async def test_customer_lifecycle(client: AsyncClient, db_session: AsyncSession):
    """
    Test customer creation, validation, unique constraints, updating, 
    and deletion rules (including hard delete and soft delete).
    """
    # 1. Setup Company A and users
    company, admin, staff, pwd = await _setup_test_env(db_session, "Company A", "comp-a")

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

    # 2. Create customer with valid data
    cust_data = {
        "company_id": str(company.id),
        "customer_name": "Test Customer",
        "business_name": "Test Business",
        "phone": "9876543210",
        "email": "cust@company.com",
        "gstin": "27AAAAA1111A1Z1",
        "pan": "AAAAA1111A",
        "customer_type": "Business",
        "customer_category": "B2B",
        "billing_address_line1": "Billing road 1",
        "billing_city": "Pune",
        "billing_state": "Maharashtra",
        "billing_pincode": "411001",
        "same_as_billing": True,
        "credit_limit": 50000.00,
        "credit_days": 30,
        "opening_balance": 0.00,
        "outstanding_balance": 0.00
    }

    create_resp = await client.post("/api/v1/customers/", json=cust_data, headers=staff_headers)
    assert create_resp.status_code == 201
    created_cust = create_resp.json()
    assert created_cust["customer_name"] == "Test Customer"
    assert created_cust["customer_code"] == "CUST-00001"  # Auto generated code
    assert created_cust["status"] == "ACTIVE"

    # 3. Create second customer to verify sequential code generation
    cust_data_2 = cust_data.copy()
    cust_data_2["customer_name"] = "Second Customer"
    cust_data_2["gstin"] = "27BBBBB2222B2Z2"
    cust_data_2["email"] = "cust2@company.com"
    cust_data_2["phone"] = "9876543211"

    create_resp_2 = await client.post("/api/v1/customers/", json=cust_data_2, headers=staff_headers)
    assert create_resp_2.status_code == 201
    assert create_resp_2.json()["customer_code"] == "CUST-00002"

    # 4. Test validation errors (invalid GSTIN/PAN/Pincode formats)
    bad_data = cust_data.copy()
    bad_data["gstin"] = "INVALIDGST"
    bad_data["pan"] = "INVALIDPAN"
    bad_data["billing_pincode"] = "12345"
    bad_resp = await client.post("/api/v1/customers/", json=bad_data, headers=staff_headers)
    assert bad_resp.status_code == 422

    # 5. Test uniqueness constraints (GSTIN/Email/Phone duplicate within same company)
    dup_data = cust_data.copy()
    dup_data["customer_name"] = "Dup Customer"
    # Same GSTIN as customer 1
    dup_resp = await client.post("/api/v1/customers/", json=dup_data, headers=staff_headers)
    assert dup_resp.status_code == 409

    # 6. Test company isolation (uniqueness check should allow same GSTIN in different company)
    company_b, admin_b, staff_b, pwd_b = await _setup_test_env(db_session, "Company B", "comp-b")
    login_b_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": staff_b.email, "password": pwd_b}
    )
    staff_b_headers = {"Authorization": f"Bearer {login_b_resp.json()['access_token']}"}

    cust_data_b = cust_data.copy()
    cust_data_b["company_id"] = str(company_b.id)
    cust_data_b["email"] = "cust_b@company.com"
    cust_data_b["phone"] = "8765432109"

    create_b_resp = await client.post("/api/v1/customers/", json=cust_data_b, headers=staff_b_headers)
    assert create_b_resp.status_code == 201
    assert create_b_resp.json()["customer_code"] == "CUST-00001"  # Starts at 1 for Company B

    # 7. Test Retrieval (Get by ID and List)
    cust_id = created_cust["id"]
    get_resp = await client.get(f"/api/v1/customers/{cust_id}", headers=staff_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["customer_name"] == "Test Customer"

    # Verify company B cannot read company A's customer
    get_isolation_resp = await client.get(f"/api/v1/customers/{cust_id}", headers=staff_b_headers)
    assert get_isolation_resp.status_code == 404

    # List customers for company A
    list_resp = await client.get("/api/v1/customers/", headers=staff_headers)
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 2

    # 8. Test Update Customer
    update_data = {"customer_name": "Updated Name"}
    update_resp = await client.put(f"/api/v1/customers/{cust_id}", json=update_data, headers=staff_headers)
    assert update_resp.status_code == 200
    assert update_resp.json()["customer_name"] == "Updated Name"

    # 9. Test Delete Access Control (Staff cannot delete)
    delete_staff_resp = await client.delete(f"/api/v1/customers/{cust_id}", headers=staff_headers)
    assert delete_staff_resp.status_code == 403

    # 10. Test Hard Delete (Delete customer 2 - no linked invoices)
    cust_id_2 = create_resp_2.json()["id"]
    delete_admin_resp = await client.delete(f"/api/v1/customers/{cust_id_2}", headers=admin_headers)
    assert delete_admin_resp.status_code == 200

    # Verify customer 2 is permanently gone
    deleted_get_resp = await client.get(f"/api/v1/customers/{cust_id_2}", headers=staff_headers)
    assert deleted_get_resp.status_code == 404

    # 11. Test Soft Delete (Customer 1 - has linked invoices)
    invoice = Invoice(
        company_id=company.id,
        customer_id=uuid.UUID(cust_id),
        invoice_number="INV-TEST-001",
        invoice_date=date.today(),
        due_date=date.today(),
        status=InvoiceStatus.DRAFT,
        subtotal=Decimal("100.00"),
        cgst=Decimal("9.00"),
        sgst=Decimal("9.00"),
        igst=Decimal("0.00"),
        discount=Decimal("0.00"),
        total_amount=Decimal("118.00"),
        amount_paid=Decimal("0.00"),
        balance_due=Decimal("118.00"),
    )
    db_session.add(invoice)
    await db_session.flush()

    delete_admin_resp_2 = await client.delete(f"/api/v1/customers/{cust_id}", headers=admin_headers)
    assert delete_admin_resp_2.status_code == 200
    assert delete_admin_resp_2.json()["status"] == "INACTIVE"  # Soft deleted!

    # Verify customer 1 is still queryable but is INACTIVE
    get_resp_inactive = await client.get(f"/api/v1/customers/{cust_id}", headers=staff_headers)
    assert get_resp_inactive.status_code == 200
    assert get_resp_inactive.json()["status"] == "INACTIVE"


@pytest.mark.asyncio(loop_scope="session")
async def test_customer_list_sorting_filtering_searching(client: AsyncClient, db_session: AsyncSession):
    """
    Test paginated customer listing with sorting, filtering, and search parameters.
    """
    company, admin, staff, pwd = await _setup_test_env(db_session, "Company C", "comp-c")
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": staff.email, "password": pwd}
    )
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # Add 3 test customers
    c1 = Customer(
        company_id=company.id,
        customer_code="CUST-00001",
        customer_name="Alice Customer",
        billing_address_line1="Address 1",
        billing_city="Pune",
        billing_state="Maharashtra",
        billing_pincode="411001",
        customer_type="Business",
        customer_category="B2B",
        status="ACTIVE"
    )
    c2 = Customer(
        company_id=company.id,
        customer_code="CUST-00002",
        customer_name="Bob Client",
        billing_address_line1="Address 2",
        billing_city="Mumbai",
        billing_state="Maharashtra",
        billing_pincode="400001",
        customer_type="Individual",
        customer_category="B2C",
        status="ACTIVE"
    )
    c3 = Customer(
        company_id=company.id,
        customer_code="CUST-00003",
        customer_name="Charlie Export",
        billing_address_line1="Address 3",
        billing_city="London",
        billing_state="Out-of-State",
        billing_pincode="000000",
        customer_type="Business",
        customer_category="Export",
        status="INACTIVE"
    )
    db_session.add_all([c1, c2, c3])
    await db_session.flush()

    # 1. Test Search by Name
    search_resp = await client.get("/api/v1/customers/?search=Bob", headers=headers)
    assert search_resp.status_code == 200
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["customer_name"] == "Bob Client"

    # 2. Test Filtering by Status
    filter_status_resp = await client.get("/api/v1/customers/?status=INACTIVE", headers=headers)
    assert filter_status_resp.status_code == 200
    assert filter_status_resp.json()["total"] == 1
    assert filter_status_resp.json()["items"][0]["customer_name"] == "Charlie Export"

    # 3. Test Filtering by Category
    filter_cat_resp = await client.get("/api/v1/customers/?customer_category=B2B", headers=headers)
    assert filter_cat_resp.status_code == 200
    assert filter_cat_resp.json()["total"] == 1
    assert filter_cat_resp.json()["items"][0]["customer_name"] == "Alice Customer"

    # 4. Test Sorting by Alphabetical
    sort_resp = await client.get("/api/v1/customers/?sort_by=alphabetical", headers=headers)
    assert sort_resp.status_code == 200
    items = sort_resp.json()["items"]
    assert items[0]["customer_name"] == "Alice Customer"
    assert items[1]["customer_name"] == "Bob Client"
    assert items[2]["customer_name"] == "Charlie Export"
