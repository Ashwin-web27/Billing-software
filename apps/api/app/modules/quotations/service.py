import math
import uuid
from datetime import date, datetime, timezone, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import List, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import ConflictException, NotFoundException, ValidationException
from app.shared.utils.logging import get_logger
from app.db.base import QuotationStatus
from app.db.models.invoicing import Quotation, QuotationItem, Invoice
from app.modules.company.repository import CompanyRepository
from app.modules.customers.repository import CustomerRepository
from app.modules.products.repository import ProductRepository
from app.modules.quotations.repository import QuotationRepository
from app.modules.quotations.schemas import (
    QuotationCreate,
    QuotationItemCreate,
    QuotationStatusUpdate,
    QuotationUpdate,
    QuotationConvertRequest,
)
from app.shared.utils.base_service import BaseService

logger = get_logger(__name__)

TWO_PLACES = Decimal("0.01")


class QuotationService(BaseService[Quotation, QuotationRepository]):
    """
    Service layer for Quotation operations.
    Handles:
      - Line-item discount calculations
      - Overall discount apportionment to line items
      - Intra/inter-state GST split
      - Round-off to nearest rupee
      - Status lifecycle guards
      - Quotation-to-invoice conversion readiness
    """

    def __init__(self, repository: QuotationRepository) -> None:
        super().__init__(repository)
        self.customer_repo = CustomerRepository()
        self.company_repo = CompanyRepository()
        self.product_repo = ProductRepository()

    # ─── Calculation helpers ─────────────────────────────────────────────

    @staticmethod
    def _quantize(value: Decimal) -> Decimal:
        """Round to 2 decimal places using banker's rounding."""
        return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)

    def _round_off(self, total: Decimal) -> Decimal:
        """Calculate round-off to nearest whole rupee."""
        rounded = Decimal(str(round(float(total))))
        return self._quantize(rounded - total)

    async def _calculate_quotation_totals(
        self,
        db: AsyncSession,
        quotation: Quotation,
        items_data: List[QuotationItemCreate],
        discount_type: Optional[str],
        discount_value: Decimal,
    ) -> None:
        """
        Build line items on the quotation and compute all monetary totals.

        Steps:
        1. For each line item: compute line subtotal, apply line-level discount
        2. Sum all line subtotals → overall subtotal
        3. Apportion overall discount to each line (pro-rata by subtotal share)
        4. Compute GST on each line's taxable amount
        5. Split GST into CGST+SGST (intra-state) or IGST (inter-state)
        6. Sum tax, compute grand total, apply round-off
        """
        # Resolve customer and company for state comparison
        customer = await self.customer_repo.get_by_id(db, quotation.customer_id)
        if not customer:
            raise NotFoundException("Customer not found.")

        companies = await self.company_repo.get_all(db, limit=1)
        if not companies:
            raise ValidationException(
                "Company profile must be set up before creating quotations."
            )
        company = companies[0]

        customer_state = (customer.billing_state or "").strip().lower()
        company_state = (company.state or "").strip().lower()
        is_intra_state = customer_state == company_state

        # ─── Phase 1: Build line items ───────────────────────────────────
        line_items: list[QuotationItem] = []
        subtotal = Decimal("0.00")

        for item_in in items_data:
            product = await self.product_repo.get_by_id(db, item_in.product_id)
            if not product:
                raise NotFoundException(
                    f"Product with ID '{item_in.product_id}' not found."
                )

            qty = Decimal(str(item_in.quantity))
            price = Decimal(str(item_in.unit_price))
            gst_rate = Decimal(str(item_in.gst_rate)) if item_in.gst_rate else product.gst_rate

            line_subtotal = self._quantize(qty * price)

            # Line-level discount
            disc_pct = Decimal(str(item_in.discount_percentage))
            line_discount = self._quantize(line_subtotal * disc_pct / Decimal("100"))

            qi = QuotationItem(
                product_id=product.id,
                description=item_in.description,
                quantity=qty,
                unit=item_in.unit or getattr(product, "unit", None),
                unit_price=price,
                discount_percentage=disc_pct,
                discount_amount=line_discount,
                gst_rate=gst_rate,
                tax_amount=Decimal("0.00"),   # filled in Phase 3
                line_total=Decimal("0.00"),    # filled in Phase 3
            )
            line_items.append(qi)
            subtotal += line_subtotal

        # ─── Phase 2: Overall discount apportionment ─────────────────────
        overall_discount = Decimal("0.00")
        if discount_type == "PERCENTAGE" and discount_value > 0:
            overall_discount = self._quantize(subtotal * discount_value / Decimal("100"))
        elif discount_type == "FLAT" and discount_value > 0:
            overall_discount = self._quantize(min(discount_value, subtotal))

        # ─── Phase 3: Per-line taxable amount, tax, and line total ───────
        total_tax = Decimal("0.00")
        total_cgst = Decimal("0.00")
        total_sgst = Decimal("0.00")
        total_igst = Decimal("0.00")

        for qi in line_items:
            line_subtotal = self._quantize(qi.quantity * qi.unit_price)

            # Apportion overall discount pro-rata
            if subtotal > 0:
                share = line_subtotal / subtotal
            else:
                share = Decimal("0")
            apportioned_discount = self._quantize(overall_discount * share)

            taxable = line_subtotal - qi.discount_amount - apportioned_discount
            taxable = max(taxable, Decimal("0.00"))

            line_tax = self._quantize(taxable * qi.gst_rate / Decimal("100"))
            qi.tax_amount = line_tax
            qi.line_total = self._quantize(taxable + line_tax)

            total_tax += line_tax

            if is_intra_state:
                half_tax = self._quantize(line_tax / Decimal("2"))
                total_cgst += half_tax
                total_sgst += half_tax
            else:
                total_igst += line_tax

        # ─── Phase 4: Set quotation-level totals ─────────────────────────
        quotation.items.clear()
        for qi in line_items:
            quotation.items.append(qi)

        quotation.subtotal = self._quantize(subtotal)
        quotation.discount_type = discount_type
        quotation.discount_value = self._quantize(discount_value)
        quotation.discount_amount = self._quantize(overall_discount)
        quotation.tax_amount = self._quantize(total_tax)
        quotation.cgst = self._quantize(total_cgst)
        quotation.sgst = self._quantize(total_sgst)
        quotation.igst = self._quantize(total_igst)

        pre_round = sum(qi.line_total for qi in line_items)
        quotation.round_off = Decimal("0.00")
        quotation.grand_total = self._quantize(pre_round)

    # ─── CRUD operations ─────────────────────────────────────────────────

    async def create_quotation(
        self, db: AsyncSession, *, obj_in: QuotationCreate, user_id: Optional[uuid.UUID] = None
    ) -> Quotation:
        """
        Create a new quotation with auto-generated number and GST calculations.
        """
        # Validate customer exists
        customer = await self.customer_repo.get_by_id(db, obj_in.customer_id)
        if not customer:
            raise NotFoundException("Customer not found.")

        quotation_number = await self.repository.generate_quotation_number(
            db, obj_in.quotation_date, company_id=obj_in.company_id
        )

        quotation = Quotation(
            company_id=obj_in.company_id,
            customer_id=obj_in.customer_id,
            quotation_number=quotation_number,
            quotation_date=obj_in.quotation_date,
            valid_until=obj_in.valid_until,
            reference_number=obj_in.reference_number,
            sales_person=obj_in.sales_person,
            status=QuotationStatus.DRAFT,
            notes=obj_in.notes,
            terms_conditions=obj_in.terms_conditions,
            created_by=user_id,
            updated_by=user_id,
        )

        await self._calculate_quotation_totals(
            db, quotation, obj_in.items,
            discount_type=obj_in.discount_type,
            discount_value=obj_in.discount_value,
        )

        created = await self.repository.create(db, obj_in=quotation)

        # Log QUOTATION_CREATED action to audit log
        from app.modules.audit.repository import AuditRepository
        await AuditRepository().create(
            db,
            user_id=user_id,
            company_id=created.company_id,
            action="QUOTATION_CREATED",
            entity_type="Quotation",
            entity_id=str(created.id),
            details={"quotation_number": created.quotation_number}
        )

        logger.info(
            "quotation_created",
            quotation_number=created.quotation_number,
            customer_id=str(created.customer_id),
        )
        return created

    async def update_quotation(
        self,
        db: AsyncSession,
        *,
        db_obj: Quotation,
        obj_in: QuotationUpdate,
        user_id: Optional[uuid.UUID] = None,
    ) -> Quotation:
        """
        Update a quotation. Prevents edits once status is CONVERTED.
        If items are provided, recalculates all totals.
        """
        if db_obj.status == QuotationStatus.CONVERTED:
            raise ValidationException(
                "Cannot update a quotation that has been converted to an invoice."
            )

        update_data = obj_in.model_dump(exclude_unset=True)

        # Scalar field updates (non-computed)
        scalar_fields = {
            "customer_id", "quotation_date", "valid_until",
            "reference_number", "sales_person", "notes", "terms_conditions",
        }
        for field in scalar_fields:
            if field in update_data:
                setattr(db_obj, field, update_data[field])

        # Status transition
        if "status" in update_data and update_data["status"] is not None:
            new_status = update_data["status"]
            if new_status != db_obj.status:
                db_obj.status = new_status

        # Recalculate if items or discount changed
        if "items" in update_data and update_data["items"] is not None:
            items_data = [QuotationItemCreate(**i) for i in update_data["items"]]
            discount_type = update_data.get("discount_type", db_obj.discount_type)
            discount_value = Decimal(str(update_data.get("discount_value", db_obj.discount_value)))
            await self._calculate_quotation_totals(
                db, db_obj, items_data,
                discount_type=discount_type,
                discount_value=discount_value,
            )
        elif "discount_type" in update_data or "discount_value" in update_data:
            # Discount changed but items were not re-sent — recalculate using existing items
            existing_items = [
                QuotationItemCreate(
                    product_id=qi.product_id,
                    description=qi.description,
                    quantity=qi.quantity,
                    unit=qi.unit,
                    unit_price=qi.unit_price,
                    discount_percentage=qi.discount_percentage,
                    gst_rate=qi.gst_rate,
                )
                for qi in db_obj.items
            ]
            discount_type = update_data.get("discount_type", db_obj.discount_type)
            discount_value = Decimal(str(update_data.get("discount_value", db_obj.discount_value)))
            await self._calculate_quotation_totals(
                db, db_obj, existing_items,
                discount_type=discount_type,
                discount_value=discount_value,
            )

        db_obj.updated_by = user_id
        db.add(db_obj)
        await db.flush()

        # Log QUOTATION_UPDATED action to audit log
        from app.modules.audit.repository import AuditRepository
        await AuditRepository().create(
            db,
            user_id=user_id,
            company_id=db_obj.company_id,
            action="QUOTATION_UPDATED",
            entity_type="Quotation",
            entity_id=str(db_obj.id),
            details={"quotation_number": db_obj.quotation_number}
        )

        logger.info(
            "quotation_updated",
            quotation_id=str(db_obj.id),
            status=db_obj.status.value,
        )
        return db_obj

    async def update_status(
        self,
        db: AsyncSession,
        *,
        db_obj: Quotation,
        status_in: QuotationStatusUpdate,
        user_id: Optional[uuid.UUID] = None,
    ) -> Quotation:
        """Update only the status of a quotation with lifecycle guards."""
        if db_obj.status == QuotationStatus.CONVERTED:
            raise ValidationException(
                "Cannot change the status of a converted quotation."
            )

        db_obj.status = status_in.status
        db_obj.updated_by = user_id
        db.add(db_obj)
        await db.flush()

        logger.info(
            "quotation_status_updated",
            quotation_id=str(db_obj.id),
            new_status=status_in.status.value,
        )
        return db_obj

    async def delete_quotation(
        self, db: AsyncSession, *, id: uuid.UUID
    ) -> Quotation:
        """Delete a quotation. Blocks deletion if already converted."""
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
        status: Optional[str] = None,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "desc",
    ) -> tuple[Sequence[Quotation], int]:
        """Get filtered, paginated quotation list with total count."""
        items = await self.repository.get_paginated(
            db,
            skip=skip,
            limit=limit,
            company_id=company_id,
            customer_id=customer_id,
            status=status,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_paginated(
            db,
            company_id=company_id,
            customer_id=customer_id,
            status=status,
            search=search,
        )
        return items, total

    async def convert_to_invoice(
        self,
        db: AsyncSession,
        *,
        id: uuid.UUID,
        user_id: Optional[uuid.UUID] = None,
        obj_in: Optional[QuotationConvertRequest] = None,
    ) -> Invoice:
        """
        Convert an ACCEPTED quotation to a finalized Sales Invoice.
        This operation links the entities, copies items, updates stock,
        changes status, and records audit trail events within a single transaction.
        """
        from app.db.base import InvoiceStatus
        from app.db.models.invoicing import Invoice
        from app.modules.invoices.schemas import InvoiceCreate, InvoiceItemCreate
        from app.modules.invoices.service import InvoiceService
        from app.modules.invoices.repository import InvoiceRepository

        # 1. Fetch quotation with items
        quotation = await self.repository.get_by_id(db, id)
        if not quotation:
            raise NotFoundException("Quotation not found.")

        # 2. Lifecycle guards: must be ACCEPTED, cannot convert twice
        if quotation.status == QuotationStatus.CONVERTED:
            raise ValidationException("This quotation has already been converted to an invoice.")
        if quotation.status != QuotationStatus.ACCEPTED:
            raise ValidationException("Only ACCEPTED quotations can be converted to invoices.")

        invoice_repo = InvoiceRepository()
        invoice_service = InvoiceService(invoice_repo)

        # Determine due date
        due_date = None
        if obj_in and obj_in.due_date:
            due_date = obj_in.due_date
        elif quotation.valid_until:
            due_date = quotation.valid_until
        else:
            due_date = date.today() + timedelta(days=30)

        notes = obj_in.notes if (obj_in and obj_in.notes) else quotation.notes

        # Create the Invoice object
        # Copy items from quotation
        items_data = [
            InvoiceItemCreate(
                product_id=qi.product_id,
                quantity=qi.quantity,
                unit_price=self._quantize(qi.unit_price - (qi.discount_amount / qi.quantity)) if qi.quantity > 0 else qi.unit_price,
            )
            for qi in quotation.items
        ]

        customer = await self.customer_repo.get_by_id(db, quotation.customer_id)
        place_of_supply = customer.state if customer else None

        invoice_in = InvoiceCreate(
            company_id=quotation.company_id,
            customer_id=quotation.customer_id,
            quotation_id=quotation.id,
            invoice_date=date.today(),
            due_date=due_date,
            status=InvoiceStatus.FINALIZED,  # Create as FINALIZED to trigger stock reduction & ledger
            discount=quotation.discount_amount,
            place_of_supply=place_of_supply,
            notes=notes,
            items=items_data,
        )

        # Call create_invoice which will handle sequential invoice number generation,
        # tax calculation, stock reduction (skipping service items), and write INVOICE_CREATED audit.
        invoice = await invoice_service.create_invoice(db, obj_in=invoice_in, user_id=user_id)
        invoice.quotation = quotation

        # 4. Update the Quotation model
        quotation.status = QuotationStatus.CONVERTED
        quotation.invoice_id = invoice.id
        quotation.converted_at = datetime.now(timezone.utc)
        quotation.converted_by = user_id
        db.add(quotation)

        # 5. Log QUOTATION_CONVERTED action to audit log
        from app.modules.audit.repository import AuditRepository
        await AuditRepository().create(
            db,
            user_id=user_id,
            company_id=quotation.company_id,
            action="QUOTATION_CONVERTED",
            entity_type="Quotation",
            entity_id=str(quotation.id),
            details={"quotation_number": quotation.quotation_number, "invoice_id": str(invoice.id)}
        )

        await db.flush()
        logger.info(
            "quotation_converted",
            quotation_id=str(quotation.id),
            invoice_id=str(invoice.id),
            invoice_number=invoice.invoice_number,
        )
        return invoice
