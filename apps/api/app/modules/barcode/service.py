import io
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy import select

from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

from app.db.models.product import Product
from app.shared.utils.barcode_generator import generate_barcode_png
from app.modules.barcode.schemas import BarcodeGenerateInput


class BarcodeService:
    def __init__(self, db):
        self.db = db

    def get_barcode_preview(self, company_id: UUID, product_id: UUID) -> bytes:
        product = self.db.get(Product, product_id)
        if not product or product.company_id != company_id or product.deleted_at is not None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Product not found."}
            )
        barcode_text = product.barcode or product.sku
        return generate_barcode_png(barcode_text)

    def generate_barcode_pdf(self, company_id: UUID, payload: BarcodeGenerateInput) -> bytes:
        # Load all product details
        product_ids = [item.product_id for item in payload.items]
        stmt = select(Product).where(
            Product.company_id == company_id,
            Product.id.in_(product_ids),
            Product.deleted_at.is_(None)
        )
        products = {p.id: p for p in self.db.scalars(stmt).all()}

        # Build list of individual labels
        labels = []
        for item in payload.items:
            product = products.get(item.product_id)
            if not product:
                continue
            
            # Generate png bytes
            barcode_text = product.barcode or product.sku
            png_bytes = generate_barcode_png(barcode_text)
            
            for _ in range(item.quantity):
                labels.append((product, png_bytes))

        if not labels:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "No valid products found for barcode generation."}
            )

        # Build grid based on column count
        cols = payload.columns
        grid_data = []
        row_data = []

        styles = getSampleStyleSheet()
        name_style = ParagraphStyle(
            'BarcodeProdName',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=7,
            leading=8,
            textColor=colors.HexColor('#0F172A'),
            alignment=1  # Centered
        )
        details_style = ParagraphStyle(
            'BarcodeDetails',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=7,
            leading=8,
            textColor=colors.HexColor('#334155'),
            alignment=1  # Centered
        )

        for product, png_bytes in labels:
            # Wrap label content in a small Table
            img_flowable = Image(io.BytesIO(png_bytes), width=100, height=25)
            
            label_elements = [
                Paragraph(product.name[:25], name_style),
                Spacer(1, 2),
                img_flowable,
                Spacer(1, 2),
                Paragraph(f"SKU: {product.sku} | Price: ₹{float(product.selling_price):.2f}", details_style)
            ]
            
            # Use small inner table to keep label grouped and padded
            inner_table = Table([[label_elements]], colWidths=[150])
            inner_table.setStyle(TableStyle([
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('BACKGROUND', (0, 0), (-1, -1), colors.white),
                ('TOPPADDING', (0, 0), (-1, -1), 6),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
                ('LEFTPADDING', (0, 0), (-1, -1), 6),
                ('RIGHTPADDING', (0, 0), (-1, -1), 6),
            ]))

            row_data.append(inner_table)

            if len(row_data) == cols:
                grid_data.append(row_data)
                row_data = []
        
        # Pad final row if incomplete
        if row_data:
            while len(row_data) < cols:
                row_data.append("")
            grid_data.append(row_data)

        # Generate PDF sheet
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=36,
            leftMargin=36,
            topMargin=36,
            bottomMargin=36
        )

        story = []
        story.append(Paragraph("Product Barcode Labels Sheet", ParagraphStyle(
            'DocTitle',
            parent=styles['Heading2'],
            alignment=1,
            spaceAfter=15,
            textColor=colors.HexColor('#1E293B')
        )))

        # Define column widths based on column count (540 pt printable area)
        col_width = 540 / cols
        table = Table(grid_data, colWidths=[col_width] * cols)
        table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
            ('TOPPADDING', (0, 0), (-1, -1), 12),
        ]))
        
        story.append(table)
        doc.build(story)
        
        pdf_bytes = buffer.getvalue()
        buffer.close()
        return pdf_bytes
