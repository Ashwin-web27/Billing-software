"""
Caching abstraction interface with an in-memory fallback.
Supports key-value storage with Time-To-Live (TTL) expiration.
Provides a standard backend protocol so Redis can be swapped in easily.
"""

import time
from typing import Any, Dict, Optional, Protocol, runtime_checkable

from app.config import get_settings
from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


@runtime_checkable
class CacheBackend(Protocol):
    """Protocol for cache store implementations."""
    async def get(self, key: str) -> Optional[Any]:
        """Retrieve value from cache."""
        ...

    async def set(self, key: str, value: Any, ttl_seconds: Optional[int] = None) -> None:
        """Store value in cache."""
        ...

    async def delete(self, key: str) -> None:
        """Remove value from cache."""
        ...

    async def clear(self) -> None:
        """Clear all cache values."""
        ...


class InMemoryCacheBackend:
    """Simple in-memory cache with TTL support."""
    def __init__(self) -> None:
        # Format: {key: (value, expire_at)}
        self._store: Dict[str, tuple[Any, float]] = {}

    async def get(self, key: str) -> Optional[Any]:
        if key not in self._store:
            return None
        value, expire_at = self._store[key]
        if time.time() > expire_at:
            del self._store[key]
            return None
        return value

    async def set(self, key: str, value: Any, ttl_seconds: Optional[int] = None) -> None:
        settings = get_settings()
        ttl = ttl_seconds if ttl_seconds is not None else settings.CACHE_DEFAULT_TTL_SECONDS
        expire_at = time.time() + ttl
        self._store[key] = (value, expire_at)

    async def delete(self, key: str) -> None:
        if key in self._store:
            del self._store[key]

    async def clear(self) -> None:
        self._store.clear()


class RedisCacheBackend:
    """
    Placeholder/mock Redis backend for future deployment scaling.
    Throws a warning but falls back cleanly if Redis is not configured or fails.
    """
    def __init__(self, redis_url: str) -> None:
        self.redis_url = redis_url
        self._fallback = InMemoryCacheBackend()
        logger.warning("redis_cache_backend_initialized_as_placeholder", redis_url=redis_url)

    async def get(self, key: str) -> Optional[Any]:
        return await self._fallback.get(key)

    async def set(self, key: str, value: Any, ttl_seconds: Optional[int] = None) -> None:
        await self._fallback.set(key, value, ttl_seconds)

    async def delete(self, key: str) -> None:
        await self._fallback.delete(key)

    async def clear(self) -> None:
        await self._fallback.clear()


class CacheService:
    """Service to handle dashboard, reports and metadata caching."""
    def __init__(self) -> None:
        settings = get_settings()
        if settings.REDIS_URL:
            self._backend: CacheBackend = RedisCacheBackend(settings.REDIS_URL)
        else:
            self._backend = InMemoryCacheBackend()

    async def get(self, key: str) -> Optional[Any]:
        return await self._backend.get(key)

    async def set(self, key: str, value: Any, ttl_seconds: Optional[int] = None) -> None:
        await self._backend.set(key, value, ttl_seconds)

    async def delete(self, key: str) -> None:
        await self._backend.delete(key)

    async def clear(self) -> None:
        await self._backend.clear()

# Global cache service instance
cache_service = CacheService()
