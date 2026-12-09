"use client";

import { useCallback, useEffect, useState } from "react";
import ApplicationList from "@/components/ApplicationList";
import { AlertCircleIcon } from "@/components/Icons";
import { AuthGuard } from "@/context/AuthContext";
import { api } from "@/lib/api";
import type { ApplicationStatus, JobApplication } from "@/types/api";

function ApplicationsContent() {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshApplications = useCallback(async () => {
    try {
      const data = await api.listApplications();
      setApplications(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load applications"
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
            err instanceof Error ? err.message : "Failed to load applications"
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Job Applications
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Search, filter, update statuses, and manage interview rounds for all
          your tracked roles.
        </p>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="w-4.5 h-4.5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={refreshApplications}
            className="text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-8 space-y-4 animate-pulse">
          <div className="h-5 w-48 bg-slate-200 rounded" />
          <div className="h-32 bg-slate-100 rounded-xl" />
        </div>
      ) : (
        <ApplicationList
          applications={applications}
          filter={filter}
          onFilterChange={setFilter}
          onRefresh={refreshApplications}
        />
      )}
    </div>
  );
}

export default function ApplicationsPage() {
  return (
    <AuthGuard>
      <ApplicationsContent />
    </AuthGuard>
  );
}
