import uuid
from decimal import Decimal
from typing import List, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictException, NotFoundException, ValidationException
from app.core.logging import get_logger
from app.db.base import QuotationStatus
from app.models.invoicing import Quotation, QuotationItem
from app.repositories.company import CompanyRepository
from app.repositories.customer_repository import CustomerRepository
from app.repositories.product_repository import ProductRepository
from app.repositories.quotation_repository import QuotationRepository
from app.schemas.quotation import QuotationCreate, QuotationItemCreate, QuotationUpdate
from app.services.base import BaseService

logger = get_logger(__name__)


class QuotationService(BaseService[Quotation, QuotationRepository]):
    """
    Service layer for Quotation operations.
    Handles GST split calculations, item management, and status lifecycle.
    """

    def __init__(self, repository: QuotationRepository) -> None:
        super().__init__(repository)
        self.customer_repo = CustomerRepository()
        self.company_repo = CompanyRepository()
        self.product_repo = ProductRepository()

    async def _calculate_quotation_totals(
        self,
        db: AsyncSession,
        quotation: Quotation,
        items_data: List[QuotationItemCreate],
    ) -> None:
        """
        Populate quotation items, calculate subtotal, GST splits, discount
        and total amount based on customer vs company state.
        """
        customer = await self.customer_repo.get_by_id(db, quotation.customer_id)
        if not customer:
            raise NotFoundException("Customer not found.")

        companies = await self.company_repo.get_all(db, limit=1)
        if not companies:
            raise ValidationException(
                "Company profile must be set up before creating quotations."
            )
        company = companies[0]

        is_intra_state = (
            customer.state.strip().lower() == company.state.strip().lower()
        )

        subtotal = Decimal("0.00")
        total_tax = Decimal("0.00")

        # Clear existing items
        quotation.items.clear()

        for item_in in items_data:
            product = await self.product_repo.get_by_id(db, item_in.product_id)
            if not product:
                raise NotFoundException(
                    f"Product with ID '{item_in.product_id}' not found."
                )

            qty = Decimal(str(item_in.quantity))
            price = Decimal(str(item_in.unit_price))

            line_subtotal = qty * price
            line_tax = line_subtotal * (product.gst_rate / Decimal("100.00"))
            line_total = line_subtotal + line_tax

            qi = QuotationItem(
                product_id=product.id,
                quantity=item_in.quantity,
                unit_price=item_in.unit_price,
                gst_rate_snapshot=product.gst_rate,
                tax_amount=line_tax,
                line_total=line_total,
            )
            quotation.items.append(qi)

            subtotal += line_subtotal
            total_tax += line_tax

        quotation.subtotal = subtotal

        if is_intra_state:
            quotation.cgst = total_tax / Decimal("2.00")
            quotation.sgst = total_tax / Decimal("2.00")
            quotation.igst = Decimal("0.00")
        else:
            quotation.igst = total_tax
            quotation.cgst = Decimal("0.00")
            quotation.sgst = Decimal("0.00")

        quotation.total_amount = (
            subtotal
            + quotation.cgst
            + quotation.sgst
            + quotation.igst
            - quotation.discount
        )

    async def create_quotation(
        self, db: AsyncSession, *, obj_in: QuotationCreate
    ) -> Quotation:
        """
        Create a new quotation with auto-generated quote number and GST calculations.
        """
        # Validate customer exists
        customer = await self.customer_repo.get_by_id(db, obj_in.customer_id)
        if not customer:
            raise NotFoundException("Customer not found.")

        quote_number = await self.repository.generate_quote_number(
            db, obj_in.quote_date, company_id=obj_in.company_id
        )

        quotation = Quotation(
            company_id=obj_in.company_id,
            customer_id=obj_in.customer_id,
            quote_number=quote_number,
            quote_date=obj_in.quote_date,
            valid_until=obj_in.valid_until,
            status=QuotationStatus.DRAFT,
            discount=obj_in.discount,
            notes=obj_in.notes,
        )

        if obj_in.items:
            await self._calculate_quotation_totals(db, quotation, obj_in.items)
        else:
            quotation.subtotal = Decimal("0.00")
            quotation.cgst = Decimal("0.00")
            quotation.sgst = Decimal("0.00")
            quotation.igst = Decimal("0.00")
            quotation.total_amount = Decimal("0.00")

        created = await self.repository.create(db, obj_in=quotation)
        logger.info(
            "quotation_created",
            quote_number=created.quote_number,
            customer_id=str(created.customer_id),
        )
        return created

    async def update_quotation(
        self, db: AsyncSession, *, db_obj: Quotation, obj_in: QuotationUpdate
    ) -> Quotation:
        """
        Update a quotation. Prevents edits once status is CONVERTED.
        """
        if db_obj.status == QuotationStatus.CONVERTED:
            raise ValidationException(
                "Cannot update a quotation that has been converted to an invoice."
            )

        update_data = obj_in.model_dump(exclude_unset=True)
        new_status = update_data.get("status")

        # Recalculate items if provided
        if "items" in update_data and update_data["items"] is not None:
            items_data = [QuotationItemCreate(**i) for i in update_data["items"]]
            await self._calculate_quotation_totals(db, db_obj, items_data)
            del update_data["items"]

        # Recalculate discount if changed
        if "discount" in update_data:
            db_obj.discount = update_data["discount"]
            db_obj.total_amount = (
                db_obj.subtotal
                + db_obj.cgst
                + db_obj.sgst
                + db_obj.igst
                - db_obj.discount
            )
            del update_data["discount"]

        # Apply remaining scalar fields
        for field, value in update_data.items():
            if field != "status" and hasattr(db_obj, field):
                setattr(db_obj, field, value)

        # Status transition
        if new_status and new_status != db_obj.status:
            db_obj.status = new_status

        db.add(db_obj)
        await db.flush()

        logger.info(
            "quotation_updated",
            quotation_id=str(db_obj.id),
            status=db_obj.status.value,
        )
        return db_obj

    async def delete_quotation(
        self, db: AsyncSession, *, id: uuid.UUID
    ) -> Quotation:
        """
        Delete a quotation. Blocks deletion if already converted.
        """
        quotation = await self.repository.get_by_id(db, id)
        if not quotation:
            raise NotFoundException("Quotation not found.")

        if quotation.status == QuotationStatus.CONVERTED:
            raise ValidationException(
                "Cannot delete a quotation that has been converted to an invoice."
            )

        deleted = await self.repository.delete(db, id=id)
        logger.info("quotation_deleted", quotation_id=str(id))
        return deleted

    async def get_quotations_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        company_id: Optional[uuid.UUID] = None,
        customer_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[Quotation], int]:
        """Get filtered, paginated quotation list."""
        items = await self.repository.get_paginated(
            db,
            skip=skip,
            limit=limit,
            company_id=company_id,
            customer_id=customer_id,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_paginated(
            db,
            company_id=company_id,
            customer_id=customer_id,
            search=search,
        )
        return items, total
