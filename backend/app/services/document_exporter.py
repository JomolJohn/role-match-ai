import io
from docx import Document
from docx.shared import Pt

from app.models.documents import CoverLetterDraft, TailoredResume
from app.models.profile import MasterProfile
from app.models.user import User


def _contact_line(user: User, profile: MasterProfile | None) -> str:
    email = (profile.email if profile else None) or user.email
    phone = (profile.phone if profile else None) or user.phone
    location = (profile.location if profile else None) or user.location
    return " · ".join(part for part in (email, phone, location) if part)


def _full_name(user: User, profile: MasterProfile | None) -> str:
    if profile:
        name = f"{profile.first_name} {profile.last_name}".strip()
        if name:
            return name
    return f"{user.first_name} {user.last_name}".strip()


def resume_to_markdown(
    resume: TailoredResume, user: User, profile: MasterProfile | None
) -> str:
    name = _full_name(user, profile)
    contact = _contact_line(user, profile)
    lines: list[str] = [f"# {name}"]
    if resume.tailored_headline:
        lines.append(f"**{resume.tailored_headline}**")
    if contact:
        lines.append(contact)

    lines.extend(["", "## Professional Summary", resume.tailored_summary])

    if resume.skills:
        lines.extend(["", "## Core Skills", ", ".join(resume.skills)])

    if resume.experiences:
        lines.extend(["", "## Experience"])
        for exp in resume.experiences:
            header_parts = [exp.get("role") or "Role"]
            if exp.get("company"):
                header_parts.append(exp["company"])
            header = " — ".join(header_parts)
            if exp.get("period"):
                header = f"{header} ({exp['period']})"
            lines.append(f"### {header}")
            for b in exp.get("bullets") or []:
                text = b.get("text") if isinstance(b, dict) else str(b)
                if text:
                    lines.append(f"- {text}")
            lines.append("")

    if resume.educations:
        lines.extend(["## Education"])
        for edu in resume.educations:
            deg = edu.get("degree") or ""
            inst = f" — {edu['institution']}" if edu.get("institution") else ""
            period = f" ({edu['period']})" if edu.get("period") else ""
            if deg or inst:
                lines.append(f"- **{deg}**{inst}{period}")

    return "\n".join(lines).strip() + "\n"


def resume_to_text(
    resume: TailoredResume, user: User, profile: MasterProfile | None
) -> str:
    name = _full_name(user, profile)
    contact = _contact_line(user, profile)
    lines: list[str] = [name.upper()]
    if resume.tailored_headline:
        lines.append(resume.tailored_headline)
    if contact:
        lines.append(contact)

    lines.extend(["", "PROFESSIONAL SUMMARY", "-" * 20, resume.tailored_summary])

    if resume.skills:
        lines.extend(["", "CORE SKILLS", "-" * 11, ", ".join(resume.skills)])

    if resume.experiences:
        lines.extend(["", "EXPERIENCE", "-" * 10])
        for exp in resume.experiences:
            header_parts = [exp.get("role") or "Role"]
            if exp.get("company"):
                header_parts.append(exp["company"])
            header = " | ".join(header_parts)
            if exp.get("period"):
                header = f"{header} ({exp['period']})"
            lines.append(header)
            for b in exp.get("bullets") or []:
                text = b.get("text") if isinstance(b, dict) else str(b)
                if text:
                    lines.append(f"  * {text}")
            lines.append("")

    if resume.educations:
        lines.extend(["EDUCATION", "-" * 9])
        for edu in resume.educations:
            deg = edu.get("degree") or ""
            inst = f" - {edu['institution']}" if edu.get("institution") else ""
            period = f" ({edu['period']})" if edu.get("period") else ""
            if deg or inst:
                lines.append(f"  * {deg}{inst}{period}")

    return "\n".join(lines).strip() + "\n"


