"""
Repository for AuditLog persistence.

Provides insert and query operations for the immutable audit trail.
"""

import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import select, func, and_, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.audit_log import AuditLog


class AuditRepository:
    """Data-access layer for audit log entries."""

    async def create(
        self,
        db: AsyncSession,
        *,
        user_id: Optional[uuid.UUID] = None,
        company_id: Optional[uuid.UUID] = None,
        action: str,
        entity_type: Optional[str] = None,
        entity_id: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> AuditLog:
        """Insert a new audit log entry."""
        entry = AuditLog(
            user_id=user_id,
            company_id=company_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.add(entry)
        await db.flush()
        return entry

    async def list_logs(
        self,
        db: AsyncSession,
        *,
        company_id: Optional[uuid.UUID] = None,
        user_id: Optional[uuid.UUID] = None,
        action: Optional[str] = None,
        entity_type: Optional[str] = None,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        skip: int = 0,
        limit: int = 50,
    ) -> List[AuditLog]:
        """Query audit logs with optional filters, ordered newest first."""
        q = select(AuditLog)

        conditions = []
        if company_id:
            conditions.append(AuditLog.company_id == company_id)
        if user_id:
            conditions.append(AuditLog.user_id == user_id)
        if action:
            conditions.append(AuditLog.action == action)
        if entity_type:
            conditions.append(AuditLog.entity_type == entity_type)
        if from_date:
            conditions.append(
                AuditLog.created_at >= datetime(from_date.year, from_date.month, from_date.day, tzinfo=timezone.utc)
            )
        if to_date:
            conditions.append(
                AuditLog.created_at <= datetime(to_date.year, to_date.month, to_date.day, 23, 59, 59, tzinfo=timezone.utc)
            )

        if conditions:
            q = q.filter(and_(*conditions))

        q = q.order_by(desc(AuditLog.created_at)).offset(skip).limit(limit)
        result = await db.execute(q)
        return list(result.scalars().all())

    async def count_logs(
        self,
        db: AsyncSession,
        *,
        company_id: Optional[uuid.UUID] = None,
    ) -> int:
        """Count total audit log entries for a company."""
        q = select(func.count(AuditLog.id))
        if company_id:
            q = q.filter(AuditLog.company_id == company_id)
        result = await db.execute(q)
        return result.scalar_one()
