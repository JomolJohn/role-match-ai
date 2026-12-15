"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import CvUploadDropzone from "@/components/CvUploadDropzone";
import {
  CheckCircleIcon,
  FileTextIcon,
  LogOutIcon,
  SparklesIcon,
} from "@/components/Icons";
import { AuthGuard, useAuth } from "@/context/AuthContext";
import type { CvUploadResponse } from "@/types/api";

function CvOnboardingContent() {
  const { user, setUser, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user?.has_cv_profile) {
      router.replace("/");
    }
  }, [user, router]);

  function handleUploaded(res: CvUploadResponse) {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("rma_cv_welcome", "1");
    }
    setUser(res.user);
    router.push("/");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-8 sm:px-6">
      {/* Top minimal bar */}
      <div className="max-w-3xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/20">
            <SparklesIcon className="w-4.5 h-4.5" />
          </span>
          <span className="font-bold text-lg tracking-tight text-slate-900">
            Role Match <span className="text-indigo-600">AI</span>
          </span>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 transition"
        >
          <LogOutIcon className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>

      {/* Main Onboarding Card */}
      <div className="max-w-xl w-full mx-auto my-8">
        <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm shadow-slate-900/5 p-7 sm:p-10 space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200/70 px-3 py-1 text-xs font-semibold text-indigo-700">
              <FileTextIcon className="w-3.5 h-3.5" />
              Required Step · Profile Setup
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Upload your CV to get started
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed">
              Welcome{user ? `, ${user.first_name} ${user.last_name}` : ""}! Upload
              your latest CV or resume so Role Match AI can automatically build
              your candidate profile, extract your core skills, and unlock your
              workspace.
            </p>
          </div>

          <CvUploadDropzone onSuccess={handleUploaded} />

          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4 space-y-2">
            <p className="text-xs font-semibold text-slate-700">
              What happens automatically:
            </p>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li className="flex items-center gap-2">
                <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                Extracts your contact details, headline, summary, skills & years
                of experience
              </li>
              <li className="flex items-center gap-2">
                <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                Populates and saves your Master Profile & account details
              </li>
              <li className="flex items-center gap-2">
                <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                Takes you straight to your dashboard — you can re-upload or edit
                anytime
              </li>
            </ul>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-slate-400">
        Signed in as <span className="font-medium text-slate-500">{user?.email}</span>
      </p>
    </div>
  );
}

export default function CvOnboardingPage() {
  return (
    <AuthGuard requireCv={false}>
      <CvOnboardingContent />
    </AuthGuard>
  );
}
