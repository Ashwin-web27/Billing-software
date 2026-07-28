import io
import logging
from datetime import UTC, datetime
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from app.db.models.company import Company
from app.db.models.customer import Customer
from app.db.models.product import Product
from app.modules.quotations.models import Quotation
from app.modules.inventory.repository import InventoryRepository
from app.modules.invoices.models import Invoice, InvoiceItem
from app.modules.invoices.repository import InvoiceRepository
from app.modules.invoices.schemas import (
    InvoiceInput,
    InvoiceResponse,
    InvoiceItemResponse,
    InvoiceListResponse,
    PaginationMeta,
)
from app.modules.invoices.khata_service import KhataService

logger = logging.getLogger(__name__)


class InvoiceService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = InvoiceRepository(db)
        self.inventory_repository = InventoryRepository(db)

    def list_invoices(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        status_filter: str | None = None,
        search: str | None = None
    ) -> InvoiceListResponse:
        results = self.repository.list_by_company(company_id, page, limit, status_filter, search)
        total = self.repository.count_by_company(company_id, status_filter, search)

        data = [self._format_invoice_response(inv) for inv in results]
        return InvoiceListResponse(
            data=data,
            meta=PaginationMeta(page=page, limit=limit, total=total)
        )

    def get_invoice(self, company_id: UUID, invoice_id: UUID) -> InvoiceResponse:
        invoice = self.repository.get_by_company_and_id(company_id, invoice_id)
        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found or access denied."}
            )
        return self._format_invoice_response(invoice)

    def create_invoice(self, company_id: UUID, payload: InvoiceInput) -> InvoiceResponse:
        # Validate Customer
        customer = self.db.query(Customer).filter(
            Customer.id == payload.customer_id,
            Customer.company_id == company_id,
            Customer.deleted_at.is_(None)
        ).first()

        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Customer not found."}
            )

        items_data, totals = self._calculate_gst_and_totals(company_id, payload.place_of_supply, payload.items)

        invoice = self.repository.create_invoice(
            company_id=company_id,
            customer_id=payload.customer_id,
            invoice_date=payload.invoice_date,
            due_date=payload.due_date,
            place_of_supply=payload.place_of_supply,
            notes=payload.notes,
            items=items_data,
            subtotal=totals["subtotal"],
            discount=totals["discount"],
            cgst=totals["cgst"],
            sgst=totals["sgst"],
            igst=totals["igst"],
            total_amount=totals["total_amount"]
        )
        self.db.commit()

        # Reload with relationships
        invoice = self.repository.get_by_company_and_id(company_id, invoice.id)
        return self._format_invoice_response(invoice)

    def update_invoice(self, company_id: UUID, invoice_id: UUID, payload: InvoiceInput) -> InvoiceResponse:
        invoice = self.repository.get_by_company_and_id(company_id, invoice_id)
        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found."}
            )

        if invoice.status.lower() != "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Only draft invoices can be modified."}
            )

        # Validate Customer
        customer = self.db.query(Customer).filter(
            Customer.id == payload.customer_id,
            Customer.company_id == company_id,
            Customer.deleted_at.is_(None)
        ).first()

        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Customer not found."}
            )

        items_data, totals = self._calculate_gst_and_totals(company_id, payload.place_of_supply, payload.items)

        self.repository.update_invoice(
            invoice=invoice,
            customer_id=payload.customer_id,
            invoice_date=payload.invoice_date,
            due_date=payload.due_date,
            place_of_supply=payload.place_of_supply,
            notes=payload.notes,
            items=items_data,
            subtotal=totals["subtotal"],
            discount=totals["discount"],
            cgst=totals["cgst"],
            sgst=totals["sgst"],
            igst=totals["igst"],
            total_amount=totals["total_amount"]
        )
        self.db.commit()

        # Reload with relationships
        invoice = self.repository.get_by_company_and_id(company_id, invoice.id)
        return self._format_invoice_response(invoice)

    def delete_invoice(self, company_id: UUID, invoice_id: UUID) -> None:
        invoice = self.repository.get_by_company_and_id(company_id, invoice_id)
        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found."}
            )

        if invoice.status.lower() != "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Only draft invoices can be deleted."}
            )

        invoice.deleted_at = datetime.now(UTC)
        self.db.commit()

    def finalize_invoice(self, company_id: UUID, invoice_id: UUID, user_id: UUID) -> InvoiceResponse:
        # Atomic lock
        invoice = self.db.query(Invoice).filter(
            Invoice.id == invoice_id,
            Invoice.company_id == company_id,
            Invoice.deleted_at.is_(None)
        ).with_for_update().first()

        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found."}
            )

        if invoice.status.lower() != "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Invoice is already finalized."}
            )

        if not invoice.items:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot finalize an empty invoice."}
            )

        # 1. Credit Limit Validation
        customer = invoice.customer
        if customer.credit_limit > 0:
            outstanding = self.repository.get_customer_finalized_total(company_id, customer.id)
            current_outstanding = float(customer.opening_balance) + outstanding
            if current_outstanding + float(invoice.total_amount) > float(customer.credit_limit):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "CREDIT_LIMIT_EXCEEDED",
                        "message": f"Finalization blocked. Credit limit exceeded for {customer.name} (Outstanding: {current_outstanding:.2f}, Limit: {customer.credit_limit:.2f})."
                    }
                )

        # 2. Stock Availability Validation
        for item in invoice.items:
            current_stock = self.inventory_repository.get_product_stock(company_id, item.product_id)
            if current_stock < item.quantity:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "INSUFFICIENT_STOCK",
                        "message": f"Insufficient stock. Product '{item.product.name}' only has {current_stock} units available, but {item.quantity} units are required."
                    }
                )

        # 3. Generate sequential invoice number
        invoice.invoice_number = self.repository.get_next_invoice_number(company_id, invoice.invoice_date)
        invoice.status = "finalized"

        # 4. Decrease stock via Inventory ledger
        for item in invoice.items:
            self.inventory_repository.create_ledger_entry(
                company_id=company_id,
                product_id=item.product_id,
                transaction_type="SALE",
                quantity=-item.quantity,  # negative to deduct stock
                reference_id=invoice.id,
                reason=f"Sales Invoice finalization {invoice.invoice_number}",
                user_id=user_id
            )

        # 5. Create Khata debit entry
        KhataService.create_ledger_entry(
            db=self.db,
            company_id=company_id,
            customer_id=customer.id,
            entry_type="INVOICE",
            amount=invoice.total_amount,
            reference_id=invoice.id,
            description=f"Debited for invoice {invoice.invoice_number}"
        )

        # 6. E-Way Bill adapter event trigger
        threshold = 50000.00
        if invoice.total_amount > threshold:
            logger.info(f"[EWAY BILL EVENT TRIGGERED] Invoice {invoice.invoice_number} exceeds ₹{threshold}")

        self.db.commit()

        # Reload with updated values
        invoice = self.repository.get_by_company_and_id(company_id, invoice.id)
        return self._format_invoice_response(invoice)

    def convert_quotation(self, company_id: UUID, quotation_id: UUID) -> InvoiceResponse:
        quotation = self.db.query(Quotation).filter(
            Quotation.id == quotation_id,
            Quotation.company_id == company_id,
            Quotation.deleted_at.is_(None)
        ).first()

        if not quotation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Quotation not found."}
            )

        if quotation.status.lower() == "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot convert a draft quotation."}
            )

        if quotation.status.lower() == "rejected":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot convert a rejected quotation."}
            )

        if quotation.status.lower() == "expired":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot convert an expired quotation."}
            )

        # Mark quotation converted
        quotation.status = "converted"

        # Create draft invoice pre-filled from quotation details
        items_payload = [
            {
                "product_id": item.product_id,
                "quantity": float(item.quantity),
                "unit_price": float(item.unit_price),
                "discount": float(item.discount),
                "gst_rate": float(item.gst_rate),
                "tax_amount": float(item.tax_amount),
                "total": float(item.total)
            }
            for item in quotation.items
        ]

        invoice = self.repository.create_invoice(
            company_id=company_id,
            customer_id=quotation.customer_id,
            invoice_date=datetime.now(UTC),
            due_date=datetime.now(UTC),
            place_of_supply=quotation.place_of_supply,
            notes=quotation.notes,
            items=items_payload,
            subtotal=float(quotation.subtotal),
            discount=0.00,  # net discount already distributed per-item in quote copy
            cgst=float(quotation.cgst),
            sgst=float(quotation.sgst),
            igst=float(quotation.igst),
            total_amount=float(quotation.total_amount),
            quotation_id=quotation.id
        )

        self.db.commit()

        # Reload relationships
        invoice = self.repository.get_by_company_and_id(company_id, invoice.id)
        return self._format_invoice_response(invoice)

    def list_outstanding(self, company_id: UUID, page: int, limit: int) -> InvoiceListResponse:
        results = self.repository.list_outstanding_by_company(company_id, page, limit)
        total = self.repository.count_outstanding_by_company(company_id)

        data = [self._format_invoice_response(inv) for inv in results]
        return InvoiceListResponse(
            data=data,
            meta=PaginationMeta(page=page, limit=limit, total=total)
        )

    def generate_invoice_pdf(self, company_id: UUID, invoice_id: UUID) -> bytes:
        invoice = self.repository.get_by_company_and_id(company_id, invoice_id)
        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found."}
            )

        if invoice.status.lower() == "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot generate PDF for a draft invoice."}
            )

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
        
        styles = getSampleStyleSheet()
        
        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            fontSize=24,
            textColor=colors.HexColor('#2563EB'),
            spaceAfter=12
        )
        
        body_style = ParagraphStyle(
            'BodyStyle',
            parent=styles['BodyText'],
            fontSize=10,
            textColor=colors.HexColor('#475569')
        )

        bold_style = ParagraphStyle(
            'BoldStyle',
            parent=body_style,
            fontName='Helvetica-Bold'
        )

        headers_style = ParagraphStyle(
            'HeadersStyle',
            parent=body_style,
            fontName='Helvetica-Bold',
            textColor=colors.white
        )

        story = []

        # Title
        story.append(Paragraph("TAX INVOICE", title_style))
        story.append(Spacer(1, 10))

        # Panel Info
        company = self.db.query(Company).filter(Company.id == company_id).first()
        company_name = company.name if company else "Your Company"
        company_state = company.state if company else ""
        company_gst = company.gstin if company else ""
        company_address = company.address if company else ""

        customer = invoice.customer
        due_str = invoice.due_date.strftime('%Y-%m-%d')

        info_data = [
            [
                Paragraph(f"<b>From:</b><br/>{company_name}<br/>{company_address}<br/>State: {company_state}<br/>GSTIN: {company_gst}", body_style),
                Paragraph(f"<b>Invoice Number:</b> {invoice.invoice_number}<br/><b>Invoice Date:</b> {invoice.invoice_date.strftime('%Y-%m-%d')}<br/><b>Due Date:</b> {due_str}<br/><b>Status:</b> {invoice.status.upper()}", body_style)
            ],
            [
                Paragraph(f"<b>To (Customer):</b><br/>{customer.name}<br/>{customer.billing_address}<br/>State: {customer.state}<br/>GSTIN: {customer.gstin or 'N/A'}", body_style),
                Paragraph(f"<b>Notes & Terms:</b><br/>{invoice.notes or 'No terms specified.'}<br/><b>Place of Supply:</b> {invoice.place_of_supply}", body_style)
            ]
        ]
        
        info_table = Table(info_data, colWidths=[260, 260])
        info_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
            ('TOPPADDING', (0, 0), (-1, -1), 10),
        ]))
        story.append(info_table)
        story.append(Spacer(1, 20))

        # Items Table
        table_headers = [
            Paragraph("Product / Description", headers_style),
            Paragraph("HSN/SAC", headers_style),
            Paragraph("Qty", headers_style),
            Paragraph("Price", headers_style),
            Paragraph("Disc", headers_style),
            Paragraph("GST %", headers_style),
            Paragraph("GST Amt", headers_style),
            Paragraph("Total", headers_style)
        ]

        table_data = [table_headers]

        for item in invoice.items:
            table_data.append([
                Paragraph(f"{item.product.name}<br/><font color='#64748B' size='8'>SKU: {item.product.sku}</font>", body_style),
                Paragraph(item.product.hsn_sac_code or "N/A", body_style),
                Paragraph(f"{item.quantity:.2f}", body_style),
                Paragraph(f"₹{item.unit_price:.2f}", body_style),
                Paragraph(f"₹{item.discount:.2f}", body_style),
                Paragraph(f"{item.gst_rate}%", body_style),
                Paragraph(f"₹{item.tax_amount:.2f}", body_style),
                Paragraph(f"₹{item.total:.2f}", bold_style)
            ])

        items_table = Table(table_data, colWidths=[150, 60, 40, 60, 50, 45, 55, 60])
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2563EB')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            ('TOPPADDING', (0, 0), (-1, 0), 8),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 6),
            ('TOPPADDING', (0, 1), (-1, -1), 6),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
        ]))
        story.append(items_table)
        story.append(Spacer(1, 20))

        # Summary
        tax_total = float(invoice.cgst + invoice.sgst + invoice.igst)
        summary_data = [
            [Paragraph("Subtotal (Gross):", body_style), Paragraph(f"₹{invoice.subtotal:.2f}", bold_style)],
            [Paragraph("CGST:", body_style), Paragraph(f"₹{invoice.cgst:.2f}", body_style)],
            [Paragraph("SGST:", body_style), Paragraph(f"₹{invoice.sgst:.2f}", body_style)],
            [Paragraph("IGST:", body_style), Paragraph(f"₹{invoice.igst:.2f}", body_style)],
            [Paragraph("Total Tax Amount:", body_style), Paragraph(f"₹{tax_total:.2f}", body_style)],
            [Paragraph("Total Amount:", bold_style), Paragraph(f"₹{invoice.total_amount:.2f}", title_style)]
        ]
        summary_table = Table(summary_data, colWidths=[380, 140])
        summary_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'RIGHT'),
            ('RIGHTPADDING', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
        ]))
        story.append(summary_table)

        # Barcode Placeholder
        story.append(Spacer(1, 30))
        story.append(Paragraph("<b>Barcode:</b> [BARCODE PLACEHOLDER]", body_style))
        story.append(Paragraph("<b>QR Code:</b> [QR PAYMENTS PLACEHOLDER]", body_style))

        doc.build(story)
        return buffer.getvalue()

    def send_invoice(self, company_id: UUID, invoice_id: UUID, channel: str) -> None:
        invoice = self.repository.get_by_company_and_id(company_id, invoice_id)
        if not invoice:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Invoice not found."}
            )

        if invoice.status.lower() == "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot send a draft invoice."}
            )

        logger.info(f"[INVOICE SEND QUEUED] Queued sending invoice {invoice.invoice_number} via {channel}.")

    # ── PRIVATE METHODS ──

    def _format_invoice_response(self, inv: Invoice) -> InvoiceResponse:
        items = [
            InvoiceItemResponse(
                id=i.id,
                product_id=i.product_id,
                product_name=i.product.name,
                product_sku=i.product.sku,
                product_uom=i.product.unit_of_measure,
                hsn_sac_code=i.product.hsn_sac_code,
                quantity=float(i.quantity),
                unit_price=float(i.unit_price),
                discount=float(i.discount),
                gst_rate=float(i.gst_rate),
                tax_amount=float(i.tax_amount),
                total=float(i.total)
            )
            for i in inv.items
        ]

        return InvoiceResponse(
            id=inv.id,
            customer_id=inv.customer_id,
            customer_name=inv.customer.name,
            quotation_id=inv.quotation_id,
            invoice_number=inv.invoice_number,
            invoice_date=inv.invoice_date,
            due_date=inv.due_date,
            status=inv.status,
            place_of_supply=inv.place_of_supply,
            subtotal=float(inv.subtotal),
            discount=float(inv.discount),
            cgst=float(inv.cgst),
            sgst=float(inv.sgst),
            igst=float(inv.igst),
            total_amount=float(inv.total_amount),
            notes=inv.notes,
            items=items,
            created_at=inv.created_at,
            updated_at=inv.updated_at
        )

    def _calculate_gst_and_totals(self, company_id: UUID, place_of_supply: str, items_payload: list) -> tuple[list[dict], dict]:
        company = self.db.query(Company).filter(Company.id == company_id).first()
        company_state = company.state if company else "Maharashtra"

        is_intrastate = place_of_supply.strip().lower() == company_state.strip().lower()

        subtotal = 0.00
        total_tax = 0.00
        discount_total = 0.00
        items_data = []

        for p_item in items_payload:
            product = self.db.query(Product).filter(
                Product.id == p_item.product_id,
                Product.company_id == company_id,
                Product.deleted_at.is_(None)
            ).first()

            if not product:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "NOT_FOUND", "message": f"Product with ID '{p_item.product_id}' not found."}
                )

            # Enforce HSN/SAC code is mandatory on every invoice line item
            if not product.hsn_sac_code or not product.hsn_sac_code.strip():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": f"HSN/SAC code is mandatory for product '{product.name}'."}
                )

            qty = float(p_item.quantity)
            price = float(p_item.unit_price)
            disc = float(p_item.discount)

            # Subtract discount from gross value BEFORE computing GST.
            # GST must be levied on the taxable value (gross - discount), not
            # the full gross.  This is a GST compliance requirement.
            gross_val = qty * price
            taxable_val = gross_val - disc          # ← discount reduces taxable base
            tax_amt = taxable_val * (float(product.gst_rate) / 100)

            # Per-item total now includes the discount reduction so
            # that SUM(item.total) == invoice.total_amount (reconcilable).
            item_tot = taxable_val + tax_amt

            subtotal += taxable_val                 
            total_tax += tax_amt
            discount_total += disc

            items_data.append({
                "product_id": product.id,
                "quantity": qty,
                "unit_price": price,
                "discount": disc,
                "gst_rate": float(product.gst_rate),
                "tax_amount": round(tax_amt, 2),
                "total": round(item_tot, 2)
            })

        cgst = round(total_tax / 2, 2) if is_intrastate else 0.00
        sgst = round(total_tax / 2, 2) if is_intrastate else 0.00
        igst = round(total_tax, 2) if not is_intrastate else 0.00

        # Invoice total = subtotal (already net of discounts) + tax
        total_amount = subtotal + cgst + sgst + igst

        return items_data, {
            "subtotal": round(subtotal, 2),
            "discount": round(discount_total, 2),
            "cgst": cgst,
            "sgst": sgst,
            "igst": igst,
            "total_amount": round(total_amount, 2)
        }
