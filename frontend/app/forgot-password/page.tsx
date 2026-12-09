"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  MailIcon,
} from "@/components/Icons";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [devResetToken, setDevResetToken] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.forgotPassword({ email: email.trim() });
      setSubmittedMsg(res.message);
      setDevResetToken(res.dev_reset_token ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to process password reset request"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your email address and we'll send you reset instructions."
    >
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-sm text-rose-700">
          <AlertCircleIcon className="w-4.5 h-4.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {submittedMsg ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3 text-sm text-emerald-800">
            <CheckCircleIcon className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Reset instructions sent</p>
              <p className="text-emerald-700 mt-1 text-xs leading-relaxed">
                {submittedMsg}
              </p>
            </div>
          </div>

          {devResetToken && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                Local Development Mode (SMTP not configured)
              </p>
              <p className="text-xs text-amber-700">
                Use the button below to open the password reset form directly
                with your generated token:
              </p>
              <Link
                href={`/reset-password?token=${encodeURIComponent(devResetToken)}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3.5 py-2 transition"
              >
                Continue to Reset Password
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          <div className="pt-2 text-center">
            <Link
              href="/login"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email address
            </label>
            <div className="relative">
              <MailIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold py-2.5 px-4 shadow-sm shadow-indigo-600/20 disabled:opacity-60 transition"
          >
            {submitting ? "Sending..." : "Send reset link"}
          </button>

          <p className="text-center text-sm text-slate-500 pt-1">
            Remembered your password?{" "}
            <Link
              href="/login"
              className="font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Sign in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
