from uuid import UUID
from fastapi import APIRouter, Depends, Response, status
from app.db.session import get_db
from app.modules.barcode.schemas import BarcodeGenerateInput
from app.modules.barcode.service import BarcodeService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/barcode",
    tags=["Barcode Printing"],
    dependencies=[require_permission("products")]
)


@router.get("/preview/{product_id}")
def get_barcode_preview(
    product_id: UUID,
    current_user: CurrentUser = None,
    db=Depends(get_db),
):
    image_bytes = BarcodeService(db).get_barcode_preview(current_user.company_id, product_id)
    return Response(content=image_bytes, media_type="image/png")


@router.post("/generate")
def generate_barcode_pdf(
    payload: BarcodeGenerateInput,
    current_user: CurrentUser = None,
    db=Depends(get_db),
):
    pdf_bytes = BarcodeService(db).generate_barcode_pdf(current_user.company_id, payload)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=barcode_labels.pdf"}
    )
