import io
from datetime import UTC, datetime
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.db.models.company import Company
from app.db.models.customer import Customer
from app.db.models.product import Product
from app.modules.quotations.repository import QuotationRepository
from app.modules.quotations.models import Quotation, QuotationItem
from app.modules.quotations.schemas import (
    QuotationInput,
    QuotationItemInput,
    QuotationResponse,
    QuotationListResponse,
    QuotationItemResponse,
    InvoiceResponse,
    InvoiceItemResponse,
    PaginationMeta,
)

# ReportLab Imports for PDF Generation
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle


class QuotationService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = QuotationRepository(db)

    def _check_and_update_expiry(self, quotation: Quotation) -> Quotation:
        """Helper to automatically expire a quotation if its expiry date has passed."""
        if (
            quotation.status.lower() == "sent"
            and quotation.expiry_date
            and quotation.expiry_date.replace(tzinfo=None) < datetime.now(UTC).replace(tzinfo=None)
        ):
            quotation.status = "expired"
            self.db.flush()
        return quotation

    def list_quotations(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        status_filter: str | None = None,
        search: str | None = None
    ) -> QuotationListResponse:
        results = self.repository.list_by_company(company_id, page, limit, status_filter, search)
        
        # Auto-expire if needed
        for r in results:
            self._check_and_update_expiry(r)
        
        total = self.repository.count_by_company(company_id, status_filter, search)
        data = [self._format_quotation_response(r) for r in results]

        return QuotationListResponse(
            data=data,
            meta=PaginationMeta(page=page, limit=limit, total=total)
        )

    def get_quotation(self, company_id: UUID, quotation_id: UUID) -> QuotationResponse:
        quotation = self.repository.get_by_company_and_id(company_id, quotation_id)
        if not quotation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Quotation not found or access denied."}
            )
        
        self._check_and_update_expiry(quotation)
        return self._format_quotation_response(quotation)

    def create_quotation(self, company_id: UUID, payload: QuotationInput) -> QuotationResponse:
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

        # Calculate GST and Item Data
        items_data, totals = self._calculate_gst_and_totals(company_id, payload.place_of_supply, payload.items)

        quotation = self.repository.create_quotation(
            company_id=company_id,
            customer_id=payload.customer_id,
            quotation_date=payload.quotation_date,
            expiry_date=payload.expiry_date,
            place_of_supply=payload.place_of_supply,
            notes=payload.notes,
            items=items_data,
            subtotal=totals["subtotal"],
            cgst=totals["cgst"],
            sgst=totals["sgst"],
            igst=totals["igst"],
            total_amount=totals["total_amount"]
        )
        self.db.commit()

        # Reload with relationships
        quotation = self.repository.get_by_company_and_id(company_id, quotation.id)
        return self._format_quotation_response(quotation)

    def update_quotation(self, company_id: UUID, quotation_id: UUID, payload: QuotationInput) -> QuotationResponse:
        quotation = self.repository.get_by_company_and_id(company_id, quotation_id)
        if not quotation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Quotation not found."}
            )

        self._check_and_update_expiry(quotation)

        if quotation.status.lower() == "converted":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot edit a converted quotation."}
            )
        
        if quotation.status.lower() == "rejected":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot edit a rejected quotation."}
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

        # Calculate GST and Item Data
        items_data, totals = self._calculate_gst_and_totals(company_id, payload.place_of_supply, payload.items)

        quotation = self.repository.update_quotation(
            quotation=quotation,
            customer_id=payload.customer_id,
            quotation_date=payload.quotation_date,
            expiry_date=payload.expiry_date,
            place_of_supply=payload.place_of_supply,
            notes=payload.notes,
            items=items_data,
            subtotal=totals["subtotal"],
            cgst=totals["cgst"],
            sgst=totals["sgst"],
            igst=totals["igst"],
            total_amount=totals["total_amount"]
        )
        self.db.commit()

        # Reload
        quotation = self.repository.get_by_company_and_id(company_id, quotation.id)
        return self._format_quotation_response(quotation)

    def delete_quotation(self, company_id: UUID, quotation_id: UUID) -> None:
        quotation = self.repository.get_by_company_and_id(company_id, quotation_id)
        if not quotation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Quotation not found."}
            )
        self.repository.delete_quotation(quotation)
        self.db.commit()

    def send_quotation(self, company_id: UUID, quotation_id: UUID, channel: str) -> QuotationResponse:
        quotation = self.repository.get_by_company_and_id(company_id, quotation_id)
        if not quotation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Quotation not found."}
            )

        self._check_and_update_expiry(quotation)

        if quotation.status.lower() == "draft":
            quotation.status = "sent"

        # Mock adapter channel integration (Email/WhatsApp Hook)
        # Simply print or log internally, status transition is updated in DB
        self.db.commit()

        return self._format_quotation_response(quotation)

    def accept_quotation(self, company_id: UUID, quotation_id: UUID) -> QuotationResponse:
        quotation = self.repository.get_by_company_and_id(company_id, quotation_id)
        if not quotation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Quotation not found."}
            )

        self._check_and_update_expiry(quotation)

        if quotation.status.lower() == "expired":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot accept an expired quotation."}
            )

        quotation.status = "accepted"
        self.db.commit()

        return self._format_quotation_response(quotation)

    def reject_quotation(self, company_id: UUID, quotation_id: UUID) -> QuotationResponse:
        quotation = self.repository.get_by_company_and_id(company_id, quotation_id)
        if not quotation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Quotation not found."}
            )

        self._check_and_update_expiry(quotation)

        if quotation.status.lower() == "converted":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot reject a converted quotation."}
            )

        quotation.status = "rejected"
        self.db.commit()

        return self._format_quotation_response(quotation)

    def duplicate_quotation(self, company_id: UUID, quotation_id: UUID) -> QuotationResponse:
        quotation = self.repository.get_by_company_and_id(company_id, quotation_id)
        if not quotation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Quotation not found."}
            )

        # Duplicate into a new draft quotation
        next_number = self.repository.get_next_quotation_number(company_id)
        
        new_quotation = Quotation(
            company_id=company_id,
            customer_id=quotation.customer_id,
            quotation_number=next_number,
            quotation_date=datetime.now(UTC),
            expiry_date=quotation.expiry_date,
            subtotal=quotation.subtotal,
            cgst=quotation.cgst,
            sgst=quotation.sgst,
            igst=quotation.igst,
            total_amount=quotation.total_amount,
            place_of_supply=quotation.place_of_supply,
            status="draft",
            notes=quotation.notes
        )
        self.db.add(new_quotation)
        self.db.flush()

        for item in quotation.items:
            new_item = QuotationItem(
                company_id=company_id,
                quotation_id=new_quotation.id,
                product_id=item.product_id,
                quantity=item.quantity,
                unit_price=item.unit_price,
                discount=item.discount,
                gst_rate=item.gst_rate,
                tax_amount=item.tax_amount,
                total=item.total
            )
            self.db.add(new_item)

        self.db.commit()

        # Reload with relationships
        new_quotation = self.repository.get_by_company_and_id(company_id, new_quotation.id)
        return self._format_quotation_response(new_quotation)

    def convert_to_invoice(self, company_id: UUID, quotation_id: UUID) -> any:
        from app.modules.invoices.service import InvoiceService
        return InvoiceService(self.db).convert_quotation(company_id, quotation_id)

    def generate_quotation_pdf(self, company_id: UUID, quotation_id: UUID) -> bytes:
        quotation = self.repository.get_by_company_and_id(company_id, quotation_id)
        if not quotation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Quotation not found."}
            )

        self._check_and_update_expiry(quotation)

        if quotation.status.lower() == "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot generate PDF for a draft quotation."}
            )

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
        
        styles = getSampleStyleSheet()
        
        # Styles
        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            fontSize=24,
            textColor=colors.HexColor('#1E293B'),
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
        story.append(Paragraph("QUOTATION", title_style))
        story.append(Spacer(1, 10))

        # Panel info
        company = self.db.query(Company).filter(Company.id == company_id).first()
        company_name = company.name if company else "Your Company"
        company_state = company.state if company else ""
        company_gst = company.gstin if company else ""
        company_address = company.address if company else ""

        customer = quotation.customer
        expiry_str = quotation.expiry_date.strftime('%Y-%m-%d') if quotation.expiry_date else "N/A"

        info_data = [
            [
                Paragraph(f"<b>From:</b><br/>{company_name}<br/>{company_address}<br/>State: {company_state}<br/>GSTIN: {company_gst}", body_style),
                Paragraph(f"<b>Quote Number:</b> {quotation.quotation_number}<br/><b>Quote Date:</b> {quotation.quotation_date.strftime('%Y-%m-%d')}<br/><b>Expiry Date:</b> {expiry_str}<br/><b>Status:</b> {quotation.status.upper()}", body_style)
            ],
            [
                Paragraph(f"<b>To (Customer):</b><br/>{customer.name}<br/>{customer.billing_address}<br/>State: {customer.state}<br/>GSTIN: {customer.gstin or 'N/A'}", body_style),
                Paragraph(f"<b>Notes & Terms:</b><br/>{quotation.notes or 'No special terms.'}<br/><b>Place of Supply:</b> {quotation.place_of_supply}", body_style)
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

        # Items Table Header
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

        table_rows = [table_headers]

        for item in quotation.items:
            qty = float(item.quantity)
            price = float(item.unit_price)
            discount = float(item.discount)
            rate = float(item.gst_rate)
            line_sub = (qty * price) - discount
            line_gst = line_sub * (rate / 100.0)
            line_total = line_sub + line_gst

            table_rows.append([
                Paragraph(f"{item.product.name} (SKU: {item.product.sku})", body_style),
                Paragraph(item.product.hsn_sac_code, body_style),
                Paragraph(f"{qty} {item.product.unit_of_measure}", body_style),
                Paragraph(f"₹{price:.2f}", body_style),
                Paragraph(f"₹{discount:.2f}", body_style),
                Paragraph(f"{rate}%", body_style),
                Paragraph(f"₹{line_gst:.2f}", body_style),
                Paragraph(f"₹{line_total:.2f}", body_style)
            ])

        # Totals columns
        table_rows.append(["", "", "", "", "", "", Paragraph("<b>Subtotal:</b>", body_style), Paragraph(f"<b>₹{quotation.subtotal:.2f}</b>", body_style)])
        if quotation.cgst > 0 or quotation.sgst > 0:
            table_rows.append(["", "", "", "", "", "", Paragraph("<b>CGST:</b>", body_style), Paragraph(f"<b>₹{quotation.cgst:.2f}</b>", body_style)])
            table_rows.append(["", "", "", "", "", "", Paragraph("<b>SGST:</b>", body_style), Paragraph(f"<b>₹{quotation.sgst:.2f}</b>", body_style)])
        if quotation.igst > 0:
            table_rows.append(["", "", "", "", "", "", Paragraph("<b>IGST:</b>", body_style), Paragraph(f"<b>₹{quotation.igst:.2f}</b>", body_style)])
        table_rows.append(["", "", "", "", "", "", Paragraph("<b>Grand Total:</b>", body_style), Paragraph(f"<b>₹{quotation.total_amount:.2f}</b>", body_style)])

        items_table = Table(table_rows, colWidths=[150, 50, 45, 55, 45, 40, 60, 75])
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1E293B')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('ROWBACKGROUNDS', (0, 1), (-1, -len(table_rows)+1), [colors.white, colors.HexColor('#F8FAFC')]),
            ('LINEBELOW', (0, -len(table_rows)+1), (-1, -1), 1, colors.HexColor('#CBD5E1')),
            ('LINEBELOW', (0, 0), (-1, 0), 1, colors.HexColor('#1E293B')),
        ]))
        story.append(items_table)
        
        # Terms and signature line
        story.append(Spacer(1, 40))
        sig_data = [
            [Paragraph("<b>Terms & Conditions:</b><br/>1. Validity as specified above.<br/>2. Subject to final invoicing.", body_style),
             Paragraph("<br/><br/>_______________________<br/>Authorized Signatory", bold_style)]
        ]
        sig_table = Table(sig_data, colWidths=[300, 220])
        sig_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
        ]))
        story.append(sig_table)

        doc.build(story)
        pdf_bytes = buffer.getvalue()
        buffer.close()
        
        return pdf_bytes

    def _calculate_gst_and_totals(self, company_id: UUID, place_of_supply: str, items: list[QuotationItemInput]) -> tuple[list[dict], dict]:
        company = self.db.query(Company).filter(Company.id == company_id).first()
        company_state = company.state if company else ""

        items_data = []
        subtotal = 0.0
        cgst = 0.0
        sgst = 0.0
        igst = 0.0
        total_amount = 0.0

        seen_products = set()

        for item in items:
            if item.product_id in seen_products:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": f"Duplicate product ID '{item.product_id}'."}
                )
            seen_products.add(item.product_id)

            product = self.db.query(Product).filter(
                Product.id == item.product_id,
                Product.company_id == company_id,
                Product.deleted_at.is_(None)
            ).first()

            if not product:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "NOT_FOUND", "message": f"Product not found: '{item.product_id}'."}
                )

            if item.quantity <= 0 or item.unit_price <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": "Quantity and price must be greater than zero."}
                )

            # GST calculation logic
            taxable_value = (item.quantity * item.unit_price) - item.discount
            gst_rate = float(product.gst_rate)
            tax_amount = taxable_value * (gst_rate / 100.0)
            line_total = taxable_value + tax_amount

            # Accumulate totals
            subtotal += taxable_value
            total_amount += line_total

            if place_of_supply.lower() == company_state.lower():
                cgst += tax_amount / 2.0
                sgst += tax_amount / 2.0
            else:
                igst += tax_amount

            items_data.append({
                "product_id": item.product_id,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "discount": item.discount,
                "gst_rate": gst_rate,
                "tax_amount": tax_amount,
                "total": line_total
            })

        return items_data, {
            "subtotal": subtotal,
            "cgst": cgst,
            "sgst": sgst,
            "igst": igst,
            "total_amount": total_amount
        }

    def _format_quotation_response(self, quotation: Quotation) -> QuotationResponse:
        formatted_items = [
            QuotationItemResponse(
                id=item.id,
                product_id=item.product_id,
                product_name=item.product.name,
                product_sku=item.product.sku,
                product_uom=item.product.unit_of_measure,
                hsn_sac_code=item.product.hsn_sac_code,
                quantity=float(item.quantity),
                unit_price=float(item.unit_price),
                discount=float(item.discount),
                gst_rate=float(item.gst_rate),
                tax_amount=float(item.tax_amount),
                total=float(item.total)
            )
            for item in quotation.items
        ]

        return QuotationResponse(
            id=quotation.id,
            company_id=quotation.company_id,
            customer_id=quotation.customer_id,
            customer_name=quotation.customer.name,
            quotation_number=quotation.quotation_number,
            quotation_date=quotation.quotation_date,
            expiry_date=quotation.expiry_date,
            subtotal=float(quotation.subtotal),
            cgst=float(quotation.cgst),
            sgst=float(quotation.sgst),
            igst=float(quotation.igst),
            total_amount=float(quotation.total_amount),
            place_of_supply=quotation.place_of_supply,
            status=quotation.status.lower(),
            notes=quotation.notes,
            items=formatted_items,
            created_at=quotation.created_at,
            updated_at=quotation.updated_at
        )
