import uuid
from decimal import Decimal
from datetime import date
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password
from app.db.base import UserRole, UserStatus, PoStatus, StockTransactionType, StockReferenceType
from app.db.models.company import Company, User, Vendor
from app.db.models.inventory import Product, PurchaseOrder, PoItem, StockLedger


@pytest.mark.asyncio(loop_scope="session")
async def test_inventory_flow(client: AsyncClient, db_session: AsyncSession):
    """
    Complete end-to-end integration test for the Inventory Module.
    Tests Product CRUD, PO workflow, autocalculations, auto-ledger posting,
    low stock, and inventory valuation endpoints.
    """
    # 1. Setup Company, Vendor, and Admin User
    company = Company(
        company_name="Inventory SME Private Ltd",
        gstin="27AAACH5555A1Z1",
        pan="AAACH5555A",
        address="100, Warehouse Road",
        city="Pune",
        state="Maharashtra",
        pincode="411018",
        phone="9876543211",
        email="inventory@sme.in"
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "SecurePassword123!"
    admin = User(
        company_id=company.id,
        full_name="Inventory Admin",
        email="admin@inventorysme.in",
        phone="9876543212",
        password_hash=hash_password(raw_pwd),
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    db_session.add(admin)

    # Vendor inside same state (Maharashtra) -> Intra-state GST (CGST + SGST split)
    vendor_intra = Vendor(
        company_id=company.id,
        vendor_name="Intra State Supplier",
        gstin="27SUPPL2222A1Z2",
        pan="SUPPL2222A",
        state="Maharashtra",
        phone="9000000002"
    )
    # Vendor outside state (Gujarat) -> Inter-state GST (IGST)
    vendor_inter = Vendor(
        company_id=company.id,
        vendor_name="Inter State Supplier",
        gstin="24SUPPL3333A1Z3",
        pan="SUPPL3333A",
        state="Gujarat",
        phone="9000000003"
    )
    db_session.add_all([vendor_intra, vendor_inter])
    await db_session.flush()

    # Login Admin
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@inventorysme.in", "password": raw_pwd}
    )
    assert login_resp.status_code == 200
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # 2. Test Product Creation and Pricing Checks
    # Cost price > Selling price (Should fail validation)
    bad_product = {
        "sku": "BAD-PROD-001",
        "product_name": "Cheaper Sale Item",
        "hsn_sac_code": "84713010",
        "gst_rate": 18.00,
        "cost_price": 100.00,
        "selling_price": 50.00,  # selling < cost
        "reorder_level": 5
    }
    bad_resp = await client.post("/api/v1/products/", json=bad_product, headers=headers)
    assert bad_resp.status_code == 422

    # Valid Product creation
    laptop_data = {
        "sku": "LAPTOP-X1",
        "barcode": "888877776666",
        "product_name": "Sleek Laptop Core i7",
        "hsn_sac_code": "84713010",
        "gst_rate": 18.00,
        "cost_price": 45000.00,
        "selling_price": 60000.00,
        "reorder_level": 10,
        "unit_of_measure": "PCS"
    }
    laptop_resp = await client.post("/api/v1/products/", json=laptop_data, headers=headers)
    assert laptop_resp.status_code == 201
    laptop_id = laptop_resp.json()["id"]

    mouse_data = {
        "sku": "MOUSE-W1",
        "barcode": "888877776665",
        "product_name": "Wireless Mouse",
        "hsn_sac_code": "84716060",
        "gst_rate": 12.00,
        "cost_price": 800.00,
        "selling_price": 1200.00,
        "reorder_level": 25,
        "unit_of_measure": "PCS"
    }
    mouse_resp = await client.post("/api/v1/products/", json=mouse_data, headers=headers)
    assert mouse_resp.status_code == 201
    mouse_id = mouse_resp.json()["id"]

    # 3. Test Duplicate SKU / Barcode check
    dup_resp = await client.post("/api/v1/products/", json=laptop_data, headers=headers)
    assert dup_resp.status_code == 409

    # 4. Test Purchase Order Creation and Auto-calculations (Intra-state)
    # 2 laptops @ 45,000 + 5 mice @ 800
    # Laptops tax: 90,000 * 18% = 16,200
    # Mice tax: 4,000 * 12% = 480
    # Subtotal: 94,000
    # Total tax: 16,680
    # Since Intra-state (Maharashtra to Maharashtra): CGST = 8,340, SGST = 8,340, IGST = 0
    # Total PO amount: 110,680
    po_intra_data = {
        "vendor_id": str(vendor_intra.id),
        "po_date": "2026-07-07",
        "status": "DRAFT",
        "items": [
            {"product_id": laptop_id, "quantity": 2, "unit_price": 45000.00},
            {"product_id": mouse_id, "quantity": 5, "unit_price": 800.00}
        ]
    }
    po_resp = await client.post("/api/v1/purchase-orders/", json=po_intra_data, headers=headers)
    assert po_resp.status_code == 201
    po_json = po_resp.json()
    po_id = po_json["id"]
    assert po_json["po_number"].startswith("PO-20260707-")
    assert Decimal(po_json["subtotal"]) == Decimal("94000.00")
    assert Decimal(po_json["cgst"]) == Decimal("8340.00")
    assert Decimal(po_json["sgst"]) == Decimal("8340.00")
    assert Decimal(po_json["igst"]) == Decimal("0.00")
    assert Decimal(po_json["total_amount"]) == Decimal("110680.00")

    # 5. Test Purchase Order Auto-calculations (Inter-state)
    # Laptops tax: 90,000 * 18% = 16,200
    # Since Inter-state (Gujarat to Maharashtra): IGST = 16,200, CGST = 0, SGST = 0
    po_inter_data = {
        "vendor_id": str(vendor_inter.id),
        "po_date": "2026-07-07",
        "status": "DRAFT",
        "items": [
            {"product_id": laptop_id, "quantity": 2, "unit_price": 45000.00}
        ]
    }
    po_inter_resp = await client.post("/api/v1/purchase-orders/", json=po_inter_data, headers=headers)
    assert po_inter_resp.status_code == 201
    po_inter_json = po_inter_resp.json()
    assert Decimal(po_inter_json["igst"]) == Decimal("16200.00")
    assert Decimal(po_inter_json["cgst"]) == Decimal("0.00")
    assert Decimal(po_inter_json["sgst"]) == Decimal("0.00")

    # 6. Test PO Workflow and Stock Posting on RECEIVED
    # Verify stock is currently 0
    prod_laptop_resp = await client.get(f"/api/v1/products/{laptop_id}", headers=headers)
    assert prod_laptop_resp.json()["current_stock"] == 0

    # Transition DRAFT -> SENT
    sent_resp = await client.put(f"/api/v1/purchase-orders/{po_id}", json={"status": "SENT"}, headers=headers)
    assert sent_resp.status_code == 200
    assert sent_resp.json()["status"] == "SENT"

    # Transition SENT -> RECEIVED
    rcvd_resp = await client.put(f"/api/v1/purchase-orders/{po_id}", json={"status": "RECEIVED"}, headers=headers)
    assert rcvd_resp.status_code == 200
    assert rcvd_resp.json()["status"] == "RECEIVED"

    # Verify stock ledger entries were automatically generated
    ledger_resp = await client.get("/api/v1/stock-ledger/", headers=headers)
    assert ledger_resp.status_code == 200
    assert ledger_resp.json()["total"] == 2  # one entry for laptop, one for mouse

    # Verify laptop stock is now 2 and mouse is 5
    laptop_fresh = await client.get(f"/api/v1/products/{laptop_id}", headers=headers)
    assert laptop_fresh.json()["current_stock"] == 2
    mouse_fresh = await client.get(f"/api/v1/products/{mouse_id}", headers=headers)
    assert mouse_fresh.json()["current_stock"] == 5

    # 7. Test Block modifications once Received
    update_fail_resp = await client.put(f"/api/v1/purchase-orders/{po_id}", json={"po_date": "2026-07-08"}, headers=headers)
    assert update_fail_resp.status_code == 422

    delete_fail_resp = await client.delete(f"/api/v1/purchase-orders/{po_id}", headers=headers)
    assert delete_fail_resp.status_code == 422

    # 8. Test Stock Adjustments
    # Fails for zero change
    adj_zero = {
        "product_id": laptop_id,
        "quantity_change": 0,
        "transaction_type": "ADJUSTMENT"
    }
    adj_zero_resp = await client.post("/api/v1/stock-ledger/adjust", json=adj_zero, headers=headers)
    assert adj_zero_resp.status_code == 422

    # Fails if overall stock level goes below 0 (laptop has 2, subtract 3)
    adj_neg = {
        "product_id": laptop_id,
        "quantity_change": -3,
        "transaction_type": "ADJUSTMENT"
    }
    adj_neg_resp = await client.post("/api/v1/stock-ledger/adjust", json=adj_neg, headers=headers)
    assert adj_neg_resp.status_code == 422

    # Succeeds if subtracting valid amount (subtract 1, stock should become 1)
    adj_ok = {
        "product_id": laptop_id,
        "quantity_change": -1,
        "transaction_type": "ADJUSTMENT"
    }
    adj_ok_resp = await client.post("/api/v1/stock-ledger/adjust", json=adj_ok, headers=headers)
    assert adj_ok_resp.status_code == 201

    laptop_final = await client.get(f"/api/v1/products/{laptop_id}", headers=headers)
    assert laptop_final.json()["current_stock"] == 1

    # 9. Test Low Stock list
    # Laptop: reorder level 10, current stock 1 (Low Stock)
    # Mouse: reorder level 25, current stock 5 (Low Stock)
    low_stock_resp = await client.get("/api/v1/products/low-stock?page=1&page_size=10", headers=headers)
    assert low_stock_resp.status_code == 200
    assert low_stock_resp.json()["total"] == 2

    # 10. Test Inventory Valuation Report
    # Laptop: Quantity 1, Cost 45,000, Sell 60,000, Cost Val 45,000, Retail Val 60,000
    # Mouse: Quantity 5, Cost 800, Sell 1,200, Cost Val 4,000, Retail Val 6,000
    # Overall Cost Val: 49,000
    # Overall Retail Val: 66,000
    val_resp = await client.get("/api/v1/inventory/valuation", headers=headers)
    assert val_resp.status_code == 200
    val_json = val_resp.json()
    assert val_json["total_quantity"] == 6
    assert Decimal(str(val_json["total_cost_valuation"])) == Decimal("49000.00")
    assert Decimal(str(val_json["total_retail_valuation"])) == Decimal("66000.00")

    # 11. Test Chronological Stock Movement History
    history_resp = await client.get(f"/api/v1/products/{laptop_id}/history?page=1&page_size=10", headers=headers)
    assert history_resp.status_code == 200
    # 2 items posted via PO received + 1 item subtracted manually = 2 movements in history
    assert history_resp.json()["total"] == 2


@pytest.mark.asyncio(loop_scope="session")
async def test_direct_draft_to_received_transition(client: AsyncClient, db_session: AsyncSession):
    # Setup Company, Vendor, and Product
    company = Company(
        company_name="Transition Test SME",
        gstin="27AAACH6666A1Z1",
        pan="AAACH6666A",
        address="101, Test Road",
        city="Pune",
        state="Maharashtra",
        pincode="411018",
        phone="9876543212",
        email="transition@test.in"
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "SecurePassword123!"
    admin = User(
        company_id=company.id,
        full_name="Transition Admin",
        email="admin@transitiontest.in",
        phone="9876543213",
        password_hash=hash_password(raw_pwd),
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    db_session.add(admin)

    vendor = Vendor(
        company_id=company.id,
        vendor_name="Transition Supplier",
        gstin="27SUPPL3333A1Z2",
        pan="SUPPL3333A",
        state="Maharashtra",
        phone="9000000003"
    )
    db_session.add(vendor)
    await db_session.flush()

    product = Product(
        company_id=company.id,
        sku="TEST-TRANSITION-001",
        product_name="Transition Test Product",
        hsn_sac_code="84713010",
        gst_rate=Decimal("18.00"),
        cost_price=Decimal("100.00"),
        selling_price=Decimal("150.00"),
        reorder_level=5
    )
    db_session.add(product)
    await db_session.flush()

    # Login Admin
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@transitiontest.in", "password": raw_pwd}
    )
    assert login_resp.status_code == 200
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # Create Draft PO
    po_data = {
        "vendor_id": str(vendor.id),
        "po_date": "2026-07-07",
        "status": "DRAFT",
        "items": [
            {"product_id": str(product.id), "quantity": 10, "unit_price": 100.00}
        ]
    }
    po_resp = await client.post("/api/v1/purchase-orders/", json=po_data, headers=headers)
    assert po_resp.status_code == 201
    po_id = po_resp.json()["id"]

    # Transition directly from DRAFT to RECEIVED
    rcvd_resp = await client.put(f"/api/v1/purchase-orders/{po_id}", json={"status": "RECEIVED"}, headers=headers)
    assert rcvd_resp.status_code == 200
    assert rcvd_resp.json()["status"] == "RECEIVED"

    # Verify stock level was updated to 10
    product_resp = await client.get(f"/api/v1/products/{product.id}", headers=headers)
    assert product_resp.json()["current_stock"] == 10

