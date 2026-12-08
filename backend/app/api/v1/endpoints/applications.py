from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select

from app.core.database import get_session
from app.models.application import (
    ApplicationStatus,
    JobApplication,
    JobApplicationBase,
    JobApplicationCreate,
    JobApplicationUpdate,
)
from app.models.interview import InterviewRound

router = APIRouter(prefix="/applications", tags=["Job Applications"])


class JobApplicationRead(JobApplicationBase):
    id: int
    applied_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    rounds: list[InterviewRound] = []


@router.post("", response_model=JobApplication, status_code=201)
def create_application(
    payload: JobApplicationCreate,
    session: Session = Depends(get_session),
):
    now = datetime.now(timezone.utc)
    data = payload.model_dump()
    applied_at = now if payload.status != ApplicationStatus.SAVED else None

    application = JobApplication(
        **data,
        applied_at=applied_at,
        created_at=now,
        updated_at=now,
    )
    session.add(application)
    session.commit()
    session.refresh(application)
    return application


@router.get("", response_model=list[JobApplication])
def list_applications(
    status: ApplicationStatus | None = Query(default=None),
    session: Session = Depends(get_session),
):
    statement = select(JobApplication).order_by(JobApplication.created_at.desc())
    if status is not None:
        statement = statement.where(JobApplication.status == status)
    return list(session.exec(statement).all())


@router.get("/{application_id}", response_model=JobApplicationRead)
def get_application(
    application_id: int,
    session: Session = Depends(get_session),
):
    application = session.get(JobApplication, application_id)
    if application is None:
        raise HTTPException(status_code=404, detail="Job application not found")
    _ = application.rounds
    return application


@router.patch("/{application_id}", response_model=JobApplication)
def update_application(
    application_id: int,
    payload: JobApplicationUpdate,
    session: Session = Depends(get_session),
):
    application = session.get(JobApplication, application_id)
    if application is None:
        raise HTTPException(status_code=404, detail="Job application not found")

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
    session: Session = Depends(get_session),
):
    application = session.get(JobApplication, application_id)
    if application is None:
        raise HTTPException(status_code=404, detail="Job application not found")
    session.delete(application)
    session.commit()