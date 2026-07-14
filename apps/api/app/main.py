"""
Billing & Inventory Software — Application Entry Point.

Creates and configures the FastAPI application with:
- Lifespan-managed database connections.
- CORS middleware.
- Request logging middleware.
- Centralized exception handlers.
- Health check endpoint.
- Versioned API router (``/api/v1``).
"""

from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from sqlalchemy import text

from app.modules.router import router as v1_router
from app.shared.utils.health import router as health_router
from app.config import get_settings
from app.shared.errors.app_error import register_exception_handlers, _error_response
from app.shared.utils.logging import get_logger, setup_logging
from app.db.session import AsyncSessionLocal, close_db, init_db
from app.shared.middleware.request_logging import RequestLoggingMiddleware
from app.shared.middleware.rate_limiter import RateLimiterMiddleware
from app.shared.middleware.security_headers import SecurityHeadersMiddleware

logger = get_logger(__name__)


# ==========================================================================
# Scheduled Tasks
# ==========================================================================

async def run_daily_backup() -> None:
    """Scheduled task to create a daily DB backup."""
    from app.shared.utils.backup_service import BackupService
    svc = BackupService()
    await svc.create_backup()
    svc.apply_retention_policy()


async def run_low_stock_reminder() -> None:
    """Scheduled placeholder to check low stock products."""
    pass


def setup_scheduled_tasks() -> None:
    """Register recurring tasks in the global scheduler."""
    from app.jobs.scheduler import scheduler
    # 24 hours in seconds = 86400
    scheduler.register("daily_backup", run_daily_backup, interval_seconds=86400)
    scheduler.register("low_stock_reminder", run_low_stock_reminder, interval_seconds=86400)


# ==========================================================================
# Request Size Limiter Middleware
# ==========================================================================

class RequestSizeLimitMiddleware(BaseHTTPMiddleware):
    """Enforces request payload size limits."""
    async def dispatch(self, request: Request, call_next):
        content_length = request.headers.get("content-length")
        max_size = get_settings().REQUEST_MAX_SIZE_MB * 1024 * 1024
        if content_length and int(content_length) > max_size:
            from starlette.status import HTTP_413_REQUEST_ENTITY_TOO_LARGE
            return _error_response(
                status_code=HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                error_code="REQUEST_TOO_LARGE",
                detail=f"Request body exceeds maximum allowed size of {get_settings().REQUEST_MAX_SIZE_MB} MB."
            )
        return await call_next(request)


# ==========================================================================
# Application Lifespan
# ==========================================================================

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """
    Manage application startup and shutdown.

    - **Startup**: Initialises logging, database, and schedules/starts background tasks.
    - **Shutdown**: Disposes database connection pool and cancels running background tasks.
    """
    # --- Startup ---
    setup_logging()
    logger.info("application_starting", project=get_settings().PROJECT_NAME)

    await init_db()

    # Start Scheduled Tasks
    setup_scheduled_tasks()
    from app.jobs.scheduler import scheduler
    await scheduler.start()

    logger.info("application_ready")

    yield

    # --- Shutdown ---
    logger.info("application_shutting_down")
    
    # Stop Scheduler
    from app.jobs.scheduler import scheduler
    await scheduler.stop()

    # Cancel Background tasks
    from app.jobs.task_runner import task_runner
    await task_runner.cancel_all()

    await close_db()
    logger.info("application_stopped")



# ==========================================================================
# Application Factory
# ==========================================================================

def create_app() -> FastAPI:
    """
    Build and return the fully configured FastAPI application.

    This factory pattern allows easy creation of test instances with
    overridden settings.
    """
    settings = get_settings()

    application = FastAPI(
        title=settings.PROJECT_NAME,
        description=(
            "Production-ready REST API for Billing & Inventory management "
            "tailored to Indian SMEs. Supports GST compliance, quotations, "
            "invoicing, inventory, purchase orders, and expense tracking."
        ),
        version=settings.APP_VERSION,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    # --- Security Middlewares ---
    application.add_middleware(
        TrustedHostMiddleware,
        allowed_hosts=settings.TRUSTED_HOSTS,
    )
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(RequestSizeLimitMiddleware)
    application.add_middleware(RateLimiterMiddleware)

    # --- CORS ---
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # --- Request Logging ---
    application.add_middleware(RequestLoggingMiddleware)

    # --- Exception Handlers ---
    register_exception_handlers(application)

    # --- Routers ---
    application.include_router(
        v1_router, prefix=settings.API_V1_PREFIX
    )
    application.include_router(
        health_router, prefix="/health", tags=["Health"]
    )

    return application


# Create the application instance for Uvicorn
app = create_app()

