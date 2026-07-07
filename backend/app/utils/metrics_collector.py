"""
Metrics collector for tracking request counts, errors, database status,
system resource usage, and application uptime.
"""

import time
from datetime import datetime, timezone
from typing import Dict, Any

from app.core.config import get_settings

# Simple in-memory storage for global application metrics
class MetricsCollector:
    """Collects and stores API metrics in memory."""
    def __init__(self) -> None:
        self.start_time = datetime.now(timezone.utc)
        self.request_count = 0
        self.error_count = 0
        self.response_times: list[float] = []

    def record_request(self, duration_ms: float, is_error: bool = False) -> None:
        """Record metrics for an incoming API request."""
        self.request_count += 1
        if is_error:
            self.error_count += 1
        self.response_times.append(duration_ms)
        # Keep only the last 1000 response times to manage memory
        if len(self.response_times) > 1000:
            self.response_times.pop(0)

    def get_metrics(self) -> Dict[str, Any]:
        """Compile and return current metrics data."""
        avg_response_time = (
            sum(self.response_times) / len(self.response_times)
            if self.response_times else 0.0
        )
        uptime = (datetime.now(timezone.utc) - self.start_time).total_seconds()

        return {
            "uptime_seconds": round(uptime, 2),
            "total_requests": self.request_count,
            "total_errors": self.error_count,
            "average_response_time_ms": round(avg_response_time, 2),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "version": get_settings().APP_VERSION,
        }

# Global metrics collector instance
metrics_collector = MetricsCollector()
