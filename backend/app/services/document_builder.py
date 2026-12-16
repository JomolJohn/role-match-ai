from dataclasses import dataclass
import json
import logging
import re

from fastapi import HTTPException, status
import httpx
from sqlmodel import Session

from app.core.config import settings
from app.models.application import JobApplication
from app.models.assessment import JobAssessment
from app.models.documents import CoverLetterDraft, TailoredResume
from app.models.profile import MasterProfile
from app.models.user import User
from app.services.cv_parser import parse_structured_sections
from app.services.job_matcher import assess_job_fit
from app.services.job_scraper import JobScrapeError, fetch_job_from_url

logger = logging.getLogger(__name__)

VALID_TONES = {"professional", "concise", "enthusiastic"}
VALID_LENGTHS = {"short", "standard", "detailed"}


@dataclass
class ResolvedJobContext:
    role_title: str
    company_name: str
    job_url: str | None
    job_description: str
    assessment: JobAssessment | None
    application_id: int | None


def resolve_job_context(
    *,
    user_id: int,
    session: Session,
    assessment_id: int | None,
    application_id: int | None,
    job_url: str | None,
    job_description: str | None,
    role_title: str | None,
    company_name: str | None,
) -> ResolvedJobContext:
    """Resolve job context from an assessment, tracked application, URL, or pasted JD."""
    title = (role_title or "").strip()
    company = (company_name or "").strip()
    url = (job_url or "").strip() or None
    jd = (job_description or "").strip()
    resolved_assessment: JobAssessment | None = None
    resolved_app_id = application_id

    if assessment_id is not None:
        resolved_assessment = session.get(JobAssessment, assessment_id)
        if resolved_assessment is None or resolved_assessment.user_id != user_id:
            raise HTTPException(status_code=404, detail="Job assessment not found")
        if not title:
            title = resolved_assessment.role_title
        if not company:
            company = resolved_assessment.company_name
        if not url:
            url = resolved_assessment.job_url
        if not jd:
            jd = resolved_assessment.job_description.strip()
        if resolved_app_id is None:
            resolved_app_id = resolved_assessment.application_id

    if resolved_app_id is not None:
        app_obj = session.get(JobApplication, resolved_app_id)
        if app_obj is None or app_obj.user_id != user_id:
            raise HTTPException(status_code=404, detail="Job application not found")
        if not title:
            title = app_obj.role_title
        if not company:
            company = app_obj.company_name
        if not url:
            url = app_obj.job_url
        if not jd and app_obj.job_description:
            jd = app_obj.job_description.strip()

    if not jd and url:
        try:
            extracted = fetch_job_from_url(url)
            jd = extracted.job_description
            url = extracted.url
            if not title and extracted.role_title:
                title = extracted.role_title
            if not company and extracted.company_name:
                company = extracted.company_name
        except JobScrapeError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(exc),
            ) from exc

    if len(jd) < 40:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a job description (at least 40 characters), a fetchable URL, or select an existing assessment/application.",
        )

    return ResolvedJobContext(
        role_title=title or "Target Role",
        company_name=company or "Target Company",
        job_url=url,
        job_description=jd[:20000],
        assessment=resolved_assessment,
        application_id=resolved_app_id,
    )


@dataclass
class ResumeBuildResult:
    tailored_headline: str
    tailored_summary: str
    skills: list[str]
    experiences: list[dict]
    educations: list[dict]
    adjustments_summary: list[dict]
    analysis_mode: str


@dataclass
class CoverLetterBuildResult:
    subject_line: str
    greeting: str
    opening_paragraph: str
    body_paragraphs: list[str]
    closing_paragraph: str
    sign_off: str
    focus_points: list[str]
    analysis_mode: str


def _jd_keywords(job_description: str, matched_skills: list[str]) -> set[str]:
    words = {
        w.lower()
        for w in re.findall(r"[A-Za-z][A-Za-z0-9.+#/-]{2,}", job_description)
        if len(w) >= 3
    }
    words.update(s.lower() for s in matched_skills)
    return words


