import io
from datetime import datetime, UTC
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from app.db.models.company import Company
from app.db.models.customer import Customer
from app.modules.khata.repository import KhataRepository
from app.modules.khata.schemas import KhataLedgerResponse, KhataEntryResponse

class KhataService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = KhataRepository(db)

    def get_ledger(
        self,
        company_id: UUID,
        customer_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None
    ) -> KhataLedgerResponse:
        # Resolve customer
        customer = self.db.query(Customer).filter(
            Customer.id == customer_id,
            Customer.company_id == company_id,
            Customer.deleted_at.is_(None)
        ).first()
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Customer not found."}
            )

        if start_date is None:
            # Set default start to beginning of time
            start_date = datetime(2000, 1, 1, tzinfo=UTC)
        if end_date is None:
            # Set default end to far future
            end_date = datetime(2100, 12, 31, tzinfo=UTC)

        opening_balance = self.repository.get_balance_before(company_id, customer_id, start_date)
        entries = self.repository.list_entries(company_id, customer_id, start_date, end_date)

        total_debit = 0.0
        total_credit = 0.0

        for entry in entries:
            if entry.amount > 0:
                total_debit += float(entry.amount)
            else:
                total_credit += abs(float(entry.amount))

        closing_balance = opening_balance + total_debit - total_credit

        serialized_entries = [
            KhataEntryResponse.model_validate(entry)
            for entry in entries
        ]

        return KhataLedgerResponse(
            entries=serialized_entries,
            opening_balance=opening_balance,
            closing_balance=closing_balance,
            total_debit=total_debit,
            total_credit=total_credit
        )

    def get_statement_pdf(
        self,
        company_id: UUID,
        customer_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None
    ) -> tuple[bytes, str]:
        company = self.db.query(Company).filter(Company.id == company_id).first()
        customer = self.db.query(Customer).filter(
            Customer.id == customer_id,
            Customer.company_id == company_id,
            Customer.deleted_at.is_(None)
        ).first()

        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Customer not found."}
            )

        ledger = self.get_ledger(company_id, customer_id, start_date, end_date)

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
            fontSize=9,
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

        # Company Header
        story.append(Paragraph(company.name if company else "Ledgerly Business", title_style))
        story.append(Paragraph(f"GSTIN: {company.gstin or 'N/A'} | State: {company.state}", body_style))
        story.append(Spacer(1, 15))

        # Statement Details
        story.append(Paragraph("<b>CUSTOMER STATEMENT OF ACCOUNT</b>", bold_style))
        story.append(Paragraph(f"Customer Name: {customer.name}", body_style))
        story.append(Paragraph(f"Billing Address: {customer.billing_address}", body_style))
        if customer.contact:
            story.append(Paragraph(f"Contact: {customer.contact}", body_style))
        
        date_str = f"Date Range: {start_date.strftime('%Y-%m-%d') if start_date else 'All Time'} to {end_date.strftime('%Y-%m-%d') if end_date else 'Present'}"
        story.append(Paragraph(date_str, body_style))
        story.append(Spacer(1, 15))

        # Balance Summary Cards
        summary_data = [
            [
                Paragraph("<b>Opening Balance</b>", body_style),
                Paragraph("<b>Total Debit (+)</b>", body_style),
                Paragraph("<b>Total Credit (-)</b>", body_style),
                Paragraph("<b>Outstanding Balance</b>", body_style)
            ],
            [
                Paragraph(f"₹{ledger.opening_balance:.2f}", bold_style),
                Paragraph(f"₹{ledger.total_debit:.2f}", bold_style),
                Paragraph(f"₹{ledger.total_credit:.2f}", bold_style),
                Paragraph(f"₹{ledger.closing_balance:.2f}", bold_style)
            ]
        ]
        summary_table = Table(summary_data, colWidths=[130, 130, 130, 150])
        summary_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#F8FAFC')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
            ('PADDING', (0, 0), (-1, -1), 8),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ]))
        story.append(summary_table)
        story.append(Spacer(1, 20))

        # Entries Table
        table_headers = [
            Paragraph("Date", headers_style),
            Paragraph("Transaction Details", headers_style),
            Paragraph("Debit (+)", headers_style),
            Paragraph("Credit (-)", headers_style),
            Paragraph("Running Balance", headers_style)
        ]
        
        table_rows = [table_headers]
        running_bal = ledger.opening_balance

        for entry in ledger.entries:
            amt = entry.amount
            if amt > 0:
                debit_text = f"₹{amt:.2f}"
                credit_text = "-"
                running_bal += amt
            else:
                debit_text = "-"
                credit_text = f"₹{abs(amt):.2f}"
                running_bal += amt

            ref_desc = f"{entry.entry_type.replace('_', ' ').title()}"
            if entry.reference_type:
                ref_desc += f" ({entry.reference_type.upper()})"
            if entry.notes:
                ref_desc += f" - {entry.notes}"

            table_rows.append([
                Paragraph(entry.entry_date.strftime('%Y-%m-%d'), body_style),
                Paragraph(ref_desc, body_style),
                Paragraph(debit_text, body_style),
                Paragraph(credit_text, body_style),
                Paragraph(f"₹{running_bal:.2f}", bold_style)
            ])

        entries_table = Table(table_rows, colWidths=[80, 200, 80, 80, 100])
        entries_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1E293B')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F8FAFC')]),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        story.append(entries_table)

        doc.build(story)
        pdf_bytes = buffer.getvalue()
        buffer.close()

        filename = f"STATEMENT-{customer.name.replace(' ', '_')}-{datetime.now().strftime('%Y%m%d')}.pdf"
        return pdf_bytes, filename
