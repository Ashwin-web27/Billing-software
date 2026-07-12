import uuid
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders
import aiosmtplib

from sqlalchemy.ext.asyncio import AsyncSession
from app.config import get_settings
from app.shared.errors.app_error import ValidationException
from app.shared.utils.logging import get_logger
from app.shared.utils.pdf_service import PDFService
from app.modules.quotations.repository import QuotationRepository

logger = get_logger(__name__)


class EmailService:
    """Service to handle sending emails with quotation attachments."""

    def __init__(self):
        self.pdf_service = PDFService()
        self.quotation_repo = QuotationRepository()

    async def send_quotation_email(
        self, db: AsyncSession, quotation_id: uuid.UUID, recipient_email: str
    ) -> None:
        """
        Generate quotation PDF, compose email message, and send via SMTP.
        """
        settings = get_settings()

        # Validate recipient email format briefly
        if not recipient_email or "@" not in recipient_email:
            raise ValidationException("Invalid recipient email address.")

        # 1. Fetch quotation
        quotation = await self.quotation_repo.get_by_id(db, quotation_id)
        if not quotation:
            raise ValidationException("Quotation not found.")

        # 2. Check SMTP Configuration
        if not settings.SMTP_HOST:
            logger.error("smtp_host_not_configured", quotation_id=str(quotation_id))
            raise ValidationException("SMTP Host is not configured in environment settings.")

        # 3. Generate PDF
        try:
            pdf_bytes = await self.pdf_service.generate_quotation_pdf(db, quotation_id)
        except Exception as e:
            logger.exception("pdf_generation_failed_for_email", quotation_id=str(quotation_id))
            raise ValidationException(f"Failed to generate quotation PDF: {str(e)}")

        # 4. Construct Email Message
        message = MIMEMultipart()
        message["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
        message["To"] = recipient_email
        message["Subject"] = f"Quotation {quotation.quotation_number} from LM Software Solutions"

        body = (
            "Dear Customer,\n\n"
            "Please find attached your quotation.\n\n"
            "Thank you."
        )
        message.attach(MIMEText(body, "plain"))

        # Attach PDF
        attachment_filename = f"Quotation_{quotation.quotation_number}.pdf"
        part = MIMEBase("application", "octet-stream")
        part.set_payload(pdf_bytes)
        encoders.encode_base64(part)
        part.add_header(
            "Content-Disposition",
            f"attachment; filename={attachment_filename}"
        )
        message.attach(part)

        # 5. Connect and send via SMTP
        try:
            smtp_kwargs = {
                "hostname": settings.SMTP_HOST,
                "port": settings.SMTP_PORT,
            }

            client = aiosmtplib.SMTP(
                **smtp_kwargs,
                use_tls=(settings.SMTP_PORT == 465),
                start_tls=False
            )
            await client.connect()

            if settings.SMTP_USE_TLS and settings.SMTP_PORT != 465:
                await client.starttls()
                if settings.SMTP_USER:
                    await client.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            elif settings.SMTP_USER and settings.SMTP_PORT == 465:
                await client.login(settings.SMTP_USER, settings.SMTP_PASSWORD)

            await client.send_message(message)
            await client.quit()

            logger.info(
                "quotation_email_sent",
                quotation_id=str(quotation_id),
                recipient=recipient_email
            )
        except Exception as e:
            logger.exception("smtp_send_failed", quotation_id=str(quotation_id))
            raise ValidationException(f"Failed to send email: {str(e)}")
