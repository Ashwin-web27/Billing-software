"""
File upload service with validation.

Supports categorised uploads (expense receipts, company logos, invoice
attachments, product images) with validation for file size, extension,
and content type.

Files are stored on the local filesystem under the configured ``UPLOAD_DIR``.
The service is designed so that a cloud storage backend (S3, GCS) can be
swapped in later by implementing the same interface.
"""

import os
import uuid
from pathlib import Path
from typing import Optional

from app.config import get_settings
from app.shared.utils.logging import get_logger

logger = get_logger(__name__)

# Allowed categories and their permitted content types
CATEGORY_CONTENT_TYPES = {
    "expense_receipts": {"image/jpeg", "image/png", "image/webp", "application/pdf"},
    "company_logo": {"image/jpeg", "image/png", "image/webp", "image/gif"},
    "dark_logo": {"image/jpeg", "image/png", "image/webp", "image/gif"},
    "light_logo": {"image/jpeg", "image/png", "image/webp", "image/gif"},
    "favicon": {"image/jpeg", "image/png", "image/webp", "image/gif", "image/x-icon", "image/vnd.microsoft.icon"},
    "signature": {"image/jpeg", "image/png", "image/webp"},
    "company_seal": {"image/jpeg", "image/png", "image/webp"},
    "qr_code": {"image/jpeg", "image/png", "image/webp"},
    "invoice_attachments": {"application/pdf", "image/jpeg", "image/png"},
    "product_images": {"image/jpeg", "image/png", "image/webp", "image/gif"},
}


class FileUploadService:
    """Validated file upload handler."""

    def __init__(self) -> None:
        self._settings = get_settings()

    def _validate(
        self,
        *,
        filename: str,
        content_type: str,
        size: int,
        category: str,
    ) -> Optional[str]:
        """
        Validate the upload. Returns an error message or None on success.
        """
        # Category check
        if category not in CATEGORY_CONTENT_TYPES:
            return f"Invalid upload category: {category}"

        # Extension check
        ext = Path(filename).suffix.lower()
        if ext not in self._settings.ALLOWED_UPLOAD_EXTENSIONS:
            return f"File extension '{ext}' is not allowed."

        # Content type check
        allowed_types = CATEGORY_CONTENT_TYPES[category]
        if content_type not in allowed_types:
            return (
                f"Content type '{content_type}' is not allowed for "
                f"category '{category}'."
            )

        # Size check
        max_bytes = self._settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        if size > max_bytes:
            return (
                f"File size ({size} bytes) exceeds the maximum "
                f"of {self._settings.MAX_UPLOAD_SIZE_MB} MB."
            )

        return None

    async def save_file(
        self,
        *,
        filename: str,
        content: bytes,
        content_type: str,
        category: str,
    ) -> dict:
        """
        Validate and save an uploaded file.

        Returns a dict with file_id, stored path, and metadata.
        Raises ValueError on validation failure.
        """
        error = self._validate(
            filename=filename,
            content_type=content_type,
            size=len(content),
            category=category,
        )
        if error:
            raise ValueError(error)

        file_id = str(uuid.uuid4())
        ext = Path(filename).suffix.lower()
        stored_name = f"{file_id}{ext}"

        category_dir = Path(self._settings.UPLOAD_DIR) / category
        category_dir.mkdir(parents=True, exist_ok=True)

        file_path = category_dir / stored_name

        # Write file asynchronously-safe (small files, so sync write is fine)
        file_path.write_bytes(content)

        logger.info(
            "file_uploaded",
            file_id=file_id,
            category=category,
            original_name=filename,
            size_bytes=len(content),
        )

        return {
            "file_id": file_id,
            "filename": stored_name,
            "original_name": filename,
            "category": category,
            "content_type": content_type,
            "size_bytes": len(content),
            "path": str(file_path),
        }

    def get_file_path(self, category: str, filename: str) -> Optional[str]:
        """
        Resolve the full path for a stored file.

        Returns None if the file does not exist.
        """
        file_path = Path(self._settings.UPLOAD_DIR) / category / filename
        if file_path.exists():
            return str(file_path)
        return None

    def delete_file(self, category: str, filename: str) -> bool:
        """Delete an uploaded file. Returns True on success."""
        file_path = Path(self._settings.UPLOAD_DIR) / category / filename
        try:
            if file_path.exists():
                file_path.unlink()
                logger.info("file_deleted", category=category, filename=filename)
                return True
            return False
        except Exception:
            logger.exception("file_delete_failed", filename=filename)
            return False
