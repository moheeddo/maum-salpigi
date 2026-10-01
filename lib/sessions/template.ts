// 시드 JSON의 형태를 타입화

export type QuestionType = "rating" | "text" | "friends";

export type Question = {
  number: number;
  question: string;
  type?: QuestionType;
  /** rating: 별 개수 / friends: 적을 수 있는 친구 수 */
  max?: number;
};

export type Section = {
  section: string;
  questions: Question[];
};

export type InitialQuestions = {
  grade?: string;
  questions: Question[];
};

export type MonthlyQuestions = {
  subtitle?: string;
  sections: Section[];
};

/** 답변 키: 단일 폼은 "1", "2", ... / 섹션 폼은 "0:1", "0:2", "1:1" 등 (섹션:번호) */
export type AnswerMap = Record<string, string | number>;

export function flattenQuestions(
  type: "initial" | "monthly",
  data: InitialQuestions | MonthlyQuestions,
): Array<{ key: string; question: Question; sectionTitle?: string }> {
  if (type === "initial") {
    const d = data as InitialQuestions;
    return d.questions.map((q) => ({ key: String(q.number), question: q }));
  }
  const d = data as MonthlyQuestions;
  return d.sections.flatMap((s, sIdx) =>
    s.questions.map((q) => ({
      key: `${sIdx}:${q.number}`,
      question: q,
      sectionTitle: s.section,
    })),
  );
}

// ─────────────── 친구(이름+이유) 문항 ───────────────

export const FRIENDS_MAX = 3;
/** 이름 칸 글자 수 — 한국 이름(2~4자) 한 명만 들어가게 해서 "민수,지호"처럼 두 명을 한 칸에 못 적게 */
export const FRIEND_NAME_MAX = 4;

export type FriendEntry = { name: string; reason: string };

/**
 * friends 답변은 [{name, reason}] JSON 문자열로 저장한다 (문자열이어야 응답 암호화 대상이 됨).
 * 예전 글형 답변("민수, 지호")이 들어와도 깨지지 않도록 이름 한 칸으로 받아준다.
 */
export function parseFriends(value: string | number | undefined): FriendEntry[] {
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
        .map((e) => ({
          name: typeof e.name === "string" ? e.name : "",
          reason: typeof e.reason === "string" ? e.reason : "",
        }));
    }
  } catch {
    // 레거시 평문
  }
  return [{ name: value, reason: "" }];
}

/** 이름이 적힌 칸만 (표시·AI 전달용) */
export function filledFriends(value: string | number | undefined): FriendEntry[] {
  return parseFriends(value)
    .map((e) => ({ name: e.name.trim(), reason: e.reason.trim() }))
    .filter((e) => e.name);
}

export function isAnswered(
  question: Question,
  value: string | number | undefined,
): boolean {
  if (question.type === "friends") return filledFriends(value).length > 0;
  if (typeof value === "number") return value > 0;
  return typeof value === "string" && value.trim().length > 0;
}
