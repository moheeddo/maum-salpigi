import Link from "next/link";
import { GlassCard } from "@/components/glass-card";

type Crumb = { href?: string; label: string };

type Props = {
  crumbs?: Crumb[];
  title: string;
  subtitle?: string;
  className?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * 선생님 영역 공통 셸. 글래스 헤더 + 본문 컨테이너.
 */
export function AdminShell({
  crumbs = [],
  title,
  subtitle,
  actions,
  children,
  className = "",
}: Props) {
  return (
    <main className="flex-1 px-4 sm:px-6 py-6 sm:py-8">
      <div className={`max-w-6xl mx-auto space-y-6 sm:space-y-7 animate-rise ${className}`}>
        <header className="space-y-3">
          {crumbs.length > 0 && (
            <nav className="flex items-center gap-2 text-[10px] sm:text-xs uppercase tracking-[0.18em] text-ink-faint flex-wrap">
              {crumbs.map((c, i) => (
                <span key={i} className="flex items-center gap-2">
                  {c.href ? (
                    <Link
                      href={c.href}
                      className="hover:text-ink transition-colors"
                    >
                      {c.label}
                    </Link>
                  ) : (
                    <span className="truncate max-w-[12ch] sm:max-w-none">
                      {c.label}
                    </span>
                  )}
                  {i < crumbs.length - 1 && <span className="opacity-40">/</span>}
                </span>
              ))}
            </nav>
          )}

          <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl md:text-4xl text-ink leading-tight break-keep">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-ink-soft mt-1 sm:mt-1.5">
                  {subtitle}
                </p>
              )}
            </div>
            {actions && (
              <div className="flex gap-2 flex-wrap">{actions}</div>
            )}
          </div>
        </header>

        {children}
      </div>
    </main>
  );
}

/**
 * 섹션 헤더 — 손글씨 노트 같은 라벨 + 점선 디바이더
 */
export function SectionHeader({
  label,
  description,
  right,
}: {
  label: string;
  description?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3 mb-3">
      <div>
        <h2 className="font-display text-lg text-ink leading-tight">{label}</h2>
        {description && (
          <p className="text-xs text-ink-faint mt-0.5">{description}</p>
        )}
      </div>
      {right}
    </div>
  );
}

/** 작은 라벨 칩 */
export function MetaChip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "amber" | "emerald" | "coral";
}) {
  const tones = {
    neutral: "bg-ink/8 text-ink-soft",
    amber: "bg-amber/15 text-[oklch(0.45_0.13_70)]",
    emerald: "bg-emerald/15 text-[oklch(0.4_0.12_160)]",
    coral: "bg-coral/15 text-[oklch(0.45_0.16_25)]",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
