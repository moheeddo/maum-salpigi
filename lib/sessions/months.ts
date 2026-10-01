// 월 라벨("YYYY-MM") 계산 — DB 없이 쓰는 순수 함수 (클라이언트·테스트에서도 import 가능)

/** YYYY-MM 형식 (KST 기준) */
export function currentMonthLabel(date: Date = new Date()): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/**
 * 세션을 열 수 있는 달 — 이번 달부터 거꾸로, 학년도 시작(3월)까지 최대 12개월.
 * 학년도보다 이른 시점이면 이번 달만.
 */
export function selectableMonths(schoolYear: number, now: Date = new Date()): string[] {
  const current = currentMonthLabel(now);
  const floor = `${schoolYear}-03`;
  const [y, m] = current.split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const label = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    if (i > 0 && label < floor) break;
    out.push(label);
  }
  return out;
}

/** "2026-09" → "9월" */
export function monthName(label: string | null | undefined): string {
  const m = /^\d{4}-(\d{2})$/.exec(label ?? "");
  return m ? `${Number(m[1])}월` : (label ?? "");
}
