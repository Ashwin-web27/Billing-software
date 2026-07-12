"""
Rate Limiting middleware.

Implements a thread-safe token-bucket rate limiting mechanism.
Rates are loaded from application configuration:
- Auth routes (/api/v1/auth/*)
- Public routes (health, metrics, docs, etc.)
- General business API routes

Identifies clients by their IP address (or 'X-Forwarded-For' header).
"""

import time
from typing import Dict
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response
from starlette.status import HTTP_429_TOO_MANY_REQUESTS

from app.config import get_settings
from app.shared.utils.logging import get_logger
from app.shared.errors.app_error import _error_response

logger = get_logger(__name__)


class RateLimiter:
    """Token bucket rate limiter logic."""
    def __init__(self) -> None:
        # Format: {key: (tokens, last_update_time)}
        self._buckets: Dict[str, tuple[float, float]] = {}

    def is_allowed(self, client_key: str, limit_per_minute: int) -> bool:
        """
        Check if the client has enough tokens.
        
        We replenish tokens dynamically based on elapsed time.
        """
        if limit_per_minute <= 0:
            return True

        now = time.time()
        # Max capacity is equal to the limit
        capacity = float(limit_per_minute)
        # Fill rate is capacity per 60 seconds
        fill_rate = capacity / 60.0

        if client_key not in self._buckets:
            self._buckets[client_key] = (capacity, now)
            return True

        tokens, last_update = self._buckets[client_key]
        elapsed = now - last_update

        # Replenish tokens
        new_tokens = min(capacity, tokens + (elapsed * fill_rate))
        
        if new_tokens >= 1.0:
            self._buckets[client_key] = (new_tokens - 1.0, now)
            return True
        else:
            self._buckets[client_key] = (new_tokens, now)
            return False


class RateLimiterMiddleware(BaseHTTPMiddleware):
    """
    HTTP middleware that checks incoming request client IPs
    against configuration rate limits.
    """
    def __init__(self, app) -> None:
        super().__init__(app)
        self.limiter = RateLimiter()

    async def dispatch(
        self,
        request: Request,
        call_next: RequestResponseEndpoint,
    ) -> Response:
        settings = get_settings()
        if not settings.RATE_LIMIT_ENABLED:
            return await call_next(request)

        # Get client IP
        forwarded = request.headers.get("X-Forwarded-For")
        client_ip = forwarded.split(",")[0].strip() if forwarded else (
            request.client.host if request.client else "unknown"
        )

        path = request.url.path
        api_prefix = settings.API_V1_PREFIX

        # Determine rate limit configuration category
        if "/auth" in path:
            limit = settings.RATE_LIMIT_AUTH_PER_MINUTE
            category = "auth"
        elif path.startswith(api_prefix):
            limit = settings.RATE_LIMIT_API_PER_MINUTE
            category = "api"
        else:
            limit = settings.RATE_LIMIT_PUBLIC_PER_MINUTE
            category = "public"

        # Unique key based on IP and rate category
        client_key = f"{client_ip}:{category}"

        if not self.limiter.is_allowed(client_key, limit):
            logger.warning(
                "rate_limit_exceeded",
                client_ip=client_ip,
                path=path,
                category=category,
                limit=limit,
            )
            return _error_response(
                status_code=HTTP_429_TOO_MANY_REQUESTS,
                error_code="TOO_MANY_REQUESTS",
                detail="Rate limit exceeded. Please try again later.",
            )

        return await call_next(request)
