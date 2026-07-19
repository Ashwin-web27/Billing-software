from fastapi import APIRouter, Depends, Query, Response, status
from app.db.session import get_db
from app.modules.gst.schemas import (
    GSTFilters,
    GSTR1Response,
    GSTR2Response,
    HSNSummaryResponse,
    GSTSummaryResponse,
)
from app.modules.gst.service import GSTService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/gst",
    tags=["GST Reports"],
    dependencies=[require_permission("settings")]  # Settings covers settings/taxes/GST reports config
)


@router.get("/gstr1", response_model=GSTR1Response)
def get_gstr1(
    filters: GSTFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
) -> GSTR1Response:
    return GSTService(db).get_gstr1(current_user.company_id, filters)


@router.get("/gstr2", response_model=GSTR2Response)
def get_gstr2(
    filters: GSTFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
) -> GSTR2Response:
    return GSTService(db).get_gstr2(current_user.company_id, filters)


@router.get("/hsn-summary", response_model=HSNSummaryResponse)
def get_hsn_summary(
    filters: GSTFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
) -> HSNSummaryResponse:
    return GSTService(db).get_hsn_summary(current_user.company_id, filters)


@router.get("/summary", response_model=GSTSummaryResponse)
def get_summary(
    filters: GSTFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
) -> GSTSummaryResponse:
    return GSTService(db).get_summary(current_user.company_id, filters)


@router.get("/export/{report_type}")
def export_gst(
    report_type: str,
    format: str = Query(default="csv", regex="^(csv|pdf)$"),
    filters: GSTFilters = Depends(),
    current_user: CurrentUser = None,
    db=Depends(get_db),
):
    service = GSTService(db)
    if format == "pdf":
        pdf_bytes = service.export_gst_pdf(current_user.company_id, report_type, filters)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={report_type}_report.pdf"}
        )
    else:
        csv_bytes = service.export_gst_csv(current_user.company_id, report_type, filters)
        return Response(
            content=csv_bytes,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename={report_type}_report.csv"}
        )
