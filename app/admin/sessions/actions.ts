"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getAdminSession } from "@/lib/auth/session";
import {
  currentMonthLabel,
  getActiveInitialSession,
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

/**
 * 고른 달의 쪽지상담을 연다 (기본: 이번 달).
 * 그 달 세션이 이미 있으면 새로 만들지 않고 다시 연다 — 같은 달이 둘로 갈라지면
 * 교우관계(monthLabel 기준)가 섞이기 때문. 다른 달이 열려 있어도 함께 열 수 있다.
 */
export async function openMonthlySession(formData: FormData) {
  const { classId } = await requireAdmin();

  const current = currentMonthLabel();
  const monthLabel = String(formData.get("monthLabel") ?? "").trim() || current;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthLabel)) {
    throw new Error("달 형식이 잘못됐어요.");
  }
  if (monthLabel > current) {
    throw new Error("아직 오지 않은 달은 열 수 없어요.");
  }

  const [existing] = await db
    .select()
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.classId, classId),
        eq(schema.sessions.type, "monthly"),
        eq(schema.sessions.monthLabel, monthLabel),
      ),
    )
    .orderBy(desc(schema.sessions.openedAt))
    .limit(1);

  if (existing) {
    if (!existing.isOpen) {
      await db
        .update(schema.sessions)
        .set({ isOpen: true, closedAt: null })
        .where(eq(schema.sessions.id, existing.id));
    }
  } else {
    const template = await getSurveyTemplate("monthly");
    if (!template) throw new Error("월별 양식을 찾을 수 없어요. 시드를 다시 실행해주세요.");

    await db.insert(schema.sessions).values({
      classId,
      templateId: template.id,
      type: "monthly",
      isOpen: true,
      monthLabel,
    });
  }

  revalidatePath("/admin/sessions");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/students");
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

/**
 * 세션 기록 자체를 지운다 — 실수로 연 빈 세션 정리용.
 * 응답이 하나라도 있으면 거부한다(학생 기록 보호). 먼저 "응답 삭제"를 거쳐야 한다.
 */
export async function deleteSession(formData: FormData) {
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
  if (!sess) {
    revalidatePath("/admin/sessions");
    return;
  }

  const [anyResponse] = await db
    .select({ id: schema.responses.id })
    .from(schema.responses)
    .where(eq(schema.responses.sessionId, sess.id))
    .limit(1);
  if (anyResponse) {
    throw new Error("응답이 있는 세션은 지울 수 없어요. 먼저 '응답 삭제'를 해주세요.");
  }

  await db.delete(schema.sessions).where(eq(schema.sessions.id, sess.id));

  revalidatePath("/admin/sessions");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/students");
  revalidatePath("/student/forms");
}
