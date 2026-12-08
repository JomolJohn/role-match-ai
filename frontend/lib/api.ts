import type {
  ApplicationStatus,
  FunnelOverviewData,
  InterviewRound,
  JobApplication,
  MasterProfile,
  RoundOutcome,
} from "@/types/api";

const BASE_URL = "/api/v1";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Request failed with status ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Master Profile
  getProfile: () => request<MasterProfile | null>("/profile"),
  upsertProfile: (data: MasterProfile) =>
    request<MasterProfile>("/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  // Job Applications
  listApplications: (status?: ApplicationStatus) =>
    request<JobApplication[]>(
      status ? `/applications?status=${status}` : "/applications"
    ),
  getApplication: (id: number) =>
    request<JobApplication>(`/applications/${id}`),
  createApplication: (data: Partial<JobApplication>) =>
    request<JobApplication>("/applications", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateApplication: (id: number, data: Partial<JobApplication>) =>
    request<JobApplication>(`/applications/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteApplication: (id: number) =>
    request<void>(`/applications/${id}`, { method: "DELETE" }),

  // Interview Rounds
  createRound: (
    applicationId: number,
    data: {
      round_number: number;
      round_type: string;
      interviewer_name?: string | null;
      scheduled_at?: string | null;
      outcome?: RoundOutcome;
      feedback_notes?: string | null;
    }
  ) =>
    request<InterviewRound>(`/applications/${applicationId}/rounds`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateRound: (
    applicationId: number,
    roundId: number,
    data: Partial<InterviewRound>
  ) =>
    request<InterviewRound>(
      `/applications/${applicationId}/rounds/${roundId}`,
      {
        method: "PATCH",
        body: JSON.stringify(data),
      }
    ),
  deleteRound: (applicationId: number, roundId: number) =>
    request<void>(`/applications/${applicationId}/rounds/${roundId}`, {
      method: "DELETE",
    }),

  // Funnel Overview
  getFunnelOverview: () => request<FunnelOverviewData>("/funnel/overview"),
};