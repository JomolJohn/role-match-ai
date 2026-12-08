"use client";

import { useCallback, useEffect, useState } from "react";
import ApplicationList from "@/components/ApplicationList";
import FunnelOverview from "@/components/FunnelOverview";
import { api } from "@/lib/api";
import type { FunnelOverviewData, JobApplication } from "@/types/api";

export default function DashboardPage() {
  const [funnel, setFunnel] = useState<FunnelOverviewData | null>(null);
  const [applications, setApplications] = useState<JobApplication[]>([]);

  const refreshAll = useCallback(async () => {
    const [funnelData, appsData] = await Promise.all([
      api.getFunnelOverview(),
      api.listApplications(),
    ]);
    setFunnel(funnelData);
    setApplications(appsData);
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Application Pipeline
        </h1>
        <p className="text-sm text-slate-500">
          Monitor your job funnel, manage applications, and track interview
          rounds.
        </p>
      </div>

      <FunnelOverview data={funnel} />
      <ApplicationList applications={applications} onRefresh={refreshAll} />
    </div>
  );
}
