import uuid
import urllib.parse
from decimal import Decimal
from datetime import date
import pytest
from unittest.mock import AsyncMock, patch
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password
from app.db.base import UserRole, UserStatus, QuotationStatus
from app.db.models.company import Company, User
from app.db.models.invoicing import Customer, Quotation, QuotationItem
from app.db.models.inventory import Product


@pytest.mark.asyncio(loop_scope="session")
async def test_print_share_quotation_workflow(client: AsyncClient, db_session: AsyncSession):
    """
    Integration test for PDF generation, Email sending, and WhatsApp sharing.
    """
    # 1. Setup Company and User
    company = Company(
        company_name="Print Share Test Ltd",
        gstin="27ABCDE5555F1Z5",
        pan="ABCDE5555F",
        address="505, Share Plaza",
        city="Mumbai",
        state="Maharashtra",
        pincode="400001",
        phone="9876543299",
        email="info@pstest.in",
        logo_url="/api/v1/uploads/company_logo/test_logo.png"
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "TestSecurePassword123!"
    staff = User(
        company_id=company.id,
        full_name="Print Staff",
        email="printstaff@pstest.in",
        phone="9876543298",
        password_hash=hash_password(raw_pwd),
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE
    )
    db_session.add(staff)
    await db_session.flush()

    # Login Staff
    login_resp = await client.post(
        "/api/v1/auth/login",
        data={"username": "printstaff@pstest.in", "password": raw_pwd}
    )
    assert login_resp.status_code == 200
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    # 2. Setup Products
    product = Product(
        company_id=company.id,
        sku="TEST-SKU-001",
        product_name="Test Widget",
        product_type="Product",
        selling_price=Decimal("100.00"),
        cost_price=Decimal("50.00"),
        gst_rate=Decimal("18.0"),
        hsn_sac_code="1234"
    )
    db_session.add(product)
    await db_session.flush()

    # 3. Setup Customer
    customer = Customer(
        company_id=company.id,
        customer_name="Local Customer Pvt Ltd",
        email="local@cust.in",
        phone="9191919191",
        billing_address_line1="101, Customer Road",
        billing_city="Mumbai",
        billing_state="Maharashtra",
        billing_pincode="400002"
    )
    db_session.add(customer)
    await db_session.flush()

    # 4. Create Quotation
    quotation = Quotation(
        company_id=company.id,
        customer_id=customer.id,
        quotation_number="QT-2026-999999",
        quotation_date=date.today(),
        status=QuotationStatus.DRAFT,
        subtotal=Decimal("100.00"),
        discount_type="PERCENTAGE",
        discount_value=Decimal("10.00"),
        discount_amount=Decimal("10.00"),
        tax_amount=Decimal("16.20"),
        cgst=Decimal("8.10"),
        sgst=Decimal("8.10"),
        igst=Decimal("0.00"),
        round_off=Decimal("-0.20"),
        grand_total=Decimal("106.00"),
        notes="Please pay promptly.",
        terms_conditions="Warranty 1 year."
    )
    db_session.add(quotation)
    await db_session.flush()

    # Add quotation item
    item = QuotationItem(
        quotation_id=quotation.id,
        product_id=product.id,
        description="Test Widget Item",
        quantity=Decimal("1.0"),
        unit_price=Decimal("100.00"),
        discount_percentage=Decimal("10.00"),
        discount_amount=Decimal("10.00"),
        gst_rate=Decimal("18.00"),
        tax_amount=Decimal("16.20"),
        line_total=Decimal("106.00")
    )
    db_session.add(item)
    await db_session.commit()

    # Test PDF Generation Endpoint (Public, no auth headers needed but accepted)
    pdf_resp = await client.get(f"/api/v1/quotations/{quotation.id}/pdf")
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF")

    # Test Email Sharing Endpoint (requires staff auth)
    # Let's mock aiosmtplib.SMTP methods
    with patch("aiosmtplib.SMTP.connect", new_callable=AsyncMock) as mock_connect, \
         patch("aiosmtplib.SMTP.login", new_callable=AsyncMock) as mock_login, \
         patch("aiosmtplib.SMTP.starttls", new_callable=AsyncMock) as mock_starttls, \
         patch("aiosmtplib.SMTP.send_message", new_callable=AsyncMock) as mock_send, \
         patch("aiosmtplib.SMTP.quit", new_callable=AsyncMock) as mock_quit:
         
        email_payload = {"recipient_email": "ankitagandhi291004@gmail.com"}
        email_resp = await client.post(
            f"/api/v1/quotations/{quotation.id}/email",
            json=email_payload,
            headers=headers
        )
        assert email_resp.status_code == 200
        assert email_resp.json()["status"] == "success"
        assert "sent successfully" in email_resp.json()["message"]
        
        # Verify SMTP was called
        mock_connect.assert_called_once()
        mock_send.assert_called_once()

    # Test WhatsApp Sharing Endpoint (requires staff auth)
    whatsapp_payload = {
        "channel": "whatsapp",
        "recipient": "9175708031"
    }
    whatsapp_resp = await client.post(
        f"/api/v1/quotations/{quotation.id}/share",
        json=whatsapp_payload,
        headers=headers
    )
    assert whatsapp_resp.status_code == 200
    assert whatsapp_resp.json()["status"] == "success"
    assert "whatsapp_url" in whatsapp_resp.json()
    assert "api.whatsapp.com/send" in whatsapp_resp.json()["whatsapp_url"]
    assert "9175708031" in whatsapp_resp.json()["whatsapp_url"]
    assert "QT-2026-999999" in urllib.parse.unquote(whatsapp_resp.json()["whatsapp_url"])
