from dataclasses import dataclass
import ipaddress
import json
import re
import socket
from urllib.parse import urlparse

from bs4 import BeautifulSoup
import httpx


class JobScrapeError(Exception):
    """Raised when a job URL cannot be fetched or extracted cleanly."""


@dataclass
class ExtractedJob:
    url: str
    role_title: str | None
    company_name: str | None
    job_description: str
    extraction_source: str


_BLOCKED_HOSTNAMES = {"localhost", "127.0.0.1", "0.0.0.0", "::1"}
_AUTH_WALL_HINTS = (
    "sign in to view",
    "log in to view",
    "join now to see",
    "enable javascript and cookies",
    "checking your browser",
    "access denied",
    "captcha",
)


def _validate_public_url(raw_url: str) -> str:
    url = raw_url.strip()
    if not url:
        raise JobScrapeError("Please enter a job posting URL.")

    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise JobScrapeError("Please enter a valid http:// or https:// job posting URL.")

    hostname = (parsed.hostname or "").lower()
    if (
        not hostname
        or hostname in _BLOCKED_HOSTNAMES
        or hostname.endswith(".local")
        or hostname.endswith(".internal")
    ):
        raise JobScrapeError("Private or local URLs cannot be fetched.")

    try:
        ip_obj = ipaddress.ip_address(hostname)
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_reserved
            or ip_obj.is_multicast
        ):
            raise JobScrapeError("Private or internal IP addresses cannot be fetched.")
    except ValueError:
        # Hostname is a domain name; check DNS resolution when available
        try:
            infos = socket.getaddrinfo(hostname, None)
            for info in infos:
                resolved_ip = ipaddress.ip_address(info[4][0])
                if (
                    resolved_ip.is_private
                    or resolved_ip.is_loopback
                    or resolved_ip.is_link_local
                    or resolved_ip.is_reserved
                    or resolved_ip.is_multicast
                ):
                    raise JobScrapeError("Target hostname resolves to a private network address.")
        except socket.gaierror:
            pass

    return url


def _clean_text(text: str) -> str:
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    non_empty = [line for line in lines if line]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(non_empty)).strip()


def _extract_from_json_ld(soup: BeautifulSoup) -> tuple[str | None, str | None, str | None]:
    for script in soup.find_all("script", attrs={"type": "application/ld+json"}):
        raw = script.string or script.get_text() or ""
        if not raw.strip():
            continue
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            continue

        candidates = data if isinstance(data, list) else [data]
        # Handle @graph wrappers
        expanded: list[dict] = []
        for item in candidates:
            if isinstance(item, dict):
                if isinstance(item.get("@graph"), list):
                    expanded.extend(
                        g for g in item["@graph"] if isinstance(g, dict)
                    )
                else:
                    expanded.append(item)

        for entry in expanded:
            schema_type = entry.get("@type")
            is_job = schema_type == "JobPosting" or (
                isinstance(schema_type, list) and "JobPosting" in schema_type
            )
            if not is_job:
                continue

            title = entry.get("title") or entry.get("name")
            org = entry.get("hiringOrganization")
            company = org.get("name") if isinstance(org, dict) else None
            raw_desc = entry.get("description") or ""
            desc_text = (
                _clean_text(BeautifulSoup(raw_desc, "html.parser").get_text("\n"))
                if raw_desc
                else ""
            )
            if len(desc_text) >= 80:
                return (
                    title.strip() if isinstance(title, str) else None,
                    company.strip() if isinstance(company, str) else None,
                    desc_text,
                )

    return None, None, None


