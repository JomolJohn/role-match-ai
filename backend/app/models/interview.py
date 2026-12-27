from datetime import datetime, timezone
from enum import Enum
from sqlmodel import Field, Relationship, SQLModel


class RoundOutcome(str, Enum):
    PENDING = "pending"
    PASSED = "passed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class QuestionCategory(str, Enum):
    BEHAVIORAL = "behavioral"
    TECHNICAL = "technical"
    SYSTEM_DESIGN = "system_design"
    CODING = "coding"
    ROLE_DOMAIN = "role_domain"
    CULTURE_FIT = "culture_fit"
    OTHER = "other"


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
    questions: list["InterviewQuestion"] = Relationship(
        back_populates="round", cascade_delete=True
    )


class InterviewRoundCreate(InterviewRoundBase):
    pass


class InterviewRoundUpdate(SQLModel):
    round_number: int | None = None
    round_type: str | None = None
    interviewer_name: str | None = None
    scheduled_at: datetime | None = None
    outcome: RoundOutcome | None = None
    feedback_notes: str | None = None


class InterviewQuestionBase(SQLModel):
    question_text: str = Field(min_length=2, max_length=2000)
    category: QuestionCategory | None = None
    my_answer_notes: str | None = Field(default=None, max_length=5000)


class InterviewQuestion(InterviewQuestionBase, table=True):
    __tablename__ = "interview_questions"
    id: int | None = Field(default=None, primary_key=True)
    round_id: int = Field(foreign_key="interview_rounds.id", index=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    ai_suggested_answer: str | None = None
    ai_answer_generated_at: datetime | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    round: "InterviewRound" = Relationship(back_populates="questions")


class InterviewQuestionCreate(InterviewQuestionBase):
    generate_suggestion: bool = False


class InterviewQuestionUpdate(SQLModel):
    question_text: str | None = Field(default=None, min_length=2, max_length=2000)
    category: QuestionCategory | None = None
    my_answer_notes: str | None = Field(default=None, max_length=5000)


class InterviewQuestionWithContext(SQLModel):
    id: int
    round_id: int
    user_id: int
    application_id: int
    question_text: str
    category: QuestionCategory | None = None
    my_answer_notes: str | None = None
    ai_suggested_answer: str | None = None
    ai_answer_generated_at: datetime | None = None
    created_at: datetime
    company_name: str
    role_title: str
    round_type: str
    round_number: int
