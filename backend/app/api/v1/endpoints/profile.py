from datetime import datetime, timezone
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlmodel import Session, SQLModel, select

from app.api.deps import build_user_read, get_current_user
from app.core.database import get_session
from app.models.profile import MasterProfile, MasterProfileUpdate
from app.models.user import User, UserRead
from app.services.cv_parser import extract_text_from_upload, parse_cv_text

MAX_CV_BYTES = 10 * 1024 * 1024  # 10 MB

router = APIRouter(prefix="/profile", tags=["Master Profile"])


class CvUploadResponse(SQLModel):
    user: UserRead
    profile: MasterProfile


@router.get("", response_model=MasterProfile | None)
def get_profile(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    return session.exec(
        select(MasterProfile).where(MasterProfile.user_id == current_user.id)
    ).first()


@router.put("", response_model=MasterProfile)
def upsert_profile(
    payload: MasterProfileUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    profile = session.exec(
        select(MasterProfile).where(MasterProfile.user_id == current_user.id)
    ).first()
    data = payload.model_dump()

    if profile is None:
        profile = MasterProfile(**data, user_id=current_user.id)
        session.add(profile)
    else:
        for field, value in data.items():
            setattr(profile, field, value)
        profile.updated_at = datetime.now(timezone.utc)

    session.commit()
    session.refresh(profile)
    return profile


@router.post("/upload-cv", response_model=CvUploadResponse)
async def upload_cv(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty",
        )
    if len(content) > MAX_CV_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="CV file exceeds the 10 MB size limit",
        )

    filename = file.filename or "resume.pdf"
    try:
        raw_text = extract_text_from_upload(filename, content)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to read the uploaded CV file. Please verify it is a valid PDF, DOCX, or TXT file.",
        ) from exc

    parsed = parse_cv_text(
        raw_text,
        fallback_name=current_user.first_name + " " + current_user.last_name,
        fallback_email=current_user.email,
    )

    now = datetime.now(timezone.utc)
    profile = session.exec(
        select(MasterProfile).where(MasterProfile.user_id == current_user.id)
    ).first()

    if profile is None:
        profile = MasterProfile(
            user_id=current_user.id,
            first_name=parsed.first_name,
            last_name=parsed.last_name,
            headline=parsed.headline,
            email=parsed.email,
            phone=parsed.phone,
            location=parsed.location,
            summary=parsed.summary,
            skills=parsed.skills,
            experience_years=parsed.experience_years,
            work_experiences=parsed.work_experiences,
            educations=parsed.educations,
            resume_text=parsed.resume_text,
            created_from_cv=True,
            cv_filename=filename,
            cv_uploaded_at=now,
            updated_at=now,
        )
        session.add(profile)
    else:
        profile.first_name = parsed.first_name
        profile.last_name = parsed.last_name
        profile.headline = parsed.headline or profile.headline
        profile.email = parsed.email
        profile.phone = parsed.phone or profile.phone
        profile.location = parsed.location or profile.location
        profile.summary = parsed.summary or profile.summary
        profile.skills = parsed.skills or profile.skills
        profile.experience_years = parsed.experience_years or profile.experience_years
        profile.work_experiences = parsed.work_experiences or profile.work_experiences
        profile.educations = parsed.educations or profile.educations
        profile.resume_text = parsed.resume_text
        profile.created_from_cv = True
        profile.cv_filename = filename
        profile.cv_uploaded_at = now
        profile.updated_at = now
        session.add(profile)

    # Auto-populate user profile fields when empty
    user_updated = False
    if not current_user.headline and parsed.headline:
        current_user.headline = parsed.headline
        user_updated = True
    if not current_user.phone and parsed.phone:
        current_user.phone = parsed.phone
        user_updated = True
    if not current_user.location and parsed.location:
        current_user.location = parsed.location
        user_updated = True
    if not current_user.bio and parsed.summary:
        current_user.bio = parsed.summary
        user_updated = True
    if user_updated:
        current_user.updated_at = now
        session.add(current_user)

    session.commit()
    session.refresh(profile)
    session.refresh(current_user)

    return CvUploadResponse(
        user=build_user_read(current_user, session),
        profile=profile,
    )
