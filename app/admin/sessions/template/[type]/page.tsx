import { redirect, notFound } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import type {
  InitialQuestions,
  MonthlyQuestions,
} from "@/lib/sessions/template";
import { AdminShell } from "@/components/admin-shell";
import { GlassCard } from "@/components/glass-card";
import { TemplateEditor } from "../editor";

type SurveyType = "initial" | "monthly";

export default async function TemplateEditPage({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  const { type } = await params;
  if (type !== "initial" && type !== "monthly") notFound();
  const t = type as SurveyType;

  const adminSession = await getAdminSession();
  if (!adminSession) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const [tmpl] = await db
    .select()
    .from(schema.surveyTemplates)
    .where(eq(schema.surveyTemplates.type, t))
    .orderBy(desc(schema.surveyTemplates.createdAt))
    .limit(1);

  const [responseStats] = tmpl
    ? await db
        .select({
          submitted: sql<number>`count(*) filter (where ${schema.responses.isDraft} = false)::int`,
          draft: sql<number>`count(*) filter (where ${schema.responses.isDraft} = true)::int`,
        })
        .from(schema.responses)
        .innerJoin(
          schema.sessions,
          eq(schema.responses.sessionId, schema.sessions.id),
        )
        .where(eq(schema.sessions.templateId, tmpl.id))
    : [{ submitted: 0, draft: 0 }];

  const hasResponses = (responseStats?.submitted ?? 0) > 0 || (responseStats?.draft ?? 0) > 0;

  const title =
    t === "initial" ? "학기초 자기소개 양식" : "월별 쪽지상담 양식";

  const defaultPayload: InitialQuestions | MonthlyQuestions =
    t === "initial"
      ? { grade: "4학년", questions: [] }
      : { subtitle: "", sections: [] };

  return (
    <AdminShell
      crumbs={[
        { href: "/admin/dashboard", label: "대시보드" },
        { href: "/admin/sessions", label: "세션 관리" },
        { label: title },
      ]}
      title={title}
      subtitle="질문을 추가·수정·삭제하고 순서를 바꿀 수 있어요"
    >
      {hasResponses && (
        <GlassCard tone="amber" className="p-4">
          <p className="text-sm text-[oklch(0.4_0.13_70)] leading-relaxed">
            이 양식으로 이미{" "}
            <strong>
              제출 {responseStats?.submitted ?? 0}건 · 작성중 {responseStats?.draft ?? 0}건
            </strong>
            의 응답을 받았어요. 저장해도 <strong>그 응답들은 지금 양식 그대로 보존</strong>되고,
            바뀐 양식은 <strong>아직 응답이 없는 세션과 앞으로 여는 세션</strong>부터 적용돼요.
          </p>
        </GlassCard>
      )}

      <TemplateEditor
        type={t}
        initialTitle={tmpl?.title ?? (t === "initial" ? "선생님께만 들려드리는 나의 이야기" : "월 쪽지 상담")}
        initialPayload={
          (tmpl?.questions as InitialQuestions | MonthlyQuestions | undefined) ??
          defaultPayload
        }
      />

      <div className="text-center pt-2">
        <Link
          href="/admin/sessions"
          className="text-xs uppercase tracking-[0.18em] text-ink-faint hover:text-ink"
        >
          ← 세션 관리
        </Link>
      </div>
    </AdminShell>
  );
}
