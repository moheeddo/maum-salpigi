// 시드 JSON의 형태를 타입화

export type Question = {
  number: number;
  question: string;
  type?: "rating" | "text";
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
