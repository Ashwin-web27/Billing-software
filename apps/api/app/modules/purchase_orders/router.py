from uuid import UUID
from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.responses import StreamingResponse
import io
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.purchase_orders.schemas import (
    PurchaseOrderInput,
    PurchaseOrderResponse,
    PurchaseOrderListResponse,
    POReceiveInput,
    POCloseShortfallInput,
)
from app.modules.purchase_orders.service import PurchaseOrderService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/purchase-orders",
    tags=["Purchase Orders"],
    dependencies=[require_permission("vendors")]
)


@router.get("", response_model=PurchaseOrderListResponse)
def list_purchase_orders(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> PurchaseOrderListResponse:
    return PurchaseOrderService(db).list_purchase_orders(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        status_filter=status,
        search=search
    )


@router.post("", response_model=PurchaseOrderResponse, status_code=status.HTTP_201_CREATED)
def create_purchase_order(
    payload: PurchaseOrderInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> PurchaseOrderResponse:
    return PurchaseOrderService(db).create_purchase_order(
        company_id=current_user.company_id,
        payload=payload
    )


@router.get("/{id}", response_model=PurchaseOrderResponse)
def get_purchase_order(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> PurchaseOrderResponse:
    return PurchaseOrderService(db).get_purchase_order(
        company_id=current_user.company_id,
        po_id=id
    )


@router.put("/{id}", response_model=PurchaseOrderResponse)
def update_purchase_order(
    id: UUID,
    payload: PurchaseOrderInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> PurchaseOrderResponse:
    return PurchaseOrderService(db).update_purchase_order(
        company_id=current_user.company_id,
        po_id=id,
        payload=payload
    )


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_purchase_order(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    PurchaseOrderService(db).delete_purchase_order(
        company_id=current_user.company_id,
        po_id=id
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{id}/send", response_model=PurchaseOrderResponse)
def send_purchase_order(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> PurchaseOrderResponse:
    return PurchaseOrderService(db).send_purchase_order(
        company_id=current_user.company_id,
        po_id=id
    )


@router.post("/{id}/receive", response_model=PurchaseOrderResponse)
def receive_goods(
    id: UUID,
    payload: POReceiveInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> PurchaseOrderResponse:
    return PurchaseOrderService(db).receive_goods(
        company_id=current_user.company_id,
        po_id=id,
        payload=payload,
        user_id=current_user.user_id
    )


@router.post("/{id}/close-with-shortfall", response_model=PurchaseOrderResponse)
def close_with_shortfall(
    id: UUID,
    payload: POCloseShortfallInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> PurchaseOrderResponse:
    return PurchaseOrderService(db).close_with_shortfall(
        company_id=current_user.company_id,
        po_id=id,
        user_id=current_user.user_id,
        user_role=current_user.role,
        payload=payload,
    )


@router.get("/{id}/pdf")
def get_purchase_order_pdf(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    pdf_bytes = PurchaseOrderService(db).generate_po_pdf(
        company_id=current_user.company_id,
        po_id=id
    )
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=PO-{id}.pdf"}
    )

from app.modules.vendor_payments.service import VendorPaymentService
from app.modules.vendor_payments.schemas import VendorPaymentInput, VendorPaymentResponse


@router.post("/{id}/payments", response_model=VendorPaymentResponse, status_code=status.HTTP_201_CREATED)
def record_vendor_payment(
    id: UUID,
    payload: VendorPaymentInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> VendorPaymentResponse:
    po = PurchaseOrderService(db).get_purchase_order(
        company_id=current_user.company_id,
        po_id=id
    )
    payment = VendorPaymentService(db).create_payment(
        company_id=current_user.company_id,
        purchase_order_id=id,
        vendor_id=po.vendor_id,
        amount=payload.amount,
        payment_date=payload.paymentDate,
        payment_method=payload.paymentMethod,
        reference_number=payload.referenceNumber,
        remarks=payload.remarks,
        created_by=current_user.user_id
    )
    return VendorPaymentResponse.model_validate(payment)


from app.modules.vendors.router import router as vendors_router
from app.modules.purchase_orders.models import PurchaseOrder

@vendors_router.get("/{id}/purchase-orders", response_model=list[PurchaseOrderResponse])
def list_vendor_purchase_orders(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> list[PurchaseOrderResponse]:
    results = db.query(PurchaseOrder).filter(
        PurchaseOrder.vendor_id == id,
        PurchaseOrder.company_id == current_user.company_id,
        PurchaseOrder.deleted_at.is_(None)
    ).order_by(PurchaseOrder.created_at.desc()).all()
    
    return [PurchaseOrderService(db)._format_po_response(po) for po in results]

