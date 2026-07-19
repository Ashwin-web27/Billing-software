import urllib.request
import urllib.error
import json
import time
import logging
from typing import Optional
from app.config import settings

logger = logging.getLogger(__name__)

class WhatsAppAdapter:
    @staticmethod
    def send_pdf_document(
        to_phone: str,
        pdf_bytes: bytes,
        filename: str
    ) -> None:
        """
        Sends a PDF document via the WhatsApp Cloud API using standard library urllib.
        First uploads the PDF as media, then sends a document message using the media ID.
        """
        token = settings.whatsapp_api_token
        phone_number_id = settings.whatsapp_phone_number_id

        if not token or not phone_number_id:
            msg = "WhatsApp API credentials are not configured. Set WHATSAPP_API_TOKEN and WHATSAPP_PHONE_NUMBER_ID."
            logger.warning(msg)
            raise ValueError(msg)

        # Ensure phone number formatting (should start with country code, no +, no spaces)
        formatted_phone = to_phone.strip().replace("+", "").replace(" ", "").replace("-", "")

        try:
            # 1. Upload PDF to Facebook Media endpoint
            media_id = WhatsAppAdapter._upload_media(phone_number_id, token, pdf_bytes, filename)
            logger.info(f"PDF uploaded successfully to WhatsApp. Media ID: {media_id}")

            # 2. Send Document message
            WhatsAppAdapter._send_document_msg(phone_number_id, token, formatted_phone, media_id, filename)
            logger.info(f"WhatsApp PDF message dispatched to {formatted_phone}")

        except urllib.error.HTTPError as http_err:
            response_body = http_err.read().decode('utf-8')
            logger.error(f"[WHATSAPP API HTTP ERROR] Status: {http_err.code}, Response: {response_body}")
            raise Exception(f"WhatsApp API HTTP Error {http_err.code}: {response_body}")
        except Exception as e:
            logger.error(f"[WHATSAPP ADAPTER ERROR] Failed to send WhatsApp message to {formatted_phone}: {e}")
            raise e

    @staticmethod
    def _upload_media(phone_number_id: str, token: str, file_bytes: bytes, filename: str) -> str:
        url = f"https://graph.facebook.com/v18.0/{phone_number_id}/media"
        boundary = f"Boundary-{int(time.time())}".encode('utf-8')
        
        # Build multipart/form-data body
        parts = []
        parts.append(b'--' + boundary)
        parts.append(b'Content-Disposition: form-data; name="messaging_product"')
        parts.append(b'')
        parts.append(b'whatsapp')
        
        parts.append(b'--' + boundary)
        parts.append(f'Content-Disposition: form-data; name="file"; filename="{filename}"'.encode('utf-8'))
        parts.append(b'Content-Type: application/pdf')
        parts.append(b'')
        parts.append(file_bytes)
        
        parts.append(b'--' + boundary + b'--')
        parts.append(b'')
        
        body = b'\r\n'.join(parts)
        
        req = urllib.request.Request(url, data=body, method='POST')
        req.add_header('Content-Type', f'multipart/form-data; boundary={boundary.decode("utf-8")}')
        req.add_header('Authorization', f'Bearer {token}')
        
        with urllib.request.urlopen(req, timeout=20) as response:
            res_data = json.loads(response.read().decode('utf-8'))
            return res_data['id']

    @staticmethod
    def _send_document_msg(phone_number_id: str, token: str, to_phone: str, media_id: str, filename: str) -> None:
        url = f"https://graph.facebook.com/v18.0/{phone_number_id}/messages"
        
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to_phone,
            "type": "document",
            "document": {
                "id": media_id,
                "filename": filename
            }
        }
        
        body = json.dumps(payload).encode('utf-8')
        
        req = urllib.request.Request(url, data=body, method='POST')
        req.add_header('Content-Type', 'application/json')
        req.add_header('Authorization', f'Bearer {token}')
        
        with urllib.request.urlopen(req, timeout=20) as response:
            res_data = json.loads(response.read().decode('utf-8'))
            logger.debug(f"WhatsApp send response: {res_data}")
