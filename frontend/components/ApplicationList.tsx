"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { ApplicationStatus, JobApplication } from "@/types/api";
import InterviewTrackerModal from "./InterviewTrackerModal";

const ALL_STATUSES: ApplicationStatus[] = [
  "saved",
  "applied",
  "screening",
  "interviewing",
  "offer",
  "rejected",
  "withdrawn",
];

interface Props {
  applications: JobApplication[];
  onRefresh: () => void;
}

export default function ApplicationList({ applications, onRefresh }: Props) {
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all");
  const [selectedApp, setSelectedApp] = useState<JobApplication | null>(null);

  const [companyName, setCompanyName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [location, setLocation] = useState("");
  const [salaryRange, setSalaryRange] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [status, setStatus] = useState<ApplicationStatus>("applied");
  const [submitting, setSubmitting] = useState(false);

  const filtered =
    filter === "all"
      ? applications
      : applications.filter((a) => a.status === filter);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim() || !roleTitle.trim()) return;
    setSubmitting(true);
    try {
      await api.createApplication({
        company_name: companyName.trim(),
        role_title: roleTitle.trim(),
        location: location.trim() || null,
        salary_range: salaryRange.trim() || null,
        job_url: jobUrl.trim() || null,
        status,
      });
      setCompanyName("");
      setRoleTitle("");
      setLocation("");
      setSalaryRange("");
      setJobUrl("");
      setStatus("applied");
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id: number, newStatus: ApplicationStatus) {
    await api.updateApplication(id, { status: newStatus });
    onRefresh();
  }

  async function handleDelete(id: number) {
    if (!confirm("Delete this job application and all its interview rounds?")) {
      return;
    }
    await api.deleteApplication(id);
    onRefresh();
  }

  return (
    <section className="space-y-6">
      {/* Add Job Application Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white border rounded-xl p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-900">
          + Track New Job Application
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="Company Name *"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
            required
          />
          <input
            type="text"
            placeholder="Role Title * (e.g. Senior Backend Engineer)"
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
            required
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
            className="border rounded-lg px-3 py-2 text-sm bg-white capitalize"
          >
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                Status: {s}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Location (e.g. Berlin / Remote)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Salary Range (e.g. €85k - €100k)"
            value={salaryRange}
            onChange={(e) => setSalaryRange(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="url"
            placeholder="Job Posting URL (optional)"
            value={jobUrl}
            onChange={(e) => setJobUrl(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2 rounded-lg disabled:opacity-50"
          >
            {submitting ? "Saving..." : "Save Application"}
          </button>
        </div>
      </form>

      {/* Filter Tabs & Application Table */}
      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="p-4 border-b flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            Job Applications ({filtered.length})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(["all", ...ALL_STATUSES] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition ${
                  filter === s
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No applications match this filter yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                <tr>
                  <th className="px-4 py-3">Company & Role</th>
                  <th className="px-4 py-3">Location / Salary</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {app.company_name}
                      </div>
                      <div className="text-xs text-slate-600">
                        {app.job_url ? (
                          <a
                            href={app.job_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 hover:underline"
                          >
                            {app.role_title} ↗
                          </a>
                        ) : (
                          app.role_title
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{app.location || "—"}</div>
                      <div className="text-slate-400">
                        {app.salary_range || ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={app.status}
                        onChange={(e) =>
                          handleStatusChange(
                            app.id,
                            e.target.value as ApplicationStatus
                          )
                        }
                        className="border rounded-lg px-2.5 py-1 text-xs font-medium bg-white capitalize"
                      >
                        {ALL_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => setSelectedApp(app)}
                        className="bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-3 py-1.5 rounded-lg text-xs font-medium"
                      >
                        Manage Rounds
                      </button>
                      <button
                        onClick={() => handleDelete(app.id)}
                        className="text-rose-600 hover:underline text-xs px-1"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedApp && (
        <InterviewTrackerModal
          application={selectedApp}
          onClose={() => setSelectedApp(null)}
          onUpdated={onRefresh}
        />
      )}
    </section>
  );
}
