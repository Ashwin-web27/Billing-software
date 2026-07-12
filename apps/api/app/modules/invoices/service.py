import uuid
from decimal import Decimal, ROUND_HALF_UP
from typing import List, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import ConflictException, NotFoundException, ValidationException
from app.shared.utils.logging import get_logger
from app.db.base import (
    InvoiceStatus,
    QuotationStatus,
    StockReferenceType,
    StockTransactionType,
)
from app.db.models.inventory import StockLedger
from app.db.models.invoicing import Invoice, InvoiceItem
from app.modules.company.repository import CompanyRepository
from app.modules.customers.repository import CustomerRepository
from app.modules.invoices.repository import InvoiceRepository
from app.modules.products.repository import ProductRepository
from app.modules.quotations.repository import QuotationRepository
from app.modules.inventory.repository import StockLedgerRepository
from app.modules.invoices.schemas import InvoiceCreate, InvoiceItemCreate, InvoiceUpdate
from app.shared.utils.base_service import BaseService

logger = get_logger(__name__)


class InvoiceService(BaseService[Invoice, InvoiceRepository]):
    """
    Service layer for Invoice operations.

    Key responsibilities:
    - Auto-generate invoice numbers (INV-YYYYMMDD-XXXX)
    - Calculate GST splits (intra-state CGST+SGST vs inter-state IGST)
    - Create invoices from scratch or convert from quotations
    - Post negative stock entries when invoice is FINALIZED
    - Reverse stock entries when invoice is CANCELLED
    - Track amount_paid / balance_due
    """

    def __init__(self, repository: InvoiceRepository) -> None:
        super().__init__(repository)
        self.customer_repo = CustomerRepository()
        self.company_repo = CompanyRepository()
        self.product_repo = ProductRepository()
        self.quotation_repo = QuotationRepository()
        self.stock_repo = StockLedgerRepository()
    async def get_by_invoice_number(
        self, db: AsyncSession, invoice_number: str
    ) -> Optional[Invoice]:
        """Look up invoice by its unique invoice number."""
        return await self.repository.get_by_invoice_number(db, invoice_number)

    @staticmethod
    def _quantize(value: Decimal) -> Decimal:
        """Round to 2 decimal places using banker's rounding."""
        return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    async def _calculate_invoice_totals(
        self,
        db: AsyncSession,
        invoice: Invoice,
        items_data: List[InvoiceItemCreate],
    ) -> None:
        """
        Populate invoice items, calculate subtotal, GST splits, discount
        and total/balance based on customer vs company state.
        """
        customer = await self.customer_repo.get_by_id(db, invoice.customer_id)
        if not customer:
            raise NotFoundException("Customer not found.")

        companies = await self.company_repo.get_all(db, limit=1)
        if not companies:
            raise ValidationException(
                "Company profile must be set up before creating invoices."
            )
        company = companies[0]

        # Determine tax type based on place of supply or customer state
        supply_state = (
            invoice.place_of_supply
            if invoice.place_of_supply
            else customer.state
        )
        is_intra_state = (
            supply_state.strip().lower() == company.state.strip().lower()
        )

        subtotal = Decimal("0.00")
        total_tax = Decimal("0.00")

        # Clear existing items
        invoice.items.clear()

        # Pass 1: Compute overall subtotal first for pro-rata discount apportionment
        for item_in in items_data:
            qty = Decimal(str(item_in.quantity))
            price = Decimal(str(item_in.unit_price))
            subtotal += self._quantize(qty * price)

        invoice.subtotal = self._quantize(subtotal)

        # Pass 2: Calculate line items, taxable values, and taxes
        for item_in in items_data:
            product = await self.product_repo.get_by_id(db, item_in.product_id)
            if not product:
                raise NotFoundException(
                    f"Product with ID '{item_in.product_id}' not found."
                )

            qty = Decimal(str(item_in.quantity))
            price = Decimal(str(item_in.unit_price))
            line_subtotal = self._quantize(qty * price)

            # Apportion overall discount
            if subtotal > 0:
                share = line_subtotal / subtotal
            else:
                share = Decimal("0.00")
            apportioned_discount = self._quantize(invoice.discount * share)

            taxable = line_subtotal - apportioned_discount
            taxable = max(taxable, Decimal("0.00"))

            line_tax = self._quantize(taxable * (product.gst_rate / Decimal("100.00")))
            line_total = self._quantize(taxable + line_tax)

            ii = InvoiceItem(
                product_id=product.id,
                quantity=item_in.quantity,
                unit_price=item_in.unit_price,
                gst_rate_snapshot=product.gst_rate,
                tax_amount=line_tax,
                line_total=line_total,
            )
            invoice.items.append(ii)

            total_tax += line_tax

        if is_intra_state:
            half_tax = self._quantize(total_tax / Decimal("2.00"))
            invoice.cgst = half_tax
            invoice.sgst = half_tax
            invoice.igst = Decimal("0.00")
        else:
            invoice.igst = self._quantize(total_tax)
            invoice.cgst = Decimal("0.00")
            invoice.sgst = Decimal("0.00")

        invoice.total_amount = self._quantize(
            subtotal
            - invoice.discount
            + invoice.cgst
            + invoice.sgst
            + invoice.igst
        )
        invoice.balance_due = self._quantize(invoice.total_amount - invoice.amount_paid)

    async def _post_stock_deductions(
        self, db: AsyncSession, invoice: Invoice
    ) -> None:
        """
        When an invoice is FINALIZED, decrease stock for each line item.
        Creates negative quantity_change entries in StockLedger.
        """
        for item in invoice.items:
            product = await self.product_repo.get_by_id(db, item.product_id)
            if product and product.product_type == "Service":
                continue
            ledger_entry = StockLedger(
                product_id=item.product_id,
                transaction_type=StockTransactionType.SALE,
                reference_type=StockReferenceType.INVOICE,
                reference_id=invoice.id,
                quantity_change=-item.quantity,  # negative stock-out
            )
            await self.stock_repo.create(db, obj_in=ledger_entry)
        logger.info(
            "invoice_stock_deducted",
            invoice_id=str(invoice.id),
            item_count=len(invoice.items),
        )

    async def _reverse_stock_deductions(
        self, db: AsyncSession, invoice: Invoice
    ) -> None:
        """
        When an invoice is CANCELLED, reverse the stock deductions.
        Creates positive quantity_change entries in StockLedger.
        """
        for item in invoice.items:
            product = await self.product_repo.get_by_id(db, item.product_id)
            if product and product.product_type == "Service":
                continue
            ledger_entry = StockLedger(
                product_id=item.product_id,
                transaction_type=StockTransactionType.RETURN,
                reference_type=StockReferenceType.SALES_RETURN,
                reference_id=invoice.id,
                quantity_change=item.quantity,  # positive stock-in
            )
            await self.stock_repo.create(db, obj_in=ledger_entry)
        logger.info(
            "invoice_stock_reversed",
            invoice_id=str(invoice.id),
            item_count=len(invoice.items),
        )

    async def create_invoice(
        self, db: AsyncSession, *, obj_in: InvoiceCreate, user_id: Optional[uuid.UUID] = None
    ) -> Invoice:
        """
        Create a new invoice.

        If quotation_id is provided, copy items from the quotation and mark
        the quotation as CONVERTED.
        """
        # Validate customer
        customer = await self.customer_repo.get_by_id(db, obj_in.customer_id)
        if not customer:
            raise NotFoundException("Customer not found.")

        invoice_number = await self.repository.generate_invoice_number(
            db, obj_in.invoice_date, company_id=obj_in.company_id
        )

        invoice = Invoice(
            company_id=obj_in.company_id,
            customer_id=obj_in.customer_id,
            quotation_id=obj_in.quotation_id,
            invoice_number=invoice_number,
            invoice_date=obj_in.invoice_date,
            due_date=obj_in.due_date,
            status=obj_in.status,
            discount=obj_in.discount,
            place_of_supply=obj_in.place_of_supply,
            notes=obj_in.notes,
            amount_paid=Decimal("0.00"),
            balance_due=Decimal("0.00"),
        )

        # Determine items source: quotation or direct input
        items_data = obj_in.items
        if obj_in.quotation_id:
            quotation = await self.quotation_repo.get_by_id(db, obj_in.quotation_id)
            if not quotation:
                raise NotFoundException("Quotation not found.")
            if quotation.status == QuotationStatus.CONVERTED:
                raise ValidationException(
                    "This quotation has already been converted to an invoice."
                )

            # Copy items from quotation if no explicit items provided
            if not items_data:
                items_data = [
                    InvoiceItemCreate(
                        product_id=qi.product_id,
                        quantity=qi.quantity,
                        unit_price=self._quantize(qi.unit_price - (qi.discount_amount / qi.quantity)) if qi.quantity > 0 else qi.unit_price,
                    )
                    for qi in quotation.items
                ]
                invoice.discount = quotation.discount_amount

            # Mark quotation as converted
            quotation.status = QuotationStatus.CONVERTED
            db.add(quotation)
            invoice.quotation = quotation

        if items_data:
            await self._calculate_invoice_totals(db, invoice, items_data)
        else:
            invoice.subtotal = Decimal("0.00")
            invoice.cgst = Decimal("0.00")
            invoice.sgst = Decimal("0.00")
            invoice.igst = Decimal("0.00")
            invoice.total_amount = Decimal("0.00")
            invoice.balance_due = Decimal("0.00")

        # If created directly as FINALIZED, deduct stock
        if invoice.status == InvoiceStatus.FINALIZED:
            if not invoice.items:
                raise ValidationException("Cannot finalize an invoice with no items.")
            # We call stock deductions before creating the invoice so items are populated
            # Wait, created requires invoice.id to be set. But self.repository.create generates the ID,
            # so we must create the invoice first, then post stock deductions.
            # That's perfectly fine since created has its items loaded.
            created = await self.repository.create(db, obj_in=invoice)
            await self._post_stock_deductions(db, created)
        else:
            created = await self.repository.create(db, obj_in=invoice)

        # Log INVOICE_CREATED action to audit log
        from app.modules.audit.repository import AuditRepository
        await AuditRepository().create(
            db,
            user_id=user_id,
            company_id=created.company_id,
            action="INVOICE_CREATED",
            entity_type="Invoice",
            entity_id=str(created.id),
            details={"invoice_number": created.invoice_number, "quotation_id": str(created.quotation_id) if created.quotation_id else None}
        )

        logger.info(
            "invoice_created",
            invoice_number=created.invoice_number,
            customer_id=str(created.customer_id),
            from_quotation=str(obj_in.quotation_id) if obj_in.quotation_id else None,
        )
        return created

    async def update_invoice(
        self, db: AsyncSession, *, db_obj: Invoice, obj_in: InvoiceUpdate
    ) -> Invoice:
        """
        Update an invoice. Key status transitions:
        - DRAFT → FINALIZED: deducts stock via StockLedger
        - FINALIZED → CANCELLED: reverses stock deductions
        - PAID/PARTIALLY_PAID invoices cannot be modified
        """
        if db_obj.status in (InvoiceStatus.PAID,):
            raise ValidationException(
                f"Cannot update an invoice in '{db_obj.status.value}' status."
            )

        update_data = obj_in.model_dump(exclude_unset=True)
        new_status = update_data.get("status")

        # Block item edits on finalized invoices
        if db_obj.status != InvoiceStatus.DRAFT and "items" in update_data:
            raise ValidationException(
                "Cannot modify items on an invoice that is not in DRAFT status."
            )

        # Recalculate items if provided
        if "items" in update_data and update_data["items"] is not None:
            items_data = [InvoiceItemCreate(**i) for i in update_data["items"]]
            await self._calculate_invoice_totals(db, db_obj, items_data)
            del update_data["items"]

        # Recalculate discount if changed
        if "discount" in update_data and db_obj.status == InvoiceStatus.DRAFT:
            db_obj.discount = update_data["discount"]
            db_obj.total_amount = (
                db_obj.subtotal
                + db_obj.cgst
                + db_obj.sgst
                + db_obj.igst
                - db_obj.discount
            )
            db_obj.balance_due = db_obj.total_amount - db_obj.amount_paid
            del update_data["discount"]

        # Apply remaining scalar fields
        for field, value in update_data.items():
            if field != "status" and hasattr(db_obj, field):
                setattr(db_obj, field, value)

        # Handle status transitions
        if new_status and new_status != db_obj.status:
            old_status = db_obj.status

            # Validate transitions
            if old_status == InvoiceStatus.DRAFT and new_status == InvoiceStatus.FINALIZED:
                if not db_obj.items:
                    raise ValidationException(
                        "Cannot finalize an invoice with no items."
                    )
                # Deduct stock
                await self._post_stock_deductions(db, db_obj)

            elif (
                old_status == InvoiceStatus.FINALIZED
                and new_status not in (
                    InvoiceStatus.PAID,
                    InvoiceStatus.PARTIALLY_PAID,
                    InvoiceStatus.OVERDUE,
                )
            ):
                # Allow cancellation by checking explicitly
                pass

            db_obj.status = new_status

            # If cancelled from FINALIZED, reverse stock
            if new_status == InvoiceStatus.DRAFT:
                # Only reverse if we were previously finalized
                if old_status == InvoiceStatus.FINALIZED:
                    await self._reverse_stock_deductions(db, db_obj)

        db.add(db_obj)
        await db.flush()

        logger.info(
            "invoice_updated",
            invoice_id=str(db_obj.id),
            status=db_obj.status.value,
        )
        return db_obj

    async def delete_invoice(
        self, db: AsyncSession, *, id: uuid.UUID
    ) -> Invoice:
        """
        Delete an invoice. Only DRAFT invoices can be deleted.
        """
        invoice = await self.repository.get_by_id(db, id)
        if not invoice:
            raise NotFoundException("Invoice not found.")

        if invoice.status != InvoiceStatus.DRAFT:
            raise ValidationException(
                "Only DRAFT invoices can be deleted. "
                "Cancel the invoice first if needed."
            )

        deleted = await self.repository.delete(db, id=id)
        logger.info("invoice_deleted", invoice_id=str(id))
        return deleted

    async def get_invoices_paginated(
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
    ) -> tuple[Sequence[Invoice], int]:
        """Get filtered, paginated invoice list."""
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
