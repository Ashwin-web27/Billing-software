import pytest
from uuid import UUID
from datetime import UTC, datetime
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.db.models.company import Company
from app.db.models.product import Product
from app.db.models.user import User
from app.db.models.user_company import UserCompany, UserRole
from app.modules.inventory.models import StockLedger, TransactionType
from app.modules.inventory.schemas import AdjustmentInput
from app.modules.inventory.service import InventoryService
from app.modules.products.service import ProductService, ProductInput

# ── DB test configuration ──────────────────────────────────────────────
# We run test code inside a transaction that is rolled back at the end of each test.

@pytest.fixture(scope="session")
def engine():
    return create_engine(settings.database_url)


@pytest.fixture(scope="function")
def session(engine):
    connection = engine.connect()
    transaction = connection.begin()
    SessionLocal = sessionmaker(bind=connection)
    db = SessionLocal()

    yield db

    db.close()
    transaction.rollback()
    connection.close()


@pytest.fixture(scope="function")
def test_data(session):
    # Create test companies
    company_a = Company(name="Test Company A", state="Maharashtra")
    company_b = Company(name="Test Company B", state="Delhi")
    session.add_all([company_a, company_b])
    session.flush()

    # Create users
    admin_user = User(full_name="Admin User", email="admin@test.com", password_hash="hash", email_verified=True)
    staff_user = User(full_name="Staff User", email="staff@test.com", password_hash="hash", email_verified=True)
    session.add_all([admin_user, staff_user])
    session.flush()

    # Create company memberships
    membership_admin = UserCompany(user_id=admin_user.id, company_id=company_a.id, role=UserRole.ADMIN)
    membership_staff = UserCompany(user_id=staff_user.id, company_id=company_a.id, role=UserRole.STAFF)
    session.add_all([membership_admin, membership_staff])
    session.flush()

    return {
        "company_a_id": company_a.id,
        "company_b_id": company_b.id,
        "admin_user_id": admin_user.id,
        "staff_user_id": staff_user.id,
    }


# ── Tests ──────────────────────────────────────────────────────────────

def test_product_creation_creates_opening_stock(session, test_data):
    company_id = test_data["company_a_id"]
    
    # Pre-seed active tax rate for validation
    from app.db.models.tax_rate import TaxRate
    session.add(TaxRate(company_id=company_id, name="GST 18%", rate=18.0, is_active=True))
    session.flush()

    # Create product with opening stock of 50
    product_input = ProductInput(
        name="Test Product",
        sku="SKU-100",
        hsn_sac_code="123456",
        gst_rate=18.0,
        cost_price=10.0,
        selling_price=20.0,
        barcode=None,
        reorder_level=10,
        unit_of_measure="pcs",
        opening_stock=50.0
    )
    
    product_service = ProductService(session)
    product_response = product_service.create_product(company_id, product_input)

    # Check if stock ledger contains the opening stock entry
    ledger_entries = session.query(StockLedger).filter(
        StockLedger.company_id == company_id,
        StockLedger.product_id == product_response.id
    ).all()

    assert len(ledger_entries) == 1
    entry = ledger_entries[0]
    assert entry.transaction_type == TransactionType.OPENING_STOCK.value
    assert float(entry.quantity_change) == 50.0
    assert entry.reason == "Opening stock recorded during product creation"


def test_manual_adjustment_admin_success(session, test_data):
    company_id = test_data["company_a_id"]
    admin_id = test_data["admin_user_id"]

    # Create test product
    product = Product(
        company_id=company_id, name="Adjust Product", sku="ADJ-1", hsn_sac_code="123", gst_rate=18.0,
        cost_price=5.0, selling_price=10.0, opening_stock=0.0
    )
    session.add(product)
    session.flush()

    inventory_service = InventoryService(session)
    
    # Adjust stock +25
    payload = AdjustmentInput(
        productId=product.id,
        quantity=25.0,
        transactionType="manual_adjustment",
        reason="Admin found extra stock"
    )

    ledger_response = inventory_service.create_adjustment(
        company_id=company_id,
        user_id=admin_id,
        user_role="admin",
        payload=payload
    )

    assert ledger_response.product_id == product.id
    assert ledger_response.quantity_change == 25.0
    assert ledger_response.transaction_type == "manual_adjustment"

    # Verify derived stock status is 25
    stock_status = inventory_service.list_stock(company_id, 1, 10)
    assert len(stock_status.data) == 1
    assert stock_status.data[0].current_stock == 25.0


