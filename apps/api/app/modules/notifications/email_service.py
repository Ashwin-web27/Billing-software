import smtplib
import logging
from email.message import EmailMessage
from typing import Optional
from app.config import settings

logger = logging.getLogger(__name__)

class EmailAdapter:
    @staticmethod
    def send_email_with_attachment(
        to_email: str,
        subject: str,
        html_content: str,
        text_content: str,
        attachment_bytes: bytes,
        attachment_filename: str
    ) -> None:
        """
        Sends an email with a PDF attachment using configured SMTP settings.
        Handles STARTTLS (TLS) and SSL gracefully.
        """
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.email_from
        msg["To"] = to_email
        msg.set_content(text_content)
        msg.add_alternative(html_content, subtype="html")

        # Attach PDF document
        msg.add_attachment(
            attachment_bytes,
            maintype="application",
            subtype="pdf",
            filename=attachment_filename
        )

        host = settings.smtp_host
        port = settings.smtp_port
        
        # User credentials (fallback to smtp_user if smtp_username not set)
        user = settings.smtp_username or settings.smtp_user
        password = settings.smtp_password
        
        # Security: default to true for TLS unless smtp_secure is True (which uses direct SSL)
        use_ssl = settings.smtp_secure
        use_tls = settings.smtp_tls if settings.smtp_tls is not None else True

        logger.info(f"Connecting to SMTP server {host}:{port} (SSL={use_ssl}, TLS/STARTTLS={use_tls})")

        try:
            if use_ssl:
                server = smtplib.SMTP_SSL(host, port, timeout=15)
            else:
                server = smtplib.SMTP(host, port, timeout=15)
                if use_tls:
                    try:
                        server.starttls()
                    except Exception as tls_err:
                        logger.warning(f"STARTTLS failed: {tls_err}. Proceeding without TLS if supported.")

            if user and password:
                server.login(user, password)

            server.send_message(msg)
            server.quit()
            logger.info(f"Email sent successfully to {to_email} with attachment {attachment_filename}")
        except Exception as e:
            logger.error(f"[EMAIL ADAPTER ERROR] Failed to send email to {to_email}: {e}")
            raise e
