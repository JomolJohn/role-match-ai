"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { QUESTION_CATEGORIES } from "@/lib/questionCategories";
import type {
  InterviewQuestion,
  InterviewRound,
  JobApplication,
  QuestionCategory,
  RoundOutcome,
} from "@/types/api";
import {
  AlertCircleIcon,
  CalendarIcon,
  ChevronDownIcon,
  MessageSquareIcon,
  PlusIcon,
  TrashIcon,
  XIcon,
} from "./Icons";
import QuestionAnswerCard from "./QuestionAnswerCard";

interface Props {
  application: JobApplication;
  onClose: () => void;
  onUpdated: () => void;
}

const OUTCOME_STYLES: Record<RoundOutcome, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  passed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function InterviewTrackerModal({
  application,
  onClose,
  onUpdated,
}: Props) {
  const [rounds, setRounds] = useState<InterviewRound[]>(
    application.rounds ?? []
  );
  const [questionsByRound, setQuestionsByRound] = useState<
    Record<number, InterviewQuestion[]>
  >({});
  const [expandedRoundId, setExpandedRoundId] = useState<number | null>(
    application.rounds?.[0]?.id ?? null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add round state
  const [roundType, setRoundType] = useState("");
  const [interviewerName, setInterviewerName] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [feedbackNotes, setFeedbackNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Add question state (per expanded round)
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newQuestionCategory, setNewQuestionCategory] = useState<
    QuestionCategory | ""
  >("technical");
  const [newAnswerNotes, setNewAnswerNotes] = useState("");
  const [generateSuggestion, setGenerateSuggestion] = useState(true);
  const [addingQuestion, setAddingQuestion] = useState(false);

  const loadQuestionsForRounds = useCallback(
    async (roundList: InterviewRound[]) => {
      if (roundList.length === 0) {
        setQuestionsByRound({});
        return;
      }
      const pairs = await Promise.all(
        roundList.map(async (r) => {
          const items = await api.listRoundQuestions(application.id, r.id);
          return [r.id, items] as const;
        })
      );
      const map: Record<number, InterviewQuestion[]> = {};
      for (const [id, items] of pairs) {
        map[id] = items;
      }
      setQuestionsByRound(map);
    },
    [application.id]
  );

  const fetchRounds = useCallback(async () => {
    try {
      const detail = await api.getApplication(application.id);
      const nextRounds = detail.rounds ?? [];
      setRounds(nextRounds);
      await loadQuestionsForRounds(nextRounds);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load interview rounds"
      );
    } finally {
      setLoading(false);
    }
  }, [application.id, loadQuestionsForRounds]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const detail = await api.getApplication(application.id);
        const nextRounds = detail.rounds ?? [];
        const pairs = await Promise.all(
          nextRounds.map(async (r) => {
            const items = await api.listRoundQuestions(application.id, r.id);
            return [r.id, items] as const;
          })
        );
        if (active) {
          setRounds(nextRounds);
          const map: Record<number, InterviewQuestion[]> = {};
          for (const [id, items] of pairs) {
            map[id] = items;
          }
          setQuestionsByRound(map);
          if (nextRounds.length > 0) {
            setExpandedRoundId((prev) => prev ?? nextRounds[0].id);
          }
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load interview rounds"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [application.id, onClose]);

  async function handleAddRound(e: React.FormEvent) {
    e.preventDefault();
    if (!roundType.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createRound(application.id, {
        round_number: rounds.length + 1,
        round_type: roundType.trim(),
        interviewer_name: interviewerName.trim() || null,
        scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        outcome: "pending",
        feedback_notes: feedbackNotes.trim() || null,
      });
      setRoundType("");
      setInterviewerName("");
      setScheduledAt("");
      setFeedbackNotes("");
      setExpandedRoundId(created.id);
      await fetchRounds();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add round");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOutcomeChange(roundId: number, outcome: RoundOutcome) {
    try {
      await api.updateRound(application.id, roundId, { outcome });
      await fetchRounds();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update outcome");
    }
  }

  async function handleDeleteRound(roundId: number) {
    try {
      await api.deleteRound(application.id, roundId);
      if (expandedRoundId === roundId) setExpandedRoundId(null);
      await fetchRounds();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete round");
    }
  }

  async function handleAddQuestion(roundId: number, e: React.FormEvent) {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    setAddingQuestion(true);
    setError(null);
    try {
      const created = await api.createRoundQuestion(application.id, roundId, {
        question_text: newQuestionText.trim(),
        category: newQuestionCategory || null,
        my_answer_notes: newAnswerNotes.trim() || null,
        generate_suggestion: generateSuggestion,
      });
      setQuestionsByRound((prev) => ({
        ...prev,
        [roundId]: [...(prev[roundId] ?? []), created],
      }));
      setNewQuestionText("");
      setNewAnswerNotes("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save interview question"
      );
    } finally {
      setAddingQuestion(false);
    }
  }

  function handleQuestionUpdated(roundId: number, updated: InterviewQuestion) {
    setQuestionsByRound((prev) => ({
      ...prev,
      [roundId]: (prev[roundId] ?? []).map((item) =>
        item.id === updated.id ? updated : item
      ),
    }));
  }

  function handleQuestionDeleted(roundId: number, questionId: number) {
    setQuestionsByRound((prev) => ({
      ...prev,
      [roundId]: (prev[roundId] ?? []).filter((item) => item.id !== questionId),
    }));
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-7 w-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <CalendarIcon className="w-4 h-4" />
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                {application.company_name} — Interview Rounds & Questions
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {application.role_title}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/question-bank"
              onClick={onClose}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition"
            >
              <MessageSquareIcon className="w-3.5 h-3.5" />
              Question Bank
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              aria-label="Close modal"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-sm text-rose-700">
              <AlertCircleIcon className="w-4.5 h-4.5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Logged Rounds */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Logged Rounds ({rounds.length})
              </h3>
            </div>

            {loading ? (
              <div className="space-y-2">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-16 rounded-xl bg-slate-100 animate-pulse"
                  />
                ))}
              </div>
            ) : rounds.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No interview rounds logged yet
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Add your first HR screen, technical, or system design round
                  below.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {rounds.map((r) => {
                  const roundQuestions = questionsByRound[r.id] ?? [];
                  const isExpanded = expandedRoundId === r.id;

                  return (
                    <li
                      key={r.id}
                      className="border border-slate-200/80 rounded-xl bg-slate-50/40 overflow-hidden"
                    >
                      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center justify-center h-5 px-2 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-semibold">
                              Round {r.round_number}
                            </span>
                            <span className="font-semibold text-slate-900 text-sm">
                              {r.round_type}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedRoundId(isExpanded ? null : r.id)
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 transition"
                            >
                              <MessageSquareIcon className="w-3 h-3 text-indigo-600" />
                              <span>
                                {roundQuestions.length}{" "}
                                {roundQuestions.length === 1
                                  ? "Question"
                                  : "Questions"}
                              </span>
                              <ChevronDownIcon
                                className={`w-3 h-3 transition-transform ${
                                  isExpanded ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          </div>
                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            {r.interviewer_name && (
                              <span>With {r.interviewer_name}</span>
                            )}
                            {r.scheduled_at && (
                              <span>
                                {new Date(r.scheduled_at).toLocaleString(
                                  undefined,
                                  {
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  }
                                )}
                              </span>
                            )}
                          </div>
                          {r.feedback_notes && (
                            <p className="text-xs text-slate-600 bg-white border border-slate-200/70 rounded-lg px-2.5 py-1.5 mt-1.5">
                              {r.feedback_notes}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <select
                            value={r.outcome}
                            onChange={(e) =>
                              handleOutcomeChange(
                                r.id,
                                e.target.value as RoundOutcome
                              )
                            }
                            className={`border rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize focus:outline-none ${OUTCOME_STYLES[r.outcome]}`}
                          >
                            <option value="pending">Pending</option>
                            <option value="passed">Passed</option>
                            <option value="failed">Failed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeleteRound(r.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Delete round"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Round Questions Drawer */}
                      {isExpanded && (
                        <div className="border-t border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
                          <p className="text-xs font-semibold text-slate-700">
                            Questions & Suggested Answers · Round {r.round_number}
                          </p>

                          {roundQuestions.length === 0 ? (
                            <p className="text-xs text-slate-500 bg-white border border-slate-200/70 rounded-xl px-3 py-2.5">
                              No questions logged for this round yet. Log a
                              question below to generate an AI suggested answer
                              grounded in your CV.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              {roundQuestions.map((q) => (
                                <QuestionAnswerCard
                                  key={q.id}
                                  question={q}
                                  compact
                                  onUpdated={(updated) =>
                                    handleQuestionUpdated(r.id, updated)
                                  }
                                  onDeleted={(qId) =>
                                    handleQuestionDeleted(r.id, qId)
                                  }
                                />
                              ))}
                            </div>
                          )}

                          {/* Add Question Form */}
                          <form
                            onSubmit={(e) => handleAddQuestion(r.id, e)}
                            className="pt-3 border-t border-slate-200/70 space-y-2.5"
                          >
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                placeholder="Log a question asked in this round..."
                                value={newQuestionText}
                                onChange={(e) =>
                                  setNewQuestionText(e.target.value)
                                }
                                required
                                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                              />
                              <select
                                value={newQuestionCategory}
                                onChange={(e) =>
                                  setNewQuestionCategory(
                                    e.target.value as QuestionCategory | ""
                                  )
                                }
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                              >
                                <option value="">Category (optional)</option>
                                {QUESTION_CATEGORIES.map((c) => (
                                  <option key={c.value} value={c.value}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                placeholder="Your previous answer / notes (optional)"
                                value={newAnswerNotes}
                                onChange={(e) =>
                                  setNewAnswerNotes(e.target.value)
                                }
                                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                              />
                              <button
                                type="submit"
                                disabled={addingQuestion}
                                className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-1.5 disabled:opacity-60 shrink-0"
                              >
                                <PlusIcon className="w-3.5 h-3.5" />
                                {addingQuestion
                                  ? generateSuggestion
                                    ? "Saving & Generating..."
                                    : "Saving..."
                                  : "Log Question"}
                              </button>
                            </div>
                            <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={generateSuggestion}
                                onChange={(e) =>
                                  setGenerateSuggestion(e.target.checked)
                                }
                                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                              />
                              Auto-generate AI suggested answer grounded in my
                              CV
                            </label>
                          </form>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Add New Round Form */}
          <form
            onSubmit={handleAddRound}
            className="border-t border-slate-100 pt-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              Schedule / Log New Round
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Round Type *
                </label>
                <input
                  type="text"
                  placeholder="e.g. HR Screen, System Design"
                  value={roundType}
                  onChange={(e) => setRoundType(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Interviewer
                </label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={interviewerName}
                  onChange={(e) => setInterviewerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Scheduled Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Notes / Prep Focus
                </label>
                <input
                  type="text"
                  placeholder="Topics to review..."
                  value={feedbackNotes}
                  onChange={(e) => setFeedbackNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 shadow-sm disabled:opacity-60 transition"
              >
                <PlusIcon className="w-4 h-4" />
                {submitting ? "Adding..." : "Add Round"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
