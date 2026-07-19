import pytest
from datetime import UTC, datetime, timedelta
from uuid import UUID
from fastapi import HTTPException

from app.db.models.company import Company
from app.db.models.product import Product
from app.db.models.customer import Customer
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.invoices.service import InvoiceService
from app.modules.invoices.schemas import InvoiceInput, InvoiceItemInput

from app.modules.eway_bill.service import EwayBillService
from app.modules.eway_bill.schemas import EwayBillInput, EwayBillCancelInput
from app.modules.eway_bill.models import EwayBill

from tests.test_inventory import engine, session, test_data


@pytest.fixture(scope="function")
def invoice_setup(session, test_data):
    company_id = test_data["company_a_id"]

    # 1. Create Customer
    customer = Customer(
        company_id=company_id,
        name="E-Way Bill Test Customer",
        gstin="27ABC1234AB5CD",
        state="Maharashtra",
        billing_address="123 Street, Mumbai",
        credit_limit=100000.00,
        opening_balance=0.00
    )
    session.add(customer)

    # 2. Create Product
    product = Product(
        company_id=company_id,
        name="Expensive Laptop",
        sku="LAP-001",
        hsn_sac_code="8471",
        gst_rate=18.0,
        cost_price=30000.00,
        selling_price=60000.00,
        opening_stock=100.00
    )
    # Cheap Product
    cheap_product = Product(
        company_id=company_id,
        name="USB Cable",
        sku="USB-001",
        hsn_sac_code="8544",
        gst_rate=18.0,
        cost_price=100.00,
        selling_price=200.00,
        opening_stock=100.00
    )
    session.add_all([product, cheap_product])
    session.flush()

    # Create StockLedgers
    from app.modules.inventory.models import StockLedger
    session.add_all([
        StockLedger(
            company_id=company_id,
            product_id=product.id,
            transaction_type="opening_stock",
            quantity_change=100.0,
            reason="Opening stock"
        ),
        StockLedger(
            company_id=company_id,
            product_id=cheap_product.id,
            transaction_type="opening_stock",
            quantity_change=100.0,
            reason="Opening stock"
        )
    ])
    session.flush()

    # 3. Create high-value invoice (> 50k)
    invoice_service = InvoiceService(session)
    high_val_input = InvoiceInput(
        customerId=customer.id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=10),
        placeOfSupply="Maharashtra",
        items=[InvoiceItemInput(productId=product.id, quantity=1, unitPrice=60000.00, discount=0.0)]
    )
    high_invoice = invoice_service.create_invoice(company_id, high_val_input)
    # finalize
    high_invoice_model = session.get(Invoice, high_invoice.id)
    high_invoice_model.status = "finalized"

    # 4. Create low-value invoice (<= 50k)
    low_val_input = InvoiceInput(
        customerId=customer.id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=10),
        placeOfSupply="Maharashtra",
        items=[InvoiceItemInput(productId=cheap_product.id, quantity=1, unitPrice=200.00, discount=0.0)]
    )
    low_invoice = invoice_service.create_invoice(company_id, low_val_input)
    low_invoice_model = session.get(Invoice, low_invoice.id)
    low_invoice_model.status = "finalized"

    session.flush()

    return {
        "company_id": company_id,
        "customer": customer,
        "high_invoice_id": high_invoice.id,
        "low_invoice_id": low_invoice.id,
    }


def test_create_eway_bill_success(session, test_data, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice_id = invoice_setup["high_invoice_id"]
    
    service = EwayBillService(session)
    payload = EwayBillInput(
        invoiceId=invoice_id,
        vehicleNumber="MH-12-XX-1234",
        transporterName="VRL Logistics",
        transporterId="TRANS-123",
        distanceKm=450.0
    )
    
    eway_bill = service.create_eway_bill(company_id, payload)
    
    assert eway_bill.eway_bill_number is not None
    assert eway_bill.status == "generated"
    assert eway_bill.vehicle_number == "MH-12-XX-1234"
    assert eway_bill.transporter_name == "VRL Logistics"
    assert eway_bill.transporter_id == "TRANS-123"
    assert eway_bill.distance_km == 450.0
    assert eway_bill.valid_until > eway_bill.generated_at


def test_create_eway_bill_low_value_fails(session, test_data, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice_id = invoice_setup["low_invoice_id"]
    
    service = EwayBillService(session)
    payload = EwayBillInput(
        invoiceId=invoice_id,
        vehicleNumber="MH-12-XX-1234",
        distanceKm=50.0
    )
    
    with pytest.raises(HTTPException) as exc_info:
        service.create_eway_bill(company_id, payload)
    
    assert exc_info.value.status_code == 400
    assert "exceeding ₹50,000" in exc_info.value.detail["message"]


def test_create_duplicate_eway_bill_fails(session, test_data, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice_id = invoice_setup["high_invoice_id"]
    
    service = EwayBillService(session)
    payload = EwayBillInput(
        invoiceId=invoice_id,
        vehicleNumber="MH-12-XX-1234",
        distanceKm=150.0
    )
    
    # First should pass
    service.create_eway_bill(company_id, payload)
    
    # Second should fail
    with pytest.raises(HTTPException) as exc_info:
        service.create_eway_bill(company_id, payload)
    
    assert exc_info.value.status_code == 400
    assert "already exists" in exc_info.value.detail["message"]


def test_cancel_eway_bill_success(session, test_data, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice_id = invoice_setup["high_invoice_id"]
    
    service = EwayBillService(session)
    payload = EwayBillInput(
        invoiceId=invoice_id,
        vehicleNumber="MH-12-XX-1234",
        distanceKm=150.0
    )
    
    eway_bill = service.create_eway_bill(company_id, payload)
    
    # Cancel
    cancel_payload = EwayBillCancelInput(reason="Order Cancelled")
    cancelled = service.cancel_eway_bill(company_id, eway_bill.id, cancel_payload)
    
    assert cancelled.status == "cancelled"
    assert cancelled.cancel_reason == "Order Cancelled"
    assert cancelled.cancelled_at is not None


def test_cancel_eway_bill_after_24_hours_fails(session, test_data, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice_id = invoice_setup["high_invoice_id"]
    
    service = EwayBillService(session)
    payload = EwayBillInput(
        invoiceId=invoice_id,
        vehicleNumber="MH-12-XX-1234",
        distanceKm=150.0
    )
    
    eway_bill = service.create_eway_bill(company_id, payload)
    
    # Manually backdate the generation time in database to > 24 hours ago
    db_eway_bill = session.get(EwayBill, eway_bill.id)
    db_eway_bill.generated_at = datetime.now(UTC) - timedelta(hours=25)
    session.flush()
    
    # Cancel should fail
    cancel_payload = EwayBillCancelInput(reason="Order Cancelled")
    with pytest.raises(HTTPException) as exc_info:
        service.cancel_eway_bill(company_id, eway_bill.id, cancel_payload)
    
    assert exc_info.value.status_code == 400
    assert "within 24 hours" in exc_info.value.detail["message"]


def test_update_vehicle_number(session, test_data, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice_id = invoice_setup["high_invoice_id"]
    
    service = EwayBillService(session)
    payload = EwayBillInput(
        invoiceId=invoice_id,
        vehicleNumber="MH-12-XX-1234",
        distanceKm=150.0
    )
    
    eway_bill = service.create_eway_bill(company_id, payload)
    
    # Update vehicle
    updated = service.update_vehicle(company_id, eway_bill.id, "MH-12-YY-9999")
    assert updated.vehicle_number == "MH-12-YY-9999"
