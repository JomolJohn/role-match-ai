from datetime import datetime, timezone
import re

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlmodel import Session, select

from app.api.deps import get_current_user
from app.core.database import get_session
from app.models.assessment import JobAssessment
from app.models.documents import (
    CoverLetterDraft,
    CoverLetterGenerateRequest,
    CoverLetterRegenerateSectionRequest,
    CoverLetterUpdateRequest,
)
from app.models.profile import MasterProfile
from app.models.user import User
from app.services.document_builder import (
    VALID_LENGTHS,
    VALID_TONES,
    generate_cover_letter,
    regenerate_cover_letter_section,
    resolve_job_context,
)
from app.services.document_exporter import (
    cover_letter_to_docx,
    cover_letter_to_markdown,
    cover_letter_to_text,
)

router = APIRouter(prefix="/cover-letters", tags=["Cover Letter Builder"])


def _get_owned_draft(draft_id: int, user_id: int, session: Session) -> CoverLetterDraft:
    draft = session.get(CoverLetterDraft, draft_id)
    if draft is None or draft.user_id != user_id:
        raise HTTPException(status_code=404, detail="Cover letter draft not found")
    return draft


def _safe_filename(prefix: str, role: str, ext: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", role).strip("_").lower() or "role"
    return f"{prefix}_{slug[:40]}.{ext}"


@router.post("/generate", response_model=CoverLetterDraft, status_code=status.HTTP_201_CREATED)
def create_cover_letter(
    payload: CoverLetterGenerateRequest,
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

    tone = payload.tone if payload.tone in VALID_TONES else "professional"
    length = payload.length if payload.length in VALID_LENGTHS else "standard"

    existing_count = len(
        session.exec(
            select(CoverLetterDraft).where(
                CoverLetterDraft.user_id == current_user.id,
                CoverLetterDraft.role_title == ctx.role_title,
                CoverLetterDraft.company_name == ctx.company_name,
            )
        ).all()
    )
    version_label = (payload.version_label or "").strip() or f"v{existing_count + 1}"

    built = generate_cover_letter(
        user=current_user,
        profile=profile,
        job_description=ctx.job_description,
        role_title=ctx.role_title,
        company_name=ctx.company_name,
        tone=tone,
        length=length,
        focus_points=payload.focus_points,
        assessment=ctx.assessment,
        override_resume_text=payload.override_resume_text,
    )

    now = datetime.now(timezone.utc)
    draft = CoverLetterDraft(
        user_id=current_user.id,
        assessment_id=ctx.assessment.id if ctx.assessment else None,
        application_id=ctx.application_id,
        company_name=ctx.company_name,
        role_title=ctx.role_title,
        job_url=ctx.job_url,
        job_description=ctx.job_description,
        version_label=version_label,
        tone=tone,
        length=length,
        focus_points=built.focus_points,
        subject_line=built.subject_line,
        greeting=built.greeting,
        opening_paragraph=built.opening_paragraph,
        body_paragraphs=built.body_paragraphs,
        closing_paragraph=built.closing_paragraph,
        sign_off=built.sign_off,
        analysis_mode=built.analysis_mode,
        created_at=now,
        updated_at=now,
    )
    session.add(draft)
    session.commit()
    session.refresh(draft)
    return draft


@router.post("/{draft_id}/regenerate-section", response_model=CoverLetterDraft)
def regenerate_section(
    draft_id: int,
    payload: CoverLetterRegenerateSectionRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    draft = _get_owned_draft(draft_id, current_user.id, session)
    profile = session.exec(
        select(MasterProfile).where(MasterProfile.user_id == current_user.id)
    ).first()
    assessment = (
        session.get(JobAssessment, draft.assessment_id)
        if draft.assessment_id is not None
        else None
    )
    if assessment is not None and assessment.user_id != current_user.id:
        assessment = None

    try:
        updated = regenerate_cover_letter_section(
            draft=draft,
            user=current_user,
            profile=profile,
            section=payload.section,
            tone=payload.tone,
            length=payload.length,
            focus_points=payload.focus_points,
            guidance=payload.guidance,
            assessment=assessment,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    updated.updated_at = datetime.now(timezone.utc)
    session.add(updated)
    session.commit()
    session.refresh(updated)
    return updated


@router.get("", response_model=list[CoverLetterDraft])
def list_cover_letters(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    statement = (
        select(CoverLetterDraft)
        .where(CoverLetterDraft.user_id == current_user.id)
        .order_by(CoverLetterDraft.updated_at.desc())
    )
    return list(session.exec(statement).all())


@router.get("/{draft_id}", response_model=CoverLetterDraft)
def get_cover_letter(
    draft_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    return _get_owned_draft(draft_id, current_user.id, session)


@router.patch("/{draft_id}", response_model=CoverLetterDraft)
def update_cover_letter(
    draft_id: int,
    payload: CoverLetterUpdateRequest,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    draft = _get_owned_draft(draft_id, current_user.id, session)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(draft, field, value)
    draft.updated_at = datetime.now(timezone.utc)
    session.add(draft)
    session.commit()
    session.refresh(draft)
    return draft


@router.delete("/{draft_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cover_letter(
    draft_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    draft = _get_owned_draft(draft_id, current_user.id, session)
    session.delete(draft)
    session.commit()


@router.get("/{draft_id}/export")
def export_cover_letter(
    draft_id: int,
    format: str = Query(default="md", pattern="^(md|txt|docx)$"),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    draft = _get_owned_draft(draft_id, current_user.id, session)
    profile = session.exec(
        select(MasterProfile).where(MasterProfile.user_id == current_user.id)
    ).first()

    if format == "docx":
        data = cover_letter_to_docx(draft, current_user, profile)
        filename = _safe_filename("cover_letter", draft.role_title, "docx")
        return Response(
            content=data,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    if format == "txt":
        text = cover_letter_to_text(draft, current_user, profile)
        filename = _safe_filename("cover_letter", draft.role_title, "txt")
        return Response(
            content=text.encode("utf-8"),
            media_type="text/plain; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    md = cover_letter_to_markdown(draft, current_user, profile)
    filename = _safe_filename("cover_letter", draft.role_title, "md")
    return Response(
        content=md.encode("utf-8"),
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
