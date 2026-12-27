import json
import logging
import re

import httpx

from app.core.config import settings
from app.models.application import JobApplication
from app.models.interview import InterviewQuestion, InterviewRound, QuestionCategory
from app.models.profile import MasterProfile
from app.models.user import User
from app.services.cv_parser import parse_structured_sections
from app.services.job_matcher import _extract_skills_from_text

logger = logging.getLogger(__name__)

_STOP_WORDS = {
    "about", "after", "also", "been", "being", "between", "could", "describe",
    "does", "during", "each", "explain", "from", "have", "having", "here",
    "into", "just", "like", "made", "make", "more", "most", "much", "only",
    "other", "over", "same", "some", "such", "tell", "than", "that", "their",
    "them", "then", "there", "these", "they", "this", "those", "through",
    "time", "under", "very", "want", "were", "what", "when", "where", "which",
    "while", "with", "would", "your", "you", "how", "why",
}

_METRIC_RE = re.compile(
    r"(\d+%|\$\d+|€\d+|\d+x|\b\d+\s*(?:ms|s|k|m|million|thousand|users|requests|rps)\b)",
    re.IGNORECASE,
)


def _extract_keywords(text: str) -> set[str]:
    return {
        w.lower()
        for w in re.findall(r"[A-Za-z][A-Za-z0-9.+#/-]{2,}", text or "")
        if len(w) >= 3 and w.lower() not in _STOP_WORDS
    }


def _gather_experience_bullets(
    profile: MasterProfile | None,
) -> list[tuple[str, str]]:
    """Return list of (role_context, bullet_text) from structured or raw CV data."""
    items: list[tuple[str, str]] = []
    if not profile:
        return items

    experiences = list(profile.work_experiences or [])
    if not experiences and (profile.resume_text or "").strip():
        experiences, _ = parse_structured_sections(
            profile.resume_text or "", fallback_role=profile.headline
        )

    for exp in experiences:
        role = (exp.get("role") or "").strip()
        company = (exp.get("company") or "").strip()
        ctx = " at ".join(part for part in (role, company) if part) or "your prior work"
        for b in exp.get("bullets") or []:
            text = str(b).strip()
            if text:
                items.append((ctx, text))

    if not items and (profile.resume_text or "").strip():
        for raw in (profile.resume_text or "").splitlines():
            cleaned = re.sub(r"^[•\-*\s]+", "", raw).strip()
            if 25 <= len(cleaned) <= 260:
                items.append((profile.headline or "your CV", cleaned))

    return items


def _select_best_evidence(
    question_text: str,
    job_description: str,
    profile: MasterProfile | None,
) -> list[tuple[str, str]]:
    q_kw = _extract_keywords(question_text)
    jd_kw = _extract_keywords(job_description)
    candidates = _gather_experience_bullets(profile)

    scored: list[tuple[int, int, str, str]] = []
    for idx, (ctx, bullet) in enumerate(candidates):
        lowered = bullet.lower()
        q_hits = sum(1 for kw in q_kw if kw in lowered)
        jd_hits = sum(1 for kw in jd_kw if len(kw) >= 4 and kw in lowered)
        metric_bonus = 2 if _METRIC_RE.search(lowered) else 0
        score = q_hits * 5 + min(4, jd_hits) + metric_bonus
        scored.append((score, -idx, ctx, bullet))

    scored.sort(reverse=True)
    return [(ctx, bullet) for _, _, ctx, bullet in scored[:3]]


def _build_gap_note(
    my_answer_notes: str | None,
    matched_skills: list[str],
    top_evidence: list[tuple[str, str]],
) -> str | None:
    if not my_answer_notes or not my_answer_notes.strip():
        return None

    notes_lower = my_answer_notes.lower()
    suggestions: list[str] = []
    if not _METRIC_RE.search(my_answer_notes):
        metric_bullet = next(
            (b for _, b in top_evidence if _METRIC_RE.search(b)), None
        )
        if metric_bullet:
            suggestions.append(
                f"anchor the outcome with a concrete metric from your CV (e.g., \"{metric_bullet}\")"
            )
        else:
            suggestions.append("add a measurable outcome or impact result at the end")

    missing_from_notes = [
        s for s in matched_skills[:4] if s.lower() not in notes_lower
    ]
    if missing_from_notes:
        suggestions.append(
            f"explicitly connect {', '.join(missing_from_notes[:2])} from your verified background"
        )

    if len(my_answer_notes.strip()) < 90:
        suggestions.append("expand briefly on the trade-offs and actions you personally drove")

    if not suggestions:
        suggestions.append("tighten the opening thesis and finish with how it applies to this role")

    return "Refinement over your previous notes: " + "; ".join(suggestions) + "."


