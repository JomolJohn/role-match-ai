from datetime import datetime, timezone
from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class JobAssessmentBase(SQLModel):
    company_name: str = ""
    role_title: str = ""
    job_url: str | None = None
    job_description: str
    source_type: str = "text"  # "url" | "text" | "application"
    cv_filename_snapshot: str | None = None
    match_score: int = 0
    fit_verdict: str = "Partial Fit"
    overall_summary: str = ""
    key_expectations: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    matched_skills: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    missing_skills: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    competitive_advantages: list[dict] = Field(
        default_factory=list, sa_column=Column(JSON)
    )
    actual_gaps: list[dict] = Field(default_factory=list, sa_column=Column(JSON))
    actionable_steps: list[dict] = Field(
        default_factory=list, sa_column=Column(JSON)
    )
    analysis_mode: str = "deterministic"  # "deterministic" | "llm"


class JobAssessment(JobAssessmentBase, table=True):
    __tablename__ = "job_assessments"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    application_id: int | None = Field(
        default=None, foreign_key="job_applications.id", index=True
    )
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class JobFetchRequest(SQLModel):
    url: str


class JobFetchResponse(SQLModel):
    url: str
    role_title: str | None = None
    company_name: str | None = None
    job_description: str
    extraction_source: str


class JobAssessmentCreate(SQLModel):
    job_url: str | None = None
    job_description: str | None = None
    role_title: str | None = None
    company_name: str | None = None
    application_id: int | None = None
    override_resume_text: str | None = None
