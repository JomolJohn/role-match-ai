"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type {
  InterviewRound,
  JobApplication,
  RoundOutcome,
} from "@/types/api";

interface Props {
  application: JobApplication;
  onClose: () => void;
  onUpdated: () => void;
}

export default function InterviewTrackerModal({
  application,
  onClose,
  onUpdated,
}: Props) {
  const [rounds, setRounds] = useState<InterviewRound[]>([]);
  const [loading, setLoading] = useState(true);
  const [roundType, setRoundType] = useState("");
  const [interviewerName, setInterviewerName] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [feedbackNotes, setFeedbackNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadDetails() {
    setLoading(true);
    try {
      const detail = await api.getApplication(application.id);
      setRounds(detail.rounds ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetails();
  }, [application.id]);

  async function handleAddRound(e: React.FormEvent) {
    e.preventDefault();
    if (!roundType.trim()) return;
    setSubmitting(true);
    try {
      await api.createRound(application.id, {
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
      await loadDetails();
      onUpdated();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOutcomeChange(roundId: number, outcome: RoundOutcome) {
    await api.updateRound(application.id, roundId, { outcome });
    await loadDetails();
    onUpdated();
  }

  async function handleDeleteRound(roundId: number) {
    await api.deleteRound(application.id, roundId);
    await loadDetails();
    onUpdated();
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-xl">
        <div className="flex items-start justify-between border-b pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Interview Rounds — {application.company_name}
            </h2>
            <p className="text-sm text-slate-500">{application.role_title}</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-lg font-semibold px-2"
          >
            ✕
          </button>
        </div>

        {/* Existing Rounds */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-700">
            Logged Rounds ({rounds.length})
          </h3>
          {loading ? (
            <p className="text-sm text-slate-500">Loading rounds...</p>
          ) : rounds.length === 0 ? (
            <p className="text-sm text-slate-500 bg-slate-50 p-4 rounded-lg">
              No interview rounds logged yet. Add your first round below.
            </p>
          ) : (
            <ul className="space-y-2">
              {rounds.map((r) => (
                <li
                  key={r.id}
                  className="border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-slate-900 text-sm">
                      Round {r.round_number}: {r.round_type}
                    </div>
                    <div className="text-xs text-slate-500 space-x-2 mt-0.5">
                      {r.interviewer_name && (
                        <span>Interviewer: {r.interviewer_name}</span>
                      )}
                      {r.scheduled_at && (
                        <span>
                          • {new Date(r.scheduled_at).toLocaleString()}
                        </span>
                      )}
                    </div>
                    {r.feedback_notes && (
                      <p className="text-xs text-slate-600 mt-1">
                        {r.feedback_notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={r.outcome}
                      onChange={(e) =>
                        handleOutcomeChange(
                          r.id,
                          e.target.value as RoundOutcome
                        )
                      }
                      className="border rounded-lg px-2.5 py-1.5 text-xs font-medium bg-white"
                    >
                      <option value="pending">Pending</option>
                      <option value="passed">Passed</option>
                      <option value="failed">Failed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    <button
                      onClick={() => handleDeleteRound(r.id)}
                      className="text-xs text-rose-600 hover:underline px-1"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Add New Round Form */}
        <form
          onSubmit={handleAddRound}
          className="border-t pt-4 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-700">
            Add Interview Round
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Round Type (e.g., HR Screen, Technical)"
              value={roundType}
              onChange={(e) => setRoundType(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm"
              required
            />
            <input
              type="text"
              placeholder="Interviewer Name (optional)"
              value={interviewerName}
              onChange={(e) => setInterviewerName(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm"
            />
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Notes / Prep focus (optional)"
              value={feedbackNotes}
              onChange={(e) => setFeedbackNotes(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50"
            >
              {submitting ? "Adding..." : "+ Add Round"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
