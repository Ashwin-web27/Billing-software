"""
Async background task runner.

Provides a lightweight wrapper around ``asyncio.create_task`` with:
- Task registration and naming
- Status tracking (pending, running, completed, failed)
- Error logging (failures never propagate to callers)
- Easy extensibility for adding new job types

Usage::

    runner = BackgroundTaskRunner()
    runner.submit("send_invoice_email", send_email_coro(invoice_id))
    status = runner.get_status("send_invoice_email")
"""

import asyncio
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Coroutine, Dict, Optional

from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


class TaskStatus(str, Enum):
    """Possible states for a background task."""
    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class TaskInfo:
    """Metadata about a background task."""

    def __init__(self, name: str) -> None:
        self.name = name
        self.status = TaskStatus.PENDING
        self.submitted_at = datetime.now(timezone.utc)
        self.completed_at: Optional[datetime] = None
        self.error: Optional[str] = None


class BackgroundTaskRunner:
    """
    Fire-and-forget async task runner.

    Tasks are tracked in memory. The runner is designed as a singleton
    attached to the application lifespan.
    """

    def __init__(self) -> None:
        self._tasks: Dict[str, asyncio.Task] = {}
        self._info: Dict[str, TaskInfo] = {}

    def submit(
        self,
        name: str,
        coro: Coroutine[Any, Any, Any],
    ) -> None:
        """
        Schedule an async coroutine as a background task.

        Args:
            name: Human-readable identifier for the task.
            coro: The coroutine to execute in the background.
        """
        info = TaskInfo(name)
        info.status = TaskStatus.RUNNING
        self._info[name] = info

        task = asyncio.create_task(self._run(name, coro))
        self._tasks[name] = task

        logger.info("background_task_submitted", task_name=name)

    async def _run(self, name: str, coro: Coroutine[Any, Any, Any]) -> None:
        """Internal wrapper that catches exceptions and updates status."""
        info = self._info[name]
        try:
            await coro
            info.status = TaskStatus.COMPLETED
            logger.info("background_task_completed", task_name=name)
        except Exception as exc:
            info.status = TaskStatus.FAILED
            info.error = str(exc)
            logger.exception("background_task_failed", task_name=name)
        finally:
            info.completed_at = datetime.now(timezone.utc)

    def get_status(self, name: str) -> Optional[Dict[str, Any]]:
        """Return status info for a named task, or None if not found."""
        info = self._info.get(name)
        if not info:
            return None
        return {
            "name": info.name,
            "status": info.status.value,
            "submitted_at": info.submitted_at.isoformat(),
            "completed_at": info.completed_at.isoformat() if info.completed_at else None,
            "error": info.error,
        }

    def list_tasks(self) -> list[Dict[str, Any]]:
        """Return status of all tracked tasks."""
        return [self.get_status(name) for name in self._info]

    async def cancel_all(self) -> None:
        """Cancel all running tasks — called during shutdown."""
        for name, task in self._tasks.items():
            if not task.done():
                task.cancel()
                logger.info("background_task_cancelled", task_name=name)
        self._tasks.clear()


# Module-level singleton
task_runner = BackgroundTaskRunner()
