import { redirect } from "next/navigation";
import { sql, eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import {
  getActiveInitialSession,
  getRecentSessions,
  selectableMonths,
} from "@/lib/sessions/manage";
import { monthName } from "@/lib/sessions/months";
import {
  openInitialSession,
  openMonthlySession,
  closeSession,
  reopenSession,
  deleteSessionResponses,
  deleteSession,
} from "./actions";
import { MonthlyOpener, type MonthOption } from "./monthly-opener";
import { ConfirmForm } from "@/components/confirm-form";
import { AdminShell, SectionHeader, MetaChip } from "@/components/admin-shell";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import Link from "next/link";

function formatDate(d: Date | null) {
  if (!d) return "—";
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 16).replace("T", " ");
}

export default async function SessionsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const [activeInitial, recent, totalStudents] = await Promise.all([
    getActiveInitialSession(klass.id),
    getRecentSessions(klass.id, 50),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.students)
      .where(eq(schema.students.classId, klass.id))
      .then((r) => r[0]?.count ?? 0),
  ]);

  const sessionStats = new Map<string, { submitted: number; draft: number }>();
  if (recent.length > 0) {
    const stats = await db
      .select({
        sessionId: schema.responses.sessionId,
        submitted: sql<number>`count(*) filter (where ${schema.responses.isDraft} = false)::int`,
        draft: sql<number>`count(*) filter (where ${schema.responses.isDraft} = true)::int`,
      })
      .from(schema.responses)
      .where(
        sql`${schema.responses.sessionId} in (${sql.join(
          recent.map((s) => sql`${s.id}`),
          sql`, `,
        )})`,
      )
      .groupBy(schema.responses.sessionId);
    for (const row of stats) {
      sessionStats.set(row.sessionId, { submitted: row.submitted, draft: row.draft });
    }
  }

  // 월 칩: 학년도 3월 → 이번 달. 같은 달 세션이 여럿이면 열린 것 우선, 그다음 최신.
  const monthly = recent.filter((s) => s.type === "monthly");
  const monthOptions: MonthOption[] = selectableMonths(klass.schoolYear)
    .reverse()
    .map((label, i, arr) => {
      const matches = monthly.filter((s) => s.monthLabel === label);
      const pick = matches.find((s) => s.isOpen) ?? matches[0];
      return {
        label,
        isCurrent: i === arr.length - 1,
        session: pick
          ? {
              id: pick.id,
              isOpen: pick.isOpen,
              submitted: sessionStats.get(pick.id)?.submitted ?? 0,
            }
          : null,
      };
    });
  const openMonthly = monthly
    .filter((s) => s.isOpen)
    .sort((a, b) => (a.monthLabel ?? "").localeCompare(b.monthLabel ?? ""));

  return (
    <AdminShell
      crumbs={[{ href: "/admin/dashboard", label: "대시보드" }, { label: "세션 관리" }]}
      title="세션 관리"
      subtitle="학기초 자기소개와 매월 쪽지상담을 열고 닫습니다"
    >
      <section className="grid gap-5 md:grid-cols-2">
        <SessionCard
          eyebrow="for semester"
          icon="📜"
          title="학기초 자기소개"
          description={`"선생님께만 들려드리는 나의 이야기" · 22문항`}
          activeChip={activeInitial ? "열림" : null}
          openedAt={activeInitial ? formatDate(activeInitial.openedAt) : null}
          editHref="/admin/sessions/template/initial"
          actionForm={
            activeInitial ? (
              <form action={closeSession}>
                <input type="hidden" name="sessionId" value={activeInitial.id} />
                <Button variant="outline" type="submit" className="w-full bg-white/70">
                  학기초 폼 닫기
                </Button>
              </form>
            ) : (
              <form action={openInitialSession}>
                <Button type="submit" className="w-full">
                  학기초 폼 열기
                </Button>
              </form>
            )
          }
        />

        <SessionCard
          eyebrow="for monthly"
          icon="🌙"
          title="매월 쪽지상담"
          description="“월 쪽지 상담” · 학교 7 + 가족 3"
          activeChip={
            openMonthly.length > 0
              ? `${openMonthly.map((s) => monthName(s.monthLabel)).join(" · ")} 열림`
              : null
          }
          openedAt={null}
          editHref="/admin/sessions/template/monthly"
          actionForm={
            <MonthlyOpener
              options={monthOptions}
              openAction={openMonthlySession}
              closeAction={closeSession}
            />
          }
        />
      </section>

      <section>
        <SectionHeader label="지난 세션" description="응답률 추이를 살펴봐요" />
        <GlassCard className="p-1 overflow-hidden">
          {recent.length === 0 ? (
            <p className="text-sm text-ink-faint text-center py-10">
              아직 세션 기록이 없어요.
            </p>
          ) : (
            <ul className="divide-y divide-ink/8">
              {recent.map((s) => {
                const stats = sessionStats.get(s.id) ?? { submitted: 0, draft: 0 };
                const pct = totalStudents
                  ? Math.round((stats.submitted / totalStudents) * 100)
                  : 0;
                return (
                  <li key={s.id} className="px-4 py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 grid place-items-center text-lg rounded-xl bg-haze">
                        {s.type === "initial" ? "📜" : "🌙"}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm text-ink truncate">
                          {s.type === "initial"
                            ? "학기초 자기소개"
                            : `${s.monthLabel} 쪽지상담`}
                        </p>
                        <p className="text-[11px] text-ink-faint">
                          {formatDate(s.openedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 sm:gap-x-3">
                      <div className="text-right">
                        <p className="text-xs sm:text-sm tabular text-ink">
                          {stats.submitted}/{totalStudents}
                          <span className="text-ink-faint ml-1 text-[10px] sm:text-xs">
                            {pct}%
                          </span>
                        </p>
                        {stats.draft > 0 && (
                          <p className="text-[10px] text-ink-faint">
                            작성중 {stats.draft}
                          </p>
                        )}
                      </div>
                      {stats.submitted + stats.draft > 0 && (
                        <ConfirmForm
                          action={deleteSessionResponses}
                          message={`"${
                            s.type === "initial"
                              ? "학기초 자기소개"
                              : `${s.monthLabel} 쪽지상담`
                          }" 응답 ${stats.submitted + stats.draft}건(제출 ${stats.submitted}·작성중 ${stats.draft})을 모두 삭제할까요?\n\n• 응답 원문·AI 분석·교우관계 기록이 함께 지워져요.\n• 되돌릴 수 없어요.\n• 세션은 그대로 남고, 열려 있으면 학생들이 다시 작성할 수 있어요.`}
                        >
                          <input type="hidden" name="sessionId" value={s.id} />
                          <Button
                            variant="ghost"
                            size="sm"
                            type="submit"
                            className="text-ink-faint hover:text-coral"
                          >
                            응답 삭제
                          </Button>
                        </ConfirmForm>
                      )}
                      {s.isOpen ? (
                        <form action={closeSession}>
                          <input type="hidden" name="sessionId" value={s.id} />
                          <Button variant="ghost" size="sm" type="submit">
                            닫기
                          </Button>
                        </form>
                      ) : (
                        <form action={reopenSession}>
                          <input type="hidden" name="sessionId" value={s.id} />
                          <Button variant="ghost" size="sm" type="submit">
                            다시 열기
                          </Button>
                        </form>
                      )}
                      {stats.submitted + stats.draft > 0 ? (
                        // 응답이 있으면 기록 보호 — 먼저 "응답 삭제"를 거쳐야 지울 수 있다
                        <span
                          title="응답이 있어서 지울 수 없어요. 먼저 '응답 삭제'를 해주세요."
                          className="w-8 h-8 grid place-items-center rounded-full text-ink/15 cursor-not-allowed select-none"
                        >
                          ✕
                        </span>
                      ) : (
                        <form action={deleteSession}>
                          <input type="hidden" name="sessionId" value={s.id} />
                          <button
                            type="submit"
                            aria-label={`${
                              s.type === "initial"
                                ? "학기초 자기소개"
                                : `${s.monthLabel} 쪽지상담`
                            } 기록 지우기`}
                            title="응답이 없는 기록이라 바로 지워져요"
                            className="w-8 h-8 grid place-items-center rounded-full text-ink-faint transition-colors hover:text-coral hover:bg-coral/10 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            ✕
                          </button>
                        </form>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </GlassCard>
      </section>
    </AdminShell>
  );
}

function SessionCard({
  eyebrow,
  icon,
  title,
  description,
  activeChip,
  openedAt,
  actionForm,
  editHref,
}: {
  eyebrow: string;
  icon: string;
  title: string;
  description: string;
  activeChip: string | null;
  openedAt: string | null;
  actionForm: React.ReactNode;
  editHref?: string;
}) {
  return (
    <GlassCard className="p-6 space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint">
            {eyebrow}
          </p>
          <h3 className="font-display text-xl text-ink mt-1">{title}</h3>
          <p className="text-xs text-ink-faint mt-1">{description}</p>
        </div>
        <div className="text-3xl">{icon}</div>
      </div>

      <div className="flex items-center gap-2">
        {activeChip ? (
          <MetaChip tone="emerald">{activeChip}</MetaChip>
        ) : (
          <MetaChip>닫힘</MetaChip>
        )}
        {openedAt && (
          <span className="text-[11px] text-ink-faint">{openedAt}</span>
        )}
      </div>

      {actionForm}

      {editHref && (
        <div className="pt-2 border-t border-ink/8">
          <Link
            href={editHref}
            className="text-xs text-ink-faint hover:text-ink transition-colors inline-flex items-center gap-1"
          >
            ✎ 질문 양식 편집
          </Link>
        </div>
      )}
    </GlassCard>
  );
}
