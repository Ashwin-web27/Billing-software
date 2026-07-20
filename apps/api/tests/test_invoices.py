import pytest
from uuid import UUID
from datetime import UTC, datetime, timedelta
from fastapi import HTTPException

from app.db.models.company import Company
from app.db.models.product import Product
from app.db.models.user import User
from app.db.models.user_company import UserCompany, UserRole
from app.db.models.customer import Customer
from app.modules.quotations.models import Quotation, QuotationItem
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.invoices.service import InvoiceService
from app.modules.invoices.schemas import InvoiceInput, InvoiceItemInput
from app.modules.inventory.models import StockLedger
from tests.test_inventory import engine, session, test_data


@pytest.fixture(scope="function")
def test_setup(session, test_data):
    company_id = test_data["company_a_id"]

    # Create customer with a credit limit
    customer = Customer(
        company_id=company_id,
        name="Invoice Test Customer",
        gstin="27ABC1234AB5CD",
        state="Maharashtra",
        billing_address="123 Road, Pune",
        credit_limit=5000.00,
        opening_balance=0.00
    )
    session.add(customer)

    # Create products and opening stock
    product_1 = Product(
        company_id=company_id,
        name="Invoice Product 1",
        sku="INV-PRD-1",
        hsn_sac_code="8504",
        gst_rate=18.0,
        cost_price=100.0,
        selling_price=150.0,
        opening_stock=100.0
    )
    product_2 = Product(
        company_id=company_id,
        name="Invoice Product 2",
        sku="INV-PRD-2",
        hsn_sac_code="8504",
        gst_rate=12.0,
        cost_price=50.0,
        selling_price=80.0,
        opening_stock=50.0
    )
    session.add_all([product_1, product_2])
    session.flush()

    # Write initial stock ledger entries for the products
    ledger_1 = StockLedger(
        company_id=company_id,
        product_id=product_1.id,
        transaction_type="OPENING",
        quantity_change=100.0,
        reason="Opening stock"
    )
    ledger_2 = StockLedger(
        company_id=company_id,
        product_id=product_2.id,
        transaction_type="OPENING",
        quantity_change=50.0,
        reason="Opening stock"
    )
    session.add_all([ledger_1, ledger_2])
    session.flush()

    return {
        "company_id": company_id,
        "customer_id": customer.id,
        "product_1_id": product_1.id,
        "product_2_id": product_2.id,
        "admin_user_id": test_data["admin_user_id"]
    }



def test_create_invoice_draft_success(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]
    p2 = test_setup["product_2_id"]

    service = InvoiceService(session)
    payload = InvoiceInput(
        customerId=customer_id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=15),
        placeOfSupply="Maharashtra",
        notes="Draft invoice notes",
        items=[
            InvoiceItemInput(productId=p1, quantity=2.0, unitPrice=150.0, discount=10.0),
            InvoiceItemInput(productId=p2, quantity=3.0, unitPrice=80.0, discount=0.0)
        ]
    )

    inv = service.create_invoice(company_id, payload)
    assert inv.invoice_number is None
    assert inv.status == "draft"
    assert inv.notes == "Draft invoice notes"
    assert len(inv.items) == 2
    
    # Intrastate split calculations (new GST rule: tax on gross, discount at invoice level)
    # Item 1: gross = 2 * 150 = 300. Tax = 300 * 0.18 = 54.0. discount = 10
    # Item 2: gross = 3 * 80  = 240. Tax = 240 * 0.12 = 28.8. discount = 0
    # subtotal = 540.0, discount_total = 10.0
    # Total tax = 82.8 → CGST = 41.4, SGST = 41.4, IGST = 0
    # Total Amount = 540.0 + 41.4 + 41.4 - 10.0 = 612.8
    assert inv.subtotal == 540.0
    assert inv.discount == 10.0
    assert inv.cgst == 41.4
    assert inv.sgst == 41.4
    assert inv.igst == 0.0
    assert inv.total_amount == 612.8


def test_interstate_invoice_tax(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]

    service = InvoiceService(session)
    payload = InvoiceInput(
        customerId=customer_id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=15),
        placeOfSupply="Delhi",  # Interstate
        notes="Interstate notes",
        items=[
            InvoiceItemInput(productId=p1, quantity=2.0, unitPrice=150.0, discount=0.0)
        ]
    )

    inv = service.create_invoice(company_id, payload)
    # Item 1: taxable = 300. Tax = 300 * 0.18 = 54.
    assert inv.subtotal == 300.0
    assert inv.cgst == 0.0
    assert inv.sgst == 0.0
    assert inv.igst == 54.0
    assert inv.total_amount == 354.0


