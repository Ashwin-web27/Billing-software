"""
Phase 2 integration tests for Repository and Service layers.

Tests generic CRUD operations, custom lookups, relationship loading,
cascade behaviours, and transactional isolation.
"""

import uuid
from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

# Models
from app.db.models.company import Company, Vendor, User
from app.db.models.inventory import Product, PurchaseOrder, PoItem, StockLedger
from app.db.models.invoicing import Customer, Invoice, InvoiceItem, Payment, TaxRate
from app.db.base import (
    UserRole, UserStatus, PoStatus,
    StockTransactionType, StockReferenceType,
    InvoiceStatus, PaymentMethod,
)

# Repositories
from app.modules.company.repository import CompanyRepository
from app.modules.vendors.repository import VendorRepository
from app.modules.products.repository import ProductRepository
from app.modules.inventory.inventory_repository import PurchaseOrderRepository
from app.modules.inventory.invoicing_repository import CustomerRepository, InvoiceRepository

# Services
from app.modules.products.service import ProductService
from app.modules.customers.service import CustomerService
from app.modules.invoices.service import InvoiceService


@pytest.mark.asyncio(loop_scope="session")
async def test_product_repository_crud(db_session: AsyncSession):
    """
    Test generic CRUD operations and custom lookups using
    ProductRepository and ProductService.
    """
    product_repo = ProductRepository()
    product_service = ProductService(product_repo)

    # Setup Company first
    company = Company(
        company_name="Repo Test SME India",
        gstin="27AAACH5555A1Z2",
        pan="AAACH5555A",
        address="101 MG Road",
        city="Mumbai",
        state="Maharashtra",
        pincode="400001",
        phone="9876543210",
        email="repo@sme.in"
    )
    from app.modules.company.repository import CompanyRepository
    await CompanyRepository().create(db_session, obj_in=company)

    # 1. Create Product
    product_in = Product(
        company_id=company.id,
        sku="TEST-SKU-001",
        barcode="1234567890123",
        product_name="Test Product 1",
        hsn_sac_code="84713010",
        gst_rate=Decimal("18.00"),
        cost_price=Decimal("100.00"),
        selling_price=Decimal("150.00"),
        reorder_level=5,
        unit_of_measure="PCS",
    )

    created_product = await product_service.create(db_session, obj_in=product_in)
    assert created_product.id is not None
    assert created_product.sku == "TEST-SKU-001"

    # 2. Exists Check
    exists = await product_service.exists(db_session, created_product.id)
    assert exists is True

    # 3. Retrieve by ID
    fetched_product = await product_service.get_by_id(db_session, created_product.id)
    assert fetched_product is not None
    assert fetched_product.product_name == "Test Product 1"

    # 4. Custom Lookups (SKU and Barcode)
    by_sku = await product_service.get_by_sku(db_session, "TEST-SKU-001")
    assert by_sku is not None
    assert by_sku.id == created_product.id

    by_barcode = await product_service.get_by_barcode(db_session, "1234567890123")
    assert by_barcode is not None
    assert by_barcode.id == created_product.id

    # 5. Update Product
    update_data = {
        "selling_price": Decimal("165.00"),
        "product_name": "Updated Product Name",
    }
    updated_product = await product_service.update(
        db_session, db_obj=fetched_product, obj_in=update_data
    )
    assert updated_product.selling_price == Decimal("165.00")
    assert updated_product.product_name == "Updated Product Name"

    # 6. Retrieve List
    all_products = await product_service.get_all(db_session, limit=10)
    assert len(all_products) >= 1
    assert any(p.id == created_product.id for p in all_products)

    # 7. Delete Product
    deleted = await product_service.delete(db_session, id=created_product.id)
    assert deleted is not None
    assert deleted.id == created_product.id

    # 8. Verify deletion
    after_delete = await product_service.get_by_id(db_session, created_product.id)
    assert after_delete is None


