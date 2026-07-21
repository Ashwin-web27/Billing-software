from app.config import Settings


def test_settings_builds_db_and_redis_urls_from_components() -> None:
    settings = Settings(
        _env_file=None,
        postgres_host="db.example.com",
        postgres_port=5432,
        postgres_db="billing_db",
        postgres_user="billing_user",
        postgres_password="billing_password",
        redis_host="redis.example.com",
        redis_port=6380,
        redis_db=2,
    )

    assert settings.database_url == "postgresql+psycopg://billing_user:billing_password@db.example.com:5432/billing_db"
    assert settings.redis_url == "redis://redis.example.com:6380/2"
