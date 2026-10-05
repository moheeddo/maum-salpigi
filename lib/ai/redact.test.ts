import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildNameMap,
  canonicalClassmateName,
  matchClassmate,
  redactText,
  resolveFriendName,
  restoreNames,
  type ClassmateMini,
} from "./redact";
import { serializeAnswers } from "./serialize";
import type { MonthlyQuestions } from "@/lib/sessions/template";

const roster: ClassmateMini[] = [
  { id: "a", classNumber: 3, name: "김민수" },
  { id: "b", classNumber: 7, name: "이지호" },
  { id: "c", classNumber: 9, name: "박지호" }, // 이름 "지호" 동명이인
  { id: "d", classNumber: 12, name: "최윤" }, // 두 글자 이름
];

test("canonicalClassmateName: 실명 그대로 / 띄어 써도", () => {
  assert.equal(canonicalClassmateName("김민수", roster), "김민수");
  assert.equal(canonicalClassmateName(" 김 민수 ", roster), "김민수");
});

test("canonicalClassmateName: 성 빼고 적어도 반에서 유일하면 실명으로", () => {
  assert.equal(canonicalClassmateName("민수", roster), "김민수");
});

test("canonicalClassmateName: 동명이인·한 글자·학급 외는 원문 유지", () => {
  assert.equal(canonicalClassmateName("지호", roster), "지호");
  assert.equal(canonicalClassmateName("윤", roster), "윤");
  assert.equal(canonicalClassmateName("옆반 서연", roster), "옆반 서연");
});

const template: MonthlyQuestions = {
  sections: [
    {
      section: "학교생활",
      questions: [
        { number: 1, question: "학교가 ☆☆☆☆☆만큼 좋아요", type: "rating", max: 5 },
        { number: 2, question: "이번 달에 가장 친하게 지낸 친구는?", type: "friends", max: 3 },
      ],
    },
  ],
};

test("serializeAnswers → redactText: 친구 문항이 이름·이유 짝으로, 실명은 토큰으로", () => {
  const answers = {
    "0:1": 4,
    "0:2": JSON.stringify([
      { name: "김민수", reason: "같이 축구를 해서" },
      { name: "이지호", reason: "" },
      { name: "", reason: "빈 줄은 빠져야 함" },
    ]),
  };
  const qa = redactText(serializeAnswers("monthly", template, answers), buildNameMap(roster));

  assert.match(qa, /Q2\. 이번 달에 가장 친하게 지낸 친구는\?\nA\. \n  1\) 이름: 친구-3번 \/ 이유: 같이 축구를 해서\n  2\) 이름: 친구-7번 \/ 이유: \(안 적음\)/);
  assert.doesNotMatch(qa, /빈 줄은 빠져야 함/);
  for (const c of roster) assert.ok(!qa.includes(c.name), `${c.name} 실명이 프롬프트에 남음`);
});

test("serializeAnswers: 친구 칸이 다 비면 미응답", () => {
  const qa = serializeAnswers("monthly", template, {
    "0:2": JSON.stringify([{ name: " ", reason: "" }]),
  });
  assert.match(qa, /Q2\. .*\nA\. \(미응답\)/);
});

test("resolveFriendName: 토큰 → 학급 학생으로 되돌림", () => {
  const map = buildNameMap(roster);
  assert.equal(resolveFriendName("친구-7번", map).classmate?.id, "b");
  assert.equal(resolveFriendName("옆반 서연", map).classmate, null);
});

// ── 이름 추정: 성 뺀 이름 · 부르는 "-이" · 한 글자 오타 ──

const bigRoster: ClassmateMini[] = [
  ...roster,
  { id: "e", classNumber: 2, name: "박정민" },
  { id: "f", classNumber: 5, name: "김예담" },
  { id: "g", classNumber: 8, name: "정정우" },
  { id: "h", classNumber: 10, name: "남궁하늘" },
];

test("matchClassmate: 성을 빼고 '-이'를 붙여 불러도 한 명이면 그 학생", () => {
  assert.deepEqual(matchClassmate("정민이", bigRoster), { classmate: bigRoster[4], how: "given" });
  assert.equal(matchClassmate("예담", bigRoster)?.classmate.id, "f");
  assert.equal(matchClassmate("예담이", bigRoster)?.classmate.id, "f");
  assert.equal(matchClassmate("하늘", bigRoster)?.classmate.id, "h"); // 두 글자 성
  assert.equal(matchClassmate("박정민이", bigRoster)?.how, "exact");
});

