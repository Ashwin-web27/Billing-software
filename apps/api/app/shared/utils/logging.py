"""
Structured logging configuration using ``structlog``.

Produces:
- **Development**: Coloured, human-readable console output.
- **Production**: JSON lines for ingestion by log aggregators (ELK, Datadog, etc.).

Every log entry automatically includes a timestamp, log level, logger name,
and (when available) the ``request_id`` bound by the request-logging middleware.
"""

import logging
import sys

import structlog

from app.config import get_settings


def setup_logging() -> None:
    """
    Configure ``structlog`` and the Python stdlib ``logging`` root logger.

    Call this **once** at application startup (in the lifespan handler).
    """
    settings = get_settings()
    is_development = settings.DEBUG
    log_level = getattr(logging, settings.LOG_LEVEL, logging.INFO)

    # --- Shared processors applied to every log event ---
    shared_processors: list[structlog.types.Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.UnicodeDecoder(),
    ]

    if is_development:
        # Coloured, padded output for local development
        renderer: structlog.types.Processor = (
            structlog.dev.ConsoleRenderer(colors=True)
        )
    else:
        # Machine-readable JSON for production
        renderer = structlog.processors.JSONRenderer()

    structlog.configure(
        processors=[
            *shared_processors,
            structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
        ],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )

    # --- Configure stdlib root logger to use structlog formatting ---
    formatter = structlog.stdlib.ProcessorFormatter(
        processor=renderer,
        foreign_pre_chain=shared_processors,
    )

    # Console handler
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setFormatter(formatter)

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.addHandler(console_handler)

    # Optional Rotating File handler for production
    if settings.LOG_FILE_PATH:
        from logging.handlers import RotatingFileHandler
        import os
        
        log_dir = os.path.dirname(settings.LOG_FILE_PATH)
        if log_dir:
            os.makedirs(log_dir, exist_ok=True)
            
        file_handler = RotatingFileHandler(
            settings.LOG_FILE_PATH,
            maxBytes=settings.LOG_FILE_MAX_BYTES,
            backupCount=settings.LOG_FILE_BACKUP_COUNT,
            encoding="utf-8",
        )
        # Apply the same structlog formatter for machine-readable logs
        file_handler.setFormatter(formatter)
        root_logger.addHandler(file_handler)

    root_logger.setLevel(log_level)

    # Quiet down noisy third-party loggers
    for noisy in ("uvicorn.access", "sqlalchemy.engine", "asyncpg"):
        logging.getLogger(noisy).setLevel(logging.WARNING)



def get_logger(name: str) -> structlog.stdlib.BoundLogger:
    """
    Return a named ``structlog`` logger.

    Usage::

        from app.shared.utils.logging import get_logger
        logger = get_logger(__name__)
        logger.info("order_created", order_id=order_id)
    """
    return structlog.get_logger(name)
