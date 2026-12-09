from uuid import UUID
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.notification import DeviceRegisterRequest, DeviceTokenResponse
from app.services import notification_service

router = APIRouter(prefix="/devices", tags=["Devices"])


@router.post("/register", response_model=DeviceTokenResponse, status_code=status.HTTP_201_CREATED)
def register_device(
    payload: DeviceRegisterRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeviceTokenResponse:
    token = notification_service.register_device(db, current_user.id, payload)
    return DeviceTokenResponse.model_validate(token)


@router.delete("/{token_id}", status_code=status.HTTP_204_NO_CONTENT)
def unregister_device(
    token_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    notification_service.deactivate_device(db, current_user.id, token_id)
