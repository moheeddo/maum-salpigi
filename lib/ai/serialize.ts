import type {
  AnswerMap,
  InitialQuestions,
  MonthlyQuestions,
} from "@/lib/sessions/template";
import { filledFriends, flattenQuestions } from "@/lib/sessions/template";

/**
 * 응답을 AI에 전달할 자연어 문답으로 직렬화.
 * 별점은 "★★★☆☆ (3/5)" 형태로, 친구 문항은 "1) 이름: … / 이유: …" 줄로.
 */
export function serializeAnswers(
  type: "initial" | "monthly",
  template: InitialQuestions | MonthlyQuestions,
  answers: AnswerMap,
): string {
  const flat = flattenQuestions(type, template);
  const lines: string[] = [];
  let lastSection: string | undefined = undefined;

  for (const { key, question, sectionTitle } of flat) {
    if (sectionTitle && sectionTitle !== lastSection) {
      lines.push("");
      lines.push(`[${sectionTitle}]`);
      lastSection = sectionTitle;
    }

    const a = answers[key];
    const isRating = question.type === "rating";
    const labelText = isRating
      ? question.question.replace(/☆+/g, "").trim()
      : question.question;

    const friends = question.type === "friends" ? filledFriends(a) : [];
    const answerText = isRating
      ? typeof a === "number" && a > 0
        ? `${"★".repeat(a)}${"☆".repeat((question.max ?? 5) - a)} (${a}/${question.max ?? 5})`
        : "(미응답)"
      : question.type === "friends"
      ? friends.length > 0
        ? friends
            .map((f, i) => `\n  ${i + 1}) 이름: ${f.name} / 이유: ${f.reason || "(안 적음)"}`)
            .join("")
        : "(미응답)"
      : typeof a === "string" && a.trim()
      ? a.trim()
      : "(미응답)";

    lines.push(`Q${question.number}. ${labelText}`);
    lines.push(`A. ${answerText}`);
  }

  return lines.join("\n");
}

/** 익명 ID 생성 — 학생 ID 앞 8자리 + 학번 (실명 노출 금지) */
export function pseudonymOf(studentId: string, classNumber: number): string {
  const short = studentId.replace(/-/g, "").slice(0, 6);
  return `학생-${classNumber}번-${short}`;
}
