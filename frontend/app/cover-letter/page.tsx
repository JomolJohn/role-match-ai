"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CopyIcon,
  DownloadIcon,
  LinkIcon,
  MailIcon,
  PlusIcon,
  PrinterIcon,
  RefreshCwIcon,
  TrashIcon,
  WandIcon,
} from "@/components/Icons";
import { AuthGuard, useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type {
  CoverLetterDraft,
  CoverLetterLength,
  CoverLetterTone,
  JobApplication,
  JobAssessment,
  MasterProfile,
} from "@/types/api";

type ContextMode = "assessment" | "application" | "url" | "text";

function buildCoverLetterText(
  draft: CoverLetterDraft,
  candidateName: string,
  contactLine: string
): string {
  const parts = [candidateName];
  if (contactLine) parts.push(contactLine);
  parts.push(
    "",
    `Subject: ${draft.subject_line}`,
    "",
    draft.greeting,
    "",
    draft.opening_paragraph,
    "",
    ...draft.body_paragraphs.map((p) => `${p}\n`),
    draft.closing_paragraph,
    "",
    draft.sign_off,
    candidateName
  );
  return parts.join("\n").trim();
}

function CoverLetterContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const initialAssessmentId = searchParams.get("assessmentId");
  const initialApplicationId = searchParams.get("applicationId");

  const [profile, setProfile] = useState<MasterProfile | null>(null);
  const [assessments, setAssessments] = useState<JobAssessment[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [drafts, setDrafts] = useState<CoverLetterDraft[]>([]);
  const [activeDraft, setActiveDraft] = useState<CoverLetterDraft | null>(null);

  const [mode, setMode] = useState<ContextMode>(
    initialAssessmentId
      ? "assessment"
      : initialApplicationId
      ? "application"
      : "assessment"
  );
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(
    initialAssessmentId ?? ""
  );
  const [selectedApplicationId, setSelectedApplicationId] = useState(
    initialApplicationId ?? ""
  );
  const [jobUrl, setJobUrl] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [tone, setTone] = useState<CoverLetterTone>("professional");
  const [length, setLength] = useState<CoverLetterLength>("standard");
  const [focusPoints, setFocusPoints] = useState<string[]>([]);
  const [customFocus, setCustomFocus] = useState("");
  const [bodyGuidance, setBodyGuidance] = useState("");

  const [loading, setLoading] = useState(true);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [regeneratingSection, setRegeneratingSection] = useState<string | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectAssessmentContext = useCallback(
    (idStr: string, list: JobAssessment[]) => {
      setSelectedAssessmentId(idStr);
      const found = list.find((a) => String(a.id) === idStr);
      if (!found) return;
      setRoleTitle(found.role_title);
      setCompanyName(found.company_name);
      setJobUrl(found.job_url ?? "");
      setJobDescription(found.job_description);
      const suggested = found.competitive_advantages
        .map((adv) => adv.title)
        .slice(0, 3);
      setFocusPoints(suggested);
    },
    []
  );

  const selectApplicationContext = useCallback(
    (idStr: string, list: JobApplication[]) => {
      setSelectedApplicationId(idStr);
      const found = list.find((a) => String(a.id) === idStr);
      if (!found) return;
      setRoleTitle(found.role_title);
      setCompanyName(found.company_name);
      setJobUrl(found.job_url ?? "");
      setJobDescription(found.job_description ?? "");
    },
    []
  );

  useEffect(() => {
    let active = true;
    async function loadInit() {
      try {
        const [prof, assessList, appList, draftList] = await Promise.all([
          api.getProfile(),
          api.listAssessments(),
          api.listApplications(),
          api.listCoverLetters(),
        ]);
        if (!active) return;
        setProfile(prof);
        setAssessments(assessList);
        setApplications(appList);
        setDrafts(draftList);

        if (initialAssessmentId) {
          const matched = assessList.find(
            (a) => String(a.id) === initialAssessmentId
          );
          if (matched) {
            setRoleTitle(matched.role_title);
            setCompanyName(matched.company_name);
            setJobUrl(matched.job_url ?? "");
            setJobDescription(matched.job_description);
            setFocusPoints(
              matched.competitive_advantages.map((c) => c.title).slice(0, 3)
            );
          }
          const linkedDraft = draftList.find(
            (d) => String(d.assessment_id) === initialAssessmentId
          );
          if (linkedDraft) setActiveDraft(linkedDraft);
          else if (draftList[0]) setActiveDraft(draftList[0]);
        } else if (initialApplicationId) {
          const matched = appList.find(
            (a) => String(a.id) === initialApplicationId
          );
          if (matched) {
            setRoleTitle(matched.role_title);
            setCompanyName(matched.company_name);
            setJobUrl(matched.job_url ?? "");
            setJobDescription(matched.job_description ?? "");
          }
          const linkedDraft = draftList.find(
            (d) => String(d.application_id) === initialApplicationId
          );
          if (linkedDraft) setActiveDraft(linkedDraft);
          else if (draftList[0]) setActiveDraft(draftList[0]);
        } else {
          if (assessList.length > 0) {
            setSelectedAssessmentId(String(assessList[0].id));
            setRoleTitle(assessList[0].role_title);
            setCompanyName(assessList[0].company_name);
            setJobUrl(assessList[0].job_url ?? "");
            setJobDescription(assessList[0].job_description);
            setFocusPoints(
              assessList[0].competitive_advantages
                .map((c) => c.title)
                .slice(0, 3)
            );
          } else {
            setMode("text");
          }
          if (draftList.length > 0) setActiveDraft(draftList[0]);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load Cover Letter Builder"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInit();
    return () => {
      active = false;
    };
  }, [initialAssessmentId, initialApplicationId]);

  const suggestedChips = useMemo(() => {
    const selectedAssess = assessments.find(
      (a) => String(a.id) === selectedAssessmentId
    );
    const base = selectedAssess
      ? [
          ...selectedAssess.competitive_advantages.map((c) => c.title),
          ...selectedAssess.matched_skills.slice(0, 4),
        ]
      : (profile?.skills ?? []).slice(0, 5);
    return Array.from(new Set(base));
  }, [assessments, selectedAssessmentId, profile?.skills]);

  async function handleFetchUrl() {
    if (!jobUrl.trim()) return;
    setError(null);
    setFetchingUrl(true);
    try {
      const res = await api.fetchJobFromUrl(jobUrl.trim());
      setJobUrl(res.url);
      if (res.role_title) setRoleTitle(res.role_title);
      if (res.company_name) setCompanyName(res.company_name);
      setJobDescription(res.job_description);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not scrape URL. Please paste the job description below."
      );
    } finally {
      setFetchingUrl(false);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    setGenerating(true);
    try {
      const created = await api.generateCoverLetter({
        assessment_id:
          mode === "assessment" && selectedAssessmentId
            ? Number(selectedAssessmentId)
            : null,
        application_id:
          mode === "application" && selectedApplicationId
            ? Number(selectedApplicationId)
            : null,
        job_url: jobUrl.trim() || null,
        job_description: jobDescription.trim() || null,
        role_title: roleTitle.trim() || null,
        company_name: companyName.trim() || null,
        tone,
        length,
        focus_points: focusPoints,
      });
      setDrafts((prev) => [created, ...prev]);
      setActiveDraft(created);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate cover letter"
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleRegenerateSection(section: "opening" | "body" | "closing") {
    if (!activeDraft) return;
    setError(null);
    setRegeneratingSection(section);
    try {
      const updated = await api.regenerateCoverLetterSection(activeDraft.id, {
        section,
        tone: activeDraft.tone,
        length: activeDraft.length,
        focus_points: activeDraft.focus_points,
        guidance: section === "body" ? bodyGuidance.trim() || null : null,
      });
      setActiveDraft(updated);
      setDrafts((prev) =>
        prev.map((d) => (d.id === updated.id ? updated : d))
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Failed to regenerate ${section} section`
      );
    } finally {
      setRegeneratingSection(null);
    }
  }

  async function handleSaveDraft() {
    if (!activeDraft) return;
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      const updated = await api.updateCoverLetter(activeDraft.id, {
        version_label: activeDraft.version_label,
        tone: activeDraft.tone,
        length: activeDraft.length,
        focus_points: activeDraft.focus_points,
        subject_line: activeDraft.subject_line,
        greeting: activeDraft.greeting,
        opening_paragraph: activeDraft.opening_paragraph,
        body_paragraphs: activeDraft.body_paragraphs,
        closing_paragraph: activeDraft.closing_paragraph,
        sign_off: activeDraft.sign_off,
      });
      setActiveDraft(updated);
      setDrafts((prev) =>
        prev.map((d) => (d.id === updated.id ? updated : d))
      );
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save cover letter draft"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteDraft(id: number) {
    try {
      await api.deleteCoverLetter(id);
      const remaining = drafts.filter((d) => d.id !== id);
      setDrafts(remaining);
      if (activeDraft?.id === id) {
        setActiveDraft(remaining[0] ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete draft");
    }
  }

  const candidateName = profile
    ? `${profile.first_name} ${profile.last_name}`.trim()
    : `${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim();
  const contactLine = [
    profile?.email || user?.email,
    profile?.phone || user?.phone,
    profile?.location || user?.location,
  ]
    .filter(Boolean)
    .join(" · ");

  async function handleCopyText() {
    if (!activeDraft) return;
    await navigator.clipboard.writeText(
      buildCoverLetterText(activeDraft, candidateName, contactLine)
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-pulse space-y-6">
        <div className="h-8 w-64 bg-slate-200 rounded" />
        <div className="h-96 bg-white border border-slate-200 rounded-2xl" />
      </div>
    );
  }

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Cover Letter Builder
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Craft personalized, grounded cover letters tailored to the role,
              company, tone, and your competitive advantages.
            </p>
          </div>
          {activeDraft && (
            <Link
              href={
                activeDraft.assessment_id
                  ? `/resume-builder?assessmentId=${activeDraft.assessment_id}`
                  : activeDraft.application_id
                  ? `/resume-builder?applicationId=${activeDraft.application_id}`
                  : "/resume-builder"
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition self-start"
            >
              <WandIcon className="w-4 h-4" />
              Build Matching Resume
            </Link>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            <AlertCircleIcon className="w-4.5 h-4.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Role Context, Tone/Length & Drafts */}
          <div className="lg:col-span-4 space-y-6">
            <form
              onSubmit={handleGenerate}
              className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                1. Role & Customization Options
              </h2>

              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70">
                {(
                  [
                    { id: "assessment", label: "Assessment" },
                    { id: "application", label: "Application" },
                    { id: "url", label: "Job Link" },
                    { id: "text", label: "Paste JD" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMode(t.id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                      mode === t.id
                        ? "bg-white text-indigo-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {mode === "assessment" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Job Assessment
                  </label>
                  {assessments.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      No assessments yet.{" "}
                      <Link href="/match" className="text-indigo-600 underline">
                        Run an assessment
                      </Link>{" "}
                      or paste a JD.
                    </p>
                  ) : (
                    <select
                      value={selectedAssessmentId}
                      onChange={(e) =>
                        selectAssessmentContext(e.target.value, assessments)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                    >
                      <option value="">Choose an assessment...</option>
                      {assessments.map((a) => (
                        <option key={a.id} value={String(a.id)}>
                          {a.role_title} — {a.company_name} ({a.match_score}%)
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {mode === "application" && (
                <select
                  value={selectedApplicationId}
                  onChange={(e) =>
                    selectApplicationContext(e.target.value, applications)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                >
                  <option value="">Choose an application...</option>
                  {applications.map((app) => (
                    <option key={app.id} value={String(app.id)}>
                      {app.company_name} — {app.role_title}
                    </option>
                  ))}
                </select>
              )}

              {mode === "url" && (
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      placeholder="https://..."
                      value={jobUrl}
                      onChange={(e) => setJobUrl(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleFetchUrl}
                    disabled={fetchingUrl}
                    className="rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold px-3 py-2"
                  >
                    {fetchingUrl ? "..." : "Fetch"}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Role Title"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Company"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <textarea
                rows={4}
                placeholder="Job description text..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              {/* Tone */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Tone
                </label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                  {(["professional", "concise", "enthusiastic"] as const).map(
                    (t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTone(t)}
                        className={`py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                          tone === t
                            ? "bg-white text-indigo-700 shadow-2xs"
                            : "text-slate-600"
                        }`}
                      >
                        {t}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Length */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Length
                </label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                  {(["short", "standard", "detailed"] as const).map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => setLength(len)}
                      className={`py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                        length === len
                          ? "bg-white text-indigo-700 shadow-2xs"
                          : "text-slate-600"
                      }`}
                    >
                      {len}
                    </button>
                  ))}
                </div>
              </div>

              {/* Focus Points */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Focus Points (Optional)
                </label>
                {suggestedChips.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedChips.map((chip) => {
                      const active = focusPoints.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() =>
                            setFocusPoints((prev) =>
                              active
                                ? prev.filter((p) => p !== chip)
                                : [...prev, chip]
                            )
                          }
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                            active
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Add custom highlight..."
                    value={customFocus}
                    onChange={(e) => setCustomFocus(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const t = customFocus.trim();
                        if (t && !focusPoints.includes(t)) {
                          setFocusPoints((prev) => [...prev, t]);
                          setCustomFocus("");
                        }
                      }
                    }}
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const t = customFocus.trim();
                      if (t && !focusPoints.includes(t)) {
                        setFocusPoints((prev) => [...prev, t]);
                        setCustomFocus("");
                      }
                    }}
                    className="rounded-lg bg-slate-800 text-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <PlusIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={generating}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold py-2.5 px-4 shadow-sm disabled:opacity-60 transition"
              >
                <MailIcon className="w-4 h-4" />
                {generating ? "Drafting Letter..." : "Generate Cover Letter"}
              </button>
            </form>

            {/* Saved Drafts */}
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">
                  Saved Drafts ({drafts.length})
                </h2>
              </div>

              {drafts.length === 0 ? (
                <p className="p-5 text-xs text-slate-500 text-center">
                  Your saved cover letter drafts will appear here.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {drafts.map((d) => {
                    const selected = activeDraft?.id === d.id;
                    return (
                      <li
                        key={d.id}
                        className={`px-4 py-3 flex items-center justify-between gap-2 ${
                          selected ? "bg-indigo-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveDraft(d);
                            setSavedNotice(false);
                          }}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {d.role_title}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 capitalize">
                              {d.tone}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {d.company_name} · {d.version_label}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDraft(d.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete draft"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Right Panel: Interactive Cover Letter Editor */}
          <div className="lg:col-span-8 space-y-5">
            {!activeDraft ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center space-y-3 shadow-2xs">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <MailIcon className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  Draft a tailored cover letter
                </h2>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Select a Job Assessment or enter role details on the left,
                  choose your preferred tone and length, and generate an
                  editable letter grounded in your real CV.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Toolbar */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold capitalize">
                      {activeDraft.tone} · {activeDraft.length}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {activeDraft.role_title} · {activeDraft.company_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {activeDraft.version_label} · Grounded in CV &
                        Assessment
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyText}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <CopyIcon className="w-3.5 h-3.5" />
                      {copied ? "Copied!" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        api.exportCoverLetter(activeDraft.id, "docx")
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <DownloadIcon className="w-3.5 h-3.5" />
                      DOCX
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        api.exportCoverLetter(activeDraft.id, "md")
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <DownloadIcon className="w-3.5 h-3.5" />
                      MD
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <PrinterIcon className="w-3.5 h-3.5" />
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      disabled={saving}
                      className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 text-xs font-semibold shadow-2xs disabled:opacity-60"
                    >
                      {saving ? "Saving..." : "Save Draft"}
                    </button>
                  </div>
                </div>

                {savedNotice && (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-700">
                    <CheckCircleIcon className="w-4 h-4 shrink-0" />
                    Cover letter draft saved!
                  </div>
                )}

                {/* Editable Letter Canvas */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xs space-y-5">
                  <div className="border-b border-slate-100 pb-4 space-y-1">
                    <p className="text-base font-bold text-slate-900">
                      {candidateName}
                    </p>
                    {contactLine && (
                      <p className="text-xs text-slate-500">{contactLine}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        Subject Line
                      </label>
                      <input
                        type="text"
                        value={activeDraft.subject_line}
                        onChange={(e) =>
                          setActiveDraft({
                            ...activeDraft,
                            subject_line: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                        Greeting
                      </label>
                      <input
                        type="text"
                        value={activeDraft.greeting}
                        onChange={(e) =>
                          setActiveDraft({
                            ...activeDraft,
                            greeting: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  {/* Opening Section */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Opening Paragraph
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRegenerateSection("opening")}
                        disabled={regeneratingSection === "opening"}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                      >
                        <RefreshCwIcon className="w-3.5 h-3.5" />
                        {regeneratingSection === "opening"
                          ? "Regenerating..."
                          : "Regenerate Opening"}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={activeDraft.opening_paragraph}
                      onChange={(e) =>
                        setActiveDraft({
                          ...activeDraft,
                          opening_paragraph: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  {/* Body Paragraphs */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Body Paragraphs (Advantages, Experience & Gap Framing)
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRegenerateSection("body")}
                        disabled={regeneratingSection === "body"}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                      >
                        <RefreshCwIcon className="w-3.5 h-3.5" />
                        {regeneratingSection === "body"
                          ? "Regenerating..."
                          : "Regenerate Body"}
                      </button>
                    </div>

                    <input
                      type="text"
                      placeholder="Optional focus guidance for regenerating the body (e.g. emphasize distributed systems metrics)..."
                      value={bodyGuidance}
                      onChange={(e) => setBodyGuidance(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs"
                    />

                    {activeDraft.body_paragraphs.map((para, idx) => (
                      <textarea
                        key={idx}
                        rows={4}
                        value={para}
                        onChange={(e) => {
                          const next = [...activeDraft.body_paragraphs];
                          next[idx] = e.target.value;
                          setActiveDraft({
                            ...activeDraft,
                            body_paragraphs: next,
                          });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    ))}
                  </div>

                  {/* Closing Section */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Closing & Sign-Off
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRegenerateSection("closing")}
                        disabled={regeneratingSection === "closing"}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                      >
                        <RefreshCwIcon className="w-3.5 h-3.5" />
                        {regeneratingSection === "closing"
                          ? "Regenerating..."
                          : "Regenerate Closing"}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={activeDraft.closing_paragraph}
                      onChange={(e) =>
                        setActiveDraft({
                          ...activeDraft,
                          closing_paragraph: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <input
                      type="text"
                      value={activeDraft.sign_off}
                      onChange={(e) =>
                        setActiveDraft({
                          ...activeDraft,
                          sign_off: e.target.value,
                        })
                      }
                      className="w-48 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Print-only Cover Letter Layout */}
      {activeDraft && (
        <div className="hidden print:block p-10 max-w-2xl mx-auto text-slate-900 space-y-5 text-sm leading-relaxed">
          <div className="border-b pb-3">
            <h1 className="text-xl font-bold">{candidateName}</h1>
            {contactLine && (
              <p className="text-xs text-slate-500 mt-0.5">{contactLine}</p>
            )}
          </div>
          <p className="font-semibold">Subject: {activeDraft.subject_line}</p>
          <p>{activeDraft.greeting}</p>
          <p>{activeDraft.opening_paragraph}</p>
          {activeDraft.body_paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
          <p>{activeDraft.closing_paragraph}</p>
          <div className="pt-2">
            <p>{activeDraft.sign_off}</p>
            <p className="font-semibold mt-1">{candidateName}</p>
          </div>
        </div>
      )}
    </>
  );
}

export default function CoverLetterPage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 py-8">
            <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
          </div>
        }
      >
        <CoverLetterContent />
      </Suspense>
    </AuthGuard>
  );
}
