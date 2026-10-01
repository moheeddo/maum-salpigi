"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { getAdminSession } from "@/lib/auth/session";
import type {
  Question,
  InitialQuestions,
  MonthlyQuestions,
} from "@/lib/sessions/template";
import { FRIENDS_MAX } from "@/lib/sessions/template";

async function requireAdmin() {
  const s = await getAdminSession();
  if (!s) redirect("/admin");
  return s;
}

function normalizeQuestion(q: Partial<Question>, idx: number): Question {
  const text = String(q.question ?? "").trim();
  if (q.type === "friends") {
    const max = Math.min(Math.max(Number(q.max) || FRIENDS_MAX, 1), 5);
    return { number: idx + 1, question: text, type: "friends", max };
  }
  const isRating = text.includes("☆") || q.type === "rating";
  const base: Question = {
    number: idx + 1,
    question: text,
    type: isRating ? "rating" : "text",
  };
  if (isRating) base.max = q.max ?? 5;
  return base;
}

export async function saveTemplate(formData: FormData) {
  await requireAdmin();

  const type = String(formData.get("type") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const payloadRaw = String(formData.get("payload") ?? "");

  if (type !== "initial" && type !== "monthly") {
    throw new Error("type이 잘못됐어요.");
  }
  if (!title) throw new Error("양식 제목이 비었어요.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(payloadRaw);
  } catch {
    throw new Error("양식 데이터를 해석하지 못했어요. 새로고침 후 다시 시도해주세요.");
  }

  let questionsField: InitialQuestions | MonthlyQuestions;

  if (type === "initial") {
    const init = parsed as Partial<InitialQuestions>;
    if (!Array.isArray(init.questions) || init.questions.length === 0) {
      throw new Error("질문이 1개 이상이어야 해요.");
    }
    const normalized = init.questions.map((q, i) =>
      normalizeQuestion(q as Partial<Question>, i),
    );
    for (const q of normalized) {
      if (!q.question) throw new Error("비어 있는 질문이 있어요.");
    }
    questionsField = {
      grade: init.grade?.trim() || undefined,
      questions: normalized,
    };
  } else {
    const mon = parsed as Partial<MonthlyQuestions>;
    if (!Array.isArray(mon.sections) || mon.sections.length === 0) {
      throw new Error("섹션이 1개 이상이어야 해요.");
    }
    const sections = mon.sections.map((s) => {
      const name = String(s.section ?? "").trim();
      if (!name) throw new Error("이름이 비어 있는 섹션이 있어요.");
      if (!Array.isArray(s.questions) || s.questions.length === 0) {
        throw new Error(`섹션 "${name}"에 질문이 없어요.`);
      }
      const normalized = s.questions.map((q, i) =>
        normalizeQuestion(q as Partial<Question>, i),
      );
      for (const q of normalized) {
        if (!q.question) {
          throw new Error(`섹션 "${name}"에 비어 있는 질문이 있어요.`);
        }
      }
      return { section: name, questions: normalized };
    });
    questionsField = {
      subtitle: mon.subtitle?.trim() || undefined,
      sections,
    };
  }

  const [existing] = await db
    .select()
    .from(schema.surveyTemplates)
    .where(eq(schema.surveyTemplates.type, type))
    .orderBy(desc(schema.surveyTemplates.createdAt))
    .limit(1);

  // 응답이 달린 양식은 덮어쓰지 않는다 — 문항 번호가 바뀌면 지난 응답의 질문-답 짝이 어긋나기 때문.
  // 새 버전을 만들고, 아직 응답이 없는 세션만 새 버전으로 옮긴다. 응답 있는 세션은 옛 양식 그대로.
  const [used] = existing
    ? await db
        .select({ id: schema.responses.id })
        .from(schema.responses)
        .innerJoin(
          schema.sessions,
          eq(schema.responses.sessionId, schema.sessions.id),
        )
        .where(eq(schema.sessions.templateId, existing.id))
        .limit(1)
    : [];

  if (existing && !used) {
    await db
      .update(schema.surveyTemplates)
      .set({ title, questions: questionsField })
      .where(eq(schema.surveyTemplates.id, existing.id));
  } else {
    const [created] = await db
      .insert(schema.surveyTemplates)
      .values({ type, title, questions: questionsField })
      .returning({ id: schema.surveyTemplates.id });
    if (existing) {
      await db
        .update(schema.sessions)
        .set({ templateId: created.id })
        .where(
          sql`${schema.sessions.templateId} = ${existing.id} and not exists (
            select 1 from ${schema.responses}
            where ${schema.responses.sessionId} = ${schema.sessions.id}
          )`,
        );
    }
  }

  revalidatePath("/admin/sessions");
  revalidatePath(`/admin/sessions/template/${type}`);
  revalidatePath("/student/forms");
}
