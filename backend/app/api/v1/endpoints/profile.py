from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from app.core.database import get_session
from app.models.profile import MasterProfile, MasterProfileUpdate

router = APIRouter(prefix="/profile", tags=["Master Profile"])


@router.get("", response_model=MasterProfile | None)
def get_profile(session: Session = Depends(get_session)):
    return session.exec(select(MasterProfile)).first()


@router.put("", response_model=MasterProfile)
def upsert_profile(
    payload: MasterProfileUpdate,
    session: Session = Depends(get_session),
):
    profile = session.exec(select(MasterProfile)).first()
    data = payload.model_dump()

    if profile is None:
        profile = MasterProfile(**data)
        session.add(profile)
    else:
        for field, value in data.items():
            setattr(profile, field, value)
        profile.updated_at = datetime.now(timezone.utc)

    session.commit()
    session.refresh(profile)
    return profile