"""
Audit logging service.

Provides a single ``log_action`` method that can be called from any
controller, middleware, or service to record an audit event. The write
is performed asynchronously and failures are logged but never propagated
to the caller.
"""

import uuid
from typing import Any, Dict, Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.logging import get_logger
from app.modules.audit.repository import AuditRepository

logger = get_logger(__name__)


class AuditService:
    """
    Service for recording audit events.

    Supported actions (by convention):
        LOGIN, LOGOUT, CREATE, UPDATE, DELETE,
        INVOICE_FINALIZED, PAYMENT_RECEIVED,
        PURCHASE_ORDER_RECEIVED, STOCK_ADJUSTMENT
    """

    def __init__(self) -> None:
        self.repo = AuditRepository()

    async def log_action(
        self,
        db: AsyncSession,
        *,
        action: str,
        user_id: Optional[uuid.UUID] = None,
        company_id: Optional[uuid.UUID] = None,
        entity_type: Optional[str] = None,
        entity_id: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> None:
        """
        Record an audit event.

        This method never raises — all exceptions are caught and logged
        so that audit failures do not break business workflows.
        """
        try:
            await self.repo.create(
                db,
                user_id=user_id,
                company_id=company_id,
                action=action,
                entity_type=entity_type,
                entity_id=str(entity_id) if entity_id else None,
                details=details,
                ip_address=ip_address,
                user_agent=user_agent,
            )
            await db.commit()
            logger.info(
                "audit_logged",
                action=action,
                entity_type=entity_type,
                entity_id=str(entity_id) if entity_id else None,
            )
        except Exception:
            logger.exception("audit_log_failed", action=action)

    async def get_logs(
        self,
        db: AsyncSession,
        **filters: Any,
    ):
        """Retrieve audit log entries with optional filters."""
        return await self.repo.list_logs(db, **filters)
