import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { decrypt } from "@/lib/crypto/encryption";
import type { ClassmateMini } from "@/lib/ai/redact";

/** 학급 명부 (이름 복호화) — AI 글의 "친구-N번" 토큰을 화면에서 이름으로 되돌릴 때 쓴다 */
export async function getClassRoster(classId: string): Promise<ClassmateMini[]> {
  const rows = await db
    .select({
      id: schema.students.id,
      classNumber: schema.students.classNumber,
      name: schema.students.name,
    })
    .from(schema.students)
    .where(eq(schema.students.classId, classId));
  return rows.map((s) => ({ ...s, name: decrypt(s.name) }));
}

/** 학급은 싱글톤이다. 첫 1건만 사용. */
export async function getClassSingleton() {
  const rows = await db.select().from(schema.classes).limit(1);
  return rows[0] ?? null;
}

export async function isInitialized(): Promise<boolean> {
  return (await getClassSingleton()) !== null;
}
