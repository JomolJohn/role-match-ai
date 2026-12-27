"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircleIcon,
  CalendarIcon,
  MessageSquareIcon,
  PlusIcon,
} from "@/components/Icons";
import InterviewTrackerModal from "@/components/InterviewTrackerModal";
import { AuthGuard } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type {
  InterviewRound,
  JobApplication,
  RoundOutcome,
} from "@/types/api";

const OUTCOMES: RoundOutcome[] = ["pending", "passed", "failed", "cancelled"];

const OUTCOME_CLASSES: Record<RoundOutcome, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  passed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

interface FlattenedRound {
  application: JobApplication;
  round: InterviewRound;
}

function InterviewsContent() {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [outcomeFilter, setOutcomeFilter] = useState<RoundOutcome | "all">(
    "all"
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<JobApplication | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const data = await api.listApplications();
      setApplications(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load interviews"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const data = await api.listApplications();
        if (active) {
          setApplications(data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load interviews"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const allRounds = useMemo<FlattenedRound[]>(() => {
    const rows: FlattenedRound[] = [];
    for (const app of applications) {
      for (const round of app.rounds ?? []) {
        rows.push({ application: app, round });
      }
    }
    return rows.sort((a, b) => {
      const timeA = a.round.scheduled_at
        ? new Date(a.round.scheduled_at).getTime()
        : Number.MAX_SAFE_INTEGER;
      const timeB = b.round.scheduled_at
        ? new Date(b.round.scheduled_at).getTime()
        : Number.MAX_SAFE_INTEGER;
      return timeA - timeB;
    });
  }, [applications]);

  const filteredRounds = useMemo(() => {
    if (outcomeFilter === "all") return allRounds;
    return allRounds.filter((r) => r.round.outcome === outcomeFilter);
  }, [allRounds, outcomeFilter]);

  async function handleOutcomeChange(
    applicationId: number,
    roundId: number,
    outcome: RoundOutcome
  ) {
    try {
      await api.updateRound(applicationId, roundId, { outcome });
      refreshData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update round outcome"
      );
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Interview Tracker
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Consolidated timeline of all interview rounds across your active
            applications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link
            href="/question-bank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 px-4 py-2 text-sm font-semibold text-indigo-700 shadow-2xs transition"
          >
            <MessageSquareIcon className="w-4 h-4" />
            Question Bank
          </Link>
          <Link
            href="/applications"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 shadow-2xs transition"
          >
            <PlusIcon className="w-4 h-4 text-indigo-600" />
            Manage Applications
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="w-4.5 h-4.5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={refreshData}
            className="text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            All Rounds ({filteredRounds.length})
          </h2>

          <div className="flex flex-wrap gap-1.5">
            {(["all", ...OUTCOMES] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setOutcomeFilter(status)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize transition ${
                  outcomeFilter === status
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-xl" />
            ))}
          </div>
        ) : filteredRounds.length === 0 ? (
          <div className="p-12 text-center space-y-2.5">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <CalendarIcon className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              {allRounds.length === 0
                ? "No interview rounds logged yet"
                : "No rounds match this outcome filter"}
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Open any application in the Applications section to schedule or
              log interview rounds.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredRounds.map(({ application, round }) => (
              <li
                key={round.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
                      Round {round.round_number}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {application.company_name}
                    </span>
                    <span className="text-xs text-slate-500">
                      · {application.role_title}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium text-slate-800">
                      {round.round_type}
                    </span>
                    {round.interviewer_name && (
                      <span>Interviewer: {round.interviewer_name}</span>
                    )}
                    {round.scheduled_at && (
                      <span>
                        {new Date(round.scheduled_at).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>

                  {round.feedback_notes && (
                    <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200/70 rounded-lg px-2.5 py-1.5 mt-1 inline-block">
                      {round.feedback_notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center">
                  <select
                    value={round.outcome}
                    onChange={(e) =>
                      handleOutcomeChange(
                        application.id,
                        round.id,
                        e.target.value as RoundOutcome
                      )
                    }
                    className={`border rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize focus:outline-none ${OUTCOME_CLASSES[round.outcome]}`}
                  >
                    {OUTCOMES.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSelectedApp(application)}
                    className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                  >
                    Manage
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selectedApp && (
        <InterviewTrackerModal
          application={selectedApp}
          onClose={() => setSelectedApp(null)}
          onUpdated={refreshData}
        />
      )}
    </div>
  );
}

export default function InterviewsPage() {
  return (
    <AuthGuard>
      <InterviewsContent />
    </AuthGuard>
  );
}
