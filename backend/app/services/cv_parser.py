from dataclasses import dataclass
from datetime import datetime, timezone
import io
from pathlib import Path
import re

from docx import Document
from pypdf import PdfReader

SUPPORTED_CV_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(
    r"(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,5}(?!\d)"
)
YEARS_MENTION_RE = re.compile(
    r"\b(\d{1,2})\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:[\w\s]{0,20})?experience\b",
    re.IGNORECASE,
)
YEAR_RANGE_RE = re.compile(
    r"\b((?:19|20)\d{2})\s*(?:-|–|—|to)\s*((?:19|20)\d{2}|present|current|now)\b",
    re.IGNORECASE,
)

SECTION_HEADERS = {
    "summary": {"summary", "professional summary", "executive summary", "profile", "about", "about me", "objective", "career objective"},
    "skills": {"skills", "technical skills", "core skills", "core competencies", "technologies", "tech stack", "tools"},
    "experience": {"experience", "work experience", "professional experience", "employment", "employment history", "career history"},
    "education": {"education", "academic background", "qualifications"},
    "projects": {"projects", "key projects", "selected projects"},
    "certifications": {"certifications", "certificates", "licenses"},
}

ROLE_KEYWORDS = (
    "engineer",
    "developer",
    "architect",
    "manager",
    "director",
    "lead",
    "designer",
    "analyst",
    "scientist",
    "consultant",
    "specialist",
    "administrator",
    "coordinator",
    "intern",
    "product",
    "devops",
    "sre",
    "qa",
    "researcher",
)

KNOWN_SKILLS = [
    "Python", "TypeScript", "JavaScript", "Java", "Go", "Rust", "C++", "C#", "Ruby", "PHP", "Swift", "Kotlin",
    "React", "Next.js", "Vue.js", "Angular", "Svelte", "HTML", "CSS", "Tailwind CSS",
    "Node.js", "Express", "FastAPI", "Django", "Flask", "Spring Boot", ".NET", "GraphQL", "REST API",
    "PostgreSQL", "MySQL", "SQLite", "MongoDB", "Redis", "Elasticsearch", "SQL", "SQLModel", "SQLAlchemy",
    "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform", "CI/CD", "GitHub Actions", "Git", "Linux", "NGINX",
    "PyTorch", "TensorFlow", "Scikit-learn", "Pandas", "NumPy", "Machine Learning", "LLM", "NLP", "Data Analysis",
    "Microservices", "System Design", "Agile", "Scrum", "Jira", "Figma", "Product Management",
]


@dataclass
class ParsedCV:
    first_name: str
    last_name: str
    email: str
    headline: str | None
    phone: str | None
    location: str | None
    summary: str | None
    skills: list[str]
    experience_years: int
    work_experiences: list[dict]
    educations: list[dict]
    resume_text: str


def extract_text_from_upload(filename: str, content: bytes) -> str:
    """Extract clean plain text from an uploaded PDF, DOCX, TXT, or MD file."""
    ext = Path(filename or "").suffix.lower()
    if ext not in SUPPORTED_CV_EXTENSIONS:
        raise ValueError(
            "Unsupported file format. Please upload a PDF, DOCX, TXT, or MD file."
        )

    if ext == ".pdf":
        reader = PdfReader(io.BytesIO(content))
        pages = [page.extract_text() or "" for page in reader.pages]
        raw_text = "\n".join(pages)
    elif ext == ".docx":
        doc = Document(io.BytesIO(content))
        parts = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(
                    cell.text.strip() for cell in row.cells if cell.text.strip()
                )
                if row_text:
                    parts.append(row_text)
        raw_text = "\n".join(parts)
    else:
        try:
            raw_text = content.decode("utf-8")
        except UnicodeDecodeError:
            raw_text = content.decode("latin-1", errors="ignore")

    cleaned = raw_text.replace("\x00", "").replace("\r\n", "\n").replace("\r", "\n")
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    if len(cleaned) < 20:
        raise ValueError(
            "Could not extract readable text from this file. If it is a scanned PDF, please upload a text-based PDF, DOCX, or TXT CV."
        )
    return cleaned


def _detect_section(line: str) -> str | None:
    normalized = re.sub(r"[:\-–—|#*_]+$", "", line.strip()).strip().lower()
    if len(normalized) > 45:
        return None
    for section_key, aliases in SECTION_HEADERS.items():
        if normalized in aliases:
            return section_key
    return None


def _split_sections(lines: list[str]) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {"header": []}
    current = "header"
    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        detected = _detect_section(stripped)
        if detected:
            current = detected
            sections.setdefault(current, [])
        else:
            sections.setdefault(current, []).append(stripped)
    return sections


