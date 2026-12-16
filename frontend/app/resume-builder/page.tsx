"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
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
  RotateCcwIcon,
  SparklesIcon,
  TrashIcon,
  WandIcon,
} from "@/components/Icons";
import { AuthGuard, useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type {
  JobApplication,
  JobAssessment,
  MasterProfile,
  TailoredResume,
} from "@/types/api";

type ContextMode = "assessment" | "application" | "url" | "text";

function buildResumeMarkdown(
  resume: TailoredResume,
  fullName: string,
  contactLine: string
): string {
  const lines: string[] = [`# ${fullName}`];
  if (resume.tailored_headline) lines.push(`**${resume.tailored_headline}**`);
  if (contactLine) lines.push(contactLine);
  lines.push("", "## Professional Summary", resume.tailored_summary);
  if (resume.skills.length > 0) {
    lines.push("", "## Core Skills", resume.skills.join(", "));
  }
  if (resume.experiences.length > 0) {
    lines.push("", "## Experience");
    for (const exp of resume.experiences) {
      const header = [exp.role, exp.company].filter(Boolean).join(" — ");
      lines.push(`### ${header}${exp.period ? ` (${exp.period})` : ""}`);
      for (const b of exp.bullets) {
        if (b.text.trim()) lines.push(`- ${b.text.trim()}`);
      }
      lines.push("");
    }
  }
  if (resume.educations.length > 0) {
    lines.push("## Education");
    for (const edu of resume.educations) {
      const inst = edu.institution ? ` — ${edu.institution}` : "";
      const period = edu.period ? ` (${edu.period})` : "";
      lines.push(`- **${edu.degree}**${inst}${period}`);
    }
  }
  return lines.join("\n").trim();
}

function ResumeBuilderContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const initialAssessmentId = searchParams.get("assessmentId");
  const initialApplicationId = searchParams.get("applicationId");

  const [profile, setProfile] = useState<MasterProfile | null>(null);
  const [assessments, setAssessments] = useState<JobAssessment[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [resumes, setResumes] = useState<TailoredResume[]>([]);
  const [activeResume, setActiveResume] = useState<TailoredResume | null>(null);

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
  const [versionLabel, setVersionLabel] = useState("");
  const [newSkill, setNewSkill] = useState("");

  const [loading, setLoading] = useState(true);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [generating, setGenerating] = useState(false);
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
        const [prof, assessList, appList, resumeList] = await Promise.all([
          api.getProfile(),
          api.listAssessments(),
          api.listApplications(),
          api.listResumes(),
        ]);
        if (!active) return;
        setProfile(prof);
        setAssessments(assessList);
        setApplications(appList);
        setResumes(resumeList);

        if (initialAssessmentId) {
          const matched = assessList.find(
            (a) => String(a.id) === initialAssessmentId
          );
          if (matched) {
            setRoleTitle(matched.role_title);
            setCompanyName(matched.company_name);
            setJobUrl(matched.job_url ?? "");
            setJobDescription(matched.job_description);
          }
          const linkedResume = resumeList.find(
            (r) => String(r.assessment_id) === initialAssessmentId
          );
          if (linkedResume) setActiveResume(linkedResume);
          else if (resumeList[0]) setActiveResume(resumeList[0]);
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
          const linkedResume = resumeList.find(
            (r) => String(r.application_id) === initialApplicationId
          );
          if (linkedResume) setActiveResume(linkedResume);
          else if (resumeList[0]) setActiveResume(resumeList[0]);
        } else {
          if (assessList.length > 0) {
            setSelectedAssessmentId(String(assessList[0].id));
            setRoleTitle(assessList[0].role_title);
            setCompanyName(assessList[0].company_name);
            setJobUrl(assessList[0].job_url ?? "");
            setJobDescription(assessList[0].job_description);
          } else {
            setMode("text");
          }
          if (resumeList.length > 0) setActiveResume(resumeList[0]);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load Resume Builder"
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
      const created = await api.generateResume({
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
        version_label: versionLabel.trim() || null,
      });
      setResumes((prev) => [created, ...prev]);
      setActiveResume(created);
      setVersionLabel("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate tailored resume"
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveEdits() {
    if (!activeResume) return;
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      const updated = await api.updateResume(activeResume.id, {
        version_label: activeResume.version_label,
        tailored_headline: activeResume.tailored_headline,
        tailored_summary: activeResume.tailored_summary,
        skills: activeResume.skills,
        experiences: activeResume.experiences,
        educations: activeResume.educations,
      });
      setActiveResume(updated);
      setResumes((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save resume changes"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteResume(id: number) {
    try {
      await api.deleteResume(id);
      const remaining = resumes.filter((r) => r.id !== id);
      setResumes(remaining);
      if (activeResume?.id === id) {
        setActiveResume(remaining[0] ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete resume");
    }
  }

  function handleApproveAll() {
    if (!activeResume) return;
    setActiveResume({
      ...activeResume,
      experiences: activeResume.experiences.map((exp) => ({
        ...exp,
        bullets: exp.bullets.map((b) => ({ ...b, is_tailored: false })),
      })),
    });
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

  async function handleCopyMarkdown() {
    if (!activeResume) return;
    const md = buildResumeMarkdown(activeResume, candidateName, contactLine);
    await navigator.clipboard.writeText(md);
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
              Tailored Resume Builder
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Generate role-specific resume versions strictly grounded in your
              real CV, experience, and Job Match assessment.
            </p>
          </div>
          {activeResume && (
            <Link
              href={
                activeResume.assessment_id
                  ? `/cover-letter?assessmentId=${activeResume.assessment_id}`
                  : activeResume.application_id
                  ? `/cover-letter?applicationId=${activeResume.application_id}`
                  : "/cover-letter"
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition self-start"
            >
              <MailIcon className="w-4 h-4" />
              Build Matching Cover Letter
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
          {/* Left: Context Input & Saved Versions */}
          <div className="lg:col-span-4 space-y-6">
            <form
              onSubmit={handleGenerate}
              className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs space-y-4"
            >
              <h2 className="text-sm font-bold text-slate-900">
                Target Role Context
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
                    Select Job Assessment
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
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Tracked Application
                  </label>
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
                </div>
              )}

              {mode === "url" && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Job Posting URL
                  </label>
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
                      className="rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold px-3 py-2 shrink-0"
                    >
                      {fetchingUrl ? "..." : "Fetch"}
                    </button>
                  </div>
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

              <input
                type="text"
                placeholder="Version label (optional, e.g. v2-backend)"
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />

              <button
                type="submit"
                disabled={generating}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold py-2.5 px-4 shadow-sm disabled:opacity-60 transition"
              >
                <WandIcon className="w-4 h-4" />
                {generating ? "Generating Resume..." : "Generate Tailored Resume"}
              </button>
            </form>

            {/* Saved Resume Versions */}
            <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-100">
                <h2 className="text-sm font-bold text-slate-900">
                  Saved Versions ({resumes.length})
                </h2>
              </div>

              {resumes.length === 0 ? (
                <p className="p-5 text-xs text-slate-500 text-center">
                  Generated tailored resumes will appear here.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {resumes.map((r) => {
                    const selected = activeResume?.id === r.id;
                    return (
                      <li
                        key={r.id}
                        className={`px-4 py-3 flex items-center justify-between gap-2 ${
                          selected ? "bg-indigo-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveResume(r);
                            setSavedNotice(false);
                          }}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {r.role_title}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                              {r.version_label}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {r.company_name}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteResume(r.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete version"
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

          {/* Right: Inline Tailored Resume Editor */}
          <div className="lg:col-span-8 space-y-5">
            {!activeResume ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center space-y-3 shadow-2xs">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <WandIcon className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  Create your role-tailored resume
                </h2>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Select a Job Match assessment or paste a target role on the
                  left to generate an editable, evidence-grounded resume with
                  highlighted adjustments.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Action Toolbar */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold">
                      {activeResume.version_label}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {activeResume.role_title} · {activeResume.company_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Grounded in Master Profile & CV ({activeResume.analysis_mode})
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleApproveAll}
                      className="rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 text-xs font-semibold transition"
                    >
                      Approve All Edits
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyMarkdown}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <CopyIcon className="w-3.5 h-3.5" />
                      {copied ? "Copied!" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={() => api.exportResume(activeResume.id, "docx")}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <DownloadIcon className="w-3.5 h-3.5" />
                      DOCX
                    </button>
                    <button
                      type="button"
                      onClick={() => api.exportResume(activeResume.id, "md")}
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
                      onClick={handleSaveEdits}
                      disabled={saving}
                      className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 text-xs font-semibold shadow-2xs disabled:opacity-60"
                    >
                      {saving ? "Saving..." : "Save Version"}
                    </button>
                  </div>
                </div>

                {savedNotice && (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-700">
                    <CheckCircleIcon className="w-4 h-4 shrink-0" />
                    Tailored resume version saved!
                  </div>
                )}

                {/* Role-Specific Adjustments Summary */}
                {activeResume.adjustments_summary.length > 0 && (
                  <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
                      <SparklesIcon className="w-4 h-4 text-amber-600" />
                      Role-Specific Adjustments Highlighted
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeResume.adjustments_summary.map((adj, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl bg-white border border-amber-200/70 p-3 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {adj.section}
                            </span>
                            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              {adj.change_type}
                            </span>
                          </div>
                          <p className="text-slate-600 leading-relaxed">
                            {adj.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Editable Resume Body */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xs space-y-6">
                  {/* Candidate Header Preview */}
                  <div className="border-b border-slate-100 pb-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xl font-bold text-slate-900">
                        {candidateName}
                      </h3>
                      <input
                        type="text"
                        value={activeResume.version_label}
                        onChange={(e) =>
                          setActiveResume({
                            ...activeResume,
                            version_label: e.target.value,
                          })
                        }
                        aria-label="Version label"
                        className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
                      />
                    </div>
                    {contactLine && (
                      <p className="text-xs text-slate-500">{contactLine}</p>
                    )}
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-indigo-600 mb-1">
                        Tailored Headline
                      </label>
                      <input
                        type="text"
                        value={activeResume.tailored_headline}
                        onChange={(e) =>
                          setActiveResume({
                            ...activeResume,
                            tailored_headline: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-indigo-200/80 bg-indigo-50/30 px-3.5 py-2 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  </div>

                  {/* Tailored Summary */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                      Professional Summary (Tailored)
                    </label>
                    <textarea
                      rows={4}
                      value={activeResume.tailored_summary}
                      onChange={(e) =>
                        setActiveResume({
                          ...activeResume,
                          tailored_summary: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-indigo-200/80 bg-indigo-50/20 px-3.5 py-2.5 text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  {/* Prioritized Skills */}
                  <div className="space-y-2.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                      Prioritized Skills ({activeResume.skills.length})
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {activeResume.skills.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200/70 text-indigo-700 text-xs font-medium px-3 py-1"
                        >
                          {skill}
                          <button
                            type="button"
                            onClick={() =>
                              setActiveResume({
                                ...activeResume,
                                skills: activeResume.skills.filter(
                                  (s) => s !== skill
                                ),
                              })
                            }
                            className="text-indigo-400 hover:text-indigo-700 font-bold"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2 max-w-xs">
                      <input
                        type="text"
                        placeholder="Add verified skill..."
                        value={newSkill}
                        onChange={(e) => setNewSkill(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const t = newSkill.trim();
                            if (t && !activeResume.skills.includes(t)) {
                              setActiveResume({
                                ...activeResume,
                                skills: [...activeResume.skills, t],
                              });
                              setNewSkill("");
                            }
                          }
                        }}
                        className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const t = newSkill.trim();
                          if (t && !activeResume.skills.includes(t)) {
                            setActiveResume({
                              ...activeResume,
                              skills: [...activeResume.skills, t],
                            });
                            setNewSkill("");
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 text-white px-3 py-1.5 text-xs font-semibold"
                      >
                        <PlusIcon className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Experience Bullets with Tailored Highlighting */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Experience (Tailored Highlights vs Original CV)
                    </h4>

                    {activeResume.experiences.length === 0 ? (
                      <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4">
                        No structured experience blocks found. Add work
                        experience on your{" "}
                        <Link href="/profile" className="text-indigo-600 underline">
                          Master Profile
                        </Link>
                        .
                      </p>
                    ) : (
                      activeResume.experiences.map((exp, expIdx) => (
                        <div
                          key={expIdx}
                          className="rounded-xl border border-slate-200/80 p-4 space-y-3 bg-slate-50/40"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                {exp.role}
                                {exp.company ? ` — ${exp.company}` : ""}
                              </p>
                              {exp.period && (
                                <p className="text-xs text-slate-500">
                                  {exp.period}
                                </p>
                              )}
                            </div>
                            {exp.reordered && (
                              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                Bullets Reordered by Role Relevance
                              </span>
                            )}
                          </div>

                          <div className="space-y-2.5">
                            {exp.bullets.map((bullet, bIdx) => (
                              <div
                                key={bIdx}
                                className={`rounded-xl border p-3 space-y-2 ${
                                  bullet.is_tailored
                                    ? "border-amber-300 bg-amber-50/40"
                                    : "border-slate-200 bg-white"
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                        bullet.is_tailored
                                          ? "bg-amber-100 text-amber-800"
                                          : "bg-slate-100 text-slate-600"
                                      }`}
                                    >
                                      {bullet.is_tailored
                                        ? "Tailored Highlight"
                                        : "Approved / Original"}
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                      {bullet.rationale}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    {bullet.original_text &&
                                      bullet.original_text !== bullet.text && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const nextExps = [
                                              ...activeResume.experiences,
                                            ];
                                            const nextBullets = [...exp.bullets];
                                            nextBullets[bIdx] = {
                                              ...bullet,
                                              text: bullet.original_text,
                                              is_tailored: false,
                                            };
                                            nextExps[expIdx] = {
                                              ...exp,
                                              bullets: nextBullets,
                                            };
                                            setActiveResume({
                                              ...activeResume,
                                              experiences: nextExps,
                                            });
                                          }}
                                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                                        >
                                          <RotateCcwIcon className="w-3 h-3" />
                                          Revert
                                        </button>
                                      )}
                                    {bullet.is_tailored && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const nextExps = [
                                            ...activeResume.experiences,
                                          ];
                                          const nextBullets = [...exp.bullets];
                                          nextBullets[bIdx] = {
                                            ...bullet,
                                            is_tailored: false,
                                          };
                                          nextExps[expIdx] = {
                                            ...exp,
                                            bullets: nextBullets,
                                          };
                                          setActiveResume({
                                            ...activeResume,
                                            experiences: nextExps,
                                          });
                                        }}
                                        className="text-[11px] font-semibold text-emerald-700 hover:underline"
                                      >
                                        Approve
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <textarea
                                  rows={2}
                                  value={bullet.text}
                                  onChange={(e) => {
                                    const nextExps = [
                                      ...activeResume.experiences,
                                    ];
                                    const nextBullets = [...exp.bullets];
                                    nextBullets[bIdx] = {
                                      ...bullet,
                                      text: e.target.value,
                                    };
                                    nextExps[expIdx] = {
                                      ...exp,
                                      bullets: nextBullets,
                                    };
                                    setActiveResume({
                                      ...activeResume,
                                      experiences: nextExps,
                                    });
                                  }}
                                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                />

                                {bullet.is_tailored &&
                                  bullet.original_text &&
                                  bullet.original_text !== bullet.text && (
                                    <p className="text-[11px] text-slate-500">
                                      <span className="font-semibold">
                                        Original CV:
                                      </span>{" "}
                                      {bullet.original_text}
                                    </p>
                                  )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Education */}
                  {activeResume.educations.length > 0 && (
                    <div className="space-y-2 border-t border-slate-100 pt-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Education
                      </h4>
                      <ul className="space-y-1.5">
                        {activeResume.educations.map((edu, idx) => (
                          <li
                            key={idx}
                            className="text-xs text-slate-700 bg-slate-50 rounded-lg px-3 py-2"
                          >
                            <span className="font-semibold">{edu.degree}</span>
                            {edu.institution ? ` — ${edu.institution}` : ""}
                            {edu.period ? ` (${edu.period})` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Print-only Resume Layout */}
      {activeResume && (
        <div className="hidden print:block p-8 max-w-3xl mx-auto text-slate-900 space-y-5">
          <div className="border-b pb-3">
            <h1 className="text-2xl font-bold">{candidateName}</h1>
            {activeResume.tailored_headline && (
              <p className="text-sm font-semibold text-slate-700 mt-0.5">
                {activeResume.tailored_headline}
              </p>
            )}
            {contactLine && (
              <p className="text-xs text-slate-500 mt-1">{contactLine}</p>
            )}
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
              Professional Summary
            </h2>
            <p className="text-sm leading-relaxed">
              {activeResume.tailored_summary}
            </p>
          </div>
          {activeResume.skills.length > 0 && (
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                Core Skills
              </h2>
              <p className="text-sm">{activeResume.skills.join(" · ")}</p>
            </div>
          )}
          {activeResume.experiences.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Experience
              </h2>
              {activeResume.experiences.map((exp, idx) => (
                <div key={idx}>
                  <p className="text-sm font-bold">
                    {exp.role}
                    {exp.company ? ` — ${exp.company}` : ""}
                    {exp.period ? ` (${exp.period})` : ""}
                  </p>
                  <ul className="list-disc pl-5 mt-1 space-y-1 text-sm">
                    {exp.bullets.map((b, bIdx) => (
                      <li key={bIdx}>{b.text}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {activeResume.educations.length > 0 && (
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                Education
              </h2>
              <ul className="list-disc pl-5 text-sm space-y-1">
                {activeResume.educations.map((edu, idx) => (
                  <li key={idx}>
                    {edu.degree}
                    {edu.institution ? ` — ${edu.institution}` : ""}
                    {edu.period ? ` (${edu.period})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default function ResumeBuilderPage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 py-8">
            <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
          </div>
        }
      >
        <ResumeBuilderContent />
      </Suspense>
    </AuthGuard>
  );
}
