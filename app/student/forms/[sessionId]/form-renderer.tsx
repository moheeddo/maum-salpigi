"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type {
  AnswerMap,
  FriendEntry,
  InitialQuestions,
  MonthlyQuestions,
  Question,
} from "@/lib/sessions/template";
import {
  FRIENDS_MAX,
  FRIEND_NAME_MAX,
  flattenQuestions,
  isAnswered,
  parseFriends,
} from "@/lib/sessions/template";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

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

  const filledCount = flat.filter(({ key, question }) =>
    isAnswered(question, answers[key]),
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
  question: Question;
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
      ) : question.type === "friends" ? (
        <FriendsInput
          max={question.max ?? FRIENDS_MAX}
          value={value}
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

/** 이름 칸에 두 명을 이어 적을 때 쓰는 구분자 (띄어쓰기 포함) */
const NAME_SEPARATOR = /[\s,，、/·&+]/;
const NAME_SEPARATORS = /[\s,，、/·&+]+/;

/**
 * 친구 이름 + 이유를 한 쌍씩 적는 입력. "+ 친구 더 적기"로 최대 max명까지.
 * 값은 [{name, reason}] JSON 문자열 — 빈 칸도 그대로 저장해 쓰던 줄이 사라지지 않게 한다.
 */
function FriendsInput({
  max,
  value,
  onChange,
  disabled,
}: {
  max: number;
  value: string | number | undefined;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  const parsed = parseFriends(value).slice(0, max);
  const entries: FriendEntry[] = parsed.length > 0 ? parsed : [{ name: "", reason: "" }];
  const nameRefs = useRef<Array<HTMLInputElement | null>>([]);
  const focusIndex = useRef<number | null>(null);
  // 이름 칸에 쉼표·띄어쓰기 등을 넣으려 하면 받지 않고 "한 칸에 한 명" 안내를 띄운다
  const [warnIndex, setWarnIndex] = useState<number | null>(null);

  useEffect(() => {
    if (focusIndex.current === null) return;
    nameRefs.current[focusIndex.current]?.focus();
    focusIndex.current = null;
  }, [entries.length]);

  const commit = (next: FriendEntry[]) => onChange(JSON.stringify(next));

  const update = (i: number, patch: Partial<FriendEntry>) =>
    commit(entries.map((e, j) => (j === i ? { ...e, ...patch } : e)));

  const add = () => {
    if (entries.length >= max) return;
    focusIndex.current = entries.length;
    commit([...entries, { name: "", reason: "" }]);
  };

  /**
   * 이름 칸 입력. 한 칸엔 한 명만:
   * - "김 민수"처럼 성 한 글자 뒤 띄어쓰기는 붙여서 받는다
   * - "민수," / "민수 " 처럼 이름 뒤 구분자를 치면 다음 칸을 만들어 커서를 옮긴다 ("민수,지호" → 두 칸)
   * - 이미 max명이면 구분자는 버리고 안내만 띄운다
   */
  const changeName = (i: number, raw: string) => {
    const v = raw.replace(/^(\S)\s+/, "$1");
    if (!NAME_SEPARATOR.test(v)) {
      if (warnIndex === i) setWarnIndex(null);
      update(i, { name: v });
      return;
    }
    const [head, ...tail] = v.split(NAME_SEPARATORS);
    const first = head.slice(0, FRIEND_NAME_MAX);
    if (!first) return; // 맨 앞 구분자는 무시
    const room = max - entries.length;
    if (room <= 0) {
      setWarnIndex(i);
      update(i, { name: first });
      return;
    }
    const named = tail.filter(Boolean);
    const moved = (named.length > 0 ? named : [""])
      .slice(0, room)
      .map((name) => ({ name: name.slice(0, FRIEND_NAME_MAX), reason: "" }));
    setWarnIndex(null);
    focusIndex.current = i + moved.length;
    commit([
      ...entries.slice(0, i),
      { ...entries[i], name: first },
      ...moved,
      ...entries.slice(i + 1),
    ]);
  };

  const remove = (i: number) => {
    setWarnIndex(null);
    const next = entries.filter((_, j) => j !== i);
    commit(next.length > 0 ? next : [{ name: "", reason: "" }]);
  };

  return (
    <div className="space-y-2.5">
      <ol className="space-y-2.5">
        {entries.map((e, i) => (
          <li
            key={i}
            className="animate-rise relative rounded-2xl border border-ink/8 bg-white/55 p-3 pl-11 shadow-[0_1px_0_oklch(1_0_0/0.8)_inset] transition-colors focus-within:border-amber/60 focus-within:bg-white/85"
          >
            <span
              aria-hidden
              className="absolute left-3 top-3.5 grid h-6 w-6 place-items-center rounded-full bg-amber-soft text-[11px] tabular text-[oklch(0.45_0.13_70)]"
            >
              {i + 1}
            </span>

            {entries.length > 1 && !disabled && (
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={`${i + 1}번째 친구 지우기`}
                className="absolute right-2 top-2.5 grid h-8 w-8 place-items-center rounded-full text-ink-faint transition-colors hover:bg-coral/10 hover:text-coral"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}

            <div className="space-y-2">
              <label className="flex items-center gap-2.5 pr-8">
                <span className="w-7 shrink-0 text-xs text-ink-soft">이름</span>
                <Input
                  ref={(el) => {
                    nameRefs.current[i] = el;
                  }}
                  value={e.name}
                  onChange={(ev) => changeName(i, ev.target.value)}
                  aria-describedby={warnIndex === i ? `friend-warn-${i}` : undefined}
                  disabled={disabled}
                  placeholder="성과 이름 (한 명)"
                  autoComplete="off"
                  enterKeyHint="next"
                  maxLength={FRIEND_NAME_MAX}
                  className="h-10 rounded-lg border-ink/10 bg-white/70 focus-visible:bg-white placeholder:text-ink-faint/60"
                />
              </label>
              {warnIndex === i && (
                <p
                  id={`friend-warn-${i}`}
                  role="status"
                  className="animate-rise pl-[2.375rem] text-[12px] leading-snug text-[oklch(0.45_0.13_70)]"
                >
                  한 칸에 한 명만 적어요. 친구는 최대 {max}명까지예요.
                </p>
              )}
              <label className="flex items-start gap-2.5">
                <span className="w-7 shrink-0 pt-2.5 text-xs text-ink-soft">이유</span>
                <Textarea
                  value={e.reason}
                  onChange={(ev) => update(i, { reason: ev.target.value })}
                  disabled={disabled}
                  rows={2}
                  placeholder="왜 그런지 적어요"
                  className="min-h-14 resize-none rounded-lg border-ink/10 bg-white/70 focus-visible:bg-white placeholder:text-ink-faint/60"
                />
              </label>
            </div>
          </li>
        ))}
      </ol>

      {!disabled &&
        (entries.length < max ? (
          <button
            type="button"
            onClick={add}
            className="group flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-ink/20 text-sm text-ink-soft transition-all hover:border-amber hover:bg-amber-soft/40 hover:text-ink active:scale-[0.99]"
          >
            <span className="grid h-5 w-5 place-items-center rounded-full bg-ink/8 text-ink-soft transition-colors group-hover:bg-amber group-hover:text-white">
              <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            친구 더 적기
            <span className="tabular text-[11px] text-ink-faint">
              {entries.length}/{max}
            </span>
          </button>
        ) : (
          <p className="text-center text-[11px] text-ink-faint">
            최대 {max}명까지 적을 수 있어요
          </p>
        ))}
    </div>
  );
}
