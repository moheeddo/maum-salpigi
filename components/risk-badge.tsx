type Props = {
  level: "low" | "medium" | "high";
};

const STYLE: Record<Props["level"], string> = {
  low: "bg-emerald/15 text-[oklch(0.4_0.12_160)] ring-emerald/30",
  medium: "bg-amber/20 text-[oklch(0.45_0.13_70)] ring-amber/40",
  high: "bg-coral/15 text-[oklch(0.45_0.16_25)] ring-coral/40",
};

const LABEL: Record<Props["level"], string> = {
  low: "일상",
  medium: "관심",
  high: "우선 관찰",
};

export function RiskBadge({ level }: Props) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium uppercase tracking-wider ring-1 ${STYLE[level]}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          level === "low"
            ? "bg-emerald"
            : level === "medium"
              ? "bg-amber"
              : "bg-coral"
        }`}
      />
      {LABEL[level]}
    </span>
  );
}
