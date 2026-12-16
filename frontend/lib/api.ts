import type {
  ApplicationStatus,
  ChangePasswordPayload,
  CvUploadResponse,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  FunnelOverviewData,
  InterviewRound,
  JobApplication,
  JobAssessment,
  JobAssessmentCreatePayload,
  JobFetchResponse,
  LoginPayload,
  MasterProfile,
  RegisterPayload,
  ResetPasswordPayload,
  RoundOutcome,
  TokenResponse,
  User,
  UserUpdatePayload,
} from "@/types/api";

const BASE_URL = "/api/v1";
export const TOKEN_STORAGE_KEY = "rma_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

function parseErrorMessage(rawText: string, status: number): string {
  if (!rawText) return `Request failed with status ${status}`;
  try {
    const parsed = JSON.parse(rawText);
    if (typeof parsed.detail === "string") {
      return parsed.detail;
    }
    if (Array.isArray(parsed.detail) && parsed.detail.length > 0) {
      const first = parsed.detail[0];
      if (typeof first?.msg === "string") {
        return first.msg.replace(/^Value error,\s*/i, "");
      }
    }
    if (typeof parsed.message === "string") {
      return parsed.message;
    }
  } catch {
    // Plain text response
  }
  return rawText;
}

async function request<T>(
  path: string,
  options?: RequestInit & { skipAuthEvent?: boolean }
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options?.headers);
  if (!(options?.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 401 && !options?.skipAuthEvent && typeof window !== "undefined") {
      clearStoredToken();
      window.dispatchEvent(new CustomEvent("rma:unauthorized"));
    }
    throw new Error(parseErrorMessage(errText, res.status));
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Auth
  register: (data: RegisterPayload) =>
    request<TokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
      skipAuthEvent: true,
    }),
  login: (data: LoginPayload) =>
    request<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
      skipAuthEvent: true,
    }),
  forgotPassword: (data: ForgotPasswordPayload) =>
    request<ForgotPasswordResponse>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(data),
      skipAuthEvent: true,
    }),
  resetPassword: (data: ResetPasswordPayload) =>
    request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(data),
      skipAuthEvent: true,
    }),

  // Users
  getMe: () => request<User>("/users/me"),
  updateMe: (data: UserUpdatePayload) =>
    request<User>("/users/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  changePassword: (data: ChangePasswordPayload) =>
    request<{ message: string }>("/users/me/change-password", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  deleteMe: (password: string) =>
    request<void>("/users/me", {
      method: "DELETE",
      body: JSON.stringify({ password }),
    }),

  // Master Profile & CV
  getProfile: () => request<MasterProfile | null>("/profile"),
  upsertProfile: (data: MasterProfile) =>
    request<MasterProfile>("/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  uploadCv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return request<CvUploadResponse>("/profile/upload-cv", {
      method: "POST",
      body: formData,
    });
  },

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

  // Job Match Assessments
  fetchJobFromUrl: (url: string) =>
    request<JobFetchResponse>("/assessments/fetch-job", {
      method: "POST",
      body: JSON.stringify({ url }),
    }),
  createAssessment: (data: JobAssessmentCreatePayload) =>
    request<JobAssessment>("/assessments", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  listAssessments: () => request<JobAssessment[]>("/assessments"),
  getAssessment: (id: number) => request<JobAssessment>(`/assessments/${id}`),
  deleteAssessment: (id: number) =>
    request<void>(`/assessments/${id}`, { method: "DELETE" }),
};
