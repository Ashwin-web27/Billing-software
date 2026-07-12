"""
Async email notification service.

Sends transactional emails via SMTP using ``aiosmtplib``.
When SMTP is not configured (host is empty), messages are logged
instead of sent — this allows the system to run without an SMTP
server in development.

Usage::

    email_svc = EmailService()
    await email_svc.send(
        to="customer@example.com",
        subject="Your Invoice",
        html_body="<p>Hello</p>",
    )
"""

from typing import List, Optional

from app.config import get_settings
from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


class EmailService:
    """
    Reusable async email service.

    Reads SMTP configuration from application settings. Falls back
    to logging when SMTP_HOST is not set.
    """

    def __init__(self) -> None:
        self._settings = get_settings()

    @property
    def _is_configured(self) -> bool:
        return bool(self._settings.SMTP_HOST)

    async def send(
        self,
        *,
        to: str | List[str],
        subject: str,
        html_body: str,
        cc: Optional[List[str]] = None,
        bcc: Optional[List[str]] = None,
    ) -> bool:
        """
        Send an email.

        Returns True on success, False on failure (never raises).
        """
        recipients = [to] if isinstance(to, str) else to

        if not self._is_configured:
            logger.info(
                "email_skipped_smtp_not_configured",
                to=recipients,
                subject=subject,
            )
            return True  # treat as success in dev

        try:
            import aiosmtplib
            from email.mime.multipart import MIMEMultipart
            from email.mime.text import MIMEText

            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = (
                f"{self._settings.SMTP_FROM_NAME} <{self._settings.SMTP_FROM_EMAIL}>"
            )
            msg["To"] = ", ".join(recipients)
            if cc:
                msg["Cc"] = ", ".join(cc)

            msg.attach(MIMEText(html_body, "html"))

            all_recipients = list(recipients)
            if cc:
                all_recipients.extend(cc)
            if bcc:
                all_recipients.extend(bcc)

            await aiosmtplib.send(
                msg,
                hostname=self._settings.SMTP_HOST,
                port=self._settings.SMTP_PORT,
                username=self._settings.SMTP_USER or None,
                password=self._settings.SMTP_PASSWORD or None,
                use_tls=self._settings.SMTP_USE_TLS,
                recipients=all_recipients,
            )
            logger.info("email_sent", to=recipients, subject=subject)
            return True

        except Exception:
            logger.exception("email_send_failed", to=recipients, subject=subject)
            return False
