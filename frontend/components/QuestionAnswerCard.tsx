"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import {
  getCategoryMeta,
  QUESTION_CATEGORIES,
} from "@/lib/questionCategories";
import type {
  InterviewQuestion,
  InterviewQuestionWithContext,
  QuestionCategory,
} from "@/types/api";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  CopyIcon,
  EditIcon,
  RefreshCwIcon,
  SparklesIcon,
  TrashIcon,
} from "./Icons";

interface Props {
  question: InterviewQuestion | InterviewQuestionWithContext;
  contextLabel?: string;
  compact?: boolean;
  onUpdated: (updated: InterviewQuestion) => void;
  onDeleted: (questionId: number) => void;
}

export default function QuestionAnswerCard({
  question,
  contextLabel,
  compact = false,
  onUpdated,
  onDeleted,
}: Props) {
  const [generating, setGenerating] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showPreviousAnswer, setShowPreviousAnswer] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(question.question_text);
  const [editCategory, setEditCategory] = useState<QuestionCategory | "">(
    question.category ?? ""
  );
  const [editNotes, setEditNotes] = useState(question.my_answer_notes ?? "");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const catMeta = getCategoryMeta(question.category);

  async function handleSuggestAnswer() {
    setGenerating(true);
    setSuggestError(null);
    try {
      const updated = await api.suggestQuestionAnswer(question.id);
      onUpdated(updated);
    } catch (err) {
      setSuggestError(
        err instanceof Error
          ? err.message
          : "Failed to generate suggested answer"
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopySuggested() {
    if (!question.ai_suggested_answer) return;
    await navigator.clipboard.writeText(question.ai_suggested_answer);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function openEdit() {
    setEditText(question.question_text);
    setEditCategory(question.category ?? "");
    setEditNotes(question.my_answer_notes ?? "");
    setEditError(null);
    setIsEditing(true);
  }

  async function handleSaveEdit() {
    if (!editText.trim()) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const updated = await api.updateQuestion(question.id, {
        question_text: editText.trim(),
        category: editCategory || null,
        my_answer_notes: editNotes.trim() || null,
      });
      onUpdated(updated);
      setIsEditing(false);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Failed to update question"
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete() {
    try {
      await api.deleteQuestion(question.id);
      onDeleted(question.id);
    } catch (err) {
      setSuggestError(
        err instanceof Error ? err.message : "Failed to delete question"
      );
    }
  }

  if (isEditing) {
    return (
      <div
        className={`rounded-2xl border border-indigo-200 bg-white ${
          compact ? "p-3.5" : "p-5"
        } space-y-3 shadow-2xs`}
      >
        {editError && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            <AlertCircleIcon className="w-4 h-4 shrink-0" />
            <span>{editError}</span>
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            placeholder="Interview question..."
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <select
            value={editCategory}
            onChange={(e) =>
              setEditCategory(e.target.value as QuestionCategory | "")
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">No category</option>
            {QUESTION_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Your previous answer / notes
          </label>
          <textarea
            rows={3}
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="What you answered or want the AI suggestion to improve upon..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={savingEdit}
            onClick={handleSaveEdit}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 text-xs font-semibold disabled:opacity-60"
          >
            <CheckCircleIcon className="w-3.5 h-3.5" />
            {savingEdit ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white ${
        compact ? "p-4 space-y-3" : "p-5 sm:p-6 space-y-4"
      } shadow-2xs`}
    >
      {/* Question Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {question.category && (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${catMeta.badgeClass}`}
              >
                {catMeta.label}
              </span>
            )}
            {contextLabel && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium">
                {contextLabel}
              </span>
            )}
            <span className="text-[11px] text-slate-400">
              {new Date(question.created_at).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>

          <h3
            className={`${
              compact ? "text-sm" : "text-base sm:text-lg"
            } font-bold text-slate-900 leading-snug`}
          >
            {question.question_text}
          </h3>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={openEdit}
            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
            title="Edit question or previous answer"
          >
            <EditIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
            title="Delete question"
          >
            <TrashIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {suggestError && (
        <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
          <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{suggestError}</span>
        </div>
      )}

      {/* Primary Review Block: AI Suggested Answer */}
      {question.ai_suggested_answer ? (
        <div className="rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/60 via-white to-slate-50/60 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center h-6 w-6 rounded-lg bg-indigo-600 text-white">
                <SparklesIcon className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                AI Suggested Answer
              </span>
              {question.ai_answer_generated_at && (
                <span className="text-[11px] text-slate-400">
                  · Updated{" "}
                  {new Date(question.ai_answer_generated_at).toLocaleDateString(
                    undefined,
                    { month: "short", day: "numeric" }
                  )}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopySuggested}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition"
              >
                <CopyIcon className="w-3 h-3" />
                {copied ? "Copied!" : "Copy"}
              </button>
              <button
                type="button"
                onClick={handleSuggestAnswer}
                disabled={generating}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white hover:bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 disabled:opacity-60 transition"
              >
                <RefreshCwIcon
                  className={`w-3 h-3 ${generating ? "animate-spin" : ""}`}
                />
                {generating ? "Regenerating..." : "Regenerate"}
              </button>
            </div>
          </div>

          <div
            className={`${
              compact ? "text-xs" : "text-sm"
            } text-slate-800 leading-relaxed whitespace-pre-wrap`}
          >
            {question.ai_suggested_answer}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-indigo-200 bg-indigo-50/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-slate-800">
              No AI suggested answer yet
            </p>
            <p className="text-[11px] text-slate-500">
              Generate a tailored answer grounded in your CV, Master Profile,
              and this role.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSuggestAnswer}
            disabled={generating}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-3.5 py-2 shadow-2xs disabled:opacity-60 shrink-0 transition"
          >
            <SparklesIcon className="w-3.5 h-3.5" />
            {generating ? "Generating..." : "Generate Suggested Answer"}
          </button>
        </div>
      )}

      {/* Secondary Expandable Section: Your Previous Answer */}
      <div className="border-t border-slate-100 pt-2.5">
        <button
          type="button"
          onClick={() => setShowPreviousAnswer((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition"
        >
          <ChevronDownIcon
            className={`w-3.5 h-3.5 transition-transform ${
              showPreviousAnswer ? "rotate-180" : ""
            }`}
          />
          <span>Your previous answer</span>
          {question.my_answer_notes?.trim() ? (
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-slate-400" />
          ) : (
            <span className="text-[11px] text-slate-400">(none)</span>
          )}
        </button>

        {showPreviousAnswer && (
          <div className="mt-2 rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
            {question.my_answer_notes?.trim() ? (
              <p className="whitespace-pre-wrap">{question.my_answer_notes}</p>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">
                  No previous answer recorded for this question.
                </span>
                <button
                  type="button"
                  onClick={openEdit}
                  className="text-indigo-600 hover:underline font-medium"
                >
                  + Add notes
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
