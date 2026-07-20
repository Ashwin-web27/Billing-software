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


# ── HSN Summary (defined early — referenced by GSTR1Response & GSTR2Response) ─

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


class StateSummaryRow(BaseModel):
    state: str
    supply_type: str = Field(alias="supplyType")
    taxable_value: float = Field(alias="taxableValue")
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(alias="totalAmount")

    model_config = ConfigDict(populate_by_name=True)


class GSTR1Response(BaseModel):
    data: list[GSTR1Row]
    b2b: list[GSTR1Row] = Field(default=[])
    b2c: list[GSTR1Row] = Field(default=[])
    hsn_summary: list[HSNSummaryRow] = Field(default=[], alias="hsnSummary")
    state_summary: list[StateSummaryRow] = Field(default=[], alias="stateSummary")
    summary: dict

    model_config = ConfigDict(populate_by_name=True)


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


class GSTR2GroupedRow(BaseModel):
    vendor_gstin: str | None = Field(alias="vendorGstin")
    vendor_name: str = Field(alias="vendorName")
    hsn_sac_code: str = Field(alias="hsnSacCode")
    tax_type: str = Field(alias="taxType")
    taxable_value: float = Field(alias="taxableValue")
    cgst: float
    sgst: float
    igst: float
    total_amount: float = Field(alias="totalAmount")

    model_config = ConfigDict(populate_by_name=True)


class GSTR2Response(BaseModel):
    data: list[GSTR2Row]
    grouped_data: list[GSTR2GroupedRow] = Field(default=[], alias="groupedData")
    hsn_summary: list[HSNSummaryRow] = Field(default=[], alias="hsnSummary")
    summary: dict

    model_config = ConfigDict(populate_by_name=True)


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
