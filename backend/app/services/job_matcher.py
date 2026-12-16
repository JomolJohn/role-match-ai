from dataclasses import dataclass
import json
import logging
import re

import httpx

from app.core.config import settings
from app.models.profile import MasterProfile
from app.models.user import User

logger = logging.getLogger(__name__)

# Canonical skill -> regex patterns for accurate extraction across JDs & CVs
SKILL_PATTERNS: dict[str, list[str]] = {
    "Python": [r"\bpython\b"],
    "TypeScript": [r"\btypescript\b", r"\bts\b"],
    "JavaScript": [r"\bjavascript\b", r"\bjs\b", r"\becmascript\b"],
    "Java": [r"\bjava\b"],
    "Go": [r"\bgolang\b", r"\bgo\b"],
    "Rust": [r"\brust\b"],
    "C++": [r"c\+\+"],
    "C#": [r"c#"],
    "SQL": [r"\bsql\b"],
    "React": [r"\breact(?:\.js|js)?\b"],
    "Next.js": [r"\bnext(?:\.js|js)\b"],
    "Vue.js": [r"\bvue(?:\.js|js)?\b"],
    "Angular": [r"\bangular\b"],
    "HTML/CSS": [r"\bhtml5?\b", r"\bcss3?\b"],
    "Tailwind CSS": [r"\btailwind(?:\s*css)?\b"],
    "Node.js": [r"\bnode(?:\.js|js)\b"],
    "FastAPI": [r"\bfastapi\b"],
    "Django": [r"\bdjango\b"],
    "Flask": [r"\bflask\b"],
    "Spring Boot": [r"\bspring\s*boot\b"],
    "GraphQL": [r"\bgraphql\b"],
    "REST APIs": [r"\brest(?:ful)?\s*apis?\b", r"\brest\b"],
    "PostgreSQL": [r"\bpostgres(?:ql)?\b"],
    "MySQL": [r"\bmysql\b"],
    "MongoDB": [r"\bmongodb\b", r"\bmongo\b"],
    "Redis": [r"\bredis\b"],
    "Elasticsearch": [r"\belasticsearch\b"],
    "Kafka": [r"\bkafka\b"],
    "Docker": [r"\bdocker\b", r"\bcontainers?\b"],
    "Kubernetes": [r"\bkubernetes\b", r"\bk8s\b"],
    "AWS": [r"\baws\b", r"amazon web services"],
    "GCP": [r"\bgcp\b", r"google cloud"],
    "Azure": [r"\bazure\b"],
    "Terraform": [r"\bterraform\b", r"\biac\b"],
    "CI/CD": [r"\bci/cd\b", r"\bci-cd\b", r"github actions", r"gitlab ci", r"jenkins"],
    "Linux": [r"\blinux\b"],
    "Microservices": [r"\bmicroservices?\b"],
    "Distributed Systems": [r"\bdistributed systems?\b"],
    "System Design": [r"\bsystem design\b", r"\barchitecture\b"],
    "Machine Learning": [r"\bmachine learning\b", r"\bml\b"],
    "PyTorch": [r"\bpytorch\b"],
    "TensorFlow": [r"\btensorflow\b"],
    "LLM / GenAI": [r"\bllms?\b", r"\bgenerative ai\b", r"\bgenai\b", r"\brag\b", r"\bopenai\b"],
    "NLP": [r"\bnlp\b", r"natural language processing"],
    "Data Engineering": [r"\bdata engineering\b", r"\betl\b", r"\bairflow\b", r"\bspark\b", r"\bdbt\b"],
    "Testing / QA": [r"\bpytest\b", r"\bjest\b", r"\bplaywright\b", r"\bcypress\b", r"\bunit test(?:ing|s)?\b"],
    "Security / Auth": [r"\boauth2?\b", r"\bjwt\b", r"\bsso\b", r"\brbac\b", r"\bowasp\b", r"\bsecurity\b"],
    "Agile / Scrum": [r"\bagile\b", r"\bscrum\b"],
    "Product Management": [r"\bproduct management\b", r"\broadmap\b", r"\bstakeholder\b"],
    "Figma": [r"\bfigma\b"],
    "Leadership / Mentoring": [r"\bmentoring\b", r"\btech lead\b", r"\bteam lead\b", r"\bleadership\b"],
}

