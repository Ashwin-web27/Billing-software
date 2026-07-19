import pytest
from datetime import UTC, datetime, timedelta
from uuid import UUID

from app.db.models.company import Company
from app.db.models.product import Product
from app.db.models.customer import Customer
from app.db.models.vendor import Vendor
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.invoices.service import InvoiceService
from app.modules.invoices.schemas import InvoiceInput, InvoiceItemInput
from app.modules.purchase_orders.models import PurchaseOrder, POItem
from app.modules.purchase_orders.service import PurchaseOrderService
from app.modules.purchase_orders.schemas import PurchaseOrderInput, POItemInput

from app.modules.dashboard.service import DashboardService
from app.modules.reports.service import ReportsService
from app.modules.reports.schemas import ReportFilters
from app.modules.gst.service import GSTService
from app.modules.gst.schemas import GSTFilters

from tests.test_inventory import engine, session, test_data


@pytest.fixture(scope="function")
def report_setup(session, test_data):
    company_id = test_data["company_a_id"]

    # Create Customer
    customer = Customer(
        company_id=company_id,
        name="Reports Test Customer",
        gstin="27ABC1234AB5CD",
        state="Maharashtra",
        billing_address="123 Street, Mumbai",
        credit_limit=100000.00,
        opening_balance=0.00
    )
    # Create Vendor
    vendor = Vendor(
        company_id=company_id,
        name="Reports Test Vendor",
        gstin="27XYZ5678CD9EF",
        state="Maharashtra",
        contact="John Vendor",
        address="456 Vendor Lane, Mumbai"
    )
    session.add_all([customer, vendor])
    session.flush()

    # Create Product
    product = Product(
        company_id=company_id,
        name="Premium Laptop",
        sku="LAP-999",
        hsn_sac_code="8471",
        gst_rate=18.0,
        cost_price=30000.00,
        selling_price=50000.00,
        opening_stock=10.0
    )
    session.add(product)
    session.flush()

    # Create high-value invoice (> 50k)
    invoice_service = InvoiceService(session)
    invoice_input = InvoiceInput(
        customerId=customer.id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=10),
        placeOfSupply="Maharashtra",
        items=[InvoiceItemInput(productId=product.id, quantity=1, unitPrice=50000.00, discount=0.0)]
    )
    invoice = invoice_service.create_invoice(company_id, invoice_input)
    invoice_model = session.get(Invoice, invoice.id)
    invoice_model.status = "finalized"

    # Create Purchase Order
    po_service = PurchaseOrderService(session)
    po_input = PurchaseOrderInput(
        vendorId=vendor.id,
        notes="Urgent purchase",
        items=[POItemInput(productId=product.id, quantity=5, unitPrice=30000.00)]
    )
    po = po_service.create_purchase_order(company_id, po_input)
    po_model = session.get(PurchaseOrder, po.id)
    po_model.status = "sent"
    po_model.outstanding_amount = 177000.00 # Includes 18% GST on 150000
    po_model.remaining_amount = 177000.00

    session.flush()

    return {
        "company_id": company_id,
        "customer": customer,
        "vendor": vendor,
        "product": product,
        "invoice_id": invoice.id,
        "po_id": po.id,
    }


def test_dashboard_summary(session, report_setup):
    company_id = report_setup["company_id"]
    service = DashboardService(session)
    summary = service.get_summary(company_id)
    
    assert summary.total_customers >= 1
    assert summary.total_vendors >= 1
    assert summary.total_products >= 1
    assert summary.total_revenue == 59000.00  # 50000 + 18% GST (9000)
    assert summary.total_expenses == 177000.00  # PO total (150000 + 18% GST)


def test_reports_sales(session, report_setup):
    company_id = report_setup["company_id"]
    service = ReportsService(session)
    filters = ReportFilters(groupBy="day")
    
    sales_rep = service.get_sales_report(company_id, filters)
    assert len(sales_rep.data) == 1
    assert sales_rep.summary["total_invoices"] == 1
    assert sales_rep.summary["total_subtotal"] == 50000.00
    assert sales_rep.summary["total_amount"] == 59000.00


def test_reports_purchases(session, report_setup):
    company_id = report_setup["company_id"]
    service = ReportsService(session)
    filters = ReportFilters(groupBy="day")
    
    purch_rep = service.get_purchase_report(company_id, filters)
    assert len(purch_rep.data) == 1
    assert purch_rep.summary["total_pos"] == 1
    assert purch_rep.summary["total_amount"] == 177000.00


def test_reports_inventory(session, report_setup):
    company_id = report_setup["company_id"]
    product = report_setup["product"]
    service = ReportsService(session)
    filters = ReportFilters()
    
    inv_rep = service.get_inventory_report(company_id, filters)
    assert len(inv_rep.data) >= 1
    
    row = next(r for r in inv_rep.data if r.sku == product.sku)
    assert row.product_name == "Premium Laptop"
    assert row.current_stock == 10.0
    assert row.valuation == 500000.00  # 10 * 50000.00


def test_reports_financial(session, report_setup):
    company_id = report_setup["company_id"]
    customer = report_setup["customer"]
    service = ReportsService(session)
    filters = ReportFilters()
    
    fin_rep = service.get_financial_report(company_id, filters)
    row = next(r for r in fin_rep.data if r.customer_name == customer.name)
    assert row.total_invoiced == 59000.00
    assert row.outstanding == 59000.00


def test_gst_reports_gstr1(session, report_setup):
    company_id = report_setup["company_id"]
    service = GSTService(session)
    filters = GSTFilters()
    
    gstr1 = service.get_gstr1(company_id, filters)
    assert len(gstr1.data) == 1
    assert gstr1.summary["total_taxable_value"] == 50000.00
    assert gstr1.summary["total_cgst"] == 4500.00
    assert gstr1.summary["total_sgst"] == 4500.00
    assert gstr1.summary["total_igst"] == 0.00


def test_gst_reports_gstr2(session, report_setup):
    company_id = report_setup["company_id"]
    service = GSTService(session)
    filters = GSTFilters()
    
    gstr2 = service.get_gstr2(company_id, filters)
    assert len(gstr2.data) == 1
    assert gstr2.summary["total_taxable_value"] == 150000.00
    assert gstr2.summary["total_cgst"] == 13500.00
    assert gstr2.summary["total_sgst"] == 13500.00
    assert gstr2.summary["total_igst"] == 0.00


def test_gst_reports_summary(session, report_setup):
    company_id = report_setup["company_id"]
    service = GSTService(session)
    filters = GSTFilters()
    
    summary = service.get_summary(company_id, filters)
    assert summary.total_sales_taxable == 50000.00
    assert summary.total_sales_gst == 9000.00
    assert summary.total_purchase_taxable == 150000.00
    assert summary.total_purchase_gst == 27000.00
    assert summary.net_total_liability == 0.00  # Input tax credit is higher than output tax liability
