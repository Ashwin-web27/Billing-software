from datetime import datetime
from uuid import UUID
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.shared.middleware.authenticate import CurrentUser, require_permission
from app.modules.khata.service import KhataService
from app.modules.khata.schemas import KhataLedgerResponse

router = APIRouter(
    prefix="/khata",
    tags=["Khata Ledger"],
    dependencies=[require_permission("customers")]  # Linked to customer management
)

@router.get("/customer/{customer_id}", response_model=KhataLedgerResponse)
def get_customer_ledger(
    customer_id: UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> KhataLedgerResponse:
    return KhataService(db).get_ledger(
        company_id=current_user.company_id,
        customer_id=customer_id,
        start_date=start_date,
        end_date=end_date
    )

@router.get("/customer/{customer_id}/pdf")
def get_customer_statement_pdf(
    customer_id: UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
):
    pdf_bytes, filename = KhataService(db).get_statement_pdf(
        company_id=current_user.company_id,
        customer_id=customer_id,
        start_date=start_date,
        end_date=end_date
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
