"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { MasterProfile } from "@/types/api";

export default function MasterProfileForm() {
  const [form, setForm] = useState<MasterProfile>({
    full_name: "",
    headline: "",
    email: "",
    phone: "",
    location: "",
    summary: "",
    skills: [],
    experience_years: 0,
    resume_text: "",
  });
  const [skillInput, setSkillInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState(false);

  useEffect(() => {
    api
      .getProfile()
      .then((data) => {
        if (data) setForm(data);
      })
      .finally(() => setLoading(false));
  }, []);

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
    setSavedMessage(false);
    try {
      const updated = await api.upsertProfile(form);
      setForm(updated);
      setSavedMessage(true);
      setTimeout(() => setSavedMessage(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-white border rounded-xl p-6 text-sm text-slate-500">
        Loading Master Profile...
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border rounded-xl p-6 space-y-5"
    >
      <div className="border-b pb-4">
        <h1 className="text-xl font-bold text-slate-900">Master Profile</h1>
        <p className="text-sm text-slate-500">
          Your baseline candidate profile, core skills, and master resume text
          used across Role Match AI.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Full Name *
          </label>
          <input
            type="text"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="w-full border rounded-lg px-3 py-2 text-sm"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Professional Headline
          </label>
          <input
            type="text"
            placeholder="e.g. Full-Stack Python & Next.js Engineer"
            value={form.headline ?? ""}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Email *
          </label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full border rounded-lg px-3 py-2 text-sm"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Phone
          </label>
          <input
            type="text"
            value={form.phone ?? ""}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Location
          </label>
          <input
            type="text"
            placeholder="e.g. Dresden, Germany"
            value={form.location ?? ""}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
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
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Skills Tag Input */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Core Skills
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
            className="flex-1 border rounded-lg px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={addSkill}
            className="bg-slate-800 text-white text-sm px-4 py-2 rounded-lg hover:bg-slate-900"
          >
            Add
          </button>
        </div>

        {form.skills.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {form.skills.map((skill) => (
              <span
                key={skill}
                className="bg-blue-50 text-blue-700 text-xs font-medium px-3 py-1 rounded-full flex items-center gap-1.5"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  className="text-blue-400 hover:text-blue-700 font-bold"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Executive Summary
        </label>
        <textarea
          rows={3}
          value={form.summary ?? ""}
          onChange={(e) => setForm({ ...form, summary: e.target.value })}
          className="w-full border rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Master Resume Text (Plain Text / Markdown)
        </label>
        <textarea
          rows={8}
          placeholder="Paste your full resume text here..."
          value={form.resume_text ?? ""}
          onChange={(e) => setForm({ ...form, resume_text: e.target.value })}
          className="w-full border rounded-lg px-3 py-2 text-sm font-mono"
        />
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        {savedMessage && (
          <span className="text-sm text-emerald-600 font-medium">
            ✓ Master Profile saved!
          </span>
        )}
        <button
          type="submit"
          disabled={saving}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-6 py-2.5 rounded-lg disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Master Profile"}
        </button>
      </div>
    </form>
  );
}
