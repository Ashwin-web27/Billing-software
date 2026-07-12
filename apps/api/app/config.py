"""
Application configuration via Pydantic Settings.

Loads values from environment variables and ``.env`` file.
All settings are validated at startup — the app fails fast on misconfiguration.
"""

from functools import lru_cache
from typing import List, Optional

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """
    Central configuration for the Billing & Inventory Software backend.

    Values are loaded from environment variables first, then from the ``.env``
    file in the backend directory. Environment variables take precedence.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # --- Application ---
    PROJECT_NAME: str = "Billing & Inventory Software"
    API_V1_PREFIX: str = "/api/v1"
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"
    ENVIRONMENT: str = "development"  # development, testing, production
    APP_VERSION: str = "1.0.0"

    # --- Database ---
    DATABASE_URL: str = (
        "postgresql+asyncpg://postgres:postgres@localhost:5432/billing_db"
    )

    # --- Authentication (JWT) ---
    SECRET_KEY: str = "change-this-to-a-random-secret-key-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    MAX_LOGIN_ATTEMPTS: int = 5
    LOCKOUT_DURATION_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # --- CORS ---
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:8080",
    ]

    # --- Database Pool ---
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_POOL_TIMEOUT: int = 30

    # --- Email (SMTP) ---
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@example.com"
    SMTP_FROM_NAME: str = "Billing Software"
    SMTP_USE_TLS: bool = True

    # --- WhatsApp (Placeholder) ---
    WHATSAPP_PROVIDER: str = "placeholder"  # placeholder, twilio, etc.
    WHATSAPP_API_URL: str = ""
    WHATSAPP_API_KEY: str = ""
    WHATSAPP_FROM_NUMBER: str = ""

    # --- Rate Limiting ---
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_AUTH_PER_MINUTE: int = 10
    RATE_LIMIT_API_PER_MINUTE: int = 60
    RATE_LIMIT_PUBLIC_PER_MINUTE: int = 30

    # --- File Uploads ---
    UPLOAD_DIR: str = "/app/uploads"
    MAX_UPLOAD_SIZE_MB: int = 10
    ALLOWED_UPLOAD_EXTENSIONS: List[str] = [
        ".jpg", ".jpeg", ".png", ".gif", ".webp",
        ".pdf", ".doc", ".docx", ".xls", ".xlsx",
    ]

    # --- Database Backup ---
    BACKUP_DIR: str = "/app/backups"
    BACKUP_RETENTION_DAYS: int = 30

    # --- Caching ---
    REDIS_URL: Optional[str] = None
    CACHE_DEFAULT_TTL_SECONDS: int = 300  # 5 minutes

    # --- Security ---
    TRUSTED_HOSTS: List[str] = ["*"]
    REQUEST_MAX_SIZE_MB: int = 50

    # --- Logging ---
    LOG_FILE_PATH: str = ""
    LOG_FILE_MAX_BYTES: int = 10_485_760  # 10 MB
    LOG_FILE_BACKUP_COUNT: int = 5

    @field_validator("LOG_LEVEL")
    @classmethod
    def validate_log_level(cls, v: str) -> str:
        """Ensure log level is a valid Python logging level."""
        allowed = {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}
        upper = v.upper()
        if upper not in allowed:
            raise ValueError(
                f"LOG_LEVEL must be one of {allowed}, got '{v}'"
            )
        return upper

    @field_validator("ENVIRONMENT")
    @classmethod
    def validate_environment(cls, v: str) -> str:
        """Ensure environment is a valid mode."""
        allowed = {"development", "testing", "production"}
        lower = v.lower()
        if lower not in allowed:
            raise ValueError(
                f"ENVIRONMENT must be one of {allowed}, got '{v}'"
            )
        return lower

    @property
    def is_production(self) -> bool:
        """Return True when running in production mode."""
        return self.ENVIRONMENT == "production"

    @property
    def database_url_sync(self) -> str:
        """
        Return a synchronous database URL for Alembic migrations.

        Replaces the async driver ``asyncpg`` with the sync driver ``psycopg2``.
        """
        return self.DATABASE_URL.replace(
            "postgresql+asyncpg", "postgresql+psycopg2"
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """
    Return the cached application settings singleton.

    Using ``lru_cache`` ensures the ``.env`` file is read only once and the
    ``Settings`` object is reused across the application lifecycle.
    """
    return Settings()

