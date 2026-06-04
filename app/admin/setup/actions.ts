"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getAdminSession } from "@/lib/auth/session";
import { hashPin, generateStudentPin } from "@/lib/auth/pin";
import { encryptName } from "@/lib/crypto/pii";
import { encrypt } from "@/lib/crypto/encryption";

async function requireAdmin() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  return session;
}

export async function bulkRegisterStudents(formData: FormData) {
  const session = await requireAdmin();
  const roster = String(formData.get("roster") ?? "").trim();
  if (!roster) throw new Error("명단이 비어있어요.");

  const lines = roster
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  type Parsed = { classNumber: number; name: string; plainPin: string };
  const parsed: Parsed[] = [];
  const seenNumbers = new Set<number>();

  for (const line of lines) {
    const m = line.match(/^(\d+)\s*[,\t]\s*(.+)$/);
    if (!m) {
      throw new Error(`잘못된 형식: "${line}" — "번호,이름" 으로 입력해주세요.`);
    }
    const classNumber = Number(m[1]);
    const name = m[2].trim();
    if (!Number.isInteger(classNumber) || classNumber < 1 || classNumber > 50) {
      throw new Error(`번호는 1~50 사이여야 합니다: "${line}"`);
    }
    if (seenNumbers.has(classNumber)) {
      throw new Error(`번호가 중복돼요: ${classNumber}번`);
    }
    if (name.length === 0 || name.length > 20) {
      throw new Error(`이름이 너무 길거나 비었어요: "${line}"`);
    }
    seenNumbers.add(classNumber);
    parsed.push({ classNumber, name, plainPin: generateStudentPin() });
  }

  // 이미 등록된 출석번호와 충돌 검사 (DB unique 제약과 별개로 친절한 에러 메시지)
  const existing = await db
    .select({ classNumber: schema.students.classNumber })
    .from(schema.students)
    .where(eq(schema.students.classId, session.classId));
  const existingNumbers = new Set(existing.map((s) => s.classNumber));
  const conflicts = parsed.filter((p) => existingNumbers.has(p.classNumber));
  if (conflicts.length > 0) {
    throw new Error(
      `이미 등록된 번호가 있어요: ${conflicts.map((c) => `${c.classNumber}번`).join(", ")}. 기존 학생을 먼저 삭제하거나, 새 번호로 등록해주세요.`,
    );
  }

  await db.transaction(async (tx) => {
    for (const p of parsed) {
      const pinHash = await hashPin(p.plainPin);
      await tx.insert(schema.students).values({
        classId: session.classId,
        classNumber: p.classNumber,
        name: encryptName(p.name),
        pinHash,
        // 선생님이 언제든 다시 볼 수 있도록 평문 PIN을 암호화해 보관
        pinEnc: encrypt(p.plainPin),
      });
    }
  });

  revalidatePath("/admin/setup");
  revalidatePath("/admin/setup/print");
  redirect(`/admin/setup/print`);
}

export async function resetStudentPin(formData: FormData) {
  const session = await requireAdmin();
  const studentId = String(formData.get("studentId") ?? "");

  const [student] = await db
    .select()
    .from(schema.students)
    .where(
      and(
        eq(schema.students.id, studentId),
        eq(schema.students.classId, session.classId),
      ),
    )
    .limit(1);

  if (!student) throw new Error("학생을 찾을 수 없어요.");

  const newPin = generateStudentPin();
  const pinHash = await hashPin(newPin);

  await db
    .update(schema.students)
    .set({ pinHash, pinEnc: encrypt(newPin), pinResetAt: new Date() })
    .where(eq(schema.students.id, studentId));

  revalidatePath("/admin/setup");
  revalidatePath("/admin/setup/print");
  redirect(`/admin/setup?pin=${newPin}&n=${student.classNumber}`);
}

/**
 * 암호화 PIN이 없는(pinEnc=NULL) 기존 학생들의 PIN을 일괄 재발급한다.
 * 이전 방식(해시만 저장)으로 등록돼 화면에서 다시 볼 수 없던 학생들을
 * 새 PIN으로 발급해 열람·인쇄 가능하게 만든다.
 * 이미 암호화 PIN이 있는 학생은 건드리지 않는다.
 */
export async function reissueMissingPins() {
  const session = await requireAdmin();

  const missing = await db
    .select({ id: schema.students.id })
    .from(schema.students)
    .where(
      and(
        eq(schema.students.classId, session.classId),
        isNull(schema.students.pinEnc),
      ),
    );

  if (missing.length === 0) {
    redirect("/admin/setup");
  }

  await db.transaction(async (tx) => {
    for (const s of missing) {
      const newPin = generateStudentPin();
      const pinHash = await hashPin(newPin);
      await tx
        .update(schema.students)
        .set({ pinHash, pinEnc: encrypt(newPin), pinResetAt: new Date() })
        .where(eq(schema.students.id, s.id));
    }
  });

  revalidatePath("/admin/setup");
  revalidatePath("/admin/setup/print");
  redirect("/admin/setup/print");
}

export async function removeStudent(formData: FormData) {
  const session = await requireAdmin();
  const studentId = String(formData.get("studentId") ?? "");

  await db
    .delete(schema.students)
    .where(
      and(
        eq(schema.students.id, studentId),
        eq(schema.students.classId, session.classId),
      ),
    );

  revalidatePath("/admin/setup");
}
