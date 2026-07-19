from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


# ── Filters ───────────────────────────────────────────────────────────

class GSTFilters(BaseModel):
    start_date: datetime | None = Field(default=None, alias="startDate")
    end_date: datetime | None = Field(default=None, alias="endDate")

    model_config = ConfigDict(populate_by_name=True)


# ── GSTR-1 (Sales Register) ───────────────────────────────────────────

class GSTR1Row(BaseModel):
    invoice_number: str = Field(alias="invoiceNumber")
    invoice_date: datetime = Field(alias="invoiceDate")
    customer_name: str = Field(alias="customerName")
    customer_gstin: str | None = Field(alias="customerGstin")
    place_of_supply: str = Field(alias="placeOfSupply")
    taxable_value: float = Field(alias="taxableValue")
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(alias="totalAmount")

    model_config = ConfigDict(populate_by_name=True)


class GSTR1Response(BaseModel):
    data: list[GSTR1Row]
    summary: dict


# ── GSTR-2 (Purchase Register) ────────────────────────────────────────

class GSTR2Row(BaseModel):
    po_number: str = Field(alias="poNumber")
    po_date: datetime = Field(alias="poDate")
    vendor_name: str = Field(alias="vendorName")
    vendor_gstin: str | None = Field(alias="vendorGstin")
    state: str
    taxable_value: float = Field(alias="taxableValue")
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(alias="totalAmount")

    model_config = ConfigDict(populate_by_name=True)


class GSTR2Response(BaseModel):
    data: list[GSTR2Row]
    summary: dict


# ── HSN Summary ───────────────────────────────────────────────────────

class HSNSummaryRow(BaseModel):
    hsn_sac_code: str = Field(alias="hsnSacCode")
    description: str | None = None
    uom: str
    total_quantity: float = Field(alias="totalQuantity")
    total_value: float = Field(alias="totalValue")
    taxable_value: float = Field(alias="taxableValue")
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(alias="totalAmount")

    model_config = ConfigDict(populate_by_name=True)


class HSNSummaryResponse(BaseModel):
    data: list[HSNSummaryRow]
    summary: dict


# ── GST Summary ───────────────────────────────────────────────────────

class GSTSummaryResponse(BaseModel):
    total_sales_taxable: float = Field(alias="totalSalesTaxable")
    total_sales_cgst: float = Field(alias="totalSalesCgst")
    total_sales_sgst: float = Field(alias="totalSalesSgst")
    total_sales_igst: float = Field(alias="totalSalesIgst")
    total_sales_gst: float = Field(alias="totalSalesGst")

    total_purchase_taxable: float = Field(alias="totalPurchaseTaxable")
    total_purchase_cgst: float = Field(alias="totalPurchaseCgst")
    total_purchase_sgst: float = Field(alias="totalPurchaseSgst")
    total_purchase_igst: float = Field(alias="totalPurchaseIgst")
    total_purchase_gst: float = Field(alias="totalPurchaseGst")

    net_cgst_liability: float = Field(alias="netCgstLiability")
    net_sgst_liability: float = Field(alias="netSgstLiability")
    net_igst_liability: float = Field(alias="netIgstLiability")
    net_total_liability: float = Field(alias="netTotalLiability")

    model_config = ConfigDict(populate_by_name=True)
