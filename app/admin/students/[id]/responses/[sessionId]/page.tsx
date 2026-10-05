import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import type {
  AnswerMap,
  InitialQuestions,
  MonthlyQuestions,
} from "@/lib/sessions/template";
import { decryptAnswers, decryptName } from "@/lib/crypto/pii";
import { AdminShell } from "@/components/admin-shell";
import { FormRenderer } from "@/app/student/forms/[sessionId]/form-renderer";
import { teacherSaveResponse } from "../../actions";

export default async function TeacherResponseEntryPage({
  params,
}: {
  params: Promise<{ id: string; sessionId: string }>;
}) {
  const { id, sessionId } = await params;
  if (!(await getAdminSession())) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const [[student], [sess]] = await Promise.all([
    db
      .select()
      .from(schema.students)
      .where(and(eq(schema.students.id, id), eq(schema.students.classId, klass.id)))
      .limit(1),
    db
      .select()
      .from(schema.sessions)
      .where(and(eq(schema.sessions.id, sessionId), eq(schema.sessions.classId, klass.id)))
      .limit(1),
  ]);
  if (!student || !sess) redirect("/admin/students");

  const [[template], [existing]] = await Promise.all([
    db
      .select()
      .from(schema.surveyTemplates)
      .where(eq(schema.surveyTemplates.id, sess.templateId))
      .limit(1),
    db
      .select()
      .from(schema.responses)
      .where(and(eq(schema.responses.studentId, student.id), eq(schema.responses.sessionId, sess.id)))
      .limit(1),
  ]);
  if (!template) redirect(`/admin/students/${student.id}`);

  const studentName = decryptName(student.name);
  const sessionTitle =
    sess.type === "initial" ? "학기초 자기소개" : `${sess.monthLabel} 쪽지 상담`;

  return (
    <AdminShell
      crumbs={[
        { href: "/admin/dashboard", label: "대시보드" },
        { href: "/admin/students", label: "학생 상담 기록" },
        { href: `/admin/students/${student.id}`, label: studentName },
        { label: existing ? "응답 수정" : "대신 입력" },
      ]}
      title={`${student.classNumber}번 ${studentName}`}
      subtitle={`선생님이 ${existing ? "수정" : "대신 입력"}하는 중 · 학생 PIN 불필요`}
    >
      <div className="max-w-md mx-auto">
        <FormRenderer
          sessionId={sess.id}
          type={sess.type}
          title={sessionTitle}
          questions={template.questions as InitialQuestions | MonthlyQuestions}
          initialAnswers={existing?.answers ? decryptAnswers(existing.answers as AnswerMap) : {}}
          alreadySubmitted={false}
          submitAction={teacherSaveResponse}
          hiddenFields={{ studentId: student.id }}
          submitLabel="저장하기"
          hint="수기로 받은 내용을 옮겨 적어요. 저장하면 제출 완료로 처리되고 AI 분석이 다시 돌아요."
        />
      </div>
    </AdminShell>
  );
}
