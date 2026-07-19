from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status, Response
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.shared.middleware.authenticate import CurrentUser, require_permission
from app.modules.debit_notes.service import DebitNoteService
from app.modules.debit_notes.schemas import DebitNoteInput, DebitNoteResponse

router = APIRouter(
    prefix="/debit-notes",
    tags=["Debit Notes"],
    dependencies=[require_permission("invoices")]
)

@router.post("", response_model=DebitNoteResponse, status_code=status.HTTP_201_CREATED)
def create_debit_note(
    payload: DebitNoteInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> DebitNoteResponse:
    # Ensure Debit Note requires admin role
    if current_user.role.lower() != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "FORBIDDEN", "message": "Only administrators can create debit notes."}
        )
    return DebitNoteService(db).create_debit_note(current_user.company_id, payload)

@router.get("/{id}/pdf")
def get_debit_note_pdf(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
):
    pdf_bytes, filename = DebitNoteService(db).generate_pdf(current_user.company_id, id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("", response_model=list[DebitNoteResponse])
def list_debit_notes(
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> list[DebitNoteResponse]:
    notes = DebitNoteService(db).repository.list_by_company(current_user.company_id)
    return [DebitNoteResponse.model_validate(n) for n in notes]
