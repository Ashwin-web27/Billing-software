import io
from datetime import datetime
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from app.db.models.company import Company
from app.db.models.customer import Customer
from app.modules.debit_notes.repository import DebitNoteRepository
from app.modules.debit_notes.schemas import DebitNoteInput, DebitNoteResponse
from app.modules.debit_notes.models import DebitNote
from app.modules.khata.repository import KhataRepository

class DebitNoteService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = DebitNoteRepository(db)
        self.khata_repository = KhataRepository(db)

    def create_debit_note(self, company_id: UUID, payload: DebitNoteInput) -> DebitNoteResponse:
        company = self.db.query(Company).filter(Company.id == company_id).first()
        customer = self.db.query(Customer).filter(
            Customer.id == payload.customerId,
            Customer.company_id == company_id,
            Customer.deleted_at.is_(None)
        ).first()

        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Customer not found."}
            )

        company_state = company.state if company else "Maharashtra"
        customer_state = customer.state if customer else "Maharashtra"

        is_intrastate = customer_state.strip().lower() == company_state.strip().lower()
        total_tax = float(payload.cgst + payload.sgst + payload.igst)

        if is_intrastate:
            cgst = round(total_tax / 2.0, 2)
            sgst = round(total_tax / 2.0, 2)
            igst = 0.00
        else:
            cgst = 0.00
            sgst = 0.00
            igst = round(total_tax, 2)

        total_amount = round(float(payload.subtotal) + cgst + sgst + igst, 2)
        dn_number = self.repository.get_next_number(company_id)
        
        debit_note = self.repository.create(
            company_id=company_id,
            customer_id=payload.customerId,
            invoice_id=payload.invoiceId,
            debit_note_number=dn_number,
            debit_note_date=payload.debitNoteDate,
            reason=payload.reason,
            subtotal=payload.subtotal,
            cgst=cgst,
            sgst=sgst,
            igst=igst,
            total_amount=total_amount,
            notes=payload.notes
        )

        # Automatically Create Khata Debit Entry
        self.khata_repository.create_entry(
            company_id=company_id,
            customer_id=payload.customerId,
            entry_type="debit_note",
            amount=total_amount,  # Debit (Positive - increases customer's debt)
            entry_date=payload.debitNoteDate,
            reference_type="debit_note",
            reference_id=debit_note.id,
            notes=f"Debit Note {dn_number} - {payload.reason.replace('_', ' ').title()}"
        )

        self.db.commit()
        return DebitNoteResponse.model_validate(debit_note)

    def generate_pdf(self, company_id: UUID, debit_note_id: UUID) -> tuple[bytes, str]:
        company = self.db.query(Company).filter(Company.id == company_id).first()
        debit_note = self.repository.get_by_id(company_id, debit_note_id)
        if not debit_note:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Debit note not found."}
            )

        customer = self.db.query(Customer).filter(
            Customer.id == debit_note.customer_id,
            Customer.deleted_at.is_(None)
        ).first()

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
        
        styles = getSampleStyleSheet()
        
        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            fontSize=22,
            textColor=colors.HexColor('#1E293B'),
            spaceAfter=6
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

        # Header Info
        story.append(Paragraph(company.name if company else "Ledgerly Business", title_style))
        story.append(Paragraph(f"GSTIN: {company.gstin or 'N/A'} | State: {company.state}", body_style))
        story.append(Spacer(1, 15))

        # Title
        story.append(Paragraph(f"<b>DEBIT NOTE</b>", title_style))
        story.append(Paragraph(f"Debit Note No: {debit_note.debit_note_number}", bold_style))
        story.append(Paragraph(f"Date: {debit_note.debit_note_date.strftime('%Y-%m-%d')}", body_style))
        story.append(Paragraph(f"Reason: {debit_note.reason.replace('_', ' ').title()}", body_style))
        story.append(Spacer(1, 15))

        # Customer Details
        story.append(Paragraph("<b>To Customer:</b>", bold_style))
        story.append(Paragraph(customer.name, body_style))
        story.append(Paragraph(customer.billing_address, body_style))
        if customer.gstin:
            story.append(Paragraph(f"GSTIN: {customer.gstin}", body_style))
        story.append(Spacer(1, 15))

        # Financial Summary Table
        rows = [
            [Paragraph("Description", headers_style), Paragraph("Amount", headers_style)],
            [Paragraph("Subtotal Charges", body_style), Paragraph(f"₹{debit_note.subtotal:.2f}", body_style)]
        ]
        if debit_note.cgst > 0:
            rows.append([Paragraph("CGST", body_style), Paragraph(f"₹{debit_note.cgst:.2f}", body_style)])
        if debit_note.sgst > 0:
            rows.append([Paragraph("SGST", body_style), Paragraph(f"₹{debit_note.sgst:.2f}", body_style)])
        if debit_note.igst > 0:
            rows.append([Paragraph("IGST", body_style), Paragraph(f"₹{debit_note.igst:.2f}", body_style)])
        
        rows.append([Paragraph("<b>Total Debit Amount</b>", bold_style), Paragraph(f"₹{debit_note.total_amount:.2f}", bold_style)])

        table = Table(rows, colWidths=[380, 160])
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1E293B')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
            ('PADDING', (0, 0), (-1, -1), 8),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        story.append(table)
        story.append(Spacer(1, 15))

        if debit_note.notes:
            story.append(Paragraph(f"<b>Notes:</b> {debit_note.notes}", body_style))

        doc.build(story)
        pdf_bytes = buffer.getvalue()
        buffer.close()

        filename = f"{debit_note.debit_note_number}.pdf"
        return pdf_bytes, filename
