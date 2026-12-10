from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base
from app.core.security import hash_password
from app.models import DeviceToken, NotificationLog, Reminder, ReminderSchedule, User
from app.services.push_service import dispatch_due_reminder_pushes


@pytest.mark.asyncio
async def test_dispatch_due_reminder_pushes():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = Session()

    user = User(username="admin", password_hash=hash_password("pw"), timezone="UTC")
    db.add(user)
    db.flush()

    db.add(
        DeviceToken(
            user_id=user.id,
            device_id="dev-1",
            platform="android",
            push_token="ExponentPushToken[abc]",
            active=True,
        )
    )
    db.add(
        Reminder(
            user_id=user.id,
            title="Due reminder",
            category="work",
            priority="high",
            status="active",
            start_at=datetime.now(timezone.utc) - timedelta(minutes=1),
            timezone="UTC",
            recurrence_enabled=False,
        )
    )
    db.commit()

    with patch(
        "app.services.push_service.send_expo_push",
        new=AsyncMock(return_value={"sent": 1, "status": "ok"}),
    ) as mock_send:
        count = await dispatch_due_reminder_pushes(db)
        assert count == 1
        mock_send.assert_awaited_once()

        # Calling again should not duplicate the notification log
        count_second = await dispatch_due_reminder_pushes(db)
        assert count_second == 0

        logs = list(db.scalars(select(NotificationLog)))
        assert len(logs) == 1
        assert logs[0].delivery_status == "sent"

    db.close()


@pytest.mark.asyncio
async def test_dispatch_web_push_for_iphone_pwa():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = Session()

    user = User(username="admin", password_hash=hash_password("pw"), timezone="UTC")
    db.add(user)
    db.flush()

    sub_json = '{"endpoint":"https://web.push.apple.com/test","keys":{"p256dh":"abc","auth":"def"}}'
    db.add(
        DeviceToken(
            user_id=user.id,
            device_id="iphone-pwa-1",
            platform="web_push",
            push_token=sub_json,
            active=True,
        )
    )
    db.add(
        Reminder(
            user_id=user.id,
            title="iPhone PWA Reminder",
            category="personal",
            priority="high",
            status="active",
            start_at=datetime.now(timezone.utc) - timedelta(minutes=1),
            timezone="UTC",
            recurrence_enabled=False,
        )
    )
    db.commit()

    with patch(
        "app.services.push_service.send_web_push",
        return_value={"sent": 1, "status": "ok"},
    ) as mock_web_push:
        count = await dispatch_due_reminder_pushes(db)
        assert count == 1
        mock_web_push.assert_called_once()

        logs = list(db.scalars(select(NotificationLog)))
        assert len(logs) == 1
        assert logs[0].notification_type == "web_push"
        assert logs[0].delivery_status == "sent"

    db.close()


@pytest.mark.asyncio
async def test_recurring_reminder_advances_start_at_after_web_push():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = Session()

    user = User(username="admin", password_hash=hash_password("pw"), timezone="UTC")
    db.add(user)
    db.flush()

    sub_json = '{"endpoint":"https://web.push.apple.com/test","keys":{"p256dh":"abc","auth":"def"}}'
    db.add(
        DeviceToken(
            user_id=user.id,
            device_id="iphone-pwa-2",
            platform="web_push",
            push_token=sub_json,
            active=True,
        )
    )

    due_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    rem = Reminder(
        user_id=user.id,
        title="Hourly check",
        category="work",
        priority="medium",
        status="active",
        start_at=due_at,
        timezone="UTC",
        recurrence_enabled=True,
    )
    db.add(rem)
    db.flush()
    db.add(
        ReminderSchedule(
            reminder_id=rem.id,
            frequency="every_x_hours",
            interval=3,
            weekdays=[],
            notification_times=[],
            start_date=due_at.strftime("%Y-%m-%d"),
        )
    )
    db.commit()

    with patch(
        "app.services.push_service.send_web_push",
        return_value={"sent": 1, "status": "ok"},
    ):
        count = await dispatch_due_reminder_pushes(db)
        assert count == 1

    db.refresh(rem)
    next_start = rem.start_at.replace(tzinfo=timezone.utc) if rem.start_at.tzinfo is None else rem.start_at
    assert next_start > datetime.now(timezone.utc)
    assert rem.version == 2
    db.close()
