from datetime import datetime, timezone
from enum import Enum
from sqlmodel import Field, Relationship, SQLModel

class RoundOutcome(str, Enum):
    PENDING = "pending"
    PASSED = "passed"
    FAILED = "failed"
    CANCELLED = "cancelled"

class InterviewRoundBase(SQLModel):
    round_number: int = 1
    round_type: str  # e.g., "HR Screen", "Technical", "System Design", "Final"
    interviewer_name: str | None = None
    scheduled_at: datetime | None = None
    outcome: RoundOutcome = RoundOutcome.PENDING
    feedback_notes: str | None = None

class InterviewRound(InterviewRoundBase, table=True):
    __tablename__ = "interview_rounds"
    id: int | None = Field(default=None, primary_key=True)
    application_id: int = Field(foreign_key="job_applications.id")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    application: "JobApplication" = Relationship(back_populates="rounds")

class InterviewRoundCreate(InterviewRoundBase):
    pass

class InterviewRoundUpdate(SQLModel):
    round_number: int | None = None
    round_type: str | None = None
    interviewer_name: str | None = None
    scheduled_at: datetime | None = None
    outcome: RoundOutcome | None = None
    feedback_notes: str | None = None