import { and, desc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";

/** YYYY-MM 형식 (KST 기준) */
export function currentMonthLabel(date: Date = new Date()): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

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
    .orderBy(desc(schema.sessions.openedAt))
    .limit(1);
  return s ?? null;
}

export async function getRecentSessions(classId: string, limit = 12) {
  return db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.classId, classId))
    .orderBy(desc(schema.sessions.openedAt))
    .limit(limit);
}

export async function getSurveyTemplate(type: "initial" | "monthly") {
  const [t] = await db
    .select()
    .from(schema.surveyTemplates)
    .where(eq(schema.surveyTemplates.type, type))
    .limit(1);
  return t ?? null;
}