def _score_bullet(bullet: str, keywords: set[str], matched_skills: list[str]) -> tuple[int, list[str]]:
    lowered = bullet.lower()
    hit_skills = [s for s in matched_skills if s.lower() in lowered]
    token_hits = sum(1 for kw in keywords if len(kw) >= 4 and kw in lowered)
    has_metric = bool(re.search(r"(\d+%|\$\d+|\€\d+|\d+x|\b\d+\s*(?:ms|k|m|users|requests)\b)", lowered))
    score = len(hit_skills) * 4 + min(4, token_hits) + (3 if has_metric else 0)
    return score, hit_skills


def _refine_bullet_text(bullet: str, hit_skills: list[str]) -> tuple[str, bool]:
    """Subtly sharpen bullet phrasing without fabricating any facts or metrics."""
    cleaned = bullet.strip()
    if not cleaned:
        return cleaned, False
    # Ensure sentence ends cleanly and capitalize first letter
    normalized = cleaned[0].upper() + cleaned[1:]
    if not normalized.endswith((".", "!", "?")):
        normalized += "."

    # Avoid mutating bullets that already read crisply; mark matched ones as prioritized/aligned
    changed = normalized != cleaned
    return normalized, changed


def _resolve_structured_profile(
    profile: MasterProfile | None,
    override_resume_text: str | None,
) -> tuple[list[dict], list[dict], str]:
    effective_resume = (
        override_resume_text.strip()
        if override_resume_text and override_resume_text.strip()
        else (profile.resume_text or "" if profile else "")
    )
    fallback_role = profile.headline if profile else None

    if override_resume_text and override_resume_text.strip():
        experiences, educations = parse_structured_sections(
            effective_resume, fallback_role=fallback_role
        )
    else:
        experiences = list(profile.work_experiences) if profile and profile.work_experiences else []
        educations = list(profile.educations) if profile and profile.educations else []
        if (not experiences or not educations) and effective_resume.strip():
            parsed_exp, parsed_edu = parse_structured_sections(
                effective_resume, fallback_role=fallback_role
            )
            if not experiences:
                experiences = parsed_exp
            if not educations:
                educations = parsed_edu

    return experiences, educations, effective_resume


def _get_assessment_signals(
    user: User,
    profile: MasterProfile | None,
    job_description: str,
    role_title: str,
    company_name: str,
    assessment: JobAssessment | None,
    override_resume_text: str | None,
) -> dict:
    if assessment is not None and not (override_resume_text and override_resume_text.strip()):
        return {
            "matched_skills": list(assessment.matched_skills or []),
            "missing_skills": list(assessment.missing_skills or []),
            "competitive_advantages": list(assessment.competitive_advantages or []),
            "actual_gaps": list(assessment.actual_gaps or []),
            "key_expectations": list(assessment.key_expectations or []),
            "overall_summary": assessment.overall_summary,
        }

    fit = assess_job_fit(
        user=user,
        profile=profile,
        job_description=job_description,
        role_title=role_title,
        company_name=company_name,
        override_resume_text=override_resume_text,
    )
    return {
        "matched_skills": fit.matched_skills,
        "missing_skills": fit.missing_skills,
        "competitive_advantages": fit.competitive_advantages,
        "actual_gaps": fit.actual_gaps,
        "key_expectations": fit.key_expectations,
        "overall_summary": fit.overall_summary,
    }


