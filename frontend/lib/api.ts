import type {
  ApplicationStatus,
  ChangePasswordPayload,
  CoverLetterDraft,
  CoverLetterGeneratePayload,
  CoverLetterRegenerateSectionPayload,
  CoverLetterUpdatePayload,
  CvUploadResponse,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  FunnelOverviewData,
  InterviewQuestion,
  InterviewQuestionCreatePayload,
  InterviewQuestionUpdatePayload,
  InterviewQuestionWithContext,
  InterviewRound,
  JobApplication,
  JobAssessment,
  JobAssessmentCreatePayload,
  JobFetchResponse,
  LoginPayload,
  MasterProfile,
  QuestionCategory,
  RegisterPayload,
  ResetPasswordPayload,
  ResumeGeneratePayload,
  ResumeUpdatePayload,
  RoundOutcome,
  TailoredResume,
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

async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const token = getStoredToken();
  const headers = new Headers();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(`${BASE_URL}${path}`, { headers });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(parseErrorMessage(errText, res.status));
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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

  // Interview Questions & Question Bank
  listRoundQuestions: (applicationId: number, roundId: number) =>
    request<InterviewQuestion[]>(
      `/applications/${applicationId}/rounds/${roundId}/questions`
    ),
  createRoundQuestion: (
    applicationId: number,
    roundId: number,
    data: InterviewQuestionCreatePayload
  ) =>
    request<InterviewQuestion>(
      `/applications/${applicationId}/rounds/${roundId}/questions`,
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    ),
  updateQuestion: (questionId: number, data: InterviewQuestionUpdatePayload) =>
    request<InterviewQuestion>(`/questions/${questionId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  suggestQuestionAnswer: (questionId: number) =>
    request<InterviewQuestion>(`/questions/${questionId}/suggest-answer`, {
      method: "POST",
    }),
  deleteQuestion: (questionId: number) =>
    request<void>(`/questions/${questionId}`, {
      method: "DELETE",
    }),
  listInterviewQuestions: (params?: {
    category?: QuestionCategory;
    round_type?: string;
    q?: string;
  }) => {
    const search = new URLSearchParams();
    if (params?.category) search.set("category", params.category);
    if (params?.round_type?.trim())
      search.set("round_type", params.round_type.trim());
    if (params?.q?.trim()) search.set("q", params.q.trim());
    const qs = search.toString();
    return request<InterviewQuestionWithContext[]>(
      qs ? `/interview-questions?${qs}` : "/interview-questions"
    );
  },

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
  saveAssessmentToApplications: (id: number) =>
    request<JobApplication>(`/assessments/${id}/save-to-applications`, {
      method: "POST",
    }),
  listAssessments: () => request<JobAssessment[]>("/assessments"),
  getAssessment: (id: number) => request<JobAssessment>(`/assessments/${id}`),
  deleteAssessment: (id: number) =>
    request<void>(`/assessments/${id}`, { method: "DELETE" }),

  // Resume Builder
  generateResume: (data: ResumeGeneratePayload) =>
    request<TailoredResume>("/resumes/generate", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  listResumes: () => request<TailoredResume[]>("/resumes"),
  getResume: (id: number) => request<TailoredResume>(`/resumes/${id}`),
  updateResume: (id: number, data: ResumeUpdatePayload) =>
    request<TailoredResume>(`/resumes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteResume: (id: number) =>
    request<void>(`/resumes/${id}`, { method: "DELETE" }),
  exportResume: (id: number, format: "md" | "txt" | "docx") =>
    downloadFile(`/resumes/${id}/export?format=${format}`, `resume.${format}`),

  // Cover Letter Builder
  generateCoverLetter: (data: CoverLetterGeneratePayload) =>
    request<CoverLetterDraft>("/cover-letters/generate", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  regenerateCoverLetterSection: (
    id: number,
    data: CoverLetterRegenerateSectionPayload
  ) =>
    request<CoverLetterDraft>(`/cover-letters/${id}/regenerate-section`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  listCoverLetters: () => request<CoverLetterDraft[]>("/cover-letters"),
  getCoverLetter: (id: number) =>
    request<CoverLetterDraft>(`/cover-letters/${id}`),
  updateCoverLetter: (id: number, data: CoverLetterUpdatePayload) =>
    request<CoverLetterDraft>(`/cover-letters/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteCoverLetter: (id: number) =>
    request<void>(`/cover-letters/${id}`, { method: "DELETE" }),
  exportCoverLetter: (id: number, format: "md" | "txt" | "docx") =>
    downloadFile(
      `/cover-letters/${id}/export?format=${format}`,
      `cover_letter.${format}`
    ),
};
