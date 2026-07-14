"""
Integration tests for Phase 7 — Reporting, Dashboard & Analytics APIs.

Validates dashboard metrics, sales/purchase/expense/GST/payment/profit-loss
reports, chart data endpoints, and CSV/Excel/PDF export.
"""

import uuid
from decimal import Decimal
from datetime import date

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password
from app.db.base import (
    ExpenseCategory,
    ExpenseStatus,
    InvoiceStatus,
    PaymentMethod,
    PoStatus,
    StockReferenceType,
    StockTransactionType,
    UserRole,
    UserStatus,
)
from app.db.models.company import Company, Expense, User, Vendor
from app.db.models.inventory import PoItem, Product, PurchaseOrder, StockLedger
from app.db.models.invoicing import Customer, Invoice, InvoiceItem, Payment


@pytest.mark.asyncio(loop_scope="session")
async def test_reports_and_dashboard(client: AsyncClient, db_session: AsyncSession):
    """
    End-to-end test for Dashboard and all Report endpoints.
    Sets up a realistic data scenario, then validates every endpoint.
    """

    # =====================================================================
    # 1. Seed test data
    # =====================================================================

    company = Company(
        company_name="Analytics Test Corp",
        gstin="27ANALY1234A1Z5",
        pan="ANALY1234A",
        address="101, Data Drive",
        city="Pune",
        state="Maharashtra",
        pincode="411001",
        phone="9111111111",
        email="analytics@testcorp.in",
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "ReportTest123!"
    admin = User(
        company_id=company.id,
        full_name="Report Admin",
        email="admin@analyticstestcorp.in",
        phone="9111111112",
        password_hash=hash_password(raw_pwd),
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE,
    )
    staff_user = User(
        company_id=company.id,
        full_name="Report Staff",
        email="staff@analyticstestcorp.in",
        phone="9111111113",
        password_hash=hash_password(raw_pwd),
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE,
    )
    db_session.add_all([admin, staff_user])
    await db_session.flush()

    # Login Admin
    login = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@analyticstestcorp.in", "password": raw_pwd},
    )
    assert login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # Login Staff
    staff_login = await client.post(
        "/api/v1/auth/login",
        data={"username": "staff@analyticstestcorp.in", "password": raw_pwd},
    )
    assert staff_login.status_code == 200
    staff_headers = {"Authorization": f"Bearer {staff_login.json()['access_token']}"}

    # Vendor (intra-state for GST split)
    vendor = Vendor(
        company_id=company.id,
        vendor_name="Pune Parts Supplier",
        gstin="27PARTS5555A1Z2",
        pan="PARTS5555A",
        state="Maharashtra",
        phone="9222222222",
    )
    db_session.add(vendor)
    await db_session.flush()

    # Products
    widget = Product(
        company_id=company.id,
        sku="WIDGET-A1",
        product_name="Widget Alpha",
        hsn_sac_code="84716060",
        gst_rate=Decimal("18.00"),
        cost_price=Decimal("500.00"),
        selling_price=Decimal("1000.00"),
        reorder_level=10,
    )
    gadget = Product(
        company_id=company.id,
        sku="GADGET-B2",
        product_name="Gadget Beta",
        hsn_sac_code="85285211",
        gst_rate=Decimal("12.00"),
        cost_price=Decimal("2000.00"),
        selling_price=Decimal("3500.00"),
        reorder_level=5,
    )
    db_session.add_all([widget, gadget])
    await db_session.flush()

    # Opening stock
    db_session.add_all([
        StockLedger(
            product_id=widget.id,
            transaction_type=StockTransactionType.OPENING_STOCK,
            reference_type=StockReferenceType.STOCK_ADJUSTMENT,
            quantity_change=100,
        ),
        StockLedger(
            product_id=gadget.id,
            transaction_type=StockTransactionType.OPENING_STOCK,
            reference_type=StockReferenceType.STOCK_ADJUSTMENT,
            quantity_change=50,
        ),
    ])
    await db_session.flush()

    # Customer (intra-state)
    customer = Customer(
        company_id=company.id,
        customer_name="Report Buyer Pvt Ltd",
        gstin="27BUYER9999A1Z1",
        pan="BUYER9999A",
        email="buyer@reportbuyer.in",
        phone="9333333333",
        billing_address="42 Test Lane",
        state="Maharashtra",
        pincode="411002",
    )
    db_session.add(customer)
    await db_session.flush()

    # Purchase Order (RECEIVED)
    po = PurchaseOrder(
        vendor_id=vendor.id,
        po_number="PO-RPTTEST-0001",
        po_date=date.today(),
        status=PoStatus.RECEIVED,
        subtotal=Decimal("5000.00"),
        cgst=Decimal("450.00"),
        sgst=Decimal("450.00"),
        igst=Decimal("0.00"),
        total_amount=Decimal("5900.00"),
    )
    db_session.add(po)
    await db_session.flush()

    po_item = PoItem(
        purchase_order_id=po.id,
        product_id=widget.id,
        quantity=10,
        unit_price=Decimal("500.00"),
        gst_rate_snapshot=Decimal("18.00"),
        tax_amount=Decimal("900.00"),
        line_total=Decimal("5900.00"),
    )
    db_session.add(po_item)
    await db_session.flush()

    # Invoice (FINALIZED, intra-state)
    # 5 widgets @ 1000 = 5000, GST 18%: 900 total
    # CGST 450, SGST 450
    invoice = Invoice(
        company_id=company.id,
        customer_id=customer.id,
        invoice_number="INV-RPTTEST-0001",
        invoice_date=date.today(),
        due_date=date.today(),
        status=InvoiceStatus.FINALIZED,
        subtotal=Decimal("5000.00"),
        cgst=Decimal("450.00"),
        sgst=Decimal("450.00"),
        igst=Decimal("0.00"),
        discount=Decimal("0.00"),
        total_amount=Decimal("5900.00"),
        amount_paid=Decimal("2000.00"),
        balance_due=Decimal("3900.00"),
    )
    db_session.add(invoice)
    await db_session.flush()

    inv_item = InvoiceItem(
        invoice_id=invoice.id,
        product_id=widget.id,
        quantity=5,
        unit_price=Decimal("1000.00"),
        gst_rate_snapshot=Decimal("18.00"),
        tax_amount=Decimal("900.00"),
        line_total=Decimal("5900.00"),
    )
    db_session.add(inv_item)
    await db_session.flush()

    # Stock deduction for sale
    db_session.add(
        StockLedger(
            product_id=widget.id,
            transaction_type=StockTransactionType.SALE,
            reference_type=StockReferenceType.INVOICE,
            reference_id=invoice.id,
            quantity_change=-5,
        )
    )
    await db_session.flush()

    # Payment
    payment = Payment(
        invoice_id=invoice.id,
        amount=Decimal("2000.00"),
        payment_date=date.today(),
        method=PaymentMethod.UPI,
        reference_number="RPT-UPI-001",
    )
    db_session.add(payment)
    await db_session.flush()

    # Expense
    expense = Expense(
        company_id=company.id,
        category=ExpenseCategory.RENT,
        description="Office rent for July",
        amount=Decimal("15000.00"),
        gst_amount=Decimal("2700.00"),
        expense_date=date.today(),
        status=ExpenseStatus.APPROVED,
    )
    db_session.add(expense)
    await db_session.flush()

    # =====================================================================
    # 2. Dashboard
    # =====================================================================
    dash_resp = await client.get("/api/v1/dashboard/", headers=admin_headers)
    assert dash_resp.status_code == 200
    dash = dash_resp.json()

    assert dash["total_products"] >= 2
    assert dash["total_customers"] >= 1
    assert dash["total_vendors"] >= 1
    assert dash["total_invoices"] >= 1
    assert dash["total_purchase_orders"] >= 1
    assert Decimal(dash["today_sales"]) >= Decimal("5900.00")
    assert Decimal(dash["today_purchases"]) >= Decimal("5900.00")
    assert Decimal(dash["today_expenses"]) >= Decimal("17700.00")
    assert Decimal(dash["today_payments_received"]) >= Decimal("2000.00")
    assert Decimal(dash["pending_payments"]) >= Decimal("3900.00")
    assert Decimal(dash["monthly_revenue"]) >= Decimal("5900.00")
    # Stock value: 105 widgets * 500 + 50 gadgets * 2000 = 152,500
    assert Decimal(dash["current_stock_value"]) >= Decimal("100000")

    # Staff should also see dashboard
    staff_dash = await client.get("/api/v1/dashboard/", headers=staff_headers)
    assert staff_dash.status_code == 200

    # =====================================================================
    # 3. Sales Report
    # =====================================================================
    sales_resp = await client.get("/api/v1/reports/sales", headers=admin_headers)
    assert sales_resp.status_code == 200
    sales = sales_resp.json()
    assert sales["invoice_count"] >= 1
    assert Decimal(sales["total_sales"]) >= Decimal("5900.00")
    assert Decimal(sales["gst_collected"]) >= Decimal("900.00")

    # Staff allowed to access reports in company scope
    staff_sales = await client.get("/api/v1/reports/sales", headers=staff_headers)
    assert staff_sales.status_code == 200

    # =====================================================================
    # 4. Purchase Report
    # =====================================================================
    purch_resp = await client.get("/api/v1/reports/purchases", headers=admin_headers)
    assert purch_resp.status_code == 200
    purch = purch_resp.json()
    assert purch["purchase_count"] >= 1
    assert Decimal(purch["total_purchase_value"]) >= Decimal("5900.00")
    assert Decimal(purch["gst_paid"]) >= Decimal("900.00")
    assert len(purch["vendor_wise_summary"]) >= 1
    assert len(purch["monthly_summary"]) >= 1

    # =====================================================================
    # 5. Inventory Report
    # =====================================================================
    inv_resp = await client.get("/api/v1/reports/inventory", headers=admin_headers)
    assert inv_resp.status_code == 200
    inv_rpt = inv_resp.json()
    assert len(inv_rpt["current_stock"]) >= 2
    assert len(inv_rpt["inventory_value"]) >= 2
    assert len(inv_rpt["stock_movements"]) >= 1

    # =====================================================================
    # 6. Customer Report
    # =====================================================================
    cust_resp = await client.get("/api/v1/reports/customers", headers=admin_headers)
    assert cust_resp.status_code == 200
    cust_rpt = cust_resp.json()
    assert len(cust_rpt) >= 1
    assert cust_rpt[0]["customer_name"] == "Report Buyer Pvt Ltd"
    assert Decimal(cust_rpt[0]["total_sales"]) >= Decimal("5900.00")
    assert Decimal(cust_rpt[0]["outstanding_balance"]) >= Decimal("3900.00")

    # =====================================================================
    # 7. Vendor Report
    # =====================================================================
    vend_resp = await client.get("/api/v1/reports/vendors", headers=admin_headers)
    assert vend_resp.status_code == 200
    vend_rpt = vend_resp.json()
    assert len(vend_rpt) >= 1

    # =====================================================================
    # 8. Expense Report
    # =====================================================================
    exp_resp = await client.get("/api/v1/reports/expenses", headers=admin_headers)
    assert exp_resp.status_code == 200
    exp_rpt = exp_resp.json()
    assert len(exp_rpt["category_wise_expenses"]) >= 1
    assert len(exp_rpt["monthly_expenses"]) >= 1

    # =====================================================================
    # 9. GST Report
    # =====================================================================
    gst_resp = await client.get(
        "/api/v1/reports/gst",
        params={"period": "yearly", "year": date.today().year},
        headers=admin_headers,
    )
    assert gst_resp.status_code == 200
    gst_rpt = gst_resp.json()
    assert Decimal(gst_rpt["cgst_collected"]) >= Decimal("450.00")
    assert Decimal(gst_rpt["sgst_collected"]) >= Decimal("450.00")
    assert Decimal(gst_rpt["igst_collected"]) >= Decimal("0.00")
    assert Decimal(gst_rpt["gst_paid"]) >= Decimal("900.00")
    assert len(gst_rpt["tax_summary"]) >= 1

    # =====================================================================
    # 10. Payment Report
    # =====================================================================
    pay_resp = await client.get("/api/v1/reports/payments", headers=admin_headers)
    assert pay_resp.status_code == 200
    pay_rpt = pay_resp.json()
    assert Decimal(pay_rpt["received_payments"]) >= Decimal("2000.00")
    assert Decimal(pay_rpt["pending_payments"]) >= Decimal("3900.00")

    # =====================================================================
    # 11. Profit & Loss
    # =====================================================================
    pl_resp = await client.get("/api/v1/reports/profit-loss", headers=admin_headers)
    assert pl_resp.status_code == 200
    pl_rpt = pl_resp.json()
    assert Decimal(pl_rpt["revenue"]) >= Decimal("5900.00")
    assert Decimal(pl_rpt["purchase_cost"]) >= Decimal("2500.00")  # 5 widgets * 500
    assert Decimal(pl_rpt["expenses"]) >= Decimal("17700.00")

    # =====================================================================
    # 12. Chart Data
    # =====================================================================
    for chart_name in [
        "sales-by-month",
        "revenue-by-month",
        "expense-trend",
        "purchase-trend",
        "top-selling-products",
        "top-customers",
        "payment-trend",
        "inventory-trend",
    ]:
        chart_resp = await client.get(
            f"/api/v1/reports/charts/{chart_name}", headers=admin_headers
        )
        assert chart_resp.status_code == 200
        assert isinstance(chart_resp.json(), list)

    # =====================================================================
    # 13. Export endpoints
    # =====================================================================
    for fmt in ["csv", "excel", "pdf"]:
        export_resp = await client.get(
            "/api/v1/reports/export",
            params={"report_type": "sales", "format": fmt},
            headers=admin_headers,
        )
        assert export_resp.status_code == 200
        assert "content-disposition" in export_resp.headers

    # CSV content check
    csv_resp = await client.get(
        "/api/v1/reports/export",
        params={"report_type": "customers", "format": "csv"},
        headers=admin_headers,
    )
    assert csv_resp.status_code == 200
    csv_text = csv_resp.text
    assert "customer_name" in csv_text
