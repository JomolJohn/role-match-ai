import type { QuestionCategory } from "@/types/api";

export const QUESTION_CATEGORIES: {
  value: QuestionCategory;
  label: string;
  badgeClass: string;
}[] = [
  {
    value: "behavioral",
    label: "Behavioral",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  {
    value: "technical",
    label: "Technical",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    value: "system_design",
    label: "System Design",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
  {
    value: "coding",
    label: "Coding",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "role_domain",
    label: "Role / Domain",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  {
    value: "culture_fit",
    label: "Culture Fit",
    badgeClass: "bg-pink-50 text-pink-700 border-pink-200",
  },
  {
    value: "other",
    label: "Other",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
];

export function getCategoryMeta(category: QuestionCategory | null | undefined) {
  return (
    QUESTION_CATEGORIES.find((c) => c.value === category) ?? {
      value: "other" as QuestionCategory,
      label: "General",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    }
  );
}
