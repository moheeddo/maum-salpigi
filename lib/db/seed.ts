import { readFileSync } from "node:fs";
import { join } from "node:path";
import { db, schema } from "./client";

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

  // type별로 양식이 하나도 없을 때만 넣는다. 양식은 버전이 쌓이고(지난 세션이 옛 버전을 참조)
  // 선생님이 편집한 최신본이 있으므로 시드가 지우거나 덮어쓰지 않는다.
  const existingTypes = new Set(
    (await db.select({ type: schema.surveyTemplates.type }).from(schema.surveyTemplates)).map(
      (r) => r.type,
    ),
  );

  if (!existingTypes.has("initial")) {
    await db.insert(schema.surveyTemplates).values({
      type: "initial",
      title: initialRaw.title,
      questions: { grade: initialRaw.grade, questions: initialQuestions },
    });
  }

  if (!existingTypes.has("monthly")) {
    await db.insert(schema.surveyTemplates).values({
      type: "monthly",
      title: monthlyRaw.title,
      questions: { subtitle: monthlyRaw.subtitle, sections: monthlySections },
    });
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
