"""
Dashboard API controller.

Provides a single endpoint returning all KPI metrics for the
company dashboard widget.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import RequireStaff
from app.db.session import get_db
from app.db.models.company import User
from app.modules.dashboard.schemas import DashboardMetricsResponse
from app.modules.dashboard.service import DashboardService

router = APIRouter()


@router.get(
    "/",
    response_model=DashboardMetricsResponse,
    summary="Get dashboard metrics",
    description=(
        "Returns today's sales, purchases, expenses, payments received, "
        "current stock value, entity counts, pending payments, low-stock "
        "indicators, monthly revenue and monthly profit for the logged-in "
        "user's company."
    ),
)
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(RequireStaff),
) -> DashboardMetricsResponse:
    """Return aggregated dashboard KPIs."""
    service = DashboardService()
    return await service.get_dashboard_metrics(
        db, company_id=current_user.company_id
    )
