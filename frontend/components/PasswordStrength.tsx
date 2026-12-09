"use client";

interface Props {
  password: string;
}

export function getPasswordScore(password: string): number {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

export default function PasswordStrength({ password }: Props) {
  if (!password) return null;

  const score = getPasswordScore(password);
  const labels = ["Too weak", "Weak", "Fair", "Good", "Strong"];
  const barColors = [
    "bg-rose-500",
    "bg-rose-500",
    "bg-amber-500",
    "bg-blue-500",
    "bg-emerald-500",
  ];

  const checks = [
    { label: "8+ characters", ok: password.length >= 8 },
    { label: "Upper & lowercase", ok: /[A-Z]/.test(password) && /[a-z]/.test(password) },
    { label: "Number", ok: /\d/.test(password) },
    { label: "Symbol", ok: /[^A-Za-z0-9]/.test(password) },
  ];

  return (
    <div className="space-y-2 pt-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500">Password strength</span>
        <span
          className={`font-medium ${
            score >= 4
              ? "text-emerald-600"
              : score >= 3
              ? "text-blue-600"
              : score >= 2
              ? "text-amber-600"
              : "text-rose-600"
          }`}
        >
          {labels[score]}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors ${
              score >= step ? barColors[score] : "bg-slate-200"
            }`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
        {checks.map((c) => (
          <span
            key={c.label}
            className={`text-[11px] flex items-center gap-1 ${
              c.ok ? "text-emerald-600 font-medium" : "text-slate-400"
            }`}
          >
            <span>{c.ok ? "✓" : "•"}</span>
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}
