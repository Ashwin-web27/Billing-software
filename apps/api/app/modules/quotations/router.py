import uuid
import urllib.parse
from typing import Optional, List
from fastapi import APIRouter, Depends, Query, status, Response, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin, RequireStaff
from app.shared.errors.app_error import NotFoundException
from app.db.session import get_db
from app.db.models.company import User
from app.modules.quotations.repository import QuotationRepository
from app.shared.utils.pagination import PaginatedResponse, PaginationParams
from app.modules.quotations.schemas import (
    QuotationCreate,
    QuotationResponse,
    QuotationStatusUpdate,
    QuotationUpdate,
    QuotationConvertRequest,
    EmailShareRequest,
    GeneralShareRequest,
    ShareResponse,
)
from app.modules.invoices.schemas import InvoiceResponse
from app.modules.quotations.service import QuotationService
from app.shared.utils.pdf_service import PDFService
from app.shared.utils.email_service import EmailService


router = APIRouter()


def _get_service() -> QuotationService:
    return QuotationService(QuotationRepository())


@router.get(
    "/",
    response_model=PaginatedResponse[QuotationResponse],
    summary="List, search and filter quotations",
)
async def list_quotations(
    params: PaginationParams = Depends(),
    company_id: Optional[uuid.UUID] = Query(None, description="Filter by company ID"),
    customer_id: Optional[uuid.UUID] = Query(None, description="Filter by customer ID"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> PaginatedResponse[QuotationResponse]:
    """List quotations with pagination, search, sorting, and optional filters."""
    service = _get_service()
    items, total = await service.get_quotations_paginated(
        db,
        skip=params.skip,
        limit=params.page_size,
        company_id=company_id,
        customer_id=customer_id,
        status=status_filter,
        search=params.search,
        sort_by=params.sort_by,
        sort_order=params.sort_order,
    )

    from sqlalchemy import select, func
    from app.db.models.invoicing import Quotation
    from app.db.base import QuotationStatus
    from decimal import Decimal

    comp_id = company_id or current_user.company_id
    total_val_q = select(func.coalesce(func.sum(Quotation.grand_total), 0)).filter(Quotation.company_id == comp_id)
    pending_count_q = select(func.count(Quotation.id)).filter(
        Quotation.company_id == comp_id,
        Quotation.status.in_([QuotationStatus.DRAFT, QuotationStatus.SENT])
    )
    accepted_count_q = select(func.count(Quotation.id)).filter(
        Quotation.company_id == comp_id,
        Quotation.status == QuotationStatus.ACCEPTED
    )

    total_value = await db.scalar(total_val_q) or Decimal("0.00")
    pending_count = await db.scalar(pending_count_q) or 0
    accepted_count = await db.scalar(accepted_count_q) or 0

    summary = {
        "total_value": float(total_value),
        "pending": pending_count,
        "accepted": accepted_count,
    }

    return PaginatedResponse.create(
        items=[QuotationResponse.model_validate(i) for i in items],
        total=total,
        page=params.page,
        page_size=params.page_size,
        summary=summary,
    )


@router.get(
    "/{id}",
    response_model=QuotationResponse,
    summary="Get quotation details by ID",
)
async def get_quotation_by_id(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> QuotationResponse:
    """Retrieve specific quotation details by ID."""
    service = _get_service()
    quotation = await service.get_by_id(db, id)
    if not quotation:
        raise NotFoundException("Quotation not found.")
    return QuotationResponse.model_validate(quotation)


@router.post(
    "/",
    response_model=QuotationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create quotation",
)
async def create_quotation(
    obj_in: QuotationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> QuotationResponse:
    """
    Create a new quotation. Quotation number is auto-generated (QT-YYYY-XXXXXX).
    GST splits are calculated based on customer vs company state.
    """
    service = _get_service()
    quotation = await service.create_quotation(
        db, obj_in=obj_in, user_id=current_user.id
    )
    return QuotationResponse.model_validate(quotation)


@router.put(
    "/{id}",
    response_model=QuotationResponse,
    summary="Update quotation",
)
async def update_quotation(
    id: uuid.UUID,
    obj_in: QuotationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> QuotationResponse:
    """
    Update quotation details, items, or status.
    Cannot update quotations that have been converted to invoices.
    """
    service = _get_service()
    quotation = await service.get_by_id(db, id)
    if not quotation:
        raise NotFoundException("Quotation not found.")
    updated = await service.update_quotation(
        db, db_obj=quotation, obj_in=obj_in, user_id=current_user.id
    )
    return QuotationResponse.model_validate(updated)


@router.patch(
    "/{id}/status",
    response_model=QuotationResponse,
    summary="Update quotation status",
)
async def update_quotation_status(
    id: uuid.UUID,
    status_in: QuotationStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> QuotationResponse:
    """Transition quotation status (e.g. DRAFT → SENT → ACCEPTED)."""
    service = _get_service()
    quotation = await service.get_by_id(db, id)
    if not quotation:
        raise NotFoundException("Quotation not found.")
    updated = await service.update_status(
        db, db_obj=quotation, status_in=status_in, user_id=current_user.id
    )
    return QuotationResponse.model_validate(updated)


@router.delete(
    "/{id}",
    response_model=QuotationResponse,
    summary="Delete quotation",
)
async def delete_quotation(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> QuotationResponse:
    """Delete a quotation. Only admins can delete. Cannot delete CONVERTED quotations."""
    service = _get_service()
    deleted = await service.delete_quotation(db, id=id)
    return QuotationResponse.model_validate(deleted)


@router.post(
    "/{id}/convert",
    response_model=InvoiceResponse,
    summary="Convert quotation to sales invoice",
)
async def convert_quotation_to_invoice(
    id: uuid.UUID,
    obj_in: Optional[QuotationConvertRequest] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> InvoiceResponse:
    """
    Convert an accepted quotation to a sales invoice.
    Establish permanent linkage, copies items, updates inventory, and logs audit logs.
    """
    service = _get_service()
    invoice = await service.convert_to_invoice(
        db, id=id, user_id=current_user.id, obj_in=obj_in
    )
    return InvoiceResponse.model_validate(invoice)


@router.get(
    "/{id}/pdf",
    summary="Get quotation PDF",
)
async def get_quotation_pdf(
    id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Generate and return the quotation PDF document."""
    pdf_service = PDFService()
    pdf_bytes = await pdf_service.generate_quotation_pdf(db, id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"inline; filename=Quotation_{id}.pdf",
            "Access-Control-Expose-Headers": "Content-Disposition"
        }
    )


@router.post(
    "/{id}/email",
    response_model=ShareResponse,
    summary="Share quotation via email",
)
async def share_quotation_via_email(
    id: uuid.UUID,
    req: EmailShareRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> ShareResponse:
    """Send the quotation PDF as an attachment to the specified email address."""
    email_service = EmailService()
    await email_service.send_quotation_email(
        db, quotation_id=id, recipient_email=req.recipient_email
    )
    return ShareResponse(status="success", message="Quotation email sent successfully.")


@router.post(
    "/{id}/share",
    response_model=ShareResponse,
    summary="Share quotation via general channels (email or whatsapp)",
)
async def share_quotation_general(
    id: uuid.UUID,
    req: GeneralShareRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> ShareResponse:
    """
    Share quotation via Email or WhatsApp.
    If WhatsApp, returns a pre-filled whatsapp link.
    If Email, triggers the SMTP mailer.
    """
    from app.shared.errors.app_error import ValidationException
    if req.channel == "email":
        email_service = EmailService()
        await email_service.send_quotation_email(
            db, quotation_id=id, recipient_email=req.recipient
        )
        return ShareResponse(status="success", message="Quotation shared via email successfully.")
    
    elif req.channel == "whatsapp":
        service = _get_service()
        quotation = await service.get_by_id(db, id)
        if not quotation:
            raise NotFoundException("Quotation not found.")
            
        # Clean recipient phone number: only digits
        phone = "".join(filter(str.isdigit, req.recipient))
        if not phone:
            raise ValidationException("Recipient phone number must contain digits.")
        
        base_url = req.base_url or str(request.base_url)
        if not base_url.endswith("/"):
            base_url += "/"
        pdf_url = f"{base_url}api/v1/quotations/{id}/pdf"
        
        message_text = (
            "Hello,\n\n"
            f"Please find your quotation {quotation.quotation_number} attached: {pdf_url}\n\n"
            "Thank you,\n"
            "LM Software Solutions"
        )
        encoded_message = urllib.parse.quote(message_text)
        
        whatsapp_url = f"https://api.whatsapp.com/send?phone={phone}&text={encoded_message}"
        
        return ShareResponse(
            status="success",
            message="WhatsApp share link generated successfully.",
            whatsapp_url=whatsapp_url
        )
    else:
        raise ValidationException("Invalid share channel. Supported: 'email', 'whatsapp'.")

