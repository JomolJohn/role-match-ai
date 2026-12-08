from datetime import datetime, timezone
from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel

class MasterProfileBase(SQLModel):
    full_name: str
    headline: str | None = None
    email: str
    phone: str | None = None
    location: str | None = None
    summary: str | None = None
    skills: list[str] = Field(default_factory=list, sa_column=Column(JSON))
    experience_years: int = 0
    resume_text: str | None = None

class MasterProfile(MasterProfileBase, table=True):
    __tablename__ = "master_profiles"
    id: int | None = Field(default=None, primary_key=True)
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MasterProfileUpdate(MasterProfileBase):
    pass