"use client";

import type { ApplicationStatus, FunnelOverviewData } from "@/types/api";
import {
  BriefcaseIcon,
  CalendarIcon,
  CheckCircleIcon,
  LayersIcon,
} from "./Icons";

const STAGES: {
  key: ApplicationStatus;
  label: string;
  barColor: string;
  cardClass: string;
  activeRing: string;
}[] = [
  {
    key: "saved",
    label: "Saved",
    barColor: "bg-slate-400",
    cardClass: "bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100",
    activeRing: "ring-2 ring-slate-500 border-slate-400",
  },
  {
    key: "applied",
    label: "Applied",
    barColor: "bg-blue-500",
    cardClass: "bg-blue-50/70 text-blue-700 border-blue-200/70 hover:bg-blue-50",
    activeRing: "ring-2 ring-blue-500 border-blue-400",
  },
  {
    key: "screening",
    label: "Screening",
    barColor: "bg-indigo-500",
    cardClass: "bg-indigo-50/70 text-indigo-700 border-indigo-200/70 hover:bg-indigo-50",
    activeRing: "ring-2 ring-indigo-500 border-indigo-400",
  },
  {
    key: "interviewing",
    label: "Interviewing",
    barColor: "bg-amber-500",
    cardClass: "bg-amber-50/70 text-amber-700 border-amber-200/70 hover:bg-amber-50",
    activeRing: "ring-2 ring-amber-500 border-amber-400",
  },
  {
    key: "offer",
    label: "Offer",
    barColor: "bg-emerald-500",
    cardClass: "bg-emerald-50/70 text-emerald-700 border-emerald-200/70 hover:bg-emerald-50",
    activeRing: "ring-2 ring-emerald-500 border-emerald-400",
  },
  {
    key: "rejected",
    label: "Rejected",
    barColor: "bg-rose-400",
    cardClass: "bg-rose-50/70 text-rose-700 border-rose-200/70 hover:bg-rose-50",
    activeRing: "ring-2 ring-rose-500 border-rose-400",
  },
  {
    key: "withdrawn",
    label: "Withdrawn",
    barColor: "bg-zinc-400",
    cardClass: "bg-zinc-50 text-zinc-600 border-zinc-200/80 hover:bg-zinc-100",
    activeRing: "ring-2 ring-zinc-500 border-zinc-400",
  },
];

interface Props {
  data: FunnelOverviewData | null;
  activeFilter?: ApplicationStatus | "all";
  onSelectStage?: (status: ApplicationStatus | "all") => void;
}

export default function FunnelOverview({
  data,
  activeFilter = "all",
  onSelectStage,
}: Props) {
  if (!data) {
    return (
      <section className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white border border-slate-200/80 rounded-2xl p-5 h-28 animate-pulse"
            >
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-8 w-14 bg-slate-200 rounded mt-3" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  const activePipelineCount =
    (data.by_status.applied ?? 0) +
    (data.by_status.screening ?? 0) +
    (data.by_status.interviewing ?? 0);
  const inInterviewsCount =
    (data.by_status.screening ?? 0) + (data.by_status.interviewing ?? 0);
  const passedRounds = data.rounds_by_outcome.passed ?? 0;
  const pendingRounds = data.rounds_by_outcome.pending ?? 0;
  const offersCount = data.by_status.offer ?? 0;

  return (
    <section className="space-y-4">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
              Total Applications
            </p>
            <p className="text-3xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {data.total_applications}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {activePipelineCount} active in pipeline
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <BriefcaseIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
              In Progress
            </p>
            <p className="text-3xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {inInterviewsCount}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Screening & interviewing
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <LayersIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
              Interview Rounds
            </p>
            <p className="text-3xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {data.total_interview_rounds}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {passedRounds} passed · {pendingRounds} upcoming
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CalendarIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
              Offer Rate
            </p>
            <p className="text-3xl font-bold text-emerald-600 mt-1.5 tabular-nums">
              {data.offer_conversion_rate}%
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {offersCount} {offersCount === 1 ? "offer" : "offers"} received
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircleIcon className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Funnel Distribution Card */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Application Funnel Breakdown
            </h2>
            <p className="text-xs text-slate-500">
              Click any stage to filter your applications below.
            </p>
          </div>
          {activeFilter !== "all" && onSelectStage && (
            <button
              type="button"
              onClick={() => onSelectStage("all")}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Clear stage filter
            </button>
          )}
        </div>

        {/* Proportional Bar */}
        {data.total_applications > 0 && (
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
            {STAGES.map((stage) => {
              const count = data.by_status[stage.key] ?? 0;
              if (count === 0) return null;
              const pct = (count / data.total_applications) * 100;
              return (
                <div
                  key={stage.key}
                  style={{ width: `${pct}%` }}
                  className={`${stage.barColor} transition-all duration-300`}
                  title={`${stage.label}: ${count}`}
                />
              );
            })}
          </div>
        )}

        {/* Stage Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {STAGES.map((stage) => {
            const count = data.by_status[stage.key] ?? 0;
            const isActive = activeFilter === stage.key;
            return (
              <button
                key={stage.key}
                type="button"
                onClick={() =>
                  onSelectStage?.(isActive ? "all" : stage.key)
                }
                className={`rounded-xl border p-3 text-left transition-all ${
                  stage.cardClass
                } ${isActive ? stage.activeRing : ""}`}
              >
                <div className="text-2xl font-bold tabular-nums">{count}</div>
                <div className="text-xs font-medium mt-0.5 flex items-center gap-1.5">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${stage.barColor}`}
                  />
                  {stage.label}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
