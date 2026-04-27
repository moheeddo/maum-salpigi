import { db, schema } from "@/lib/db/client";

/** 학급은 싱글톤이다. 첫 1건만 사용. */
export async function getClassSingleton() {
  const rows = await db.select().from(schema.classes).limit(1);
  return rows[0] ?? null;
}

export async function isInitialized(): Promise<boolean> {
  return (await getClassSingleton()) !== null;
}
