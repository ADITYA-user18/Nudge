from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.models.user import User
from app.schemas.notification import NotificationHistoryResponse, NotificationLogResponse
from app.services import notification_service
from app.services.push_service import dispatch_due_reminder_pushes

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("/history", response_model=NotificationHistoryResponse)
def list_notification_history(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> NotificationHistoryResponse:
    items, total = notification_service.get_notification_history(
        db, current_user.id, limit=limit, offset=offset
    )
    return NotificationHistoryResponse(
        items=[NotificationLogResponse.model_validate(x) for x in items],
        total=total,
    )


@router.get("/vapid-public-key")
def get_vapid_public_key() -> dict:
    settings = get_settings()
    return {"public_key": settings.VAPID_PUBLIC_KEY}


@router.post("/dispatch")
async def trigger_dispatch(
    x_cron_secret: Optional[str] = Header(default=None, alias="X-Cron-Secret"),
    db: Session = Depends(get_db),
) -> dict:
    settings = get_settings()
    if settings.CRON_SECRET and x_cron_secret != settings.CRON_SECRET:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid cron secret",
        )
    dispatched = await dispatch_due_reminder_pushes(db)
    return {"dispatched": dispatched}
