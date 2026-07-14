import uuid
from decimal import Decimal
from datetime import date
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.shared.utils.password import hash_password
from app.db.base import UserRole, UserStatus, QuotationStatus, InvoiceStatus, PaymentMethod, EwayBillStatus, StockTransactionType, StockReferenceType
from app.db.models.company import Company, User
from app.db.models.invoicing import Customer, Quotation, Invoice, Payment, EWayBill
from app.db.models.inventory import Product, StockLedger


@pytest.mark.asyncio(loop_scope="session")
async def test_sales_and_billing_flow(client: AsyncClient, db_session: AsyncSession):
    """
    Complete end-to-end integration test for the Sales & Billing Module (Phase 6).
    Tests Customer CRUD, Quotations, Invoices, Stock adjustments, Payments, and E-Way Bills.
    """
    # 1. Setup Company and Admin User
    company = Company(
        company_name="SME Sales India Corp",
        gstin="27ABCDE1234F1Z5",
        pan="ABCDE1234F",
        address="500, Business Hub",
        city="Mumbai",
        state="Maharashtra",
        pincode="400001",
        phone="9876543210",
        email="sales@smeindia.in"
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "SuperSecurePassword123!"
    admin = User(
        company_id=company.id,
        full_name="Sales Admin",
        email="admin@smeindia.in",
        phone="9876543211",
        password_hash=hash_password(raw_pwd),
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE
    )
    db_session.add(admin)
    await db_session.flush()

    # Login Admin
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@smeindia.in", "password": raw_pwd}
    )
    assert login_resp.status_code == 200
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # Create Products for Sales
    keyboard = Product(
        company_id=company.id,
        sku="KEYBOARD-K1",
        barcode="123456789012",
        product_name="Mechanical Keyboard",
        hsn_sac_code="84716060",
        gst_rate=Decimal("18.00"),
        cost_price=Decimal("1500.00"),
        selling_price=Decimal("2500.00"),
        reorder_level=5,
        unit_of_measure="PCS"
    )
    monitor = Product(
        company_id=company.id,
        sku="MONITOR-M1",
        barcode="123456789013",
        product_name="24-inch Monitor",
        hsn_sac_code="85285211",
        gst_rate=Decimal("12.00"),
        cost_price=Decimal("8000.00"),
        selling_price=Decimal("12000.00"),
        reorder_level=2,
        unit_of_measure="PCS"
    )
    db_session.add_all([keyboard, monitor])
    await db_session.flush()

    # Add initial stock to products via stock ledger so we don't have negative overall stock issues if validated
    # (Although dynamic live stock can be negative depending on validation, it's good practice)
    db_session.add_all([
        StockLedger(product_id=keyboard.id, transaction_type=StockTransactionType.OPENING_STOCK, reference_type=StockReferenceType.STOCK_ADJUSTMENT, quantity_change=Decimal("50")),
        StockLedger(product_id=monitor.id, transaction_type=StockTransactionType.OPENING_STOCK, reference_type=StockReferenceType.STOCK_ADJUSTMENT, quantity_change=Decimal("20"))
    ])
    await db_session.flush()

    # 2. Test Customer CRUD and Validations
    customer_intra_data = {
        "company_id": str(company.id),
        "customer_name": "Maharashtra Client Pvt Ltd",
        "gstin": "27CLINT5555A1Z3",
        "pan": "CLINT5555A",
        "email": "info@maharashtraclient.com",
        "phone": "9999988888",
        "billing_address": "Flat 202, Sector 15",
        "state": "Maharashtra",
        "pincode": "400703",
        "credit_limit": 50000.00
    }
    cust_resp = await client.post("/api/v1/customers/", json=customer_intra_data, headers=headers)
    assert cust_resp.status_code == 201
    cust_intra_id = cust_resp.json()["id"]

    # Inter-state client
    customer_inter_data = {
        "company_id": str(company.id),
        "customer_name": "Gujarat Buyer Ltd",
        "gstin": "24BUYER1111B1Z2",
        "pan": "BUYER1111B",
        "email": "purchasing@gujaratbuyer.com",
        "phone": "9999977777",
        "billing_address": "301 Commercial Circle",
        "state": "Gujarat",
        "pincode": "380009",
        "credit_limit": 100000.00
    }
    cust_inter_resp = await client.post("/api/v1/customers/", json=customer_inter_data, headers=headers)
    assert cust_inter_resp.status_code == 201
    cust_inter_id = cust_inter_resp.json()["id"]

    # Test Duplicate Email / GSTIN Checks
    dup_email_data = customer_intra_data.copy()
    dup_email_data["gstin"] = "27CLINT5555A1Z4" # Different GSTIN
    dup_resp = await client.post("/api/v1/customers/", json=dup_email_data, headers=headers)
    assert dup_resp.status_code == 409

    # Test GSTIN validation failure
    bad_gstin_data = customer_intra_data.copy()
    bad_gstin_data["gstin"] = "INVALIDGSTIN"
    bad_gstin_resp = await client.post("/api/v1/customers/", json=bad_gstin_data, headers=headers)
    assert bad_gstin_resp.status_code == 422

    # 3. Test Quotation CRUD and GST Split Logic
    # Scenario A: Intra-state client (Maharashtra -> Maharashtra) -> CGST + SGST split
    # Items: 2 keyboards @ 2500, 1 monitor @ 12000
    # Keyboard Tax: 5000 * 18% = 900
    # Monitor Tax: 12000 * 12% = 1440
    # Subtotal: 17000
    # Total tax: 2340
    # CGST: 1170, SGST: 1170, IGST: 0
    # Total: 19340
    quote_intra_data = {
        "company_id": str(company.id),
        "customer_id": str(cust_intra_id),
        "quotation_date": "2026-07-07",
        "status": "DRAFT",
        "discount_type": "FLAT",
        "discount_value": 0.00,
        "items": [
            {"product_id": str(keyboard.id), "quantity": 2, "unit_price": 2500.00},
            {"product_id": str(monitor.id), "quantity": 1, "unit_price": 12000.00}
        ]
    }
    q_resp = await client.post("/api/v1/quotations/", json=quote_intra_data, headers=headers)
    assert q_resp.status_code == 201
    q_json = q_resp.json()
    q_intra_id = q_json["id"]
    assert Decimal(q_json["subtotal"]) == Decimal("17000.00")
    assert Decimal(q_json["cgst"]) == Decimal("1170.00")
    assert Decimal(q_json["sgst"]) == Decimal("1170.00")
    assert Decimal(q_json["igst"]) == Decimal("0.00")
    assert Decimal(q_json["grand_total"]) == Decimal("19340.00")

    # Scenario B: Inter-state client (Maharashtra -> Gujarat) -> IGST
    # Items: 1 monitor @ 12000, discount 1000
    # Subtotal: 12000
    # Tax: 12000 * 12% = 1440
    # IGST: 1440, CGST: 0, SGST: 0
    # Total: 12000 + 1440 - 1000 = 12440
    quote_inter_data = {
        "company_id": str(company.id),
        "customer_id": str(cust_inter_id),
        "quotation_date": "2026-07-07",
        "status": "DRAFT",
        "discount_type": "FLAT",
        "discount_value": 1000.00,
        "items": [
            {"product_id": str(monitor.id), "quantity": 1, "unit_price": 12000.00}
        ]
    }
    q_inter_resp = await client.post("/api/v1/quotations/", json=quote_inter_data, headers=headers)
    assert q_inter_resp.status_code == 201
    q_inter_json = q_inter_resp.json()
    q_inter_id = q_inter_json["id"]
    assert Decimal(q_inter_json["subtotal"]) == Decimal("12000.00")
    assert Decimal(q_inter_json["igst"]) == Decimal("1320.00")
    assert Decimal(q_inter_json["cgst"]) == Decimal("0.00")
    assert Decimal(q_inter_json["sgst"]) == Decimal("0.00")
    assert Decimal(q_inter_json["grand_total"]) == Decimal("12320.00")

    # 4. Convert Quotation to Invoice Flow
    invoice_from_quote_data = {
        "company_id": str(company.id),
        "customer_id": str(cust_intra_id),
        "quotation_id": str(q_intra_id),
        "invoice_date": "2026-07-07",
        "due_date": "2026-08-07",
        "status": "DRAFT",
        "discount": 0.00,
        "items": [] # Empty list to trigger copy from quotation
    }
    inv_resp = await client.post("/api/v1/invoices/", json=invoice_from_quote_data, headers=headers)
    assert inv_resp.status_code == 201
    inv_json = inv_resp.json()
    inv_from_q_id = inv_json["id"]
    assert Decimal(inv_json["subtotal"]) == Decimal("17000.00")
    assert Decimal(inv_json["cgst"]) == Decimal("1170.00")
    assert Decimal(inv_json["sgst"]) == Decimal("1170.00")
    assert Decimal(inv_json["igst"]) == Decimal("0.00")
    assert Decimal(inv_json["total_amount"]) == Decimal("19340.00")

    # Verify Quotation status is now CONVERTED
    chk_q_resp = await client.get(f"/api/v1/quotations/{q_intra_id}", headers=headers)
    assert chk_q_resp.json()["status"] == "CONVERTED"

    # Verify that converted quotation cannot be modified
    fail_upd_resp = await client.put(f"/api/v1/quotations/{q_intra_id}", json={"discount_value": 200.00}, headers=headers)
    assert fail_upd_resp.status_code == 422

    # Verify that converted quotation cannot be deleted
    fail_del_resp = await client.delete(f"/api/v1/quotations/{q_intra_id}", headers=headers)
    assert fail_del_resp.status_code == 422

    # 5. Inventory Integration & Status transitions
    # Finalize the invoice -> decreases stock levels
    final_resp = await client.put(f"/api/v1/invoices/{inv_from_q_id}", json={"status": "FINALIZED"}, headers=headers)
    assert final_resp.status_code == 200
    assert final_resp.json()["status"] == "FINALIZED"

    # Verify stock ledger entries
    result_ledg = await db_session.execute(
        select(StockLedger).filter(
            StockLedger.reference_type == StockReferenceType.INVOICE,
            StockLedger.reference_id == inv_from_q_id
        )
    )
    ledger_entries = result_ledg.scalars().all()
    assert len(ledger_entries) == 2
    # Verify quantities are negative (stock reduction)
    for entry in ledger_entries:
        assert entry.quantity_change < 0
        if entry.product_id == keyboard.id:
            assert entry.quantity_change == Decimal("-2.000")
        elif entry.product_id == monitor.id:
            assert entry.quantity_change == Decimal("-1.000")

    # Transition FINALIZED back to DRAFT -> reverses the stock level deductions (Rollback)
    rollback_resp = await client.put(f"/api/v1/invoices/{inv_from_q_id}", json={"status": "DRAFT"}, headers=headers)
    assert rollback_resp.status_code == 200
    assert rollback_resp.json()["status"] == "DRAFT"

    # Verify the reversal entries in StockLedger
    result_rev = await db_session.execute(
        select(StockLedger).filter(
            StockLedger.reference_type == StockReferenceType.SALES_RETURN,
            StockLedger.reference_id == inv_from_q_id
        )
    )
    rev_entries = result_rev.scalars().all()
    assert len(rev_entries) == 2
    for entry in rev_entries:
        assert entry.quantity_change > 0
        if entry.product_id == keyboard.id:
            assert entry.quantity_change == Decimal("2.000")
        elif entry.product_id == monitor.id:
            assert entry.quantity_change == Decimal("1.000")

    # Finalize it again for subsequent payment and E-Way Bill testing
    refinal_resp = await client.put(f"/api/v1/invoices/{inv_from_q_id}", json={"status": "FINALIZED"}, headers=headers)
    assert refinal_resp.status_code == 200

    # 6. Payment API Integration
    # Record a partial payment
    pmt_data = {
        "invoice_id": str(inv_from_q_id),
        "amount": 9340.00,
        "payment_date": "2026-07-07",
        "method": "UPI",
        "reference_number": "TXN99998888",
        "notes": "Partial payment via GPay"
    }
    pmt_resp = await client.post("/api/v1/payments/", json=pmt_data, headers=headers)
    assert pmt_resp.status_code == 201
    pmt_json = pmt_resp.json()
    assert Decimal(pmt_json["amount"]) == Decimal("9340.00")

    # Check Invoice status (should be PARTIALLY_PAID, amount_paid: 9340.00, balance_due: 10000.00)
    chk_inv_resp = await client.get(f"/api/v1/invoices/{inv_from_q_id}", headers=headers)
    inv_data = chk_inv_resp.json()
    assert inv_data["status"] == "PARTIALLY_PAID"
    assert Decimal(inv_data["amount_paid"]) == Decimal("9340.00")
    assert Decimal(inv_data["balance_due"]) == Decimal("10000.00")

    # Attempt to pay more than the balance due (Should fail validation)
    exceed_pmt_data = {
        "invoice_id": str(inv_from_q_id),
        "amount": 15000.00,
        "payment_date": "2026-07-07",
        "method": "CASH"
    }
    exceed_resp = await client.post("/api/v1/payments/", json=exceed_pmt_data, headers=headers)
    assert exceed_resp.status_code == 422

    # Pay remaining balance
    final_pmt_data = {
        "invoice_id": str(inv_from_q_id),
        "amount": 10000.00,
        "payment_date": "2026-07-07",
        "method": "BANK_TRANSFER"
    }
    final_pmt_resp = await client.post("/api/v1/payments/", json=final_pmt_data, headers=headers)
    assert final_pmt_resp.status_code == 201

    # Check Invoice status (should be PAID, amount_paid: 19340.00, balance_due: 0.00)
    chk_inv_paid_resp = await client.get(f"/api/v1/invoices/{inv_from_q_id}", headers=headers)
    inv_paid_data = chk_inv_paid_resp.json()
    assert inv_paid_data["status"] == "PAID"
    assert Decimal(inv_paid_data["amount_paid"]) == Decimal("19340.00")
    assert Decimal(inv_paid_data["balance_due"]) == Decimal("0.00")

    # Try to modify paid invoice (should block)
    block_upd = await client.put(f"/api/v1/invoices/{inv_from_q_id}", json={"notes": "Can't change"}, headers=headers)
    assert block_upd.status_code == 422

    # 7. E-Way Bill generation (Mock)
    # Generate EWB for the invoice
    ewb_data = {
        "invoice_id": str(inv_from_q_id),
        "transporter_id": "TRANS12345",
        "transporter_name": "Fast Delivery Logistics",
        "vehicle_number": "MH12AB1234",
        "distance_km": 150.00,
        "from_state": "Maharashtra",
        "to_state": "Maharashtra",
        "from_pincode": "400001",
        "to_pincode": "411018"
    }
    ewb_resp = await client.post("/api/v1/eway-bills/", json=ewb_data, headers=headers)
    assert ewb_resp.status_code == 201
    ewb_json = ewb_resp.json()
    assert ewb_json["status"] == "GENERATED"
    assert len(ewb_json["ewb_number"]) == 12  # Mock generates a 12-digit random string/number
    assert ewb_json["transporter_id"] == "TRANS12345"
    assert ewb_json["vehicle_number"] == "MH12AB1234"
