import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildNameMap,
  canonicalClassmateName,
  redactText,
  resolveFriendName,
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
