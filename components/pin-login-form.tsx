"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

type Field = {
  name: string;
  label: string;
  type?: "number" | "password";
  inputMode?: "numeric" | "text";
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  autoFocus?: boolean;
  className?: string;
  placeholder?: string;
};

type Props = {
  /** Server Action — FormData를 받아 처리하고 throw로 에러를 알린다. */
  action: (fd: FormData) => Promise<void>;
  fields: Field[];
  submitLabel: string;
  pendingLabel?: string;
  /** 성공 시 리다이렉트할 경로 (Server Action에서 redirect()를 쓰면 자동) */
  successHref?: string;
};

/**
 * PIN 로그인용 클라이언트 폼.
 * - 즉각 disabled + 스피너로 사용자 피드백
 * - 중복 제출 방지 (pending 중에는 submit 무시)
 * - Server Action 에러 catch & 사용자 메시지 표시
 */
export function PinLoginForm({
  action,
  fields,
  submitLabel,
  pendingLabel = "확인 중…",
}: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    setError(null);

    const fd = new FormData(e.currentTarget);

    startTransition(async () => {
      try {
        await action(fd);
        // Server Action이 redirect()를 호출하면 여기 도달 안 함.
        // 도달했다면 미리 정의된 fallback 경로 사용.
      } catch (err) {
        // Next.js redirect()는 NEXT_REDIRECT 에러로 throw됨 → 이건 정상
        const msg = err instanceof Error ? err.message : "들어가지 못했어요";
        if (
          msg.includes("NEXT_REDIRECT") ||
          msg === "" ||
          (err as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")
        ) {
          // redirect 진행 중 — 그대로 두기
          return;
        }
        setError(msg);
        router.refresh();
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {fields.map((f) => (
        <div key={f.name} className="space-y-2">
          <Label
            htmlFor={f.name}
            className="text-xs uppercase tracking-wider text-ink-soft"
          >
            {f.label}
          </Label>
          <Input
            id={f.name}
            name={f.name}
            type={f.type ?? "password"}
            inputMode={f.inputMode ?? "numeric"}
            pattern={f.pattern}
            minLength={f.minLength}
            maxLength={f.maxLength}
            min={f.min}
            max={f.max}
            autoFocus={f.autoFocus}
            placeholder={f.placeholder}
            disabled={pending}
            required
            className={
              f.className ??
              "h-12 text-lg tabular bg-white/60 border-ink/15 focus-visible:bg-white/90 disabled:opacity-60"
            }
          />
        </div>
      ))}

      {error && (
        <div
          role="alert"
          className="text-sm rounded-xl px-4 py-3 bg-coral/12 text-[oklch(0.45_0.16_25)] border border-coral/30"
        >
          {error}
        </div>
      )}

      <Button
        type="submit"
        disabled={pending}
        className="w-full h-12 text-base font-medium relative"
      >
        {pending ? (
          <span className="inline-flex items-center gap-2">
            <Spinner />
            {pendingLabel}
          </span>
        ) : (
          submitLabel
        )}
      </Button>
    </form>
  );
}

function Spinner() {
  return (
    <svg
      className="w-4 h-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeOpacity="0.25"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
