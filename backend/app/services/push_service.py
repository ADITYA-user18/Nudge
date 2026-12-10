import asyncio
import calendar
import json
import logging
from datetime import datetime, time, timedelta, timezone
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
import httpx
from pywebpush import WebPushException, webpush
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload
from app.core.config import get_settings
from app.models.device import DeviceToken
from app.models.notification import NotificationLog
from app.models.reminder import Reminder

logger = logging.getLogger(__name__)
EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


def _parse_hhmm(hhmm: str) -> time:
    try:
        parts = hhmm.split(":")
        return time(int(parts[0]), int(parts[1]), 0)
    except Exception:
        return time(9, 0, 0)


def _add_months(dt: datetime, months: int) -> datetime:
    month = dt.month - 1 + months
    year = dt.year + month // 12
    month = month % 12 + 1
    day = min(dt.day, calendar.monthrange(year, month)[1])
    return dt.replace(year=year, month=month, day=day)


def compute_next_occurrence(reminder: Reminder, after_utc: datetime) -> Optional[datetime]:
    """Compute the next UTC occurrence for a recurring reminder strictly after `after_utc`."""
    if not reminder.recurrence_enabled or not reminder.schedule:
        return None

    sched = reminder.schedule
    freq = sched.frequency
    if freq == "none":
        return None

    try:
        tz = ZoneInfo(reminder.timezone or "UTC")
    except ZoneInfoNotFoundError:
        tz = timezone.utc

    base_utc = reminder.start_at
    if base_utc.tzinfo is None:
        base_utc = base_utc.replace(tzinfo=timezone.utc)
    if after_utc.tzinfo is None:
        after_utc = after_utc.replace(tzinfo=timezone.utc)

    end_utc: Optional[datetime] = None
    if reminder.end_at:
        end_utc = (
            reminder.end_at.replace(tzinfo=timezone.utc)
            if reminder.end_at.tzinfo is None
            else reminder.end_at
        )
    elif sched.end_date:
        try:
            d = datetime.strptime(sched.end_date, "%Y-%m-%d").date()
            end_utc = datetime.combine(d, time(23, 59, 59), tzinfo=tz).astimezone(timezone.utc)
        except ValueError:
            end_utc = None

    interval = max(1, sched.interval or 1)

    if freq in ("hourly", "every_x_hours"):
        step = timedelta(hours=1 if freq == "hourly" else interval)
        cursor = base_utc
        for _ in range(1000):
            cursor = cursor + step
            if cursor > after_utc:
                if end_utc and cursor > end_utc:
                    return None
                return cursor
        return None

    local_base = base_utc.astimezone(tz)
    local_after = after_utc.astimezone(tz)
    times = sorted(sched.notification_times) if sched.notification_times else [local_base.strftime("%H:%M")]
    parsed_times = [_parse_hhmm(t) for t in times]

    # Convert JS weekday (0=Sun..6=Sat) to Python weekday (0=Mon..6=Sun)
    js_days = sched.weekdays or []
    py_weekdays = {(d - 1) % 7 for d in js_days} if js_days else {local_base.weekday()}

    day_cursor = local_base.date()
    for _ in range(1000):
        if freq in ("daily", "every_x_days"):
            for t in parsed_times:
                cand_local = datetime.combine(day_cursor, t, tzinfo=tz)
                if cand_local > local_after and cand_local >= local_base:
                    cand_utc = cand_local.astimezone(timezone.utc)
                    return None if (end_utc and cand_utc > end_utc) else cand_utc
            day_cursor = day_cursor + timedelta(days=1 if freq == "daily" else interval)

        elif freq in ("weekly", "every_x_weeks", "custom"):
            for offset in range(7):
                d = day_cursor + timedelta(days=offset)
                if d.weekday() in py_weekdays:
                    for t in parsed_times:
                        cand_local = datetime.combine(d, t, tzinfo=tz)
                        if cand_local > local_after and cand_local >= local_base:
                            cand_utc = cand_local.astimezone(timezone.utc)
                            return None if (end_utc and cand_utc > end_utc) else cand_utc
            week_step = interval if freq == "every_x_weeks" else 1
            day_cursor = day_cursor + timedelta(weeks=week_step)

        elif freq == "monthly":
            for t in parsed_times:
                cand_local = datetime.combine(day_cursor, t, tzinfo=tz)
                if cand_local > local_after and cand_local >= local_base:
                    cand_utc = cand_local.astimezone(timezone.utc)
                    return None if (end_utc and cand_utc > end_utc) else cand_utc
            next_dt = _add_months(datetime.combine(day_cursor, time(0, 0)), interval)
            day_cursor = next_dt.date()

        elif freq == "yearly":
            for t in parsed_times:
                cand_local = datetime.combine(day_cursor, t, tzinfo=tz)
                if cand_local > local_after and cand_local >= local_base:
                    cand_utc = cand_local.astimezone(timezone.utc)
                    return None if (end_utc and cand_utc > end_utc) else cand_utc
            next_dt = _add_months(datetime.combine(day_cursor, time(0, 0)), 12 * interval)
            day_cursor = next_dt.date()

        else:
            return None

    return None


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
    dispatches Web Push & Expo Push, and advances recurring reminders to their next occurrence.
    """
    now = datetime.now(timezone.utc)
    due_reminders = list(
        db.scalars(
            select(Reminder)
            .options(joinedload(Reminder.schedule))
            .where(
                Reminder.status.in_(["active", "snoozed"]),
                Reminder.start_at <= now,
            )
        ).unique()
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

        # Advance recurring reminder to next occurrence (or clear snooze)
        if reminder.status == "snoozed":
            reminder.status = "active"
            reminder.snoozed_until = None
        if reminder.recurrence_enabled and reminder.schedule:
            next_occ = compute_next_occurrence(reminder, now)
            if next_occ is not None:
                reminder.start_at = next_occ
                reminder.version += 1

        dispatched += 1

    if dispatched > 0:
        db.commit()
    return dispatched
