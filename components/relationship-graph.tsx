"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { GraphData } from "@/lib/dashboard/relationships";
import { monthName } from "@/lib/sessions/months";

type Props = {
  data: GraphData;
};

const SIZE = 560;
const NODE_R = 18;
const FOCUS_R = 22;
const POPULAR_MIN = 3; // 이 수 이상에게 좋아함 받으면 "인기"
const DISLIKE_MIN = 3; // 이 수 이상에게 불편함 받으면 "관심 필요"

const CLOSE_COLOR = "oklch(0.6 0.15 250)"; // 파랑 = 좋아함
const UNCOMF_COLOR = "oklch(0.65 0.16 25)"; // 빨강 = 불편함

/**
 * 학급 교우관계 SVG 그래프.
 * - 노드(학생)를 원형 배치
 * - 좋아함 = 파란 실선 화살표, 불편함 = 빨간 점선 화살표 (방향: 누가 → 누구를)
 * - 노드 색은 "받은" 표 기준: 불편함 받음 = 빨강(우선), 좋아함 받음 = 파랑, 받은 표 없음 = 흰색/회색
 * - 3명 이상에게 좋아함 받은 학생(인기) / 불편함 받은 학생(관심 필요)을 노드 강조 + 하단 목록으로 표시
 * - 노드 호버 시 해당 학생의 관계만 강조, 클릭 → 학생 상담 기록으로 이동
 * - 성 생략·오타로 추정해 이은 이름은 별도 목록으로 (선생님이 확인할 수 있게)
 */