ADJACENT_GROUPS: list[set[str]] = [
    {"AWS", "GCP", "Azure"},
    {"PostgreSQL", "MySQL", "SQL"},
    {"React", "Next.js", "Vue.js", "Angular"},
    {"FastAPI", "Django", "Flask", "Node.js", "Spring Boot"},
    {"Docker", "Kubernetes"},
    {"Machine Learning", "PyTorch", "TensorFlow", "LLM / GenAI", "NLP"},
    {"Microservices", "Distributed Systems", "System Design"},
]

METRIC_OR_IMPACT_RE = re.compile(
    r"(\d+%|\$\d+|\€\d+|\d+x|\b\d+\s*(?:ms|s|k|m|million|thousand|users|requests|rps)\b|\b(?:reduced|improved|increased|scaled|built|architected|designed|led|launched|delivered|automated|optimized)\b)",
    re.IGNORECASE,
)

JD_YEARS_RE = re.compile(
    r"\b(\d{1,2})\s*(?:\+|plus)?\s*(?:-\s*\d{1,2}\s*)?(?:years?|yrs?)\s+(?:of\s+)?(?:[\w\s,/]{0,25})?experience\b",
    re.IGNORECASE,
)

PREFERRED_HEADER_RE = re.compile(
    r"^(?:preferred|nice to have|bonus|plus|good to have|desired|optional)\b",
    re.IGNORECASE,
)
REQUIRED_HEADER_RE = re.compile(
    r"^(?:requirements?|qualifications?|what you bring|who you are|must have|skills|your profile|what we.?re looking for)\b",
    re.IGNORECASE,
)
RESPONSIBILITY_HEADER_RE = re.compile(
    r"^(?:responsibilities|what you.?ll do|the role|about the role|key duties|your impact)\b",
    re.IGNORECASE,
)


@dataclass
class FitAssessmentResult:
    match_score: int
    fit_verdict: str
    overall_summary: str
    key_expectations: list[str]
    matched_skills: list[str]
    missing_skills: list[str]
    competitive_advantages: list[dict]
    actual_gaps: list[dict]
    actionable_steps: list[dict]
    analysis_mode: str


def _extract_skills_from_text(text: str) -> set[str]:
    found: set[str] = set()
    for skill, patterns in SKILL_PATTERNS.items():
        if any(re.search(pat, text, re.IGNORECASE) for pat in patterns):
            found.add(skill)
    return found


def _canonicalize_profile_skills(profile_skills: list[str]) -> set[str]:
    canonical: set[str] = set()
    joined = " , ".join(profile_skills)
    canonical.update(_extract_skills_from_text(joined))
    for raw in profile_skills:
        cleaned = raw.strip()
        if cleaned:
            canonical.add(cleaned)
    return canonical


def _split_jd_sections(jd_text: str) -> tuple[str, str, str]:
    required_lines: list[str] = []
    preferred_lines: list[str] = []
    responsibility_lines: list[str] = []
    bucket = "general"

    for line in jd_text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if len(stripped) <= 65:
            if PREFERRED_HEADER_RE.search(stripped):
                bucket = "preferred"
                continue
            if REQUIRED_HEADER_RE.search(stripped):
                bucket = "required"
                continue
            if RESPONSIBILITY_HEADER_RE.search(stripped):
                bucket = "responsibility"
                continue

        if bucket == "preferred":
            preferred_lines.append(stripped)
        elif bucket == "required":
            required_lines.append(stripped)
        elif bucket == "responsibility":
            responsibility_lines.append(stripped)
        else:
            required_lines.append(stripped)

    return (
        "\n".join(required_lines),
        "\n".join(preferred_lines),
        "\n".join(responsibility_lines),
    )


def _extract_jd_expectations(jd_text: str, resp_text: str, req_text: str) -> list[str]:
    source = resp_text or req_text or jd_text
    expectations: list[str] = []
    for raw_line in source.splitlines():
        line = re.sub(r"^[•\-*\d.)\s]+", "", raw_line).strip()
        if 25 <= len(line) <= 180 and not line.endswith(":"):
            expectations.append(line)
        if len(expectations) >= 5:
            break
    if not expectations:
        for sentence in re.split(r"(?<=[.!?])\s+", jd_text):
            s = sentence.strip()
            if 30 <= len(s) <= 180:
                expectations.append(s)
            if len(expectations) >= 4:
                break
    return expectations


