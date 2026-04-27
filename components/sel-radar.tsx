"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import type { SelScores } from "@/lib/ai/schemas";

type Props = {
  scores: SelScores;
  height?: number;
};

const LABELS: Record<keyof SelScores, string> = {
  selfAwareness: "자기인식",
  selfManagement: "자기관리",
  socialAwareness: "사회적 인식",
  relationships: "관계기술",
  decisionMaking: "의사결정",
};

export function SelRadar({ scores, height = 200 }: Props) {
  const data = (Object.keys(LABELS) as (keyof SelScores)[]).map((k) => ({
    label: LABELS[k],
    value: scores[k],
  }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
        <PolarGrid stroke="currentColor" strokeOpacity={0.2} />
        <PolarAngleAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: "currentColor" }}
        />
        <PolarRadiusAxis
          angle={90}
          domain={[0, 5]}
          tick={{ fontSize: 9, fill: "currentColor", opacity: 0.5 }}
        />
        <Radar
          dataKey="value"
          stroke="oklch(0.55 0.16 250)"
          fill="oklch(0.62 0.14 250)"
          fillOpacity={0.32}
          strokeWidth={1.6}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}
