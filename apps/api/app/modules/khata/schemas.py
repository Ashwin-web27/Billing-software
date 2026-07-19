from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field

class KhataEntryResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(alias="companyId")
    customer_id: UUID = Field(alias="customerId")
    entry_type: str = Field(alias="entryType")
    amount: float
    entry_date: datetime = Field(alias="entryDate")
    reference_type: str | None = Field(default=None, alias="referenceType")
    reference_id: UUID | None = Field(default=None, alias="referenceId")
    notes: str | None = None
    created_at: datetime = Field(alias="createdAt")
    updated_at: datetime = Field(alias="updatedAt")

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True
    )

class KhataLedgerResponse(BaseModel):
    entries: list[KhataEntryResponse]
    opening_balance: float = Field(alias="openingBalance")
    closing_balance: float = Field(alias="closingBalance")
    total_debit: float = Field(alias="totalDebit")
    total_credit: float = Field(alias="totalCredit")

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True
    )
