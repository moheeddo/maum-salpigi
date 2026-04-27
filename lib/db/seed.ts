import { readFileSync } from "node:fs";
import { join } from "node:path";
import { db, schema } from "./client";
import { eq } from "drizzle-orm";

type RawQuestion = {
  number: number;
  question: string;
  type?: "rating" | "text";
  max?: number;
};

type Section = {
  section: string;
  questions: RawQuestion[];
};

type InitialFile = {
  title: string;
  grade?: string;
  questions: RawQuestion[];
};

type MonthlyFile = {
  title: string;
  subtitle?: string;
  sections: Section[];
};

function enrichRating(q: RawQuestion): RawQuestion {
  if (q.question.includes("☆☆☆☆☆") || q.question.includes("⭐")) {
    return { ...q, type: "rating", max: 5 };
  }
  return { ...q, type: q.type ?? "text" };
}

async function main() {
  const docsDir = join(process.cwd(), "docs");

  const initialRaw = JSON.parse(
    readFileSync(join(docsDir, "선생님께만 들려드리는 나의 이야기.json"), "utf-8"),
  ) as InitialFile;

  const monthlyRaw = JSON.parse(
    readFileSync(join(docsDir, "월 쪽지 상담.json"), "utf-8"),
  ) as MonthlyFile;

  const initialQuestions = initialRaw.questions.map(enrichRating);
  const monthlySections = monthlyRaw.sections.map((s) => ({
    ...s,
    questions: s.questions.map(enrichRating),
  }));

  // upsert by type — 1회성 시드. 같은 type이 있으면 questions만 갱신.
  await db
    .insert(schema.surveyTemplates)
    .values({
      type: "initial",
      title: initialRaw.title,
      questions: { grade: initialRaw.grade, questions: initialQuestions },
    })
    .onConflictDoNothing();

  await db
    .insert(schema.surveyTemplates)
    .values({
      type: "monthly",
      title: monthlyRaw.title,
      questions: { subtitle: monthlyRaw.subtitle, sections: monthlySections },
    })
    .onConflictDoNothing();

  // type별 1건만 유지하기 위해 중복 정리 (개발 편의)
  const all = await db.select().from(schema.surveyTemplates);
  const seen = new Set<string>();
  for (const row of all.sort(
    (a, b) => +a.createdAt - +b.createdAt,
  )) {
    if (seen.has(row.type)) {
      await db
        .delete(schema.surveyTemplates)
        .where(eq(schema.surveyTemplates.id, row.id));
    } else {
      seen.add(row.type);
    }
  }

  console.log("✓ Seed complete");
  console.log(`  - initial: ${initialQuestions.length} questions`);
  console.log(
    `  - monthly: ${monthlySections.reduce(
      (n, s) => n + s.questions.length,
      0,
    )} questions in ${monthlySections.length} sections`,
  );

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
