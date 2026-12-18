"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import CvUploadDropzone from "@/components/CvUploadDropzone";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  AwardIcon,
  BriefcaseIcon,
  CheckCircleIcon,
  CompassIcon,
  ExternalLinkIcon,
  FileCheckIcon,
  LinkIcon,
  MailIcon,
  RefreshCwIcon,
  SparklesIcon,
  TargetIcon,
  TrashIcon,
  WandIcon,
} from "@/components/Icons";
import { AuthGuard, useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type {
  CvUploadResponse,
  JobApplication,
  JobAssessment,
  MasterProfile,
} from "@/types/api";

type InputMode = "url" | "text" | "application";

function getVerdictStyle(verdict: string) {
  const lower = verdict.toLowerCase();
  if (lower.includes("strong")) {
    return {
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
      scoreBg: "from-emerald-500 to-teal-600",
    };
  }
  if (lower.includes("good")) {
    return {
      badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
      scoreBg: "from-indigo-500 to-blue-600",
    };
  }
  if (lower.includes("partial")) {
    return {
      badge: "bg-amber-50 text-amber-700 border-amber-200",
      scoreBg: "from-amber-500 to-orange-500",
    };
  }
  return {
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    scoreBg: "from-rose-500 to-pink-600",
  };
}

function getSeverityStyle(severity: "critical" | "moderate" | "minor") {
  if (severity === "critical") {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  if (severity === "moderate") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  return "bg-slate-100 text-slate-600 border-slate-200";
}

function JobMatchContent() {
  const { setUser } = useAuth();
  const searchParams = useSearchParams();
  const initialApplicationId = searchParams.get("applicationId");

  const [profile, setProfile] = useState<MasterProfile | null>(null);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [assessments, setAssessments] = useState<JobAssessment[]>([]);
  const [activeAssessment, setActiveAssessment] = useState<JobAssessment | null>(
    null
  );

  const [inputMode, setInputMode] = useState<InputMode>(
    initialApplicationId ? "application" : "url"
  );
  const [selectedApplicationId, setSelectedApplicationId] = useState<string>(
    initialApplicationId ?? ""
  );
  const [jobUrl, setJobUrl] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobDescription, setJobDescription] = useState("");

  const [showCvUploader, setShowCvUploader] = useState(false);
  const [useCustomResume, setUseCustomResume] = useState(false);
  const [overrideResumeText, setOverrideResumeText] = useState("");

  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [fetchNotice, setFetchNotice] = useState<string | null>(null);
  const [fetchWarning, setFetchWarning] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAppNotice, setSavedAppNotice] = useState<string | null>(null);
  const [savingApplication, setSavingApplication] = useState(false);
  const savingApplicationRef = useRef(false);
  const [loadingInit, setLoadingInit] = useState(true);

  const applyApplicationSelection = useCallback(
    (appIdStr: string, appList: JobApplication[]) => {
      setSelectedApplicationId(appIdStr);
      const found = appList.find((a) => String(a.id) === appIdStr);
      if (!found) return;
      setRoleTitle(found.role_title);
      setCompanyName(found.company_name);
      setJobUrl(found.job_url ?? "");
      setJobDescription(found.job_description ?? "");
      setFetchNotice(null);
      setFetchWarning(null);
    },
    []
  );

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const [profileData, appsData, assessmentsData] = await Promise.all([
          api.getProfile(),
          api.listApplications(),
          api.listAssessments(),
        ]);
        if (!active) return;
        setProfile(profileData);
        setApplications(appsData);
        setAssessments(assessmentsData);
        if (assessmentsData.length > 0) {
          setActiveAssessment(assessmentsData[0]);
        }
        if (initialApplicationId) {
          const matched = appsData.find(
            (a) => String(a.id) === initialApplicationId
          );
          if (matched) {
            setRoleTitle(matched.role_title);
            setCompanyName(matched.company_name);
            setJobUrl(matched.job_url ?? "");
            setJobDescription(matched.job_description ?? "");
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load Job Match workspace"
          );
        }
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, [initialApplicationId]);

  const resumeWordCount = useMemo(() => {
    const text = (profile?.resume_text ?? "").trim();
    return text ? text.split(/\s+/).length : 0;
  }, [profile?.resume_text]);

  async function handleFetchUrl() {
    setError(null);
    setFetchNotice(null);
    setFetchWarning(null);
    if (!jobUrl.trim()) {
      setFetchWarning("Enter a job posting URL first, or paste the description directly.");
      return;
    }

    setFetchingUrl(true);
    try {
      const res = await api.fetchJobFromUrl(jobUrl.trim());
      setJobUrl(res.url);
      if (res.role_title && !roleTitle.trim()) setRoleTitle(res.role_title);
      if (res.company_name && !companyName.trim()) {
        setCompanyName(res.company_name);
      }
      setJobDescription(res.job_description);
      setFetchNotice(
        `Extracted job details via ${res.extraction_source.replace("_", " ")}. Review or edit below before running the assessment.`
      );
    } catch (err) {
      setFetchWarning(
        err instanceof Error
          ? err.message
          : "Could not extract this URL automatically. Please paste the job description text below."
      );
    } finally {
      setFetchingUrl(false);
    }
  }

  async function handleRunAssessment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedAppNotice(null);
    setFetchWarning(null);

    if (!jobDescription.trim() && !jobUrl.trim()) {
      setError("Please provide either a job posting link or a pasted job description.");
      return;
    }

    setAnalyzing(true);
    try {
      const created = await api.createAssessment({
        job_url: jobUrl.trim() || null,
        job_description: jobDescription.trim() || null,
        role_title: roleTitle.trim() || null,
        company_name: companyName.trim() || null,
        application_id:
          inputMode === "application" && selectedApplicationId
            ? Number(selectedApplicationId)
            : null,
        override_resume_text:
          useCustomResume && overrideResumeText.trim()
            ? overrideResumeText.trim()
            : null,
      });

      setAssessments((prev) => [created, ...prev]);
      setActiveAssessment(created);
      if (!roleTitle.trim() && created.role_title) {
        setRoleTitle(created.role_title);
      }
      if (!companyName.trim() && created.company_name) {
        setCompanyName(created.company_name);
      }
      if (!jobDescription.trim() && created.job_description) {
        setJobDescription(created.job_description);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to run fit assessment";
      if (
        msg.toLowerCase().includes("login") ||
        msg.toLowerCase().includes("blocked") ||
        msg.toLowerCase().includes("paste")
      ) {
        setFetchWarning(msg);
      } else {
        setError(msg);
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleDeleteAssessment(id: number) {
    try {
      await api.deleteAssessment(id);
      const remaining = assessments.filter((a) => a.id !== id);
      setAssessments(remaining);
      if (activeAssessment?.id === id) {
        setActiveAssessment(remaining[0] ?? null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete assessment"
      );
    }
  }

  async function handleSaveToApplications() {
    if (
      !activeAssessment ||
      activeAssessment.application_id !== null ||
      savingApplicationRef.current
    ) {
      return;
    }

    const assessmentId = activeAssessment.id;
    savingApplicationRef.current = true;
    setSavingApplication(true);
    setSavedAppNotice(null);
    setError(null);
    try {
      const createdApp =
        await api.saveAssessmentToApplications(assessmentId);
      setApplications((prev) => [
        createdApp,
        ...prev.filter((application) => application.id !== createdApp.id),
      ]);
      setAssessments((prev) =>
        prev.map((assessment) =>
          assessment.id === assessmentId
            ? { ...assessment, application_id: createdApp.id }
            : assessment
        )
      );
      setActiveAssessment((prev) =>
        prev?.id === assessmentId
          ? { ...prev, application_id: createdApp.id }
          : prev
      );
      setSavedAppNotice(
        `Saved "${createdApp.role_title}" at ${createdApp.company_name} to your Applications pipeline.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save to applications"
      );
    } finally {
      savingApplicationRef.current = false;
      setSavingApplication(false);
    }
  }

  function handleCvUpdated(res: CvUploadResponse) {
    setUser(res.user);
    setProfile(res.profile);
    setShowCvUploader(false);
  }

  if (loadingInit) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-200 rounded" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-96 bg-white border border-slate-200 rounded-2xl" />
          <div className="lg:col-span-7 h-96 bg-white border border-slate-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  const verdictStyle = activeAssessment
    ? getVerdictStyle(activeAssessment.fit_verdict)
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Job Match & Fit Assessment
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Compare any job posting against your structured profile and full CV
            to surface real strengths, genuine gaps, and next steps.
          </p>
        </div>

        <Link
          href="/profile"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition self-start"
        >
          <FileCheckIcon className="w-4 h-4 text-indigo-600" />
          Edit Master Profile
        </Link>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          <AlertCircleIcon className="w-4.5 h-4.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Job Input + Active CV + History */}
        <div className="lg:col-span-5 space-y-6">
          {/* Job Input Form */}
          <form
            onSubmit={handleRunAssessment}
            className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xs space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                1. Target Job Details
              </h2>
            </div>

            {/* Source Mode Switcher */}
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70">
              {(
                [
                  { id: "url", label: "Job Link" },
                  { id: "text", label: "Paste JD" },
                  { id: "application", label: "Tracked App" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setInputMode(tab.id);
                    setFetchWarning(null);
                    setFetchNotice(null);
                  }}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                    inputMode === tab.id
                      ? "bg-white text-indigo-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Application Picker */}
            {inputMode === "application" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Tracked Application
                </label>
                {applications.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
                    No tracked applications yet. Switch to Job Link or Paste JD.
                  </p>
                ) : (
                  <select
                    value={selectedApplicationId}
                    onChange={(e) =>
                      applyApplicationSelection(e.target.value, applications)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    <option value="">Choose an application...</option>
                    {applications.map((app) => (
                      <option key={app.id} value={String(app.id)}>
                        {app.company_name} — {app.role_title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* URL Input + Fetch Button */}
            {(inputMode === "url" || inputMode === "application") && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Job Posting URL
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <LinkIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      placeholder="https://boards.greenhouse.io/..."
                      value={jobUrl}
                      onChange={(e) => setJobUrl(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleFetchUrl}
                    disabled={fetchingUrl}
                    className="rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold px-3.5 py-2.5 shrink-0 disabled:opacity-60 transition"
                  >
                    {fetchingUrl ? "Fetching..." : "Fetch JD"}
                  </button>
                </div>
              </div>
            )}

            {fetchNotice && (
              <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-700">
                <CheckCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{fetchNotice}</span>
              </div>
            )}

            {fetchWarning && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
                <AlertTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{fetchWarning}</span>
              </div>
            )}

            {/* Optional Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Role Title (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Senior Backend Engineer"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Company Name (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Stripe"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Editable Job Description */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Job Description {inputMode === "text" ? "*" : "(Editable Fallback)"}
                </label>
                <span className="text-[11px] text-slate-400">
                  {jobDescription.trim().length} chars
                </span>
              </div>
              <textarea
                rows={7}
                placeholder="Paste the full job description (responsibilities, requirements, preferred skills)..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            {/* Active Profile & Resume Snapshot */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-800">
                    2. Active Profile & CV Context
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {profile?.cv_filename
                      ? `${profile.cv_filename} · ${profile.skills.length} skills · ${profile.experience_years} yrs · ${resumeWordCount} words`
                      : `${profile?.skills.length ?? 0} skills · ${resumeWordCount} resume words`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCvUploader((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 shrink-0"
                >
                  <RefreshCwIcon className="w-3.5 h-3.5" />
                  {showCvUploader ? "Close" : "Update CV"}
                </button>
              </div>

              {showCvUploader && (
                <div className="pt-2 border-t border-slate-200/70">
                  <CvUploadDropzone
                    compact
                    buttonLabel="Parse & Set as Active CV"
                    onSuccess={handleCvUpdated}
                  />
                </div>
              )}

              <div className="pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCustomResume}
                    onChange={(e) => setUseCustomResume(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Test with a one-off tailored resume snippet instead
                </label>
                {useCustomResume && (
                  <textarea
                    rows={4}
                    placeholder="Paste tailored resume text to test against this role without overwriting your Master Profile..."
                    value={overrideResumeText}
                    onChange={(e) => setOverrideResumeText(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={analyzing}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold py-2.5 px-4 shadow-sm shadow-indigo-600/20 disabled:opacity-60 transition"
            >
              {analyzing ? (
                <>
                  <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  Analyzing profile & full CV...
                </>
              ) : (
                <>
                  <SparklesIcon className="w-4 h-4" />
                  Run Fit Assessment
                </>
              )}
            </button>
          </form>

          {/* Saved Assessments History */}
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Saved Assessments ({assessments.length})
              </h2>
            </div>

            {assessments.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                Your assessment history will appear here once you run your first
                job match evaluation.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {assessments.map((item) => {
                  const selected = activeAssessment?.id === item.id;
                  const style = getVerdictStyle(item.fit_verdict);
                  return (
                    <li
                      key={item.id}
                      className={`px-4 py-3 flex items-center justify-between gap-3 transition ${
                        selected ? "bg-indigo-50/70" : "hover:bg-slate-50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAssessment(item);
                          setSavedAppNotice(null);
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {item.role_title}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${style.badge}`}
                          >
                            {item.match_score}%
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {item.company_name} ·{" "}
                          {new Date(item.created_at).toLocaleDateString(
                            undefined,
                            { month: "short", day: "numeric" }
                          )}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteAssessment(item.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                        title="Delete assessment"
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

        {/* Right Column: Detailed Assessment Output */}
        <div className="min-w-0 lg:col-span-7 space-y-6">
          {!activeAssessment || !verdictStyle ? (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-2xs space-y-3">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <TargetIcon className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Ready to evaluate your role fit
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                Submit a job posting URL or paste a job description on the left.
                We&apos;ll compare it against your Master Profile and full CV
                text to produce an honest, evidence-backed breakdown.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {savedAppNotice && (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                  <div className="flex items-center gap-2">
                    <CheckCircleIcon className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                    <span>{savedAppNotice}</span>
                  </div>
                  <Link
                    href="/applications"
                    className="text-xs font-semibold underline shrink-0"
                  >
                    View Applications
                  </Link>
                </div>
              )}

              {/* Score & Header Card */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-6 shadow-2xs space-y-5">
                <div className="flex flex-col gap-5">
                  <div className="flex min-w-0 flex-col sm:flex-row sm:items-start gap-4">
                    <div
                      aria-label={`Match score ${activeAssessment.match_score} out of 100`}
                      className={`h-16 w-16 rounded-2xl bg-gradient-to-br ${verdictStyle.scoreBg} text-white flex flex-col items-center justify-center shadow-md shrink-0`}
                    >
                      <span className="text-xl font-extrabold leading-none tabular-nums">
                        {activeAssessment.match_score}
                      </span>
                      <span className="text-[10px] font-medium opacity-85 mt-0.5">
                        / 100
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="min-w-0 text-lg font-bold leading-snug text-slate-900 break-words">
                          {activeAssessment.role_title}
                        </h2>
                        <span
                          className={`max-w-full text-xs font-semibold px-2.5 py-0.5 rounded-full border whitespace-normal text-center ${verdictStyle.badge}`}
                        >
                          {activeAssessment.fit_verdict}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5">
                        <span>{activeAssessment.company_name}</span>
                        {activeAssessment.job_url && (
                          <a
                            href={activeAssessment.job_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"
                          >
                            Posting <ExternalLinkIcon className="w-3 h-3" />
                          </a>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1 break-words">
                        Evaluated against:{" "}
                        {activeAssessment.cv_filename_snapshot ||
                          "Master Profile & Resume"}{" "}
                        ·{" "}
                        {activeAssessment.analysis_mode === "llm"
                          ? "AI-Enhanced Synthesis"
                          : "Evidence & Skill Match Engine"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 border-t border-slate-100 pt-4">
                    <Link
                      href={`/resume-builder?assessmentId=${activeAssessment.id}`}
                      className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-2 text-xs font-semibold text-center leading-tight shadow-2xs transition"
                    >
                      <WandIcon className="w-3.5 h-3.5 shrink-0" />
                      Build Resume
                    </Link>
                    <Link
                      href={`/cover-letter?assessmentId=${activeAssessment.id}`}
                      className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/80 text-indigo-700 px-2.5 py-2 text-xs font-semibold text-center leading-tight transition"
                    >
                      <MailIcon className="w-3.5 h-3.5 shrink-0" />
                      Build Cover Letter
                    </Link>
                    <button
                      type="button"
                      onClick={handleSaveToApplications}
                      disabled={
                        activeAssessment.application_id !== null ||
                        savingApplication
                      }
                      className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-2 text-xs font-semibold text-slate-700 text-center leading-tight transition disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      <BriefcaseIcon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      {activeAssessment.application_id !== null
                        ? "Applied"
                        : savingApplication
                          ? "Saving..."
                          : "Save to Applications"}
                    </button>
                  </div>
                </div>

                {/* Overall Fit Summary */}
                <div className="rounded-xl bg-slate-50/80 border border-slate-200/70 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Overall Fit & Match Summary
                  </h3>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {activeAssessment.overall_summary}
                  </p>

                  {activeAssessment.key_expectations.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-700">
                        Key Role Expectations Detected:
                      </p>
                      <ul className="space-y-1">
                        {activeAssessment.key_expectations.map((exp, idx) => (
                          <li
                            key={idx}
                            className="text-xs text-slate-600 flex items-start gap-2"
                          >
                            <span className="text-indigo-500 mt-0.5">•</span>
                            <span>{exp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Skills Breakdown */}
                {(activeAssessment.matched_skills.length > 0 ||
                  activeAssessment.missing_skills.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-emerald-700">
                        Matched Skills ({activeAssessment.matched_skills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeAssessment.matched_skills.length > 0 ? (
                          activeAssessment.matched_skills.map((skill) => (
                            <span
                              key={skill}
                              className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-medium"
                            >
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400">
                            None detected
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-rose-700">
                        Missing / Unverified Skills (
                        {activeAssessment.missing_skills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeAssessment.missing_skills.length > 0 ? (
                          activeAssessment.missing_skills.map((skill) => (
                            <span
                              key={skill}
                              className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-rose-700 text-xs font-medium"
                            >
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400">
                            No missing technical keywords detected
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Strongest Competitive Advantage */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <AwardIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Strongest Competitive Advantage
                    </h3>
                    <p className="text-xs text-slate-500">
                      Differentiators grounded directly in your profile and CV
                      evidence.
                    </p>
                  </div>
                </div>

                {activeAssessment.competitive_advantages.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4">
                    No strong differentiators were found yet—consider enriching
                    your CV with quantified project outcomes.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activeAssessment.competitive_advantages.map((adv, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-emerald-200/70 bg-emerald-50/30 p-4 space-y-2"
                      >
                        <h4 className="text-sm font-semibold text-slate-900">
                          {adv.title}
                        </h4>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {adv.explanation}
                        </p>
                        {adv.evidence && (
                          <div className="rounded-lg bg-white border border-emerald-200/70 px-3 py-2 text-xs text-slate-700">
                            <span className="font-semibold text-emerald-700">
                              CV Evidence:{" "}
                            </span>
                            &ldquo;{adv.evidence}&rdquo;
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Actual Gaps */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                    <AlertTriangleIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Actual Gaps
                    </h3>
                    <p className="text-xs text-slate-500">
                      Honest shortfalls, missing requirements, or thin resume
                      evidence.
                    </p>
                  </div>
                </div>

                {activeAssessment.actual_gaps.length === 0 ? (
                  <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-4 text-xs text-emerald-800">
                    No significant skill or tenure gaps were detected against
                    this description.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeAssessment.actual_gaps.map((gap, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-semibold text-slate-900">
                            {gap.area}
                          </h4>
                          <span
                            className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full border ${getSeverityStyle(
                              gap.severity
                            )}`}
                          >
                            {gap.severity}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {gap.detail}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                          <div className="rounded-lg bg-white border border-slate-200/70 px-2.5 py-2 text-slate-600">
                            <span className="font-semibold text-slate-800 block">
                              Job Requirement
                            </span>
                            {gap.jd_requirement}
                          </div>
                          <div className="rounded-lg bg-white border border-slate-200/70 px-2.5 py-2 text-slate-600">
                            <span className="font-semibold text-slate-800 block">
                              Current Evidence
                            </span>
                            {gap.current_evidence}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Actionable Next Steps */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-2xs space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <CompassIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Actionable Next Steps
                    </h3>
                    <p className="text-xs text-slate-500">
                      Concrete ways to position your strengths and close gaps
                      before applying.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {activeAssessment.actionable_steps.map((step, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-indigo-100 bg-indigo-50/30 p-4 space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 bg-indigo-100/80 px-2 py-0.5 rounded-md">
                          {step.category}
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900">
                          {step.title}
                        </h4>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {step.action}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function JobMatchPage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
          </div>
        }
      >
        <JobMatchContent />
      </Suspense>
    </AuthGuard>
  );
}
