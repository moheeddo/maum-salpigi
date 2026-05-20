"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getAdminSession } from "@/lib/auth/session";
import { analyzeResponse } from "@/lib/ai/analyze";
import { encrypt } from "@/lib/crypto/encryption";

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

export async function reanalyzeResponse(formData: FormData) {
  await requireAdmin();
  const responseId = String(formData.get("responseId") ?? "");
  const studentId = String(formData.get("studentId") ?? "");
  if (!responseId) throw new Error("응답 ID가 없어요.");

  await analyzeResponse(responseId);
  revalidatePath(`/admin/students/${studentId}`);
}
