"""
Centralized exception classes and FastAPI exception handlers.

All custom exceptions inherit from ``AppException`` and carry a machine-readable
``error_code``, an HTTP ``status_code``, and a human-readable ``detail`` message.

The handlers registered in ``register_exception_handlers`` ensure every error
response conforms to a consistent JSON envelope::

    {
        "error_code": "RESOURCE_NOT_FOUND",
        "detail": "Company with id '...' not found.",
        "status_code": 404
    }
"""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


# ==========================================================================
# Base Exception
# ==========================================================================

class AppException(Exception):
    """
    Base exception for all application-level errors.

    Attributes:
        status_code: HTTP status code to return (default 500).
        error_code: Machine-readable error identifier.
        detail: Human-readable description of the error.
    """

    def __init__(
        self,
        detail: str = "An unexpected error occurred.",
        status_code: int = 500,
        error_code: str = "INTERNAL_ERROR",
    ) -> None:
        self.detail = detail
        self.status_code = status_code
        self.error_code = error_code
        super().__init__(detail)


# ==========================================================================
# Concrete Exceptions
# ==========================================================================

class NotFoundException(AppException):
    """Raised when a requested resource does not exist (404)."""

    def __init__(
        self,
        detail: str = "Resource not found.",
        error_code: str = "RESOURCE_NOT_FOUND",
    ) -> None:
        super().__init__(
            detail=detail,
            status_code=404,
            error_code=error_code,
        )


class ConflictException(AppException):
    """Raised on unique-constraint or business-rule conflicts (409)."""

    def __init__(
        self,
        detail: str = "Resource already exists.",
        error_code: str = "RESOURCE_CONFLICT",
    ) -> None:
        super().__init__(
            detail=detail,
            status_code=409,
            error_code=error_code,
        )


class ValidationException(AppException):
    """Raised when input data fails business-logic validation (422)."""

    def __init__(
        self,
        detail: str = "Validation error.",
        error_code: str = "VALIDATION_ERROR",
    ) -> None:
        super().__init__(
            detail=detail,
            status_code=422,
            error_code=error_code,
        )


class UnauthorizedException(AppException):
    """Raised when authentication is missing or invalid (401)."""

    def __init__(
        self,
        detail: str = "Authentication required.",
        error_code: str = "UNAUTHORIZED",
    ) -> None:
        super().__init__(
            detail=detail,
            status_code=401,
            error_code=error_code,
        )


class ForbiddenException(AppException):
    """Raised when the user lacks permission for the action (403)."""

    def __init__(
        self,
        detail: str = "Permission denied.",
        error_code: str = "FORBIDDEN",
    ) -> None:
        super().__init__(
            detail=detail,
            status_code=403,
            error_code=error_code,
        )


# ==========================================================================
# Error Response Builder
# ==========================================================================

def _error_response(
    status_code: int,
    error_code: str,
    detail: Any,
) -> JSONResponse:
    """Build a consistent JSON error response."""
    return JSONResponse(
        status_code=status_code,
        content={
            "error_code": error_code,
            "detail": detail,
            "status_code": status_code,
        },
    )


# ==========================================================================
# Exception Handlers
# ==========================================================================

async def app_exception_handler(
    request: Request,
    exc: AppException,
) -> JSONResponse:
    """Handle all ``AppException`` subclasses."""
    logger.warning(
        "app_exception",
        error_code=exc.error_code,
        detail=exc.detail,
        status_code=exc.status_code,
        path=str(request.url),
    )
    return _error_response(exc.status_code, exc.error_code, exc.detail)


async def http_exception_handler(
    request: Request,
    exc: StarletteHTTPException,
) -> JSONResponse:
    """Handle Starlette/FastAPI ``HTTPException``."""
    logger.warning(
        "http_exception",
        detail=exc.detail,
        status_code=exc.status_code,
        path=str(request.url),
    )
    return _error_response(exc.status_code, "HTTP_ERROR", exc.detail)


async def validation_exception_handler(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    """
    Handle Pydantic ``RequestValidationError``.

    Returns individual field errors in a structured format.
    """
    errors = []
    for error in exc.errors():
        errors.append(
            {
                "field": " → ".join(str(loc) for loc in error["loc"]),
                "message": error["msg"],
                "type": error["type"],
            }
        )

    logger.warning(
        "validation_error",
        error_count=len(errors),
        path=str(request.url),
    )
    return _error_response(422, "VALIDATION_ERROR", errors)


async def unhandled_exception_handler(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    """
    Catch-all for truly unexpected errors.

    Logs the full traceback at ERROR level and returns a generic 500 response
    so internal details are never leaked to the client.
    """
    logger.exception(
        "unhandled_exception",
        exc_type=type(exc).__name__,
        path=str(request.url),
    )
    return _error_response(
        500,
        "INTERNAL_ERROR",
        "An unexpected error occurred. Please try again later.",
    )


def register_exception_handlers(app: FastAPI) -> None:
    """
    Register all exception handlers on the FastAPI application instance.

    Call this during application startup (in ``main.py``).
    """
    app.add_exception_handler(AppException, app_exception_handler)
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)
    app.add_exception_handler(
        RequestValidationError, validation_exception_handler
    )
    app.add_exception_handler(Exception, unhandled_exception_handler)
