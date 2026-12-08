"use client";

import type { ApplicationStatus, FunnelOverviewData } from "@/types/api";

const STAGES: { key: ApplicationStatus; label: string; color: string }[] = [
  { key: "saved", label: "Saved", color: "bg-slate-100 text-slate-700" },
  { key: "applied", label: "Applied", color: "bg-blue-50 text-blue-700" },
  { key: "screening", label: "Screening", color: "bg-indigo-50 text-indigo-700" },
  { key: "interviewing", label: "Interviewing", color: "bg-amber-50 text-amber-700" },
  { key: "offer", label: "Offer", color: "bg-emerald-50 text-emerald-700" },
  { key: "rejected", label: "Rejected", color: "bg-rose-50 text-rose-700" },
];

export default function FunnelOverview({ data }: { data: FunnelOverviewData | null }) {
  if (!data) {
    return (
      <div className="bg-white border rounded-xl p-6 text-sm text-slate-500">
        Loading funnel metrics...
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            Total Applications
          </p>
          <p className="text-3xl font-bold text-slate-900 mt-1">
            {data.total_applications}
          </p>
        </div>

        <div className="bg-white border rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            Interview Rounds Logged
          </p>
          <p className="text-3xl font-bold text-slate-900 mt-1">
            {data.total_interview_rounds}
          </p>
        </div>

        <div className="bg-white border rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            Offer Conversion Rate
          </p>
          <p className="text-3xl font-bold text-emerald-600 mt-1">
            {data.offer_conversion_rate}%
          </p>
        </div>
      </div>

      <div className="bg-white border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">
          Application Funnel Breakdown
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          {STAGES.map((stage) => (
            <div
              key={stage.key}
              className={`rounded-lg p-3 text-center ${stage.color}`}
            >
              <div className="text-2xl font-bold">
                {data.by_status[stage.key] ?? 0}
              </div>
              <div className="text-xs font-medium mt-0.5">{stage.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}