def _split_title_company(raw_title: str | None, site_name: str | None) -> tuple[str | None, str | None]:
    if not raw_title:
        return None, site_name
    cleaned = raw_title.strip()
    for sep in (" at ", " | ", " - ", " — ", " – "):
        if sep in cleaned:
            parts = [p.strip() for p in cleaned.split(sep, 1)]
            if len(parts) == 2 and parts[0] and parts[1]:
                if sep == " at ":
                    return parts[0], parts[1]
                # Often "Company - Role" or "Role - Company | Board"
                second = parts[1].split("|")[0].strip()
                if site_name and second.lower() == site_name.lower():
                    return parts[0], site_name
                return parts[0], second
    return cleaned, site_name


def fetch_job_from_url(raw_url: str) -> ExtractedJob:
    """Fetch a public job posting URL and extract title, company, and description."""
    url = _validate_public_url(raw_url)

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        ),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    }

    try:
        with httpx.Client(follow_redirects=True, timeout=12.0) as client:
            response = client.get(url, headers=headers)
    except httpx.TimeoutException as exc:
        raise JobScrapeError(
            "Timed out trying to reach that URL. Please paste the job description directly."
        ) from exc
    except httpx.HTTPError as exc:
        raise JobScrapeError(
            "Unable to fetch this URL. Please check the link or paste the job description directly."
        ) from exc

    if response.status_code in {401, 403, 429, 999}:
        raise JobScrapeError(
            "This site blocked automated access or requires login. Please copy and paste the job description text directly."
        )
    if response.status_code >= 400:
        raise JobScrapeError(
            f"The job link returned HTTP {response.status_code}. Please paste the job description directly."
        )

    final_url = str(response.url)
    final_path = urlparse(final_url).path.lower()
    if any(token in final_path for token in ("/login", "/signin", "/authwall")):
        raise JobScrapeError(
            "This job posting redirected to a login wall. Please paste the job description text directly."
        )

    content_type = (response.headers.get("content-type") or "").lower()
    if "text/plain" in content_type:
        plain = _clean_text(response.text)
        if len(plain) < 100:
            raise JobScrapeError("Extracted text was too short. Please paste the full job description.")
        return ExtractedJob(
            url=final_url,
            role_title=None,
            company_name=None,
            job_description=plain[:20000],
            extraction_source="plain_text",
        )

    soup = BeautifulSoup(response.text, "html.parser")

    # 1. Try structured JobPosting JSON-LD first
    ld_title, ld_company, ld_desc = _extract_from_json_ld(soup)
    if ld_desc:
        return ExtractedJob(
            url=final_url,
            role_title=ld_title,
            company_name=ld_company,
            job_description=ld_desc[:20000],
            extraction_source="json_ld",
        )

    # 2. Extract page title & metadata
    og_title_tag = soup.find("meta", attrs={"property": "og:title"})
    og_site_tag = soup.find("meta", attrs={"property": "og:site_name"})
    raw_title = (
        og_title_tag.get("content")
        if og_title_tag and og_title_tag.get("content")
        else (soup.title.string if soup.title and soup.title.string else None)
    )
    site_name = (
        og_site_tag.get("content").strip()
        if og_site_tag and isinstance(og_site_tag.get("content"), str)
        else None
    )
    role_title, company_name = _split_title_company(raw_title, site_name)

    # 3. Strip boilerplate tags and extract main text
    for tag in soup(["script", "style", "noscript", "svg", "nav", "footer", "aside"]):
        tag.decompose()

    main_container = (
        soup.find("main")
        or soup.find("article")
        or soup.find(attrs={"role": "main"})
        or soup.body
        or soup
    )
    extracted_text = _clean_text(main_container.get_text("\n"))
    lowered = extracted_text.lower()

    if len(extracted_text) < 120 or (
        len(extracted_text) < 800 and any(hint in lowered for hint in _AUTH_WALL_HINTS)
    ):
        raise JobScrapeError(
            "Could not extract a full job description from this page (it may require JavaScript rendering or login). Please paste the job description directly."
        )

    return ExtractedJob(
        url=final_url,
        role_title=role_title,
        company_name=company_name,
        job_description=extracted_text[:20000],
        extraction_source="html",
    )