def resume_to_docx(
    resume: TailoredResume, user: User, profile: MasterProfile | None
) -> bytes:
    doc = Document()
    name = _full_name(user, profile)
    contact = _contact_line(user, profile)

    title_p = doc.add_paragraph()
    title_run = title_p.add_run(name)
    title_run.bold = True
    title_run.font.size = Pt(18)

    if resume.tailored_headline:
        hl_p = doc.add_paragraph(resume.tailored_headline)
        if hl_p.runs:
            hl_p.runs[0].bold = True
            hl_p.runs[0].font.size = Pt(11)

    if contact:
        c_p = doc.add_paragraph(contact)
        if c_p.runs:
            c_p.runs[0].font.size = Pt(9.5)

    doc.add_heading("Professional Summary", level=2)
    doc.add_paragraph(resume.tailored_summary)

    if resume.skills:
        doc.add_heading("Core Skills", level=2)
        doc.add_paragraph(", ".join(resume.skills))

    if resume.experiences:
        doc.add_heading("Experience", level=2)
        for exp in resume.experiences:
            header_parts = [exp.get("role") or "Role"]
            if exp.get("company"):
                header_parts.append(exp["company"])
            header = " — ".join(header_parts)
            if exp.get("period"):
                header = f"{header} ({exp['period']})"
            h_p = doc.add_paragraph()
            h_run = h_p.add_run(header)
            h_run.bold = True
            for b in exp.get("bullets") or []:
                text = b.get("text") if isinstance(b, dict) else str(b)
                if text:
                    doc.add_paragraph(text, style="List Bullet")

    if resume.educations:
        doc.add_heading("Education", level=2)
        for edu in resume.educations:
            deg = edu.get("degree") or ""
            inst = f" — {edu['institution']}" if edu.get("institution") else ""
            period = f" ({edu['period']})" if edu.get("period") else ""
            if deg or inst:
                doc.add_paragraph(f"{deg}{inst}{period}", style="List Bullet")

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def cover_letter_to_markdown(
    draft: CoverLetterDraft, user: User, profile: MasterProfile | None
) -> str:
    name = _full_name(user, profile)
    contact = _contact_line(user, profile)
    lines: list[str] = [f"# {name}"]
    if contact:
        lines.append(contact)
    lines.extend(["", f"**Subject:** {draft.subject_line}", "", draft.greeting, "", draft.opening_paragraph, ""])
    for para in draft.body_paragraphs or []:
        if para.strip():
            lines.extend([para.strip(), ""])
    lines.extend([draft.closing_paragraph, "", draft.sign_off, f"**{name}**"])
    return "\n".join(lines).strip() + "\n"


def cover_letter_to_text(
    draft: CoverLetterDraft, user: User, profile: MasterProfile | None
) -> str:
    name = _full_name(user, profile)
    contact = _contact_line(user, profile)
    lines: list[str] = [name]
    if contact:
        lines.append(contact)
    lines.extend(["", f"Subject: {draft.subject_line}", "", draft.greeting, "", draft.opening_paragraph, ""])
    for para in draft.body_paragraphs or []:
        if para.strip():
            lines.extend([para.strip(), ""])
    lines.extend([draft.closing_paragraph, "", draft.sign_off, name])
    return "\n".join(lines).strip() + "\n"


def cover_letter_to_docx(
    draft: CoverLetterDraft, user: User, profile: MasterProfile | None
) -> bytes:
    doc = Document()
    name = _full_name(user, profile)
    contact = _contact_line(user, profile)

    name_p = doc.add_paragraph()
    name_run = name_p.add_run(name)
    name_run.bold = True
    name_run.font.size = Pt(15)

    if contact:
        c_p = doc.add_paragraph(contact)
        if c_p.runs:
            c_p.runs[0].font.size = Pt(9.5)

    subj_p = doc.add_paragraph()
    subj_run = subj_p.add_run(f"Subject: {draft.subject_line}")
    subj_run.bold = True

    doc.add_paragraph(draft.greeting)
    doc.add_paragraph(draft.opening_paragraph)
    for para in draft.body_paragraphs or []:
        if para.strip():
            doc.add_paragraph(para.strip())
    doc.add_paragraph(draft.closing_paragraph)
    doc.add_paragraph(f"{draft.sign_off}\n{name}")

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()
