"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { monthName } from "@/lib/sessions/months";

export type MonthOption = {
  label: string; // "2026-09"
  isCurrent: boolean;
  /** 그 달 세션 — 없으면 null */
  session: { id: string; isOpen: boolean; submitted: number } | null;
};

/**
 * 어느 달 쪽지상담을 열지 고르는 칩 그리드 + 상태에 맞는 버튼 하나.
 * - 세션 없음 → 열기 / 닫혀 있음 → 다시 열기 / 열려 있음 → 닫기
 */
export function MonthlyOpener({
  options,
  openAction,
  closeAction,
}: {
  options: MonthOption[]; // 오래된 달 → 이번 달 순
  openAction: (formData: FormData) => Promise<void>;
  closeAction: (formData: FormData) => Promise<void>;
}) {
  const fallback = options.find((o) => o.isCurrent) ?? options[options.length - 1];
  const [selected, setSelected] = useState(fallback?.label ?? "");
  const opt = options.find((o) => o.label === selected) ?? fallback;
  if (!opt) return null;

  const isOpen = opt.session?.isOpen ?? false;
  const name = monthName(opt.label);

  return (
    <form action={isOpen ? closeAction : openAction} className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="text-[11px] text-ink-faint mb-2">
          어느 달 쪽지상담인가요?
        </legend>
        <div className="grid grid-cols-4 gap-1.5">
          {options.map((o) => {
            const active = o.label === selected;
            const open = o.session?.isOpen ?? false;
            return (
              <label key={o.label} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="monthPick"
                  value={o.label}
                  checked={active}
                  onChange={() => setSelected(o.label)}
                  className="peer sr-only"
                />
                <span
                  className={`flex h-14 flex-col items-center justify-center rounded-xl border text-sm transition-all duration-200 peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 ${
                    active
                      ? "border-ink bg-ink text-primary-foreground shadow-[0_6px_16px_-8px_oklch(0.28_0.06_250/0.6)]"
                      : "border-ink/8 bg-white/60 text-ink hover:border-ink/20 hover:bg-white/90"
                  }`}
                >
                  <span className="tabular leading-none">{monthName(o.label)}</span>
                  <span
                    className={`mt-1 text-[10px] leading-none ${
                      active ? "text-primary-foreground/70" : "text-ink-faint"
                    }`}
                  >
                    {open
                      ? "열림"
                      : o.session
                        ? o.session.submitted > 0
                          ? `응답 ${o.session.submitted}`
                          : "닫힘"
                        : o.isCurrent
                          ? "이번 달"
                          : "\u00a0"}
                  </span>
                </span>
                {open && (
                  <span
                    aria-hidden
                    className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald"
                  />
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* 제출값은 라디오가 아니라 React 상태에서 — React 19는 action 뒤 폼을 리셋해
          라디오 DOM 체크가 초기값(이번 달)으로 돌아가므로, 그걸 읽으면 엉뚱한 달이 열린다 */}
      <input type="hidden" name="monthLabel" value={opt.label} />
      {isOpen && <input type="hidden" name="sessionId" value={opt.session!.id} />}
      <SubmitButton
        variant={isOpen ? "outline" : "default"}
        label={
          isOpen
            ? `${name} 쪽지상담 닫기`
            : opt.session
              ? `${name} 쪽지상담 다시 열기`
              : `${name} 쪽지상담 열기`
        }
      />
      {!opt.isCurrent && !isOpen && (
        <p className="text-[11px] text-ink-faint text-center">
          학생 화면에 “{name} 쪽지 상담”으로 따로 보여요. 다른 달과 함께 열어도 돼요.
        </p>
      )}
    </form>
  );
}

function SubmitButton({
  label,
  variant,
}: {
  label: string;
  variant: "default" | "outline";
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      disabled={pending}
      className={`w-full h-11 ${variant === "outline" ? "bg-white/70" : ""}`}
    >
      {pending ? "처리 중…" : label}
    </Button>
  );
}
