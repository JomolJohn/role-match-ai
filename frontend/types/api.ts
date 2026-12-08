export type ApplicationStatus =
  | "saved"
  | "applied"
  | "screening"
  | "interviewing"
  | "offer"
  | "rejected"
  | "withdrawn";

export type RoundOutcome = "pending" | "passed" | "failed" | "cancelled";

export interface MasterProfile {
  id?: number;
  full_name: string;
  headline: string | null;
  email: string;
  phone: string | null;
  location: string | null;
  summary: string | null;
  skills: string[];
  experience_years: number;
  resume_text: string | null;
  updated_at?: string;
}

export interface InterviewRound {
  id: number;
  application_id: number;
  round_number: number;
  round_type: string;
  interviewer_name: string | null;
  scheduled_at: string | null;
  outcome: RoundOutcome;
  feedback_notes: string | null;
  created_at: string;
}

export interface JobApplication {
  id: number;
  company_name: string;
  role_title: string;
  job_url: string | null;
  location: string | null;
  salary_range: string | null;
  job_description: string | null;
  status: ApplicationStatus;
  notes: string | null;
  applied_at: string | null;
  created_at: string;
  updated_at: string;
  rounds?: InterviewRound[];
}

export interface FunnelOverviewData {
  total_applications: number;
  by_status: Record<ApplicationStatus, number>;
  total_interview_rounds: number;
  rounds_by_outcome: Record<RoundOutcome, number>;
  offer_conversion_rate: number;
}