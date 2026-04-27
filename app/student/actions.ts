"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getClassSingleton } from "@/lib/auth/class";
import { isValidStudentPin, verifyPin } from "@/lib/auth/pin";
import { setStudentSession, clearStudentSession } from "@/lib/auth/session";

export async function loginStudent(formData: FormData) {
  const classNumber = Number(formData.get("classNumber"));
  const pin = String(formData.get("pin") ?? "");

  if (!Number.isFinite(classNumber) || classNumber < 1 || classNumber > 50) {
    throw new Error("출석번호를 1~50 사이로 입력해주세요.");
  }
  if (!isValidStudentPin(pin)) {
    throw new Error("PIN은 4자리 숫자입니다.");
  }

  const klass = await getClassSingleton();
  if (!klass) throw new Error("학급이 아직 준비되지 않았어요.");

  const [student] = await db
    .select()
    .from(schema.students)
    .where(
      and(
        eq(schema.students.classId, klass.id),
        eq(schema.students.classNumber, classNumber),
      ),
    )
    .limit(1);

  if (!student) {
    throw new Error("출석번호를 다시 확인해 주세요.");
  }

  const ok = await verifyPin(pin, student.pinHash);
  if (!ok) {
    throw new Error("PIN이 맞지 않아요. 선생님께 살짝 말해주세요.");
  }

  await setStudentSession(student.id, klass.id);
  redirect("/student/forms");
}

export async function logoutStudent() {
  await clearStudentSession();
  redirect("/");
}
