from fastapi import APIRouter, Depends, Query, Response, status
from app.db.session import get_db
from app.modules.reports.schemas import (
    ReportFilters,
    SalesReportResponse,
    PurchaseReportResponse,
    InventoryReportResponse,
    FinancialReportResponse,
)
from app.modules.reports.service import ReportsService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/reports",
    tags=["Reports"],
    dependencies=[require_permission("customers")]  # Customers permission also covers reports/khata/quotations/invoices
)


@router.get("/sales", response_model=SalesReportResponse)
def get_sales_report(
    filters: ReportFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
) -> SalesReportResponse:
    return ReportsService(db).get_sales_report(current_user.company_id, filters)


@router.get("/purchases", response_model=PurchaseReportResponse)
def get_purchase_report(
    filters: ReportFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
) -> PurchaseReportResponse:
    return ReportsService(db).get_purchase_report(current_user.company_id, filters)


@router.get("/inventory", response_model=InventoryReportResponse)
def get_inventory_report(
    filters: ReportFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
) -> InventoryReportResponse:
    return ReportsService(db).get_inventory_report(current_user.company_id, filters)


@router.get("/financial", response_model=FinancialReportResponse)
def get_financial_report(
    filters: ReportFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
) -> FinancialReportResponse:
    return ReportsService(db).get_financial_report(current_user.company_id, filters)


@router.get("/export/{report_type}")
def export_report(
    report_type: str,
    format: str = Query(default="csv", regex="^(csv|pdf)$"),
    filters: ReportFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
):
    service = ReportsService(db)
    if format == "pdf":
        pdf_bytes = service.export_report_pdf(current_user.company_id, report_type, filters)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={report_type}_report.pdf"}
        )
    else:
        csv_bytes = service.export_report_csv(current_user.company_id, report_type, filters)
        return Response(
            content=csv_bytes,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={report_type}_report.csv"}
        )
