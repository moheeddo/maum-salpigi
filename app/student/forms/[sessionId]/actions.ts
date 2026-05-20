"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getStudentSession } from "@/lib/auth/session";
import type { AnswerMap } from "@/lib/sessions/template";
import { analyzeResponse } from "@/lib/ai/analyze";
import { encryptAnswers } from "@/lib/crypto/pii";
import { after } from "next/server";

async function requireStudent() {
  const s = await getStudentSession();
  if (!s) redirect("/student");
  return s;
}

async function loadSessionAndResponse(sessionId: string, studentId: string) {
  const [sess] = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.id, sessionId))
    .limit(1);
  if (!sess) throw new Error("세션을 찾을 수 없어요.");
  if (!sess.isOpen) throw new Error("이 세션은 닫혔어요.");

  const [existing] = await db
    .select()
    .from(schema.responses)
    .where(
      and(
        eq(schema.responses.sessionId, sessionId),
        eq(schema.responses.studentId, studentId),
      ),
    )
    .limit(1);

  return { sess, existing };
}

export async function autoSaveDraft(formData: FormData): Promise<{ ok: true }> {
  const me = await requireStudent();
  const sessionId = String(formData.get("sessionId") ?? "");
  const answersJson = String(formData.get("answers") ?? "{}");
  if (!sessionId) throw new Error("세션 ID가 없어요.");

  const answers = JSON.parse(answersJson) as AnswerMap;
  const cipherAnswers = encryptAnswers(answers);

  const { sess, existing } = await loadSessionAndResponse(
    sessionId,
    me.studentId,
  );

  if (existing && !existing.isDraft) {
    // 이미 제출된 응답은 더 이상 수정 불가 (드래프트만 자동 저장)
    return { ok: true };
  }

  if (existing) {
    await db
      .update(schema.responses)
      .set({ answers: cipherAnswers, updatedAt: new Date() })
      .where(eq(schema.responses.id, existing.id));
  } else {
    await db.insert(schema.responses).values({
      studentId: me.studentId,
      sessionId: sess.id,
      answers: cipherAnswers,
      isDraft: true,
    });
  }

  return { ok: true };
}

export async function submitResponse(formData: FormData) {
  const me = await requireStudent();
  const sessionId = String(formData.get("sessionId") ?? "");
  const answersJson = String(formData.get("answers") ?? "{}");
  if (!sessionId) throw new Error("세션 ID가 없어요.");

  const answers = JSON.parse(answersJson) as AnswerMap;
  const cipherAnswers = encryptAnswers(answers);

  const { sess, existing } = await loadSessionAndResponse(
    sessionId,
    me.studentId,
  );

  const now = new Date();

  let responseId: string;

  if (existing) {
    if (!existing.isDraft) {
      // 이미 제출 — 그냥 done으로 보냄
      redirect("/student/done");
    }
    await db
      .update(schema.responses)
      .set({
        answers: cipherAnswers,
        isDraft: false,
        submittedAt: now,
        updatedAt: now,
      })
      .where(eq(schema.responses.id, existing.id));
    responseId = existing.id;
  } else {
    const [created] = await db
      .insert(schema.responses)
      .values({
        studentId: me.studentId,
        sessionId: sess.id,
        answers: cipherAnswers,
        isDraft: false,
        submittedAt: now,
      })
      .returning({ id: schema.responses.id });
    responseId = created.id;
  }

  // 응답 후 백그라운드에서 AI 분석 (학생은 즉시 완료 화면으로)
  after(async () => {
    try {
      await analyzeResponse(responseId);
    } catch (err) {
      console.error("[analyzeResponse] failed:", err);
    }
  });

  revalidatePath("/student/forms");
  redirect("/student/done");
}