test("matchClassmate: 세 글자에서 자모 하나 틀린 오타는 추정", () => {
  assert.deepEqual(matchClassmate("청정우", bigRoster), { classmate: bigRoster[6], how: "typo" });
  assert.equal(matchClassmate("박정만", bigRoster)?.classmate.id, "e"); // ㅣ→ㅏ
});

test("matchClassmate: 애매하거나 많이 다르면 추정하지 않는다", () => {
  assert.equal(matchClassmate("지호", bigRoster), null); // 동명이인
  assert.equal(matchClassmate("최정우", bigRoster), null); // 첫 글자 자모 셋이 다름
  assert.equal(matchClassmate("정무", bigRoster), null); // 두 글자 오타는 너무 느슨
  assert.equal(matchClassmate("옆반 서연", bigRoster), null);
  assert.equal(matchClassmate("수이", bigRoster), null); // 받침 없는 글자 뒤 "이"는 떼지 않음
  // 지호가 둘이어도 본인을 빼면 한 명
  assert.equal(matchClassmate("지호", bigRoster, "c")?.classmate.id, "b");
  // 본인 실명은 본인으로 (실명 일치는 본인도 후보)
  assert.equal(matchClassmate("박정민", bigRoster, "e")?.classmate.id, "e");
});

test("canonicalClassmateName: 추정된 이름도 실명으로 → 토큰으로 바뀌어 AI에 실명이 안 나간다", () => {
  const raw = ["정민이", "청정우", "예담"].map((n) => canonicalClassmateName(n, bigRoster)).join(", ");
  const qa = redactText(raw, buildNameMap(bigRoster));
  assert.equal(qa, "친구-2번, 친구-8번, 친구-5번");
});

// ── 화면용 되돌림 ──

test("restoreNames: 토큰을 이름으로, 조사는 받침에 맞게", () => {
  const r = (t: string) => restoreNames(t, bigRoster);
  assert.equal(r("가장 친한 친구로 친구-7번을 꼽으며"), "가장 친한 친구로 이지호를 꼽으며");
  assert.equal(r("#친구-7번과의 근접 관계"), "#이지호와의 근접 관계");
  assert.equal(r("친구-2번과 친구-7번은 같은 모둠"), "박정민과 이지호는 같은 모둠");
  assert.equal(r("친구-7번이 먼저 다가왔다"), "이지호가 먼저 다가왔다");
  assert.equal(r("친구-2번이 먼저 다가왔다"), "박정민이 먼저 다가왔다");
  assert.equal(r("친구-7번이랑 놀았다"), "이지호랑 놀았다");
  assert.equal(r("친구-7번이라고 적었다"), "이지호라고 적었다");
  assert.equal(r("친구-7번으로 바뀌었다 / 친구-12번으로"), "이지호로 바뀌었다 / 최윤으로");
  assert.equal(r("친구-7번 학생"), "이지호 학생");
  assert.equal(r("친구-7번이번 달"), "이지호이번 달"); // 뒤에 한글이 붙은 "이"는 조사로 보지 않음
});

test("restoreNames: 본인 식별자(학생-N번-xxxxxx)도 이름으로, 부르는 말은 성 빼고", () => {
  const r = (t: string) => restoreNames(t, bigRoster);
  assert.equal(r("학생-3번-e82b14는 학교생활에 만족"), "김민수는 학교생활에 만족");
  assert.equal(r("학생-3번-e82b14은 학교생활에 만족"), "김민수는 학교생활에 만족");
  assert.equal(r("학생-3번-e82b14야, 이번 달에"), "민수야, 이번 달에");
  assert.equal(r("학생-2번-0a1b2c야, 이번 달에"), "정민아, 이번 달에");
  assert.equal(r("학생-3번 학생"), "김민수 학생");
  assert.equal(r("친구-99번과"), "친구-99번과"); // 명부에 없는 번호는 그대로
});

test("restoreNames: label로 다른 아이 이름을 가린다(학부모용)", () => {
  const label = (c: ClassmateMini) => (c.id === "a" ? c.name : "친구 A");
  assert.equal(
    restoreNames("학생-3번-e82b14는 친구-7번과 친하고 친구-7번을 좋아함", bigRoster, label),
    "김민수는 친구 A와 친하고 친구 A를 좋아함",
  );
  assert.ok(!restoreNames("친구-2번이 먼저", bigRoster, () => "친구 B").includes("박정민"));
});
