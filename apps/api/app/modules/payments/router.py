from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.shared.middleware.authenticate import CurrentUser, require_permission
from app.modules.payments.service import PaymentService
from app.modules.payments.schemas import PaymentInput, PaymentResponse

router = APIRouter(
    prefix="/payments",
    tags=["Payments"],
    dependencies=[require_permission("invoices")]  # Linked to sales invoice permissions
)

@router.post("", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
def record_payment(
    payload: PaymentInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> PaymentResponse:
    return PaymentService(db).create_payment(current_user.company_id, payload)

@router.get("/invoice/{invoice_id}", response_model=list[PaymentResponse])
def get_invoice_payments(
    invoice_id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> list[PaymentResponse]:
    payments = PaymentService(db).repository.list_by_invoice(current_user.company_id, invoice_id)
    return [PaymentResponse.model_validate(p) for p in payments]
