from datetime import datetime, timezone
from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class TailoredResumeBase(SQLModel):
    company_name: str = ""
    role_title: str = ""
    job_url: str | None = None
    job_description: str = ""
    version_label: str = "v1"
    tailored_headline: str = ""
    tailored_summary: str = ""
    skills: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    experiences: list[dict] = Field(default_factory=list, sa_column=Column(JSON))
    educations: list[dict] = Field(default_factory=list, sa_column=Column(JSON))
    adjustments_summary: list[dict] = Field(
        default_factory=list, sa_column=Column(JSON)
    )
    analysis_mode: str = "deterministic"


class TailoredResume(TailoredResumeBase, table=True):
    __tablename__ = "tailored_resumes"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    assessment_id: int | None = Field(
        default=None, foreign_key="job_assessments.id", index=True
    )
    application_id: int | None = Field(
        default=None, foreign_key="job_applications.id", index=True
    )
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ResumeGenerateRequest(SQLModel):
    assessment_id: int | None = None
    application_id: int | None = None
    job_url: str | None = None
    job_description: str | None = None
    role_title: str | None = None
    company_name: str | None = None
    version_label: str | None = None
    override_resume_text: str | None = None


class ResumeUpdateRequest(SQLModel):
    version_label: str | None = None
    tailored_headline: str | None = None
    tailored_summary: str | None = None
    skills: list[str] | None = None
    experiences: list[dict] | None = None
    educations: list[dict] | None = None


class CoverLetterDraftBase(SQLModel):
    company_name: str = ""
    role_title: str = ""
    job_url: str | None = None
    job_description: str = ""
    version_label: str = "v1"
    tone: str = "professional"  # professional | concise | enthusiastic
    length: str = "standard"  # short | standard | detailed
    focus_points: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    subject_line: str = ""
    greeting: str = "Dear Hiring Manager,"
    opening_paragraph: str = ""
    body_paragraphs: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    closing_paragraph: str = ""
    sign_off: str = "Sincerely,"
    analysis_mode: str = "deterministic"


class CoverLetterDraft(CoverLetterDraftBase, table=True):
    __tablename__ = "cover_letter_drafts"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    assessment_id: int | None = Field(
        default=None, foreign_key="job_assessments.id", index=True
    )
    application_id: int | None = Field(
        default=None, foreign_key="job_applications.id", index=True
    )
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class CoverLetterGenerateRequest(SQLModel):
    assessment_id: int | None = None
    application_id: int | None = None
    job_url: str | None = None
    job_description: str | None = None
    role_title: str | None = None
    company_name: str | None = None
    tone: str = "professional"
    length: str = "standard"
    focus_points: list[str] = Field(default_factory=list)
    version_label: str | None = None
    override_resume_text: str | None = None


class CoverLetterUpdateRequest(SQLModel):
    version_label: str | None = None
    tone: str | None = None
    length: str | None = None
    focus_points: list[str] | None = None
    subject_line: str | None = None
    greeting: str | None = None
    opening_paragraph: str | None = None
    body_paragraphs: list[str] | None = None
    closing_paragraph: str | None = None
    sign_off: str | None = None


class CoverLetterRegenerateSectionRequest(SQLModel):
    section: str  # "opening" | "body" | "closing"
    tone: str | None = None
    length: str | None = None
    focus_points: list[str] | None = None
    guidance: str | None = None
