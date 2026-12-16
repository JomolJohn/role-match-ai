from datetime import datetime, timezone
import re

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlmodel import Session, select

from app.api.deps import get_current_user
from app.core.database import get_session
from app.models.documents import (
    ResumeGenerateRequest,
    ResumeUpdateRequest,
    TailoredResume,
)
from app.models.profile import MasterProfile
from app.models.user import User
from app.services.document_builder import generate_tailored_resume, resolve_job_context
from app.services.document_exporter import (
    resume_to_docx,
    resume_to_markdown,
    resume_to_text,
)

router = APIRouter(prefix="/resumes", tags=["Resume Builder"])


def _get_owned_resume(resume_id: int, user_id: int, session: Session) -> TailoredResume:
    resume = session.get(TailoredResume, resume_id)
    if resume is None or resume.user_id != user_id:
        raise HTTPException(status_code=404, detail="Tailored resume not found")
    return resume


def _safe_filename(prefix: str, role: str, ext: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", role).strip("_").lower() or "role"
    return f"{prefix}_{slug[:40]}.{ext}"


@router.post("/generate", response_model=TailoredResume, status_code=status.HTTP_201_CREATED)
def create_tailored_resume(
    payload: ResumeGenerateRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    ctx = resolve_job_context(
        user_id=current_user.id,
        session=session,
        assessment_id=payload.assessment_id,
        application_id=payload.application_id,
        job_url=payload.job_url,
        job_description=payload.job_description,
        role_title=payload.role_title,
        company_name=payload.company_name,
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
            detail="No profile or CV data found. Please upload your CV first.",
        )

    existing_count = len(
        session.exec(
            select(TailoredResume).where(
                TailoredResume.user_id == current_user.id,
                TailoredResume.role_title == ctx.role_title,
                TailoredResume.company_name == ctx.company_name,
            )
        ).all()
    )
    version_label = (payload.version_label or "").strip() or f"v{existing_count + 1}"

    built = generate_tailored_resume(
        user=current_user,
        profile=profile,
        job_description=ctx.job_description,
        role_title=ctx.role_title,
        company_name=ctx.company_name,
        assessment=ctx.assessment,
        override_resume_text=payload.override_resume_text,
    )

    now = datetime.now(timezone.utc)
    resume = TailoredResume(
        user_id=current_user.id,
        assessment_id=ctx.assessment.id if ctx.assessment else None,
        application_id=ctx.application_id,
        company_name=ctx.company_name,
        role_title=ctx.role_title,
        job_url=ctx.job_url,
        job_description=ctx.job_description,
        version_label=version_label,
        tailored_headline=built.tailored_headline,
        tailored_summary=built.tailored_summary,
        skills=built.skills,
        experiences=built.experiences,
        educations=built.educations,
        adjustments_summary=built.adjustments_summary,
        analysis_mode=built.analysis_mode,
        created_at=now,
        updated_at=now,
    )
    session.add(resume)
    session.commit()
    session.refresh(resume)
    return resume


@router.get("", response_model=list[TailoredResume])
def list_tailored_resumes(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    statement = (
        select(TailoredResume)
        .where(TailoredResume.user_id == current_user.id)
        .order_by(TailoredResume.updated_at.desc())
    )
    return list(session.exec(statement).all())


@router.get("/{resume_id}", response_model=TailoredResume)
def get_tailored_resume(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    return _get_owned_resume(resume_id, current_user.id, session)


@router.patch("/{resume_id}", response_model=TailoredResume)
def update_tailored_resume(
    resume_id: int,
    payload: ResumeUpdateRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    resume = _get_owned_resume(resume_id, current_user.id, session)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(resume, field, value)
    resume.updated_at = datetime.now(timezone.utc)
    session.add(resume)
    session.commit()
    session.refresh(resume)
    return resume


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tailored_resume(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    resume = _get_owned_resume(resume_id, current_user.id, session)
    session.delete(resume)
    session.commit()


@router.get("/{resume_id}/export")
def export_tailored_resume(
    resume_id: int,
    format: str = Query(default="md", pattern="^(md|txt|docx)$"),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    resume = _get_owned_resume(resume_id, current_user.id, session)
    profile = session.exec(
        select(MasterProfile).where(MasterProfile.user_id == current_user.id)
    ).first()

    if format == "docx":
        data = resume_to_docx(resume, current_user, profile)
        filename = _safe_filename("resume", resume.role_title, "docx")
        return Response(
            content=data,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    if format == "txt":
        text = resume_to_text(resume, current_user, profile)
        filename = _safe_filename("resume", resume.role_title, "txt")
        return Response(
            content=text.encode("utf-8"),
            media_type="text/plain; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    md = resume_to_markdown(resume, current_user, profile)
    filename = _safe_filename("resume", resume.role_title, "md")
    return Response(
        content=md.encode("utf-8"),
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
