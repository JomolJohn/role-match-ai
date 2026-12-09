"use client";

import Link from "next/link";
import {
  BriefcaseIcon,
  FileTextIcon,
  LayersIcon,
  SparklesIcon,
} from "./Icons";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export default function AuthShell({
  title,
  subtitle,
  children,
}: AuthShellProps) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50">
      {/* Brand / Feature Panel */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-5 relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-10 xl:p-14 flex-col justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(99,102,241,0.22),transparent_45%),radial-gradient(circle_at_80%_75%,rgba(59,130,246,0.18),transparent_45%)] pointer-events-none" />

        <div className="relative z-10">
          <Link href="/login" className="inline-flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <SparklesIcon className="w-5 h-5 text-white" />
            </span>
            <span className="text-xl font-bold tracking-tight">
              Role Match <span className="text-indigo-400">AI</span>
            </span>
          </Link>

          <div className="mt-14 space-y-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-indigo-300 bg-indigo-500/15 border border-indigo-400/25 px-3 py-1 rounded-full">
              Career Command Center
            </span>
            <h1 className="text-3xl xl:text-4xl font-bold leading-tight tracking-tight">
              Land your next role with clarity and momentum.
            </h1>
            <p className="text-slate-300 text-sm xl:text-base leading-relaxed max-w-md">
              Organize every application, monitor your interview funnel, and keep
              a tailored master profile ready for AI role matching.
            </p>
          </div>
        </div>

        <div className="relative z-10 space-y-3 mt-10">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-4 backdrop-blur-xs flex items-start gap-3.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
              <LayersIcon className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Visual Application Funnel
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Track conversion rates across saved, applied, screening,
                interviewing, and offer stages.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/10 p-4 backdrop-blur-xs flex items-start gap-3.5">
            <div className="h-9 w-9 rounded-lg bg-blue-500/20 text-blue-300 flex items-center justify-center shrink-0">
              <BriefcaseIcon className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Round-by-Round Interview Log
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Record interviewers, schedules, outcomes, and prep notes for
                every stage.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/10 p-4 backdrop-blur-xs flex items-start gap-3.5">
            <div className="h-9 w-9 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
              <FileTextIcon className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Master Candidate Profile
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Maintain your skills, summary, and resume baseline in one
                secure workspace.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Form Panel */}
      <div className="lg:col-span-7 xl:col-span-7 flex flex-col justify-center items-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex justify-center">
            <Link href="/login" className="inline-flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-sm">
                <SparklesIcon className="w-4.5 h-4.5" />
              </span>
              <span className="font-bold text-xl tracking-tight text-slate-900">
                Role Match <span className="text-indigo-600">AI</span>
              </span>
            </Link>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm shadow-slate-900/5 p-7 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {title}
              </h2>
              <p className="text-sm text-slate-500">{subtitle}</p>
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