def generate_tailored_resume(
    user: User,
    profile: MasterProfile | None,
    job_description: str,
    role_title: str,
    company_name: str,
    assessment: JobAssessment | None = None,
    override_resume_text: str | None = None,
) -> ResumeBuildResult:
    """Build a strictly grounded, role-tailored resume from real profile/CV data."""
    experiences_raw, educations_raw, effective_resume = _resolve_structured_profile(
        profile, override_resume_text
    )
    signals = _get_assessment_signals(
        user=user,
        profile=profile,
        job_description=job_description,
        role_title=role_title,
        company_name=company_name,
        assessment=assessment,
        override_resume_text=override_resume_text,
    )

    matched_skills: list[str] = signals["matched_skills"]
    key_expectations: list[str] = signals["key_expectations"]
    advantages: list[dict] = signals["competitive_advantages"]

    # 1. Tailor Headline (grounded in real profile headline + matched skills)
    base_headline = (
        (profile.headline if profile else None)
        or user.headline
        or (experiences_raw[0].get("role") if experiences_raw else None)
        or "Software & Technology Professional"
    )
    top_matched = matched_skills[:3]
    if top_matched:
        tailored_headline = f"{base_headline} · {' · '.join(top_matched)}"
    else:
        tailored_headline = base_headline

    # 2. Tailor Summary (grounded in real experience years, summary, and matched strengths)
    exp_years = profile.experience_years if profile else 0
    base_summary = ((profile.summary if profile else None) or user.bio or "").strip()
    role_phrase = role_title or "this role"
    company_phrase = f" at {company_name}" if company_name else ""

    summary_parts: list[str] = []
    if exp_years > 0:
        summary_parts.append(
            f"{base_headline} with {exp_years}+ years of experience targeting {role_phrase}{company_phrase}."
        )
    else:
        summary_parts.append(
            f"{base_headline} focused on delivering high-impact work aligned with {role_phrase}{company_phrase}."
        )

    if matched_skills:
        summary_parts.append(
            f"Brings verified hands-on experience in {', '.join(matched_skills[:6])}."
        )
    if base_summary:
        summary_parts.append(base_summary)
    elif advantages and advantages[0].get("evidence"):
        summary_parts.append(f"Proven track record including: {advantages[0]['evidence']}")

    tailored_summary = " ".join(summary_parts).strip()

    # 3. Prioritize verified skills (matched JD skills first, remaining profile skills after)
    profile_skills = list(profile.skills) if profile and profile.skills else []
    matched_lower = {s.lower() for s in matched_skills}
    prioritized_skills: list[str] = []
    seen_skills: set[str] = set()

    for s in matched_skills + profile_skills:
        key = s.strip().lower()
        if key and key not in seen_skills:
            seen_skills.add(key)
            prioritized_skills.append(s.strip())

    # 4. Reorder & annotate experience bullets
    keywords = _jd_keywords(job_description, matched_skills)
    tailored_experiences: list[dict] = []
    prioritized_bullet_count = 0

    for exp in experiences_raw:
        orig_bullets = [str(b).strip() for b in (exp.get("bullets") or []) if str(b).strip()]
        scored = []
        for idx, b in enumerate(orig_bullets):
            score, hit_skills = _score_bullet(b, keywords, matched_skills)
            scored.append((idx, score, hit_skills, b))

        # Stable sort by relevance score descending
        scored_sorted = sorted(scored, key=lambda item: (-item[1], item[0]))
        reordered = [item[0] for item in scored_sorted] != list(range(len(scored)))

        bullet_items: list[dict] = []
        for new_idx, (orig_idx, score, hit_skills, orig_text) in enumerate(scored_sorted):
            refined_text, text_changed = _refine_bullet_text(orig_text, hit_skills)
            moved_up = new_idx < orig_idx and score > 0
            is_tailored = bool(hit_skills or moved_up or text_changed)
            if is_tailored:
                prioritized_bullet_count += 1

            if hit_skills and moved_up:
                rationale = f"Moved up & highlighted for {', '.join(hit_skills[:3])} alignment"
            elif hit_skills:
                rationale = f"Aligned with target requirement: {', '.join(hit_skills[:3])}"
            elif moved_up:
                rationale = "Prioritized for role relevance and measurable impact"
            else:
                rationale = "Original CV bullet preserved"

            bullet_items.append(
                {
                    "text": refined_text,
                    "original_text": orig_text,
                    "is_tailored": is_tailored,
                    "rationale": rationale,
                }
            )

        tailored_experiences.append(
            {
                "role": exp.get("role") or "Role",
                "company": exp.get("company") or "",
                "period": exp.get("period") or "",
                "reordered": reordered,
                "bullets": bullet_items,
            }
        )

    adjustments_summary: list[dict] = [
        {
            "section": "Headline & Summary",
            "change_type": "Tailored",
            "description": (
                f"Positioned your headline and summary around {role_phrase} and matched strengths ({', '.join(top_matched) if top_matched else 'core background'})."
            ),
        },
        {
            "section": "Skills Ordering",
            "change_type": "Prioritized",
            "description": (
                f"Moved {sum(1 for s in prioritized_skills if s.lower() in matched_lower)} role-matched verified skills to the top of your skills section without adding unverified skills."
            ),
        },
        {
            "section": "Work Experience Bullets",
            "change_type": "Highlighted & Reordered",
            "description": (
                f"Highlighted {prioritized_bullet_count} role-relevant bullets across {len(tailored_experiences)} experience entries while keeping original dates, employers, and facts intact."
            ),
        },
    ]
    if key_expectations:
        adjustments_summary.append(
            {
                "section": "Role Alignment Focus",
                "change_type": "Assessment Context",
                "description": f"Targeted against key JD expectation: \"{key_expectations[0][:120]}\"",
            }
        )

    baseline = ResumeBuildResult(
        tailored_headline=tailored_headline,
        tailored_summary=tailored_summary,
        skills=prioritized_skills,
        experiences=tailored_experiences,
        educations=educations_raw,
        adjustments_summary=adjustments_summary,
        analysis_mode="deterministic",
    )

    return _try_llm_resume_polish(
        user=user,
        profile=profile,
        effective_resume=effective_resume,
        job_description=job_description,
        role_title=role_title,
        company_name=company_name,
        baseline=baseline,
    )


