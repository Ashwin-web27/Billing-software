import io
import time
import logging
from uuid import UUID
from datetime import datetime, UTC
from typing import Optional, List, Tuple
from sqlalchemy import Column, String, Integer, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Session

from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from app.db.base import Base
from app.db.models import Company, Customer, Invoice, Quotation
from app.modules.invoices.service import InvoiceService
from app.modules.quotations.service import QuotationService
from app.modules.notifications.email_service import EmailAdapter
from app.modules.notifications.whatsapp_service import WhatsAppAdapter

logger = logging.getLogger(__name__)

# SQLAlchemy model for notification log/history
class NotificationLog(Base):
    __tablename__ = "notification_logs"

    id = Column(PG_UUID(as_uuid=True), primary_key=True)
    company_id = Column(PG_UUID(as_uuid=True), ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    channel = Column(String(50), nullable=False)  # "email" or "whatsapp"
    recipient = Column(String(255), nullable=False)
    document_type = Column(String(100), nullable=False)  # "invoice", "quotation", "credit_note", "debit_note", "khata_statement", "customer_statement", "pdf"
    document_id = Column(PG_UUID(as_uuid=True), nullable=True)
    status = Column(String(50), default="queued", nullable=False)  # "queued", "sent", "failed"
    retry_count = Column(Integer, default=0, nullable=False)
    error_message = Column(String(1000), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(UTC), onupdate=lambda: datetime.now(UTC), nullable=False)


class NotificationService:
    def __init__(self, db: Session):
        self.db = db

    def list_history(self, company_id: UUID) -> Tuple[List[NotificationLog], int]:
        """Lists notification sending logs for a company."""
        query = self.db.query(NotificationLog).filter(NotificationLog.company_id == company_id)
        total = query.count()
        logs = query.order_by(NotificationLog.created_at.desc()).all()
        return logs, total

    def create_log(
        self,
        id: UUID,
        company_id: UUID,
        channel: str,
        recipient: str,
        document_type: str,
        document_id: UUID
    ) -> NotificationLog:
        """Creates a queued notification log record."""
        # Auto-transition quotation status from draft to sent on sharing
        if document_type.lower() == "quotation":
            q = self.db.query(Quotation).filter(Quotation.id == document_id).first()
            if q and q.status.lower() == "draft":
                q.status = "sent"

        log = NotificationLog(
            id=id,
            company_id=company_id,
            channel=channel,
            recipient=recipient,
            document_type=document_type,
            document_id=document_id,
            status="queued",
            retry_count=0
        )
        self.db.add(log)
        self.db.commit()
        self.db.refresh(log)
        return log

    def generate_pdf(self, company_id: UUID, document_type: str, document_id: UUID) -> Tuple[bytes, str]:
        """Generates the PDF bytes and file name for the specified document type."""
        doc_type = document_type.lower()
        
        # 1. Invoice PDF
        if doc_type == "invoice":
            pdf_bytes = InvoiceService(self.db).generate_invoice_pdf(company_id, document_id)
            inv = self.db.query(Invoice).filter(Invoice.id == document_id).first()
            inv_number = inv.invoice_number if (inv and inv.invoice_number) else str(document_id)[:8]
            return pdf_bytes, f"INV-{inv_number}.pdf"
            
        # 2. Quotation PDF
        elif doc_type == "quotation":
            pdf_bytes = QuotationService(self.db).generate_quotation_pdf(company_id, document_id)
            q = self.db.query(Quotation).filter(Quotation.id == document_id).first()
            q_number = q.quotation_number if (q and q.quotation_number) else str(document_id)[:8]
            return pdf_bytes, f"QT-{q_number}.pdf"
            
        # 3. Credit Note PDF
        elif doc_type == "credit_note":
            customer = self.db.query(Customer).filter(Customer.id == document_id).first()
            pdf_bytes = self._generate_mock_document_pdf(company_id, customer, "CREDIT NOTE")
            return pdf_bytes, f"CN-{str(document_id)[:8]}.pdf"
            
        # 4. Debit Note PDF
        elif doc_type == "debit_note":
            customer = self.db.query(Customer).filter(Customer.id == document_id).first()
            pdf_bytes = self._generate_mock_document_pdf(company_id, customer, "DEBIT NOTE")
            return pdf_bytes, f"DN-{str(document_id)[:8]}.pdf"
            
        # 5. Khata Statement PDF
        elif doc_type == "khata_statement":
            customer = self.db.query(Customer).filter(Customer.id == document_id).first()
            pdf_bytes = self._generate_mock_document_pdf(company_id, customer, "CUSTOMER KHATA STATEMENT")
            return pdf_bytes, f"KHATA-{str(document_id)[:8]}.pdf"
            
        # 6. Customer Statement PDF
        elif doc_type == "customer_statement":
            customer = self.db.query(Customer).filter(Customer.id == document_id).first()
            pdf_bytes = self._generate_mock_document_pdf(company_id, customer, "CUSTOMER STATEMENT")
            return pdf_bytes, f"STATEMENT-{str(document_id)[:8]}.pdf"

        # Default fallback
        else:
            customer = self.db.query(Customer).filter(Customer.id == document_id).first()
            pdf_bytes = self._generate_mock_document_pdf(company_id, customer, "DOCUMENT")
            return pdf_bytes, f"DOC-{str(document_id)[:8]}.pdf"

    def _generate_mock_document_pdf(self, company_id: UUID, customer: Optional[Customer], doc_title: str) -> bytes:
        """Generates a professional mock PDF for non-implemented Phase 2 documents (statements, credit/debit notes)."""
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
        
        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'DocTitle', parent=styles['Heading1'], fontSize=22, textColor=colors.HexColor('#2563EB'), spaceAfter=12
        )
        body_style = ParagraphStyle(
            'DocBody', parent=styles['BodyText'], fontSize=10, textColor=colors.HexColor('#475569')
        )
        bold_style = ParagraphStyle('DocBold', parent=body_style, fontName='Helvetica-Bold')
        header_style = ParagraphStyle('DocHeader', parent=body_style, fontName='Helvetica-Bold', textColor=colors.white)

        story = []
        story.append(Paragraph(doc_title, title_style))
        story.append(Spacer(1, 10))

        company = self.db.query(Company).filter(Company.id == company_id).first()
        company_name = company.name if company else "Your Company"
        company_state = company.state if company else ""
        company_gst = company.gstin if company else ""
        company_address = company.address if company else ""

        customer_name = customer.name if customer else "Walking Customer"
        customer_gst = customer.gstin if customer else "N/A"
        customer_state = customer.state if customer else ""
        customer_address = customer.billing_address if customer else ""

        info_data = [
            [
                Paragraph(f"<b>From:</b><br/>{company_name}<br/>{company_address}<br/>State: {company_state}<br/>GSTIN: {company_gst}", body_style),
                Paragraph(f"<b>Document Type:</b> {doc_title}<br/><b>Date:</b> {datetime.now().strftime('%Y-%m-%d')}<br/><b>Status:</b> ACTIVE", body_style)
            ],
            [
                Paragraph(f"<b>To (Customer):</b><br/>{customer_name}<br/>{customer_address}<br/>State: {customer_state}<br/>GSTIN: {customer_gst}", body_style),
                Paragraph(f"<b>Notes:</b><br/>This document is automatically generated as requested via Ledgerly notifications.", body_style)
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

        # Render list of transactions/items
        table_headers = [
            Paragraph("Item Description", header_style),
            Paragraph("Transaction Reference", header_style),
            Paragraph("Date", header_style),
            Paragraph("Type", header_style),
            Paragraph("Amount", header_style)
        ]
        
        table_data = [table_headers]

        # Add a couple of mock entries to look professional
        amt = customer.opening_balance if customer else 0.00
        table_data.append([
            Paragraph("Opening Balance Setup", body_style),
            Paragraph("OP-BAL-001", body_style),
            Paragraph(datetime.now().strftime('%Y-%m-%d'), body_style),
            Paragraph("Opening Balance", body_style),
            Paragraph(f"₹{amt:.2f}", bold_style)
        ])
        
        items_table = Table(table_data, colWidths=[150, 110, 80, 100, 80])
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2563EB')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
        ]))
        story.append(items_table)
        story.append(Spacer(1, 20))

        summary_data = [
            [Paragraph("Outstanding Amount:", bold_style), Paragraph(f"₹{amt:.2f}", title_style)]
        ]
        summary_table = Table(summary_data, colWidths=[380, 140])
        summary_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'RIGHT'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        story.append(summary_table)

        doc.build(story)
        return buffer.getvalue()

    def get_email_template(
        self,
        company_name: str,
        customer_name: str,
        doc_type: str,
        doc_ref: str
    ) -> Tuple[str, str]:
        """Returns the HTML and text templates for notification emails."""
        subject = f"Document Shared: {doc_type.upper()} from {company_name}"
        
        html_content = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{subject}</title>
  <style>
    body {{
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: #F8FAFC;
      color: #1E293B;
      margin: 0;
      padding: 0;
    }}
    .container {{
      max-width: 580px;
      margin: 40px auto;
      background: #ffffff;
      border-radius: 12px;
      border: 1px solid #E2E8F0;
      overflow: hidden;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
    }}
    .header {{
      background-color: #2563EB;
      padding: 32px;
      text-align: center;
    }}
    .logo {{
      font-size: 24px;
      font-weight: 800;
      color: #ffffff;
      margin: 0;
    }}
    .content {{
      padding: 40px 32px;
      line-height: 1.6;
    }}
    .title {{
      font-size: 20px;
      font-weight: 700;
      color: #0F172A;
      margin-top: 0;
      margin-bottom: 16px;
    }}
    .greeting {{
      color: #1E293B;
      font-size: 16px;
      font-weight: 600;
    }}
    .message {{
      color: #475569;
      font-size: 15px;
      margin-bottom: 24px;
    }}
    .footer {{
      background-color: #F8FAFC;
      padding: 24px 32px;
      border-top: 1px solid #E2E8F0;
      text-align: center;
      font-size: 12px;
      color: #64748B;
    }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 class="logo">Ledgerly Documents</h1>
    </div>
    <div class="content">
      <h2 class="title">New Document Received</h2>
      <p class="greeting">Dear {customer_name},</p>
      <p class="message">
        You have received a new <strong>{doc_type.upper()}</strong> from <strong>{company_name}</strong>.
        Please find the attached PDF document for your reference.
      </p>
      <p class="message">
        If you have any questions, please contact the sender directly.
      </p>
    </div>
    <div class="footer">
      <p>&copy; 2026 {company_name}. All rights reserved.</p>
      <p>Delivered via Ledgerly Billing & Inventory Software</p>
    </div>
  </div>
</body>
</html>
"""
        text_content = f"Dear {customer_name},\n\nYou have received a new {doc_type.upper()} from {company_name}. Please find the attached PDF document.\n\nThank you,\n{company_name}"
        
        return html_content, text_content


def send_notification_task(log_id: UUID, db_session_factory):
    """
    Background worker task to fetch document, generate PDF, trigger delivery (Email/WhatsApp)
    and handle retry mechanisms securely with logging.
    """
    db = db_session_factory()
    try:
        log = db.query(NotificationLog).filter(NotificationLog.id == log_id).first()
        if not log:
            logger.error(f"[NOTIFICATION BACKGROUND TASK] Log not found: {log_id}")
            return

        company = db.query(Company).filter(Company.id == log.company_id).first()
        company_name = company.name if company else "Ledgerly Vendor"

        # Try to resolve customer name
        customer_name = "Valued Customer"
        if log.document_type.lower() in ["invoice", "quotation"]:
            if log.document_type.lower() == "invoice":
                doc = db.query(Invoice).filter(Invoice.id == log.document_id).first()
            else:
                doc = db.query(Quotation).filter(Quotation.id == log.document_id).first()
            if doc and doc.customer:
                customer_name = doc.customer.name
        else:
            cust = db.query(Customer).filter(Customer.id == log.document_id).first()
            if cust:
                customer_name = cust.name

        max_retries = 3
        success = False
        error_msg = ""

        # Retrieve PDF bytes
        try:
            service = NotificationService(db)
            pdf_bytes, filename = service.generate_pdf(log.company_id, log.document_type, log.document_id)
        except Exception as pdf_err:
            logger.error(f"[NOTIFICATION PDF ERROR] Failed to generate PDF: {pdf_err}")
            log.status = "failed"
            log.error_message = f"PDF Generation Error: {str(pdf_err)}"
            db.commit()
            return

        for retry in range(1, max_retries + 1):
            log.retry_count = retry - 1
            db.commit()

            try:
                if log.channel.lower() == "email":
                    html_body, text_body = service.get_email_template(
                        company_name, customer_name, log.document_type, str(log.document_id)
                    )
                    subject = f"{log.document_type.replace('_', ' ').title()} from {company_name}"
                    
                    EmailAdapter.send_email_with_attachment(
                        to_email=log.recipient,
                        subject=subject,
                        html_content=html_body,
                        text_content=text_body,
                        attachment_bytes=pdf_bytes,
                        attachment_filename=filename
                    )
                else:  # whatsapp
                    WhatsAppAdapter.send_pdf_document(
                        to_phone=log.recipient,
                        pdf_bytes=pdf_bytes,
                        filename=filename
                    )
                
                success = True
                break
            except Exception as e:
                error_msg = str(e)
                logger.warning(f"[NOTIFICATION RETRY {retry}/{max_retries}] Sending failed: {e}")
                if retry < max_retries:
                    time.sleep(5)  # Backoff delay before retry

        if success:
            log.status = "sent"
            log.error_message = None
            logger.info(f"[NOTIFICATION SUCCESS] Log {log_id} marked as sent successfully.")
        else:
            log.status = "failed"
            log.error_message = error_msg[:1000]
            logger.error(f"[NOTIFICATION EXHAUSTED] Log {log_id} failed after {max_retries} attempts. Error: {error_msg}")
        
        db.commit()

    except Exception as general_err:
        logger.error(f"[NOTIFICATION GENERAL EXCEPTION] Fatal error in background task: {general_err}")
    finally:
        db.close()
