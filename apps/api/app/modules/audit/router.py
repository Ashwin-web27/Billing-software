"""
Audit log API controller.

Provides a read-only endpoint for querying the audit trail.
Only Admin users can access audit logs.
"""

import uuid
from datetime import date
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireAdmin
from app.db.session import get_db
from app.db.models.company import User
from app.modules.audit.service import AuditService

router = APIRouter()


@router.get(
    "/",
    summary="Query audit logs",
    description=(
        "Retrieve audit trail entries filtered by user, action, entity, "
        "or date range. Admin access only. Results are ordered newest-first."
    ),
)
async def list_audit_logs(
    user_id: Optional[uuid.UUID] = Query(None, description="Filter by user ID"),
    action: Optional[str] = Query(None, description="Filter by action (LOGIN, CREATE, etc.)"),
    entity_type: Optional[str] = Query(None, description="Filter by entity type (Invoice, Product, etc.)"),
    from_date: Optional[date] = Query(None, description="Start date filter"),
    to_date: Optional[date] = Query(None, description="End date filter"),
    skip: int = Query(0, ge=0, description="Pagination offset"),
    limit: int = Query(50, ge=1, le=200, description="Page size"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireAdmin),
) -> List[Dict[str, Any]]:
    svc = AuditService()
    logs = await svc.get_logs(
        db,
        company_id=current_user.company_id,
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        from_date=from_date,
        to_date=to_date,
        skip=skip,
        limit=limit,
    )
    return [
        {
            "id": str(log.id),
            "user_id": str(log.user_id) if log.user_id else None,
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "details": log.details,
            "ip_address": log.ip_address,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        }
        for log in logs
    ]
