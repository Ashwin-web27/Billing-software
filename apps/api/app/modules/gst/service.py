import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any, Optional, Sequence, Tuple

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import ConflictException, NotFoundException, ValidationException
from app.shared.utils.logging import get_logger
from app.db.models.tax_configuration import TaxConfiguration
from app.db.models.inventory import Product, PoItem
from app.db.models.invoicing import InvoiceItem, QuotationItem, Invoice
from app.modules.gst.repository import TaxConfigurationRepository
from app.modules.gst.schemas import TaxConfigurationCreate, TaxConfigurationUpdate
from app.shared.utils.base_service import BaseService

logger = get_logger(__name__)


class TaxConfigurationService(BaseService[TaxConfiguration, TaxConfigurationRepository]):
    """
    Service layer for TaxConfiguration operations.
    Enforces uniqueness, reordering, active rate validation, and delete guards.
    """

    def __init__(self, repository: TaxConfigurationRepository) -> None:
        super().__init__(repository)

    async def get_taxes_paginated(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        skip: int = 0,
        limit: int = 100,
        search: Optional[str] = None,
        status: Optional[str] = None,
        is_default: Optional[bool] = None,
        sort_by: str = "display_order",
        sort_order: str = "asc",
    ) -> Tuple[Sequence[TaxConfiguration], int]:
        """
        List tax configurations for a company with pagination, search, filters, and sorting.
        """
        query = select(self.repository.model).filter(
            self.repository.model.company_id == company_id
        )

        if search:
            search_pattern = f"%{search}%"
            try:
                search_pct = Decimal(search)
                query = query.filter(
                    (self.repository.model.tax_name.ilike(search_pattern))
                    | (self.repository.model.tax_percentage == search_pct)
                )
            except Exception:
                query = query.filter(
                    self.repository.model.tax_name.ilike(search_pattern)
                )

        if status:
            query = query.filter(self.repository.model.status == status)

        if is_default is not None:
            query = query.filter(self.repository.model.is_default == is_default)

        # Ordering
        sort_col = getattr(self.repository.model, sort_by, self.repository.model.display_order)
        if sort_order == "desc":
            query = query.order_by(sort_col.desc())
        else:
            query = query.order_by(sort_col.asc())

        # Count total
        count_stmt = select(func.count()).select_from(query.subquery())
        total_count = (await db.execute(count_stmt)).scalar() or 0

        # Execute query
        query = query.offset(skip).limit(limit)
        results = (await db.execute(query)).scalars().all()

        return results, total_count

    async def get_active_taxes(self, db: AsyncSession, company_id: uuid.UUID) -> Sequence[TaxConfiguration]:
        """
        Get all active tax configurations for a company.
        """
        query = (
            select(self.repository.model)
            .filter(
                self.repository.model.company_id == company_id,
                self.repository.model.status == "Active"
            )
            .order_by(self.repository.model.display_order.asc())
        )
        return (await db.execute(query)).scalars().all()

    async def create_tax(
        self, db: AsyncSession, company_id: uuid.UUID, obj_in: TaxConfigurationCreate, user_id: uuid.UUID
    ) -> TaxConfiguration:
        """
        Create a new tax configuration. Enforces unique name and defaults.
        """
        # Validate unique tax name for company
        existing = await self.repository.get_by_name(db, company_id, obj_in.tax_name)
        if existing:
            raise ConflictException(f"Tax rate with name '{obj_in.tax_name}' already exists.")

        # If is_default is True, reset all other defaults in the company
        if obj_in.is_default:
            await self.repository.reset_defaults(db, company_id)

        # Create model
        db_obj = self.repository.model(
            company_id=company_id,
            created_by=user_id,
            updated_by=user_id,
            **obj_in.model_dump()
        )
        return await self.repository.create(db, obj_in=db_obj)

    async def update_tax(
        self, db: AsyncSession, company_id: uuid.UUID, id: uuid.UUID, obj_in: TaxConfigurationUpdate, user_id: uuid.UUID
    ) -> TaxConfiguration:
        """
        Update an existing tax configuration.
        """
        db_obj = await self.repository.get_by_id(db, id)
        if not db_obj or db_obj.company_id != company_id:
            raise NotFoundException("Tax configuration not found.")

        update_data = obj_in.model_dump(exclude_unset=True)

        if "tax_name" in update_data and update_data["tax_name"] != db_obj.tax_name:
            existing = await self.repository.get_by_name(db, company_id, update_data["tax_name"])
            if existing:
                raise ConflictException(f"Tax rate with name '{update_data['tax_name']}' already exists.")

        # If we are changing default setting
        if update_data.get("is_default"):
            await self.repository.reset_defaults(db, company_id)

        # If we deactivate a tax, verify it is not the only default
        if update_data.get("status") == "Inactive" and db_obj.is_default and not update_data.get("is_default", False):
            raise ValidationException("Cannot deactivate the default tax configuration. Please mark another tax as default first.")

        update_data["updated_by"] = user_id
        update_data["updated_at"] = datetime.utcnow()

        return await self.repository.update(db, db_obj=db_obj, obj_in=update_data)

    async def delete_tax(self, db: AsyncSession, company_id: uuid.UUID, id: uuid.UUID) -> TaxConfiguration:
        """
        Deletes a tax configuration. Enforces that the tax rate is not in use by products or transactions.
        """
        db_obj = await self.repository.get_by_id(db, id)
        if not db_obj or db_obj.company_id != company_id:
            raise NotFoundException("Tax configuration not found.")

        # 1. Check if the percentage is used by any product in the company
        prod_stmt = select(Product).filter(
            Product.company_id == company_id, Product.gst_rate == db_obj.tax_percentage
        )
        if (await db.execute(prod_stmt)).scalars().first():
            raise ValidationException("Cannot delete tax configuration because its percentage is currently in use by one or more products.")

        # 2. Check if the percentage is used by any invoice items for this company
        inv_stmt = (
            select(InvoiceItem)
            .join(Invoice)
            .filter(
                Invoice.company_id == company_id,
                InvoiceItem.gst_rate_snapshot == db_obj.tax_percentage,
            )
        )
        if (await db.execute(inv_stmt)).scalars().first():
            raise ValidationException("Cannot delete tax configuration because its percentage is in use by finalized/draft invoices.")

        # 3. Check if in use by any purchase order items
        po_stmt = (
            select(PoItem)
            .join(Product)
            .filter(
                Product.company_id == company_id,
                PoItem.gst_rate_snapshot == db_obj.tax_percentage,
            )
        )
        if (await db.execute(po_stmt)).scalars().first():
            raise ValidationException("Cannot delete tax configuration because its percentage is in use by purchase orders.")

        # 4. Check if in use by any quotation items
        q_stmt = (
            select(QuotationItem)
            .join(Product)
            .filter(
                Product.company_id == company_id,
                QuotationItem.gst_rate == db_obj.tax_percentage,
            )
        )
        if (await db.execute(q_stmt)).scalars().first():
            raise ValidationException("Cannot delete tax configuration because its percentage is in use by quotations.")

        # Safe to delete
        return await self.repository.delete(db, id=id)

    async def seed_default_taxes(self, db: AsyncSession, company_id: uuid.UUID, user_id: Optional[uuid.UUID] = None) -> None:
        """
        Seeds default GST values for a newly registered company.
        """
        default_rates = [
            ("GST Exempt", "GST", Decimal("0.00"), True, "GST Exempt (0%)", 1),
            ("GST 5%", "GST", Decimal("5.00"), False, "GST 5%", 2),
            ("GST 12%", "GST", Decimal("12.00"), False, "GST 12%", 3),
            ("GST 18%", "GST", Decimal("18.00"), False, "GST 18%", 4),
            ("GST 28%", "GST", Decimal("28.00"), False, "GST 28%", 5),
        ]
        for name, t_type, pct, is_def, desc, order in default_rates:
            existing = await self.repository.get_by_name(db, company_id, name)
            if not existing:
                db_obj = self.repository.model(
                    company_id=company_id,
                    tax_name=name,
                    tax_type=t_type,
                    tax_percentage=pct,
                    is_default=is_def,
                    description=desc,
                    display_order=order,
                    created_by=user_id,
                    updated_by=user_id
                )
                await self.repository.create(db, obj_in=db_obj)
