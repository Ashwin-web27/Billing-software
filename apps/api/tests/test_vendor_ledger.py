import pytest
from uuid import uuid4
from datetime import datetime, UTC
from fastapi import HTTPException

from app.db.models.vendor import Vendor
from app.modules.vendor_ledger.service import VendorLedgerService
from app.modules.vendor_ledger.schemas import VendorLedgerEntryInput
from tests.test_inventory import engine, session, test_data


@pytest.fixture(scope="function")
def vendor_setup(session, test_data):
    company_id = test_data["company_a_id"]
    admin_user_id = test_data["admin_user_id"]

    # Create a test vendor
    vendor = Vendor(
        company_id=company_id,
        name="Vendor Ledger Test Vendor",
        gstin="27ABCDE1234F1Z5",
        state="Maharashtra",
        address="456 Vendor Lane"
    )
    session.add(vendor)
    session.flush()

    return {
        "company_id": company_id,
        "vendor_id": vendor.id,
        "admin_user_id": admin_user_id
    }


def test_vendor_ledger_future_operations(session, vendor_setup):
    company_id = vendor_setup["company_id"]
    vendor_id = vendor_setup["vendor_id"]
    admin_user_id = vendor_setup["admin_user_id"]

    service = VendorLedgerService(session)

    # 1. Post an Opening Balance (DEBIT -> Increases liability/payable)
    op_balance_input = VendorLedgerEntryInput(
        entryType="opening_balance",
        amount=5000.00,
        referenceType=None,
        referenceId=None,
        referenceNumber="OP-001",
        description="Opening balance setup"
    )
    entry1 = service.create_manual_entry(
        company_id=company_id,
        vendor_id=vendor_id,
        payload=op_balance_input,
        created_by=admin_user_id
    )

    assert entry1.entry_type == "opening_balance"
    assert entry1.amount == 5000.00
    assert entry1.running_balance == 5000.00
    assert entry1.reference_number == "OP-001"

    # Verify outstanding is 5000
    from app.modules.vendors.service import VendorService
    vendor_service = VendorService(session)
    assert vendor_service.get_outstanding(company_id, vendor_id) == 5000.00

    # 2. Post a Vendor Credit Note (CREDIT -> Decreases liability/payable)
    credit_note_input = VendorLedgerEntryInput(
        entryType="credit_note",
        amount=-1500.00,
        referenceType="credit_note",
        referenceId=uuid4(),
        referenceNumber="VCN-001",
        description="Discount from vendor"
    )
    entry2 = service.create_manual_entry(
        company_id=company_id,
        vendor_id=vendor_id,
        payload=credit_note_input,
        created_by=admin_user_id
    )

    assert entry2.entry_type == "credit_note"
    assert entry2.amount == -1500.00
    assert entry2.running_balance == 3500.00

    # Verify outstanding is 3500
    assert vendor_service.get_outstanding(company_id, vendor_id) == 3500.00

    # 3. Post a Purchase Return (CREDIT -> Decreases liability/payable)
    return_input = VendorLedgerEntryInput(
        entryType="purchase_return",
        amount=-500.00,
        referenceType="purchase_return",
        referenceId=uuid4(),
        referenceNumber="PR-001",
        description="Returned defective goods"
    )
    entry3 = service.create_manual_entry(
        company_id=company_id,
        vendor_id=vendor_id,
        payload=return_input,
        created_by=admin_user_id
    )

    assert entry3.entry_type == "purchase_return"
    assert entry3.amount == -500.00
    assert entry3.running_balance == 3000.00
    assert vendor_service.get_outstanding(company_id, vendor_id) == 3000.00

    # 4. Post a Vendor Debit Note (DEBIT -> Increases liability/payable)
    debit_note_input = VendorLedgerEntryInput(
        entryType="debit_note",
        amount=800.00,
        referenceType="debit_note",
        referenceId=uuid4(),
        referenceNumber="VDN-001",
        description="Additional packaging charges"
    )
    entry4 = service.create_manual_entry(
        company_id=company_id,
        vendor_id=vendor_id,
        payload=debit_note_input,
        created_by=admin_user_id
    )

    assert entry4.entry_type == "debit_note"
    assert entry4.amount == 800.00
    assert entry4.running_balance == 3800.00
    assert vendor_service.get_outstanding(company_id, vendor_id) == 3800.00

    # 5. Post a Manual Adjustment (CREDIT -> Decreases liability)
    adjustment_input = VendorLedgerEntryInput(
        entryType="adjustment",
        amount=-300.00,
        referenceType=None,
        referenceId=None,
        referenceNumber="ADJ-001",
        description="Rounding off adjustment"
    )
    entry5 = service.create_manual_entry(
        company_id=company_id,
        vendor_id=vendor_id,
        payload=adjustment_input,
        created_by=admin_user_id
    )

    assert entry5.entry_type == "adjustment"
    assert entry5.amount == -300.00
    assert entry5.running_balance == 3500.00
    assert vendor_service.get_outstanding(company_id, vendor_id) == 3500.00

    # 6. Retrieve ledger statement and verify totals
    ledger = service.get_ledger(company_id, vendor_id)
    assert len(ledger.entries) == 5
    assert ledger.opening_balance == 0.00
    assert ledger.closing_balance == 3500.00
    assert ledger.total_debit == 5800.00  # 5000 (opening) + 800 (debit note)
    assert ledger.total_credit == 2300.00  # 1500 (credit note) + 500 (return) + 300 (adjustment)

    # 7. Verify statement PDF generation works without crashing
    pdf_bytes, filename = service.get_statement_pdf(company_id, vendor_id)
    assert isinstance(pdf_bytes, bytes)
    assert len(pdf_bytes) > 0
    assert pdf_bytes.startswith(b"%PDF")
    assert "VENDOR-STATEMENT" in filename
