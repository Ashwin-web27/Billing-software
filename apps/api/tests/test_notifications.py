import pytest
from uuid import uuid4
from datetime import UTC, datetime
from app.db.models.customer import Customer
from app.modules.notifications.service import NotificationService, NotificationLog
from app.modules.notifications.schemas import NotificationSendRequest
from tests.test_inventory import engine, session, test_data

@pytest.fixture(scope="function")
def test_setup(session, test_data):
    company_id = test_data["company_a_id"]

    # Create customer
    customer = Customer(
        company_id=company_id,
        name="Notification Test Customer",
        gstin="27ABC1234AB5CD",
        state="Maharashtra",
        billing_address="456 Test Lane",
        contact="test@example.com",
        credit_limit=0.0,
        opening_balance=1250.00
    )
    session.add(customer)
    session.flush()

    return {
        "company_id": company_id,
        "customer": customer
    }

def test_notification_log_creation(session, test_setup):
    company_id = test_setup["company_id"]
    customer = test_setup["customer"]
    
    service = NotificationService(session)
    log_id = uuid4()
    
    log = service.create_log(
        id=log_id,
        company_id=company_id,
        channel="email",
        recipient="test@example.com",
        document_type="khata_statement",
        document_id=customer.id
    )

    assert log.id == log_id
    assert log.status == "queued"
    assert log.recipient == "test@example.com"
    assert log.document_type == "khata_statement"
    assert log.document_id == customer.id

def test_history_listing(session, test_setup):
    company_id = test_setup["company_id"]
    customer = test_setup["customer"]
    
    service = NotificationService(session)
    log_id_1 = uuid4()
    log_id_2 = uuid4()
    
    service.create_log(log_id_1, company_id, "email", "test@example.com", "customer_statement", customer.id)
    service.create_log(log_id_2, company_id, "whatsapp", "919175708031", "credit_note", customer.id)

    logs, total = service.list_history(company_id)
    assert total >= 2
    assert any(log.id == log_id_1 for log in logs)
    assert any(log.id == log_id_2 for log in logs)

def test_pdf_generation_statements(session, test_setup):
    company_id = test_setup["company_id"]
    customer = test_setup["customer"]
    
    service = NotificationService(session)
    
    # Test customer statement PDF generation
    pdf_bytes, filename = service.generate_pdf(company_id, "customer_statement", customer.id)
    assert len(pdf_bytes) > 0
    assert pdf_bytes.startswith(b"%PDF")
    assert filename.startswith("STATEMENT-")

    # Test khata statement PDF generation
    pdf_bytes_2, filename_2 = service.generate_pdf(company_id, "khata_statement", customer.id)
    assert len(pdf_bytes_2) > 0
    assert pdf_bytes_2.startswith(b"%PDF")
    assert filename_2.startswith("KHATA-")

def test_templates_compiles(session, test_setup):
    service = NotificationService(session)
    html, text = service.get_email_template("My Company", "John Doe", "Invoice", "123")
    
    assert "John Doe" in html
    assert "My Company" in html
    assert "INVOICE" in html
