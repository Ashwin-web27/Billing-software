"""
Upload API controller.

Provides endpoints for uploading and retrieving files in supported categories.
"""

from fastapi import APIRouter, Depends, File, UploadFile, Path as PathParam
from fastapi.responses import FileResponse

from app.auth.dependencies import RequireStaff
from app.core.exceptions import NotFoundException, ValidationException
from app.models.company import User
from app.utils.file_upload_service import FileUploadService

router = APIRouter()


@router.post(
    "/{category}",
    summary="Upload a file",
    description=(
        "Upload a file to a specific category: expense_receipts, company_logo, "
        "invoice_attachments, or product_images. Validates size, extension, "
        "and content type."
    ),
)
async def upload_file(
    category: str = PathParam(..., description="Upload category"),
    file: UploadFile = File(...),
    current_user: User = Depends(RequireStaff),
) -> dict:
    svc = FileUploadService()
    content = await file.read()
    try:
        result = await svc.save_file(
            filename=file.filename or "unknown",
            content=content,
            content_type=file.content_type or "application/octet-stream",
            category=category,
        )
    except ValueError as e:
        raise ValidationException(detail=str(e))
    return result


@router.get(
    "/{category}/{filename}",
    summary="Retrieve an uploaded file",
    description="Download a previously uploaded file by category and filename.",
)
async def get_uploaded_file(
    category: str = PathParam(..., description="Upload category"),
    filename: str = PathParam(..., description="Stored filename"),
    current_user: User = Depends(RequireStaff),
) -> FileResponse:
    svc = FileUploadService()
    path = svc.get_file_path(category, filename)
    if not path:
        raise NotFoundException(detail="File not found.")
    return FileResponse(path)
