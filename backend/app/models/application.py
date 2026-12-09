from datetime import datetime, timezone
from enum import Enum
from sqlmodel import Field, Relationship, SQLModel

class ApplicationStatus(str, Enum):
    SAVED = "saved"
    APPLIED = "applied"
    SCREENING = "screening"
    INTERVIEWING = "interviewing"
    OFFER = "offer"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"

class JobApplicationBase(SQLModel):
    company_name: str
    role_title: str
    job_url: str | None = None
    location: str | None = None
    salary_range: str | None = None
    job_description: str | None = None
    status: ApplicationStatus = ApplicationStatus.SAVED
    notes: str | None = None

class JobApplication(JobApplicationBase, table=True):
    __tablename__ = "job_applications"
    id: int | None = Field(default=None, primary_key=True)
    user_id: int | None = Field(default=None, foreign_key="users.id", index=True)
    applied_at: datetime | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    rounds: list["InterviewRound"] = Relationship(back_populates="application", cascade_delete=True)

class JobApplicationCreate(JobApplicationBase):
    pass

class JobApplicationUpdate(SQLModel):
    company_name: str | None = None
    role_title: str | None = None
    job_url: str | None = None
    location: str | None = None
    salary_range: str | None = None
    job_description: str | None = None
    status: ApplicationStatus | None = None
    notes: str | None = None