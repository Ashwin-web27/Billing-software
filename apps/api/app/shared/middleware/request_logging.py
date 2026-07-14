"""
Request logging middleware.

Assigns a unique ``X-Request-ID`` to every incoming request and logs
the method, path, status code, and latency. The request ID is bound to
``structlog`` context variables so all log entries within the request
lifecycle carry the same correlation ID.
"""

import time
import uuid

import structlog
from starlette.middleware.base import (
    BaseHTTPMiddleware,
    RequestResponseEndpoint,
)
from starlette.requests import Request
from starlette.responses import Response

from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """
    Middleware that:

    1. Generates or reads an ``X-Request-ID`` header.
    2. Binds the request ID to ``structlog`` context vars.
    3. Logs the incoming request and outgoing response with latency.
    """

    async def dispatch(
        self,
        request: Request,
        call_next: RequestResponseEndpoint,
    ) -> Response:
        # Use client-provided request ID or generate a new one
        request_id = request.headers.get(
            "X-Request-ID", str(uuid.uuid4())
        )

        # Bind request ID to structlog context for the entire request
        structlog.contextvars.clear_contextvars()
        structlog.contextvars.bind_contextvars(request_id=request_id)

        start_time = time.perf_counter()

        logger.info(
            "request_started",
            method=request.method,
            path=str(request.url.path),
            query=str(request.url.query) if request.url.query else None,
            client_ip=request.client.host if request.client else None,
        )

        is_error = False
        try:
            response = await call_next(request)
            if response.status_code >= 400:
                is_error = True
        except Exception:
            is_error = True
            logger.exception(
                "request_failed",
                method=request.method,
                path=str(request.url.path),
            )
            # Record failed request metrics before propagating exception
            latency_ms = round((time.perf_counter() - start_time) * 1000, 2)
            from app.shared.utils.metrics_collector import metrics_collector
            metrics_collector.record_request(latency_ms, is_error=True)
            raise

        latency_ms = round((time.perf_counter() - start_time) * 1000, 2)

        from app.shared.utils.metrics_collector import metrics_collector
        metrics_collector.record_request(latency_ms, is_error=is_error)

        logger.info(
            "request_completed",
            method=request.method,
            path=str(request.url.path),
            status_code=response.status_code,
            latency_ms=latency_ms,
        )

        # Attach request ID to response headers for client-side tracing
        response.headers["X-Request-ID"] = request_id

        return response