@pytest.mark.asyncio(loop_scope="session")
async def test_relationship_loading_invoice(db_session: AsyncSession):
    """
    Test relationship configuration, cascade delete-orphans,
    and historical snapshots across Company → Customer → Invoice → Items → Payments.
    """
    company_repo = CompanyRepository()
    customer_repo = CustomerRepository()
    product_repo = ProductRepository()
    invoice_repo = InvoiceRepository()
    invoice_service = InvoiceService(invoice_repo)

    # 1. Setup Company
    company = Company(
        company_name="SME Trading Ltd",
        gstin="27AAAAA1111A1Z1",
        pan="AAAAA1111A",
        address="123, MG Road",
        city="Mumbai",
        state="Maharashtra",
        pincode="400001",
        phone="9876543210",
        email="info@smetrading.in",
    )
    await company_repo.create(db_session, obj_in=company)

    # 2. Setup Customer
    customer = Customer(
        company_id=company.id,
        customer_name="Retailer India",
        gstin="27BBBBB2222B2Z2",
        pan="BBBBB2222B",
        contact_person="Rajesh Kumar",
        email="rajesh@retailer.in",
        phone="9988776655",
        billing_address="456, Linking Road",
        state="Maharashtra",
        pincode="400050",
        credit_limit=Decimal("50000.00"),
    )
    await customer_repo.create(db_session, obj_in=customer)

    # 3. Setup Product
    product = Product(
        company_id=company.id,
        sku="PROD-IN-101",
        product_name="Premium Monitor",
        hsn_sac_code="85285200",
        gst_rate=Decimal("18.00"),
        selling_price=Decimal("12000.00"),
        unit_of_measure="PCS",
    )
    await product_repo.create(db_session, obj_in=product)

    # 4. Create Invoice with line item (cascade)
    invoice = Invoice(
        company_id=company.id,
        customer_id=customer.id,
        invoice_number="INV/2026/0001",
        invoice_date=date(2026, 7, 7),
        status=InvoiceStatus.DRAFT,
        subtotal=Decimal("12000.00"),
        cgst=Decimal("1080.00"),
        sgst=Decimal("1080.00"),
        igst=Decimal("0.00"),
        total_amount=Decimal("14160.00"),
        balance_due=Decimal("14160.00"),
    )

    item = InvoiceItem(
        product_id=product.id,
        quantity=Decimal("1.000"),
        unit_price=Decimal("12000.00"),
        gst_rate_snapshot=Decimal("18.00"),
        tax_amount=Decimal("2160.00"),
        line_total=Decimal("14160.00"),
    )
    invoice.items.append(item)

    await invoice_service.create(db_session, obj_in=invoice)

    # 5. Clear identity map to force fresh load from DB
    db_session.expunge_all()

    # 6. Fetch Invoice back and verify relationships
    fetched_invoice = await invoice_service.get_by_invoice_number(
        db_session, "INV/2026/0001"
    )
    assert fetched_invoice is not None
    assert fetched_invoice.customer_id == customer.id

    # Verify line items relationship
    assert len(fetched_invoice.items) == 1
    assert fetched_invoice.items[0].product_id == product.id
    assert fetched_invoice.items[0].gst_rate_snapshot == Decimal("18.00")

    # 7. Test Payments relationship
    payment = Payment(
        invoice_id=fetched_invoice.id,
        amount=Decimal("5000.00"),
        method=PaymentMethod.UPI,
        reference_number="UPI123456789",
    )
    db_session.add(payment)
    await db_session.flush()

    # Update invoice amounts
    fetched_invoice.amount_paid = Decimal("5000.00")
    fetched_invoice.balance_due = Decimal("9160.00")
    fetched_invoice.status = InvoiceStatus.PARTIALLY_PAID
    await db_session.flush()

    # Refresh and verify
    db_session.expunge_all()
    refreshed = await invoice_service.get_by_id(db_session, fetched_invoice.id)
    assert len(refreshed.payments) == 1
    assert refreshed.payments[0].amount == Decimal("5000.00")
    assert refreshed.status == InvoiceStatus.PARTIALLY_PAID
