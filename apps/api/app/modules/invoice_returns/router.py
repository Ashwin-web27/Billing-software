from uuid import UUID
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.shared.middleware.authenticate import CurrentUser, require_permission
from app.modules.invoice_returns.service import InvoiceReturnService
from app.modules.invoice_returns.schemas import InvoiceReturnInput, InvoiceReturnResponse

router = APIRouter(
    prefix="/invoice-returns",
    tags=["Invoice Returns"],
    dependencies=[require_permission("invoices")]
)

@router.post("", response_model=InvoiceReturnResponse, status_code=status.HTTP_201_CREATED)
def create_invoice_return(
    payload: InvoiceReturnInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> InvoiceReturnResponse:
    return InvoiceReturnService(db).process_return(current_user.company_id, payload)

@router.get("", response_model=list[InvoiceReturnResponse])
def list_invoice_returns(
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> list[InvoiceReturnResponse]:
    returns = InvoiceReturnService(db).repository.list_by_company(current_user.company_id)
    return [InvoiceReturnResponse.model_validate(r) for r in returns]

@router.get("/invoice/{invoice_id}", response_model=list[InvoiceReturnResponse])
def get_invoice_returns(
    invoice_id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> list[InvoiceReturnResponse]:
    returns = InvoiceReturnService(db).repository.list_by_invoice(current_user.company_id, invoice_id)
    return [InvoiceReturnResponse.model_validate(r) for r in returns]
