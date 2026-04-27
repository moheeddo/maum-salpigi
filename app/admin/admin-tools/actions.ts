"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getAdminSession } from "@/lib/auth/session";
import { hashPin, isValidMasterPin, verifyPin } from "@/lib/auth/pin";

async function requireAdminClass() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  const [klass] = await db
    .select()
    .from(schema.classes)
    .where(eq(schema.classes.id, session.classId))
    .limit(1);
  if (!klass) redirect("/admin/setup/init");
  return { session, klass };
}

export async function changeMasterPin(formData: FormData) {
  const { klass } = await requireAdminClass();
  const current = String(formData.get("currentPin") ?? "");
  const next = String(formData.get("newPin") ?? "");
  const confirm = String(formData.get("confirmPin") ?? "");

  if (!isValidMasterPin(current) || !isValidMasterPin(next)) {
    throw new Error("PIN은 8자리 숫자여야 합니다.");
  }
  if (next !== confirm) {
    throw new Error("새 PIN이 일치하지 않습니다.");
  }

  const ok = await verifyPin(current, klass.masterPinHash);
  if (!ok) {
    throw new Error("현재 PIN이 맞지 않아요.");
  }

  const newHash = await hashPin(next);
  await db
    .update(schema.classes)
    .set({ masterPinHash: newHash })
    .where(eq(schema.classes.id, klass.id));

  revalidatePath("/admin/admin-tools");
}

/**
 * 학기말/학년말 데이터 초기화.
 * 학생·세션·응답·분석·노트·관계 모두 제거.
 * 학급 자체와 마스터 PIN, 시드된 surveyTemplates는 유지.
 */
export async function resetForNewYear(formData: FormData) {
  const { klass } = await requireAdminClass();
  const confirmText = String(formData.get("confirmText") ?? "");
  const confirmPin = String(formData.get("confirmPin") ?? "");

  if (confirmText !== "초기화") {
    throw new Error('확인 문구에 "초기화"라고 정확히 입력해주세요.');
  }
  if (!isValidMasterPin(confirmPin)) {
    throw new Error("마스터 PIN을 입력해주세요.");
  }
  const ok = await verifyPin(confirmPin, klass.masterPinHash);
  if (!ok) throw new Error("마스터 PIN이 맞지 않아요.");

  await db.transaction(async (tx) => {
    await tx
      .delete(schema.students)
      .where(eq(schema.students.classId, klass.id));
    await tx
      .delete(schema.sessions)
      .where(eq(schema.sessions.classId, klass.id));
    // students/sessions 삭제 시 cascade로 responses/analyses/relationships/teacherNotes 함께 삭제됨
  });

  revalidatePath("/admin/dashboard");
  redirect("/admin/dashboard");
}
