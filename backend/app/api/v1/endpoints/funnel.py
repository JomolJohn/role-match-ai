from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlmodel import Session, func, select

from app.api.deps import get_current_user
from app.core.database import get_session
from app.models.application import ApplicationStatus, JobApplication
from app.models.interview import InterviewRound, RoundOutcome
from app.models.user import User

router = APIRouter(prefix="/funnel", tags=["Funnel Overview"])


class FunnelOverview(BaseModel):
    total_applications: int
    by_status: dict[str, int]
    total_interview_rounds: int
    rounds_by_outcome: dict[str, int]
    offer_conversion_rate: float


@router.get("/overview", response_model=FunnelOverview)
def get_funnel_overview(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    status_counts = {status.value: 0 for status in ApplicationStatus}
    app_rows = session.exec(
        select(JobApplication.status, func.count(JobApplication.id))
        .where(JobApplication.user_id == current_user.id)
        .group_by(JobApplication.status)
    ).all()
    for app_status, count in app_rows:
        status_counts[app_status.value] = count

    total_applications = sum(status_counts.values())

    outcome_counts = {outcome.value: 0 for outcome in RoundOutcome}
    round_rows = session.exec(
        select(InterviewRound.outcome, func.count(InterviewRound.id))
        .join(JobApplication, InterviewRound.application_id == JobApplication.id)
        .where(JobApplication.user_id == current_user.id)
        .group_by(InterviewRound.outcome)
    ).all()
    for outcome, count in round_rows:
        outcome_counts[outcome.value] = count

    total_rounds = sum(outcome_counts.values())
    offers = status_counts[ApplicationStatus.OFFER.value]
    conversion_rate = (
        round((offers / total_applications) * 100, 1) if total_applications else 0.0
    )

    return FunnelOverview(
        total_applications=total_applications,
        by_status=status_counts,
        total_interview_rounds=total_rounds,
        rounds_by_outcome=outcome_counts,
        offer_conversion_rate=conversion_rate,
    )
