"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getAdminSession } from "@/lib/auth/session";
import {
  currentMonthLabel,
  getActiveInitialSession,
  getActiveMonthlySession,
  getSurveyTemplate,
} from "@/lib/sessions/manage";

async function requireAdmin() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  return session;
}

export async function openInitialSession() {
  const { classId } = await requireAdmin();

  const existing = await getActiveInitialSession(classId);
  if (existing) {
    revalidatePath("/admin/sessions");
    return;
  }

  const template = await getSurveyTemplate("initial");
  if (!template) throw new Error("학기초 양식을 찾을 수 없어요. 시드를 다시 실행해주세요.");

  await db.insert(schema.sessions).values({
    classId,
    templateId: template.id,
    type: "initial",
    isOpen: true,
    monthLabel: null,
  });

  revalidatePath("/admin/sessions");
  revalidatePath("/student/forms");
}

export async function openMonthlySession() {
  const { classId } = await requireAdmin();

  const existing = await getActiveMonthlySession(classId);
  if (existing) {
    revalidatePath("/admin/sessions");
    return;
  }

  const template = await getSurveyTemplate("monthly");
  if (!template) throw new Error("월별 양식을 찾을 수 없어요. 시드를 다시 실행해주세요.");

  await db.insert(schema.sessions).values({
    classId,
    templateId: template.id,
    type: "monthly",
    isOpen: true,
    monthLabel: currentMonthLabel(),
  });

  revalidatePath("/admin/sessions");
  revalidatePath("/student/forms");
}

export async function closeSession(formData: FormData) {
  const { classId } = await requireAdmin();
  const sessionId = String(formData.get("sessionId") ?? "");
  if (!sessionId) throw new Error("세션 ID가 없어요.");

  await db
    .update(schema.sessions)
    .set({ isOpen: false, closedAt: new Date() })
    .where(
      and(
        eq(schema.sessions.id, sessionId),
        eq(schema.sessions.classId, classId),
      ),
    );

  revalidatePath("/admin/sessions");
  revalidatePath("/student/forms");
}

export async function deleteSessionResponses(formData: FormData) {
  const { classId } = await requireAdmin();
  const sessionId = String(formData.get("sessionId") ?? "");
  if (!sessionId) throw new Error("세션 ID가 없어요.");

  const [sess] = await db
    .select({ id: schema.sessions.id })
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.id, sessionId),
        eq(schema.sessions.classId, classId),
      ),
    )
    .limit(1);
  if (!sess) throw new Error("세션을 찾을 수 없어요.");

  // analyses·relationships는 FK cascade로 함께 삭제됨. 세션 자체는 유지.
  await db
    .delete(schema.responses)
    .where(eq(schema.responses.sessionId, sess.id));

  revalidatePath("/admin/sessions");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/insights");
  revalidatePath("/admin/students");
  revalidatePath("/student/forms");
}

export async function reopenSession(formData: FormData) {
  const { classId } = await requireAdmin();
  const sessionId = String(formData.get("sessionId") ?? "");
  if (!sessionId) throw new Error("세션 ID가 없어요.");

  await db
    .update(schema.sessions)
    .set({ isOpen: true, closedAt: null })
    .where(
      and(
        eq(schema.sessions.id, sessionId),
        eq(schema.sessions.classId, classId),
      ),
    );

  revalidatePath("/admin/sessions");
  revalidatePath("/student/forms");
}