def test_update_and_delete_draft_constraints(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]
    admin_user_id = test_setup["admin_user_id"]

    service = InvoiceService(session)
    payload = InvoiceInput(
        customerId=customer_id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=15),
        placeOfSupply="Maharashtra",
        items=[InvoiceItemInput(productId=p1, quantity=1.0, unitPrice=150.0, discount=0.0)]
    )

    inv = service.create_invoice(company_id, payload)
    
    # Finalize first to test constraint block
    finalized = service.finalize_invoice(company_id, inv.id, admin_user_id)
    assert finalized.status == "finalized"

    # Cannot update finalized
    with pytest.raises(HTTPException) as exc_info:
        service.update_invoice(company_id, inv.id, payload)
    assert exc_info.value.status_code == 400

    # Cannot delete finalized
    with pytest.raises(HTTPException) as exc_info:
        service.delete_invoice(company_id, inv.id)
    assert exc_info.value.status_code == 400


def test_credit_limit_validation(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]
    admin_user_id = test_setup["admin_user_id"]

    # Customer credit limit is 5000. Let's create an invoice that exceeds this.
    service = InvoiceService(session)
    payload = InvoiceInput(
        customerId=customer_id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=15),
        placeOfSupply="Maharashtra",
        items=[InvoiceItemInput(productId=p1, quantity=30.0, unitPrice=160.0, discount=0.0)]
    )
    # Total = 30 * 160 = 4800 + 18% tax (864) = 5664 -> exceeds 5000 credit limit!
    inv = service.create_invoice(company_id, payload)

    # Finalization should be blocked
    with pytest.raises(HTTPException) as exc_info:
        service.finalize_invoice(company_id, inv.id, admin_user_id)
    assert exc_info.value.status_code == 400
    assert exc_info.value.detail["code"] == "CREDIT_LIMIT_EXCEEDED"

    # Update customer credit limit higher
    customer = session.query(Customer).filter(Customer.id == customer_id).first()
    customer.credit_limit = 10000.00
    session.flush()

    # Finalization should now succeed
    finalized = service.finalize_invoice(company_id, inv.id, admin_user_id)
    assert finalized.status == "finalized"
    assert finalized.invoice_number.startswith("INV-")


def test_insufficient_stock_validation(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]
    admin_user_id = test_setup["admin_user_id"]

    # Product 1 has only 100 units in stock. Let's request 120.
    customer = session.query(Customer).filter(Customer.id == customer_id).first()
    customer.credit_limit = 0.00
    session.flush()

    service = InvoiceService(session)
    payload = InvoiceInput(
        customerId=customer_id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=15),
        placeOfSupply="Maharashtra",
        items=[InvoiceItemInput(productId=p1, quantity=120.0, unitPrice=150.0, discount=0.0)]
    )
    inv = service.create_invoice(company_id, payload)

    # Finalization should be blocked by stock
    with pytest.raises(HTTPException) as exc_info:
        service.finalize_invoice(company_id, inv.id, admin_user_id)
    assert exc_info.value.status_code == 400
    assert exc_info.value.detail["code"] == "INSUFFICIENT_STOCK"
    assert "Invoice Product 1" in exc_info.value.detail["message"]


def test_quotation_conversion(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]

    # Create active quotation
    quotation = Quotation(
        company_id=company_id,
        customer_id=customer_id,
        quotation_number="QT-TEST-CONV",
        quotation_date=datetime.now(UTC),
        expiry_date=datetime.now(UTC) + timedelta(days=7),
        place_of_supply="Maharashtra",
        status="sent",
        subtotal=150.00,
        cgst=13.50,
        sgst=13.50,
        total_amount=177.00
    )
    session.add(quotation)
    session.flush()

    quote_item = QuotationItem(
        company_id=company_id,
        quotation_id=quotation.id,
        product_id=p1,
        quantity=1.0,
        unit_price=150.0,
        discount=0.0,
        gst_rate=18.0,
        tax_amount=27.0,
        total=177.0
    )
    session.add(quote_item)
    session.flush()

    service = InvoiceService(session)
    inv = service.convert_quotation(company_id, quotation.id)

    # Verify converted state and copied payload
    assert quotation.status == "converted"
    assert inv.status == "draft"
    assert inv.customer_id == customer_id
    assert inv.place_of_supply == "Maharashtra"
    assert len(inv.items) == 1
    assert inv.items[0].product_id == p1
    assert inv.items[0].quantity == 1.0


def test_pdf_generation(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]
    admin_user_id = test_setup["admin_user_id"]

    service = InvoiceService(session)
    payload = InvoiceInput(
        customerId=customer_id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=15),
        placeOfSupply="Maharashtra",
        items=[InvoiceItemInput(productId=p1, quantity=2.0, unitPrice=150.0, discount=0.0)]
    )
    inv = service.create_invoice(company_id, payload)

    # Cannot generate PDF for draft
    with pytest.raises(HTTPException) as exc_info:
        service.generate_invoice_pdf(company_id, inv.id)
    assert exc_info.value.status_code == 400

    # Finalize first
    service.finalize_invoice(company_id, inv.id, admin_user_id)

    # Generate PDF should now work
    pdf_bytes = service.generate_invoice_pdf(company_id, inv.id)
    assert pdf_bytes.startswith(b"%PDF")
