import pytest
from uuid import UUID, uuid4
from datetime import datetime, UTC, timedelta
from fastapi import HTTPException

from app.db.models.company import Company
from app.db.models.product import Product
from app.db.models.customer import Customer
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.invoices.service import InvoiceService
from app.modules.invoices.schemas import InvoiceInput, InvoiceItemInput

from app.modules.payments.service import PaymentService
from app.modules.payments.schemas import PaymentInput
from app.modules.invoice_returns.service import InvoiceReturnService
from app.modules.invoice_returns.schemas import InvoiceReturnInput, InvoiceReturnItemInput
from app.modules.credit_notes.service import CreditNoteService
from app.modules.credit_notes.schemas import CreditNoteInput, ApplyCreditNoteInput
from app.modules.debit_notes.service import DebitNoteService
from app.modules.debit_notes.schemas import DebitNoteInput
from app.modules.khata.service import KhataService

from tests.test_inventory import engine, session, test_data

@pytest.fixture(scope="function")
def invoice_setup(session, test_data):
    company_id = test_data["company_a_id"]

    # 1. Create Customer
    customer = Customer(
        company_id=company_id,
        name="Payments Test Customer",
        gstin="27ABC1234AB5CD",
        state="Maharashtra",
        billing_address="123 Street, Mumbai",
        credit_limit=10000.00,
        opening_balance=0.00
    )
    session.add(customer)

    # 2. Create Product
    product = Product(
        company_id=company_id,
        name="Payments Test Product",
        sku="PAY-PROD-1",
        hsn_sac_code="8415",
        gst_rate=18.0,
        cost_price=100.00,
        selling_price=200.00,
        opening_stock=100.00
    )
    session.add(product)
    session.flush()

    # Create StockLedger entry
    from app.modules.inventory.models import StockLedger
    ledger = StockLedger(
        company_id=company_id,
        product_id=product.id,
        transaction_type="opening_stock",
        quantity_change=100.00
    )
    session.add(ledger)
    session.flush()

    # 3. Create Finalized Invoice
    invoice_payload = InvoiceInput(
        customerId=customer.id,
        invoiceDate=datetime.now(UTC),
        dueDate=datetime.now(UTC) + timedelta(days=30),
        placeOfSupply="Maharashtra",
        items=[InvoiceItemInput(productId=product.id, quantity=10.0, unitPrice=200.00, discount=0.00)]
    )
    inv_service = InvoiceService(session)
    invoice = inv_service.create_invoice(company_id, invoice_payload)
    invoice = inv_service.finalize_invoice(company_id, invoice.id, test_data["admin_user_id"])

    return {
        "company_id": company_id,
        "customer": customer,
        "product": product,
        "invoice": invoice
    }