def _build_deterministic_answer(
    question: InterviewQuestion,
    interview_round: InterviewRound,
    application: JobApplication,
    user: User,
    profile: MasterProfile | None,
) -> str:
    jd = application.job_description or ""
    role_title = application.role_title
    company_name = application.company_name
    round_type = interview_round.round_type
    category = question.category or QuestionCategory.OTHER

    profile_skills = list(profile.skills) if profile and profile.skills else []
    jd_skills = _extract_skills_from_text(jd)
    q_skills = _extract_skills_from_text(question.question_text)
    candidate_skills = set(profile_skills) | _extract_skills_from_text(
        (profile.resume_text or "") if profile else ""
    )
    matched_skills = sorted(
        s for s in (jd_skills | q_skills) if any(s.lower() == c.lower() for c in candidate_skills)
    )
    if not matched_skills:
        matched_skills = profile_skills[:5]

    evidence_list = _select_best_evidence(question.question_text, jd, profile)
    exp_years = profile.experience_years if profile else 0
    headline = (profile.headline if profile else None) or user.headline or "experienced professional"

    intro_ctx = (
        f"For the {role_title} ({round_type}) conversation at {company_name}, "
        f"ground your answer in your background as a {headline}"
        + (f" ({exp_years}+ years of experience)" if exp_years > 0 else "")
        + (f" with verified strengths in {', '.join(matched_skills[:4])}." if matched_skills else ".")
    )

    sections: list[str] = []

    if category in {QuestionCategory.BEHAVIORAL, QuestionCategory.CULTURE_FIT}:
        if evidence_list:
            primary_ctx, primary_bullet = evidence_list[0]
            sections.append(
                f"Situation & Task:\n"
                f"Draw from your work as {primary_ctx}, framing the specific problem or team constraint you faced and what outcome was needed."
            )
            action_lines = [f"- Highlight directly: \"{primary_bullet}\""]
            if len(evidence_list) > 1:
                action_lines.append(
                    f"- Support with ({evidence_list[1][0]}): \"{evidence_list[1][1]}\""
                )
            sections.append("Action (Grounded in Your CV):\n" + "\n".join(action_lines))
        else:
            sections.append(
                f"Suggested Structure (STAR):\n"
                f"- Situation & Task: Set the context concisely from a real project in your background.\n"
                f"- Action: Walk through the concrete decision you made and how you collaborated with stakeholders."
            )
        sections.append(
            f"Result & Fit for {company_name}:\n"
            f"Close with the measurable impact you achieved and connect that working style directly to what {company_name} needs for {role_title}."
        )
    elif category == QuestionCategory.SYSTEM_DESIGN:
        stack_str = ", ".join(matched_skills[:5]) if matched_skills else "your core stack"
        sections.append(
            f"1. Clarify Scope & Constraints:\n"
            f"Confirm functional requirements, traffic/latency targets, and data consistency needs before proposing components."
        )
        sections.append(
            f"2. Core Architecture (Grounded in {stack_str}):\n"
            f"Walk through API boundaries, storage/caching choices, and async workflows using technologies you have proven production experience with ({stack_str})."
        )
        if evidence_list:
            sections.append(
                f"3. Anchor with Real Experience:\n"
                f"Reference your hands-on work as {evidence_list[0][0]}: \"{evidence_list[0][1]}\""
            )
        sections.append(
            f"4. Trade-offs & Observability:\n"
            f"Discuss failure modes, monitoring, and scaling bottlenecks relevant to {role_title} at {company_name}."
        )
    else:
        sections.append(f"Core Framing:\n{intro_ctx}")
        if evidence_list:
            bullets_md = "\n".join(
                f"- ({ctx}): \"{bullet}\"" for ctx, bullet in evidence_list[:2]
            )
            sections.append(f"Key Evidence from Your Profile & CV:\n{bullets_md}")
        sections.append(
            f"Tie-Back to {company_name}:\n"
            f"Explain how this experience translates directly to {role_title} deliverables"
            + (f" across {', '.join(matched_skills[:3])}." if matched_skills else ".")
        )

    gap_note = _build_gap_note(question.my_answer_notes, matched_skills, evidence_list)
    if gap_note:
        sections.append(gap_note)

    return "\n\n".join(sections)


def generate_suggested_answer(
    *,
    question: InterviewQuestion,
    interview_round: InterviewRound,
    application: JobApplication,
    user: User,
    profile: MasterProfile | None,
) -> str:
    """Generate a grounded AI suggested answer for an interview question."""
    baseline = _build_deterministic_answer(
        question=question,
        interview_round=interview_round,
        application=application,
        user=user,
        profile=profile,
    )

    if not settings.LLM_API_KEY:
        return baseline

    candidate_name = f"{user.first_name} {user.last_name}".strip()
    prompt_payload = {
        "question": {
            "question_text": question.question_text,
            "category": question.category.value if question.category else None,
            "previous_answer_notes": question.my_answer_notes,
        },
        "interview_context": {
            "company_name": application.company_name,
            "role_title": application.role_title,
            "round_type": interview_round.round_type,
            "round_number": interview_round.round_number,
            "job_description": (application.job_description or "")[:6000],
        },
        "candidate_profile": {
            "name": candidate_name,
            "headline": (profile.headline if profile else None) or user.headline,
            "experience_years": profile.experience_years if profile else 0,
            "skills": profile.skills if profile else [],
            "summary": (profile.summary if profile else None) or user.bio,
            "work_experiences": profile.work_experiences if profile else [],
            "resume_text": (profile.resume_text or "")[:7000] if profile else "",
        },
    }

    system_prompt = (
        "You are an expert interview coach helping a candidate prepare a strong, natural, "
        "first-person interview answer. CRITICAL GROUNDING RULE: Only cite employers, roles, "
        "projects, metrics, technologies, and credentials actually present in candidate_profile. "
        "Never fabricate experience. If previous_answer_notes is provided, address its gaps "
        "(missing STAR structure, missing metrics, or weak alignment to the job description) "
        "in the improved suggested answer. Keep the response concise, structured, and easy to "
        "review quickly before an interview. Return strict JSON: {\"suggested_answer\": \"...\"}."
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
                    "temperature": 0.25,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": json.dumps(prompt_payload)},
                    ],
                },
            )
        resp.raise_for_status()
        parsed = json.loads(resp.json()["choices"][0]["message"]["content"])
        suggested = str(parsed.get("suggested_answer") or "").strip()
        return suggested if suggested else baseline
    except Exception:
        logger.warning(
            "LLM answer suggestion failed; falling back to grounded deterministic suggester.",
            exc_info=True,
        )
        return baseline