def _try_llm_resume_polish(
    user: User,
    profile: MasterProfile | None,
    effective_resume: str,
    job_description: str,
    role_title: str,
    company_name: str,
    baseline: ResumeBuildResult,
) -> ResumeBuildResult:
    if not settings.LLM_API_KEY:
        return baseline

    prompt_payload = {
        "candidate_name": f"{user.first_name} {user.last_name}".strip(),
        "target_role": role_title,
        "target_company": company_name,
        "job_description": job_description[:7000],
        "source_resume_text": effective_resume[:8000],
        "baseline_resume": {
            "tailored_headline": baseline.tailored_headline,
            "tailored_summary": baseline.tailored_summary,
            "skills": baseline.skills,
            "experiences": baseline.experiences,
        },
    }
    system_prompt = (
        "You are a precision resume editor. Refine ONLY the wording of tailored_headline, "
        "tailored_summary, and experience bullets to better align with the target job description. "
        "CRITICAL GROUNDING RULE: Never invent companies, job titles, dates, degrees, metrics, or "
        "skills absent from source_resume_text/baseline_resume. Keep original_text unchanged for each bullet. "
        "Return strict JSON with keys: tailored_headline (str), tailored_summary (str), "
        "experiences (list matching baseline length with bullets[{text, original_text, is_tailored, rationale}])."
    )

    endpoint = f"{settings.LLM_BASE_URL.rstrip('/')}/chat/completions"
    try:
        with httpx.Client(timeout=25.0) as client:
            resp = client.post(
                endpoint,
                headers={
                    "Authorization": f"Bearer {settings.LLM_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.LLM_MODEL,
                    "temperature": 0.2,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": json.dumps(prompt_payload)},
                    ],
                },
            )
        resp.raise_for_status()
        parsed = json.loads(resp.json()["choices"][0]["message"]["content"])
        experiences = parsed.get("experiences")
        if isinstance(experiences, list) and len(experiences) == len(baseline.experiences):
            merged_exps = []
            for base_exp, new_exp in zip(baseline.experiences, experiences):
                merged_exps.append(
                    {
                        "role": base_exp["role"],
                        "company": base_exp["company"],
                        "period": base_exp["period"],
                        "reordered": base_exp.get("reordered", False),
                        "bullets": new_exp.get("bullets") or base_exp["bullets"],
                    }
                )
        else:
            merged_exps = baseline.experiences

        return ResumeBuildResult(
            tailored_headline=str(parsed.get("tailored_headline") or baseline.tailored_headline),
            tailored_summary=str(parsed.get("tailored_summary") or baseline.tailored_summary),
            skills=baseline.skills,
            experiences=merged_exps,
            educations=baseline.educations,
            adjustments_summary=baseline.adjustments_summary,
            analysis_mode="llm",
        )
    except Exception:
        logger.warning("LLM resume polish failed; keeping deterministic tailored resume.", exc_info=True)
        return baseline