def _extract_name(header_lines: list[str], fallback_name: str) -> str:
    for line in header_lines[:5]:
        if "@" in line or "http" in line.lower() or re.search(r"\d{3,}", line):
            continue
        cleaned = re.sub(r"^#+\s*", "", line).strip()
        words = cleaned.split()
        if 2 <= len(words) <= 4 and len(cleaned) <= 50:
            lowered = cleaned.lower()
            if not any(w in lowered for w in ("resume", "curriculum", "vitae", "profile")):
                return cleaned
    return fallback_name


def _extract_phone(text: str) -> str | None:
    for match in PHONE_RE.finditer(text[:1500]):
        candidate = match.group(0).strip()
        digits = re.sub(r"\D", "", candidate)
        if 8 <= len(digits) <= 15 and not re.match(r"^(19|20)\d{2}[\s.-](19|20)\d{2}$", candidate):
            return candidate
    return None


def _extract_location(header_lines: list[str]) -> str | None:
    for line in header_lines[:8]:
        loc_match = re.search(
            r"(?:location|address|based in)\s*[:\-]\s*([^|\n]+)",
            line,
            re.IGNORECASE,
        )
        if loc_match:
            return loc_match.group(1).strip()

    for line in header_lines[:8]:
        parts = [p.strip() for p in re.split(r"[|•·]", line) if p.strip()]
        for part in parts:
            if "@" in part or "http" in part.lower():
                continue
            if re.match(r"^[A-Z][a-zA-Z\s.-]+,\s*[A-Z][a-zA-Z\s.-]{1,24}$", part):
                if not any(kw in part.lower() for kw in ROLE_KEYWORDS):
                    return part
    return None


def _extract_headline(header_lines: list[str], full_name: str) -> str | None:
    for line in header_lines[:6]:
        cleaned = re.sub(r"^#+\s*", "", line).strip()
        if not cleaned or cleaned == full_name:
            continue
        if "@" in cleaned or "http" in cleaned.lower():
            continue
        if re.search(r"\d{4}", cleaned):
            continue
        if len(cleaned) <= 90 and any(kw in cleaned.lower() for kw in ROLE_KEYWORDS):
            return cleaned
    return None


def _extract_skills(skills_lines: list[str], full_text: str) -> list[str]:
    found: list[str] = []
    seen_lower: set[str] = set()

    def add_skill(skill: str) -> None:
        cleaned = skill.strip(" .•-*•\t")
        if not cleaned or len(cleaned) > 40 or len(cleaned) < 2:
            return
        if cleaned.lower() in {"and", "or", "with", "using", "skills", "tools"}:
            return
        key = cleaned.lower()
        if key not in seen_lower:
            seen_lower.add(key)
            found.append(cleaned)

    for line in skills_lines:
        # Remove category prefixes like "Languages: Python, Go"
        if ":" in line:
            _, line = line.split(":", 1)
        for token in re.split(r"[,|•;/·]", line):
            add_skill(token)

    for known in KNOWN_SKILLS:
        pattern = re.compile(r"(?<!\w)" + re.escape(known) + r"(?!\w)", re.IGNORECASE)
        if pattern.search(full_text):
            add_skill(known)

    return found[:30]


def _extract_experience_years(experience_lines: list[str], full_text: str) -> int:
    best_years = 0
    for match in YEARS_MENTION_RE.finditer(full_text):
        years = int(match.group(1))
        if 0 < years <= 50:
            best_years = max(best_years, years)

    target_text = "\n".join(experience_lines) if experience_lines else full_text
    current_year = datetime.now(timezone.utc).year
    start_years: list[int] = []
    end_years: list[int] = []

    for match in YEAR_RANGE_RE.finditer(target_text):
        start = int(match.group(1))
        raw_end = match.group(2).lower()
        end = current_year if raw_end in {"present", "current", "now"} else int(raw_end)
        if 1970 <= start <= current_year and start <= end <= current_year + 1:
            start_years.append(start)
            end_years.append(end)

    if start_years and end_years:
        span = max(end_years) - min(start_years)
        if 0 < span <= 50:
            best_years = max(best_years, span)

    return best_years


def _is_bullet_line(line: str) -> bool:
    return bool(re.match(r"^(?:[•\-*]|\d+\.)\s+", line.strip()))


def _strip_bullet(line: str) -> str:
    return re.sub(r"^(?:[•\-*]|\d+\.)\s+", "", line.strip()).strip()


