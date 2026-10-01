import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { decryptName, decryptStudents } from "@/lib/crypto/pii";

export type GraphNode = {
  id: string;
  classNumber: number;
  name: string;
  x: number;
  y: number;
  closeIn: number; // 좋아함으로 꼽아준 서로 다른 학생 수
  uncomfortableIn: number;
  closeOut: number; // 이 학생이 꼽은 서로 다른 학생 수
  uncomfortableOut: number;
};

export type GraphEdge = {
  from: string;
  to: string;
  sentiment: "close" | "uncomfortable";
  /** 이 관계가 나온 달들 (오름차순). 달별 보기면 1개, 종합이면 여러 개일 수 있다 */
  months: string[];
};

export type GraphData = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  isolatedIds: string[];
  /** null = 모든 달 종합 */
  monthLabel: string | null;
  /** 그래프에 들어간 달 수 (종합일 때 의미 있음) */
  monthCount: number;
  externalNames: { name: string; sentiment: "close" | "uncomfortable" }[];
};

/**
 * 학급 내 교우관계 그래프 데이터.
 * - 학생을 원형 배치 (출석번호순)
 * - 학급 내부 매칭된 관계만 엣지로 — (누가, 누구를, 감정) 단위로 묶고 나온 달을 모은다
 * - 받은/준 수는 관계 행 수가 아니라 "서로 다른 학생 수" — 종합에서 같은 친구가
 *   석 달 꼽았다고 "3명에게 꼽힘"이 되지 않게
 * - 학급 외 친구는 별도 리스트로
 * - monthLabel 없으면 모든 달 종합
 */
export async function getRelationshipGraph(
  classId: string,
  monthLabel?: string,
): Promise<GraphData> {
  const studentsRaw = await db
    .select()
    .from(schema.students)
    .where(eq(schema.students.classId, classId))
    .orderBy(asc(schema.students.classNumber));
  const students = decryptStudents(studentsRaw);

  // 같은 학급 학생들의 응답에서 추출된 관계만
  const studentIdSet = new Set(students.map((s) => s.id));
  const allRels = (
    await db
      .select()
      .from(schema.relationships)
      .where(
        monthLabel ? eq(schema.relationships.monthLabel, monthLabel) : undefined,
      )
  ).filter((r) => studentIdSet.has(r.fromStudentId));

  const internalRels = allRels.filter((r) => r.toStudentId !== null);

  // 노드 위치 계산 — 원형 배치
  const N = students.length;
  const radius = N <= 6 ? 140 : N <= 12 ? 180 : 220;
  const centerX = 280;
  const centerY = 280;

  const nodes: GraphNode[] = students.map((s, i) => {
    const angle = (i / N) * 2 * Math.PI - Math.PI / 2;
    return {
      id: s.id,
      classNumber: s.classNumber,
      name: s.name,
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
      closeIn: 0,
      uncomfortableIn: 0,
      closeOut: 0,
      uncomfortableOut: 0,
    };
  });

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // 엣지: from-to-sentiment 단위로 묶고 달을 모은다
  const edgeMap = new Map<string, GraphEdge>();
  for (const r of internalRels) {
    if (!r.toStudentId || r.toStudentId === r.fromStudentId) continue;
    if (!nodeMap.has(r.toStudentId)) continue;
    const key = `${r.fromStudentId}|${r.toStudentId}|${r.sentiment}`;
    const edge =
      edgeMap.get(key) ??
      ({ from: r.fromStudentId, to: r.toStudentId, sentiment: r.sentiment, months: [] } as GraphEdge);
    if (!edge.months.includes(r.monthLabel)) edge.months.push(r.monthLabel);
    edgeMap.set(key, edge);
  }
  const edges = Array.from(edgeMap.values());
  for (const e of edges) e.months.sort();

  // 통계 — 엣지가 이미 (from,to,sentiment) 유일이므로 엣지 수 = 서로 다른 학생 수
  for (const e of edges) {
    const fromNode = nodeMap.get(e.from)!;
    const toNode = nodeMap.get(e.to)!;
    if (e.sentiment === "close") {
      fromNode.closeOut++;
      toNode.closeIn++;
    } else {
      fromNode.uncomfortableOut++;
      toNode.uncomfortableIn++;
    }
  }

  // 고립: 들어오는·나가는 close 관계가 모두 0
  const isolatedIds = nodes
    .filter((n) => n.closeIn === 0 && n.closeOut === 0)
    .map((n) => n.id);

  // 학급 외 친구 (응답에 언급됐지만 매칭 안 된)
  const externalCounts = new Map<string, "close" | "uncomfortable">();
  for (const r of allRels) {
    if (r.toStudentId !== null) continue;
    const plainName = decryptName(r.toName);
    if (!externalCounts.has(plainName)) {
      externalCounts.set(plainName, r.sentiment);
    }
  }
  const externalNames = Array.from(externalCounts.entries()).map(
    ([name, sentiment]) => ({ name, sentiment }),
  );

  return {
    nodes,
    edges,
    isolatedIds,
    monthLabel: monthLabel ?? null,
    monthCount: new Set(allRels.map((r) => r.monthLabel)).size,
    externalNames,
  };
}

/** 이 학급에 교우관계 기록이 있는 달 (최근 달부터) */
export async function getRelationshipMonths(classId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ monthLabel: schema.relationships.monthLabel })
    .from(schema.relationships)
    .innerJoin(
      schema.students,
      eq(schema.relationships.fromStudentId, schema.students.id),
    )
    .where(eq(schema.students.classId, classId))
    .orderBy(desc(schema.relationships.monthLabel));
  return rows.map((r) => r.monthLabel);
}

/** 가장 최근 monthLabel 자동 감지 */
export async function getLatestRelationshipMonth(
  classId: string,
): Promise<string | null> {
  const studentIds = await db
    .select({ id: schema.students.id })
    .from(schema.students)
    .where(eq(schema.students.classId, classId));

  if (studentIds.length === 0) return null;

  const [latest] = await db
    .select({ monthLabel: schema.relationships.monthLabel })
    .from(schema.relationships)
    .innerJoin(
      schema.students,
      eq(schema.relationships.fromStudentId, schema.students.id),
    )
    .where(eq(schema.students.classId, classId))
    .orderBy(desc(schema.relationships.monthLabel))
    .limit(1);

  return latest?.monthLabel ?? null;
}