def test_manual_adjustment_staff_forbidden(session, test_data):
    company_id = test_data["company_a_id"]
    staff_id = test_data["staff_user_id"]

    product = Product(
        company_id=company_id, name="Staff Product", sku="STF-1", hsn_sac_code="123", gst_rate=18.0,
        cost_price=5.0, selling_price=10.0, opening_stock=0.0
    )
    session.add(product)
    session.flush()

    inventory_service = InventoryService(session)
    payload = AdjustmentInput(
        productId=product.id,
        quantity=10.0,
        transactionType="manual_adjustment",
        reason="Staff trying to adjust"
    )

    with pytest.raises(HTTPException) as exc_info:
        inventory_service.create_adjustment(
            company_id=company_id,
            user_id=staff_id,
            user_role="staff",
            payload=payload
        )
    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "FORBIDDEN"


def test_manual_adjustment_zero_qty_error(session, test_data):
    company_id = test_data["company_a_id"]
    admin_id = test_data["admin_user_id"]

    product = Product(
        company_id=company_id, name="Zero Product", sku="ZER-1", hsn_sac_code="123", gst_rate=18.0,
        cost_price=5.0, selling_price=10.0, opening_stock=0.0
    )
    session.add(product)
    session.flush()

    # Pydantic validation handles 0 quantity at the boundary,
    # but we can verify it throws ValueError or check service error.
    inventory_service = InventoryService(session)
    
    with pytest.raises(ValueError):
        AdjustmentInput(
            productId=product.id,
            quantity=0.0,
            transactionType="manual_adjustment",
            reason="Zero stock adjustment"
        )


def test_manual_adjustment_negative_stock_error(session, test_data):
    company_id = test_data["company_a_id"]
    admin_id = test_data["admin_user_id"]

    product = Product(
        company_id=company_id, name="Negative Stock Product", sku="NEG-1", hsn_sac_code="123", gst_rate=18.0,
        cost_price=5.0, selling_price=10.0, opening_stock=0.0
    )
    session.add(product)
    session.flush()

    inventory_service = InventoryService(session)

    # Seed 5 units
    session.add(StockLedger(company_id=company_id, product_id=product.id, transaction_type="purchase", quantity_change=5.0))
    session.flush()

    # Deduct 10 units (insufficient stock)
    payload = AdjustmentInput(
        productId=product.id,
        quantity=-10.0,
        transactionType="damage",
        reason="Damaged more than we have"
    )

    with pytest.raises(HTTPException) as exc_info:
        inventory_service.create_adjustment(
            company_id=company_id,
            user_id=admin_id,
            user_role="admin",
            payload=payload
        )
    assert exc_info.value.status_code == 400
    assert exc_info.value.detail["code"] == "INSUFFICIENT_STOCK"


def test_stock_summary(session, test_data):
    company_id = test_data["company_a_id"]

    product = Product(
        company_id=company_id, name="Summary Product", sku="SUMM-1", hsn_sac_code="123", gst_rate=18.0,
        cost_price=5.0, selling_price=10.0, opening_stock=10.0
    )
    session.add(product)
    session.flush()

    # Add ledger logs
    session.add_all([
        StockLedger(company_id=company_id, product_id=product.id, transaction_type=TransactionType.OPENING_STOCK.value, quantity_change=10.0),
        StockLedger(company_id=company_id, product_id=product.id, transaction_type="purchase", quantity_change=15.0),
        StockLedger(company_id=company_id, product_id=product.id, transaction_type="sale", quantity_change=-8.0),
        StockLedger(company_id=company_id, product_id=product.id, transaction_type="damage", quantity_change=-2.0)
    ])
    session.flush()

    inventory_service = InventoryService(session)
    summary = inventory_service.get_stock_summary(company_id, product.id)

    # Derived stock: 10 + 15 - 8 - 2 = 15
    assert summary.current_stock == 15.0
    assert summary.opening_stock == 10.0
    # Total In: 10 + 15 = 25
    assert summary.total_in == 25.0
    # Total Out: -8 - 2 = -10
    assert summary.total_out == -10.0


def test_multi_tenant_isolation(session, test_data):
    company_a = test_data["company_a_id"]
    company_b = test_data["company_b_id"]

    # Product in Company A
    prod_a = Product(
        company_id=company_a, name="Prod A", sku="SKU-A", hsn_sac_code="1", gst_rate=18.0,
        cost_price=1.0, selling_price=2.0
    )
    # Product in Company B (same SKU, unique per company)
    prod_b = Product(
        company_id=company_b, name="Prod B", sku="SKU-A", hsn_sac_code="1", gst_rate=18.0,
        cost_price=1.0, selling_price=2.0
    )
    session.add_all([prod_a, prod_b])
    session.flush()

    # Write stock ledger entry to Company A
    session.add(StockLedger(company_id=company_a, product_id=prod_a.id, transaction_type="purchase", quantity_change=100.0))
    session.flush()

    inventory_service = InventoryService(session)

    # Query stock for Company A
    stock_a = inventory_service.list_stock(company_a, 1, 10)
    assert len(stock_a.data) == 1
    assert stock_a.data[0].current_stock == 100.0

    # Query stock for Company B
    stock_b = inventory_service.list_stock(company_b, 1, 10)
    assert len(stock_b.data) == 1
    assert stock_b.data[0].current_stock == 0.0


