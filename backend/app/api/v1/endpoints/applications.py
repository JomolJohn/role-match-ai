from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import selectinload
from sqlmodel import Session, select

from app.api.deps import get_current_user
from app.core.database import get_session
from app.models.application import (
    ApplicationStatus,
    JobApplication,
    JobApplicationBase,
    JobApplicationCreate,
    JobApplicationUpdate,
)
from app.models.interview import InterviewRound
from app.models.user import User

router = APIRouter(prefix="/applications", tags=["Job Applications"])


class JobApplicationRead(JobApplicationBase):
    id: int
    applied_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    rounds: list[InterviewRound] = []


def _get_owned_application(
    application_id: int,
    user_id: int,
    session: Session,
) -> JobApplication:
    application = session.get(JobApplication, application_id)
    if application is None or application.user_id != user_id:
        raise HTTPException(status_code=404, detail="Job application not found")
    return application


@router.post("", response_model=JobApplication, status_code=201)
def create_application(
    payload: JobApplicationCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    now = datetime.now(timezone.utc)
    data = payload.model_dump()
    applied_at = now if payload.status != ApplicationStatus.SAVED else None

    application = JobApplication(
        **data,
        user_id=current_user.id,
        applied_at=applied_at,
        created_at=now,
        updated_at=now,
    )
    session.add(application)
    session.commit()
    session.refresh(application)
    return application


@router.get("", response_model=list[JobApplicationRead])
def list_applications(
    status: ApplicationStatus | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    statement = (
        select(JobApplication)
        .options(selectinload(JobApplication.rounds))
        .where(JobApplication.user_id == current_user.id)
        .order_by(JobApplication.created_at.desc())
    )
    if status is not None:
        statement = statement.where(JobApplication.status == status)
    return list(session.exec(statement).all())


@router.get("/{application_id}", response_model=JobApplicationRead)
def get_application(
    application_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    application = _get_owned_application(application_id, current_user.id, session)
    _ = application.rounds
    return application


@router.patch("/{application_id}", response_model=JobApplication)
def update_application(
    application_id: int,
    payload: JobApplicationUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    application = _get_owned_application(application_id, current_user.id, session)

    now = datetime.now(timezone.utc)
    updates = payload.model_dump(exclude_unset=True)

    if (
        "status" in updates
        and updates["status"] != ApplicationStatus.SAVED
        and application.applied_at is None
    ):
        application.applied_at = now

    for field, value in updates.items():
        setattr(application, field, value)

    application.updated_at = now
    session.add(application)
    session.commit()
    session.refresh(application)
    return application


@router.delete("/{application_id}", status_code=204)
def delete_application(
    application_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    application = _get_owned_application(application_id, current_user.id, session)
    session.delete(application)
    session.commit()
