"""
WhatsApp notification service with provider abstraction.

Defines a ``WhatsAppProvider`` protocol so that real providers (Twilio,
360dialog, etc.) can be swapped in without changing the service code.

The default ``PlaceholderProvider`` logs messages instead of sending,
allowing the framework to run without any paid API integration.

Usage::

    wa_svc = WhatsAppService()
    await wa_svc.send_invoice_notification(phone, invoice_no, amount)
"""

from typing import Any, Dict, Optional, Protocol, runtime_checkable

from app.config import get_settings
from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


# --------------------------------------------------------------------------
# Provider protocol
# --------------------------------------------------------------------------

@runtime_checkable
class WhatsAppProvider(Protocol):
    """Interface that all WhatsApp providers must implement."""

    async def send_message(
        self,
        *,
        to: str,
        template: str,
        params: Dict[str, Any],
    ) -> bool:
        """Send a templated WhatsApp message. Return True on success."""
        ...


# --------------------------------------------------------------------------
# Placeholder provider (default)
# --------------------------------------------------------------------------

class PlaceholderProvider:
    """
    Logs WhatsApp messages instead of sending them.

    Used in development and testing when no paid API is available.
    """

    async def send_message(
        self,
        *,
        to: str,
        template: str,
        params: Dict[str, Any],
    ) -> bool:
        logger.info(
            "whatsapp_placeholder_message",
            to=to,
            template=template,
            params=params,
        )
        return True


# --------------------------------------------------------------------------
# Service
# --------------------------------------------------------------------------

class WhatsAppService:
    """
    Notification service for WhatsApp messages.

    Delegates actual sending to a configurable ``WhatsAppProvider``.
    """

    def __init__(self, provider: Optional[WhatsAppProvider] = None) -> None:
        self._provider = provider or PlaceholderProvider()

    async def _send(self, to: str, template: str, params: Dict[str, Any]) -> bool:
        try:
            return await self._provider.send_message(
                to=to, template=template, params=params,
            )
        except Exception:
            logger.exception(
                "whatsapp_send_failed", to=to, template=template,
            )
            return False

    # --- Convenience methods for each message type ---

    async def send_invoice_notification(
        self, phone: str, invoice_number: str, total_amount: str,
    ) -> bool:
        """Notify customer about a new invoice."""
        return await self._send(phone, "invoice_notification", {
            "invoice_number": invoice_number,
            "total_amount": total_amount,
        })

    async def send_payment_reminder(
        self, phone: str, invoice_number: str, balance_due: str, due_date: str,
    ) -> bool:
        """Remind customer about a pending payment."""
        return await self._send(phone, "payment_reminder", {
            "invoice_number": invoice_number,
            "balance_due": balance_due,
            "due_date": due_date,
        })

    async def send_quotation_notification(
        self, phone: str, quotation_number: str, total_amount: str,
    ) -> bool:
        """Notify customer about a new quotation."""
        return await self._send(phone, "quotation_notification", {
            "quotation_number": quotation_number,
            "total_amount": total_amount,
        })

    async def send_appointment_reminder(
        self, phone: str, date: str, time: str, details: str = "",
    ) -> bool:
        """Remind about an upcoming appointment (future use)."""
        return await self._send(phone, "appointment_reminder", {
            "date": date,
            "time": time,
            "details": details,
        })