def test_full_payment(session, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice = invoice_setup["invoice"]
    customer = invoice_setup["customer"]

    payment_service = PaymentService(session)
    payment_payload = PaymentInput(
        invoiceId=invoice.id,
        amount=float(invoice.total_amount),
        paymentDate=datetime.now(UTC),
        paymentMethod="upi"
    )

    res = payment_service.create_payment(company_id, payment_payload)
    assert res.amount == float(invoice.total_amount)
    
    # Reload invoice
    invoice_reloaded = session.query(Invoice).filter(Invoice.id == invoice.id).first()
    assert invoice_reloaded.status == "paid"

    # Verify Khata running balance
    khata_service = KhataService(session)
    ledger = khata_service.get_ledger(company_id, customer.id)
    assert ledger.closing_balance == 0.0  # Invoice (+2360) and Payment (-2360) cancel out

def test_partial_payment(session, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice = invoice_setup["invoice"]
    customer = invoice_setup["customer"]

    payment_service = PaymentService(session)
    
    # First partial payment
    pay1 = PaymentInput(invoiceId=invoice.id, amount=1000.00, paymentDate=datetime.now(UTC), paymentMethod="cash")
    payment_service.create_payment(company_id, pay1)

    invoice_reloaded = session.query(Invoice).filter(Invoice.id == invoice.id).first()
    assert invoice_reloaded.status == "partially_paid"

    # Verify outstanding is correct
    outstanding = payment_service.get_invoice_outstanding(company_id, invoice.id)
    assert outstanding == float(invoice.total_amount) - 1000.00

def test_overpayment_creates_credit_note(session, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice = invoice_setup["invoice"]
    customer = invoice_setup["customer"]

    payment_service = PaymentService(session)
    # Total invoice amount is 2360.00 (2000 + 18% GST). Let's pay 3000.00
    pay = PaymentInput(invoiceId=invoice.id, amount=3000.00, paymentDate=datetime.now(UTC), paymentMethod="bank_transfer")
    
    payment_service.create_payment(company_id, pay)
    
    # Invoice should be PAID
    invoice_reloaded = session.query(Invoice).filter(Invoice.id == invoice.id).first()
    assert invoice_reloaded.status == "paid"

    # Credit Note should be created for excess 640.00
    from app.modules.credit_notes.models import CreditNote
    cn = session.query(CreditNote).filter(
        CreditNote.company_id == company_id,
        CreditNote.customer_id == customer.id,
        CreditNote.type == "overpayment"
    ).first()
    assert cn is not None
    assert float(cn.total_amount) == 3000.00 - float(invoice.total_amount)
    assert cn.status == "open"

def test_invoice_returns_saleable(session, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice = invoice_setup["invoice"]
    product = invoice_setup["product"]
    customer = invoice_setup["customer"]

    return_service = InvoiceReturnService(session)
    return_payload = InvoiceReturnInput(
        invoiceId=invoice.id,
        returnDate=datetime.now(UTC),
        returnType="saleable",
        items=[InvoiceReturnItemInput(productId=product.id, quantity=2.0)],
        notes="Customer changed mind"
    )

    initial_stock = float(product.opening_stock)
    res = return_service.process_return(company_id, return_payload)

    assert res.return_type == "saleable"
    assert len(res.items) == 1
    assert res.items[0].quantity == 2.0

    # Stock should be updated for saleable return
    product_reloaded = session.query(Product).filter(Product.id == product.id).first()
    assert float(product_reloaded.opening_stock) == initial_stock + 2.0

    # Credit Note should be created
    from app.modules.credit_notes.models import CreditNote
    cn = session.query(CreditNote).filter(
        CreditNote.invoice_return_id == res.id
    ).first()
    assert cn is not None
    assert cn.type == "return"
    assert cn.status == "open"

def test_manual_credit_note_and_apply(session, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice = invoice_setup["invoice"]
    customer = invoice_setup["customer"]

    cn_service = CreditNoteService(session)
    
    # Create manual credit note
    cn_input = CreditNoteInput(
        customerId=customer.id,
        creditNoteDate=datetime.now(UTC),
        totalAmount=500.00,
        notes="Goodwill discount"
    )
    cn = cn_service.create_manual(company_id, cn_input)
    assert cn.type == "manual"
    assert cn.status == "open"
    assert cn.balance_amount == 500.00

    # Apply Credit Note to invoice
    apply_payload = ApplyCreditNoteInput(invoiceId=invoice.id, amount=300.00)
    cn_applied = cn_service.apply_credit_note(company_id, cn.id, apply_payload)
    
    assert cn_applied.applied_amount == 300.00
    assert cn_applied.balance_amount == 200.00
    assert cn_applied.status == "partially_applied"

def test_debit_note_creation(session, invoice_setup):
    company_id = invoice_setup["company_id"]
    invoice = invoice_setup["invoice"]
    customer = invoice_setup["customer"]

    dn_service = DebitNoteService(session)
    dn_input = DebitNoteInput(
        customerId=customer.id,
        invoiceId=invoice.id,
        debitNoteDate=datetime.now(UTC),
        reason="freight",
        subtotal=150.00,
        cgst=9.00,
        sgst=9.00,
        igst=0.00,
        totalAmount=168.00,
        notes="Extra courier charges"
    )

    dn = dn_service.create_debit_note(company_id, dn_input)
    assert dn.reason == "freight"
    assert dn.total_amount == 168.00

    # Verify Khata entry created
    from app.modules.khata.models import KhataEntry
    entry = session.query(KhataEntry).filter(
        KhataEntry.reference_type == "debit_note",
        KhataEntry.reference_id == dn.id
    ).first()
    assert entry is not None
    assert entry.amount == 168.00  # Positive for debit note
