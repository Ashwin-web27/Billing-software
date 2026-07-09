"""
Security response headers middleware.

Applies industry-standard security headers to all HTTP responses:
- Strict-Transport-Security (HSTS)
- X-Frame-Options (Clickjacking protection)
- X-Content-Type-Options (Mime sniffing protection)
- X-XSS-Protection (Cross-Site Scripting protection)
- Content-Security-Policy (CSP)
- Referrer-Policy
"""

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

from app.core.config import get_settings


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Adds security headers to every response."""
    async def dispatch(
        self,
        request: Request,
        call_next: RequestResponseEndpoint,
    ) -> Response:
        response = await call_next(request)

        # 1. HSTS (only on HTTPS, but good to add if production-configured)
        settings = get_settings()
        if settings.ENVIRONMENT == "production":
            response.headers["Strict-Transport-Security"] = (
                "max-age=63072000; includeSubDomains; preload"
            )

        # 2. Clickjacking protection
        response.headers["X-Frame-Options"] = "SAMEORIGIN"

        # 3. MIME Sniffing protection
        response.headers["X-Content-Type-Options"] = "nosniff"

        # 4. XSS Protection
        response.headers["X-XSS-Protection"] = "1; mode=block"

        # 5. Referrer Policy
        response.headers["Referrer-Policy"] = "no-referrer-when-downgrade"

        # 6. Basic Content Security Policy (allows Swagger and basic self assets)
        # We make it flexible enough so that it doesn't block API documentation UI
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net; "
            "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "img-src 'self' data: https://fastapi.tiangolo.com; "
            "frame-ancestors 'self' http://localhost:3000 http://localhost:8080;"
        )

        return response
