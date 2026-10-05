import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth/session";
import { getClassRoster, getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import type {
  AnswerMap,
  InitialQuestions,
  MonthlyQuestions,
} from "@/lib/sessions/template";
import { filledFriends, flattenQuestions } from "@/lib/sessions/template";
import type { SelScores } from "@/lib/ai/schemas";
import Link from "next/link";
import { AdminShell, MetaChip, SectionHeader } from "@/components/admin-shell";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { SelRadar } from "@/components/sel-radar";
import { RiskBadge } from "@/components/risk-badge";
import { TeacherNoteEditor } from "@/components/teacher-note-editor";
import { deleteResponse, reanalyzeResponse } from "./actions";
import { ConfirmForm } from "@/components/confirm-form";
import { getRecentSessions } from "@/lib/sessions/manage";
import { decryptAnswers, decryptName } from "@/lib/crypto/pii";
import { decrypt } from "@/lib/crypto/encryption";
import { restoreNames } from "@/lib/ai/redact";

function formatKST(d: Date | string | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 16).replace("T", " ");
}

type ChangeDirection = "improving" | "stable" | "declining" | "volatile";

const CHANGE_LABEL: Record<ChangeDirection, { text: string; tone: "emerald" | "amber" | "coral" | "neutral" }> =
  {
    improving: { text: "호전 ↗", tone: "emerald" },
    stable: { text: "안정 →", tone: "neutral" },
    declining: { text: "악화 ↘", tone: "coral" },
    volatile: { text: "변동 ⇅", tone: "amber" },
  };

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const adminSession = await getAdminSession();
  if (!adminSession) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const [student] = await db
    .select()
    .from(schema.students)
    .where(
      and(
        eq(schema.students.id, id),
        eq(schema.students.classId, klass.id),
      ),
    )
    .limit(1);

  if (!student) redirect("/admin/students");

  const studentName = decryptName(student.name);
  // AI 글 속 "친구-N번"·"학생-N번-xxxxxx"를 이름으로 (AI에는 토큰만 나가고, 이름은 이 화면에서만)
  const roster = await getClassRoster(klass.id);
  const named = (text: string) => restoreNames(text, roster);

  const responses = await db
    .select({
      response: schema.responses,
      session: schema.sessions,
      template: schema.surveyTemplates,
      analysis: schema.analyses,
    })
    .from(schema.responses)
    .innerJoin(
      schema.sessions,
      eq(schema.responses.sessionId, schema.sessions.id),
    )
    .innerJoin(
      schema.surveyTemplates,
      eq(schema.sessions.templateId, schema.surveyTemplates.id),
    )
    .leftJoin(
      schema.analyses,
      eq(schema.analyses.responseId, schema.responses.id),
    )
    .where(eq(schema.responses.studentId, student.id))
    .orderBy(desc(schema.responses.submittedAt));

  const notesRaw = await db
    .select()
    .from(schema.teacherNotes)
    .where(eq(schema.teacherNotes.studentId, student.id))
    .orderBy(desc(schema.teacherNotes.updatedAt));
  const notes = notesRaw.map((n) => ({ ...n, content: decrypt(n.content) }));

  const latestAnalysis = responses.find((r) => r.analysis)?.analysis ?? null;

  const answeredSessionIds = new Set(responses.map((r) => r.session.id));
  const unansweredSessions = (await getRecentSessions(klass.id, 50)).filter(
    (s) => s.isOpen && !answeredSessionIds.has(s.id),
  );

  return (
    <AdminShell
      crumbs={[
        { href: "/admin/dashboard", label: "대시보드" },
        { href: "/admin/students", label: "학생 상담 기록" },
        { label: studentName },
      ]}
      title={studentName}
      subtitle={`${klass.name} · ${student.classNumber}번${
        latestAnalysis ? "" : " · 아직 분석 없음"
      }`}
      actions={
        <div className="flex items-center gap-2">
          {latestAnalysis && <RiskBadge level={latestAnalysis.riskLevel} />}
          <Link href={`/admin/students/${student.id}/print`}>
            <Button variant="outline" size="sm" className="bg-white/70">
              PDF 내보내기
            </Button>
          </Link>
        </div>
      }
    >
      {/* 상단: SEL 레이더 + 코칭 노트 */}
      <section className="grid gap-4 lg:grid-cols-[5fr_7fr]">
        <GlassCard className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base text-ink">최근 SEL 5대 역량</h3>
            <MetaChip>latest</MetaChip>
          </div>
          {latestAnalysis ? (
            <SelRadar
              scores={latestAnalysis.selScores as SelScores}
              height={240}
            />
          ) : (
            <p className="text-sm text-ink-faint py-12 text-center">
              아직 분석 결과가 없어요
            </p>
          )}
        </GlassCard>

        <TeacherNoteEditor studentId={student.id} notes={notes} />
      </section>

      {unansweredSessions.length > 0 && (
        <section>
          <SectionHeader
            label="선생님이 대신 입력"
            description="수기로 받은 응답을 학생 PIN 없이 입력해요"
          />
          <div className="flex flex-wrap gap-2">
            {unansweredSessions.map((s) => (
              <Link key={s.id} href={`/admin/students/${student.id}/responses/${s.id}`}>
                <Button variant="outline" size="sm" className="bg-white/70">
                  ✎ {s.type === "initial" ? "학기초 자기소개" : `${s.monthLabel} 쪽지 상담`}
                  {" "}입력
                </Button>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionHeader
          label="상담 기록"
          description="학기초 자기소개부터 매월 쪽지 상담까지, 응답과 AI 분석을 최근 순으로"
        />

        {responses.length === 0 ? (
          <GlassCard className="p-10 text-center text-sm text-ink-faint">
            아직 제출된 응답이 없어요.
          </GlassCard>
        ) : (
          <div className="space-y-5 stagger-children">
            {responses.map(
              ({ response: r, session: s, template: t, analysis: a }) => {
                const title =
                  s.type === "initial"
                    ? "학기초 자기소개"
                    : `${s.monthLabel} 쪽지 상담`;
                const flat = flattenQuestions(
                  s.type,
                  t.questions as InitialQuestions | MonthlyQuestions,
                );
                const answers = decryptAnswers(r.answers as AnswerMap);

                const cf = a?.changeFromLast as
                  | { direction: ChangeDirection; notes: string }
                  | null
                  | undefined;

                return (
                  <article key={r.id} className="space-y-3">
                    {/* 타임라인 헤더 */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <div className="w-2.5 h-2.5 rounded-full bg-amber" />
                      <h3 className="font-display text-lg text-ink">
                        {title}
                      </h3>
                      <span className="flex-1 divider-dot" />
                      <span className="text-xs text-ink-faint tabular">
                        {formatKST(r.submittedAt ?? r.updatedAt)}
                      </span>
                      <Link href={`/admin/students/${student.id}/responses/${s.id}`}>
                        <Button variant="ghost" size="sm" className="text-ink-faint hover:text-ink">
                          ✎ 수정
                        </Button>
                      </Link>
                      <ConfirmForm
                        action={deleteResponse}
                        message={`${studentName} 학생의 "${title}" 응답을 삭제할까요?\n\n• 응답 원문·AI 분석·교우관계 기록이 함께 지워져요.\n• 되돌릴 수 없어요.\n• 세션이 열려 있으면 학생이 다시 작성할 수 있어요.`}
                      >
                        <input type="hidden" name="responseId" value={r.id} />
                        <input type="hidden" name="studentId" value={student.id} />
                        <Button
                          variant="ghost"
                          size="sm"
                          type="submit"
                          className="text-ink-faint hover:text-coral"
                        >
                          🗑 삭제
                        </Button>
                      </ConfirmForm>
                    </div>

                    <div className="pl-6 space-y-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        {a && <RiskBadge level={a.riskLevel} />}
                        {cf && (
                          <MetaChip tone={CHANGE_LABEL[cf.direction].tone}>
                            {CHANGE_LABEL[cf.direction].text}
                          </MetaChip>
                        )}
                        {r.isDraft ? (
                          <MetaChip tone="amber">작성중</MetaChip>
                        ) : (
                          <MetaChip tone="emerald">제출완료</MetaChip>
                        )}
                      </div>

                      {/* AI 분석 박스 */}
                      {a ? (
                        <GlassCard tone="quiet" className="p-5 space-y-4">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint mb-1.5">
                              AI 요약
                            </p>
                            <p className="text-[15px] text-ink leading-relaxed whitespace-pre-wrap">
                              {named(a.summary)}
                            </p>
                          </div>

                          {(a.keywords as string[]).length > 0 && (
                            <div>
                              <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint mb-1.5">
                                키워드
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {(a.keywords as string[]).map((k) => (
                                  <span
                                    key={k}
                                    className="px-2.5 py-1 rounded-full text-xs glass-quiet text-ink-soft"
                                  >
                                    <span className="text-amber">#</span>
                                    {named(k)}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {(a.riskReasons as string[]).length > 0 && (
                            <div>
                              <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint mb-1.5">
                                관찰 권고 사유
                              </p>
                              <ul className="text-sm text-ink space-y-1">
                                {(a.riskReasons as string[]).map((rr, i) => (
                                  <li key={i} className="flex gap-2">
                                    <span className="text-coral mt-0.5">·</span>
                                    <span className="leading-relaxed">{named(rr)}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <div>
                            <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint mb-1.5">
                              대화 제안 (NVC 어조)
                            </p>
                            <blockquote className="font-display text-[15px] text-ink leading-relaxed border-l-2 border-amber pl-4 italic whitespace-pre-wrap">
                              {named(a.coachingSuggestion)}
                            </blockquote>
                          </div>

                          {cf && (
                            <div>
                              <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint mb-1.5">
                                변화 추이
                              </p>
                              <p className="text-sm text-ink leading-relaxed">
                                {named(cf.notes)}
                              </p>
                            </div>
                          )}

                          <form
                            action={reanalyzeResponse}
                            className="pt-2 border-t border-ink/8"
                          >
                            <input type="hidden" name="responseId" value={r.id} />
                            <input
                              type="hidden"
                              name="studentId"
                              value={student.id}
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              type="submit"
                              className="text-ink-faint hover:text-ink"
                            >
                              🔄 다시 분석하기
                            </Button>
                          </form>
                        </GlassCard>
                      ) : !r.isDraft ? (
                        <GlassCard tone="quiet" className="p-4 flex items-center justify-between">
                          <p className="text-sm text-ink-soft">
                            AI 분석 대기 중이거나 실패했어요
                          </p>
                          <form action={reanalyzeResponse}>
                            <input type="hidden" name="responseId" value={r.id} />
                            <input
                              type="hidden"
                              name="studentId"
                              value={student.id}
                            />
                            <Button variant="outline" size="sm" type="submit">
                              분석 시작
                            </Button>
                          </form>
                        </GlassCard>
                      ) : null}

                      {/* 응답 원문 (펼침) */}
                      <details className="group">
                        <summary className="cursor-pointer text-xs uppercase tracking-[0.18em] text-ink-faint hover:text-ink select-none flex items-center gap-2">
                          <span className="group-open:rotate-90 transition-transform inline-block">
                            ▸
                          </span>
                          응답 원문 ({flat.length}문항)
                        </summary>
                        <GlassCard tone="quiet" className="p-5 mt-2 space-y-3.5">
                          {flat.map(({ key, question, sectionTitle }, idx) => {
                            const ans = answers[key];
                            const isRating = question.type === "rating";
                            const labelText = isRating
                              ? question.question.replace(/☆+/g, "").trim()
                              : question.question;
                            const showSectionHeader =
                              sectionTitle &&
                              (idx === 0 ||
                                flat[idx - 1].sectionTitle !== sectionTitle);

                            return (
                              <div key={key}>
                                {showSectionHeader && (
                                  <p className="text-xs font-medium text-ink-soft mt-3 mb-2">
                                    {sectionTitle}
                                  </p>
                                )}
                                <p className="text-xs text-ink-faint">
                                  {question.number}. {labelText}
                                </p>
                                <p className="mt-0.5 text-sm text-ink whitespace-pre-wrap leading-relaxed">
                                  {isRating ? (
                                    typeof ans === "number" && ans > 0 ? (
                                      <>
                                        {"★".repeat(ans)}
                                        <span className="text-ink-faint">
                                          {"☆".repeat((question.max ?? 5) - ans)}
                                        </span>{" "}
                                        <span className="tabular text-ink-faint text-xs">
                                          ({ans}/{question.max ?? 5})
                                        </span>
                                      </>
                                    ) : (
                                      <span className="text-ink-faint">미응답</span>
                                    )
                                  ) : question.type === "friends" ? (
                                    filledFriends(ans).length > 0 ? (
                                      <span className="block space-y-1 mt-1">
                                        {filledFriends(ans).map((f, fi) => (
                                          <span key={fi} className="flex gap-2">
                                            <span className="shrink-0 font-medium">
                                              {f.name}
                                            </span>
                                            <span className="text-ink-soft">
                                              {f.reason || (
                                                <span className="text-ink-faint">이유 없음</span>
                                              )}
                                            </span>
                                          </span>
                                        ))}
                                      </span>
                                    ) : (
                                      <span className="text-ink-faint">미응답</span>
                                    )
                                  ) : typeof ans === "string" && ans.trim() ? (
                                    ans
                                  ) : (
                                    <span className="text-ink-faint">미응답</span>
                                  )}
                                </p>
                              </div>
                            );
                          })}
                        </GlassCard>
                      </details>
                    </div>
                  </article>
                );
              },
            )}
          </div>
        )}
      </section>
    </AdminShell>
  );
}
