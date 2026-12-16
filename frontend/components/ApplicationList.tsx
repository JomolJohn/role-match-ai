"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { ApplicationStatus, JobApplication } from "@/types/api";
import ApplicationModal from "./ApplicationModal";
import {
  BriefcaseIcon,
  CalendarIcon,
  EditIcon,
  ExternalLinkIcon,
  MailIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  TargetIcon,
  TrashIcon,
  WandIcon,
} from "./Icons";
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

const STATUS_BADGE_CLASSES: Record<ApplicationStatus, string> = {
  saved: "bg-slate-100 text-slate-700 border-slate-200",
  applied: "bg-blue-50 text-blue-700 border-blue-200",
  screening: "bg-indigo-50 text-indigo-700 border-indigo-200",
  interviewing: "bg-amber-50 text-amber-700 border-amber-200",
  offer: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
  withdrawn: "bg-zinc-100 text-zinc-600 border-zinc-200",
};

interface Props {
  applications: JobApplication[];
  filter: ApplicationStatus | "all";
  onFilterChange: (status: ApplicationStatus | "all") => void;
  onRefresh: () => void;
}

export default function ApplicationList({
  applications,
  filter,
  onFilterChange,
  onRefresh,
}: Props) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roundsApp, setRoundsApp] = useState<JobApplication | null>(null);
  const [modalApp, setModalApp] = useState<JobApplication | null | "new">(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: applications.length };
    for (const s of ALL_STATUSES) counts[s] = 0;
    for (const app of applications) {
      counts[app.status] = (counts[app.status] ?? 0) + 1;
    }
    return counts;
  }, [applications]);

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (filter !== "all" && app.status !== filter) return false;
      if (!query) return true;
      return (
        app.company_name.toLowerCase().includes(query) ||
        app.role_title.toLowerCase().includes(query) ||
        (app.location ?? "").toLowerCase().includes(query)
      );
    });
  }, [applications, filter, searchQuery]);

  async function handleStatusChange(id: number, newStatus: ApplicationStatus) {
    setActionError(null);
    try {
      await api.updateApplication(id, { status: newStatus });
      onRefresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update status"
      );
    }
  }

  async function handleDelete(id: number) {
    setActionError(null);
    try {
      await api.deleteApplication(id);
      setConfirmDeleteId(null);
      onRefresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete application"
      );
    }
  }

  return (
    <section className="space-y-4">
      {actionError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </div>
      )}

      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
        {/* Toolbar */}
        <div className="p-5 border-b border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Job Applications
              </h2>
              <p className="text-xs text-slate-500">
                Showing {filtered.length} of {applications.length} tracked{" "}
                {applications.length === 1 ? "role" : "roles"}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 sm:w-64">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search company, role, location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-sm placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                />
              </div>

              <button
                type="button"
                onClick={() => setModalApp("new")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 shadow-sm shadow-indigo-600/20 shrink-0 transition"
              >
                <PlusIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Add Application</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {(["all", ...ALL_STATUSES] as const).map((s) => {
              const active = filter === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onFilterChange(s)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition ${
                    active
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  <span>{s}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-md text-[11px] tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white text-slate-500"
                    }`}
                  >
                    {statusCounts[s] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BriefcaseIcon className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900">
                {applications.length === 0
                  ? "No job applications yet"
                  : "No matching applications"}
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {applications.length === 0
                  ? "Start building your pipeline by adding your first target role."
                  : "Try adjusting your search query or clearing the status filter."}
              </p>
            </div>
            {applications.length === 0 && (
              <button
                type="button"
                onClick={() => setModalApp("new")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 shadow-sm transition"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                Track First Application
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Company & Role</th>
                  <th className="px-5 py-3.5 font-semibold">Details</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold">Interviews</th>
                  <th className="px-5 py-3.5 font-semibold text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((app) => {
                  const roundCount = app.rounds?.length ?? 0;
                  const initial = app.company_name.trim().charAt(0).toUpperCase() || "?";

                  return (
                    <tr
                      key={app.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-slate-100 to-slate-200/70 border border-slate-200/80 text-slate-700 font-bold text-sm flex items-center justify-center shrink-0">
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {app.company_name}
                            </div>
                            <div className="text-xs text-slate-600 flex items-center gap-1.5">
                              {app.job_url ? (
                                <a
                                  href={app.job_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 hover:underline font-medium"
                                >
                                  <span>{app.role_title}</span>
                                  <ExternalLinkIcon className="w-3 h-3" />
                                </a>
                              ) : (
                                <span>{app.role_title}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-xs text-slate-600">
                        <div className="flex flex-col gap-1">
                          {app.location ? (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <MapPinIcon className="w-3.5 h-3.5 text-slate-400" />
                              {app.location}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {app.salary_range && (
                            <span className="inline-flex items-center text-[11px] font-medium text-slate-500">
                              {app.salary_range}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <select
                          value={app.status}
                          onChange={(e) =>
                            handleStatusChange(
                              app.id,
                              e.target.value as ApplicationStatus
                            )
                          }
                          className={`border rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize focus:outline-none ${STATUS_BADGE_CLASSES[app.status]}`}
                        >
                          {ALL_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => setRoundsApp(app)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200/80 bg-indigo-50/70 hover:bg-indigo-100/80 text-indigo-700 px-3 py-1.5 text-xs font-semibold transition"
                        >
                          <CalendarIcon className="w-3.5 h-3.5" />
                          <span>
                            {roundCount}{" "}
                            {roundCount === 1 ? "Round" : "Rounds"}
                          </span>
                        </button>
                      </td>

                      <td className="px-5 py-4 text-right">
                        {confirmDeleteId === app.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDelete(app.id)}
                              className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold px-2.5 py-1.5 transition"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-medium px-2.5 py-1.5 transition"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <Link
                              href={`/match?applicationId=${app.id}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition"
                              title="Assess job fit"
                            >
                              <TargetIcon className="w-4 h-4" />
                            </Link>
                            <Link
                              href={`/resume-builder?applicationId=${app.id}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition"
                              title="Build tailored resume"
                            >
                              <WandIcon className="w-4 h-4" />
                            </Link>
                            <Link
                              href={`/cover-letter?applicationId=${app.id}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                              title="Build cover letter"
                            >
                              <MailIcon className="w-4 h-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => setModalApp(app)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition"
                              title="Edit details"
                            >
                              <EditIcon className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(app.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                              title="Delete application"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalApp && (
        <ApplicationModal
          application={modalApp === "new" ? null : modalApp}
          onClose={() => setModalApp(null)}
          onSaved={onRefresh}
        />
      )}

      {roundsApp && (
        <InterviewTrackerModal
          application={roundsApp}
          onClose={() => setRoundsApp(null)}
          onUpdated={onRefresh}
        />
      )}
    </section>
  );
}
