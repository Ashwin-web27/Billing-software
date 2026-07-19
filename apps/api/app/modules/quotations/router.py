import io
from uuid import UUID
from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.quotations.schemas import (
    QuotationInput,
    QuotationResponse,
    QuotationListResponse,
    QuotationSendInput
)
from app.modules.invoices.schemas import InvoiceResponse
from app.modules.quotations.service import QuotationService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/quotations",
    tags=["Quotations"],
    dependencies=[require_permission("customers")]
)


@router.get("", response_model=QuotationListResponse)
def list_quotations(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationListResponse:
    return QuotationService(db).list_quotations(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        status_filter=status,
        search=search
    )


@router.post("", response_model=QuotationResponse, status_code=status.HTTP_201_CREATED)
def create_quotation(
    payload: QuotationInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationResponse:
    return QuotationService(db).create_quotation(
        company_id=current_user.company_id,
        payload=payload
    )


@router.get("/{id}", response_model=QuotationResponse)
def get_quotation(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationResponse:
    return QuotationService(db).get_quotation(
        company_id=current_user.company_id,
        quotation_id=id
    )


@router.put("/{id}", response_model=QuotationResponse)
def update_quotation(
    id: UUID,
    payload: QuotationInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationResponse:
    return QuotationService(db).update_quotation(
        company_id=current_user.company_id,
        quotation_id=id,
        payload=payload
    )


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_quotation(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    QuotationService(db).delete_quotation(
        company_id=current_user.company_id,
        quotation_id=id
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{id}/send", response_model=QuotationResponse)
def send_quotation(
    id: UUID,
    payload: QuotationSendInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationResponse:
    return QuotationService(db).send_quotation(
        company_id=current_user.company_id,
        quotation_id=id,
        channel=payload.channel
    )


@router.post("/{id}/share/email", response_model=QuotationResponse)
def share_quotation_email(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationResponse:
    return QuotationService(db).send_quotation(
        company_id=current_user.company_id,
        quotation_id=id,
        channel="email"
    )


@router.post("/{id}/share/whatsapp", response_model=QuotationResponse)
def share_quotation_whatsapp(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationResponse:
    return QuotationService(db).send_quotation(
        company_id=current_user.company_id,
        quotation_id=id,
        channel="whatsapp"
    )


@router.post("/{id}/accept", response_model=QuotationResponse)
def accept_quotation(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationResponse:
    return QuotationService(db).accept_quotation(
        company_id=current_user.company_id,
        quotation_id=id
    )


@router.post("/{id}/reject", response_model=QuotationResponse)
def reject_quotation(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationResponse:
    return QuotationService(db).reject_quotation(
        company_id=current_user.company_id,
        quotation_id=id
    )


@router.post("/{id}/duplicate", response_model=QuotationResponse)
def duplicate_quotation(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> QuotationResponse:
    return QuotationService(db).duplicate_quotation(
        company_id=current_user.company_id,
        quotation_id=id
    )


@router.post("/{id}/convert", response_model=InvoiceResponse)
def convert_to_invoice(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> InvoiceResponse:
    return QuotationService(db).convert_to_invoice(
        company_id=current_user.company_id,
        quotation_id=id
    )


@router.post("/{id}/convert-to-invoice", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
def convert_to_invoice_openapi(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> InvoiceResponse:
    # Also support the OpenAPI path /convert-to-invoice
    return QuotationService(db).convert_to_invoice(
        company_id=current_user.company_id,
        quotation_id=id
    )


@router.get("/{id}/pdf")
def get_quotation_pdf(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    pdf_bytes = QuotationService(db).generate_quotation_pdf(
        company_id=current_user.company_id,
        quotation_id=id
    )
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=QT-{id}.pdf"}
    )
