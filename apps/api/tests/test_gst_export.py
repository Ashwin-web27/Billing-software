import pytest
from datetime import datetime, timezone
UTC = timezone.utc
from fastapi import HTTPException
from app.db.models.company import Company
from app.db.models.customer import Customer
from app.db.models.vendor import Vendor
from app.db.models.product import Product
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.purchase_orders.models import PurchaseOrder, POItem
from app.modules.gst.service import GSTService
from app.modules.gst.repository import GSTRepository
from tests.test_inventory import engine, session, test_data  # reuse engine/session fixtures


@pytest.fixture(scope="function")
def gst_export_setup(session, test_data):
    company_id = test_data["company_a_id"]

    company = session.get(Company, company_id)
    company.state = "Maharashtra"

    cust_1 = Customer(
        company_id=company_id,
        name="R&D Enterprises & Sons",
        gstin="27ABCDE1234F1Z5",
        state="Maharashtra",
        billing_address="Pune",
    )
    session.add(cust_1)

    vendor_1 = Vendor(
        company_id=company_id,
        name="A&B Supplier <Pvt Ltd>",
        gstin="27XYZ9876K1Z2",
        state="Maharashtra",
    )
    session.add(vendor_1)
    session.flush()

    product = Product(
        company_id=company_id,
        name="Widgets & Tools <Size-M>",
        sku="SKU-WIDGET-1",
        hsn_sac_code="8471",
        unit_of_measure="PCS",
        gst_rate=18.0,
        cost_price=100.0,
        selling_price=200.0,
    )
    session.add(product)
    session.flush()

    inv_1 = Invoice(
        company_id=company_id,
        customer_id=cust_1.id,
        invoice_number="INV-2026-001",
        invoice_date=datetime.now(UTC),
        due_date=datetime.now(UTC),
        place_of_supply="Maharashtra",
        status="finalized",
        subtotal=1000.0,
        discount=100.0,
        cgst=81.0,
        sgst=81.0,
        igst=0.0,
        total_amount=1062.0,
    )
    session.add(inv_1)
    session.flush()

    inv_item_1 = InvoiceItem(
        company_id=company_id,
        invoice_id=inv_1.id,
        product_id=product.id,
        quantity=5.0,
        unit_price=200.0,
        discount=100.0,
        gst_rate=18.0,
        tax_amount=162.0,
        total=1062.0,
    )
    session.add(inv_item_1)

    inv_2 = Invoice(
        company_id=company_id,
        customer_id=cust_1.id,
        invoice_number="INV-2026-002",
        invoice_date=datetime.now(UTC),
        due_date=datetime.now(UTC),
        place_of_supply="Karnataka",
        status="finalized",
        subtotal=500.0,
        discount=0.0,
        cgst=45.0,
        sgst=45.0,
        igst=0.0,
        total_amount=590.0,
    )
    session.add(inv_2)
    session.flush()

    inv_item_2 = InvoiceItem(
        company_id=company_id,
        invoice_id=inv_2.id,
        product_id=product.id,
        quantity=2.5,
        unit_price=200.0,
        discount=0.0,
        gst_rate=18.0,
        tax_amount=90.0,
        total=590.0,
    )
    session.add(inv_item_2)

    po_1 = PurchaseOrder(
        company_id=company_id,
        vendor_id=vendor_1.id,
        po_number="PO-2026-001",
        po_date=datetime.now(UTC),
        status="approved",
        outstanding_amount=1180.0,
    )
    session.add(po_1)
    session.flush()

    po_item_1 = POItem(
        company_id=company_id,
        purchase_order_id=po_1.id,
        product_id=product.id,
        quantity=10.0,
        unit_price=100.0,
        gst_rate=18.0,
        hsn_sac_code="8471",
    )
    session.add(po_item_1)
    session.flush()

    return {
        "company_id": company_id,
    }


def test_export_gstr1_csv_and_pdf(session, gst_export_setup):
    service = GSTService(session)
    company_id = gst_export_setup["company_id"]

    # 1. CSV
    csv_bytes, filename = service.export_gst_csv(company_id, "gstr1")
    assert filename == "gstr1_report.csv"
    csv_text = csv_bytes.decode("utf-8")
    assert "--- GSTR-1 OUTWARD SUPPLIES ---" in csv_text
    assert "INV-2026-001" in csv_text

    # 2. PDF
    pdf_bytes, filename_pdf = service.export_gst_pdf(company_id, "gstr1")
    assert filename_pdf == "gstr1_report.pdf"
    assert pdf_bytes.startswith(b"%PDF-")


def test_export_gstr2_csv_and_pdf(session, gst_export_setup):
    service = GSTService(session)
    company_id = gst_export_setup["company_id"]

    # 1. CSV
    csv_bytes, filename = service.export_gst_csv(company_id, "gstr2")
    assert filename == "gstr2_report.csv"
    csv_text = csv_bytes.decode("utf-8")
    assert "--- GSTR-2 INWARD SUPPLIES ---" in csv_text
    assert "PO-2026-001" in csv_text

    # 2. PDF
    pdf_bytes, filename_pdf = service.export_gst_pdf(company_id, "gstr2")
    assert filename_pdf == "gstr2_report.pdf"
    assert pdf_bytes.startswith(b"%PDF-")


def test_export_hsn_csv_and_pdf(session, gst_export_setup):
    service = GSTService(session)
    company_id = gst_export_setup["company_id"]

    # 1. CSV
    csv_bytes, filename = service.export_gst_csv(company_id, "hsn")
    assert filename == "hsn_summary.csv"
    csv_text = csv_bytes.decode("utf-8")
    assert "8471" in csv_text

    # 2. PDF
    pdf_bytes, filename_pdf = service.export_gst_pdf(company_id, "hsn")
    assert filename_pdf == "hsn_summary.pdf"
    assert pdf_bytes.startswith(b"%PDF-")


def test_export_invalid_report_type_raises_http_exception(session, gst_export_setup):
    service = GSTService(session)
    company_id = gst_export_setup["company_id"]

    with pytest.raises(HTTPException) as exc_info:
        service.export_gst_csv(company_id, "invalid_type")
    assert exc_info.value.status_code == 400

    with pytest.raises(HTTPException) as exc_info_pdf:
        service.export_gst_pdf(company_id, "invalid_type")
    assert exc_info_pdf.value.status_code == 400
