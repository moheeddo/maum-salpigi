"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import type {
  InitialQuestions,
  MonthlyQuestions,
  Question,
  QuestionType,
  Section,
} from "@/lib/sessions/template";
import { FRIENDS_MAX } from "@/lib/sessions/template";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveTemplate } from "./actions";

type SurveyType = "initial" | "monthly";

type Props = {
  type: SurveyType;
  initialTitle: string;
  initialPayload: InitialQuestions | MonthlyQuestions;
};

type EditableQuestion = Question & { _uid: string };
type EditableSection = { _uid: string; section: string; questions: EditableQuestion[] };

let _seq = 0;
const uid = () => `q-${Date.now()}-${++_seq}`;

function toEditableQ(q: Question | Partial<Question>): EditableQuestion {
  return {
    number: q.number ?? 0,
    question: q.question ?? "",
    type: q.type ?? "text",
    max: q.max,
    _uid: uid(),
  };
}

export function TemplateEditor({ type, initialTitle, initialPayload }: Props) {
  const [title, setTitle] = useState(initialTitle);
  const [grade, setGrade] = useState(
    type === "initial" ? (initialPayload as InitialQuestions).grade ?? "" : "",
  );
  const [subtitle, setSubtitle] = useState(
    type === "monthly" ? (initialPayload as MonthlyQuestions).subtitle ?? "" : "",
  );

  const [questions, setQuestions] = useState<EditableQuestion[]>(() =>
    type === "initial"
      ? (initialPayload as InitialQuestions).questions.map(toEditableQ)
      : [],
  );
  const [sections, setSections] = useState<EditableSection[]>(() =>
    type === "monthly"
      ? (initialPayload as MonthlyQuestions).sections.map((s: Section) => ({
          _uid: uid(),
          section: s.section,
          questions: s.questions.map(toEditableQ),
        }))
      : [],
  );

  const [pending, startTransition] = useTransition();

  const payload = useMemo(() => {
    const strip = (q: EditableQuestion): Question => ({
      number: q.number,
      question: q.question,
      type: q.type,
      ...(q.max !== undefined ? { max: q.max } : {}),
    });
    if (type === "initial") {
      return {
        grade: grade.trim() || undefined,
        questions: questions.map(strip),
      } satisfies InitialQuestions;
    }
    return {
      subtitle: subtitle.trim() || undefined,
      sections: sections.map((s) => ({
        section: s.section,
        questions: s.questions.map(strip),
      })),
    } satisfies MonthlyQuestions;
  }, [type, grade, subtitle, questions, sections]);

  const totalQuestions =
    type === "initial"
      ? questions.length
      : sections.reduce((n, s) => n + s.questions.length, 0);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("type", type);
    fd.set("title", title);
    fd.set("payload", JSON.stringify(payload));
    startTransition(async () => {
      try {
        await saveTemplate(fd);
        toast.success("양식을 저장했어요");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "저장에 실패했어요");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 메타 */}
      <GlassCard className="p-5 space-y-4">
        <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="title" className="text-xs uppercase tracking-wider text-ink-soft">
              양식 제목
            </Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="h-11 bg-white/65"
            />
          </div>
          {type === "initial" ? (
            <div className="space-y-1.5">
              <Label htmlFor="grade" className="text-xs uppercase tracking-wider text-ink-soft">
                학년 표기 (선택)
              </Label>
              <Input
                id="grade"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder="예: 4학년"
                className="h-11 bg-white/65"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="subtitle" className="text-xs uppercase tracking-wider text-ink-soft">
                부제 (선택)
              </Label>
              <Input
                id="subtitle"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="예: 선생님과 우리를 행복하게 하는 나의 이야기"
                className="h-11 bg-white/65"
              />
            </div>
          )}
        </div>
        <p className="text-xs text-ink-faint">
          총 {totalQuestions}문항{type === "monthly" && ` · 섹션 ${sections.length}개`}
          {" · "}질문 문구에 <code className="px-1 rounded bg-haze">☆☆☆☆☆</code> 또는 <code className="px-1 rounded bg-haze">⭐</code> 을 포함하면 자동으로 별점형(5점)이 됩니다.
        </p>
      </GlassCard>

      {/* 본문 */}
      {type === "initial" ? (
        <InitialEditor questions={questions} setQuestions={setQuestions} />
      ) : (
        <MonthlyEditor sections={sections} setSections={setSections} />
      )}

      {/* 저장 */}
      <div className="sticky bottom-3 z-10">
        <GlassCard className="p-3 flex items-center justify-between gap-3">
          <p className="text-xs text-ink-faint pl-2">
            저장 즉시 학생 화면에도 새 양식이 적용돼요.
          </p>
          <Button type="submit" disabled={pending} className="h-10 px-6">
            {pending ? "저장 중…" : "양식 저장"}
          </Button>
        </GlassCard>
      </div>
    </form>
  );
}

