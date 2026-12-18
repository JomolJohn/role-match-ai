from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from app.api.deps import get_current_user
from app.core.database import get_session
from app.models.application import ApplicationStatus, JobApplication
from app.models.assessment import (
    JobAssessment,
    JobAssessmentCreate,
    JobFetchRequest,
    JobFetchResponse,
)
from app.models.profile import MasterProfile
from app.models.user import User
from app.services.job_matcher import assess_job_fit
from app.services.job_scraper import JobScrapeError, fetch_job_from_url

router = APIRouter(prefix="/assessments", tags=["Job Match Assessments"])


@router.post("/fetch-job", response_model=JobFetchResponse)
def fetch_job_posting(
    payload: JobFetchRequest,
    current_user: User = Depends(get_current_user),
):
    _ = current_user
    try:
        extracted = fetch_job_from_url(payload.url)
    except JobScrapeError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    return JobFetchResponse(
        url=extracted.url,
        role_title=extracted.role_title,
        company_name=extracted.company_name,
        job_description=extracted.job_description,
        extraction_source=extracted.extraction_source,
    )


@router.post("", response_model=JobAssessment, status_code=status.HTTP_201_CREATED)
def create_assessment(
    payload: JobAssessmentCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    role_title = (payload.role_title or "").strip()
    company_name = (payload.company_name or "").strip()
    job_url = (payload.job_url or "").strip() or None
    job_description = (payload.job_description or "").strip()
    source_type = "text"

    if payload.application_id is not None:
        application = session.get(JobApplication, payload.application_id)
        if application is None or application.user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Job application not found")
        source_type = "application"
        if not role_title:
            role_title = application.role_title
        if not company_name:
            company_name = application.company_name
        if not job_url:
            job_url = application.job_url
        if not job_description and application.job_description:
            job_description = application.job_description.strip()

    if not job_description and job_url:
        try:
            extracted = fetch_job_from_url(job_url)
            job_description = extracted.job_description
            job_url = extracted.url
            if not role_title and extracted.role_title:
                role_title = extracted.role_title
            if not company_name and extracted.company_name:
                company_name = extracted.company_name
            source_type = "url"
        except JobScrapeError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(exc),
            ) from exc
    elif job_url and source_type == "text":
        source_type = "url"

    if len(job_description) < 40:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a job description (at least 40 characters) or a fetchable job URL.",
        )

    profile = session.exec(
        select(MasterProfile).where(MasterProfile.user_id == current_user.id)
    ).first()

    if (
        (profile is None or not (profile.resume_text or "").strip())
        and not (payload.override_resume_text or "").strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No resume or profile data found. Please upload your CV first.",
        )

    result = assess_job_fit(
        user=current_user,
        profile=profile,
        job_description=job_description,
        role_title=role_title,
        company_name=company_name,
        override_resume_text=payload.override_resume_text,
    )

    assessment = JobAssessment(
        user_id=current_user.id,
        application_id=payload.application_id,
        company_name=company_name or "Target Company",
        role_title=role_title or "Target Role",
        job_url=job_url,
        job_description=job_description[:20000],
        source_type=source_type,
        cv_filename_snapshot=(
            "Custom pasted resume"
            if payload.override_resume_text and payload.override_resume_text.strip()
            else (profile.cv_filename if profile else None)
        ),
        match_score=result.match_score,
        fit_verdict=result.fit_verdict,
        overall_summary=result.overall_summary,
        key_expectations=result.key_expectations,
        matched_skills=result.matched_skills,
        missing_skills=result.missing_skills,
        competitive_advantages=result.competitive_advantages,
        actual_gaps=result.actual_gaps,
        actionable_steps=result.actionable_steps,
        analysis_mode=result.analysis_mode,
        created_at=datetime.now(timezone.utc),
    )

    session.add(assessment)
    session.commit()
    session.refresh(assessment)
    return assessment


@router.get("", response_model=list[JobAssessment])
def list_assessments(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    statement = (
        select(JobAssessment)
        .where(JobAssessment.user_id == current_user.id)
        .order_by(JobAssessment.created_at.desc())
    )
    return list(session.exec(statement).all())


@router.get("/{assessment_id}", response_model=JobAssessment)
def get_assessment(
    assessment_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    assessment = session.get(JobAssessment, assessment_id)
    if assessment is None or assessment.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Job assessment not found")
    return assessment


@router.post("/{assessment_id}/save-to-applications", response_model=JobApplication)
def save_assessment_to_applications(
    assessment_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    assessment = session.get(JobAssessment, assessment_id)
    if assessment is None or assessment.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Job assessment not found")

    if assessment.application_id is not None:
        application = session.get(JobApplication, assessment.application_id)
        if application is None or application.user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Job application not found")
        return application

    application = JobApplication(
        user_id=current_user.id,
        company_name=assessment.company_name or "Target Company",
        role_title=assessment.role_title or "Target Role",
        job_url=assessment.job_url,
        job_description=assessment.job_description,
        status=ApplicationStatus.SAVED,
        notes=f"Fit Assessment Score: {assessment.match_score}/100 ({assessment.fit_verdict})",
    )
    session.add(application)
    session.flush()
    assessment.application_id = application.id
    session.add(assessment)
    session.commit()
    session.refresh(application)
    return application


@router.delete("/{assessment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_assessment(
    assessment_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    assessment = session.get(JobAssessment, assessment_id)
    if assessment is None or assessment.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Job assessment not found")
    session.delete(assessment)
    session.commit()
