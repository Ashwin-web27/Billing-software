from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.dashboard.schemas import DashboardSummaryResponse
from app.modules.dashboard.service import DashboardService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"],
    dependencies=[require_permission("dashboard")]
)


@router.get("", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    service = DashboardService(db)
    return service.get_summary(current_user.company_id)
