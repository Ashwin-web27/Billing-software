import uuid
from datetime import date
from decimal import Decimal
from typing import Any, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import ValidationException
from app.db.base import ExpenseCategory, ExpenseStatus
from app.db.models.company import Expense
from app.modules.expenses.repository import ExpenseRepository
from app.modules.expenses.schemas import ExpenseCreate, ExpenseUpdate
from app.shared.utils.base_service import BaseService
from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


class ExpenseService(BaseService[Expense, ExpenseRepository]):
    """
    Service class managing Expense operations.
    Enforces non-negative values and pagination filters.
    """

    def __init__(self, repository: ExpenseRepository) -> None:
        super().__init__(repository)

    async def create_expense(
        self, db: AsyncSession, *, obj_in: ExpenseCreate
    ) -> Expense:
        """
        Create a new expense record.
        """
        if obj_in.amount < 0:
            raise ValidationException("Expense amount cannot be negative.")
        if obj_in.gst_amount < 0:
            raise ValidationException("GST amount cannot be negative.")

        expense = Expense(
            company_id=obj_in.company_id,
            vendor_id=obj_in.vendor_id,
            category=obj_in.category,
            description=obj_in.description,
            amount=obj_in.amount,
            gst_amount=obj_in.gst_amount,
            expense_date=obj_in.expense_date,
            status=obj_in.status,
            reference_number=obj_in.reference_number,
            receipt_url=obj_in.receipt_url,
        )

        logger.info(
            "expense_created",
            category=expense.category.value,
            amount=float(expense.amount),
            company_id=str(expense.company_id),
        )
        return await self.repository.create(db, obj_in=expense)

    async def update_expense(
        self, db: AsyncSession, *, db_obj: Expense, obj_in: ExpenseUpdate
    ) -> Expense:
        """
        Update an existing expense record.
        """
        update_data = obj_in.model_dump(exclude_unset=True)

        if "amount" in update_data and update_data["amount"] is not None:
            if update_data["amount"] < 0:
                raise ValidationException("Expense amount cannot be negative.")

        if "gst_amount" in update_data and update_data["gst_amount"] is not None:
            if update_data["gst_amount"] < 0:
                raise ValidationException("GST amount cannot be negative.")

        logger.info("expense_updated", expense_id=str(db_obj.id))
        return await self.repository.update(db, db_obj=db_obj, obj_in=update_data)

    async def get_expenses_paginated(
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
    ) -> tuple[Sequence[Expense], int]:
        """
        Retrieve a filtered, paginated list of expenses.
        """
        items = await self.repository.get_paginated(
            db,
            company_id=company_id,
            skip=skip,
            limit=limit,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
            date_from=date_from,
            date_to=date_to,
            vendor_id=vendor_id,
            category=category,
            status=status,
            min_amount=min_amount,
            max_amount=max_amount,
        )
        total = await self.repository.count_paginated(
            db,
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
        return items, total
