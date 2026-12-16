"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type { CvUploadResponse, MasterProfile } from "@/types/api";
import CvUploadDropzone from "./CvUploadDropzone";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  FileCheckIcon,
  FileTextIcon,
  PlusIcon,
  RefreshCwIcon,
  UserIcon,
} from "./Icons";

export default function MasterProfileForm() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState<MasterProfile>({
    first_name: user?.first_name ?? "",
    last_name: user?.last_name ?? "",
    headline: user?.headline ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    location: user?.location ?? "",
    summary: "",
    skills: [],
    experience_years: 0,
    work_experiences: [],
    educations: [],
    resume_text: "",
  });
  const [skillInput, setSkillInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showReupload, setShowReupload] = useState(false);
  const [cvUpdatedBanner, setCvUpdatedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const data = await api.getProfile();
        if (active && data) {
          setForm({
            ...data,
            skills: data.skills ?? [],
            work_experiences: data.work_experiences ?? [],
            educations: data.educations ?? [],
          });
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load Master Profile"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const completeness = useMemo(() => {
    const checks = [
      Boolean(form.first_name.trim()),
      Boolean(form.last_name.trim()),
      Boolean(form.email.trim()),
      Boolean(form.headline?.trim()),
      Boolean(form.location?.trim()),
      Boolean(form.summary?.trim()),
      form.skills.length > 0,
      form.experience_years > 0,
      Boolean(form.resume_text?.trim()),
    ];
    const passed = checks.filter(Boolean).length;
    return Math.round((passed / checks.length) * 100);
  }, [form]);

  const wordCount = useMemo(() => {
    const text = (form.resume_text ?? "").trim();
    if (!text) return 0;
    return text.split(/\s+/).length;
  }, [form.resume_text]);

  function syncFromAccount() {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      first_name: user.first_name || prev.first_name,
      last_name: user.last_name || prev.last_name,
      email: user.email || prev.email,
      headline: user.headline ?? prev.headline,
      phone: user.phone ?? prev.phone,
      location: user.location ?? prev.location,
    }));
  }

  function handleCvReuploaded(res: CvUploadResponse) {
    setUser(res.user);
    setForm({
      ...res.profile,
      skills: res.profile.skills ?? [],
      work_experiences: res.profile.work_experiences ?? [],
      educations: res.profile.educations ?? [],
    });
    setShowReupload(false);
    setCvUpdatedBanner(true);
    setTimeout(() => setCvUpdatedBanner(false), 4500);
  }

  function addSkill() {
    const trimmed = skillInput.trim();
    if (!trimmed || form.skills.includes(trimmed)) return;
    setForm({ ...form, skills: [...form.skills, trimmed] });
    setSkillInput("");
  }

  function removeSkill(skill: string) {
    setForm({ ...form, skills: form.skills.filter((s) => s !== skill) });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMessage(false);
    try {
      const cleanedForm: MasterProfile = {
        ...form,
        work_experiences: (form.work_experiences ?? [])
          .filter((e) => e.role.trim() || e.company.trim() || e.bullets.some((b) => b.trim()))
          .map((e) => ({
            ...e,
            bullets: e.bullets.map((b) => b.trim()).filter(Boolean),
          })),
        educations: (form.educations ?? []).filter(
          (ed) => ed.degree.trim() || ed.institution.trim()
        ),
      };
      const updated = await api.upsertProfile(cleanedForm);
      setForm({
        ...updated,
        skills: updated.skills ?? [],
        work_experiences: updated.work_experiences ?? [],
        educations: updated.educations ?? [],
      });
      setSavedMessage(true);
      setTimeout(() => setSavedMessage(false), 3500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save Master Profile"
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-2xl p-8 space-y-4 animate-pulse">
        <div className="h-6 w-48 bg-slate-200 rounded" />
        <div className="h-4 w-80 bg-slate-100 rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-11 bg-slate-100 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Completeness */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Master Resume Profile
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Your baseline candidate profile, core skills, and resume text used
            for role matching.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start">
          {user && (
            <button
              type="button"
              onClick={syncFromAccount}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition"
            >
              <UserIcon className="w-3.5 h-3.5 text-indigo-600" />
              Sync from Account
            </button>
          )}
          <Link
            href="/account"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition"
          >
            Account Settings
          </Link>
        </div>
      </div>

      {/* CV Status & Re-upload Card */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <FileCheckIcon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {form.cv_filename
                  ? `Source CV: ${form.cv_filename}`
                  : "CV Source Document"}
              </p>
              <p className="text-xs text-slate-500">
                {form.cv_uploaded_at
                  ? `Parsed on ${new Date(form.cv_uploaded_at).toLocaleDateString(
                      undefined,
                      { year: "numeric", month: "short", day: "numeric" }
                    )}`
                  : "Upload a new CV anytime to re-parse and refresh your profile."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowReupload((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/80 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition self-start sm:self-center"
          >
            <RefreshCwIcon className="w-3.5 h-3.5" />
            {showReupload ? "Cancel Re-upload" : "Re-upload / Update CV"}
          </button>
        </div>

        {cvUpdatedBanner && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
            <CheckCircleIcon className="w-4 h-4 shrink-0" />
            <span>CV parsed and Master Profile updated!</span>
          </div>
        )}

        {showReupload && (
          <div className="pt-2 border-t border-slate-100">
            <CvUploadDropzone
              compact
              buttonLabel="Parse & Update Profile"
              onSuccess={handleCvReuploaded}
            />
          </div>
        )}
      </div>

      {/* Completeness Bar Card */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-slate-700 flex items-center gap-2">
            <FileTextIcon className="w-4 h-4 text-indigo-600" />
            Profile Completeness
          </span>
          <span
            className={
              completeness >= 80 ? "text-emerald-600" : "text-indigo-600"
            }
          >
            {completeness}% complete
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            style={{ width: `${completeness}%` }}
            className={`h-full rounded-full transition-all duration-300 ${
              completeness >= 80 ? "bg-emerald-500" : "bg-indigo-600"
            }`}
          />
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-2xs space-y-6"
      >
        {error && (
          <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            <AlertCircleIcon className="w-4.5 h-4.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {savedMessage && (
          <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
            <CheckCircleIcon className="w-4.5 h-4.5 shrink-0" />
            <span>Master Profile saved successfully!</span>
          </div>
        )}

        {/* Candidate Contact Details */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Candidate Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                First Name *
              </label>
              <input
                type="text"
                value={form.first_name}
                onChange={(e) =>
                  setForm({ ...form, first_name: e.target.value })
                }
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Last Name *
              </label>
              <input
                type="text"
                value={form.last_name}
                onChange={(e) =>
                  setForm({ ...form, last_name: e.target.value })
                }
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Professional Headline
              </label>
              <input
                type="text"
                placeholder="e.g. Full-Stack Python & Next.js Engineer"
                value={form.headline ?? ""}
                onChange={(e) =>
                  setForm({ ...form, headline: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Resume Email *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Phone
              </label>
              <input
                type="text"
                value={form.phone ?? ""}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Location
              </label>
              <input
                type="text"
                placeholder="e.g. Dresden, Germany"
                value={form.location ?? ""}
                onChange={(e) =>
                  setForm({ ...form, location: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Years of Experience
              </label>
              <input
                type="number"
                min={0}
                value={form.experience_years}
                onChange={(e) =>
                  setForm({
                    ...form,
                    experience_years: Number(e.target.value) || 0,
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Core Skills */}
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Core Skills ({form.skills.length})
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Add a skill (e.g. FastAPI, Docker, PostgreSQL)"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill();
                }
              }}
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={addSkill}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-4 py-2.5 transition"
            >
              <PlusIcon className="w-4 h-4" />
              Add
            </button>
          </div>

          {form.skills.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {form.skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200/70 text-indigo-700 text-xs font-semibold px-3 py-1"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    className="text-indigo-400 hover:text-indigo-700 font-bold leading-none"
                    aria-label={`Remove ${skill}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Summary & Resume */}
        <div className="space-y-4 border-t border-slate-100 pt-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Executive Summary
            </label>
            <textarea
              rows={3}
              placeholder="Concise 2-4 sentence overview of your strengths and background..."
              value={form.summary ?? ""}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Master Resume Text (Plain Text / Markdown)
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {wordCount} words
              </span>
            </div>
            <textarea
              rows={9}
              placeholder="Paste your full resume text here..."
              value={form.resume_text ?? ""}
              onChange={(e) =>
                setForm({ ...form, resume_text: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Structured Work Experience & Education Extracted from CV */}
        <div className="space-y-5 border-t border-slate-100 pt-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Structured Work Experience ({(form.work_experiences ?? []).length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Used by the Resume & Cover Letter Builders for grounded tailoring.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  work_experiences: [
                    ...(form.work_experiences ?? []),
                    { role: "", company: "", period: "", bullets: [""] },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              Add Role
            </button>
          </div>

          {(form.work_experiences ?? []).length > 0 && (
            <div className="space-y-3">
              {(form.work_experiences ?? []).map((exp, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      placeholder="Role / Title"
                      value={exp.role}
                      onChange={(e) => {
                        const next = [...(form.work_experiences ?? [])];
                        next[idx] = { ...exp, role: e.target.value };
                        setForm({ ...form, work_experiences: next });
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium"
                    />
                    <input
                      type="text"
                      placeholder="Company"
                      value={exp.company}
                      onChange={(e) => {
                        const next = [...(form.work_experiences ?? [])];
                        next[idx] = { ...exp, company: e.target.value };
                        setForm({ ...form, work_experiences: next });
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Period (e.g. 2021 - Present)"
                        value={exp.period}
                        onChange={(e) => {
                          const next = [...(form.work_experiences ?? [])];
                          next[idx] = { ...exp, period: e.target.value };
                          setForm({ ...form, work_experiences: next });
                        }}
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = (form.work_experiences ?? []).filter(
                            (_, i) => i !== idx
                          );
                          setForm({ ...form, work_experiences: next });
                        }}
                        className="text-xs text-rose-600 hover:underline px-1.5"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="One achievement bullet per line..."
                    value={(exp.bullets ?? []).join("\n")}
                    onChange={(e) => {
                      const next = [...(form.work_experiences ?? [])];
                      next[idx] = {
                        ...exp,
                        bullets: e.target.value.split("\n"),
                      };
                      setForm({ ...form, work_experiences: next });
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Education ({(form.educations ?? []).length})
            </h2>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  educations: [
                    ...(form.educations ?? []),
                    { degree: "", institution: "", period: "", details: "" },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              Add Education
            </button>
          </div>

          {(form.educations ?? []).length > 0 && (
            <div className="space-y-2.5">
              {(form.educations ?? []).map((edu, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3"
                >
                  <input
                    type="text"
                    placeholder="Degree / Program"
                    value={edu.degree}
                    onChange={(e) => {
                      const next = [...(form.educations ?? [])];
                      next[idx] = { ...edu, degree: e.target.value };
                      setForm({ ...form, educations: next });
                    }}
                    className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Institution"
                    value={edu.institution}
                    onChange={(e) => {
                      const next = [...(form.educations ?? [])];
                      next[idx] = { ...edu, institution: e.target.value };
                      setForm({ ...form, educations: next });
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Period"
                      value={edu.period}
                      onChange={(e) => {
                        const next = [...(form.educations ?? [])];
                        next[idx] = { ...edu, period: e.target.value };
                        setForm({ ...form, educations: next });
                      }}
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = (form.educations ?? []).filter(
                          (_, i) => i !== idx
                        );
                        setForm({ ...form, educations: next });
                      }}
                      className="text-xs text-rose-600 hover:underline px-1"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-6 py-2.5 shadow-sm shadow-indigo-600/20 disabled:opacity-60 transition"
          >
            {saving ? "Saving..." : "Save Master Profile"}
          </button>
        </div>
      </form>
    </div>
  );
}
