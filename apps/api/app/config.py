from typing import Any

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    env: str = "development"

    api_host: str = "0.0.0.0"
    api_port: int = 8000

    database_url: str | None = None
    redis_url: str | None = None

    postgres_host: str | None = None
    postgres_port: int | None = None
    postgres_db: str | None = None
    postgres_user: str | None = None
    postgres_password: str | None = None

    redis_host: str | None = None
    redis_port: int | None = None
    redis_db: int | None = None

    # HS256 is convenient for local development. Production may set RS256
    # together with JWT_PRIVATE_KEY and JWT_PUBLIC_KEY instead.
    jwt_secret_key: str | None = None
    jwt_private_key: str | None = None
    jwt_public_key: str | None = None
    jwt_algorithm: str = "HS256"

    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30

    smtp_host: str = "mailpit"
    smtp_port: int = 1025
    smtp_user: str | None = None
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_secure: bool = False
    smtp_tls: bool = True
    email_from: str = "Ledgerly <noreply@ledgerly.com>"

    whatsapp_phone_number: str = "9175708031"
    whatsapp_api_token: str | None = None
    whatsapp_phone_number_id: str | None = None

    model_config = SettingsConfigDict(
        env_file=".env",
        case_sensitive=False,
        extra="ignore",
    )

    @model_validator(mode="before")
    @classmethod
    def build_connection_strings(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data

        if not data.get("database_url"):
            postgres_host = data.get("postgres_host")
            postgres_port = data.get("postgres_port")
            postgres_db = data.get("postgres_db")
            postgres_user = data.get("postgres_user")
            postgres_password = data.get("postgres_password")

            if postgres_host and postgres_port is not None and postgres_db and postgres_user and postgres_password is not None:
                data["database_url"] = f"postgresql+psycopg://{postgres_user}:{postgres_password}@{postgres_host}:{postgres_port}/{postgres_db}"

        if not data.get("redis_url"):
            redis_host = data.get("redis_host")
            redis_port = data.get("redis_port")
            redis_db = data.get("redis_db")

            if redis_host:
                if redis_port is not None and redis_db is not None:
                    data["redis_url"] = f"redis://{redis_host}:{redis_port}/{redis_db}"
                elif redis_port is not None:
                    data["redis_url"] = f"redis://{redis_host}:{redis_port}"
                elif redis_db is not None:
                    data["redis_url"] = f"redis://{redis_host}/{redis_db}"
                else:
                    data["redis_url"] = f"redis://{redis_host}"

        return data

    @property
    def jwt_signing_key(self) -> str:
        key = self.jwt_private_key if self.jwt_algorithm.startswith("RS") else (self.jwt_secret_key or self.jwt_private_key)
        if not key:
            raise ValueError("JWT signing key is not configured")
        return key

    @property
    def jwt_verification_key(self) -> str:
        key = self.jwt_public_key if self.jwt_algorithm.startswith("RS") else (self.jwt_secret_key or self.jwt_private_key)
        if not key:
            raise ValueError("JWT verification key is not configured")
        return key


settings = Settings()
