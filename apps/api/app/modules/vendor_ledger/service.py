import io
import logging
from datetime import datetime, UTC
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session


from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from app.db.models.company import Company
from app.db.models.vendor import Vendor
from app.modules.vendor_ledger.repository import VendorLedgerRepository
from app.modules.vendor_ledger.schemas import VendorLedgerResponse, VendorLedgerEntryResponse, VendorLedgerEntryInput

logger = logging.getLogger(__name__)


class VendorLedgerService:
    def __init__(self, db: Session = None):
        self.db = db
        if db:
            self.repository = VendorLedgerRepository(db)

    @staticmethod
    def create_ledger_entry(
        db: Session,
        company_id: UUID,
        vendor_id: UUID,
        entry_type: str,
        amount: float,
        reference_id: UUID | None = None,
        reference_type: str | None = None,
        reference_number: str | None = None,
        created_by: UUID | None = None,
        description: str | None = None
    ) -> bool:
        """
        Record a transaction on the vendor payable ledger.

        This service acts as a structured integration point that executes
        during the atomic transaction of the calling service (e.g., PO
        receive_goods or vendor payment creation).

        Accounting convention (mirrors Customer Khata):
        - DEBIT (positive amount): Increases payable (we owe vendor more)
        - CREDIT (negative amount): Decreases payable (we paid vendor)

        Running balance is derived from the latest ledger entry.
        """
        repo = VendorLedgerRepository(db)

        # Get the latest running balance for this vendor
        previous_balance = repo.get_latest_running_balance(company_id, vendor_id)
        new_running_balance = previous_balance + amount

        logger.info(
            f"[VENDOR LEDGER POSTED] Company: {company_id}, Vendor: {vendor_id}, "
            f"Type: {entry_type}, Amount: ₹{amount:.2f}, "
            f"Balance: ₹{previous_balance:.2f} → ₹{new_running_balance:.2f}, "
            f"Reference ID: {reference_id}"
        )

        repo.create_entry(
            company_id=company_id,
            vendor_id=vendor_id,
            entry_type=entry_type.lower(),
            amount=amount,
            running_balance=new_running_balance,
            entry_date=datetime.now(UTC),
            reference_type=reference_type,
            reference_id=reference_id,
            reference_number=reference_number,
            created_by=created_by
        )
        return True

    def create_manual_entry(
        self,
        company_id: UUID,
        vendor_id: UUID,
        payload: VendorLedgerEntryInput,
        created_by: UUID | None = None
    ) -> VendorLedgerEntryResponse:
        vendor = self.db.query(Vendor).filter(
            Vendor.id == vendor_id,
            Vendor.company_id == company_id,
            Vendor.deleted_at.is_(None)
        ).first()
        if not vendor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found."}
            )

        self.create_ledger_entry(
            db=self.db,
            company_id=company_id,
            vendor_id=vendor_id,
            entry_type=payload.entry_type,
            amount=payload.amount,
            reference_id=payload.reference_id,
            reference_type=payload.reference_type,
            reference_number=payload.reference_number,
            created_by=created_by,
            description=payload.description
        )
        self.db.commit()

        # Retrieve the newly created entry (it will be the latest)
        entries = self.repository.list_entries(company_id, vendor_id)
        if not entries:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail={"code": "INTERNAL_ERROR", "message": "Failed to retrieve the created ledger entry."}
            )
        return VendorLedgerEntryResponse.model_validate(entries[-1])

    def get_ledger(
        self,
        company_id: UUID,
        vendor_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None
    ) -> VendorLedgerResponse:
        vendor = self.db.query(Vendor).filter(
            Vendor.id == vendor_id,
            Vendor.company_id == company_id,
            Vendor.deleted_at.is_(None)
        ).first()
        if not vendor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found."}
            )

        if start_date is None:
            start_date = datetime(2000, 1, 1, tzinfo=UTC)
        if end_date is None:
            end_date = datetime(2100, 12, 31, tzinfo=UTC)

        opening_balance = self.repository.get_balance_before(company_id, vendor_id, start_date)
        entries = self.repository.list_entries(company_id, vendor_id, start_date, end_date)

        total_debit = 0.0
        total_credit = 0.0

        for entry in entries:
            if entry.amount > 0:
                total_debit += float(entry.amount)
            else:
                total_credit += abs(float(entry.amount))

        closing_balance = opening_balance + total_debit - total_credit

        serialized_entries = [
            VendorLedgerEntryResponse.model_validate(entry)
            for entry in entries
        ]

        return VendorLedgerResponse(
            entries=serialized_entries,
            opening_balance=opening_balance,
            closing_balance=closing_balance,
            total_debit=total_debit,
            total_credit=total_credit
        )

    def get_statement_pdf(
        self,
        company_id: UUID,
        vendor_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None
    ) -> tuple[bytes, str]:
        company = self.db.query(Company).filter(Company.id == company_id).first()
        vendor = self.db.query(Vendor).filter(
            Vendor.id == vendor_id,
            Vendor.company_id == company_id,
            Vendor.deleted_at.is_(None)
        ).first()

        if not vendor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found."}
            )

        ledger = self.get_ledger(company_id, vendor_id, start_date, end_date)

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
        story.append(Paragraph(company.name if company else "Ledgerly Business", title_style))
        story.append(Paragraph(f"GSTIN: {company.gstin or 'N/A'} | State: {company.state}", body_style))
        story.append(Spacer(1, 15))

        story.append(Paragraph("<b>VENDOR STATEMENT OF ACCOUNT</b>", bold_style))
        story.append(Paragraph(f"Vendor Name: {vendor.name}", body_style))
        if vendor.address:
            story.append(Paragraph(f"Address: {vendor.address}", body_style))
        if vendor.contact:
            story.append(Paragraph(f"Contact: {vendor.contact}", body_style))

        date_str = f"Date Range: {start_date.strftime('%Y-%m-%d') if start_date else 'All Time'} to {end_date.strftime('%Y-%m-%d') if end_date else 'Present'}"
        story.append(Paragraph(date_str, body_style))
        story.append(Spacer(1, 15))

        summary_data = [
            [
                Paragraph("<b>Opening Balance</b>", body_style),
                Paragraph("<b>Total Debit (+ Payable)</b>", body_style),
                Paragraph("<b>Total Credit (- Paid)</b>", body_style),
                Paragraph("<b>Outstanding Payable</b>", body_style)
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
            if entry.reference_number:
                ref_desc += f" ({entry.reference_number})"
            elif entry.reference_type:
                ref_desc += f" ({entry.reference_type.upper()})"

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

        filename = f"VENDOR-STATEMENT-{vendor.name.replace(' ', '_')}-{datetime.now().strftime('%Y%m%d')}.pdf"
        return pdf_bytes, filename
