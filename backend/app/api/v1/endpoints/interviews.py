from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.core.database import get_session
from app.models.application import JobApplication
from app.models.interview import (
    InterviewRound,
    InterviewRoundCreate,
    InterviewRoundUpdate,
)

router = APIRouter(
    prefix="/applications/{application_id}/rounds",
    tags=["Interview Rounds"],
)


def _get_application_or_404(application_id: int, session: Session) -> JobApplication:
    application = session.get(JobApplication, application_id)
    if application is None:
        raise HTTPException(status_code=404, detail="Job application not found")
    return application


@router.post("", response_model=InterviewRound, status_code=201)
def create_round(
    application_id: int,
    payload: InterviewRoundCreate,
    session: Session = Depends(get_session),
):
    _get_application_or_404(application_id, session)
    interview_round = InterviewRound(
        **payload.model_dump(),
        application_id=application_id,
    )
    session.add(interview_round)
    session.commit()
    session.refresh(interview_round)
    return interview_round


@router.get("", response_model=list[InterviewRound])
def list_rounds(
    application_id: int,
    session: Session = Depends(get_session),
):
    _get_application_or_404(application_id, session)
    statement = (
        select(InterviewRound)
        .where(InterviewRound.application_id == application_id)
        .order_by(InterviewRound.round_number.asc())
    )
    return list(session.exec(statement).all())

@router.patch("/{round_id}", response_model=InterviewRound)
def update_round(
    application_id: int,
    round_id: int,
    payload: InterviewRoundUpdate,
    session: Session = Depends(get_session),
):
    _get_application_or_404(application_id, session)
    interview_round = session.get(InterviewRound, round_id)
    if interview_round is None or interview_round.application_id != application_id:
        raise HTTPException(status_code=404, detail="Interview round not found")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(interview_round, field, value)

    session.add(interview_round)
    session.commit()
    session.refresh(interview_round)
    return interview_round


@router.delete("/{round_id}", status_code=204)
def delete_round(
    application_id: int,
    round_id: int,
    session: Session = Depends(get_session),
):
    _get_application_or_404(application_id, session)
    interview_round = session.get(InterviewRound, round_id)
    if interview_round is None or interview_round.application_id != application_id:
        raise HTTPException(status_code=404, detail="Interview round not found")

    session.delete(interview_round)
    session.commit()