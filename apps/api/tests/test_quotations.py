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
from app.modules.quotations.service import QuotationService
from app.modules.quotations.schemas import QuotationInput, QuotationItemInput, QuotationSendInput
from tests.test_inventory import engine, session, test_data


@pytest.fixture(scope="function")
def test_setup(session, test_data):
    company_id = test_data["company_a_id"]

    # Create customer
    customer = Customer(
        company_id=company_id,
        name="Quotation Test Customer",
        gstin="27XYZ1234AB5CD",
        state="Maharashtra",
        billing_address="456 Main St, Mumbai",
    )
    session.add(customer)

    # Create products
    product_1 = Product(
        company_id=company_id,
        name="Quotation Product 1",
        sku="QT-PRD-1",
        hsn_sac_code="8504",
        gst_rate=18.0,
        cost_price=100.0,
        selling_price=150.0,
        opening_stock=10.0
    )
    product_2 = Product(
        company_id=company_id,
        name="Quotation Product 2",
        sku="QT-PRD-2",
        hsn_sac_code="8504",
        gst_rate=12.0,
        cost_price=50.0,
        selling_price=80.0,
        opening_stock=5.0
    )
    session.add_all([product_1, product_2])
    session.flush()

    return {
        "company_id": company_id,
        "customer_id": customer.id,
        "product_1_id": product_1.id,
        "product_2_id": product_2.id,
        "admin_user_id": test_data["admin_user_id"]
    }


def test_create_quotation_draft_success(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]
    p2 = test_setup["product_2_id"]

    service = QuotationService(session)
    payload = QuotationInput(
        customerId=customer_id,
        quotationDate=datetime.now(UTC),
        expiryDate=datetime.now(UTC) + timedelta(days=7),
        placeOfSupply="Maharashtra",
        notes="Draft Quotation notes",
        items=[
            QuotationItemInput(productId=p1, quantity=2.0, unitPrice=150.0, discount=10.0),
            QuotationItemInput(productId=p2, quantity=3.0, unitPrice=80.0, discount=0.0)
        ]
    )

    q = service.create_quotation(company_id, payload)
    assert q.quotation_number.startswith("QT-")
    assert q.status == "draft"
    assert q.notes == "Draft Quotation notes"
    assert len(q.items) == 2
    
    # Verify GST calculations (place of supply Maharashtra matches company state Maharashtra -> CGST & SGST)
    # Item 1: taxable = 2 * 150 - 10 = 290. Tax = 290 * 0.18 = 52.2. Total = 342.2
    # Item 2: taxable = 3 * 80 - 0 = 240. Tax = 240 * 0.12 = 28.8. Total = 268.8
    # Total subtotal = 530.0
    # Total GST = 81.0 -> CGST = 40.5, SGST = 40.5, IGST = 0.0
    # Total amount = 611.0
    assert q.subtotal == 530.0
    assert q.cgst == 40.5
    assert q.sgst == 40.5
    assert q.igst == 0.0
    assert q.total_amount == 611.0


def test_create_quotation_interstate_gst(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]

    service = QuotationService(session)
    payload = QuotationInput(
        customerId=customer_id,
        quotationDate=datetime.now(UTC),
        expiryDate=datetime.now(UTC) + timedelta(days=7),
        placeOfSupply="Karnataka",  # Different from Maharashtra -> IGST
        notes="Interstate notes",
        items=[
            QuotationItemInput(productId=p1, quantity=1.0, unitPrice=100.0, discount=0.0)
        ]
    )

    q = service.create_quotation(company_id, payload)
    assert q.subtotal == 100.0
    assert q.cgst == 0.0
    assert q.sgst == 0.0
    assert q.igst == 18.0
    assert q.total_amount == 118.0


def test_update_quotation_success(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]
    p2 = test_setup["product_2_id"]

    service = QuotationService(session)
    payload = QuotationInput(
        customerId=customer_id,
        quotationDate=datetime.now(UTC),
        expiryDate=datetime.now(UTC) + timedelta(days=7),
        placeOfSupply="Maharashtra",
        notes="Notes",
        items=[
            QuotationItemInput(productId=p1, quantity=2.0, unitPrice=150.0, discount=10.0),
        ]
    )

    q = service.create_quotation(company_id, payload)

    update_payload = QuotationInput(
        customerId=customer_id,
        quotationDate=datetime.now(UTC),
        expiryDate=datetime.now(UTC) + timedelta(days=14),
        placeOfSupply="Maharashtra",
        notes="Updated notes",
        items=[
            QuotationItemInput(productId=p2, quantity=5.0, unitPrice=80.0, discount=20.0),
        ]
    )

    updated_q = service.update_quotation(company_id, q.id, update_payload)
    assert updated_q.notes == "Updated notes"
    assert len(updated_q.items) == 1
    assert updated_q.items[0].product_id == p2
    # Item 2: taxable = 5 * 80 - 20 = 380. Tax = 380 * 0.12 = 45.6. Total = 425.6
    assert updated_q.subtotal == 380.0
    assert updated_q.total_amount == 425.6


