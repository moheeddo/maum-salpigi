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

const squash = (x: string) => x.replace(/\s+/g, "");

const COMPOUND_SURNAMES = new Set(["남궁", "황보", "제갈", "선우", "독고", "사공", "서문", "동방"]);

/** 성을 뺀 이름 — "김민수" → "민수", "남궁민수" → "민수". 두 글자 이하는 그대로. */
export function givenName(name: string): string {
  const n = squash(name);
  if (n.length < 3) return n;
  return n.length === 4 && COMPOUND_SURNAMES.has(n.slice(0, 2)) ? n.slice(2) : n.slice(1);
}

/** 한글 음절을 [초성, 중성, 종성] 번호로. 한글 음절이 아니면 null */
function jamoOf(ch: string): [number, number, number] | null {
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return null;
  return [Math.floor(code / 588), Math.floor((code % 588) / 28), code % 28];
}

/** 두 글자가 자모 하나만 다른가 ("청"↔"정", "청"↔"천") */
function oneJamoApart(a: string, b: string): boolean {
  const x = jamoOf(a);
  const y = jamoOf(b);
  if (!x || !y) return false;
  return (x[0] !== y[0] ? 1 : 0) + (x[1] !== y[1] ? 1 : 0) + (x[2] !== y[2] ? 1 : 0) === 1;
}

/** "정민이"·"예담이"처럼 받침 있는 이름 뒤에 붙여 부르는 "-이"를 뗀다 */
function stripCallSuffix(v: string): string {
  if (v.length < 3 || !v.endsWith("이")) return v;
  const before = jamoOf(v[v.length - 2]);
  return before && before[2] > 0 ? v.slice(0, -1) : v;
}

export type ClassmateMatch = {
  classmate: ClassmateMini;
  /** exact = 실명 그대로 · given = 성을 뺌("정민", "정민이") · typo = 자모 하나 틀림("청정우") */
  how: "exact" | "given" | "typo";
};

/**
 * 학생이 적은 이름을 학급 명부의 한 학생으로 맞춘다. 맞는 학생이 딱 한 명일 때만 — 둘 이상이면 null.
 * 1) 실명 그대로 (띄어쓰기 무시, "김정민이"처럼 부르는 "-이"가 붙어도)
 * 2) 성을 뺀 이름 — "정민", "정민이"
 * 3) 세 글자 이상에서 한 글자의 자모 하나만 틀림 — "청정우" → "정정우"
 * selfId를 주면 2)·3)에서 본인은 후보에서 뺀다(친구로 자기 이름을 적지는 않으니까).
 * 2)·3)은 추정이다 — 화면에서 학생이 적은 글자와 함께 '추정'으로 보여 선생님이 확인할 수 있게 한다.
 */
export function matchClassmate(
  raw: string,
  classmates: ClassmateMini[],
  selfId?: string,
): ClassmateMatch | null {
  const v = squash(raw);
  if (!v) return null;
  const stripped = stripCallSuffix(v);
  const named = classmates.filter((c) => squash(c.name));
  const only = (list: ClassmateMini[]) => (list.length === 1 ? list[0] : null);

  const exact = only(named.filter((c) => squash(c.name) === v)) ??
    only(named.filter((c) => squash(c.name) === stripped));
  if (exact) return { classmate: exact, how: "exact" };

  const others = named.filter((c) => c.id !== selfId);
  const given =
    only(others.filter((c) => squash(c.name).length >= 3 && givenName(c.name) === v)) ??
    only(others.filter((c) => squash(c.name).length >= 3 && givenName(c.name) === stripped));
  if (given) return { classmate: given, how: "given" };

  if (v.length >= 3) {
    const typo = only(
      others.filter((c) => {
        const n = squash(c.name);
        if (n.length !== v.length) return false;
        const diffAt = [...n].flatMap((ch, i) => (ch !== v[i] ? [i] : []));
        return diffAt.length === 1 && oneJamoApart(n[diffAt[0]], v[diffAt[0]]);
      }),
    );
    if (typo) return { classmate: typo, how: "typo" };
  }
  return null;
}

/**
 * 친구 문항의 "이름" 칸 값을 학급 명부 실명으로 맞춘다 (칸 전체가 이름일 때만 — 본문엔 쓰지 않음).
 * 맞추는 규칙은 matchClassmate — 실명 · 성 뺀 이름 · 한 글자 오타. 맞는 학생이 없거나 둘 이상이면 원문 그대로.
 * 그래야 redactText가 토큰으로 바꿔 실명이 AI로 나가지 않고, 교우관계도 학생에 연결된다.
 */
