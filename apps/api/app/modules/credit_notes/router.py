from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.shared.middleware.authenticate import CurrentUser, require_permission
from app.modules.credit_notes.service import CreditNoteService
from app.modules.credit_notes.schemas import CreditNoteInput, ApplyCreditNoteInput, CreditNoteResponse

router = APIRouter(
    prefix="/credit-notes",
    tags=["Credit Notes"],
    dependencies=[require_permission("invoices")]
)

@router.post("", response_model=CreditNoteResponse, status_code=status.HTTP_201_CREATED)
def create_credit_note(
    payload: CreditNoteInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> CreditNoteResponse:
    # Ensure manual credit notes require admin role
    if current_user.role.lower() != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "Only administrators can create credit notes manually."}
        )
    return CreditNoteService(db).create_manual(current_user.company_id, payload)

@router.post("/{id}/apply", response_model=CreditNoteResponse)
def apply_credit_note(
    id: UUID,
    payload: ApplyCreditNoteInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> CreditNoteResponse:
    return CreditNoteService(db).apply_credit_note(current_user.company_id, id, payload)

@router.get("", response_model=list[CreditNoteResponse])
def list_credit_notes(
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> list[CreditNoteResponse]:
    notes = CreditNoteService(db).repository.list_by_company(current_user.company_id)
    return [CreditNoteResponse.model_validate(n) for n in notes]