def test_delete_quotation(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]

    service = QuotationService(session)
    payload = QuotationInput(
        customerId=customer_id,
        quotationDate=datetime.now(UTC),
        placeOfSupply="Maharashtra",
        items=[QuotationItemInput(productId=p1, quantity=1.0, unitPrice=150.0)]
    )

    q = service.create_quotation(company_id, payload)
    service.delete_quotation(company_id, q.id)

    with pytest.raises(HTTPException) as exc:
        service.get_quotation(company_id, q.id)
    assert exc.value.status_code == 404


def test_status_transitions(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]

    service = QuotationService(session)
    payload = QuotationInput(
        customerId=customer_id,
        quotationDate=datetime.now(UTC),
        placeOfSupply="Maharashtra",
        items=[QuotationItemInput(productId=p1, quantity=1.0, unitPrice=150.0)]
    )

    # 1. Start as Draft
    q = service.create_quotation(company_id, payload)
    assert q.status == "draft"

    # Cannot convert draft
    with pytest.raises(HTTPException) as exc:
        service.convert_to_invoice(company_id, q.id)
    assert exc.value.status_code == 400

    # 2. Transition to Sent
    q = service.send_quotation(company_id, q.id, "email")
    assert q.status == "sent"

    # Cannot edit sent (or pricing cannot be changed, in our code we block any updates in sent/accepted/rejected/converted to be safe and clean)
    # Wait, the rule is: Cannot edit accepted/rejected/converted. Let's verify status rejection
    q = service.reject_quotation(company_id, q.id)
    assert q.status == "rejected"

    with pytest.raises(HTTPException) as exc:
        service.update_quotation(company_id, q.id, payload)
    assert exc.value.status_code == 400

    # Test Accept
    q_draft2 = service.create_quotation(company_id, payload)
    q_sent2 = service.send_quotation(company_id, q_draft2.id, "whatsapp")
    q_accepted2 = service.accept_quotation(company_id, q_sent2.id)
    assert q_accepted2.status == "accepted"

    # Convert accepted to invoice
    invoice_dto = service.convert_to_invoice(company_id, q_accepted2.id)
    assert invoice_dto.status == "draft"
    assert invoice_dto.total_amount == 177.0  # 150 + 27
    assert len(invoice_dto.items) == 1

    # Quotation status is now Converted
    q_reloaded = service.get_quotation(company_id, q_accepted2.id)
    assert q_reloaded.status == "converted"


def test_duplicate_quotation(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]

    service = QuotationService(session)
    payload = QuotationInput(
        customerId=customer_id,
        quotationDate=datetime.now(UTC),
        placeOfSupply="Maharashtra",
        items=[QuotationItemInput(productId=p1, quantity=2.0, unitPrice=150.0)]
    )

    q = service.create_quotation(company_id, payload)
    q_sent = service.send_quotation(company_id, q.id, "email")

    # Duplicate it
    duplicated = service.duplicate_quotation(company_id, q_sent.id)
    assert duplicated.status == "draft"
    assert duplicated.id != q_sent.id
    assert duplicated.quotation_number != q_sent.quotation_number
    assert len(duplicated.items) == 1
    assert duplicated.items[0].product_id == p1


def test_auto_expiry(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]

    service = QuotationService(session)
    
    # Expiry in past
    payload = QuotationInput(
        customerId=customer_id,
        quotationDate=datetime.now(UTC) - timedelta(days=10),
        expiryDate=datetime.now(UTC) - timedelta(days=2),
        placeOfSupply="Maharashtra",
        items=[QuotationItemInput(productId=p1, quantity=1.0, unitPrice=150.0)]
    )

    q = service.create_quotation(company_id, payload)
    q_sent = service.send_quotation(company_id, q.id, "email")
    
    # When fetching, status should be automatically updated to expired
    q_fetched = service.get_quotation(company_id, q_sent.id)
    assert q_fetched.status == "expired"

    # Cannot accept expired
    with pytest.raises(HTTPException) as exc:
        service.accept_quotation(company_id, q_fetched.id)
    assert exc.value.status_code == 400


def test_pdf_generation(session, test_setup):
    company_id = test_setup["company_id"]
    customer_id = test_setup["customer_id"]
    p1 = test_setup["product_1_id"]

    service = QuotationService(session)
    payload = QuotationInput(
        customerId=customer_id,
        quotationDate=datetime.now(UTC),
        placeOfSupply="Maharashtra",
        items=[QuotationItemInput(productId=p1, quantity=1.0, unitPrice=150.0)]
    )

    q = service.create_quotation(company_id, payload)
    
    # PDF should fail for draft
    with pytest.raises(HTTPException) as exc:
        service.generate_quotation_pdf(company_id, q.id)
    assert exc.value.status_code == 400

    # Send first
    service.send_quotation(company_id, q.id, "email")
    
    # Generate PDF
    pdf_bytes = service.generate_quotation_pdf(company_id, q.id)
    assert len(pdf_bytes) > 0
    assert pdf_bytes.startswith(b"%PDF")
