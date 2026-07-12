import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class TaxConfigurationBase(BaseModel):
    tax_name: str = Field(..., min_length=1, max_length=100)
    tax_type: str = Field(..., pattern="^(GST|IGST|CGST|SGST|CESS)$")
    tax_percentage: Decimal = Field(..., ge=0, le=100)
    status: str = Field("Active", pattern="^(Active|Inactive)$")
    is_default: bool = Field(default=False)
    description: Optional[str] = Field(None, max_length=500)
    display_order: int = Field(default=0, ge=0)


class TaxConfigurationCreate(TaxConfigurationBase):
    pass


class TaxConfigurationUpdate(BaseModel):
    tax_name: Optional[str] = Field(None, min_length=1, max_length=100)
    tax_type: Optional[str] = Field(None, pattern="^(GST|IGST|CGST|SGST|CESS)$")
    tax_percentage: Optional[Decimal] = Field(None, ge=0, le=100)
    status: Optional[str] = Field(None, pattern="^(Active|Inactive)$")
    is_default: Optional[bool] = None
    description: Optional[str] = Field(None, max_length=500)
    display_order: Optional[int] = Field(None, ge=0)


class TaxConfigurationResponse(TaxConfigurationBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    company_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    created_by: Optional[uuid.UUID]
    updated_by: Optional[uuid.UUID]
