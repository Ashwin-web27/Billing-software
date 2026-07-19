from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    env: str = "development"

    api_host: str = "0.0.0.0"
    api_port: int = 8000

    database_url: str
    redis_url: str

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
    )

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
