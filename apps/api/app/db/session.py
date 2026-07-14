"""
Async database engine and session factory.

Provides:
- ``async_engine``: The SQLAlchemy async engine (created lazily).
- ``AsyncSessionLocal``: A session factory producing ``AsyncSession`` instances.
- ``init_db`` / ``close_db``: Lifespan hooks for engine management.
"""

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.config import get_settings
from app.shared.utils.logging import get_logger

logger = get_logger(__name__)

settings = get_settings()

async_engine = create_async_engine(
    settings.DATABASE_URL,
    pool_size=settings.DB_POOL_SIZE,
    max_overflow=settings.DB_MAX_OVERFLOW,
    pool_timeout=settings.DB_POOL_TIMEOUT,
    pool_pre_ping=True,
    echo=settings.DEBUG,
)

AsyncSessionLocal: async_sessionmaker[AsyncSession] = async_sessionmaker(
    bind=async_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def init_db() -> None:
    """
    Verify the database connection.

    Called once during application startup via the FastAPI lifespan.
    """
    logger.info(
        "database_init",
        pool_size=settings.DB_POOL_SIZE,
        max_overflow=settings.DB_MAX_OVERFLOW,
    )
    # Perform a quick pre-flight test connection
    from sqlalchemy import text
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        logger.info("database_ready")
    except Exception as e:
        logger.error("database_connection_failed", error=str(e))
        raise e


async def close_db() -> None:
    """
    Dispose of the async engine and release all pooled connections.

    Called once during application shutdown via the FastAPI lifespan.
    """
    global async_engine
    if async_engine is not None:
        await async_engine.dispose()
        logger.info("database_closed")



# --- DB Dependency (moved from dependencies/db.py) ---
from collections.abc import AsyncGenerator


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """
    Yield an ``AsyncSession`` and manage its lifecycle.

    - On normal exit: commits the transaction.
    - On exception: rolls back the transaction.
    - Always: closes the session.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