def _extract_jd_years(jd_text: str) -> int | None:
    years = [int(m.group(1)) for m in JD_YEARS_RE.finditer(jd_text) if 0 < int(m.group(1)) <= 25]
    return max(years) if years else None


def _infer_seniority(role_title: str, jd_text: str) -> str:
    combined = f"{role_title} {jd_text[:600]}".lower()
    if any(w in combined for w in ("principal", "staff", "distinguished")):
        return "Staff / Principal"
    if any(w in combined for w in ("lead", "engineering manager", "head of", "director")):
        return "Lead / Management"
    if any(w in combined for w in ("senior", "sr.", "sr ")):
        return "Senior"
    if any(w in combined for w in ("junior", "entry", "graduate", "intern")):
        return "Junior / Entry"
    return "Mid-Level"


def _find_adjacent_skill(missing_skill: str, candidate_skills: set[str]) -> str | None:
    candidate_lower = {s.lower(): s for s in candidate_skills}
    for group in ADJACENT_GROUPS:
        if missing_skill in group:
            for alt in group:
                if alt != missing_skill and alt.lower() in candidate_lower:
                    return candidate_lower[alt.lower()]
    return None


def _extract_resume_evidence_lines(resume_text: str) -> list[str]:
    lines: list[str] = []
    for raw in resume_text.splitlines():
        cleaned = re.sub(r"^[•\-*\s]+", "", raw).strip()
        if 20 <= len(cleaned) <= 260:
            lines.append(cleaned)
    return lines


def _find_best_evidence(skill: str, resume_lines: list[str]) -> str | None:
    patterns = SKILL_PATTERNS.get(skill, [r"\b" + re.escape(skill) + r"\b"])
    matches: list[tuple[int, str]] = []
    for line in resume_lines:
        if any(re.search(pat, line, re.IGNORECASE) for pat in patterns):
            score = 2 if METRIC_OR_IMPACT_RE.search(line) else 1
            matches.append((score, line))
    if not matches:
        return None
    matches.sort(key=lambda item: item[0], reverse=True)
    return matches[0][1]


