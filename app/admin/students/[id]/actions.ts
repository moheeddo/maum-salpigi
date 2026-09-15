"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getAdminSession } from "@/lib/auth/session";
import { analyzeResponse } from "@/lib/ai/analyze";
import { encrypt } from "@/lib/crypto/encryption";
import { encryptAnswers } from "@/lib/crypto/pii";
import type { AnswerMap } from "@/lib/sessions/template";
import { after } from "next/server";

async function requireAdmin() {
  const s = await getAdminSession();
  if (!s) redirect("/admin");
  return s;
}

export async function saveTeacherNote(formData: FormData) {
  const { classId } = await requireAdmin();
  const studentId = String(formData.get("studentId") ?? "");
  const noteId = String(formData.get("noteId") ?? "");
  const content = String(formData.get("content") ?? "").trim();

  // 학생 소속 확인
  const [student] = await db
    .select()
    .from(schema.students)
    .where(
      and(
        eq(schema.students.id, studentId),
        eq(schema.students.classId, classId),
      ),
    )
    .limit(1);
  if (!student) throw new Error("학생을 찾을 수 없어요.");

  if (!content) {
    if (noteId) {
      await db
        .delete(schema.teacherNotes)
        .where(eq(schema.teacherNotes.id, noteId));
    }
    revalidatePath(`/admin/students/${studentId}`);
    return;
  }

  const cipherContent = encrypt(content);

  if (noteId) {
    await db
      .update(schema.teacherNotes)
      .set({ content: cipherContent, updatedAt: new Date() })
      .where(eq(schema.teacherNotes.id, noteId));
  } else {
    await db
      .insert(schema.teacherNotes)
      .values({ studentId, content: cipherContent });
  }

  revalidatePath(`/admin/students/${studentId}`);
}

export async function deleteTeacherNote(formData: FormData) {
  await requireAdmin();
  const noteId = String(formData.get("noteId") ?? "");
  const studentId = String(formData.get("studentId") ?? "");
  if (!noteId) return;
  await db
    .delete(schema.teacherNotes)
    .where(eq(schema.teacherNotes.id, noteId));
  revalidatePath(`/admin/students/${studentId}`);
}

/** 선생님이 학생 PIN 없이 응답을 대신 입력·수정한다. 저장 즉시 제출 상태가 되고 AI 분석을 다시 돌린다. */
export async function teacherSaveResponse(formData: FormData) {
  const { classId } = await requireAdmin();
  const studentId = String(formData.get("studentId") ?? "");
  const sessionId = String(formData.get("sessionId") ?? "");
  const answers = JSON.parse(String(formData.get("answers") ?? "{}")) as AnswerMap;
  if (!studentId || !sessionId) throw new Error("학생 또는 세션 ID가 없어요.");

  const [[student], [sess]] = await Promise.all([
    db
      .select({ id: schema.students.id })
      .from(schema.students)
      .where(and(eq(schema.students.id, studentId), eq(schema.students.classId, classId)))
      .limit(1),
    db
      .select({ id: schema.sessions.id })
      .from(schema.sessions)
      .where(and(eq(schema.sessions.id, sessionId), eq(schema.sessions.classId, classId)))
      .limit(1),
  ]);
  if (!student || !sess) throw new Error("학생 또는 세션을 찾을 수 없어요.");

  const cipherAnswers = encryptAnswers(answers);
  const now = new Date();

  const [existing] = await db
    .select()
    .from(schema.responses)
    .where(and(eq(schema.responses.studentId, student.id), eq(schema.responses.sessionId, sess.id)))
    .limit(1);

  let responseId: string;
  if (existing) {
    await db
      .update(schema.responses)
      .set({
        answers: cipherAnswers,
        isDraft: false,
        submittedAt: existing.submittedAt ?? now,
        updatedAt: now,
      })
      .where(eq(schema.responses.id, existing.id));
    responseId = existing.id;
  } else {
    const [created] = await db
      .insert(schema.responses)
      .values({
        studentId: student.id,
        sessionId: sess.id,
        answers: cipherAnswers,
        isDraft: false,
        submittedAt: now,
      })
      .returning({ id: schema.responses.id });
    responseId = created.id;
  }

  after(async () => {
    try {
      await analyzeResponse(responseId);
    } catch (err) {
      console.error("[analyzeResponse] failed:", err);
    }
  });

  revalidatePath(`/admin/students/${student.id}`);
  revalidatePath("/admin/sessions");
  revalidatePath("/admin/dashboard");
  redirect(`/admin/students/${student.id}`);
}

export async function deleteResponse(formData: FormData) {
  const { classId } = await requireAdmin();
  const responseId = String(formData.get("responseId") ?? "");
  const studentId = String(formData.get("studentId") ?? "");
  if (!responseId || !studentId) throw new Error("응답 ID가 없어요.");

  const [owned] = await db
    .select({ id: schema.responses.id })
    .from(schema.responses)
    .innerJoin(
      schema.students,
      eq(schema.responses.studentId, schema.students.id),
    )
    .where(
      and(
        eq(schema.responses.id, responseId),
        eq(schema.students.id, studentId),
        eq(schema.students.classId, classId),
      ),
    )
    .limit(1);
  if (!owned) throw new Error("응답을 찾을 수 없어요.");

  // analyses·relationships는 FK cascade로 함께 삭제됨
  await db.delete(schema.responses).where(eq(schema.responses.id, responseId));

  revalidatePath(`/admin/students/${studentId}`);
  revalidatePath("/admin/sessions");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/insights");
}

export async function reanalyzeResponse(formData: FormData) {
  await requireAdmin();
  const responseId = String(formData.get("responseId") ?? "");
  const studentId = String(formData.get("studentId") ?? "");
  if (!responseId) throw new Error("응답 ID가 없어요.");

  await analyzeResponse(responseId);
  revalidatePath(`/admin/students/${studentId}`);
}
