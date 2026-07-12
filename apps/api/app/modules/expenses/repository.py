import uuid
from datetime import date
from decimal import Decimal
from typing import Optional, Sequence

from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import ExpenseCategory, ExpenseStatus
from app.db.models.company import Expense
from app.shared.utils.base_repository import BaseRepository


class ExpenseRepository(BaseRepository[Expense]):
    """
    Repository for Expense entity operations.
    """

    def __init__(self):
        super().__init__(Expense)

    def _build_filter_query(
        self,
        company_id: uuid.UUID,
        search: Optional[str] = None,
        date_from: Optional[date] = None,
        date_to: Optional[date] = None,
        vendor_id: Optional[uuid.UUID] = None,
        category: Optional[ExpenseCategory] = None,
        status: Optional[ExpenseStatus] = None,
        min_amount: Optional[Decimal] = None,
        max_amount: Optional[Decimal] = None,
    ):
        """
        Builds the base query with all filters applied.
        """
        query = select(self.model).filter(self.model.company_id == company_id)

        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                or_(
                    self.model.description.ilike(search_pattern),
                    self.model.reference_number.ilike(search_pattern),
                )
            )

        if date_from:
            query = query.filter(self.model.expense_date >= date_from)
        if date_to:
            query = query.filter(self.model.expense_date <= date_to)

        if vendor_id:
            query = query.filter(self.model.vendor_id == vendor_id)

        if category:
            query = query.filter(self.model.category == category)

        if status:
            query = query.filter(self.model.status == status)

        if min_amount is not None:
            query = query.filter(self.model.amount >= min_amount)
        if max_amount is not None:
            query = query.filter(self.model.amount <= max_amount)

        return query

    async def get_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        skip: int = 0,
        limit: int = 20,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
        date_from: Optional[date] = None,
        date_to: Optional[date] = None,
        vendor_id: Optional[uuid.UUID] = None,
        category: Optional[ExpenseCategory] = None,
        status: Optional[ExpenseStatus] = None,
        min_amount: Optional[Decimal] = None,
        max_amount: Optional[Decimal] = None,
    ) -> Sequence[Expense]:
        """
        Get paginated expenses under a company with various filters and sorting.
        """
        query = self._build_filter_query(
            company_id=company_id,
            search=search,
            date_from=date_from,
            date_to=date_to,
            vendor_id=vendor_id,
            category=category,
            status=status,
            min_amount=min_amount,
            max_amount=max_amount,
        )

        if sort_by and hasattr(self.model, sort_by):
            sort_col = getattr(self.model, sort_by)
            if sort_order == "desc":
                query = query.order_by(sort_col.desc())
            else:
                query = query.order_by(sort_col.asc())
        else:
            query = query.order_by(self.model.expense_date.desc())

        result = await db.execute(query.offset(skip).limit(limit))
        return result.scalars().all()

    async def count_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        search: Optional[str] = None,
        date_from: Optional[date] = None,
        date_to: Optional[date] = None,
        vendor_id: Optional[uuid.UUID] = None,
        category: Optional[ExpenseCategory] = None,
        status: Optional[ExpenseStatus] = None,
        min_amount: Optional[Decimal] = None,
        max_amount: Optional[Decimal] = None,
    ) -> int:
        """
        Count total expenses under a company matching filters.
        """
        base_query = self._build_filter_query(
            company_id=company_id,
            search=search,
            date_from=date_from,
            date_to=date_to,
            vendor_id=vendor_id,
            category=category,
            status=status,
            min_amount=min_amount,
            max_amount=max_amount,
        )
        # Select count
        count_query = select(func.count()).select_from(base_query.subquery())
        result = await db.execute(count_query)
        return result.scalar() or 0
