"""Redis-backed request limits for sensitive endpoints."""

from __future__ import annotations

import hashlib

from redis import Redis
from redis.exceptions import RedisError

from app.config import settings


class RateLimitExceededError(Exception):
    pass


class LoginRateLimiter:
    """Allow at most five login attempts from an IP in a 15-minute window."""

    limit = 5
    window_seconds = 15 * 60

    def __init__(self) -> None:
        self.client = Redis.from_url(settings.redis_url, decode_responses=True)

    def enforce(self, ip_address: str) -> None:
        fingerprint = hashlib.sha256(ip_address.encode("utf-8")).hexdigest()
        key = f"auth:login-attempts:{fingerprint}"
        try:
            count = self.client.incr(key)
            if count == 1:
                self.client.expire(key, self.window_seconds)
        except RedisError:
            # Authentication must not silently become unprotected when its
            # configured rate-limit store is unavailable.
            raise RateLimitExceededError()

        if count > self.limit:
            raise RateLimitExceededError()
