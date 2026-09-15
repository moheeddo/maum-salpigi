"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type {
  AnswerMap,
  InitialQuestions,
  MonthlyQuestions,
} from "@/lib/sessions/template";
import { flattenQuestions } from "@/lib/sessions/template";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  sessionId: string;
  type: "initial" | "monthly";
  title: string;
  questions: InitialQuestions | MonthlyQuestions;
  initialAnswers: AnswerMap;
  alreadySubmitted: boolean;
  submitAction: (formData: FormData) => Promise<void>;
  // 없으면 자동저장을 하지 않는다 (선생님 대리 입력은 저장 버튼으로만 확정)
  saveDraftAction?: (formData: FormData) => Promise<unknown>;
  hiddenFields?: Record<string, string>;
  submitLabel?: string;
  hint?: string;
};

const SAVE_DEBOUNCE_MS = 1500;

export function FormRenderer({
  sessionId,
  type,
  title,
  questions,
  initialAnswers,
  alreadySubmitted,
  submitAction,
  saveDraftAction,
  hiddenFields,
  submitLabel = "선생님께 보내기",
  hint = "하나씩 천천히 답해줘요. 자동으로 저장돼요.",
}: Props) {
  const flat = flattenQuestions(type, questions);
  const [answers, setAnswers] = useState<AnswerMap>(initialAnswers);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [submitting, startSubmit] = useTransition();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedSnapshot = useRef<string>(JSON.stringify(initialAnswers));

  const triggerSave = useCallback(
    (next: AnswerMap) => {
      if (alreadySubmitted || !saveDraftAction) return;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(async () => {
        const snapshot = JSON.stringify(next);
        if (snapshot === lastSavedSnapshot.current) return;
        const fd = new FormData();
        buildFormData(fd, snapshot);
        await saveDraftAction(fd);
        lastSavedSnapshot.current = snapshot;
        setSavedAt(new Date());
      }, SAVE_DEBOUNCE_MS);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId, alreadySubmitted, saveDraftAction],
  );

  function buildFormData(fd: FormData, answersJson: string) {
    fd.set("sessionId", sessionId);
    fd.set("answers", answersJson);
    for (const [k, v] of Object.entries(hiddenFields ?? {})) fd.set(k, v);
  }

  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
  }, []);

  const setAnswer = (key: string, value: string | number) => {
    setAnswers((prev) => {
      const next = { ...prev, [key]: value };
      triggerSave(next);
      return next;
    });
  };

  const handleSubmit = () => {
    if (alreadySubmitted) return;
    startSubmit(async () => {
      const fd = new FormData();
      buildFormData(fd, JSON.stringify(answers));
      await submitAction(fd);
    });
  };

  const filledCount = Object.values(answers).filter((v) =>
    typeof v === "string" ? v.trim().length > 0 : typeof v === "number" && v > 0,
  ).length;
  const progressPct = Math.round((filledCount / flat.length) * 100);

  // 섹션별 그룹
  const sectioned = flat.reduce<Record<string, typeof flat>>((acc, item) => {
    const key = item.sectionTitle ?? "";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <div
      className="space-y-6"
      style={{
        paddingBottom:
          "calc(7rem + env(safe-area-inset-bottom))",
      }}
    >
      <header className="space-y-3">
        <h1 className="font-display text-2xl sm:text-3xl text-ink leading-tight">
          {title}
        </h1>
        <p className="text-sm text-ink-soft">
          {hint}
        </p>

        {/* 진행도 — 종이 노트 위 색연필 라인 느낌 */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] tabular text-ink-faint">
            <span>{filledCount} / {flat.length}</span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-[3px] rounded-full bg-ink/8 overflow-hidden">
            <div
              className="h-full bg-amber transition-[width] duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      {Object.entries(sectioned).map(([sectionName, items]) => (
        <GlassCard key={sectionName || "default"} className="p-6 space-y-5">
          {sectionName && (
            <div className="flex items-center gap-3">
              <span className="font-display text-lg text-ink">
                {sectionName}
              </span>
              <span className="flex-1 divider-dot" />
            </div>
          )}
          {items.map(({ key, question }) => (
            <QuestionItem
              key={key}
              questionKey={key}
              question={question}
              value={answers[key]}
              onChange={setAnswer}
              disabled={alreadySubmitted}
            />
          ))}
        </GlassCard>
      ))}

      {/* 하단 고정 액션 바 — 모바일 safe-area 존중 */}
      <div
        className="fixed bottom-0 inset-x-0 z-20 px-3 pointer-events-none"
        style={{
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
        }}
      >
        <div className="mx-auto max-w-md pointer-events-auto">
          <GlassCard className="p-3 flex items-center justify-between gap-2">
            <p className="text-[11px] text-ink-faint leading-tight flex-shrink min-w-0 truncate">
              {alreadySubmitted
                ? "✓ 이미 제출됨"
                : submitting
                  ? "보내는 중…"
                  : savedAt
                    ? `저장됨 · ${savedAt.toLocaleTimeString("ko-KR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}`
                    : saveDraftAction
                      ? "쓰는 중…"
                      : "저장 버튼을 눌러야 반영돼요"}
            </p>
            <Button
              onClick={handleSubmit}
              disabled={alreadySubmitted || submitting}
              size="lg"
              className="h-11 px-5 flex-shrink-0"
            >
              {submitting ? (
                <span className="inline-flex items-center gap-2">
                  <svg
                    className="w-4 h-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeOpacity="0.3"
                    />
                    <path
                      d="M21 12a9 9 0 0 0-9-9"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  보내는 중
                </span>
              ) : (
                submitLabel
              )}
            </Button>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}

