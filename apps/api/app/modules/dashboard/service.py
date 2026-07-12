import uuid
from typing import Dict, Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.logging import get_logger
from app.modules.dashboard.repository import DashboardRepository
from app.modules.dashboard.schemas import DashboardMetricsResponse

logger = get_logger(__name__)


class DashboardService:
    """
    Service layer for Dashboard metrics.
    Delegates all aggregation to DashboardRepository and formats the response.
    """

    def __init__(self) -> None:
        self.repo = DashboardRepository()

    async def get_dashboard_metrics(
        self, db: AsyncSession, *, company_id: uuid.UUID
    ) -> DashboardMetricsResponse:
        """Retrieve all dashboard KPIs for the given company."""
        logger.info("dashboard_metrics_requested", company_id=str(company_id))

        raw = await self.repo.get_metrics(db, company_id)

        return DashboardMetricsResponse(**raw)
