import io
from uuid import UUID
from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.invoices.schemas import (
    InvoiceInput,
    InvoiceResponse,
    InvoiceListResponse,
    InvoiceSendInput,
)
from app.modules.invoices.service import InvoiceService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/invoices",
    tags=["Sales Invoicing"],
    dependencies=[require_permission("customers")]
)


@router.get("", response_model=InvoiceListResponse)
def list_invoices(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> InvoiceListResponse:
    return InvoiceService(db).list_invoices(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        status_filter=status,
        search=search
    )


@router.get("/outstanding", response_model=InvoiceListResponse)
def list_outstanding_invoices(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> InvoiceListResponse:
    return InvoiceService(db).list_outstanding(
        company_id=current_user.company_id,
        page=page,
        limit=limit
    )


@router.post("", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
def create_invoice(
    payload: InvoiceInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> InvoiceResponse:
    return InvoiceService(db).create_invoice(
        company_id=current_user.company_id,
        payload=payload
    )


@router.get("/{id}", response_model=InvoiceResponse)
def get_invoice(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> InvoiceResponse:
    return InvoiceService(db).get_invoice(
        company_id=current_user.company_id,
        invoice_id=id
    )


@router.put("/{id}", response_model=InvoiceResponse)
def update_invoice(
    id: UUID,
    payload: InvoiceInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> InvoiceResponse:
    return InvoiceService(db).update_invoice(
        company_id=current_user.company_id,
        invoice_id=id,
        payload=payload
    )


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_invoice(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    InvoiceService(db).delete_invoice(
        company_id=current_user.company_id,
        invoice_id=id
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{id}/finalize", response_model=InvoiceResponse)
def finalize_invoice(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> InvoiceResponse:
    return InvoiceService(db).finalize_invoice(
        company_id=current_user.company_id,
        invoice_id=id,
        user_id=current_user.user_id
    )


@router.get("/{id}/pdf")
def get_invoice_pdf(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    pdf_bytes = InvoiceService(db).generate_invoice_pdf(
        company_id=current_user.company_id,
        invoice_id=id
    )
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=INV-{id}.pdf"}
    )


@router.post("/{id}/send-email", status_code=status.HTTP_202_ACCEPTED)
def send_invoice_email(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    InvoiceService(db).send_invoice(
        company_id=current_user.company_id,
        invoice_id=id,
        channel="email"
    )
    return {"message": "Email job queued."}


@router.post("/{id}/send-whatsapp", status_code=status.HTTP_202_ACCEPTED)
def send_invoice_whatsapp(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    InvoiceService(db).send_invoice(
        company_id=current_user.company_id,
        invoice_id=id,
        channel="whatsapp"
    )
    return {"message": "WhatsApp job queued."}
