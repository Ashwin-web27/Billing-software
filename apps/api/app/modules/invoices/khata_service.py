import logging
from uuid import UUID
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)


class KhataService:
    @staticmethod
    def create_ledger_entry(
        db: Session,
        company_id: UUID,
        customer_id: UUID,
        entry_type: str,  # e.g., "INVOICE"
        amount: float,
        reference_id: UUID,
        description: str | None = None
    ) -> bool:
        """
        Record a debit transaction on the customer credit ledger.
        Since Khata CRUD/UI is out of scope for Phase 1, this service acts as
        a structured integration point that executes during the atomic finalize transaction.
        """
        from app.modules.khata.models import KhataEntry
        from datetime import datetime, UTC
        
        logger.info(
            f"[KHATA DEBIT POSTED] Company: {company_id}, Customer: {customer_id}, "
            f"Type: {entry_type}, Amount: ₹{amount:.2f}, Reference ID: {reference_id}"
        )
        
        entry = KhataEntry(
            company_id=company_id,
            customer_id=customer_id,
            entry_type=entry_type.lower(),
            amount=amount,
            entry_date=datetime.now(UTC),
            reference_type="invoice",
            reference_id=reference_id,
            notes=description
        )
        db.add(entry)
        db.flush()
        return True
