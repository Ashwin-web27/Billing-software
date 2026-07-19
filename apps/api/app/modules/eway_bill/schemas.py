from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


class EwayBillInput(BaseModel):
    invoice_id: UUID = Field(alias="invoiceId")
    vehicle_number: str = Field(alias="vehicleNumber", max_length=20)
    transporter_name: str | None = Field(default=None, alias="transporterName", max_length=255)
    transporter_id: str | None = Field(default=None, alias="transporterId", max_length=50)
    distance_km: float = Field(alias="distanceKm", gt=0)

    model_config = ConfigDict(populate_by_name=True)


class EwayBillCancelInput(BaseModel):
    reason: str = Field(max_length=255)


class EwayBillResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(alias="companyId")
    invoice_id: UUID = Field(alias="invoiceId")
    invoice_number: str | None = Field(default=None, alias="invoiceNumber")
    customer_name: str | None = Field(default=None, alias="customerName")
    eway_bill_number: str | None = Field(default=None, alias="ewayBillNumber")
    status: str
    vehicle_number: str = Field(alias="vehicleNumber")
    transporter_name: str | None = Field(default=None, alias="transporterName")
    transporter_id: str | None = Field(default=None, alias="transporterId")
    distance_km: float = Field(alias="distanceKm")
    generated_at: datetime = Field(alias="generatedAt")
    valid_until: datetime = Field(alias="validUntil")
    cancelled_at: datetime | None = Field(default=None, alias="cancelledAt")
    cancel_reason: str | None = Field(default=None, alias="cancelReason")
    created_at: datetime = Field(alias="createdAt")
    updated_at: datetime = Field(alias="updatedAt")

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class PaginationMeta(BaseModel):
    page: int
    limit: int
    total: int


class EwayBillListResponse(BaseModel):
    data: list[EwayBillResponse]
    meta: PaginationMeta