def _run_deterministic_analysis(
    user: User,
    profile: MasterProfile | None,
    resume_text: str,
    job_description: str,
    role_title: str,
    company_name: str,
) -> FitAssessmentResult:
    req_text, pref_text, resp_text = _split_jd_sections(job_description)

    jd_required = _extract_skills_from_text(req_text + "\n" + resp_text)
    jd_preferred = _extract_skills_from_text(pref_text) - jd_required
    if not jd_required and not jd_preferred:
        jd_required = _extract_skills_from_text(job_description)

    profile_skills_raw = list(profile.skills) if profile and profile.skills else []
    profile_skill_set = _canonicalize_profile_skills(profile_skills_raw)
    resume_skill_set = _extract_skills_from_text(
        "\n".join(
            part
            for part in [
                resume_text,
                profile.summary if profile else "",
                profile.headline if profile else "",
                user.headline or "",
                user.bio or "",
            ]
            if part
        )
    )
    candidate_skills = profile_skill_set | resume_skill_set
    candidate_lower = {s.lower() for s in candidate_skills}

    resume_lines = _extract_resume_evidence_lines(resume_text)
    candidate_years = profile.experience_years if profile else 0
    jd_years = _extract_jd_years(job_description)
    target_seniority = _infer_seniority(role_title, job_description)

    matched_required: list[str] = []
    missing_required: list[str] = []
    adjacent_matches: dict[str, str] = {}

    for skill in sorted(jd_required):
        if skill.lower() in candidate_lower:
            matched_required.append(skill)
        else:
            missing_required.append(skill)
            adj = _find_adjacent_skill(skill, candidate_skills)
            if adj:
                adjacent_matches[skill] = adj

    matched_preferred: list[str] = []
    missing_preferred: list[str] = []
    for skill in sorted(jd_preferred):
        if skill.lower() in candidate_lower:
            matched_preferred.append(skill)
        else:
            missing_preferred.append(skill)

    matched_skills = matched_required + matched_preferred
    missing_skills = missing_required + missing_preferred

    # Compute transparent weighted match score (0 - 100)
    if jd_required:
        req_points = len(matched_required) + 0.45 * len(adjacent_matches)
        req_score = min(1.0, req_points / len(jd_required)) * 55.0
    else:
        req_score = 38.0 if candidate_skills else 20.0

    if jd_preferred:
        pref_score = (len(matched_preferred) / len(jd_preferred)) * 15.0
    else:
        pref_score = 10.0

    if jd_years is None or jd_years == 0:
        exp_score = 16.0 if candidate_years >= 2 else 11.0
    elif candidate_years >= jd_years:
        exp_score = 20.0
    elif candidate_years >= jd_years - 1:
        exp_score = 14.0
    else:
        ratio = max(0.0, candidate_years / jd_years)
        exp_score = round(ratio * 16.0, 1)

    evidenced_count = sum(
        1 for s in matched_required if _find_best_evidence(s, resume_lines) is not None
    )
    depth_score = (
        min(10.0, (evidenced_count / max(1, len(matched_required))) * 10.0)
        if matched_required
        else (6.0 if len(resume_lines) >= 5 else 3.0)
    )

    match_score = max(5, min(98, round(req_score + pref_score + exp_score + depth_score)))

    if match_score >= 78:
        fit_verdict = "Strong Fit"
    elif match_score >= 60:
        fit_verdict = "Good Fit"
    elif match_score >= 40:
        fit_verdict = "Partial Fit"
    else:
        fit_verdict = "Stretch Fit"

    # 1. Strongest Competitive Advantages (evidence-backed)
    competitive_advantages: list[dict] = []
    evidenced_skills: list[tuple[str, str]] = []
    for skill in matched_required + matched_preferred:
        evidence = _find_best_evidence(skill, resume_lines)
        if evidence:
            evidenced_skills.append((skill, evidence))

    # Quantified achievement bullets
    impact_lines = [line for line in resume_lines if METRIC_OR_IMPACT_RE.search(line)]
    for skill, evidence in evidenced_skills[:3]:
        competitive_advantages.append(
            {
                "title": f"Proven {skill} experience in practice",
                "explanation": (
                    f"Both the role and your CV align directly on {skill}, backed by hands-on project or work evidence rather than just a keyword listing."
                ),
                "evidence": evidence,
            }
        )

    if len(competitive_advantages) < 3 and impact_lines:
        for line in impact_lines:
            if all(adv.get("evidence") != line for adv in competitive_advantages):
                competitive_advantages.append(
                    {
                        "title": "Quantified delivery & measurable impact",
                        "explanation": "Your resume includes concrete outcomes and ownership signals that strengthen credibility for competitive roles.",
                        "evidence": line,
                    }
                )
            if len(competitive_advantages) >= 3:
                break

    if jd_years and candidate_years >= jd_years:
        competitive_advantages.append(
            {
                "title": f"Meets or exceeds tenure bar ({candidate_years} yrs vs {jd_years}+ yrs)",
                "explanation": f"Your {candidate_years} years of experience satisfy the role's {jd_years}+ year expectation for this {target_seniority} position.",
                "evidence": profile.headline or user.headline or f"{candidate_years} years total experience in Master Profile",
            }
        )

    if not competitive_advantages and matched_skills:
        competitive_advantages.append(
            {
                "title": f"Core skill alignment ({', '.join(matched_skills[:4])})",
                "explanation": "Your profile lists core technologies explicitly requested by the job description.",
                "evidence": f"Profile skills: {', '.join(profile_skills_raw[:8])}",
            }
        )

    # 2. Actual Gaps (honest shortfalls, no fluff)
    actual_gaps: list[dict] = []

    for skill in missing_required[:5]:
        adj = adjacent_matches.get(skill)
        actual_gaps.append(
            {
                "area": skill,
                "severity": "moderate" if adj else "critical",
                "jd_requirement": f"Role requires experience with {skill}.",
                "current_evidence": (
                    f"Adjacent experience found ({adj}), but no direct {skill} evidence in profile or CV."
                    if adj
                    else f"No direct mention of {skill} found in your skills list or resume text."
                ),
                "detail": (
                    f"You bring transferable background in {adj}, so you should explicitly address the {skill} gap."
                    if adj
                    else f"Missing direct evidence of {skill}, which appears in the job's core requirements."
                ),
            }
        )

    if jd_years is not None and candidate_years < jd_years:
        diff = jd_years - candidate_years
        severity = "critical" if diff >= 2 else "moderate"
        actual_gaps.append(
            {
                "area": "Experience Tenure / Seniority",
                "severity": severity,
                "jd_requirement": f"Requests {jd_years}+ years of experience ({target_seniority}).",
                "current_evidence": f"Profile indicates {candidate_years} years of experience.",
                "detail": f"You are {diff} year{'s' if diff != 1 else ''} below the stated minimum tenure; impact and scope will need to carry extra weight.",
            }
        )

    # Skills listed on profile without supporting bullet depth in resume_text
    unsubstantiated = [
        s
        for s in matched_required
        if _find_best_evidence(s, resume_lines) is None and len(resume_lines) >= 3
    ]
    if unsubstantiated:
        sample = ", ".join(unsubstantiated[:4])
        actual_gaps.append(
            {
                "area": "Weak Resume Evidence for Listed Skills",
                "severity": "moderate",
                "jd_requirement": f"Strong practical proof in {sample}.",
                "current_evidence": "Listed in profile skills, but absent from detailed resume work/project bullets.",
                "detail": f"Recruiters and ATS reviewers look for where and how you used {sample}—not just a skills tag.",
            }
        )

    for skill in missing_preferred[:3]:
        actual_gaps.append(
            {
                "area": skill,
                "severity": "minor",
                "jd_requirement": f"Listed as a preferred / nice-to-have skill: {skill}.",
                "current_evidence": "Not currently mentioned in your profile or CV.",
                "detail": f"Missing {skill} is unlikely to be a hard blocker on its own, though addressing it improves competitiveness.",
            }
        )

    if not resume_text.strip() or len(resume_lines) < 3:
        actual_gaps.append(
            {
                "area": "Sparse Full Resume Context",
                "severity": "moderate",
                "jd_requirement": "Detailed project and accomplishment alignment.",
                "current_evidence": "Full resume text is missing or very short.",
                "detail": "Upload a full CV with project bullets and metrics so future assessments can evaluate depth accurately.",
            }
        )

    # 3. Actionable Next Steps
    actionable_steps: list[dict] = []
    if unsubstantiated:
        actionable_steps.append(
            {
                "category": "Resume Tailoring",
                "title": f"Add concrete bullets for {', '.join(unsubstantiated[:3])}",
                "action": f"Update 1–2 recent experience bullets in your CV to explicitly demonstrate how you applied {', '.join(unsubstantiated[:3])} and the measurable result.",
            }
        )

    if adjacent_matches:
        pairs = ", ".join(f"{adj} -> {req}" for req, adj in list(adjacent_matches.items())[:2])
        actionable_steps.append(
            {
                "category": "Project Positioning",
                "title": "Bridge transferable stack experience",
                "action": f"Highlight architectural similarities between your existing stack and the role's stack ({pairs}) in your summary or cover note.",
            }
        )

    hard_missing = [s for s in missing_required if s not in adjacent_matches]
    if hard_missing:
        actionable_steps.append(
            {
                "category": "Targeted Upskilling",
                "title": f"Close critical requirement gap: {', '.join(hard_missing[:3])}",
                "action": f"Build a small proof-of-concept or review core patterns in {', '.join(hard_missing[:3])} before interviewing so you can speak credibly about trade-offs.",
            }
        )

    if jd_years is not None and candidate_years < jd_years:
        actionable_steps.append(
            {
                "category": "Interview Prep",
                "title": "Lead with scope & ownership metrics",
                "action": f"Since the role asks for {jd_years}+ years, emphasize system ownership, end-to-end delivery, and quantified business impact early in your pitch.",
            }
        )

    if competitive_advantages:
        top_evidence = competitive_advantages[0].get("evidence", "")
        actionable_steps.append(
            {
                "category": "Interview Prep",
                "title": "Anchor your pitch around proven impact",
                "action": f"Prepare a 90-second STAR story around your strongest matching proof point: \"{top_evidence[:140]}\"",
            }
        )

    key_expectations = _extract_jd_expectations(job_description, resp_text, req_text)

    role_label = role_title or "this role"
    company_label = f" at {company_name}" if company_name else ""
    req_ratio = (
        f"{len(matched_required)}/{len(jd_required)} core requirements"
        if jd_required
        else f"{len(matched_skills)} overlapping skills"
    )
    gap_summary = (
        f"Main gaps center on {', '.join(missing_required[:3])}."
        if missing_required
        else "No major core skill blockers detected from the provided description."
    )
    overall_summary = (
        f"Your profile and CV show a {fit_verdict.lower()} ({match_score}/100) for {role_label}{company_label}, "
        f"matching {req_ratio} with {candidate_years} years of recorded experience. {gap_summary}"
    )

    return FitAssessmentResult(
        match_score=match_score,
        fit_verdict=fit_verdict,
        overall_summary=overall_summary,
        key_expectations=key_expectations,
        matched_skills=matched_skills,
        missing_skills=missing_skills,
        competitive_advantages=competitive_advantages[:4],
        actual_gaps=actual_gaps[:6],
        actionable_steps=actionable_steps[:5],
        analysis_mode="deterministic",
    )


