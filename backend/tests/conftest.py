"""
Pytest configuration and shared fixtures for async database testing.

Uses pytest-asyncio 0.26+ with session-scoped loop via ``loop_scope``.
Automatically creates a ``billing_db_test`` database, enables required
PostgreSQL extensions, and provides a transactional ``db_session`` that
rolls back after each test for isolation.
"""

import pytest
import pytest_asyncio
from typing import AsyncGenerator

from fastapi import FastAPI
from httpx import AsyncClient, ASGITransport
from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import Settings, get_settings
from app.db.base import Base
from app.dependencies.db import get_db
from main import create_app

# Import all models so Base.metadata is fully populated
import app.models  # noqa: F401


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------

@pytest.fixture(scope="session")
def test_settings() -> Settings:
    """Return a Settings instance pointing at the test database."""
    settings = get_settings()
    if "billing_db" in settings.DATABASE_URL:
        test_url = settings.DATABASE_URL.replace("billing_db", "billing_db_test")
    else:
        test_url = settings.DATABASE_URL + "_test"

    return Settings(
        DATABASE_URL=test_url,
        DEBUG=True,
        LOG_LEVEL="WARNING",
    )


# ---------------------------------------------------------------------------
# Database engine (session-scoped)
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def test_engine(test_settings: Settings):
    """
    Create the test database (if needed), enable extensions, and
    build all tables from ORM metadata.
    """
    # 1. Create the test database via the default 'postgres' database
    admin_url = test_settings.DATABASE_URL.rsplit("/", 1)[0] + "/postgres"
    admin_engine = create_async_engine(admin_url, isolation_level="AUTOCOMMIT")
    async with admin_engine.connect() as conn:
        # Check if database exists first
        result = await conn.execute(
            text("SELECT 1 FROM pg_database WHERE datname = 'billing_db_test'")
        )
        if not result.scalar():
            await conn.execute(text("CREATE DATABASE billing_db_test"))
    await admin_engine.dispose()

    # 2. Create the test engine
    engine = create_async_engine(test_settings.DATABASE_URL, echo=False)

    # 3. Enable extensions and create tables
    async with engine.connect() as conn:
        async with conn.begin():
            await conn.execute(text('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"'))
            await conn.execute(text('CREATE EXTENSION IF NOT EXISTS "citext"'))
        
        try:
            async with conn.begin():
                await conn.run_sync(Base.metadata.drop_all)
        except Exception:
            pass

        async with conn.begin():
            await conn.run_sync(Base.metadata.create_all)

    yield engine

    # Teardown: drop tables and dispose
    async with engine.connect() as conn:
        try:
            async with conn.begin():
                await conn.run_sync(Base.metadata.drop_all)
        except Exception:
            pass
    await engine.dispose()


# ---------------------------------------------------------------------------
# Database session (function-scoped, transactional with rollback)
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture(loop_scope="session")
async def db_session(test_engine) -> AsyncGenerator[AsyncSession, None]:
    """
    Provide a transactional ``AsyncSession`` for each test.

    A SAVEPOINT is used so that the test's writes are rolled back
    at the end, keeping test isolation without dropping/recreating tables.
    """
    # Open a real connection and begin a transaction
    conn = await test_engine.connect()
    txn = await conn.begin()

    # Bind a session to this connection
    session = AsyncSession(bind=conn, expire_on_commit=False)

    yield session

    # Teardown: close session, rollback txn, close connection
    await session.close()
    await txn.rollback()
    await conn.close()


# ---------------------------------------------------------------------------
# FastAPI test app + HTTP client
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture(loop_scope="session")
async def app_instance(db_session: AsyncSession) -> FastAPI:
    """FastAPI app with the DB dependency overridden to use the test session."""
    app = create_app()

    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    yield app
    app.dependency_overrides.clear()


@pytest_asyncio.fixture(loop_scope="session")
async def client(app_instance: FastAPI) -> AsyncGenerator[AsyncClient, None]:
    """Async HTTP client for testing API endpoints."""
    async with AsyncClient(
        transport=ASGITransport(app=app_instance), base_url="http://test"
    ) as ac:
        yield ac