def test_manual_adjustment_new_types_success(session, test_data):
    company_id = test_data["company_a_id"]
    admin_id = test_data["admin_user_id"]

    product = Product(
        company_id=company_id, name="Types Product", sku="TYPE-1", hsn_sac_code="123", gst_rate=18.0,
        cost_price=5.0, selling_price=10.0, opening_stock=0.0
    )
    session.add(product)
    session.flush()

    inventory_service = InventoryService(session)

    # Test purchase adjustment (+50)
    payload_p = AdjustmentInput(
        productId=product.id, quantity=50.0, transactionType="purchase", reason="Refill"
    )
    res_p = inventory_service.create_adjustment(company_id, admin_id, "admin", payload_p)
    assert res_p.transaction_type == "purchase"
    assert res_p.quantity_change == 50.0

    # Test sale adjustment (-20)
    payload_s = AdjustmentInput(
        productId=product.id, quantity=-20.0, transactionType="sale", reason="Direct Sale"
    )
    res_s = inventory_service.create_adjustment(company_id, admin_id, "admin", payload_s)
    assert res_s.transaction_type == "sale"
    assert res_s.quantity_change == -20.0

    # Test sale return (+5)
    payload_sr = AdjustmentInput(
        productId=product.id, quantity=5.0, transactionType="sale_return", reason="Customer return"
    )
    res_sr = inventory_service.create_adjustment(company_id, admin_id, "admin", payload_sr)
    assert res_sr.transaction_type == "sale_return"

    # Test purchase return (-5)
    payload_pr = AdjustmentInput(
        productId=product.id, quantity=-5.0, transactionType="purchase_return", reason="Vendor return"
    )
    res_pr = inventory_service.create_adjustment(company_id, admin_id, "admin", payload_pr)
    assert res_pr.transaction_type == "purchase_return"


def test_low_stock_notification_triggered(session, test_data, monkeypatch):
    company_id = test_data["company_a_id"]
    admin_id = test_data["admin_user_id"]

    # Pre-create tax rate
    from app.db.models.tax_rate import TaxRate
    session.add(TaxRate(company_id=company_id, name="GST 18%", rate=18.0, is_active=True))
    session.flush()

    # Product with reorder level 10 and opening stock 20
    product_input = ProductInput(
        name="Notifier Product", sku="NOTIF-1", hsn_sac_code="123", gst_rate=18.0,
        cost_price=5.0, selling_price=10.0, barcode=None, reorder_level=10,
        unit_of_measure="pcs", opening_stock=20.0
    )
    product_service = ProductService(session)
    product_response = product_service.create_product(company_id, product_input)

    # Mock send_low_stock_email_async
    called_emails = []
    def mock_send(email, company_name, product_name, sku, current_stock, reorder_level):
        called_emails.append({
            "email": email,
            "product_name": product_name,
            "current_stock": current_stock,
            "reorder_level": reorder_level
        })

    monkeypatch.setattr("app.shared.utils.email.send_low_stock_email_async", mock_send)

    inventory_service = InventoryService(session)

    # Deduct 5 units -> Stock goes to 15 (still > 10 reorder level). No email.
    payload1 = AdjustmentInput(
        productId=product_response.id, quantity=-5.0, transactionType="lost", reason="Minor loss"
    )
    inventory_service.create_adjustment(company_id, admin_id, "admin", payload1)
    assert len(called_emails) == 0

    # Deduct 6 units -> Stock goes to 9 (<= 10 reorder level). Email should trigger!
    payload2 = AdjustmentInput(
        productId=product_response.id, quantity=-6.0, transactionType="damage", reason="Damaged"
    )
    inventory_service.create_adjustment(company_id, admin_id, "admin", payload2)

    # Verify notification triggered for the admin user
    assert len(called_emails) == 1
    assert called_emails[0]["email"] == "admin@test.com"
    assert called_emails[0]["product_name"] == "Notifier Product"
    assert called_emails[0]["current_stock"] == 9.0
    assert called_emails[0]["reorder_level"] == 10