def _try_llm_enhancement(
    user: User,
    profile: MasterProfile | None,
    resume_text: str,
    job_description: str,
    role_title: str,
    company_name: str,
    baseline: FitAssessmentResult,
) -> FitAssessmentResult:
    if not settings.LLM_API_KEY:
        return baseline

    candidate_name = (
        f"{profile.first_name} {profile.last_name}".strip()
        if profile
        else f"{user.first_name} {user.last_name}".strip()
    )
    prompt_payload = {
        "candidate_profile": {
            "full_name": candidate_name,
            "headline": (profile.headline if profile else None) or user.headline,
            "location": (profile.location if profile else None) or user.location,
            "experience_years": profile.experience_years if profile else 0,
            "skills": profile.skills if profile else [],
            "summary": (profile.summary if profile else None) or user.bio,
        },
        "full_resume_text": resume_text[:10000],
        "job": {
            "role_title": role_title,
            "company_name": company_name,
            "job_description": job_description[:10000],
        },
        "baseline_signals": {
            "matched_skills": baseline.matched_skills,
            "missing_skills": baseline.missing_skills,
            "baseline_score": baseline.match_score,
        },
    }

    system_prompt = (
        "You are an honest, evidence-driven technical career advisor. Compare the candidate's "
        "structured profile AND full resume text against the job description. Never invent resume "
        "experience or fake positives. Ground every competitive advantage in real CV evidence, and "
        "state genuine gaps candidly. Return strictly valid JSON with keys: "
        "match_score (int 0-100), fit_verdict (Strong Fit|Good Fit|Partial Fit|Stretch Fit), "
        "overall_summary (string), key_expectations (list[str]), matched_skills (list[str]), "
        "missing_skills (list[str]), competitive_advantages (list[{title, explanation, evidence}]), "
        "actual_gaps (list[{area, severity(critical|moderate|minor), jd_requirement, current_evidence, detail}]), "
        "actionable_steps (list[{category, title, action}])."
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
        content = resp.json()["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        return FitAssessmentResult(
            match_score=max(0, min(100, int(parsed.get("match_score", baseline.match_score)))),
            fit_verdict=str(parsed.get("fit_verdict") or baseline.fit_verdict),
            overall_summary=str(parsed.get("overall_summary") or baseline.overall_summary),
            key_expectations=list(parsed.get("key_expectations") or baseline.key_expectations),
            matched_skills=list(parsed.get("matched_skills") or baseline.matched_skills),
            missing_skills=list(parsed.get("missing_skills") or baseline.missing_skills),
            competitive_advantages=list(parsed.get("competitive_advantages") or baseline.competitive_advantages),
            actual_gaps=list(parsed.get("actual_gaps") or baseline.actual_gaps),
            actionable_steps=list(parsed.get("actionable_steps") or baseline.actionable_steps),
            analysis_mode="llm",
        )
    except Exception:
        logger.warning("LLM job assessment call failed; using deterministic analyzer.", exc_info=True)
        return baseline


def assess_job_fit(
    user: User,
    profile: MasterProfile | None,
    job_description: str,
    role_title: str = "",
    company_name: str = "",
    override_resume_text: str | None = None,
) -> FitAssessmentResult:
    """Compare a user's profile and full CV text against a job description."""
    effective_resume = (
        override_resume_text.strip()
        if override_resume_text and override_resume_text.strip()
        else (profile.resume_text or "" if profile else "")
    )
    baseline = _run_deterministic_analysis(
        user=user,
        profile=profile,
        resume_text=effective_resume,
        job_description=job_description,
        role_title=role_title,
        company_name=company_name,
    )
    return _try_llm_enhancement(
        user=user,
        profile=profile,
        resume_text=effective_resume,
        job_description=job_description,
        role_title=role_title,
        company_name=company_name,
        baseline=baseline,
    )
