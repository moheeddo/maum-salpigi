"use server";

import { redirect } from "next/navigation";
import { getClassSingleton } from "@/lib/auth/class";
import { isValidMasterPin, verifyPin } from "@/lib/auth/pin";
import { setAdminSession, clearAdminSession } from "@/lib/auth/session";

export async function loginAdmin(formData: FormData) {
  const masterPin = String(formData.get("masterPin") ?? "");
  if (!isValidMasterPin(masterPin)) {
    throw new Error("PIN은 8자리 숫자여야 합니다.");
  }

  const klass = await getClassSingleton();
  if (!klass) {
    redirect("/admin/setup/init");
  }

  const ok = await verifyPin(masterPin, klass.masterPinHash);
  if (!ok) {
    throw new Error("PIN이 올바르지 않습니다.");
  }

  await setAdminSession(klass.id);
  redirect("/admin/dashboard");
}

export async function logoutAdmin() {
  await clearAdminSession();
  redirect("/");
}