def _build_deterministic_cover_letter(
    user: User,
    profile: MasterProfile | None,
    job_description: str,
    role_title: str,
    company_name: str,
    tone: str,
    length: str,
    focus_points: list[str],
    signals: dict,
    experiences_raw: list[dict],
    educations_raw: list[dict],
) -> CoverLetterBuildResult:
    full_name = f"{user.first_name} {user.last_name}".strip()
    role_label = role_title or "this position"
    company_label = company_name or "your team"
    exp_years = profile.experience_years if profile else 0
    matched_skills: list[str] = signals["matched_skills"]
    advantages: list[dict] = signals["competitive_advantages"]
    actual_gaps: list[dict] = signals["actual_gaps"]
    key_expectations: list[str] = signals["key_expectations"]

    resolved_focus = [fp.strip() for fp in focus_points if fp.strip()]
    if not resolved_focus:
        resolved_focus = [
            adv.get("title", "") for adv in advantages[:2] if adv.get("title")
        ] or matched_skills[:3]

    subject_line = f"Application for {role_label} — {full_name}"
    greeting = f"Dear {company_label} Hiring Team," if company_name else "Dear Hiring Manager,"

    # Opening paragraph by tone
    years_phrase = f" with {exp_years}+ years of hands-on experience" if exp_years > 0 else ""
    skill_phrase = f" across {', '.join(matched_skills[:4])}" if matched_skills else ""

    if tone == "concise":
        opening = (
            f"I am writing to apply for the {role_label} role at {company_label}. "
            f"As a {(profile.headline if profile else None) or user.headline or 'dedicated professional'}{years_phrase}{skill_phrase}, "
            f"my background aligns directly with your core priorities."
        )
    elif tone == "enthusiastic":
        opening = (
            f"I am excited to apply for the {role_label} opportunity at {company_label}. "
            f"Having followed the impact of teams solving similar challenges, I bring{years_phrase}{skill_phrase} "
            f"and a strong track record of turning technical ideas into measurable results."
        )
    else:
        opening = (
            f"I am pleased to submit my application for the {role_label} position at {company_label}. "
            f"Bringing{( ' ' + years_phrase.strip()) if years_phrase else ' practical experience'}{skill_phrase}, "
            f"I am confident my background in delivering reliable solutions makes me a strong contributor to your team."
        )

    # Body paragraphs
    body_paragraphs: list[str] = []

    # Paragraph 1: Strongest competitive advantage + real evidence from CV
    top_evidence = advantages[0].get("evidence") if advantages else None
    recent_role = experiences_raw[0] if experiences_raw else None
    role_ctx = ""
    if recent_role and recent_role.get("role"):
        comp = f" at {recent_role['company']}" if recent_role.get("company") else ""
        role_ctx = f"In my work as {recent_role['role']}{comp}, "

    if top_evidence:
        p1 = (
            f"{role_ctx}I delivered tangible outcomes directly relevant to this role—for example: \"{top_evidence}\""
        )
    elif recent_role and recent_role.get("bullets"):
        p1 = f"{role_ctx}{recent_role['bullets'][0]}"
    else:
        p1 = (
            f"Throughout my career, I have focused on building maintainable systems and collaborating closely across teams"
            f"{(' using ' + ', '.join(matched_skills[:4])) if matched_skills else ''}."
        )

    if resolved_focus:
        p1 += f" In particular, I would bring focused strengths in {', '.join(resolved_focus[:3])}."
    body_paragraphs.append(p1)

    # Paragraph 2 (standard & detailed): Role expectations + constructive gap framing
    if length in {"standard", "detailed"}:
        expectation_clause = (
            f"I understand this role emphasizes {key_expectations[0].rstrip('.').lower()}."
            if key_expectations
            else f"Your description highlights the need for strong execution in {', '.join(matched_skills[:3]) or role_label}."
        )
        transferable_gap = next(
            (g for g in actual_gaps if "Adjacent experience found" in (g.get("current_evidence") or "")),
            None,
        )
        if transferable_gap:
            gap_clause = (
                f" While my direct production exposure to {transferable_gap['area']} is lighter, "
                f"{transferable_gap['current_evidence']}—allowing me to ramp up rapidly."
            )
        elif actual_gaps and actual_gaps[0].get("severity") == "critical":
            gap_clause = (
                f" Where my profile has less direct exposure to {actual_gaps[0]['area']}, "
                f"my foundation in {', '.join(matched_skills[:3]) or 'adjacent engineering practices'} enables me to bridge that gap quickly."
            )
        else:
            gap_clause = (
                " My combination of technical depth and ownership mindset positions me to contribute quickly from day one."
            )
        body_paragraphs.append(f"{expectation_clause}{gap_clause}")

    # Paragraph 3 (detailed only): Education / broader collaboration & second proof point
    if length == "detailed":
        extra_bits: list[str] = []
        if len(advantages) > 1 and advantages[1].get("evidence"):
            extra_bits.append(f"Additionally, my experience includes: \"{advantages[1]['evidence']}\".")
        if educations_raw:
            edu = educations_raw[0]
            deg = edu.get("degree") or ""
            inst = f" from {edu['institution']}" if edu.get("institution") else ""
            if deg:
                extra_bits.append(f"My academic foundation ({deg}{inst}) further supports my structured approach to problem-solving.")
        if not extra_bits:
            extra_bits.append(
                f"I value clear communication, thoughtful trade-offs, and steady iteration alongside product and engineering partners."
            )
        body_paragraphs.append(" ".join(extra_bits))

    # Closing paragraph
    if tone == "concise":
        closing = (
            f"Thank you for your time and consideration. I welcome the opportunity to discuss how my experience can support {company_label}."
        )
    elif tone == "enthusiastic":
        closing = (
            f"Thank you for considering my application! I would love the chance to speak with your team about how I can contribute to {company_label}'s goals as {role_label}."
        )
    else:
        closing = (
            f"Thank you for considering my candidacy for the {role_label} position. "
            f"I would welcome the opportunity to discuss how my experience and skills align with {company_label}'s roadmap."
        )

    sign_off = "Best regards," if tone == "enthusiastic" else "Sincerely,"

    return CoverLetterBuildResult(
        subject_line=subject_line,
        greeting=greeting,
        opening_paragraph=opening,
        body_paragraphs=body_paragraphs,
        closing_paragraph=closing,
        sign_off=sign_off,
        focus_points=resolved_focus,
        analysis_mode="deterministic",
    )


