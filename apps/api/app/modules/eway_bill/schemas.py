import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.db.base import EwayBillStatus
from app.modules.company.schemas import _validate_pincode


class EWayBillCreate(BaseModel):
    """Schema for generating a new E-Way Bill record."""

    invoice_id: uuid.UUID
    transporter_id: Optional[str] = Field(None, max_length=15)
    transporter_name: Optional[str] = Field(None, max_length=255)
    vehicle_number: Optional[str] = Field(None, max_length=20)
    distance_km: Optional[Decimal] = Field(None, gt=0)
    from_state: Optional[str] = Field(None, max_length=100)
    to_state: Optional[str] = Field(None, max_length=100)
    from_pincode: Optional[str] = None
    to_pincode: Optional[str] = None

    @field_validator("from_pincode", "to_pincode")
    @classmethod
    def validate_pincodes(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pincode(v)
        return v


class EWayBillUpdate(BaseModel):
    """Schema for updating transporter or tracking details of an E-Way Bill."""

    ewb_number: Optional[str] = Field(None, max_length=20)
    status: Optional[EwayBillStatus] = None
    transporter_id: Optional[str] = Field(None, max_length=15)
    transporter_name: Optional[str] = Field(None, max_length=255)
    vehicle_number: Optional[str] = Field(None, max_length=20)
    distance_km: Optional[Decimal] = Field(None, gt=0)
    from_state: Optional[str] = Field(None, max_length=100)
    to_state: Optional[str] = Field(None, max_length=100)
    from_pincode: Optional[str] = None
    to_pincode: Optional[str] = None

    @field_validator("from_pincode", "to_pincode")
    @classmethod
    def validate_pincodes(cls, v: Optional[str]) -> Optional[str]:
        if v:
            return _validate_pincode(v)
        return v


class EWayBillResponse(BaseModel):
    """Schema representing E-Way Bill details returned by APIs."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    invoice_id: uuid.UUID
    ewb_number: Optional[str] = None
    generated_date: Optional[date] = None
    valid_until: Optional[date] = None
    status: EwayBillStatus
    transporter_id: Optional[str] = None
    transporter_name: Optional[str] = None
    vehicle_number: Optional[str] = None
    distance_km: Optional[Decimal] = None
    from_state: Optional[str] = None
    to_state: Optional[str] = None
    from_pincode: Optional[str] = None
    to_pincode: Optional[str] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime
