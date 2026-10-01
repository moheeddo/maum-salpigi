/**
 * 1단계 인코더/디코더 — AI 호출 전 학급 명부 실명을 토큰으로 치환하고,
 * AI 응답의 토큰을 다시 실명/학생 ID로 복원한다.
 *
 * 핵심: AI 모델 제공사(Upstage) 로그/캐시/모니터링에는
 * 학급 명부의 실명이 단 1바이트도 남지 않도록 한다.
 */

export type ClassmateMini = {
  id: string;
  classNumber: number;
  name: string; // 평문(이미 복호화 완료된 값)
};

export type NameMap = {
  byName: Map<string, string>;
  byToken: Map<string, ClassmateMini>;
};

const TOKEN_RE = /친구-(\d{1,3})번/g;

/** 학급명부 → "친구-N번" 토큰 매핑 생성. 본인은 별도 가명 사용. */
export function buildNameMap(classmates: ClassmateMini[]): NameMap {
  const byName = new Map<string, string>();
  const byToken = new Map<string, ClassmateMini>();
  for (const c of classmates) {
    if (!c.name || !c.name.trim()) continue;
    const token = `친구-${c.classNumber}번`;
    byName.set(c.name.trim(), token);
    byToken.set(token, c);
  }
  return { byName, byToken };
}

/** 본문 텍스트에서 학급명부 실명을 토큰으로 치환한다. */
export function redactText(text: string, map: NameMap): string {
  if (!text) return text;
  const names = Array.from(map.byName.keys()).sort(
    (a, b) => b.length - a.length,
  );
  let out = text;
  for (const name of names) {
    const token = map.byName.get(name)!;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "g"), token);
  }
  return out;
}

/**
 * AI가 반환한 친구 이름이 학급명부 토큰인지 판별.
 * - 토큰이면 → 매칭된 학급 친구의 실명/ID 반환
 * - 학급 외 친구 실명이면 → 그대로 (학급명부에 없으므로 안전)
 */
export function resolveFriendName(
  friendName: string,
  map: NameMap,
): { name: string; classmate: ClassmateMini | null } {
  const trimmed = friendName.trim();
  if (map.byToken.has(trimmed)) {
    const c = map.byToken.get(trimmed)!;
    return { name: c.name, classmate: c };
  }
  TOKEN_RE.lastIndex = 0;
  const m = TOKEN_RE.exec(trimmed);
  if (m) {
    const num = Number(m[1]);
    for (const c of map.byToken.values()) {
      if (c.classNumber === num) return { name: c.name, classmate: c };
    }
  }
  return { name: trimmed, classmate: null };
}

/**
 * 친구 문항의 "이름" 칸 값을 학급 명부 실명으로 맞춘다 (칸 전체가 이름일 때만 — 본문엔 쓰지 않음).
 * - 공백 무시 후 실명과 같으면 그 실명
 * - 성을 뺀 이름("민수")이 반에서 딱 한 명과 맞으면 그 학생 실명("김민수")
 * - 그 외(동명이인·학급 외 친구·오타)는 원문 그대로
 * 그래야 redactText가 토큰으로 바꿔 실명이 AI로 나가지 않고, 교우관계도 학생에 연결된다.
 */
export function canonicalClassmateName(
  raw: string,
  classmates: ClassmateMini[],
): string {
  const squash = (x: string) => x.replace(/\s+/g, "");
  const v = squash(raw);
  if (!v) return raw;
  const named = classmates.filter((c) => squash(c.name));
  const exact = named.find((c) => squash(c.name) === v);
  if (exact) return exact.name.trim();
  const byGiven = named.filter((c) => {
    const n = squash(c.name);
    return n.length >= 3 && n.slice(1) === v;
  });
  return byGiven.length === 1 ? byGiven[0].name.trim() : raw;
}
