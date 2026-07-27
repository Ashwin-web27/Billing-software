from datetime import datetime
from uuid import UUID
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.shared.middleware.authenticate import CurrentUser, require_permission
from app.modules.vendor_ledger.service import VendorLedgerService
from app.modules.vendor_ledger.schemas import VendorLedgerResponse, VendorLedgerEntryResponse, VendorLedgerEntryInput

router = APIRouter(
    prefix="/vendor-ledger",
    tags=["Vendor Ledger"],
    dependencies=[require_permission("vendors")]
)

@router.post("/vendor/{vendor_id}/entries", response_model=VendorLedgerEntryResponse, status_code=status.HTTP_201_CREATED)
def create_vendor_ledger_entry(
    vendor_id: UUID,
    payload: VendorLedgerEntryInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> VendorLedgerEntryResponse:
    return VendorLedgerService(db).create_manual_entry(
        company_id=current_user.company_id,
        vendor_id=vendor_id,
        payload=payload,
        created_by=current_user.user_id
    )

@router.get("/vendor/{vendor_id}", response_model=VendorLedgerResponse)
def get_vendor_ledger(
    vendor_id: UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> VendorLedgerResponse:
    return VendorLedgerService(db).get_ledger(
        company_id=current_user.company_id,
        vendor_id=vendor_id,
        start_date=start_date,
        end_date=end_date
    )

@router.get("/vendor/{vendor_id}/pdf")
def get_vendor_statement_pdf(
    vendor_id: UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
):
    pdf_bytes, filename = VendorLedgerService(db).get_statement_pdf(
        company_id=current_user.company_id,
        vendor_id=vendor_id,
        start_date=start_date,
        end_date=end_date
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
