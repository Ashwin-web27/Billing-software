from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime
from typing import Optional, List

class NotificationSendRequest(BaseModel):
    channel: str = Field(..., description="Either 'email' or 'whatsapp'")
    recipient: str = Field(..., description="Recipient email address or phone number (with country code for whatsapp)")
    document_type: str = Field(..., description="quotation, invoice, credit_note, debit_note, khata_statement, customer_statement, pdf")
    document_id: UUID = Field(..., description="The ID of the document or customer associated with the notification")

class NotificationLogResponse(BaseModel):
    id: UUID
    company_id: UUID
    channel: str
    recipient: str
    document_type: str
    document_id: Optional[UUID]
    status: str
    retry_count: int
    error_message: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class NotificationHistoryListResponse(BaseModel):
    data: List[NotificationLogResponse]
    total: int
