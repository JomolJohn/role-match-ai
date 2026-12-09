from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlmodel import Session, select

from app.core.database import get_session
from app.core.security import decode_access_token
from app.models.profile import MasterProfile
from app.models.user import User, UserRead

bearer_scheme = HTTPBearer(auto_error=False)


def has_user_cv_profile(user_id: int, session: Session) -> bool:
    """Return True if the user already has a profile populated from a CV."""
    profile = session.exec(
        select(MasterProfile).where(MasterProfile.user_id == user_id)
    ).first()
    return bool(profile is not None and profile.created_from_cv)


def build_user_read(user: User, session: Session) -> UserRead:
    """Serialize a User record including computed CV onboarding status."""
    has_cv = has_user_cv_profile(user.id, session) if user.id is not None else False
    data = user.model_dump(exclude={"hashed_password"})
    data["has_cv_profile"] = has_cv
    return UserRead.model_validate(data)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: Session = Depends(get_session),
) -> User:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_access_token(credentials.credentials)
        subject = payload.get("sub")
        if subject is None:
            raise ValueError("Missing subject")
        user_id = int(subject)
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive",
        )

    return user
