import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import type { SelScores } from "@/lib/ai/schemas";
import { restoreNames } from "@/lib/ai/redact";
import { getClassRoster } from "@/lib/auth/class";

const SEL_KEYS: (keyof SelScores)[] = [
  "selfAwareness",
  "selfManagement",
  "socialAwareness",
  "relationships",
  "decisionMaking",
];

/** 학급의 학생당 가장 최근 분석을 모아 SEL 평균 + 응답자 수 */
export async function getClassSelAverage(classId: string): Promise<{
  averages: SelScores;
  studentCount: number;
}> {
  const rows = await db
    .select({
      studentId: schema.students.id,
      selScores: schema.analyses.selScores,
      submittedAt: schema.responses.submittedAt,
      rn: sql<number>`row_number() over (
        partition by ${schema.students.id}
        order by ${schema.responses.submittedAt} desc
      )`.as("rn"),
    })
    .from(schema.students)
    .innerJoin(
      schema.responses,
      eq(schema.students.id, schema.responses.studentId),
    )
    .innerJoin(
      schema.analyses,
      eq(schema.analyses.responseId, schema.responses.id),
    )
    .where(eq(schema.students.classId, classId));

  const latest = rows.filter((r) => r.rn === 1);

  const sum: SelScores = {
    selfAwareness: 0,
    selfManagement: 0,
    socialAwareness: 0,
    relationships: 0,
    decisionMaking: 0,
  };

  for (const r of latest) {
    const s = r.selScores as SelScores;
    for (const k of SEL_KEYS) sum[k] += s[k] ?? 0;
  }

  const n = latest.length || 1;
  const averages = SEL_KEYS.reduce((acc, k) => {
    acc[k] = Math.round((sum[k] / n) * 10) / 10;
    return acc;
  }, {} as SelScores);

  return { averages, studentCount: latest.length };
}

/** 최근 N일 분석에서 키워드 빈도 집계 */
export async function getKeywordTrend(
  classId: string,
  monthLabel?: string,
): Promise<{ keyword: string; count: number }[]> {
  const baseQuery = db
    .select({
      keywords: schema.analyses.keywords,
      monthLabel: schema.sessions.monthLabel,
      sessionType: schema.sessions.type,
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
    .innerJoin(
      schema.students,
      eq(schema.responses.studentId, schema.students.id),
    );

  const rows = await (monthLabel
    ? baseQuery.where(
        and(
          eq(schema.students.classId, classId),
          eq(schema.sessions.monthLabel, monthLabel),
        ),
      )
    : baseQuery
        .where(eq(schema.students.classId, classId))
        .orderBy(desc(schema.responses.submittedAt))
        .limit(50));

  const roster = await getClassRoster(classId);
  const counts = new Map<string, number>();
  for (const r of rows) {
    const kws = (r.keywords as string[] | null) ?? [];
    for (const k of kws) {
      const key = restoreNames(k.trim(), roster);
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 30);
}
