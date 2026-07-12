import uuid
from datetime import date
from decimal import Decimal
from typing import Any, List, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import ConflictException, ValidationException, NotFoundException
from app.db.base import PoStatus, StockReferenceType, StockTransactionType
from app.db.models.inventory import PurchaseOrder, PoItem, StockLedger
from app.modules.company.repository import CompanyRepository
from app.modules.vendors.repository import VendorRepository
from app.modules.products.repository import ProductRepository
from app.modules.purchase_orders.repository import PurchaseOrderRepository
from app.modules.inventory.repository import StockLedgerRepository
from app.modules.purchase_orders.schemas import PoItemCreate, PurchaseOrderCreate, PurchaseOrderUpdate
from app.shared.utils.base_service import BaseService
from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


class PurchaseOrderService(BaseService[PurchaseOrder, PurchaseOrderRepository]):
    """
    Service class managing PurchaseOrder operations.
    Coordinating multi-item edits, automatically calculating GST splits,
    and posting RECEIVED transactions to the StockLedger.
    """

    def __init__(self, repository: PurchaseOrderRepository) -> None:
        super().__init__(repository)
        self.vendor_repo = VendorRepository()
        self.company_repo = CompanyRepository()
        self.product_repo = ProductRepository()
        self.stock_repo = StockLedgerRepository()

    async def _calculate_po_totals(
        self, db: AsyncSession, po: PurchaseOrder, items_data: List[PoItemCreate]
    ) -> None:
        """
        Populate PO items, calculate subtotal, CGST, SGST, IGST and total amount
        based on the GST tax splits of the vendor & company locations.
        """
        # Fetch Vendor & Company details for GST split resolution
        vendor = await self.vendor_repo.get_by_id(db, po.vendor_id)
        if not vendor:
            raise NotFoundException("Vendor not found.")

        # Find first company record
        companies = await self.company_repo.get_all(db, limit=1)
        if not companies:
            raise ValidationException("Company profile must be set up before creating Purchase Orders.")
        company = companies[0]

        # Resolve GST type: Intra-state vs Inter-state
        # Compare vendor state with company state
        is_intra_state = vendor.state.strip().lower() == company.state.strip().lower()

        subtotal = Decimal("0.00")
        total_tax = Decimal("0.00")

        # Clear existing items
        po.items.clear()

        for item_in in items_data:
            product = await self.product_repo.get_by_id(db, item_in.product_id)
            if not product:
                raise NotFoundException(f"Product with ID '{item_in.product_id}' not found.")

            qty = Decimal(item_in.quantity)
            price = item_in.unit_price

            line_subtotal = qty * price
            line_tax = line_subtotal * (product.gst_rate / Decimal("100.00"))
            line_total = line_subtotal + line_tax

            po_item = PoItem(
                product_id=product.id,
                quantity=item_in.quantity,
                unit_price=price,
                gst_rate_snapshot=product.gst_rate,
                tax_amount=line_tax,
                line_total=line_total,
            )
            po.items.append(po_item)

            subtotal += line_subtotal
            total_tax += line_tax

        # Apply computed totals to PO
        po.subtotal = subtotal
        if is_intra_state:
            # Intra-state split CGST & SGST
            po.cgst = total_tax / Decimal("2.00")
            po.sgst = total_tax / Decimal("2.00")
            po.igst = Decimal("0.00")
        else:
            # Inter-state is IGST
            po.igst = total_tax
            po.cgst = Decimal("0.00")
            po.sgst = Decimal("0.00")

        po.total_amount = subtotal + po.cgst + po.sgst + po.igst

    async def create_purchase_order(
        self, db: AsyncSession, *, obj_in: PurchaseOrderCreate
    ) -> PurchaseOrder:
        """
        Create a new Purchase Order, generating its sequence number and calculating line totals.
        """
        vendor = await self.vendor_repo.get_by_id(db, obj_in.vendor_id)
        if not vendor:
            raise NotFoundException("Vendor not found.")

        po_number = await self.repository.generate_po_number(
            db, obj_in.po_date, company_id=vendor.company_id
        )

        po = PurchaseOrder(
            vendor_id=obj_in.vendor_id,
            po_number=po_number,
            po_date=obj_in.po_date,
            status=PoStatus.DRAFT,
        )

        # Calculate totals and populate items list
        await self._calculate_po_totals(db, po, obj_in.items)

        logger.info("purchase_order_created", po_number=po.po_number, status=po.status.value)
        return await self.repository.create(db, obj_in=po)

    async def update_purchase_order(
        self, db: AsyncSession, *, db_obj: PurchaseOrder, obj_in: PurchaseOrderUpdate
    ) -> PurchaseOrder:
        """
        Update a Purchase Order. Prevents updates if the PO is already Received or Cancelled.
        If status transitions to RECEIVED, automatically posts items to the StockLedger.
        """
        if db_obj.status in (PoStatus.RECEIVED, PoStatus.CANCELLED):
            raise ValidationException(
                f"Cannot update Purchase Order in '{db_obj.status.value}' status."
            )

        update_data = obj_in.model_dump(exclude_unset=True)
        new_status = update_data.get("status")

        # Update items if provided
        if "items" in update_data and update_data["items"] is not None:
            await self._calculate_po_totals(db, db_obj, update_data["items"])
            del update_data["items"]

        # Update core attributes
        for field, value in update_data.items():
            if field != "status" and hasattr(db_obj, field):
                setattr(db_obj, field, value)

        # Handle status transitions
        if new_status and new_status != db_obj.status:
            # Enforce status rules
            if db_obj.status == PoStatus.DRAFT and new_status not in (PoStatus.SENT, PoStatus.RECEIVED, PoStatus.CANCELLED):
                raise ValidationException("Draft POs can only transition to Sent, Received or Cancelled.")
            
            # Change status
            db_obj.status = new_status

            # If received, write to StockLedger
            if new_status == PoStatus.RECEIVED:
                for item in db_obj.items:
                    ledger_entry = StockLedger(
                        product_id=item.product_id,
                        transaction_type=StockTransactionType.PURCHASE,
                        reference_type=StockReferenceType.PURCHASE_ORDER,
                        reference_id=db_obj.id,
                        quantity_change=item.quantity,  # positive stock-in
                    )
                    await self.stock_repo.create(db, obj_in=ledger_entry)
                logger.info("purchase_order_received_stock_posted", po_id=str(db_obj.id))

        logger.info("purchase_order_updated", po_id=str(db_obj.id), status=db_obj.status.value)
        db.add(db_obj)
        await db.flush()
        return db_obj

    async def delete_purchase_order(self, db: AsyncSession, *, id: uuid.UUID) -> PurchaseOrder:
        """
        Delete a Purchase Order. Draft/Sent POs can be deleted; Received POs cannot.
        """
        po = await self.repository.get_by_id(db, id)
        if not po:
            raise NotFoundException("Purchase Order not found.")

        if po.status == PoStatus.RECEIVED:
            raise ValidationException("Cannot delete a Received Purchase Order.")

        logger.info("purchase_order_deleted", po_id=str(id))
        deleted_po = await self.repository.delete(db, id=id)
        if not deleted_po:
            raise NotFoundException("Purchase Order not found.")
        return deleted_po

    async def get_purchase_orders_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        search: Optional[str] = None,
        vendor_id: Optional[uuid.UUID] = None,
        status: Optional[Any] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[PurchaseOrder], int]:
        """
        Get filtered, paginated Purchase Orders list.
        """
        items = await self.repository.get_paginated(
            db,
            skip=skip,
            limit=limit,
            search=search,
            vendor_id=vendor_id,
            status=status,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_paginated(db, search=search, vendor_id=vendor_id, status=status)
        return items, total