export function canonicalClassmateName(
  raw: string,
  classmates: ClassmateMini[],
  selfId?: string,
): string {
  const m = matchClassmate(raw, classmates, selfId);
  return m ? m.classmate.name.trim() : raw;
}

// ── 화면용 되돌림 ──────────────────────────────────────────────

/** 끝소리: vowel = 받침 없음 · rieul = ㄹ 받침 · batchim = 그 밖의 받침 · null = 모름 */
function endSound(word: string): "vowel" | "rieul" | "batchim" | null {
  const last = word.trim().slice(-1);
  if (!last) return null;
  const j = jamoOf(last);
  if (j) return j[2] === 0 ? "vowel" : j[2] === 8 ? "rieul" : "batchim";
  const digit = "0123456789".indexOf(last);
  if (digit >= 0) return (["batchim", "rieul", "vowel", "batchim", "vowel", "vowel", "batchim", "rieul", "rieul", "vowel"] as const)[digit];
  const up = last.toUpperCase();
  if (up >= "A" && up <= "Z") return "LR".includes(up) ? "rieul" : "MN".includes(up) ? "batchim" : "vowel";
  return null;
}

// [받침 뒤, 받침 없을 때]. 토큰("…번")은 받침이 있으니 AI는 보통 왼쪽을 쓴다.
const JOSA_PAIRS: [string, string][] = [
  ["이에요", "예요"],
  ["이랑", "랑"],
  ["이라", "라"], // 이라고·이라는·이라서 → 라고·라는·라서
  ["이나", "나"],
  ["이며", "며"],
  ["으로", "로"],
  ["은", "는"],
  ["을", "를"],
  ["과", "와"],
  ["이", "가"],
  ["아", "야"], // 부르는 말 — 성을 뺀 이름에 붙인다
];
const VOCATIVE = JOSA_PAIRS[JOSA_PAIRS.length - 1];
const JOSA_BY_FORM = new Map<string, [string, string]>();
for (const p of JOSA_PAIRS) for (const f of p) if (!JOSA_BY_FORM.has(f)) JOSA_BY_FORM.set(f, p);
// 한 글자 "이·가·아·야"는 뒤에 한글이 이어지면 조사가 아니다(그대로 둔다)
const JOSA_ALT = Array.from(JOSA_BY_FORM.keys())
  .sort((a, b) => b.length - a.length)
  .map((f) => (["이", "가", "아", "야"].includes(f) ? `${f}(?![가-힣])` : f))
  .join("|");
const RESTORE_RE = new RegExp(`(친구|학생)-(\\d{1,3})번(?:-[0-9a-fA-F]{6})?(${JOSA_ALT})?`, "g");

function attach(word: string, josa: string | undefined): string {
  if (!josa) return word;
  const pair = JOSA_BY_FORM.get(josa)!;
  const sound = endSound(word);
  if (!sound) return word + josa;
  const useVowelForm = sound === "vowel" || (sound === "rieul" && pair[0] === "으로");
  return word + (useVowelForm ? pair[1] : pair[0]);
}

/**
 * AI 글 속 "친구-N번"·"학생-N번-xxxxxx"를 학급 명부의 이름으로 되돌린다 — 선생님 화면에서만.
 * DB와 AI 쪽에는 토큰 그대로 둔다(AI에 실명이 나가지 않는 것은 그대로).
 * - 뒤에 붙은 조사는 바뀐 이름의 받침에 맞춘다: "친구-2번과의" → "이지호와의"
 * - 부르는 말은 성을 뺀 이름으로: "학생-1번-e82b14야," → "민수야,"
 * - 명부에 없는 번호는 그대로 둔다
 * - label을 주면 이름 대신 그 글자를 쓴다(학부모용 요약에서 다른 아이 이름을 가릴 때)
 */
export function restoreNames(
  text: string,
  roster: ClassmateMini[],
  label?: (c: ClassmateMini) => string,
): string {
  if (!text) return text;
  const byNumber = new Map(roster.map((c) => [c.classNumber, c]));
  return text.replace(RESTORE_RE, (whole, _kind: string, num: string, josa: string | undefined) => {
    const c = byNumber.get(Number(num));
    if (!c || !c.name.trim()) return whole;
    const shown = label ? label(c) : c.name.trim();
    if (josa && JOSA_BY_FORM.get(josa) === VOCATIVE) {
      return attach(shown === c.name.trim() ? givenName(shown) : shown, josa);
    }
    return attach(shown, josa);
  });
}
