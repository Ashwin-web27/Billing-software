import uuid
from decimal import Decimal
from datetime import date
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.shared.utils.password import hash_password
from app.db.base import UserRole, UserStatus, QuotationStatus, InvoiceStatus, StockTransactionType, StockReferenceType
from app.db.models.company import Company, User
from app.db.models.audit_log import AuditLog
from app.db.models.invoicing import Customer, Quotation, Invoice, QuotationItem
from app.db.models.inventory import Product, StockLedger


@pytest.mark.asyncio(loop_scope="session")
async def test_quotation_to_invoice_conversion_flow(client: AsyncClient, db_session: AsyncSession):
    """
    Integration test for the Quotation to Sales Invoice conversion workflow.
    """
    # 1. Setup Company and User
    company = Company(
        company_name="Conversion Tech Pvt Ltd",
        gstin="27ABCDE1234F1Z5",
        pan="ABCDE1234F",
        address="101, Tech Park",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9876543220",
        email="info@convtech.in"
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "SecurePassword123!"
    staff = User(
        company_id=company.id,
        full_name="Conversion Staff",
        email="staff@convtech.in",
        phone="9876543221",
        password_hash=hash_password(raw_pwd),
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE
    )
    db_session.add(staff)
    await db_session.flush()

    # Login Staff
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "staff@convtech.in", "password": raw_pwd}
    )
    assert login_resp.status_code == 200
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # 2. Setup Products (Physical Product and Service)
    physical_prod = Product(
        company_id=company.id,
        sku="PHYS-001",
        product_name="Wireless Mouse",
        product_type="Product",  # Stock tracked
        selling_price=Decimal("1500.00"),
        cost_price=Decimal("800.00"),
        gst_rate=Decimal("18.0"),
        hsn_sac_code="8471"
    )
    service_prod = Product(
        company_id=company.id,
        sku="SERV-001",
        product_name="Software Installation Service",
        product_type="Service",  # Stock NOT tracked
        selling_price=Decimal("500.00"),
        cost_price=Decimal("0.00"),
        gst_rate=Decimal("18.0"),
        hsn_sac_code="9983"
    )
    db_session.add_all([physical_prod, service_prod])
    await db_session.flush()

    # Initial stock entry for physical product
    initial_stock = StockLedger(
        product_id=physical_prod.id,
        transaction_type=StockTransactionType.OPENING_STOCK,
        reference_type=StockReferenceType.STOCK_ADJUSTMENT,
        quantity_change=Decimal("50.0")
    )
    db_session.add(initial_stock)
    await db_session.flush()

    # 3. Create Customer
    customer = Customer(
        company_id=company.id,
        customer_name="Global Enterprise Inc",
        email="procure@global.com",
        phone="9988776655",
        billing_address="202, Trade Tower",
        city="Mumbai",
        state="Maharashtra",
        pincode="400002"
    )
    db_session.add(customer)
    await db_session.flush()

    # 4. Create Quotation in DRAFT status
    quotation = Quotation(
        company_id=company.id,
        customer_id=customer.id,
        quotation_number="QT-000001",
        quotation_date=date.today(),
        valid_until=date.today(),
        subtotal=Decimal("3500.00"),
        discount_type="percentage",
        discount_value=Decimal("10.0"),
        discount_amount=Decimal("350.00"),
        tax_amount=Decimal("567.00"),
        cgst=Decimal("283.50"),
        sgst=Decimal("283.50"),
        igst=Decimal("0.00"),
        round_off=Decimal("0.00"),
        grand_total=Decimal("3717.00"),
        status=QuotationStatus.DRAFT,
        created_by=staff.id,
        updated_by=staff.id
    )
    db_session.add(quotation)
    await db_session.flush()

    qi1 = QuotationItem(
        quotation_id=quotation.id,
        product_id=physical_prod.id,
        quantity=Decimal("2.0"),
        unit="PCS",
        unit_price=Decimal("1500.00"),
        discount_percentage=Decimal("0.0"),
        gst_rate=Decimal("18.0"),
        tax_amount=Decimal("486.00"),
        line_total=Decimal("3186.00")
    )
    qi2 = QuotationItem(
        quotation_id=quotation.id,
        product_id=service_prod.id,
        quantity=Decimal("1.0"),
        unit="HRS",
        unit_price=Decimal("500.00"),
        discount_percentage=Decimal("0.0"),
        gst_rate=Decimal("18.0"),
        tax_amount=Decimal("81.00"),
        line_total=Decimal("531.00")
    )
    db_session.add_all([qi1, qi2])
    await db_session.flush()

    # 5. Try converting a DRAFT quotation (should fail 422)
    conv_fail_resp = await client.post(
        f"/api/v1/quotations/{quotation.id}/convert",
        headers=headers
    )
    assert conv_fail_resp.status_code == 422
    assert "Only ACCEPTED quotations" in conv_fail_resp.json()["detail"]

    # 6. Change Quotation status to ACCEPTED
    quotation.status = QuotationStatus.ACCEPTED
    await db_session.flush()

    # 7. Convert ACCEPTED quotation to Invoice (should succeed 200)
    conv_resp = await client.post(
        f"/api/v1/quotations/{quotation.id}/convert",
        json={"notes": "Converted from quote by test client"},
        headers=headers
    )
    assert conv_resp.status_code == 200
    invoice_data = conv_resp.json()
    assert invoice_data["invoice_number"].startswith("INV-")
    assert invoice_data["status"] == InvoiceStatus.FINALIZED.value
    assert Decimal(str(invoice_data["total_amount"])) == Decimal("3717.00")
    assert invoice_data["quotation_id"] == str(quotation.id)

    # 8. Check quotation status and linkage on DB
    await db_session.refresh(quotation)
    assert quotation.status == QuotationStatus.CONVERTED
    assert quotation.invoice_id is not None
    assert str(quotation.invoice_id) == invoice_data["id"]
    assert quotation.converted_at is not None
    assert quotation.converted_by == staff.id

    # 9. Verify Stock Levels (Deducted 2 from Mouse, Service not deducted)
    # Total mouse stock change = +50 (initial) - 2 (sales invoice) = 48
    res_stock = await db_session.execute(
        select(func.sum(StockLedger.quantity_change))
        .filter(StockLedger.product_id == physical_prod.id)
    )
    mouse_stock = res_stock.scalar()
    assert mouse_stock == Decimal("48.0")

    # Service product stock change = 0 (no ledger entry created for Service)
    res_service_stock = await db_session.execute(
        select(func.sum(StockLedger.quantity_change))
        .filter(StockLedger.product_id == service_prod.id)
    )
    assert res_service_stock.scalar() is None

    # 10. Check Audit Logs
    audit_res = await db_session.execute(
        select(AuditLog).filter(AuditLog.company_id == company.id).order_by(AuditLog.created_at.desc())
    )
    audit_logs = audit_res.scalars().all()
    actions = [log.action for log in audit_logs]
    assert "QUOTATION_CONVERTED" in actions
    assert "INVOICE_CREATED" in actions

    # 11. Verify duplicate conversion guard fails (should fail 422)
    conv_twice_resp = await client.post(
        f"/api/v1/quotations/{quotation.id}/convert",
        headers=headers
    )
    assert conv_twice_resp.status_code == 422
    assert "already been converted" in conv_twice_resp.json()["detail"]
