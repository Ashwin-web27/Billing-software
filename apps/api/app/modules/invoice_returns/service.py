from datetime import datetime, UTC
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.db.models.product import Product
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.invoice_returns.repository import InvoiceReturnRepository
from app.modules.invoice_returns.schemas import InvoiceReturnInput, InvoiceReturnResponse
from app.modules.invoice_returns.models import InvoiceReturn, InvoiceReturnItem
from app.modules.inventory.models import StockLedger
from app.modules.credit_notes.repository import CreditNoteRepository
from app.modules.credit_notes.models import CreditNote
from app.modules.khata.repository import KhataRepository

class InvoiceReturnService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = InvoiceReturnRepository(db)
        self.credit_note_repository = CreditNoteRepository(db)
        self.khata_repository = KhataRepository(db)

    def process_return(self, company_id: UUID, payload: InvoiceReturnInput) -> InvoiceReturnResponse:
        invoice = self.db.query(Invoice).filter(
            Invoice.id == payload.invoiceId,
            Invoice.company_id == company_id,
            Invoice.deleted_at.is_(None)
        ).first()

        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found."}
            )

        if invoice.status.lower() == "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot return items from a draft invoice."}
            )

        # Get existing returns for validation
        existing_returns = self.repository.list_by_invoice(company_id, invoice.id)
        returned_totals = {}
        for ret in existing_returns:
            for item in ret.items:
                returned_totals[item.product_id] = returned_totals.get(item.product_id, 0.0) + float(item.quantity)

        # Build map of items on original invoice
        invoice_items_map = {item.product_id: item for item in invoice.items}

        # Calculate values for returned items
        return_items_to_save = []
        return_subtotal = 0.0
        return_cgst = 0.0
        return_sgst = 0.0
        return_igst = 0.0
        return_total = 0.0

        for input_item in payload.items:
            product_id = input_item.productId
            qty_returned = input_item.quantity

            if product_id not in invoice_items_map:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": f"Product {product_id} is not part of this invoice."}
                )

            inv_item = invoice_items_map[product_id]
            already_returned = returned_totals.get(product_id, 0.0)

            if already_returned + qty_returned > float(inv_item.quantity):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "VALIDATION_ERROR",
                        "message": f"Return quantity ({qty_returned}) for product {inv_item.product.name} exceeds sold quantity minus already returned ({float(inv_item.quantity) - already_returned})."
                    }
                )

            # Calculate individual item return totals
            # We scale the item's financial attributes proportionally to returned quantity
            fraction = qty_returned / float(inv_item.quantity)
            item_subtotal = float(inv_item.unit_price) * qty_returned - (float(inv_item.discount) * fraction)
            item_tax = float(inv_item.tax_amount) * fraction
            item_total = item_subtotal + item_tax

            item_cgst = float(inv_item.invoice.cgst) * fraction if float(inv_item.invoice.cgst) > 0 else 0.0
            item_sgst = float(inv_item.invoice.sgst) * fraction if float(inv_item.invoice.sgst) > 0 else 0.0
            item_igst = float(inv_item.invoice.igst) * fraction if float(inv_item.invoice.igst) > 0 else 0.0

            # Cumulate return totals
            return_subtotal += item_subtotal
            return_cgst += item_cgst
            return_sgst += item_sgst
            return_igst += item_igst
            return_total += item_total

            return_items_to_save.append({
                "product_id": product_id,
                "quantity": qty_returned,
                "unit_price": float(inv_item.unit_price),
                "discount": float(inv_item.discount) * fraction,
                "gst_rate": float(inv_item.gst_rate),
                "tax_amount": item_tax,
                "total": item_total
            })

        # Generate return identifier
        return_number = self.repository.get_next_number(company_id)

        # 1. Save Return Record
        ret_record = self.repository.create(
            company_id=company_id,
            invoice_id=invoice.id,
            return_number=return_number,
            return_date=payload.returnDate,
            return_type=payload.returnType,
            subtotal=return_subtotal,
            cgst=return_cgst,
            sgst=return_sgst,
            igst=return_igst,
            total_amount=return_total,
            notes=payload.notes
        )

        # 2. Save items & Stock ledger entry
        for item_data in return_items_to_save:
            ret_item = InvoiceReturnItem(
                company_id=company_id,
                invoice_return_id=ret_record.id,
                product_id=item_data["product_id"],
                quantity=item_data["quantity"],
                unit_price=item_data["unit_price"],
                discount=item_data["discount"],
                gst_rate=item_data["gst_rate"],
                tax_amount=item_data["tax_amount"],
                total=item_data["total"]
            )
            self.db.add(ret_item)

            # Stock Ledger
            if payload.returnType == "saleable":
                ledger_entry = StockLedger(
                    company_id=company_id,
                    product_id=item_data["product_id"],
                    transaction_type="sale_return",
                    quantity_change=item_data["quantity"],
                    reference_id=ret_record.id,
                    reason=f"Saleable Return for Invoice {invoice.invoice_number or 'N/A'}"
                )
                self.db.add(ledger_entry)

                # Update product stock
                prod = self.db.query(Product).filter(Product.id == item_data["product_id"]).first()
                if prod:
                    prod.opening_stock = float(prod.opening_stock or 0.0) + item_data["quantity"]
            else:
                # Defective Return (Written off)
                ledger_entry = StockLedger(
                    company_id=company_id,
                    product_id=item_data["product_id"],
                    transaction_type="sale_return",
                    quantity_change=0.00,  # Written off
                    reference_id=ret_record.id,
                    reason=f"Defective Return (Written off) for Invoice {invoice.invoice_number or 'N/A'}"
                )
                self.db.add(ledger_entry)

        # 3. Automatically Create Credit Note
        cn_number = self.credit_note_repository.get_next_number(company_id)
        credit_note = self.credit_note_repository.create(
            company_id=company_id,
            customer_id=invoice.customer_id,
            invoice_id=invoice.id,
            invoice_return_id=ret_record.id,
            credit_note_number=cn_number,
            credit_note_date=payload.returnDate,
            type="return",
            total_amount=return_total,
            notes=f"Credit Note for Return {return_number} of Invoice {invoice.invoice_number or 'N/A'}"
        )

        # 4. Create Khata Credit Ledger entry
        self.khata_repository.create_entry(
            company_id=company_id,
            customer_id=invoice.customer_id,
            entry_type="credit_note",
            amount=-return_total,  # Credit
            entry_date=payload.returnDate,
            reference_type="credit_note",
            reference_id=credit_note.id,
            notes=f"Return Credit Note {cn_number}"
        )

        self.db.commit()
        
        # Reload with relationships
        ret_record = self.repository.get_by_id(company_id, ret_record.id)
        return InvoiceReturnResponse.model_validate(ret_record)
