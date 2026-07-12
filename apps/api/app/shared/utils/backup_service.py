"""
Database backup utility service.

Uses ``pg_dump`` to create PostgreSQL backups. Supports:
- Manual backup trigger
- Retention policy (delete backups older than N days)
- Restore placeholder for future implementation

All paths and retention settings come from ``Settings``.
"""

import asyncio
import os
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import List, Optional
from urllib.parse import urlparse

from app.config import get_settings
from app.shared.utils.logging import get_logger

logger = get_logger(__name__)


class BackupService:
    """Database backup and retention service."""

    def __init__(self) -> None:
        self._settings = get_settings()

    def _parse_db_url(self) -> dict:
        """Extract host, port, user, password, dbname from DATABASE_URL."""
        url = self._settings.DATABASE_URL.replace(
            "postgresql+asyncpg://", "postgresql://"
        )
        parsed = urlparse(url)
        return {
            "host": parsed.hostname or "localhost",
            "port": str(parsed.port or 5432),
            "user": parsed.username or "postgres",
            "password": parsed.password or "",
            "dbname": parsed.path.lstrip("/") if parsed.path else "billing_db",
        }

    async def create_backup(self) -> Optional[str]:
        """
        Create a pg_dump backup file.

        Returns the backup file path on success, or None on failure.
        """
        backup_dir = Path(self._settings.BACKUP_DIR)
        backup_dir.mkdir(parents=True, exist_ok=True)

        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        db_info = self._parse_db_url()
        filename = f"backup_{db_info['dbname']}_{timestamp}.sql"
        filepath = backup_dir / filename

        env = os.environ.copy()
        env["PGPASSWORD"] = db_info["password"]

        cmd = [
            "pg_dump",
            "-h", db_info["host"],
            "-p", db_info["port"],
            "-U", db_info["user"],
            "-d", db_info["dbname"],
            "-f", str(filepath),
            "--no-owner",
            "--no-acl",
        ]

        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                env=env,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await proc.communicate()

            if proc.returncode == 0:
                size = filepath.stat().st_size
                logger.info(
                    "backup_created",
                    filepath=str(filepath),
                    size_bytes=size,
                )
                return str(filepath)
            else:
                logger.error(
                    "backup_failed",
                    returncode=proc.returncode,
                    stderr=stderr.decode(),
                )
                return None
        except FileNotFoundError:
            logger.error("backup_pg_dump_not_found")
            return None
        except Exception:
            logger.exception("backup_unexpected_error")
            return None

    def apply_retention_policy(self) -> int:
        """
        Delete backup files older than the configured retention period.

        Returns the number of files deleted.
        """
        backup_dir = Path(self._settings.BACKUP_DIR)
        if not backup_dir.exists():
            return 0

        cutoff = datetime.now(timezone.utc) - timedelta(
            days=self._settings.BACKUP_RETENTION_DAYS
        )
        deleted = 0

        for f in backup_dir.glob("backup_*.sql"):
            try:
                mtime = datetime.fromtimestamp(f.stat().st_mtime, tz=timezone.utc)
                if mtime < cutoff:
                    f.unlink()
                    deleted += 1
                    logger.info("backup_file_deleted", filepath=str(f))
            except Exception:
                logger.exception("backup_retention_error", filepath=str(f))

        logger.info("backup_retention_applied", deleted_count=deleted)
        return deleted

    def list_backups(self) -> List[dict]:
        """List available backup files with metadata."""
        backup_dir = Path(self._settings.BACKUP_DIR)
        if not backup_dir.exists():
            return []

        backups = []
        for f in sorted(backup_dir.glob("backup_*.sql"), reverse=True):
            stat = f.stat()
            backups.append({
                "filename": f.name,
                "filepath": str(f),
                "size_bytes": stat.st_size,
                "created_at": datetime.fromtimestamp(
                    stat.st_mtime, tz=timezone.utc
                ).isoformat(),
            })
        return backups

    async def restore_backup(self, filepath: str) -> bool:
        """
        Restore placeholder.

        Real implementation would run ``psql < filepath``. Left as a
        placeholder to prevent accidental data loss.
        """
        logger.warning(
            "restore_placeholder_called",
            filepath=filepath,
            message="Database restore is a placeholder. Implement with caution.",
        )
        return False
