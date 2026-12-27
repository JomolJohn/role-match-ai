from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlmodel import Session, select

from app.api.deps import get_current_user
from app.core.database import get_session
from app.models.application import JobApplication
from app.models.interview import (
    InterviewQuestion,
    InterviewQuestionCreate,
    InterviewQuestionUpdate,
    InterviewQuestionWithContext,
    InterviewRound,
    QuestionCategory,
)
from app.models.profile import MasterProfile
from app.models.user import User
from app.services.answer_suggester import generate_suggested_answer

router = APIRouter(tags=["Interview Questions"])


def _get_owned_round(
    application_id: int,
    round_id: int,
    user_id: int,
    session: Session,
) -> tuple[JobApplication, InterviewRound]:
    application = session.get(JobApplication, application_id)
    if application is None or application.user_id != user_id:
        raise HTTPException(status_code=404, detail="Job application not found")

    interview_round = session.get(InterviewRound, round_id)
    if interview_round is None or interview_round.application_id != application_id:
        raise HTTPException(status_code=404, detail="Interview round not found")

    return application, interview_round


def _get_owned_question(
    question_id: int,
    user_id: int,
    session: Session,
) -> InterviewQuestion:
    question = session.get(InterviewQuestion, question_id)
    if question is None or question.user_id != user_id:
        raise HTTPException(status_code=404, detail="Interview question not found")
    return question


def _populate_suggested_answer(
    *,
    question: InterviewQuestion,
    interview_round: InterviewRound,
    application: JobApplication,
    current_user: User,
    session: Session,
) -> InterviewQuestion:
    profile = session.exec(
        select(MasterProfile).where(MasterProfile.user_id == current_user.id)
    ).first()

    suggested = generate_suggested_answer(
        question=question,
        interview_round=interview_round,
        application=application,
        user=current_user,
        profile=profile,
    )
    question.ai_suggested_answer = suggested
    question.ai_answer_generated_at = datetime.now(timezone.utc)
    return question


@router.get(
    "/applications/{application_id}/rounds/{round_id}/questions",
    response_model=list[InterviewQuestion],
)
def list_round_questions(
    application_id: int,
    round_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    _get_owned_round(application_id, round_id, current_user.id, session)
    statement = (
        select(InterviewQuestion)
        .where(
            InterviewQuestion.round_id == round_id,
            InterviewQuestion.user_id == current_user.id,
        )
        .order_by(InterviewQuestion.created_at.asc())
    )
    return list(session.exec(statement).all())


@router.post(
    "/applications/{application_id}/rounds/{round_id}/questions",
    response_model=InterviewQuestion,
    status_code=status.HTTP_201_CREATED,
)
def create_round_question(
    application_id: int,
    round_id: int,
    payload: InterviewQuestionCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    application, interview_round = _get_owned_round(
        application_id, round_id, current_user.id, session
    )

    cleaned_text = payload.question_text.strip()
    if len(cleaned_text) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Question text must be at least 2 characters",
        )

    notes = payload.my_answer_notes.strip() if payload.my_answer_notes else None
    question = InterviewQuestion(
        round_id=round_id,
        user_id=current_user.id,
        question_text=cleaned_text,
        category=payload.category,
        my_answer_notes=notes or None,
        created_at=datetime.now(timezone.utc),
    )

    if payload.generate_suggestion:
        _populate_suggested_answer(
            question=question,
            interview_round=interview_round,
            application=application,
            current_user=current_user,
            session=session,
        )

    session.add(question)
    session.commit()
    session.refresh(question)
    return question


@router.post("/questions/{question_id}/suggest-answer", response_model=InterviewQuestion)
def suggest_question_answer(
    question_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    question = _get_owned_question(question_id, current_user.id, session)
    interview_round = session.get(InterviewRound, question.round_id)
    if interview_round is None:
        raise HTTPException(status_code=404, detail="Interview round not found")

    application = session.get(JobApplication, interview_round.application_id)
    if application is None or application.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Job application not found")

    _populate_suggested_answer(
        question=question,
        interview_round=interview_round,
        application=application,
        current_user=current_user,
        session=session,
    )
    session.add(question)
    session.commit()
    session.refresh(question)
    return question


@router.patch("/questions/{question_id}", response_model=InterviewQuestion)
def update_question(
    question_id: int,
    payload: InterviewQuestionUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    question = _get_owned_question(question_id, current_user.id, session)
    updates = payload.model_dump(exclude_unset=True)

    if "question_text" in updates:
        cleaned = (updates["question_text"] or "").strip()
        if len(cleaned) < 2:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Question text must be at least 2 characters",
            )
        updates["question_text"] = cleaned

    if "my_answer_notes" in updates and updates["my_answer_notes"] is not None:
        updates["my_answer_notes"] = updates["my_answer_notes"].strip() or None

    for field, value in updates.items():
        setattr(question, field, value)

    session.add(question)
    session.commit()
    session.refresh(question)
    return question


@router.delete("/questions/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_question(
    question_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    question = _get_owned_question(question_id, current_user.id, session)
    session.delete(question)
    session.commit()


@router.get("/interview-questions", response_model=list[InterviewQuestionWithContext])
def list_interview_questions(
    category: QuestionCategory | None = Query(default=None),
    round_type: str | None = Query(default=None),
    q: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    statement = (
        select(InterviewQuestion, InterviewRound, JobApplication)
        .join(InterviewRound, InterviewQuestion.round_id == InterviewRound.id)
        .join(JobApplication, InterviewRound.application_id == JobApplication.id)
        .where(
            InterviewQuestion.user_id == current_user.id,
            JobApplication.user_id == current_user.id,
        )
        .order_by(InterviewQuestion.created_at.desc())
    )

    if category is not None:
        statement = statement.where(InterviewQuestion.category == category)

    if round_type and round_type.strip():
        statement = statement.where(
            InterviewRound.round_type.ilike(f"%{round_type.strip()}%")
        )

    if q and q.strip():
        term = f"%{q.strip()}%"
        statement = statement.where(
            or_(
                InterviewQuestion.question_text.ilike(term),
                InterviewQuestion.ai_suggested_answer.ilike(term),
                InterviewQuestion.my_answer_notes.ilike(term),
                JobApplication.company_name.ilike(term),
                JobApplication.role_title.ilike(term),
                InterviewRound.round_type.ilike(term),
            )
        )

    rows = session.exec(statement).all()
    return [
        InterviewQuestionWithContext(
            id=question.id,
            round_id=question.round_id,
            user_id=question.user_id,
            application_id=application.id,
            question_text=question.question_text,
            category=question.category,
            my_answer_notes=question.my_answer_notes,
            ai_suggested_answer=question.ai_suggested_answer,
            ai_answer_generated_at=question.ai_answer_generated_at,
            created_at=question.created_at,
            company_name=application.company_name,
            role_title=application.role_title,
            round_type=interview_round.round_type,
            round_number=interview_round.round_number,
        )
        for question, interview_round, application in rows
    ]
