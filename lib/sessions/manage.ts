import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";

export { currentMonthLabel, selectableMonths } from "./months";

export async function getActiveInitialSession(classId: string) {
  const [s] = await db
    .select()
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.classId, classId),
        eq(schema.sessions.type, "initial"),
        eq(schema.sessions.isOpen, true),
      ),
    )
    .orderBy(desc(schema.sessions.openedAt))
    .limit(1);
  return s ?? null;
}

/** 열린 월별 세션이 여럿이면(지난 달 보충 등) 가장 최근 달을 대표로 */
export async function getActiveMonthlySession(classId: string) {
  const [s] = await db
    .select()
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.classId, classId),
        eq(schema.sessions.type, "monthly"),
        eq(schema.sessions.isOpen, true),
      ),
    )
    .orderBy(desc(schema.sessions.monthLabel), desc(schema.sessions.openedAt))
    .limit(1);
  return s ?? null;
}

/** 열린 세션 전부 — 학기초 먼저, 월별은 최근 달부터 */
export async function getOpenSessions(classId: string) {
  const rows = await db
    .select()
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.classId, classId),
        eq(schema.sessions.isOpen, true),
      ),
    )
    .orderBy(desc(schema.sessions.openedAt));
  return rows.sort((a, b) => {
    if (a.type !== b.type) return a.type === "initial" ? -1 : 1;
    return (b.monthLabel ?? "").localeCompare(a.monthLabel ?? "");
  });
}

export async function getRecentSessions(classId: string, limit = 12) {
  return db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.classId, classId))
    .orderBy(desc(schema.sessions.openedAt))
    .limit(limit);
}

/** 같은 type의 양식이 여러 버전이면 최신본 (응답이 달린 옛 버전은 지난 세션용으로 보존됨) */
export async function getSurveyTemplate(type: "initial" | "monthly") {
  const [t] = await db
    .select()
    .from(schema.surveyTemplates)
    .where(eq(schema.surveyTemplates.type, type))
    .orderBy(desc(schema.surveyTemplates.createdAt))
    .limit(1);
  return t ?? null;
}
