import { generateStructured } from "./upstage";
import { and, desc, eq, lt, ne } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import type {
  AnswerMap,
  InitialQuestions,
  MonthlyQuestions,
} from "@/lib/sessions/template";
import { flattenQuestions, parseFriends } from "@/lib/sessions/template";
import { AnalysisSchema } from "./schemas";
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompts";
import { serializeAnswers, pseudonymOf } from "./serialize";
import {
  buildNameMap,
  matchClassmate,
  redactText,
  resolveFriendName,
} from "./redact";
import { decryptAnswers, encryptName } from "@/lib/crypto/pii";
import { decrypt } from "@/lib/crypto/encryption";

/**
 * 응답 1건을 분석한다.
 * - 이전 분석들(학기초 + 직전 월별 최대 2개)을 컨텍스트로 함께 전달
 * - 응답에 학생 실명을 보내지 않고 가명으로 보냄
 * - analyses 테이블에 결과 저장 (이미 있으면 갱신)
 */
export async function analyzeResponse(responseId: string): Promise<void> {
  const [row] = await db
    .select({
      response: schema.responses,
      session: schema.sessions,
      template: schema.surveyTemplates,
      student: schema.students,
    })
    .from(schema.responses)
    .innerJoin(
      schema.sessions,
      eq(schema.responses.sessionId, schema.sessions.id),
    )
    .innerJoin(
      schema.surveyTemplates,
      eq(schema.sessions.templateId, schema.surveyTemplates.id),
    )
    .innerJoin(
      schema.students,
      eq(schema.responses.studentId, schema.students.id),
    )
    .where(eq(schema.responses.id, responseId))
    .limit(1);

  if (!row) throw new Error("응답을 찾을 수 없어요.");
  if (row.response.isDraft) {
    // 드래프트는 분석하지 않음
    return;
  }

  const pseudonym = pseudonymOf(row.student.id, row.student.classNumber);

  // 학급 명부를 미리 복호화해 인코더 매핑 생성
  const classmatesRaw = await db
    .select()
    .from(schema.students)
    .where(eq(schema.students.classId, row.student.classId));
  const classmates = classmatesRaw.map((s) => ({
    id: s.id,
    classNumber: s.classNumber,
    name: decrypt(s.name),
  }));
  const nameMap = buildNameMap(classmates);

  // 응답 답변은 DB에 암호화돼 있으므로 복호화 후 직렬화 → 학급 이름 토큰 치환
  const templateQuestions = row.template.questions as
    | InitialQuestions
    | MonthlyQuestions;
  const plaintextAnswers = decryptAnswers(row.response.answers as AnswerMap);
  // 친구 문항의 이름 칸은 명부 실명으로 맞춘다("민수"·"정민이"·"청정우" → 실명) — 그래야 아래에서 토큰으로 바뀐다.
  // 성 생략·오타로 맞춘 것은 학생이 적은 글자를 기억해 교우관계에 남긴다 — 교우관계도에서 '추정'으로 보인다.
  const guessedSpelling = new Map<string, string>(); // 학생 ID → 학생이 적은 글자
  const exactIds = new Set<string>();
  for (const { key, question } of flattenQuestions(row.session.type, templateQuestions)) {
    if (question.type !== "friends") continue;
    const entries = parseFriends(plaintextAnswers[key]);
    if (entries.length === 0) continue;
    plaintextAnswers[key] = JSON.stringify(
      entries.map((e) => {
        const m = matchClassmate(e.name, classmates, row.student.id);
        if (!m) return e;
        if (m.how === "exact") exactIds.add(m.classmate.id);
        else guessedSpelling.set(m.classmate.id, e.name.trim());
        return { ...e, name: m.classmate.name.trim() };
      }),
    );
  }
  for (const id of exactIds) guessedSpelling.delete(id);
  const rawQA = serializeAnswers(
    row.session.type,
    templateQuestions,
    plaintextAnswers,
  );
  const questionsAndAnswers = redactText(rawQA, nameMap);

  // 이전 분석 컨텍스트 — 같은 학생의 다른 응답들
  let initialContext: string | null = null;
  let previousAnalyses: string | null = null;

  if (row.session.type === "monthly") {
    // 학기초 응답 요약 가져오기
    const [initial] = await db
      .select({
        analysis: schema.analyses,
        session: schema.sessions,
      })
      .from(schema.analyses)
      .innerJoin(
        schema.responses,
        eq(schema.analyses.responseId, schema.responses.id),
      )
      .innerJoin(
        schema.sessions,
        eq(schema.responses.sessionId, schema.sessions.id),
      )
      .where(
        and(
          eq(schema.responses.studentId, row.student.id),
          eq(schema.sessions.type, "initial"),
        ),
      )
      .limit(1);
    if (initial) initialContext = initial.analysis.summary;

    // 직전 월별 분석 최대 2개 — 이 달보다 앞선 달만 (지난 달을 나중에 받아도 순서가 맞게)
    const prev = await db
      .select({
        analysis: schema.analyses,
        session: schema.sessions,
      })
      .from(schema.analyses)
      .innerJoin(
        schema.responses,
        eq(schema.analyses.responseId, schema.responses.id),
      )
      .innerJoin(
        schema.sessions,
        eq(schema.responses.sessionId, schema.sessions.id),
      )
      .where(
        and(
          eq(schema.responses.studentId, row.student.id),
          eq(schema.sessions.type, "monthly"),
          ne(schema.responses.id, row.response.id),
          row.session.monthLabel
            ? lt(schema.sessions.monthLabel, row.session.monthLabel)
            : undefined,
        ),
      )
      .orderBy(desc(schema.sessions.monthLabel), desc(schema.responses.submittedAt))
      .limit(2);

    if (prev.length > 0) {
      previousAnalyses = prev
        .map(
          (p) =>
            `[${p.session.monthLabel}] ${p.analysis.summary} (위험도: ${p.analysis.riskLevel})`,
        )
        .join("\n");
    }
  }

  const userPrompt = buildUserPrompt({
    pseudonym,
    surveyType: row.session.type,
    monthLabel: row.session.monthLabel,
    questionsAndAnswers,
    initialContext,
    previousAnalyses,
  });

  const { object, model: modelVersion } = await generateStructured({
    schema: AnalysisSchema,
    system: SYSTEM_PROMPT,
    prompt: userPrompt,
    temperature: 0.3,
  });

  // upsert: 이미 분석이 있으면 갱신
  const existing = await db
    .select()
    .from(schema.analyses)
    .where(eq(schema.analyses.responseId, row.response.id))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(schema.analyses)
      .set({
        summary: object.summary,
        riskLevel: object.riskLevel,
        riskReasons: object.riskReasons,
        selScores: object.selScores,
        keywords: object.keywords,
        coachingSuggestion: object.coachingSuggestion,
        changeFromLast: object.changeFromLast,
        modelVersion,
      })
      .where(eq(schema.analyses.responseId, row.response.id));
  } else {
    await db.insert(schema.analyses).values({
      responseId: row.response.id,
      summary: object.summary,
      riskLevel: object.riskLevel,
      riskReasons: object.riskReasons,
      selScores: object.selScores,
      keywords: object.keywords,
      coachingSuggestion: object.coachingSuggestion,
      changeFromLast: object.changeFromLast,
      modelVersion,
    });
  }

  // 교우관계 업데이트 — 기존 관계는 이번 응답 것만 삭제 후 재삽입
  await db
    .delete(schema.relationships)
    .where(eq(schema.relationships.responseId, row.response.id));

  if (object.namedFriends.length > 0 && row.session.monthLabel) {
    // AI는 학급 친구를 "친구-N번" 토큰으로 반환 → 디코더로 학급 학생 ID에 연결.
    // 학급 외 친구는 토큰이 아닌 실명 → toName 컬럼에 암호화 저장.
    // 이름을 추정해 맞춘 친구는 toName에 학생이 적은 글자를 남긴다(실명과 다르면 화면이 '추정'으로 표시).
    await db.insert(schema.relationships).values(
      object.namedFriends.map((f) => {
        const resolved = resolveFriendName(f.name, nameMap);
        const written =
          (resolved.classmate && guessedSpelling.get(resolved.classmate.id)) ?? resolved.name;
        return {
          fromStudentId: row.student.id,
          toName: encryptName(written),
          toStudentId: resolved.classmate?.id ?? null,
          sentiment: f.sentiment,
          monthLabel: row.session.monthLabel!,
          responseId: row.response.id,
        };
      }),
    );
  }
}
