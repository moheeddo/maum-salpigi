import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filledFriends,
  isAnswered,
  parseFriends,
  type Question,
} from "./template";
import { currentMonthLabel, monthName, selectableMonths } from "./months";

const friendsQ: Question = { number: 3, question: "친한 친구는?", type: "friends", max: 3 };
const textQ: Question = { number: 2, question: "만족하는 점은?", type: "text" };

test("parseFriends: JSON 배열을 이름·이유 쌍으로", () => {
  const v = JSON.stringify([
    { name: "김민수", reason: "같이 축구해서" },
    { name: "", reason: "" },
  ]);
  assert.deepEqual(parseFriends(v), [
    { name: "김민수", reason: "같이 축구해서" },
    { name: "", reason: "" },
  ]);
});

test("parseFriends: 예전 글형 답변은 이름 한 칸으로 보존", () => {
  assert.deepEqual(parseFriends("민수, 지호"), [{ name: "민수, 지호", reason: "" }]);
});

test("parseFriends: 비었거나 숫자면 빈 배열, 이상한 원소는 걸러냄", () => {
  assert.deepEqual(parseFriends(undefined), []);
  assert.deepEqual(parseFriends(""), []);
  assert.deepEqual(parseFriends(3), []);
  assert.deepEqual(parseFriends(JSON.stringify([null, 1, { name: 5 }])), [
    { name: "", reason: "" },
  ]);
});

test("filledFriends: 이름 있는 칸만, 공백 정리", () => {
  const v = JSON.stringify([
    { name: "  김민수 ", reason: " 착해서 " },
    { name: " ", reason: "이유만 적음" },
  ]);
  assert.deepEqual(filledFriends(v), [{ name: "김민수", reason: "착해서" }]);
});

test("isAnswered: 친구 문항은 빈 줄만 있으면 미응답", () => {
  assert.equal(isAnswered(friendsQ, JSON.stringify([{ name: "", reason: "" }])), false);
  assert.equal(isAnswered(friendsQ, JSON.stringify([{ name: "김민수", reason: "" }])), true);
  assert.equal(isAnswered(textQ, "  "), false);
  assert.equal(isAnswered(textQ, "급식"), true);
  assert.equal(isAnswered({ number: 1, question: "☆", type: "rating" }, 0), false);
  assert.equal(isAnswered({ number: 1, question: "☆", type: "rating" }, 4), true);
});

test("currentMonthLabel: KST 기준 (UTC 9/30 15:00 = KST 10/1 00:00)", () => {
  assert.equal(currentMonthLabel(new Date("2026-09-30T14:59:00Z")), "2026-09");
  assert.equal(currentMonthLabel(new Date("2026-09-30T15:00:00Z")), "2026-10");
});

test("selectableMonths: 이번 달부터 학년도 3월까지", () => {
  assert.deepEqual(selectableMonths(2026, new Date("2026-10-01T03:00:00Z")), [
    "2026-10", "2026-09", "2026-08", "2026-07", "2026-06", "2026-05", "2026-04", "2026-03",
  ]);
});

test("selectableMonths: 해를 넘긴 1~2월도 같은 학년도로", () => {
  const months = selectableMonths(2026, new Date("2027-02-10T03:00:00Z"));
  assert.equal(months[0], "2027-02");
  assert.equal(months.at(-1), "2026-03");
  assert.equal(months.length, 12);
});

test("selectableMonths: 학년도 시작 전이면 이번 달만", () => {
  assert.deepEqual(selectableMonths(2027, new Date("2027-02-10T03:00:00Z")), ["2027-02"]);
});

test("monthName", () => {
  assert.equal(monthName("2026-09"), "9월");
  assert.equal(monthName("2026-10"), "10월");
  assert.equal(monthName(null), "");
});
