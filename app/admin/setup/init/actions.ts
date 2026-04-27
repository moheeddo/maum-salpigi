"use server";

import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db/client";
import { hashPin, isValidMasterPin } from "@/lib/auth/pin";
import { setAdminSession } from "@/lib/auth/session";
import { isInitialized } from "@/lib/auth/class";

export async function initializeClass(formData: FormData) {
  if (await isInitialized()) {
    redirect("/admin");
  }

  const className = String(formData.get("className") ?? "").trim();
  const schoolYear = Number(formData.get("schoolYear"));
  const masterPin = String(formData.get("masterPin") ?? "");
  const masterPinConfirm = String(formData.get("masterPinConfirm") ?? "");

  if (!className || className.length < 2 || className.length > 30) {
    throw new Error("학급 이름을 2~30자로 입력해주세요.");
  }
  if (!Number.isFinite(schoolYear) || schoolYear < 2020 || schoolYear > 2050) {
    throw new Error("학년도가 올바르지 않습니다.");
  }
  if (!isValidMasterPin(masterPin)) {
    throw new Error("마스터 PIN은 8자리 숫자여야 합니다.");
  }
  if (masterPin !== masterPinConfirm) {
    throw new Error("마스터 PIN이 일치하지 않습니다.");
  }

  const masterPinHash = await hashPin(masterPin);

  const [created] = await db
    .insert(schema.classes)
    .values({
      name: className,
      schoolYear,
      masterPinHash,
    })
    .returning();

  await setAdminSession(created.id);
  redirect("/admin/dashboard");
}
