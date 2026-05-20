import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { decryptName, decryptStudents } from "@/lib/crypto/pii";

export type GraphNode = {
  id: string;
  classNumber: number;
  name: string;
  x: number;
  y: number;
  closeIn: number; // 받은 close 카운트
  uncomfortableIn: number;
  closeOut: number;
  uncomfortableOut: number;
};

export type GraphEdge = {
  from: string;
  to: string;
  sentiment: "close" | "uncomfortable";
};

export type GraphData = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  isolatedIds: string[];
  monthLabel: string | null;
  externalNames: { name: string; sentiment: "close" | "uncomfortable" }[];
};

/**
 * 학급 내 교우관계 그래프 데이터.
 * - 학생을 원형 배치 (출석번호순)
 * - 학급 내부 매칭된 관계만 엣지로
 * - 학급 외 친구는 별도 리스트로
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

  const whereClause = monthLabel
    ? and(
        eq(schema.relationships.monthLabel, monthLabel),
      )
    : undefined;

  // 같은 학급 학생들의 응답에서 추출된 관계만
  const studentIdSet = new Set(students.map((s) => s.id));
  const allRels = await db
    .select()
    .from(schema.relationships)
    .where(whereClause);

  const internalRels = allRels.filter(
    (r) => studentIdSet.has(r.fromStudentId) && r.toStudentId !== null,
  );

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

  // 엣지 + 통계 (중복 제거: from-to-sentiment 단위로)
  const edgeKey = (e: GraphEdge) => `${e.from}|${e.to}|${e.sentiment}`;
  const edgeMap = new Map<string, GraphEdge>();

  for (const r of internalRels) {
    if (!r.toStudentId) continue;
    const edge: GraphEdge = {
      from: r.fromStudentId,
      to: r.toStudentId,
      sentiment: r.sentiment,
    };
    edgeMap.set(edgeKey(edge), edge);

    const fromNode = nodeMap.get(r.fromStudentId);
    const toNode = nodeMap.get(r.toStudentId);
    if (fromNode) {
      if (r.sentiment === "close") fromNode.closeOut++;
      else fromNode.uncomfortableOut++;
    }
    if (toNode) {
      if (r.sentiment === "close") toNode.closeIn++;
      else toNode.uncomfortableIn++;
    }
  }

  const edges = Array.from(edgeMap.values());

  // 고립: 들어오는·나가는 close 관계가 모두 0
  const isolatedIds = nodes
    .filter((n) => n.closeIn === 0 && n.closeOut === 0)
    .map((n) => n.id);

  // 학급 외 친구 (응답에 언급됐지만 매칭 안 된)
  const externalRaw = allRels.filter(
    (r) => studentIdSet.has(r.fromStudentId) && r.toStudentId === null,
  );
  const externalCounts = new Map<string, "close" | "uncomfortable">();
  for (const r of externalRaw) {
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
    externalNames,
  };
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
    .orderBy(asc(schema.relationships.monthLabel))
    .limit(1);

  return latest?.monthLabel ?? null;
}
