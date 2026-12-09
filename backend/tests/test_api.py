from datetime import datetime, timedelta, timezone
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import create_app
from app.models import User


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    settings = get_settings()
    db = TestingSessionLocal()
    user = User(
        username=settings.SINGLE_USER_USERNAME,
        password_hash=hash_password(settings.SINGLE_USER_PASSWORD),
        timezone="UTC",
    )
    db.add(user)
    db.commit()
    db.close()

    app = create_app()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client


def get_auth_headers(client: TestClient) -> dict:
    settings = get_settings()
    resp = client.post(
        "/api/v1/auth/login",
        json={
            "username": settings.SINGLE_USER_USERNAME,
            "password": settings.SINGLE_USER_PASSWORD,
        },
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_check(client: TestClient):
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_auth_required_and_login(client: TestClient):
    unauth = client.get("/api/v1/reminders")
    assert unauth.status_code == 401

    bad = client.post(
        "/api/v1/auth/login",
        json={"username": "admin", "password": "wrong-password"},
    )
    assert bad.status_code == 401

    headers = get_auth_headers(client)
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["username"] == "admin"


def test_reminder_crud_and_actions(client: TestClient):
    headers = get_auth_headers(client)
    start_at = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()

    create_resp = client.post(
        "/api/v1/reminders",
        headers=headers,
        json={
            "title": "Collect payment from Rahul",
            "description": "Invoice #104",
            "category": "finance",
            "priority": "high",
            "start_at": start_at,
            "timezone": "Asia/Kolkata",
            "recurrence_enabled": True,
            "schedule": {
                "frequency": "every_x_days",
                "interval": 2,
                "weekdays": [],
                "notification_times": ["10:00"],
                "start_date": "2026-12-10",
            },
        },
    )
    assert create_resp.status_code == 201
    data = create_resp.json()
    rid = data["id"]
    assert data["schedule"]["frequency"] == "every_x_days"

    # Snooze
    snooze_resp = client.post(
        f"/api/v1/reminders/{rid}/snooze",
        headers=headers,
        json={"minutes": 15},
    )
    assert snooze_resp.status_code == 200
    assert snooze_resp.json()["status"] == "snoozed"

    # Pause & Resume
    pause_resp = client.post(f"/api/v1/reminders/{rid}/pause", headers=headers)
    assert pause_resp.status_code == 200
    assert pause_resp.json()["status"] == "paused"

    resume_resp = client.post(f"/api/v1/reminders/{rid}/resume", headers=headers)
    assert resume_resp.status_code == 200
    assert resume_resp.json()["status"] == "active"

    # Complete
    complete_resp = client.post(f"/api/v1/reminders/{rid}/complete", headers=headers)
    assert complete_resp.status_code == 200
    assert complete_resp.json()["status"] == "completed"

    # Delete
    del_resp = client.delete(f"/api/v1/reminders/{rid}", headers=headers)
    assert del_resp.status_code == 204


def test_device_registration_and_sync(client: TestClient):
    headers = get_auth_headers(client)

    reg = client.post(
        "/api/v1/devices/register",
        headers=headers,
        json={
            "device_id": "pixel-8-test",
            "platform": "android",
            "push_token": "ExponentPushToken[test123]",
        },
    )
    assert reg.status_code == 201
    token_id = reg.json()["id"]

    unreg = client.delete(f"/api/v1/devices/{token_id}", headers=headers)
    assert unreg.status_code == 204

    now = datetime.now(timezone.utc)
    rem_id = str(uuid4())
    sync_resp = client.post(
        "/api/v1/sync",
        headers=headers,
        json={
            "last_synced_at": None,
            "changes": [
                {
                    "id": rem_id,
                    "title": "Offline created reminder",
                    "category": "work",
                    "priority": "medium",
                    "status": "active",
                    "start_at": (now + timedelta(hours=3)).isoformat(),
                    "timezone": "UTC",
                    "recurrence_enabled": False,
                    "version": 1,
                    "created_at": now.isoformat(),
                    "updated_at": now.isoformat(),
                }
            ],
        },
    )
    assert sync_resp.status_code == 200
    assert rem_id in sync_resp.json()["applied_ids"]
