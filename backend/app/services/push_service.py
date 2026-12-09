import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List
import httpx
from pywebpush import WebPushException, webpush
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.config import get_settings
from app.models.device import DeviceToken
from app.models.notification import NotificationLog
from app.models.reminder import Reminder

logger = logging.getLogger(__name__)
EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


async def send_expo_push(
    tokens: List[str],
    title: str,
    body: str,
    data: Dict[str, Any],
    max_retries: int = 3,
) -> Dict[str, Any]:
    if not tokens:
        return {"sent": 0, "status": "no_tokens"}

    settings = get_settings()
    headers: Dict[str, str] = {
        "Accept": "application/json",
        "Content-Type": "application/json",
    }
    if settings.EXPO_ACCESS_TOKEN:
        headers["Authorization"] = f"Bearer {settings.EXPO_ACCESS_TOKEN}"

    messages = [
        {
            "to": token,
            "sound": "default",
            "title": title,
            "body": body,
            "data": data,
            "categoryId": "nudge_reminder_actions",
        }
        for token in tokens
    ]

    last_error: str = ""
    for attempt in range(max_retries):
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(EXPO_PUSH_URL, json=messages, headers=headers)
                if resp.status_code < 500:
                    return {"sent": len(tokens), "status": "ok", "response": resp.json()}
                last_error = f"HTTP {resp.status_code}: {resp.text}"
        except Exception as exc:
            last_error = str(exc)

        await asyncio.sleep(2 ** attempt)

    logger.error("Failed to send Expo push after %d retries: %s", max_retries, last_error)
    return {"sent": 0, "status": "failed", "error": last_error}


def send_web_push(
    subscription_json: str,
    title: str,
    body: str,
    data: Dict[str, Any],
) -> Dict[str, Any]:
    """Send a standard VAPID Web Push notification to iOS Safari PWA or Android/Desktop browsers."""
    settings = get_settings()
    if not settings.VAPID_PRIVATE_KEY or not settings.VAPID_PUBLIC_KEY:
        return {"sent": 0, "status": "vapid_not_configured"}

    try:
        sub_info = json.loads(subscription_json)
        payload = json.dumps(
            {
                "title": title,
                "body": body,
                "icon": "/icons/icon-192.png",
                "badge": "/icons/icon-192.png",
                "tag": f"nudge-{data.get('reminderId', 'alert')}",
                "data": data,
            }
        )
        webpush(
            subscription_info=sub_info,
            data=payload,
            vapid_private_key=settings.VAPID_PRIVATE_KEY,
            vapid_claims={"sub": settings.VAPID_CLAIMS_EMAIL},
        )
        return {"sent": 1, "status": "ok"}
    except WebPushException as exc:
        status_code = getattr(getattr(exc, "response", None), "status_code", None)
        logger.warning("WebPush failed (status=%s): %s", status_code, exc)
        return {"sent": 0, "status": "failed", "status_code": status_code, "error": str(exc)}
    except Exception as exc:
        logger.warning("WebPush error: %s", exc)
        return {"sent": 0, "status": "failed", "error": str(exc)}


async def dispatch_due_reminder_pushes(db: Session) -> int:
    """
    Finds active/snoozed reminders whose trigger time is due and hasn't been logged yet,
    then dispatches Web Push (for iOS/Android PWAs) and Expo Push (for native devices).
    """
    now = datetime.now(timezone.utc)
    due_reminders = list(
        db.scalars(
            select(Reminder).where(
                Reminder.status.in_(["active", "snoozed"]),
                Reminder.start_at <= now,
            )
        )
    )

    dispatched = 0
    for reminder in due_reminders:
        trigger_at = (
            reminder.snoozed_until
            if reminder.status == "snoozed" and reminder.snoozed_until
            else reminder.start_at
        )
        if trigger_at.tzinfo is None:
            trigger_at = trigger_at.replace(tzinfo=timezone.utc)
        if trigger_at > now:
            continue

        already_logged = db.scalar(
            select(NotificationLog).where(
                NotificationLog.reminder_id == reminder.id,
                NotificationLog.scheduled_at == trigger_at,
                NotificationLog.notification_type.in_(["remote_push", "web_push"]),
            )
        )
        if already_logged:
            continue

        devices = list(
            db.scalars(
                select(DeviceToken).where(
                    DeviceToken.user_id == reminder.user_id,
                    DeviceToken.active.is_(True),
                )
            )
        )
        if not devices:
            continue

        web_devices = [d for d in devices if d.platform == "web_push"]
        expo_tokens = [d.push_token for d in devices if d.platform in ("ios", "android")]

        sent_any = False
        notif_type = "remote_push"

        if web_devices:
            notif_type = "web_push"
            for dev in web_devices:
                res = await asyncio.to_thread(
                    send_web_push,
                    dev.push_token,
                    reminder.title,
                    reminder.description or "Reminder due now",
                    {"reminderId": str(reminder.id)},
                )
                if res.get("status") == "ok":
                    sent_any = True
                elif res.get("status_code") in (404, 410):
                    dev.active = False

        if expo_tokens:
            res = await send_expo_push(
                tokens=expo_tokens,
                title=reminder.title,
                body=reminder.description or "Reminder due now",
                data={"reminderId": str(reminder.id)},
            )
            if res.get("status") == "ok":
                sent_any = True

        log = NotificationLog(
            reminder_id=reminder.id,
            scheduled_at=trigger_at,
            notification_type=notif_type,
            delivery_status="sent" if sent_any else "failed",
        )
        db.add(log)
        dispatched += 1

    if dispatched > 0:
        db.commit()
    return dispatched