def generate_cover_letter(
    user: User,
    profile: MasterProfile | None,
    job_description: str,
    role_title: str,
    company_name: str,
    tone: str = "professional",
    length: str = "standard",
    focus_points: list[str] | None = None,
    assessment: JobAssessment | None = None,
    override_resume_text: str | None = None,
) -> CoverLetterBuildResult:
    """Build a strictly grounded, customized cover letter."""
    clean_tone = tone if tone in VALID_TONES else "professional"
    clean_length = length if length in VALID_LENGTHS else "standard"
    experiences_raw, educations_raw, effective_resume = _resolve_structured_profile(
        profile, override_resume_text
    )
    signals = _get_assessment_signals(
        user=user,
        profile=profile,
        job_description=job_description,
        role_title=role_title,
        company_name=company_name,
        assessment=assessment,
        override_resume_text=override_resume_text,
    )

    baseline = _build_deterministic_cover_letter(
        user=user,
        profile=profile,
        job_description=job_description,
        role_title=role_title,
        company_name=company_name,
        tone=clean_tone,
        length=clean_length,
        focus_points=focus_points or [],
        signals=signals,
        experiences_raw=experiences_raw,
        educations_raw=educations_raw,
    )

    if not settings.LLM_API_KEY:
        return baseline

    prompt_payload = {
        "candidate_name": f"{user.first_name} {user.last_name}".strip(),
        "role_title": role_title,
        "company_name": company_name,
        "tone": clean_tone,
        "length": clean_length,
        "focus_points": baseline.focus_points,
        "matched_skills": signals["matched_skills"],
        "competitive_advantages": signals["competitive_advantages"],
        "actual_gaps": signals["actual_gaps"],
        "source_resume_text": effective_resume[:7000],
        "job_description": job_description[:6000],
    }
    system_prompt = (
        "You are an expert career writer. Write a grounded cover letter matching the requested tone "
        "and length. CRITICAL RULE: Only cite employers, roles, achievements, metrics, skills, and "
        "education explicitly present in source_resume_text or competitive_advantages. Frame any gaps "
        "constructively via transferable skills without pretending missing experience exists. "
        "Return strict JSON: {subject_line, greeting, opening_paragraph, body_paragraphs (list[str]), "
        "closing_paragraph, sign_off}."
    )
    endpoint = f"{settings.LLM_BASE_URL.rstrip('/')}/chat/completions"
    try:
        with httpx.Client(timeout=25.0) as client:
            resp = client.post(
                endpoint,
                headers={
                    "Authorization": f"Bearer {settings.LLM_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.LLM_MODEL,
                    "temperature": 0.35,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": json.dumps(prompt_payload)},
                    ],
                },
            )
        resp.raise_for_status()
        parsed = json.loads(resp.json()["choices"][0]["message"]["content"])
        return CoverLetterBuildResult(
            subject_line=str(parsed.get("subject_line") or baseline.subject_line),
            greeting=str(parsed.get("greeting") or baseline.greeting),
            opening_paragraph=str(parsed.get("opening_paragraph") or baseline.opening_paragraph),
            body_paragraphs=list(parsed.get("body_paragraphs") or baseline.body_paragraphs),
            closing_paragraph=str(parsed.get("closing_paragraph") or baseline.closing_paragraph),
            sign_off=str(parsed.get("sign_off") or baseline.sign_off),
            focus_points=baseline.focus_points,
            analysis_mode="llm",
        )
    except Exception:
        logger.warning("LLM cover letter call failed; using deterministic generator.", exc_info=True)
        return baseline


