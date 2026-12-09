from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import select
from app.api.deps import limiter
from app.api.routes import (
    auth,
    devices,
    health,
    notifications,
    reminders,
    schedules,
    sync,
)
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models import User

logger = logging.getLogger("nudge")


def ensure_single_user() -> None:
    settings = get_settings()
    db = SessionLocal()
    try:
        user = db.scalar(
            select(User).where(User.username == settings.SINGLE_USER_USERNAME)
        )
        if not user:
            user = User(
                username=settings.SINGLE_USER_USERNAME,
                password_hash=hash_password(settings.SINGLE_USER_PASSWORD),
                timezone=settings.SINGLE_USER_TIMEZONE,
            )
            db.add(user)
            db.commit()
            logger.info("Seeded single user '%s'", settings.SINGLE_USER_USERNAME)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if settings.ENVIRONMENT != "production":
        Base.metadata.create_all(bind=engine)
    ensure_single_user()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        lifespan=lifespan,
    )

    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    api_prefix = "/api/v1"
    app.include_router(health.router, prefix=api_prefix)
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(reminders.router, prefix=api_prefix)
    app.include_router(schedules.router, prefix=api_prefix)
    app.include_router(notifications.router, prefix=api_prefix)
    app.include_router(devices.router, prefix=api_prefix)
    app.include_router(sync.router, prefix=api_prefix)

    return app


app = create_app()