export function RelationshipGraph({ data }: Props) {
  const [focusId, setFocusId] = useState<string | null>(null);
  // 종합 보기 — 여러 달이 겹치면 반복된 관계를 굵게
  const aggregate = data.monthLabel === null && data.monthCount > 1;

  // 3명 이상에게 좋아함 받은 학생 (받은 수 내림차순)
  const popular = useMemo(
    () =>
      data.nodes
        .filter((n) => n.closeIn >= POPULAR_MIN)
        .sort((a, b) => b.closeIn - a.closeIn),
    [data.nodes],
  );
  // 3명 이상에게 불편함 받은 학생
  const disliked = useMemo(
    () =>
      data.nodes
        .filter((n) => n.uncomfortableIn >= DISLIKE_MIN)
        .sort((a, b) => b.uncomfortableIn - a.uncomfortableIn),
    [data.nodes],
  );

  if (data.nodes.length === 0) {
    return (
      <div className="text-sm text-zinc-500 py-12 text-center">
        등록된 학생이 없어요.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 범례 */}
      <div className="flex items-center gap-x-4 gap-y-2 text-xs text-ink-faint flex-wrap">
        <span className="flex items-center gap-1.5">
          <svg width="24" height="8" aria-hidden>
            <line x1="0" y1="4" x2="17" y2="4" stroke={CLOSE_COLOR} strokeWidth="2" />
            <path d="M17,1 L23,4 L17,7 z" fill={CLOSE_COLOR} />
          </svg>
          좋아함 (→)
        </span>
        <span className="flex items-center gap-1.5">
          <svg width="24" height="8" aria-hidden>
            <line
              x1="0"
              y1="4"
              x2="17"
              y2="4"
              stroke={UNCOMF_COLOR}
              strokeWidth="2"
              strokeDasharray="3 2"
            />
            <path d="M17,1 L23,4 L17,7 z" fill={UNCOMF_COLOR} />
          </svg>
          불편함 (→)
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block w-3.5 h-3.5 rounded-full"
            style={{ background: "oklch(0.97 0.03 250)", boxShadow: `0 0 0 1.5px ${CLOSE_COLOR}` }}
          />
          좋아함 받음
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block w-3.5 h-3.5 rounded-full"
            style={{ background: "oklch(0.97 0.04 25)", boxShadow: `0 0 0 1.5px ${UNCOMF_COLOR}` }}
          />
          불편함 받음
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block w-3.5 h-3.5 rounded-full"
            style={{
              background: "oklch(0.92 0.08 250)",
              boxShadow: `0 0 0 2px ${CLOSE_COLOR}`,
            }}
          />
          여러 명이 좋아함 (3+)
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block w-3.5 h-3.5 rounded-full"
            style={{
              background: "oklch(0.94 0.06 25)",
              boxShadow: `0 0 0 2px ${UNCOMF_COLOR}`,
            }}
          />
          여러 명이 불편 (3+)
        </span>
        {aggregate && (
          <span className="flex items-center gap-1.5">
            <svg width="24" height="8" aria-hidden>
              <line x1="0" y1="4" x2="24" y2="4" stroke="oklch(0.55 0.03 250)" strokeWidth="4" strokeLinecap="round" />
            </svg>
            굵을수록 여러 달 반복
          </span>
        )}
      </div>

      <div className="rounded-2xl bg-white/40 ring-1 ring-ink/5 overflow-x-auto overflow-y-hidden -mx-1 sm:mx-0">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="block h-auto"
          style={{
            aspectRatio: "1 / 1",
            width: "100%",
            minWidth: "320px",
          }}
        >
          <defs>
            <marker
              id="arrow-close"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerUnits="userSpaceOnUse"
              markerWidth="10"
              markerHeight="10"
              orient="auto"
            >
              <path d="M0,0 L10,5 L0,10 z" fill={CLOSE_COLOR} />
            </marker>
            <marker
              id="arrow-uncomf"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerUnits="userSpaceOnUse"
              markerWidth="10"
              markerHeight="10"
              orient="auto"
            >
              <path d="M0,0 L10,5 L0,10 z" fill={UNCOMF_COLOR} />
            </marker>
          </defs>

          {/* 엣지 — 방향 화살표. focus 모드면 관련 엣지만 강조 */}
          {data.edges.map((e, i) => {
            const from = data.nodes.find((n) => n.id === e.from);
            const to = data.nodes.find((n) => n.id === e.to);
            if (!from || !to) return null;

            const involved = !focusId || focusId === e.from || focusId === e.to;
            const repeat = aggregate ? e.months.length : 1;
            const opacity = focusId
              ? involved
                ? 0.9
                : 0.05
              : aggregate
                ? repeat > 1
                  ? 0.7
                  : 0.3
                : 0.45;
            const isClose = e.sentiment === "close";
            const stroke = isClose ? CLOSE_COLOR : UNCOMF_COLOR;
            const width =
              (involved ? 1.8 : 1.2) + Math.min(repeat - 1, 3) * 1.1;

            // 노드 경계에서 시작/끝 (화살촉이 원에 가려지지 않도록)
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            const ux = dx / len;
            const uy = dy / len;
            const startX = from.x + ux * NODE_R;
            const startY = from.y + uy * NODE_R;
            const endX = to.x - ux * (NODE_R + 5);
            const endY = to.y - uy * (NODE_R + 5);

            // 약간 곡선으로 (양방향 관계가 겹치지 않게)
            const mx = (startX + endX) / 2;
            const my = (startY + endY) / 2;
            const offset = Math.min(20, len * 0.08);
            const cx = mx - uy * offset;
            const cy = my + ux * offset;

            return (
              <path
                key={i}
                d={`M ${startX} ${startY} Q ${cx} ${cy} ${endX} ${endY}`}
                fill="none"
                stroke={stroke}
                strokeWidth={width}
                strokeLinecap="round"
                strokeOpacity={opacity}
                strokeDasharray={isClose ? undefined : "4 3"}
                markerEnd={
                  involved
                    ? isClose
                      ? "url(#arrow-close)"
                      : "url(#arrow-uncomf)"
                    : undefined
                }
              >
                <title>
                  {`${from.classNumber}번 ${from.name} → ${to.classNumber}번 ${to.name} · ${
                    isClose ? "좋아함" : "불편함"
                  } · ${e.months.map(monthName).join(", ")}${
                    e.writtenAs.length > 0 ? ` · '${e.writtenAs.join("', '")}'(이)라고 적음 — 추정` : ""
                  }`}
                </title>
              </path>
            );
          })}

          {/* 노드 */}
          {data.nodes.map((n) => {
            const popularNode = n.closeIn >= POPULAR_MIN;
            const dislikedNode = n.uncomfortableIn >= DISLIKE_MIN;
            const receivedUncomf = n.uncomfortableIn > 0;
            const receivedClose = n.closeIn > 0;
            const isFocused = focusId === n.id;
            const dim = focusId !== null && focusId !== n.id;

            // 받은 표 기준 — 불편함(빨강) 우선, 다음 좋아함(파랑), 없으면 흰색/회색
            const fill = dislikedNode
              ? "oklch(0.95 0.06 25)"
              : receivedUncomf
              ? "oklch(0.97 0.04 25)"
              : popularNode
              ? "oklch(0.95 0.07 250)"
              : receivedClose
              ? "oklch(0.97 0.03 250)"
              : "oklch(0.99 0 0)";
            const stroke = receivedUncomf
              ? UNCOMF_COLOR
              : receivedClose
              ? CLOSE_COLOR
              : "oklch(0.75 0 0)";
            const emphasized = popularNode || dislikedNode;
            const strokeWidth = emphasized
              ? isFocused
                ? 4
                : 3
              : isFocused
              ? 2.5
              : 1.5;

            return (
              <g
                key={n.id}
                opacity={dim ? 0.3 : 1}
                onMouseEnter={() => setFocusId(n.id)}
                onMouseLeave={() => setFocusId(null)}
                style={{ cursor: "pointer" }}
              >
                <Link href={`/admin/students/${n.id}`}>
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={isFocused ? FOCUS_R : NODE_R}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                  />
                  <text
                    x={n.x}
                    y={n.y - 2}
                    textAnchor="middle"
                    fontSize="10"
                    fill="currentColor"
                    fontWeight="bold"
                  >
                    {n.classNumber}
                  </text>
                  <text
                    x={n.x}
                    y={n.y + 9}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="currentColor"
                  >
                    {n.name.length > 4 ? n.name.slice(0, 3) + "…" : n.name}
                  </text>
                </Link>

                {/* 좋아함 받은 수 배지 (3+) — 우상단 파랑 */}
                {popularNode && (
                  <g style={{ pointerEvents: "none" }}>
                    <circle
                      cx={n.x + 15}
                      cy={n.y - 15}
                      r="8"
                      fill={CLOSE_COLOR}
                      stroke="white"
                      strokeWidth="1.5"
                    >
                      <title>{`${n.closeIn}명에게 좋아하는 친구로 꼽힘`}</title>
                    </circle>
                    <text
                      x={n.x + 15}
                      y={n.y - 12}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="bold"
                      fill="white"
                    >
                      {n.closeIn}
                    </text>
                  </g>
                )}

                {/* 불편함 받은 수 배지 (3+) — 우하단 빨강 */}
                {dislikedNode && (
                  <g style={{ pointerEvents: "none" }}>
                    <circle
                      cx={n.x + 15}
                      cy={n.y + 15}
                      r="8"
                      fill={UNCOMF_COLOR}
                      stroke="white"
                      strokeWidth="1.5"
                    >
                      <title>{`${n.uncomfortableIn}명에게 불편한 관계로 꼽힘`}</title>
                    </circle>
                    <text
                      x={n.x + 15}
                      y={n.y + 18}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="bold"
                      fill="white"
                    >
                      {n.uncomfortableIn}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* 3명 이상 강조 목록 */}
      {(popular.length > 0 || disliked.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          {popular.length > 0 && (
            <div
              className="rounded-xl p-4 space-y-2 ring-1"
              style={{
                background: "oklch(0.97 0.03 250)",
                boxShadow: "inset 0 0 0 1px oklch(0.85 0.06 250)",
              }}
            >
              <p className="font-display text-base text-[oklch(0.4_0.13_250)]">
                💙 친구들이 많이 좋아하는 학생 ({popular.length}명)
              </p>
              <p className="text-xs text-[oklch(0.45_0.1_250)] leading-relaxed">
                {aggregate
                  ? "모든 달을 합쳐 서로 다른 친구 3명 이상이 친한 친구로 꼽았어요."
                  : "3명 이상이 친한 친구로 꼽았어요."}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {popular.map((n) => (
                  <Link key={n.id} href={`/admin/students/${n.id}`}>
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-white/70 hover:bg-white transition-colors text-[oklch(0.4_0.12_250)]">
                      <span className="tabular text-ink-faint">
                        {n.classNumber}
                      </span>
                      {n.name}
                      <span className="tabular font-semibold">
                        {n.closeIn}명
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {disliked.length > 0 && (
            <div
              className="rounded-xl p-4 space-y-2 ring-1"
              style={{
                background: "oklch(0.97 0.04 28)",
                boxShadow: "inset 0 0 0 1px oklch(0.85 0.08 28)",
              }}
            >
              <p className="font-display text-base text-[oklch(0.45_0.15_28)]">
                🧡 여러 친구가 불편해하는 학생 ({disliked.length}명)
              </p>
              <p className="text-xs text-[oklch(0.48_0.12_28)] leading-relaxed">
                {aggregate
                  ? "모든 달을 합쳐 서로 다른 친구 3명 이상이 불편한 관계로 꼽았어요. 낙인이 아닌 신호로 보고, 달별 보기에서 언제부터인지 함께 살펴봐 주세요."
                  : "3명 이상이 불편한 관계로 꼽았어요. 낙인이 아닌 신호로 보고, 다음 달 응답과 함께 따로 살펴봐 주세요."}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {disliked.map((n) => (
                  <Link key={n.id} href={`/admin/students/${n.id}`}>
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-white/70 hover:bg-white transition-colors text-[oklch(0.45_0.13_28)]">
                      <span className="tabular text-ink-faint">
                        {n.classNumber}
                      </span>
                      {n.name}
                      <span className="tabular font-semibold">
                        {n.uncomfortableIn}명
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 text-sm">
        {data.isolatedIds.length > 0 && (
          <div className="glass-amber rounded-xl p-4 space-y-2">
            <p className="font-display text-base text-[oklch(0.4_0.13_70)]">
              관계 신호가 약한 학생 ({data.isolatedIds.length}명)
            </p>
            <p className="text-xs text-[oklch(0.45_0.12_70)] leading-relaxed">
              {aggregate
                ? "모든 달을 통틀어 친한 친구로 언급되지도, 언급하지도 않은 학생. 실제 고립이 아닐 수 있으니 직접 살펴봐주세요."
                : "친한 친구로 언급되지도, 언급하지도 않은 학생. 실제 고립이 아닐 수 있으니 다음 달 응답을 함께 살펴봐주세요."}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {data.nodes
                .filter((n) => data.isolatedIds.includes(n.id))
                .map((n) => (
                  <Link key={n.id} href={`/admin/students/${n.id}`}>
                    <span className="inline-block text-xs px-2.5 py-1 rounded-full bg-white/60 hover:bg-white/90 transition-colors text-ink-soft">
                      <span className="tabular text-ink-faint mr-1">
                        {n.classNumber}
                      </span>
                      {n.name}
                    </span>
                  </Link>
                ))}
            </div>
          </div>
        )}

        {data.guesses.length > 0 && (
          <div className="glass-quiet rounded-xl p-4 space-y-2">
            <p className="font-display text-base text-ink">
              이름을 추정해 이었어요 ({data.guesses.length})
            </p>
            <p className="text-xs text-ink-faint leading-relaxed">
              성을 빼거나 한 글자 틀리게 적은 이름을 우리 반 친구로 보고 그래프에 넣었어요.
              틀렸다면 그 학생 응답에서 이름을 고친 뒤 다시 분석해 주세요.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {data.guesses.map((g) => (
                <Link key={`${g.written}|${g.toId}`} href={`/admin/students/${g.toId}`}>
                  <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-white/60 hover:bg-white/90 transition-colors text-ink-soft">
                    <span className="text-ink-faint">{g.written}</span>
                    <span className="text-ink-faint">→</span>
                    <span className="tabular text-ink-faint">{g.classNumber}</span>
                    <span className="text-ink">{g.name}</span>
                    <span className="text-[10px] text-ink-faint">
                      {g.how === "typo" ? "오타 추정" : "성 생략"}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {data.externalNames.length > 0 && (
          <div className="glass-quiet rounded-xl p-4 space-y-2">
            <p className="font-display text-base text-ink">학급 외 친구 언급</p>
            <p className="text-xs text-ink-faint leading-relaxed">
              우리 반 명단의 누구와도 맞지 않는 이름. 다른 반·학년·학교 친구.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {data.externalNames.map((e, i) => (
                <span
                  key={i}
                  className={`inline-block text-xs px-2.5 py-1 rounded-full ${
                    e.sentiment === "close"
                      ? "bg-[oklch(0.95_0.05_250)] text-[oklch(0.4_0.12_250)]"
                      : "bg-[oklch(0.97_0.05_25)] text-[oklch(0.45_0.13_25)]"
                  }`}
                >
                  {e.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
