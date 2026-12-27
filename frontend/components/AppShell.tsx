"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import type { User } from "@/types/api";
import {
  BriefcaseIcon,
  CalendarIcon,
  CheckCircleIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MailIcon,
  MenuIcon,
  MessageSquareIcon,
  ShieldIcon,
  SparklesIcon,
  TargetIcon,
  WandIcon,
  XIcon,
} from "./Icons";

const STANDALONE_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/onboarding",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboardIcon },
      { href: "/match", label: "Job Match / Fit", icon: TargetIcon },
      { href: "/resume-builder", label: "Resume Builder", icon: WandIcon },
      { href: "/cover-letter", label: "Cover Letter", icon: MailIcon },
      { href: "/applications", label: "Applications", icon: BriefcaseIcon },
      { href: "/interviews", label: "Interviews", icon: CalendarIcon },
      { href: "/question-bank", label: "Question Bank", icon: MessageSquareIcon },
    ],
  },
  {
    label: "Profile & Settings",
    items: [
      { href: "/profile", label: "Master Profile & CV", icon: FileTextIcon },
      { href: "/account", label: "Account & Security", icon: ShieldIcon },
    ],
  },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isStandalone = STANDALONE_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  if (isStandalone || !user || !user.has_cv_profile) {
    return <main>{children}</main>;
  }

  function renderNavContent(currentUser: User, onNavigate?: () => void) {
    return (
      <div className="flex flex-col h-full justify-between p-4">
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center justify-between px-2 pt-1">
            <Link
              href="/"
              onClick={onNavigate}
              className="flex items-center gap-2.5 focus:outline-none"
            >
              <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/20">
                <SparklesIcon className="w-4.5 h-4.5" />
              </span>
              <span className="font-bold text-lg tracking-tight text-slate-900">
                Role Match <span className="text-indigo-600">AI</span>
              </span>
            </Link>

            {onNavigate && (
              <button
                type="button"
                onClick={onNavigate}
                className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close navigation menu"
              >
                <XIcon className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Menu Groups */}
          <nav className="space-y-5" aria-label="Main Navigation">
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-1.5">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname.startsWith(item.href);

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onNavigate}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                          active
                            ? "bg-indigo-50 text-indigo-700 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                        }`}
                      >
                        <Icon
                          className={`w-4.5 h-4.5 shrink-0 ${
                            active ? "text-indigo-600" : "text-slate-400"
                          }`}
                        />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom User Card */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          <Link
            href="/profile"
            onClick={onNavigate}
            className="flex items-center gap-2 rounded-xl bg-emerald-50/80 border border-emerald-200/70 px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 transition"
          >
            <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="truncate">CV Profile Active</span>
          </Link>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 space-y-2.5">
            <Link
              href="/account"
              onClick={onNavigate}
              className="flex items-center gap-2.5 group"
            >
              <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {getInitials(currentUser.first_name + " " + currentUser.last_name)}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate group-hover:text-indigo-700 transition">
                  {currentUser.first_name} {currentUser.last_name}
                </p>
                <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                logout();
              }}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-3 py-1.5 text-xs font-semibold text-slate-600 transition"
            >
              <LogOutIcon className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-slate-200/80 z-30 print:hidden">
        {renderNavContent(user)}
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="p-2 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Open navigation menu"
          >
            <MenuIcon className="w-5 h-5" />
          </button>
          <Link href="/" className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-xs">
              <SparklesIcon className="w-4 h-4" />
            </span>
            <span className="font-bold text-base tracking-tight text-slate-900">
              Role Match <span className="text-indigo-600">AI</span>
            </span>
          </Link>
        </div>

        <Link
          href="/account"
          className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-xs font-bold flex items-center justify-center"
          aria-label="Account settings"
        >
          {getInitials(user.first_name + " " + user.last_name)}
        </Link>
      </header>

      {/* Mobile Slide-over Drawer */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] h-full bg-white shadow-2xl border-r border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {renderNavContent(user, () => setDrawerOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="lg:pl-64 print:pl-0 min-h-screen flex flex-col">
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
