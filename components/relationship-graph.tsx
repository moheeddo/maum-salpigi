"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { GraphData } from "@/lib/dashboard/relationships";

type Props = {
  data: GraphData;
};

const SIZE = 560;

/**
 * 학급 교우관계 SVG 그래프.
 * - 노드(학생)를 원형 배치
 * - close = 파란 호, uncomfortable = 빨간 호
 * - 노드 호버 시 해당 학생의 관계만 강조
 * - 노드 클릭 → 학생 카르테로 이동
 */
export function RelationshipGraph({ data }: Props) {
  const [focusId, setFocusId] = useState<string | null>(null);

  const isolatedSet = useMemo(
    () => new Set(data.isolatedIds),
    [data.isolatedIds],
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
      <div className="flex items-center justify-between text-xs text-ink-faint flex-wrap gap-3">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="flex items-center gap-1.5">
            <svg width="16" height="6">
              <line
                x1="0"
                y1="3"
                x2="16"
                y2="3"
                stroke="oklch(0.6 0.15 250)"
                strokeWidth="2"
              />
            </svg>
            친한 친구
          </span>
          <span className="flex items-center gap-1.5">
            <svg width="16" height="6">
              <line
                x1="0"
                y1="3"
                x2="16"
                y2="3"
                stroke="oklch(0.65 0.16 25)"
                strokeWidth="2"
                strokeDasharray="3 2"
              />
            </svg>
            불편한 관계
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-full bg-amber/50 ring-1 ring-amber" />
            관계 신호 약함
          </span>
        </div>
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
          {/* 엣지 — focus 모드면 관련 엣지만 강조 */}
          {data.edges.map((e, i) => {
            const from = data.nodes.find((n) => n.id === e.from);
            const to = data.nodes.find((n) => n.id === e.to);
            if (!from || !to) return null;

            const involved = !focusId || focusId === e.from || focusId === e.to;
            const opacity = focusId ? (involved ? 0.85 : 0.05) : 0.4;
            const stroke =
              e.sentiment === "close"
                ? "oklch(0.6 0.15 250)"
                : "oklch(0.65 0.16 25)";

            // 약간 곡선으로
            const mx = (from.x + to.x) / 2;
            const my = (from.y + to.y) / 2;
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            const offset = Math.min(20, len * 0.08);
            const cx = mx - (dy / len) * offset;
            const cy = my + (dx / len) * offset;

            return (
              <path
                key={i}
                d={`M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`}
                fill="none"
                stroke={stroke}
                strokeWidth={involved ? 1.8 : 1.2}
                strokeOpacity={opacity}
                strokeDasharray={e.sentiment === "uncomfortable" ? "4 3" : undefined}
              />
            );
          })}

          {/* 노드 */}
          {data.nodes.map((n) => {
            const isolated = isolatedSet.has(n.id);
            const hasUncomfortable = n.uncomfortableIn > 0 || n.uncomfortableOut > 0;
            const isFocused = focusId === n.id;
            const dim = focusId !== null && focusId !== n.id;

            const fill = isolated
              ? "oklch(0.96 0.07 80)"
              : hasUncomfortable
              ? "oklch(0.97 0.05 25)"
              : "oklch(0.98 0.02 250)";
            const stroke = isolated
              ? "oklch(0.74 0.14 75)"
              : hasUncomfortable
              ? "oklch(0.65 0.16 25)"
              : "oklch(0.55 0.12 250)";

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
                    r={isFocused ? 22 : 18}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isFocused ? 2.5 : 1.5}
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

                {/* close 인기도 표시 (받은 close가 3+ 일 때) */}
                {n.closeIn >= 3 && (
                  <circle
                    cx={n.x + 14}
                    cy={n.y - 14}
                    r="6"
                    fill="oklch(0.85 0.18 240)"
                    stroke="white"
                    strokeWidth="1.5"
                  >
                    <title>{n.closeIn}명에게 친한 친구로 언급됨</title>
                  </circle>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 text-sm">
        {data.isolatedIds.length > 0 && (
          <div className="glass-amber rounded-xl p-4 space-y-2">
            <p className="font-display text-base text-[oklch(0.4_0.13_70)]">
              관계 신호가 약한 학생 ({data.isolatedIds.length}명)
            </p>
            <p className="text-xs text-[oklch(0.45_0.12_70)] leading-relaxed">
              친한 친구로 언급되지도, 언급하지도 않은 학생. 실제 고립이 아닐 수
              있으니 다음 달 응답을 함께 살펴봐주세요.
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

        {data.externalNames.length > 0 && (
          <div className="glass-quiet rounded-xl p-4 space-y-2">
            <p className="font-display text-base text-ink">
              학급 외 친구 언급
            </p>
            <p className="text-xs text-ink-faint leading-relaxed">
              우리 반 명단에 없는 이름. 다른 반·학년·학교 친구.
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
