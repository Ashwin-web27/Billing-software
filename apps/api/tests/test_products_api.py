import uuid
from decimal import Decimal
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.shared.utils.password import hash_password
from app.db.base import UserRole, UserStatus, StockTransactionType, StockReferenceType
from app.db.models.company import Company, User, Vendor
from app.db.models.inventory import Product, StockLedger, PoItem


@pytest.mark.asyncio(loop_scope="session")
async def test_products_management_flow(client: AsyncClient, db_session: AsyncSession):
    # 1. Setup Company A and B
    company_a = Company(
        company_name="Company A Tech Solutions",
        gstin="27AAAAA1111A1Z1",
        pan="AAAAA1111A",
        address="100 Tech Park",
        city="Mumbai",
        state="Maharashtra",
        pincode="400001",
        phone="9876543210",
        email="info@comp-a.com"
    )
    company_b = Company(
        company_name="Company B Logistics",
        gstin="27BBBBB2222B2Z2",
        pan="BBBBB2222B",
        address="200 Freight Yard",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9876543211",
        email="info@comp-b.com"
    )
    db_session.add_all([company_a, company_b])
    await db_session.flush()

    raw_pwd = "SecurePassword123!"
    admin_a = User(
        company_id=company_a.id,
        full_name="Company A Admin",
        email="admin@comp-a.com",
        phone="9000000001",
        password_hash=hash_password(raw_pwd),
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    staff_a = User(
        company_id=company_a.id,
        full_name="Company A Staff",
        email="staff@comp-a.com",
        phone="9000000002",
        password_hash=hash_password(raw_pwd),
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE
    )
    admin_b = User(
        company_id=company_b.id,
        full_name="Company B Admin",
        email="admin@comp-b.com",
        phone="9000000003",
        password_hash=hash_password(raw_pwd),
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    db_session.add_all([admin_a, staff_a, admin_b])
    await db_session.flush()

    # Log in all users
    async def get_headers(email: str) -> dict:
        resp = await client.post(
            "/api/v1/auth/login",
            data={"username": email, "password": raw_pwd}
        )
        assert resp.status_code == 200
        return {"Authorization": f"Bearer {resp.json()['access_token']}"}

    headers_admin_a = await get_headers("admin@comp-a.com")
    headers_staff_a = await get_headers("staff@comp-a.com")
    headers_admin_b = await get_headers("admin@comp-b.com")

    # 2. Test Product Type = "Product" with Opening Stock
    prod_data = {
        "sku": "PROD-ITEM-01",
        "barcode": "111122223333",
        "product_name": "Premium Keyboard",
        "description": "Mechanical gaming keyboard",
        "product_type": "Product",
        "category": "Peripherals",
        "sub_category": "Keyboards",
        "brand": "Razer",
        "hsn_sac_code": "84716040",
        "gst_rate": 18.00,
        "purchase_price": 2500.00,
        "selling_price": 3500.00,
        "mrp": 4500.00,
        "discount_percentage": 5.00,
        "unit_of_measure": "PCS",
        "opening_stock": 20,
        "reorder_level": 5,
        "minimum_stock": 2,
        "maximum_stock": 50,
        "warehouse_name": "Main Warehouse",
        "rack_number": "A1",
        "shelf_number": "3"
    }

    # Add vendor for company A to check preferred_vendor_id relation
    vendor_a = Vendor(
        company_id=company_a.id,
        vendor_name="Keyboard Wholesaler Ltd",
        gstin="27VENDA1111A1Z1",
        state="Maharashtra",
        phone="9000000004"
    )
    db_session.add(vendor_a)
    await db_session.flush()
    prod_data["preferred_vendor_id"] = str(vendor_a.id)

    # Post as STAFF (should succeed)
    create_resp = await client.post("/api/v1/products/", json=prod_data, headers=headers_staff_a)
    assert create_resp.status_code == 201
    prod_a_res = create_resp.json()
    assert prod_a_res["product_code"].startswith("PROD-")
    assert prod_a_res["current_stock"] == 20

    # Verify that OPENING_STOCK was posted to StockLedger
    ledger_stmt = select(StockLedger).filter(StockLedger.product_id == prod_a_res["id"])
    ledger_entries = (await db_session.execute(ledger_stmt)).scalars().all()
    assert len(ledger_entries) == 1
    assert ledger_entries[0].transaction_type == StockTransactionType.OPENING_STOCK
    assert ledger_entries[0].quantity_change == 20

    # 3. Test Service Creation (ignores stock metrics and warehouse)
    service_data = {
        "sku": "SERV-MAINT-01",
        "product_name": "Keyboard Maintenance Service",
        "product_type": "Service",
        "hsn_sac_code": "998713",
        "gst_rate": 18.00,
        "purchase_price": 500.00,
        "selling_price": 800.00,
        "mrp": 1000.00,
        "opening_stock": 10,  # Should be ignored/set to 0
        "warehouse_name": "Main Warehouse"  # Should be ignored
    }
    serv_resp = await client.post("/api/v1/products/", json=service_data, headers=headers_staff_a)
    assert serv_resp.status_code == 201
    serv_res = serv_resp.json()
    assert serv_res["opening_stock"] == 0
    assert serv_res["current_stock"] == 0
    assert serv_res["warehouse_name"] is None

    # 4. Pricing Validation Checks
    # Selling price < purchase price
    bad_price_data = prod_data.copy()
    bad_price_data["sku"] = "BAD-PRICE"
    bad_price_data["selling_price"] = 2000.00  # purchase is 2500
    bad_resp = await client.post("/api/v1/products/", json=bad_price_data, headers=headers_staff_a)
    assert bad_resp.status_code == 422

    # MRP < selling price
    bad_mrp_data = prod_data.copy()
    bad_mrp_data["sku"] = "BAD-MRP"
    bad_mrp_data["mrp"] = 3000.00  # selling is 3500
    bad_resp = await client.post("/api/v1/products/", json=bad_mrp_data, headers=headers_staff_a)
    assert bad_resp.status_code == 422

    # 5. Company Isolation & Unique constraints
    # Create product in Company B with the same SKU (should succeed because scoped by company)
    prod_data_b = prod_data.copy()
    prod_data_b.pop("preferred_vendor_id")
    create_b_resp = await client.post("/api/v1/products/", json=prod_data_b, headers=headers_admin_b)
    assert create_b_resp.status_code == 201

    # Create product in Company A with the same SKU (should fail with 409 Conflict)
    duplicate_sku_resp = await client.post("/api/v1/products/", json=prod_data, headers=headers_admin_a)
    assert duplicate_sku_resp.status_code == 409

    # Company B user trying to retrieve Company A's product (should fail with 404)
    get_isolated_resp = await client.get(f"/api/v1/products/{prod_a_res['id']}", headers=headers_admin_b)
    assert get_isolated_resp.status_code == 404

    # 6. Pagination, Filtering, and Search (Company A)
    # Search by Category
    search_resp = await client.get("/api/v1/products/?search=Peripherals", headers=headers_staff_a)
    assert search_resp.status_code == 200
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["id"] == prod_a_res["id"]

    # Filter by Product Type
    filter_type_resp = await client.get("/api/v1/products/?product_type=Service", headers=headers_staff_a)
    assert filter_type_resp.status_code == 200
    assert filter_type_resp.json()["total"] == 1
    assert filter_type_resp.json()["items"][0]["id"] == serv_res["id"]

    # 6.5. Update Product details
    update_payload = {
        "product_name": "Premium Keyboard Updated",
        "minimum_stock": 5,
        "maximum_stock": 60,
        "opening_stock": 30,
    }
    update_resp = await client.put(f"/api/v1/products/{prod_a_res['id']}", json=update_payload, headers=headers_staff_a)
    assert update_resp.status_code == 200
    updated_res = update_resp.json()
    assert updated_res["product_name"] == "Premium Keyboard Updated"
    assert updated_res["minimum_stock"] == 5
    assert updated_res["maximum_stock"] == 60
    assert updated_res["opening_stock"] == 30
    assert updated_res["current_stock"] == 30
    assert updated_res["updated_at"] is not None



    # 7. Authorization checks on Deletion
    # STAFF tries to delete product (should fail with 403 Forbidden)
    delete_staff_resp = await client.delete(f"/api/v1/products/{prod_a_res['id']}", headers=headers_staff_a)
    assert delete_staff_resp.status_code == 403

    # 8. Deletion & Soft-delete
    # Hard delete product with no transactions (service item)
    delete_serv_resp = await client.delete(f"/api/v1/products/{serv_res['id']}", headers=headers_admin_a)
    assert delete_serv_resp.status_code == 200
    # Retrieve deleted item to verify hard delete
    get_deleted = await client.get(f"/api/v1/products/{serv_res['id']}", headers=headers_admin_a)
    assert get_deleted.status_code == 404

    # Soft delete item with stock entries (Keyboard has 20 opening stock units in ledger)
    delete_prod_resp = await client.delete(f"/api/v1/products/{prod_a_res['id']}", headers=headers_admin_a)
    assert delete_prod_resp.status_code == 200
    assert delete_prod_resp.json()["status"] == "INACTIVE"
    # Verify it still exists in the database
    get_soft_deleted = await client.get(f"/api/v1/products/{prod_a_res['id']}", headers=headers_admin_a)
    assert get_soft_deleted.status_code == 200
    assert get_soft_deleted.json()["status"] == "INACTIVE"
