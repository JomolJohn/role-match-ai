"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircleIcon,
  BriefcaseIcon,
  MessageSquareIcon,
  SearchIcon,
} from "@/components/Icons";
import QuestionAnswerCard from "@/components/QuestionAnswerCard";
import { AuthGuard } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { QUESTION_CATEGORIES } from "@/lib/questionCategories";
import type {
  InterviewQuestion,
  InterviewQuestionWithContext,
  QuestionCategory,
} from "@/types/api";

function QuestionBankContent() {
  const [questions, setQuestions] = useState<InterviewQuestionWithContext[]>(
    []
  );
  const [allRoundTypes, setAllRoundTypes] = useState<string[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<QuestionCategory | "all">(
    "all"
  );
  const [roundTypeFilter, setRoundTypeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQuestions = useCallback(
    async (
      cat: QuestionCategory | "all",
      rType: string,
      q: string,
      captureRoundTypes = false
    ) => {
      try {
        const items = await api.listInterviewQuestions({
          category: cat === "all" ? undefined : cat,
          round_type: rType === "all" ? undefined : rType,
          q: q.trim() || undefined,
        });
        setQuestions(items);
        if (captureRoundTypes) {
          const types = Array.from(
            new Set(items.map((item) => item.round_type).filter(Boolean))
          ).sort();
          setAllRoundTypes(types);
        }
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load interview question bank"
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      async () => {
        try {
          const isUnfiltered =
            categoryFilter === "all" &&
            roundTypeFilter === "all" &&
            !searchQuery.trim();
          const items = await api.listInterviewQuestions({
            category: categoryFilter === "all" ? undefined : categoryFilter,
            round_type:
              roundTypeFilter === "all" ? undefined : roundTypeFilter,
            q: searchQuery.trim() || undefined,
          });
          if (!active) return;
          setQuestions(items);
          if (isUnfiltered) {
            const types = Array.from(
              new Set(items.map((item) => item.round_type).filter(Boolean))
            ).sort();
            setAllRoundTypes(types);
          }
          setError(null);
        } catch (err) {
          if (active) {
            setError(
              err instanceof Error
                ? err.message
                : "Failed to load interview question bank"
            );
          }
        } finally {
          if (active) setLoading(false);
        }
      },
      searchQuery ? 200 : 0
    );

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [categoryFilter, roundTypeFilter, searchQuery]);

  const stats = useMemo(() => {
    const categoriesCount = new Set(
      questions.map((q) => q.category).filter(Boolean)
    ).size;
    const withSuggestions = questions.filter(
      (q) => Boolean(q.ai_suggested_answer?.trim())
    ).length;
    return {
      total: questions.length,
      categoriesCount,
      withSuggestions,
    };
  }, [questions]);

  function handleQuestionUpdated(updated: InterviewQuestion) {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === updated.id
          ? {
              ...q,
              question_text: updated.question_text,
              category: updated.category,
              my_answer_notes: updated.my_answer_notes,
              ai_suggested_answer: updated.ai_suggested_answer,
              ai_answer_generated_at: updated.ai_answer_generated_at,
            }
          : q
      )
    );
  }

  function handleQuestionDeleted(questionId: number) {
    setQuestions((prev) => prev.filter((q) => q.id !== questionId));
  }

  const hasFilters =
    categoryFilter !== "all" ||
    roundTypeFilter !== "all" ||
    Boolean(searchQuery.trim());

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Interview Question Bank
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Review AI-suggested answers grounded in your CV and job context,
            with your previous answers tucked neatly below.
          </p>
        </div>

        <Link
          href="/interviews"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 shadow-2xs transition self-start"
        >
          <BriefcaseIcon className="w-4 h-4 text-indigo-600" />
          Interview Tracker
        </Link>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            Matching Questions
          </p>
          <p className="text-3xl font-bold text-slate-900 mt-1.5 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            Categories Covered
          </p>
          <p className="text-3xl font-bold text-indigo-600 mt-1.5 tabular-nums">
            {stats.categoriesCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            With AI Suggested Answers
          </p>
          <p className="text-3xl font-bold text-emerald-600 mt-1.5 tabular-nums">
            {stats.withSuggestions}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="w-4.5 h-4.5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              fetchQuestions(categoryFilter, roundTypeFilter, searchQuery, true)
            }
            className="text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search questions, suggested answers, company, role, or round type..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
            />
          </div>

          <select
            value={roundTypeFilter}
            onChange={(e) => setRoundTypeFilter(e.target.value)}
            className="sm:w-56 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          >
            <option value="all">All Round Types</option>
            {allRoundTypes.map((rt) => (
              <option key={rt} value={rt}>
                {rt}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter("all");
                setRoundTypeFilter("all");
                setSearchQuery("");
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2.5 text-xs font-semibold text-slate-700 shrink-0"
            >
              Clear Filters
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
              categoryFilter === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Categories
          </button>
          {QUESTION_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setCategoryFilter(cat.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
                categoryFilter === cat.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Questions List */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 bg-white border border-slate-200/80 rounded-2xl"
            />
          ))}
        </div>
      ) : questions.length === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center space-y-3 shadow-2xs">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <MessageSquareIcon className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">
              {hasFilters
                ? "No questions match your filters"
                : "Your Question Bank is empty"}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {hasFilters
                ? "Try clearing your search or switching category/round filters."
                : "Open any application's interview rounds and log questions asked during your interviews to build your personal prep library."}
            </p>
          </div>
          {!hasFilters && (
            <Link
              href="/applications"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 shadow-sm transition"
            >
              Go to Applications
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((item) => (
            <QuestionAnswerCard
              key={item.id}
              question={item}
              contextLabel={`${item.company_name} · ${item.role_title} · Round ${item.round_number} (${item.round_type})`}
              onUpdated={handleQuestionUpdated}
              onDeleted={handleQuestionDeleted}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function QuestionBankPage() {
  return (
    <AuthGuard>
      <QuestionBankContent />
    </AuthGuard>
  );
}
