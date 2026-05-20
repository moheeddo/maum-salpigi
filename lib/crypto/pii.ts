import { decrypt, encrypt } from "./encryption";
import type { AnswerMap } from "@/lib/sessions/template";

export function encryptName(name: string): string {
  return encrypt(name);
}

export function decryptName(stored: string | null | undefined): string {
  return decrypt(stored);
}

export function decryptStudent<T extends { name: string }>(s: T): T {
  return { ...s, name: decrypt(s.name) };
}

export function decryptStudents<T extends { name: string }>(arr: T[]): T[] {
  return arr.map(decryptStudent);
}

export function encryptAnswers(answers: AnswerMap): AnswerMap {
  const out: AnswerMap = {};
  for (const [k, v] of Object.entries(answers)) {
    if (typeof v === "string") {
      out[k] = v.trim() === "" ? v : encrypt(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function decryptAnswers(answers: AnswerMap): AnswerMap {
  const out: AnswerMap = {};
  for (const [k, v] of Object.entries(answers)) {
    out[k] = typeof v === "string" ? decrypt(v) : v;
  }
  return out;
}
