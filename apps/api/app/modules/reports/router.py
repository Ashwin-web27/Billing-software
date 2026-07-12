"""
Reports & Analytics API controller.

Provides endpoints for:
- Sales, Purchases, Inventory, Customer, Vendor, Expense reports
- GST tax liability reports (monthly / quarterly / yearly)
- Payment collection reports
- Profit & Loss statement
- Chart-friendly JSON data endpoints
- CSV / Excel / PDF export
"""

import uuid
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireStaff
from app.db.base import InvoiceStatus, PaymentMethod
from app.db.session import get_db
from app.db.models.company import User
from app.modules.reports.schemas import (
    ChartDataPoint,
    CustomerReportItem,
    ExpenseReportResponse,
    GstReportResponse,
    InventoryReportResponse,
    PaymentReportResponse,
    ProfitLossReportResponse,
    PurchaseReportResponse,
    SalesReportResponse,
    VendorReportItem,
    QuotationReportResponse,
)
from app.modules.reports.service import ReportService

router = APIRouter()

# Page visibility is managed on the frontend per staff account. API access here
# accepts any active staff user and remains company-scoped in the service layer.
RequireFinancial = RequireStaff


# -----------------------------------------------------------------------
# Sales Report
# -----------------------------------------------------------------------

@router.get(
    "/sales",
    response_model=SalesReportResponse,
    summary="Sales report",
    description=(
        "Aggregate invoice count, total sales, GST collected, discounts "
        "and net revenue. Supports date range, customer and status filters."
    ),
)
async def sales_report(
    from_date: Optional[date] = Query(None, description="Start date filter"),
    to_date: Optional[date] = Query(None, description="End date filter"),
    customer_id: Optional[uuid.UUID] = Query(None, description="Filter by customer"),
    status: Optional[InvoiceStatus] = Query(None, description="Filter by invoice status"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireFinancial),
) -> SalesReportResponse:
    svc = ReportService()
    return await svc.get_sales_report(
        db,
        company_id=current_user.company_id,
        from_date=from_date,
        to_date=to_date,
        customer_id=customer_id,
        status=status,
    )


# -----------------------------------------------------------------------
# Purchase Report
# -----------------------------------------------------------------------

@router.get(
    "/purchases",
    response_model=PurchaseReportResponse,
    summary="Purchase report",
    description=(
        "Aggregate purchase count, total value, GST paid, vendor-wise "
        "and monthly summaries."
    ),
)
async def purchase_report(
    from_date: Optional[date] = Query(None, description="Start date filter"),
    to_date: Optional[date] = Query(None, description="End date filter"),
    vendor_id: Optional[uuid.UUID] = Query(None, description="Filter by vendor"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireFinancial),
) -> PurchaseReportResponse:
    svc = ReportService()
    return await svc.get_purchase_report(
        db,
        company_id=current_user.company_id,
        from_date=from_date,
        to_date=to_date,
        vendor_id=vendor_id,
    )


# -----------------------------------------------------------------------
# Inventory Report
# -----------------------------------------------------------------------

@router.get(
    "/inventory",
    response_model=InventoryReportResponse,
    summary="Inventory report",
    description=(
        "Current stock levels, inventory valuation, recent stock movements, "
        "low-stock and out-of-stock products, fast and slow movers."
    ),
)
async def inventory_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> InventoryReportResponse:
    svc = ReportService()
    return await svc.get_inventory_report(db)


# -----------------------------------------------------------------------
# Customer Report
# -----------------------------------------------------------------------

@router.get(
    "/customers",
    response_model=List[CustomerReportItem],
    summary="Customer report",
    description=(
        "Customer-wise sales volume, outstanding balance, invoice count, "
        "last purchase date. Sorted by total sales descending."
    ),
)
async def customer_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireFinancial),
) -> List[CustomerReportItem]:
    svc = ReportService()
    return await svc.get_customer_report(
        db, company_id=current_user.company_id,
    )


# -----------------------------------------------------------------------
# Vendor Report
# -----------------------------------------------------------------------

@router.get(
    "/vendors",
    response_model=List[VendorReportItem],
    summary="Vendor report",
    description=(
        "Vendor purchase summary including PO count, total purchases "
        "and pending PO count."
    ),
)
async def vendor_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireFinancial),
) -> List[VendorReportItem]:
    svc = ReportService()
    return await svc.get_vendor_report(
        db, company_id=current_user.company_id,
    )


# -----------------------------------------------------------------------
# Expense Report
# -----------------------------------------------------------------------

@router.get(
    "/expenses",
    response_model=ExpenseReportResponse,
    summary="Expense report",
    description=(
        "Category-wise expenses, monthly summaries and expense trends."
    ),
)
async def expense_report(
    from_date: Optional[date] = Query(None, description="Start date filter"),
    to_date: Optional[date] = Query(None, description="End date filter"),
    category: Optional[str] = Query(None, description="Filter by expense category"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireFinancial),
) -> ExpenseReportResponse:
    svc = ReportService()
    return await svc.get_expense_report(
        db,
        company_id=current_user.company_id,
        from_date=from_date,
        to_date=to_date,
        category=category,
    )


