"""
Health check endpoints for the application, database, and host system.
"""

import os
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies.db import get_db
from app.core.config import get_settings
from app.utils.metrics_collector import metrics_collector

router = APIRouter()

@router.get(
    "",
    summary="General health check",
    description="Returns simple status check for the application.",
)
async def health_check() -> dict:
    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "version": get_settings().APP_VERSION,
    }


@router.get(
    "/database",
    summary="Database health check",
    description="Performs a query check against the database.",
)
async def database_health(db: AsyncSession = Depends(get_db)) -> dict:
    db_status = "healthy"
    detail = "Successfully queried SELECT 1"
    try:
        await db.execute(text("SELECT 1"))
    except Exception as e:
        db_status = "unhealthy"
        detail = str(e)

    return {
        "status": "healthy" if db_status == "healthy" else "unhealthy",
        "database": db_status,
        "detail": detail,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get(
    "/system",
    summary="System metrics and health",
    description="Returns host system CPU, memory, and disk usage.",
)
async def system_health() -> dict:
    cpu_percent = 0.0
    memory_percent = 0.0
    disk_percent = 0.0

    try:
        import psutil
        cpu_percent = psutil.cpu_percent(interval=None)
        memory = psutil.virtual_memory()
        memory_percent = memory.percent
        disk = psutil.disk_usage("/")
        disk_percent = disk.percent
    except ImportError:
        # Fallback if psutil is not available
        pass

    return {
        "status": "healthy",
        "cpu_usage_percent": cpu_percent,
        "memory_usage_percent": memory_percent,
        "disk_usage_percent": disk_percent,
        "metrics": metrics_collector.get_metrics(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
