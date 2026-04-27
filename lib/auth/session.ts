import { cookies } from "next/headers";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const SECRET = process.env.MASTER_PIN_PEPPER ?? "dev-secret-please-change";
const ADMIN_COOKIE = "ais_admin";
const STUDENT_COOKIE = "ais_student";
const COOKIE_TTL_DAYS = 7;

type AdminPayload = { classId: string; iat: number };
type StudentPayload = { studentId: string; classId: string; iat: number };

function sign<T>(payload: T): string {
  const json = JSON.stringify(payload);
  const body = Buffer.from(json).toString("base64url");
  const sig = createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verify<T>(token: string): T | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", SECRET).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf-8")) as T;
  } catch {
    return null;
  }
}

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: COOKIE_TTL_DAYS * 24 * 60 * 60,
};

export async function setAdminSession(classId: string) {
  const token = sign<AdminPayload>({ classId, iat: Date.now() });
  (await cookies()).set(ADMIN_COOKIE, token, COOKIE_OPTIONS);
}

export async function getAdminSession(): Promise<AdminPayload | null> {
  const c = (await cookies()).get(ADMIN_COOKIE);
  if (!c) return null;
  return verify<AdminPayload>(c.value);
}

export async function clearAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function setStudentSession(studentId: string, classId: string) {
  const token = sign<StudentPayload>({ studentId, classId, iat: Date.now() });
  (await cookies()).set(STUDENT_COOKIE, token, COOKIE_OPTIONS);
}

export async function getStudentSession(): Promise<StudentPayload | null> {
  const c = (await cookies()).get(STUDENT_COOKIE);
  if (!c) return null;
  return verify<StudentPayload>(c.value);
}

export async function clearStudentSession() {
  (await cookies()).delete(STUDENT_COOKIE);
}

export function generateNonce(): string {
  return randomBytes(16).toString("hex");
}
