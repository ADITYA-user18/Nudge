from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Nudge API"
    ENVIRONMENT: str = "development"
    DATABASE_URL: str = "sqlite:///./nudge_dev.db"
    JWT_SECRET_KEY: str = "dev-only-insecure-secret-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 10080  # 7 days

    SINGLE_USER_USERNAME: str = "admin"
    SINGLE_USER_PASSWORD: str = "nudge-dev-password"
    SINGLE_USER_TIMEZONE: str = "UTC"

    CORS_ORIGINS: str = "http://localhost:8081,http://localhost:19006"
    EXPO_ACCESS_TOKEN: str = ""
    VAPID_PUBLIC_KEY: str = ""
    VAPID_PRIVATE_KEY: str = ""
    VAPID_CLAIMS_EMAIL: str = "mailto:admin@nudge.app"
    CRON_SECRET: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
