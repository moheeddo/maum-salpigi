import { redirect } from "next/navigation";
import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { getStudentSession } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { currentMonthLabel, getOpenSessions } from "@/lib/sessions/manage";
import { monthName } from "@/lib/sessions/months";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { logoutStudent } from "../actions";
import { decryptName } from "@/lib/crypto/pii";

export default async function StudentFormsPage() {
  const session = await getStudentSession();
  if (!session) redirect("/student");

  const [student] = await db
    .select()
    .from(schema.students)
    .where(eq(schema.students.id, session.studentId))
    .limit(1);

  if (!student) redirect("/student");

  // 학기초 + 열린 월별 전부 (지난 달 보충으로 두 달이 함께 열릴 수 있음)
  const activeSessions = await getOpenSessions(session.classId);
  const thisMonth = currentMonthLabel();

  const myResponses =
    activeSessions.length > 0
      ? await db
          .select()
          .from(schema.responses)
          .where(
            and(
              eq(schema.responses.studentId, student.id),
              inArray(
                schema.responses.sessionId,
                activeSessions.map((s) => s.id),
              ),
            ),
          )
      : [];

  const responseBySession = new Map(myResponses.map((r) => [r.sessionId, r]));

  type Card = {
    sessionId: string;
    title: string;
    sub: string;
    state: "todo" | "draft" | "done";
  };

  const cards: Card[] = activeSessions.map((s) => {
    const r = responseBySession.get(s.id);
    return {
      sessionId: s.id,
      title:
        s.type === "initial"
          ? "선생님께만 들려드리는 나의 이야기"
          : `${monthName(s.monthLabel)} 쪽지 상담`,
      sub:
        s.type === "initial"
          ? "학기초 자기소개 · 22문항"
          : s.monthLabel === thisMonth
            ? "이번 달 쪽지상담"
            : `${monthName(s.monthLabel)}을 떠올리며 쓰는 쪽지상담`,
      state: !r ? "todo" : r.isDraft ? "draft" : "done",
    };
  });

  return (
    <main className="flex-1 px-6 py-8">
      <div className="max-w-md mx-auto space-y-6 animate-rise">
        <header className="flex items-end justify-between">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.18em] text-ink-faint tabular">
              {student.classNumber}번
            </p>
            <h1 className="font-display text-3xl text-ink">
              {decryptName(student.name)}
            </h1>
          </div>
          <form action={logoutStudent}>
            <Button variant="ghost" size="sm" type="submit" className="text-ink-faint hover:text-ink">
              나가기
            </Button>
          </form>
        </header>

        {cards.length === 0 ? (
          <GlassCard className="p-8 text-center space-y-3">
            <div className="text-4xl">🌿</div>
            <h2 className="font-display text-xl text-ink">
              지금은 쓸 폼이 없어요
            </h2>
            <p className="text-sm text-ink-soft leading-relaxed">
              선생님이 폼을 열어주시면<br />여기에 다시 나타나요.
            </p>
          </GlassCard>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-ink-soft text-center">
              솔직하게 써도 괜찮아요. <span className="text-ink font-medium">선생님만 봐요.</span>
            </p>

            <div className="space-y-3 stagger-children">
              {cards.map((c) => {
                const isDone = c.state === "done";
                return (
                  <GlassCard
                    key={c.sessionId}
                    className={
                      isDone
                        ? "p-6 opacity-60"
                        : "p-6 transition-all duration-500 hover:-translate-y-0.5"
                    }
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 space-y-1">
                        <h3 className="font-display text-lg text-ink leading-tight">
                          {c.title}
                        </h3>
                        <p className="text-xs text-ink-faint">{c.sub}</p>
                      </div>
                      {c.state === "done" && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider bg-emerald/15 text-[oklch(0.4_0.12_160)]">
                          완료
                        </span>
                      )}
                      {c.state === "draft" && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider bg-amber/20 text-[oklch(0.45_0.13_70)]">
                          작성중
                        </span>
                      )}
                    </div>

                    {!isDone && (
                      <Link
                        href={`/student/forms/${c.sessionId}`}
                        className="block mt-5"
                      >
                        <Button className="w-full h-11">
                          {c.state === "draft" ? "이어서 쓰기" : "시작하기"}
                        </Button>
                      </Link>
                    )}
                  </GlassCard>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
