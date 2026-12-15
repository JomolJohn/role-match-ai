from datetime import datetime, timedelta, timezone
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from app.api.deps import build_user_read
from app.core.config import settings
from app.core.database import get_session
from app.core.email import send_password_reset_email
from app.core.security import (
    create_access_token,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    verify_password,
)
from app.models.user import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    PasswordResetToken,
    ResetPasswordRequest,
    TokenResponse,
    User,
    UserLogin,
    UserRegister,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserRegister,
    session: Session = Depends(get_session),
):
    normalized_email = payload.email.lower().strip()
    existing = session.exec(select(User).where(User.email == normalized_email)).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    now = datetime.now(timezone.utc)
    user = User(
        email=normalized_email,
        first_name=payload.first_name,
        last_name=payload.last_name,
        hashed_password=hash_password(payload.password),
        created_at=now,
        updated_at=now,
    )
    session.add(user)
    session.commit()
    session.refresh(user)

    token = create_access_token(subject=user.id, email=user.email)
    return TokenResponse(
        access_token=token,
        user=build_user_read(user, session),
    )


@router.post("/login", response_model=TokenResponse)
def login(
    payload: UserLogin,
    session: Session = Depends(get_session),
):
    normalized_email = payload.email.lower().strip()
    user = session.exec(select(User).where(User.email == normalized_email)).first()
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated",
        )

    token = create_access_token(subject=user.id, email=user.email)
    return TokenResponse(
        access_token=token,
        user=build_user_read(user, session),
    )


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    session: Session = Depends(get_session),
):
    normalized_email = payload.email.lower().strip()
    user = session.exec(select(User).where(User.email == normalized_email)).first()
    message = (
        "If an account exists with that email, we have sent password reset instructions."
    )

    if user is None or not user.is_active:
        return ForgotPasswordResponse(message=message)

    now = datetime.now(timezone.utc)
    # Invalidate any previously issued unused tokens for this user
    previous_tokens = session.exec(
        select(PasswordResetToken).where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        )
    ).all()
    for prev in previous_tokens:
        prev.used_at = now
        session.add(prev)

    raw_token = generate_reset_token()
    token_record = PasswordResetToken(
        user_id=user.id,
        token_hash=hash_reset_token(raw_token),
        expires_at=now + timedelta(minutes=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES),
        created_at=now,
    )
    session.add(token_record)
    session.commit()

    dev_token: str | None = None
    try:
        sent = send_password_reset_email(user.email, user.first_name, user.last_name, raw_token)
        if not sent and settings.ENVIRONMENT.lower() == "development":
            dev_token = raw_token
    except Exception:
        logger.exception("Failed to send password reset email for user %s", user.id)
        if settings.ENVIRONMENT.lower() == "development":
            dev_token = raw_token

    return ForgotPasswordResponse(message=message, dev_reset_token=dev_token)


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    session: Session = Depends(get_session),
):
    token_hash = hash_reset_token(payload.token.strip())
    reset_record = session.exec(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == token_hash,
            PasswordResetToken.used_at.is_(None),
        )
    ).first()

    if reset_record is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used password reset token",
        )

    now = datetime.now(timezone.utc)
    expires_at = reset_record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset token has expired. Please request a new one.",
        )

    user = session.get(User, reset_record.user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to reset password for this account",
        )

    user.hashed_password = hash_password(payload.new_password)
    user.updated_at = now
    reset_record.used_at = now
    session.add(user)
    session.add(reset_record)
    session.commit()

    return {"message": "Password reset successfully. You can now sign in with your new password."}
