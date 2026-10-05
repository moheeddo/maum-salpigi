import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { decryptName } from "@/lib/crypto/pii";
import { restoreNames } from "@/lib/ai/redact";

const RISK_WEIGHT = { low: 0, medium: 5, high: 10 } as const;

export type PriorityRow = {
  studentId: string;
  studentName: string;
  classNumber: number;
  riskLevel: "low" | "medium" | "high";
  summary: string;
  riskReasons: string[];
  changeDirection?: "improving" | "stable" | "declining" | "volatile";
  monthLabel: string | null;
  responseId: string;
  priorityScore: number;
};

/**
 * 학급별로 학생당 가장 최근 분석을 가져오고,
 * 위험도 + 변화방향 + 시간(최신성)으로 우선순위 점수 계산.
 */
export async function getPrioritizedStudents(
  classId: string,
  limit = 3,
): Promise<PriorityRow[]> {
  // 학생별 최신 분석 한 건씩
  const rows = await db
    .select({
      studentId: schema.students.id,
      studentName: schema.students.name,
      classNumber: schema.students.classNumber,
      analysisId: schema.analyses.id,
      summary: schema.analyses.summary,
      riskLevel: schema.analyses.riskLevel,
      riskReasons: schema.analyses.riskReasons,
      changeFromLast: schema.analyses.changeFromLast,
      monthLabel: schema.sessions.monthLabel,
      responseId: schema.responses.id,
      submittedAt: schema.responses.submittedAt,
      rn: sql<number>`row_number() over (
        partition by ${schema.students.id}
        order by ${schema.responses.submittedAt} desc
      )`.as("rn"),
    })
    .from(schema.students)
    .leftJoin(
      schema.responses,
      eq(schema.students.id, schema.responses.studentId),
    )
    .leftJoin(
      schema.analyses,
      eq(schema.analyses.responseId, schema.responses.id),
    )
    .leftJoin(
      schema.sessions,
      eq(schema.responses.sessionId, schema.sessions.id),
    )
    .where(eq(schema.students.classId, classId));

  const latestPerStudent = rows.filter((r) => r.rn === 1 && r.analysisId);

  // AI 글 속 "친구-N번" 토큰을 이름으로 — 명부는 위 조회에 이미 있다
  const roster = Array.from(
    new Map(
      rows.map((r) => [
        r.studentId,
        { id: r.studentId, classNumber: r.classNumber, name: decryptName(r.studentName) },
      ]),
    ).values(),
  );

  const scored: PriorityRow[] = latestPerStudent.map((r) => {
    const risk = (r.riskLevel ?? "low") as keyof typeof RISK_WEIGHT;
    const changeRaw = r.changeFromLast as
      | { direction: "improving" | "stable" | "declining" | "volatile" }
      | null;
    const changePenalty =
      changeRaw?.direction === "declining"
        ? 4
        : changeRaw?.direction === "volatile"
        ? 2
        : 0;
    const score = RISK_WEIGHT[risk] + changePenalty;

    return {
      studentId: r.studentId,
      studentName: decryptName(r.studentName),
      classNumber: r.classNumber,
      riskLevel: risk,
      summary: restoreNames(r.summary ?? "", roster),
      riskReasons: ((r.riskReasons as string[] | null) ?? []).map((t) => restoreNames(t, roster)),
      changeDirection: changeRaw?.direction,
      monthLabel: r.monthLabel ?? null,
      responseId: r.responseId ?? "",
      priorityScore: score,
    };
  });

  return scored
    .filter((s) => s.priorityScore > 0)
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, limit);
}

/** 미응답 학생 (활성 세션 기준) */
export async function getUnsubmittedStudents(
  classId: string,
  sessionId: string,
) {
  const all = await db
    .select()
    .from(schema.students)
    .where(eq(schema.students.classId, classId));

  const submitted = await db
    .select({ studentId: schema.responses.studentId })
    .from(schema.responses)
    .where(
      and(
        eq(schema.responses.sessionId, sessionId),
        eq(schema.responses.isDraft, false),
      ),
    );

  const submittedSet = new Set(submitted.map((r) => r.studentId));
  return all
    .filter((s) => !submittedSet.has(s.id))
    .map((s) => ({ ...s, name: decryptName(s.name) }));
}
