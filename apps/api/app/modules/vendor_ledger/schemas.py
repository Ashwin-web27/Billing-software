from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field

class VendorLedgerEntryResponse(BaseModel):
    id: UUID
    company_id: UUID = Field(alias="companyId")
    vendor_id: UUID = Field(alias="vendorId")
    entry_type: str = Field(alias="entryType")
    reference_type: str | None = Field(default=None, alias="referenceType")
    reference_id: UUID | None = Field(default=None, alias="referenceId")
    reference_number: str | None = Field(default=None, alias="referenceNumber")
    amount: float
    running_balance: float = Field(alias="runningBalance")
    entry_date: datetime = Field(alias="entryDate")
    created_at: datetime = Field(alias="createdAt")

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True
    )

class VendorLedgerResponse(BaseModel):
    entries: list[VendorLedgerEntryResponse]
    opening_balance: float = Field(alias="openingBalance")
    closing_balance: float = Field(alias="closingBalance")
    total_debit: float = Field(alias="totalDebit")
    total_credit: float = Field(alias="totalCredit")

    model_config = ConfigDict(
        populate_by_name=True,
        from_attributes=True
    )

class VendorLedgerEntryInput(BaseModel):
    entry_type: str = Field(alias="entryType", description="Must be one of: opening_balance, purchase_order, payment, credit_note, debit_note, purchase_return, adjustment")
    amount: float = Field(description="Positive for DEBIT (increases payable), Negative for CREDIT (decreases payable)")
    reference_type: str | None = Field(default=None, alias="referenceType")
    reference_id: UUID | None = Field(default=None, alias="referenceId")
    reference_number: str | None = Field(default=None, alias="referenceNumber")
    description: str | None = Field(default=None)

    model_config = ConfigDict(
        populate_by_name=True
    )
