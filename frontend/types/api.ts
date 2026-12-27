export type ApplicationStatus =
  | "saved"
  | "applied"
  | "screening"
  | "interviewing"
  | "offer"
  | "rejected"
  | "withdrawn";

export type RoundOutcome = "pending" | "passed" | "failed" | "cancelled";

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  headline: string | null;
  phone: string | null;
  location: string | null;
  bio: string | null;
  is_active: boolean;
  is_verified: boolean;
  has_cv_profile: boolean;
  created_at: string;
  updated_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface RegisterPayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface UserUpdatePayload {
  first_name?: string;
  last_name?: string;
  email?: string;
  headline?: string | null;
  phone?: string | null;
  location?: string | null;
  bio?: string | null;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ForgotPasswordResponse {
  message: string;
  dev_reset_token?: string | null;
}

export interface ResetPasswordPayload {
  token: string;
  new_password: string;
}

export interface WorkExperienceEntry {
  role: string;
  company: string;
  period: string;
  bullets: string[];
}

export interface EducationEntry {
  degree: string;
  institution: string;
  period: string;
  details?: string;
}

export interface MasterProfile {
  id?: number;
  user_id?: number | null;
  first_name: string;
  last_name: string;
  headline: string | null;
  email: string;
  phone: string | null;
  location: string | null;
  summary: string | null;
  skills: string[];
  experience_years: number;
  work_experiences?: WorkExperienceEntry[];
  educations?: EducationEntry[];
  resume_text: string | null;
  created_from_cv?: boolean;
  cv_filename?: string | null;
  cv_uploaded_at?: string | null;
  updated_at?: string;
}

export interface CvUploadResponse {
  user: User;
  profile: MasterProfile;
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

export type QuestionCategory =
  | "behavioral"
  | "technical"
  | "system_design"
  | "coding"
  | "role_domain"
  | "culture_fit"
  | "other";

export interface InterviewQuestion {
  id: number;
  round_id: number;
  user_id: number;
  question_text: string;
  category: QuestionCategory | null;
  my_answer_notes: string | null;
  ai_suggested_answer: string | null;
  ai_answer_generated_at: string | null;
  created_at: string;
}

export interface InterviewQuestionWithContext extends InterviewQuestion {
  application_id: number;
  company_name: string;
  role_title: string;
  round_type: string;
  round_number: number;
}

export interface InterviewQuestionCreatePayload {
  question_text: string;
  category?: QuestionCategory | null;
  my_answer_notes?: string | null;
  generate_suggestion?: boolean;
}

export interface InterviewQuestionUpdatePayload {
  question_text?: string;
  category?: QuestionCategory | null;
  my_answer_notes?: string | null;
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

export interface CompetitiveAdvantageItem {
  title: string;
  explanation: string;
  evidence: string;
}

export interface ActualGapItem {
  area: string;
  severity: "critical" | "moderate" | "minor";
  jd_requirement: string;
  current_evidence: string;
  detail: string;
}

export interface ActionableStepItem {
  category: string;
  title: string;
  action: string;
}

export interface JobAssessment {
  id: number;
  user_id: number;
  application_id: number | null;
  company_name: string;
  role_title: string;
  job_url: string | null;
  job_description: string;
  source_type: string;
  cv_filename_snapshot: string | null;
  match_score: number;
  fit_verdict: string;
  overall_summary: string;
  key_expectations: string[];
  matched_skills: string[];
  missing_skills: string[];
  competitive_advantages: CompetitiveAdvantageItem[];
  actual_gaps: ActualGapItem[];
  actionable_steps: ActionableStepItem[];
  analysis_mode: string;
  created_at: string;
}

export interface JobFetchResponse {
  url: string;
  role_title: string | null;
  company_name: string | null;
  job_description: string;
  extraction_source: string;
}

export interface JobAssessmentCreatePayload {
  job_url?: string | null;
  job_description?: string | null;
  role_title?: string | null;
  company_name?: string | null;
  application_id?: number | null;
  override_resume_text?: string | null;
}

export interface TailoredBullet {
  text: string;
  original_text: string;
  is_tailored: boolean;
  rationale: string;
}

export interface TailoredExperience {
  role: string;
  company: string;
  period: string;
  reordered?: boolean;
  bullets: TailoredBullet[];
}

export interface AdjustmentSummaryItem {
  section: string;
  change_type: string;
  description: string;
}

export interface TailoredResume {
  id: number;
  user_id: number;
  assessment_id: number | null;
  application_id: number | null;
  company_name: string;
  role_title: string;
  job_url: string | null;
  job_description: string;
  version_label: string;
  tailored_headline: string;
  tailored_summary: string;
  skills: string[];
  experiences: TailoredExperience[];
  educations: EducationEntry[];
  adjustments_summary: AdjustmentSummaryItem[];
  analysis_mode: string;
  created_at: string;
  updated_at: string;
}

export interface ResumeGeneratePayload {
  assessment_id?: number | null;
  application_id?: number | null;
  job_url?: string | null;
  job_description?: string | null;
  role_title?: string | null;
  company_name?: string | null;
  version_label?: string | null;
  override_resume_text?: string | null;
}

export interface ResumeUpdatePayload {
  version_label?: string;
  tailored_headline?: string;
  tailored_summary?: string;
  skills?: string[];
  experiences?: TailoredExperience[];
  educations?: EducationEntry[];
}

export type CoverLetterTone = "professional" | "concise" | "enthusiastic";
export type CoverLetterLength = "short" | "standard" | "detailed";

export interface CoverLetterDraft {
  id: number;
  user_id: number;
  assessment_id: number | null;
  application_id: number | null;
  company_name: string;
  role_title: string;
  job_url: string | null;
  job_description: string;
  version_label: string;
  tone: CoverLetterTone;
  length: CoverLetterLength;
  focus_points: string[];
  subject_line: string;
  greeting: string;
  opening_paragraph: string;
  body_paragraphs: string[];
  closing_paragraph: string;
  sign_off: string;
  analysis_mode: string;
  created_at: string;
  updated_at: string;
}

export interface CoverLetterGeneratePayload {
  assessment_id?: number | null;
  application_id?: number | null;
  job_url?: string | null;
  job_description?: string | null;
  role_title?: string | null;
  company_name?: string | null;
  tone?: CoverLetterTone;
  length?: CoverLetterLength;
  focus_points?: string[];
  version_label?: string | null;
  override_resume_text?: string | null;
}

export interface CoverLetterUpdatePayload {
  version_label?: string;
  tone?: CoverLetterTone;
  length?: CoverLetterLength;
  focus_points?: string[];
  subject_line?: string;
  greeting?: string;
  opening_paragraph?: string;
  body_paragraphs?: string[];
  closing_paragraph?: string;
  sign_off?: string;
}

export interface CoverLetterRegenerateSectionPayload {
  section: "opening" | "body" | "closing";
  tone?: CoverLetterTone;
  length?: CoverLetterLength;
  focus_points?: string[];
  guidance?: string | null;
}