def _parse_role_header(line: str) -> dict:
    period = ""
    cleaned = line.strip()
    date_match = YEAR_RANGE_RE.search(cleaned)
    if date_match:
        period = date_match.group(0).strip()
        cleaned = (cleaned[: date_match.start()] + cleaned[date_match.end() :]).strip(" ()|,-–—")
    else:
        single_year = re.search(r"\b((?:19|20)\d{2})\b", cleaned)
        if single_year:
            period = single_year.group(1)
            cleaned = (cleaned[: single_year.start()] + cleaned[single_year.end() :]).strip(" ()|,-–—")

    role = cleaned
    company = ""
    for sep in (" at ", " @ ", " | ", " — ", " – ", " - ", ", "):
        if sep in cleaned:
            left, right = [p.strip() for p in cleaned.split(sep, 1)]
            if left and right:
                role, company = left, right
                break

    return {
        "role": role or "Experience",
        "company": company,
        "period": period,
        "bullets": [],
    }


def extract_work_experiences(
    experience_lines: list[str], fallback_role: str | None = None
) -> list[dict]:
    """Extract structured work experience entries from experience section lines."""
    entries: list[dict] = []
    current: dict | None = None

    for raw in experience_lines:
        line = raw.strip()
        if not line:
            continue

        is_bullet = _is_bullet_line(line)
        has_date_range = bool(YEAR_RANGE_RE.search(line))

        if not is_bullet and (has_date_range or (len(line) <= 95 and not line.endswith("."))):
            # Looks like a role/company/period header
            if current is not None and (current["bullets"] or current["company"] or current["period"]):
                entries.append(current)
            current = _parse_role_header(line)
        else:
            bullet_text = _strip_bullet(line)
            if not bullet_text:
                continue
            if current is None:
                current = {
                    "role": fallback_role or "Professional Experience",
                    "company": "",
                    "period": "",
                    "bullets": [],
                }
            current["bullets"].append(bullet_text)

    if current is not None and (current["bullets"] or current["company"] or current["period"]):
        entries.append(current)

    return entries[:10]


def extract_educations(education_lines: list[str]) -> list[dict]:
    """Extract structured education entries from education section lines."""
    entries: list[dict] = []
    for raw in education_lines:
        line = _strip_bullet(raw)
        if len(line) < 6:
            continue

        period = ""
        date_match = YEAR_RANGE_RE.search(line)
        if date_match:
            period = date_match.group(0).strip()
            cleaned = (line[: date_match.start()] + line[date_match.end() :]).strip(" ()|,-–—")
        else:
            year_match = re.search(r"\b((?:19|20)\d{2})\b", line)
            if year_match:
                period = year_match.group(1)
                cleaned = (line[: year_match.start()] + line[year_match.end() :]).strip(" ()|,-–—")
            else:
                cleaned = line

        degree = cleaned
        institution = ""
        for sep in (" — ", " – ", " - ", " | ", ", "):
            if sep in cleaned:
                left, right = [p.strip() for p in cleaned.split(sep, 1)]
                if left and right:
                    degree, institution = left, right
                    break

        entries.append(
            {
                "degree": degree,
                "institution": institution,
                "period": period,
                "details": "",
            }
        )
        if len(entries) >= 6:
            break

    return entries


def parse_structured_sections(
    text: str, fallback_role: str | None = None
) -> tuple[list[dict], list[dict]]:
    """Extract structured work experiences and educations from full resume text."""
    lines = [line.strip() for line in text.split("\n") if line.strip()]
    sections = _split_sections(lines)
    experiences = extract_work_experiences(
        sections.get("experience", []), fallback_role=fallback_role
    )
    educations = extract_educations(sections.get("education", []))
    return experiences, educations


def parse_cv_text(
    text: str,
    fallback_name: str,
    fallback_email: str,
) -> ParsedCV:
    """Parse extracted CV text into structured MasterProfile fields."""
    lines = [line.strip() for line in text.split("\n") if line.strip()]
    sections = _split_sections(lines)
    header_lines = sections.get("header", [])

    email_match = EMAIL_RE.search(text)
    email = email_match.group(0).lower() if email_match else fallback_email

    full_name = _extract_name(header_lines, fallback_name)
    name_parts = full_name.split(maxsplit=1)
    first_name = name_parts[0]
    last_name = name_parts[1] if len(name_parts) > 1 else ""
    phone = _extract_phone(text)
    location = _extract_location(header_lines)
    headline = _extract_headline(header_lines, full_name)

    summary_lines = sections.get("summary", [])
    summary = " ".join(summary_lines).strip()[:1200] if summary_lines else None

    skills = _extract_skills(sections.get("skills", []), text)
    experience_years = _extract_experience_years(sections.get("experience", []), text)
    work_experiences = extract_work_experiences(
        sections.get("experience", []), fallback_role=headline
    )
    educations = extract_educations(sections.get("education", []))

    return ParsedCV(
        first_name=first_name,
        last_name=last_name,
        email=email,
        headline=headline,
        phone=phone,
        location=location,
        summary=summary,
        skills=skills,
        experience_years=experience_years,
        work_experiences=work_experiences,
        educations=educations,
        resume_text=text,
    )