// ─────────────── 학기초: 단일 list ───────────────

function InitialEditor({
  questions,
  setQuestions,
}: {
  questions: EditableQuestion[];
  setQuestions: (fn: (prev: EditableQuestion[]) => EditableQuestion[]) => void;
}) {
  return (
    <GlassCard className="p-5 space-y-3">
      <ul className="space-y-2">
        {questions.map((q, i) => (
          <QuestionRow
            key={q._uid}
            index={i}
            total={questions.length}
            question={q}
            onChange={(next) =>
              setQuestions((prev) =>
                prev.map((p) => (p._uid === q._uid ? { ...p, ...next } : p)),
              )
            }
            onMove={(dir) =>
              setQuestions((prev) => moveItem(prev, i, dir))
            }
            onRemove={() =>
              setQuestions((prev) => prev.filter((p) => p._uid !== q._uid))
            }
          />
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        className="w-full bg-white/70"
        onClick={() =>
          setQuestions((prev) => [
            ...prev,
            toEditableQ({ number: prev.length + 1, question: "", type: "text" }),
          ])
        }
      >
        + 질문 추가
      </Button>
    </GlassCard>
  );
}

// ─────────────── 월별: 섹션 → 질문 ───────────────

function MonthlyEditor({
  sections,
  setSections,
}: {
  sections: EditableSection[];
  setSections: (fn: (prev: EditableSection[]) => EditableSection[]) => void;
}) {
  function updateSection(uidv: string, patch: Partial<EditableSection>) {
    setSections((prev) =>
      prev.map((s) => (s._uid === uidv ? { ...s, ...patch } : s)),
    );
  }
  function updateQuestion(
    sectionUid: string,
    questionUid: string,
    patch: Partial<EditableQuestion>,
  ) {
    setSections((prev) =>
      prev.map((s) =>
        s._uid !== sectionUid
          ? s
          : {
              ...s,
              questions: s.questions.map((q) =>
                q._uid === questionUid ? { ...q, ...patch } : q,
              ),
            },
      ),
    );
  }
  function moveQuestion(
    sectionUid: string,
    index: number,
    dir: "up" | "down",
  ) {
    setSections((prev) =>
      prev.map((s) =>
        s._uid !== sectionUid
          ? s
          : { ...s, questions: moveItem(s.questions, index, dir) },
      ),
    );
  }
  function removeQuestion(sectionUid: string, questionUid: string) {
    setSections((prev) =>
      prev.map((s) =>
        s._uid !== sectionUid
          ? s
          : { ...s, questions: s.questions.filter((q) => q._uid !== questionUid) },
      ),
    );
  }
  function addQuestion(sectionUid: string) {
    setSections((prev) =>
      prev.map((s) =>
        s._uid !== sectionUid
          ? s
          : {
              ...s,
              questions: [
                ...s.questions,
                toEditableQ({
                  number: s.questions.length + 1,
                  question: "",
                  type: "text",
                }),
              ],
            },
      ),
    );
  }
  function removeSection(uidv: string) {
    setSections((prev) => prev.filter((s) => s._uid !== uidv));
  }
  function addSection() {
    setSections((prev) => [
      ...prev,
      { _uid: uid(), section: `새 섹션`, questions: [] },
    ]);
  }
  function moveSection(index: number, dir: "up" | "down") {
    setSections((prev) => moveItem(prev, index, dir));
  }

  return (
    <div className="space-y-4">
      {sections.map((s, si) => (
        <GlassCard key={s._uid} className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Input
              value={s.section}
              onChange={(e) => updateSection(s._uid, { section: e.target.value })}
              placeholder="섹션 이름 (예: 학교생활)"
              className="h-10 font-display text-base bg-white/70"
            />
            <div className="flex gap-1 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={si === 0}
                onClick={() => moveSection(si, "up")}
                aria-label="섹션 위로"
              >
                ↑
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={si === sections.length - 1}
                onClick={() => moveSection(si, "down")}
                aria-label="섹션 아래로"
              >
                ↓
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-coral hover:text-coral/80"
                onClick={() => removeSection(s._uid)}
              >
                섹션 삭제
              </Button>
            </div>
          </div>

          <ul className="space-y-2">
            {s.questions.map((q, qi) => (
              <QuestionRow
                key={q._uid}
                index={qi}
                total={s.questions.length}
                question={q}
                onChange={(patch) => updateQuestion(s._uid, q._uid, patch)}
                onMove={(dir) => moveQuestion(s._uid, qi, dir)}
                onRemove={() => removeQuestion(s._uid, q._uid)}
              />
            ))}
          </ul>

          <Button
            type="button"
            variant="outline"
            className="w-full bg-white/70"
            onClick={() => addQuestion(s._uid)}
          >
            + 이 섹션에 질문 추가
          </Button>
        </GlassCard>
      ))}

      <Button
        type="button"
        variant="outline"
        className="w-full bg-white/70 border-dashed"
        onClick={addSection}
      >
        + 새 섹션 추가
      </Button>
    </div>
  );
}

// ─────────────── 질문 한 줄 ───────────────

function QuestionRow({
  index,
  total,
  question,
  onChange,
  onMove,
  onRemove,
}: {
  index: number;
  total: number;
  question: EditableQuestion;
  onChange: (patch: Partial<EditableQuestion>) => void;
  onMove: (dir: "up" | "down") => void;
  onRemove: () => void;
}) {
  const kind: QuestionType =
    question.type === "friends"
      ? "friends"
      : question.type === "rating" ||
          question.question.includes("☆") ||
          question.question.includes("⭐")
        ? "rating"
        : "text";

  const setKind = (next: QuestionType) => {
    if (next === "rating") onChange({ type: "rating", max: 5 });
    else if (next === "friends") onChange({ type: "friends", max: FRIENDS_MAX });
    else onChange({ type: "text", max: undefined });
  };

  return (
    <li className="rounded-2xl border border-ink/8 bg-white/55 p-3">
      <div className="flex items-start gap-2">
        <span className="w-9 h-9 grid place-items-center rounded-xl bg-haze text-xs tabular text-ink-soft shrink-0">
          {index + 1}
        </span>
        <div className="flex-1 space-y-2 min-w-0">
          <Textarea
            value={question.question}
            onChange={(e) => onChange({ question: e.target.value })}
            placeholder="질문 문구를 입력하세요"
            rows={2}
            className="bg-white/80 text-sm resize-none"
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-soft">
            <div
              role="radiogroup"
              aria-label="응답 방식"
              className="inline-flex rounded-xl bg-haze p-0.5"
            >
              {KIND_OPTIONS.map((o) => {
                const active = kind === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setKind(o.value)}
                    className={`h-7 rounded-[10px] px-2.5 transition-all ${
                      active
                        ? "bg-white text-ink shadow-sm"
                        : "text-ink-faint hover:text-ink"
                    }`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
            <span className="text-ink-faint">
              {kind === "rating"
                ? "학생은 별 1~5개로 응답"
                : kind === "friends"
                  ? `학생은 이름·이유를 짝지어 최대 ${FRIENDS_MAX}명까지 · 따로 묻던 '이유' 문항은 지워도 돼요`
                  : "학생은 자유롭게 글로 응답"}
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-1 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={index === 0}
            onClick={() => onMove("up")}
            aria-label="위로"
            className="h-7 px-2"
          >
            ↑
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={index === total - 1}
            onClick={() => onMove("down")}
            aria-label="아래로"
            className="h-7 px-2"
          >
            ↓
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onRemove}
            aria-label="삭제"
            className="h-7 px-2 text-coral hover:text-coral/80"
          >
            ×
          </Button>
        </div>
      </div>
    </li>
  );
}

const KIND_OPTIONS: { value: QuestionType; label: string }[] = [
  { value: "text", label: "글" },
  { value: "rating", label: "별점 1~5" },
  { value: "friends", label: "친구 이름+이유" },
];

// ─────────────── util ───────────────

function moveItem<T>(arr: T[], i: number, dir: "up" | "down"): T[] {
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= arr.length) return arr;
  const next = arr.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
