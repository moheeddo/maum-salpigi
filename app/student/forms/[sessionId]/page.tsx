import { redirect } from "next/navigation";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { getStudentSession } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import type {
  AnswerMap,
  InitialQuestions,
  MonthlyQuestions,
} from "@/lib/sessions/template";
import { monthName } from "@/lib/sessions/months";
import { currentMonthLabel } from "@/lib/sessions/manage";
import { FormRenderer } from "./form-renderer";
import { decryptAnswers } from "@/lib/crypto/pii";
import { autoSaveDraft, submitResponse } from "./actions";

export default async function FormSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const me = await getStudentSession();
  if (!me) redirect("/student");

  const [sess] = await db
    .select()
    .from(schema.sessions)
    .where(
      and(
        eq(schema.sessions.id, sessionId),
        eq(schema.sessions.classId, me.classId),
      ),
    )
    .limit(1);

  if (!sess || !sess.isOpen) redirect("/student/forms");

  const [template] = await db
    .select()
    .from(schema.surveyTemplates)
    .where(eq(schema.surveyTemplates.id, sess.templateId))
    .limit(1);

  if (!template) redirect("/student/forms");

  const [existing] = await db
    .select()
    .from(schema.responses)
    .where(
      and(
        eq(schema.responses.studentId, me.studentId),
        eq(schema.responses.sessionId, sess.id),
      ),
    )
    .limit(1);

  const initialAnswers = existing?.answers
    ? decryptAnswers(existing.answers as AnswerMap)
    : {};
  const alreadySubmitted = existing ? !existing.isDraft : false;

  const title =
    sess.type === "initial"
      ? template.title
      : `${monthName(sess.monthLabel)} 쪽지 상담`;
  // 지난 달 쪽지상담을 나중에 받는 경우 — 질문의 "이번 달"이 그 달임을 알려준다
  const pastMonthHint =
    sess.type === "monthly" && sess.monthLabel && sess.monthLabel !== currentMonthLabel()
      ? `${monthName(sess.monthLabel)} 이야기예요. 질문의 “이번 달”은 ${monthName(sess.monthLabel)}을 말해요. 자동으로 저장돼요.`
      : undefined;

  return (
    <main className="flex-1 px-6 py-6">
      <div className="max-w-md mx-auto space-y-5 animate-rise">
        <Link
          href="/student/forms"
          className="inline-block text-xs uppercase tracking-[0.18em] text-ink-faint hover:text-ink transition-colors"
        >
          ← 폼 목록
        </Link>
        <FormRenderer
          sessionId={sess.id}
          type={sess.type}
          title={title}
          questions={
            template.questions as InitialQuestions | MonthlyQuestions
          }
          initialAnswers={initialAnswers}
          alreadySubmitted={alreadySubmitted}
          submitAction={submitResponse}
          saveDraftAction={autoSaveDraft}
          hint={pastMonthHint}
        />
      </div>
    </main>
  );
}
