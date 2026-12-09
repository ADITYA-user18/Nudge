from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    username: str
    timezone: str


class UserResponse(BaseModel):
    id: UUID
    username: str
    timezone: str
    created_at: datetime

    model_config = {"from_attributes": True}