# -----------------------------------------------------------------------
# GST Report
# -----------------------------------------------------------------------

@router.get(
    "/gst",
    response_model=GstReportResponse,
    summary="GST report",
    description=(
        "CGST, SGST, IGST collected on sales; GST paid on purchases "
        "and expenses; net GST liability. Supports monthly, quarterly "
        "and yearly period filters."
    ),
)
async def gst_report(
    period: str = Query("yearly", description="Period type: monthly, quarterly, yearly"),
    year: Optional[int] = Query(None, description="Fiscal year"),
    month_or_quarter: Optional[int] = Query(
        None, description="Month (1-12) or quarter (1-4) number"
    ),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireFinancial),
) -> GstReportResponse:
    svc = ReportService()
    return await svc.get_gst_report(
        db,
        company_id=current_user.company_id,
        period=period,
        year=year,
        month_or_quarter=month_or_quarter,
    )


# -----------------------------------------------------------------------
# Payment Report
# -----------------------------------------------------------------------

@router.get(
    "/payments",
    response_model=PaymentReportResponse,
    summary="Payment report",
    description=(
        "Received, pending and overdue payments; payment-method breakdown; "
        "monthly collection trends."
    ),
)
async def payment_report(
    from_date: Optional[date] = Query(None, description="Start date filter"),
    to_date: Optional[date] = Query(None, description="End date filter"),
    method: Optional[PaymentMethod] = Query(None, description="Filter by payment method"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireFinancial),
) -> PaymentReportResponse:
    svc = ReportService()
    return await svc.get_payment_report(
        db,
        company_id=current_user.company_id,
        from_date=from_date,
        to_date=to_date,
        method=method,
    )


# -----------------------------------------------------------------------
# Profit & Loss
# -----------------------------------------------------------------------

@router.get(
    "/profit-loss",
    response_model=ProfitLossReportResponse,
    summary="Profit & Loss statement",
    description=(
        "Revenue, COGS (cost of goods sold), expenses, gross profit "
        "and net profit. Supports date-range filters."
    ),
)
async def profit_loss_report(
    from_date: Optional[date] = Query(None, description="Start date filter"),
    to_date: Optional[date] = Query(None, description="End date filter"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireFinancial),
) -> ProfitLossReportResponse:
    svc = ReportService()
    return await svc.get_profit_loss(
        db,
        company_id=current_user.company_id,
        from_date=from_date,
        to_date=to_date,
    )


# -----------------------------------------------------------------------
# Chart Data
# -----------------------------------------------------------------------

@router.get(
    "/charts/{chart_name}",
    response_model=List[ChartDataPoint],
    summary="Chart data",
    description=(
        "Returns chart-friendly JSON arrays. Supported chart names: "
        "sales-by-month, revenue-by-month, expense-trend, purchase-trend, "
        "top-selling-products, top-customers, payment-trend, inventory-trend."
    ),
)
async def chart_data(
    chart_name: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> List[ChartDataPoint]:
    svc = ReportService()
    return await svc.get_chart_data(
        db, company_id=current_user.company_id, chart_name=chart_name,
    )


# -----------------------------------------------------------------------
# Export
# -----------------------------------------------------------------------

@router.get(
    "/export",
    summary="Export report",
    description=(
        "Download a report as CSV, Excel (XML Spreadsheet) or text/PDF. "
        "Query parameters: report_type (sales, purchases, customers, "
        "vendors, expenses, gst, payments, profit-loss), "
        "format (csv, excel, pdf), from_date, to_date."
    ),
)
async def export_report(
    report_type: str = Query(..., description="Report type to export"),
    format: str = Query("csv", description="Export format: csv, excel, pdf"),
    from_date: Optional[date] = Query(None, description="Start date filter"),
    to_date: Optional[date] = Query(None, description="End date filter"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireFinancial),
) -> Response:
    svc = ReportService()
    content, content_type, filename = await svc.export_report(
        db,
        company_id=current_user.company_id,
        report_type=report_type,
        export_format=format,
        from_date=from_date,
        to_date=to_date,
    )
    return Response(
        content=content,
        media_type=content_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get(
    "/quotations",
    response_model=QuotationReportResponse,
    summary="Quotation Conversion Report",
)
async def quotation_report(
    from_date: Optional[date] = Query(None, description="Start date filter"),
    to_date: Optional[date] = Query(None, description="End date filter"),
    customer_id: Optional[uuid.UUID] = Query(None, description="Filter by customer"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> QuotationReportResponse:
    """Get quotation conversion metrics, trends and customer summaries."""
    svc = ReportService()
    return await svc.get_quotation_report(
        db,
        company_id=current_user.company_id,
        from_date=from_date,
        to_date=to_date,
        customer_id=customer_id,
    )
