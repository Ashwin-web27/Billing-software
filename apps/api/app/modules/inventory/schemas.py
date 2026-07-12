import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.db.base import StockReferenceType, StockTransactionType


class StockAdjustmentCreate(BaseModel):
    """Schema for manually posting a stock ledger adjustment entry."""

    product_id: uuid.UUID
    quantity_change: int = Field(..., description="Positive to add stock, negative to subtract.")
    transaction_type: StockTransactionType = StockTransactionType.ADJUSTMENT
    reference_type: StockReferenceType = StockReferenceType.STOCK_ADJUSTMENT
    reference_id: Optional[uuid.UUID] = None


class StockLedgerResponse(BaseModel):
    """Schema representing stock movement entries returned by APIs."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    product_id: uuid.UUID
    transaction_type: StockTransactionType
    reference_type: StockReferenceType
    reference_id: Optional[uuid.UUID] = None
    quantity_change: int
    created_at: datetime
