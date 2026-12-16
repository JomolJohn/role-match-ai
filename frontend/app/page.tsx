"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ApplicationModal from "@/components/ApplicationModal";
import FunnelOverview from "@/components/FunnelOverview";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarIcon,
  CheckCircleIcon,
  FileTextIcon,
  PlusIcon,
  TargetIcon,
  XIcon,
} from "@/components/Icons";
import InterviewTrackerModal from "@/components/InterviewTrackerModal";
import { AuthGuard, useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type {
  ApplicationStatus,
  FunnelOverviewData,
  JobApplication,
} from "@/types/api";

const STATUS_PILL_CLASSES: Record<ApplicationStatus, string> = {
  saved: "bg-slate-100 text-slate-700",
  applied: "bg-blue-50 text-blue-700",
  screening: "bg-indigo-50 text-indigo-700",
  interviewing: "bg-amber-50 text-amber-700",
  offer: "bg-emerald-50 text-emerald-700",
  rejected: "bg-rose-50 text-rose-700",
  withdrawn: "bg-zinc-100 text-zinc-600",
};

function DashboardContent() {
  const { user } = useAuth();
  const [funnel, setFunnel] = useState<FunnelOverviewData | null>(null);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [stageFilter, setStageFilter] = useState<ApplicationStatus | "all">(
    "all"
  );
  const [error, setError] = useState<string | null>(null);
  const [cvWelcome, setCvWelcome] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [roundsApp, setRoundsApp] = useState<JobApplication | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      const [funnelData, appsData] = await Promise.all([
        api.getFunnelOverview(),
        api.listApplications(),
      ]);
      setFunnel(funnelData);
      setApplications(appsData);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard data"
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      if (
        typeof window !== "undefined" &&
        sessionStorage.getItem("rma_cv_welcome") === "1"
      ) {
        sessionStorage.removeItem("rma_cv_welcome");
        if (active) setCvWelcome(true);
      }

      try {
        const [funnelData, appsData] = await Promise.all([
          api.getFunnelOverview(),
          api.listApplications(),
        ]);
        if (active) {
          setFunnel(funnelData);
          setApplications(appsData);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load dashboard data"
          );
        }
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const visibleApplications = useMemo(() => {
    const list =
      stageFilter === "all"
        ? applications
        : applications.filter((a) => a.status === stageFilter);
    return list.slice(0, 5);
  }, [applications, stageFilter]);

  const upcomingRounds = useMemo(() => {
    const items: {
      app: JobApplication;
      roundId: number;
      roundNumber: number;
      roundType: string;
      interviewer: string | null;
      scheduledAt: string | null;
    }[] = [];

    for (const app of applications) {
      for (const r of app.rounds ?? []) {
        if (r.outcome === "pending") {
          items.push({
            app,
            roundId: r.id,
            roundNumber: r.round_number,
            roundType: r.round_type,
            interviewer: r.interviewer_name,
            scheduledAt: r.scheduled_at,
          });
        }
      }
    }
    return items.slice(0, 5);
  }, [applications]);

  const firstName = user?.first_name ?? "there";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Your application funnel, upcoming interviews, and profile readiness at
            a glance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
          <Link
            href="/match"
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/80 px-3.5 py-2 text-sm font-semibold text-indigo-700 shadow-2xs transition"
          >
            <TargetIcon className="w-4 h-4 text-indigo-600" />
            Assess Job Fit
          </Link>
          <Link
            href="/profile"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition"
          >
            <FileTextIcon className="w-4 h-4 text-indigo-600" />
            Master Profile
          </Link>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 shadow-sm shadow-indigo-600/20 transition"
          >
            <PlusIcon className="w-4 h-4" />
            Add Application
          </button>
        </div>
      </div>

      {/* Welcome Banner after CV Onboarding */}
      {cvWelcome && (
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3.5 text-sm text-emerald-800">
          <div className="flex items-center gap-2.5">
            <CheckCircleIcon className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              Your CV was parsed and your{" "}
              <Link
                href="/profile"
                className="font-semibold underline underline-offset-2"
              >
                Master Profile
              </Link>{" "}
              has been automatically populated!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCvWelcome(false)}
            className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-100"
            aria-label="Dismiss welcome message"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="w-4.5 h-4.5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            className="text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Funnel KPIs & Breakdown */}
      <FunnelOverview
        data={funnel}
        activeFilter={stageFilter}
        onSelectStage={setStageFilter}
      />

      {/* Two-Column Overview Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent / Filtered Applications */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BriefcaseIcon className="w-4.5 h-4.5 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                {stageFilter === "all"
                  ? "Recent Applications"
                  : `Applications · ${stageFilter}`}
              </h2>
            </div>
            <Link
              href="/applications"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>

          {visibleApplications.length === 0 ? (
            <div className="p-8 text-center space-y-2.5">
              <p className="text-sm font-medium text-slate-700">
                {applications.length === 0
                  ? "No applications tracked yet"
                  : "No applications in this stage"}
              </p>
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-3.5 py-2 transition"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                Add Application
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {visibleApplications.map((app) => (
                <li
                  key={app.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {app.company_name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {app.role_title}
                      {app.location ? ` · ${app.location}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize ${STATUS_PILL_CLASSES[app.status]}`}
                    >
                      {app.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRoundsApp(app)}
                      className="text-xs font-medium text-indigo-600 hover:underline px-1.5"
                    >
                      {app.rounds?.length ?? 0} rounds
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Upcoming Interviews */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4.5 h-4.5 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Pending Interview Rounds
              </h2>
            </div>
            <Link
              href="/interviews"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              All rounds
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcomingRounds.length === 0 ? (
            <div className="p-8 text-center space-y-1">
              <p className="text-sm font-medium text-slate-700">
                No pending rounds
              </p>
              <p className="text-xs text-slate-500">
                Log interview rounds from any application to track schedules and
                prep focus.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingRounds.map((item) => (
                <li
                  key={item.roundId}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.app.company_name} · Round {item.roundNumber}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {item.roundType}
                      {item.scheduledAt
                        ? ` · ${new Date(item.scheduledAt).toLocaleDateString(
                            undefined,
                            { month: "short", day: "numeric" }
                          )}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoundsApp(item.app)}
                    className="rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 text-[11px] font-semibold px-2.5 py-1 shrink-0 transition"
                  >
                    Open
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {addModalOpen && (
        <ApplicationModal
          onClose={() => setAddModalOpen(false)}
          onSaved={refreshAll}
        />
      )}

      {roundsApp && (
        <InterviewTrackerModal
          application={roundsApp}
          onClose={() => setRoundsApp(null)}
          onUpdated={refreshAll}
        />
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
