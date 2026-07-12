"""
Lightweight async scheduler for recurring background jobs.

Uses ``asyncio.sleep`` loops to run tasks at configurable intervals.
Jobs are registered as async callables and run on the event loop.

Usage::

    scheduler = Scheduler()
    scheduler.register("daily_backup", backup_coro, interval_seconds=86400)
    await scheduler.start()   # call in lifespan startup
    await scheduler.stop()    # call in lifespan shutdown
"""

import asyncio
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable, Dict, Optional

from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


class ScheduledJob:
    """Metadata and state for a single scheduled job."""

    def __init__(
        self,
        name: str,
        func: Callable[[], Awaitable[None]],
        interval_seconds: int,
        run_on_start: bool = False,
    ) -> None:
        self.name = name
        self.func = func
        self.interval_seconds = interval_seconds
        self.run_on_start = run_on_start
        self.last_run: Optional[datetime] = None
        self.run_count: int = 0
        self.last_error: Optional[str] = None
        self._task: Optional[asyncio.Task] = None


class Scheduler:
    """
    Async task scheduler.

    Manages a registry of recurring jobs, each running on its own
    ``asyncio.Task`` with a sleep-based interval loop.
    """

    def __init__(self) -> None:
        self._jobs: Dict[str, ScheduledJob] = {}
        self._running = False

    def register(
        self,
        name: str,
        func: Callable[[], Awaitable[None]],
        interval_seconds: int,
        run_on_start: bool = False,
    ) -> None:
        """
        Register a recurring job.

        Args:
            name: Unique identifier for the job.
            func: Async callable to invoke on each cycle.
            interval_seconds: Seconds between invocations.
            run_on_start: If True, run immediately on scheduler start.
        """
        self._jobs[name] = ScheduledJob(
            name=name,
            func=func,
            interval_seconds=interval_seconds,
            run_on_start=run_on_start,
        )
        logger.info(
            "scheduler_job_registered",
            job_name=name,
            interval_seconds=interval_seconds,
        )

    async def start(self) -> None:
        """Start all registered jobs."""
        if self._running:
            return
        self._running = True
        logger.info("scheduler_starting", job_count=len(self._jobs))

        for job in self._jobs.values():
            job._task = asyncio.create_task(self._run_loop(job))

    async def stop(self) -> None:
        """Cancel all running jobs."""
        self._running = False
        for job in self._jobs.values():
            if job._task and not job._task.done():
                job._task.cancel()
                logger.info("scheduler_job_stopped", job_name=job.name)
        logger.info("scheduler_stopped")

    async def _run_loop(self, job: ScheduledJob) -> None:
        """Internal loop that sleeps and runs the job function."""
        if not job.run_on_start:
            await asyncio.sleep(job.interval_seconds)

        while self._running:
            try:
                logger.info("scheduler_job_running", job_name=job.name)
                await job.func()
                job.last_run = datetime.now(timezone.utc)
                job.run_count += 1
                job.last_error = None
                logger.info(
                    "scheduler_job_completed",
                    job_name=job.name,
                    run_count=job.run_count,
                )
            except asyncio.CancelledError:
                break
            except Exception as exc:
                job.last_error = str(exc)
                logger.exception("scheduler_job_failed", job_name=job.name)

            try:
                await asyncio.sleep(job.interval_seconds)
            except asyncio.CancelledError:
                break

    def get_status(self) -> list[Dict[str, Any]]:
        """Return status information for all registered jobs."""
        return [
            {
                "name": job.name,
                "interval_seconds": job.interval_seconds,
                "last_run": job.last_run.isoformat() if job.last_run else None,
                "run_count": job.run_count,
                "last_error": job.last_error,
                "running": job._task is not None and not job._task.done(),
            }
            for job in self._jobs.values()
        ]


# Module-level singleton
scheduler = Scheduler()
