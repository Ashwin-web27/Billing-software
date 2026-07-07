"""
Database session dependency for FastAPI.

Provides an ``AsyncSession`` scoped to each request. The session is
automatically committed on success and rolled back on exception.

Usage in route handlers::

    @router.get("/items")
    async def list_items(db: AsyncSession = Depends(get_db)):
        result = await db.execute(select(Item))
        return result.scalars().all()
"""

from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal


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