function QuestionItem({
  questionKey,
  question,
  value,
  onChange,
  disabled,
}: {
  questionKey: string;
  question: { number: number; question: string; type?: "rating" | "text"; max?: number };
  value: string | number | undefined;
  onChange: (key: string, value: string | number) => void;
  disabled: boolean;
}) {
  const isRating = question.type === "rating";
  const labelText = isRating
    ? question.question.replace(/☆+/g, "").trim()
    : question.question;

  return (
    <div className="space-y-2.5">
      <label className="block text-[15px] leading-relaxed text-ink">
        <span className="inline-block tabular text-ink-faint mr-2 text-xs align-middle">
          {String(question.number).padStart(2, "0")}
        </span>
        {labelText}
      </label>

      {isRating ? (
        <StarRating
          max={question.max ?? 5}
          value={typeof value === "number" ? value : 0}
          onChange={(v) => onChange(questionKey, v)}
          disabled={disabled}
        />
      ) : (
        <Textarea
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(questionKey, e.target.value)}
          disabled={disabled}
          rows={2}
          placeholder="이곳에 적어요"
          className="resize-y bg-white/65 border-ink/10 focus-visible:bg-white/95 placeholder:text-ink-faint/60"
        />
      )}
    </div>
  );
}

function StarRating({
  max,
  value,
  onChange,
  disabled,
}: {
  max: number;
  value: number;
  onChange: (v: number) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
        const filled = value >= n;
        return (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => onChange(n)}
            aria-label={`${n}점`}
            className={`relative grid place-items-center w-11 h-11 rounded-xl transition-all duration-200 ${
              disabled
                ? "cursor-not-allowed"
                : "hover:scale-105 hover:bg-amber/10 active:scale-95"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className={`w-7 h-7 transition-colors ${
                filled ? "text-amber" : "text-ink/15"
              }`}
              fill="currentColor"
            >
              <path d="M12 2.5l2.95 5.98 6.6.96-4.78 4.66 1.13 6.57L12 17.6l-5.9 3.07 1.13-6.57L2.45 9.44l6.6-.96L12 2.5z" />
            </svg>
          </button>
        );
      })}
      {value > 0 && (
        <span className="ml-2 text-sm tabular text-ink-soft">
          {value}<span className="text-ink-faint">/{max}</span>
        </span>
      )}
    </div>
  );
}
