import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";

const SECRET = process.env.MASTER_PIN_PEPPER ?? "dev-secret-please-change";
const FLASH_COOKIE = "ais_flash";

function sign(payload: unknown): string {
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

/** 단발성 데이터 저장 (다음 페이지에서 1회 읽고 삭제) */
export async function setFlash<T>(data: T): Promise<void> {
  (await cookies()).set(FLASH_COOKIE, sign(data), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 5, // 5분 안에 보지 않으면 만료
  });
}

/** Server Component에서 읽기 전용. 쿠키 자체는 5분 후 자동 만료. */
export async function readFlash<T>(): Promise<T | null> {
  const c = (await cookies()).get(FLASH_COOKIE);
  if (!c) return null;
  return verify<T>(c.value);
}

/** Server Action에서 호출. 명시적으로 즉시 삭제. */
export async function clearFlash(): Promise<void> {
  (await cookies()).delete(FLASH_COOKIE);
}
