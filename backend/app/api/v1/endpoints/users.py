from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from app.api.deps import build_user_read, get_current_user
from app.core.database import get_session
from app.core.security import hash_password, verify_password
from app.models.application import JobApplication
from app.models.profile import MasterProfile
from app.models.user import (
    ChangePasswordRequest,
    DeleteAccountRequest,
    PasswordResetToken,
    User,
    UserRead,
    UserUpdate,
)

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserRead)
def get_me(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    return build_user_read(current_user, session)


@router.patch("/me", response_model=UserRead)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    updates = payload.model_dump(exclude_unset=True)

    for field, label in (
        ("first_name", "First name"),
        ("last_name", "Last name"),
    ):
        if field in updates:
            cleaned_name = (updates[field] or "").strip()
            if len(cleaned_name) < 2:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"{label} must be at least 2 characters",
                )
            updates[field] = cleaned_name

    if "email" in updates and updates["email"] is not None:
        normalized_email = updates["email"].lower().strip()
        if normalized_email != current_user.email:
            existing = session.exec(
                select(User).where(
                    User.email == normalized_email,
                    User.id != current_user.id,
                )
            ).first()
            if existing is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Another account already uses this email",
                )
        updates["email"] = normalized_email

    for field in ("headline", "phone", "location", "bio"):
        if field in updates and updates[field] is not None:
            updates[field] = updates[field].strip() or None

    for field, value in updates.items():
        setattr(current_user, field, value)

    current_user.updated_at = datetime.now(timezone.utc)
    session.add(current_user)
    session.commit()
    session.refresh(current_user)
    return build_user_read(current_user, session)


@router.post("/me/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    if payload.new_password == payload.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password",
        )

    current_user.hashed_password = hash_password(payload.new_password)
    current_user.updated_at = datetime.now(timezone.utc)
    session.add(current_user)
    session.commit()

    return {"message": "Password updated successfully"}


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_me(
    payload: DeleteAccountRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    if not verify_password(payload.password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password is incorrect",
        )

    reset_tokens = session.exec(
        select(PasswordResetToken).where(PasswordResetToken.user_id == current_user.id)
    ).all()
    for token in reset_tokens:
        session.delete(token)

    profile = session.exec(
        select(MasterProfile).where(MasterProfile.user_id == current_user.id)
    ).first()
    if profile is not None:
        session.delete(profile)

    applications = session.exec(
        select(JobApplication).where(JobApplication.user_id == current_user.id)
    ).all()
    for app_item in applications:
        session.delete(app_item)

    session.delete(current_user)
    session.commit()