def regenerate_cover_letter_section(
    draft: CoverLetterDraft,
    user: User,
    profile: MasterProfile | None,
    section: str,
    tone: str | None = None,
    length: str | None = None,
    focus_points: list[str] | None = None,
    guidance: str | None = None,
    assessment: JobAssessment | None = None,
) -> CoverLetterDraft:
    """Regenerate one section (opening, body, or closing) of an existing draft."""
    target_section = section.lower().strip()
    if target_section not in {"opening", "body", "closing"}:
        raise ValueError("Section must be 'opening', 'body', or 'closing'.")

    effective_tone = tone if tone in VALID_TONES else draft.tone
    effective_length = length if length in VALID_LENGTHS else draft.length
    effective_focus = focus_points if focus_points is not None else list(draft.focus_points or [])

    regenerated = generate_cover_letter(
        user=user,
        profile=profile,
        job_description=draft.job_description,
        role_title=draft.role_title,
        company_name=draft.company_name,
        tone=effective_tone,
        length=effective_length,
        focus_points=effective_focus,
        assessment=assessment,
    )

    if target_section == "opening":
        draft.opening_paragraph = regenerated.opening_paragraph
    elif target_section == "body":
        bodies = list(regenerated.body_paragraphs)
        if guidance and guidance.strip() and bodies:
            # Append user guidance focus cleanly if deterministic mode was used without overwriting facts
            if regenerated.analysis_mode == "deterministic":
                bodies[-1] = f"{bodies[-1]} (Focus highlight: {guidance.strip()})"
        draft.body_paragraphs = bodies
    else:
        draft.closing_paragraph = regenerated.closing_paragraph
        draft.sign_off = regenerated.sign_off

    draft.tone = effective_tone
    draft.length = effective_length
    draft.focus_points = regenerated.focus_points
    draft.analysis_mode = regenerated.analysis_mode
    return draft
