import { redirect } from "next/navigation";
import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import {
  getActiveInitialSession,
  getActiveMonthlySession,
} from "@/lib/sessions/manage";
import {
  getPrioritizedStudents,
  getUnsubmittedStudents,
} from "@/lib/dashboard/priority";
import {
  getClassSelAverage,
  getKeywordTrend,
} from "@/lib/dashboard/insights";
import { getLatestRelationshipMonth } from "@/lib/dashboard/relationships";
import { logoutAdmin } from "../actions";
import {
  AdminShell,
  SectionHeader,
  MetaChip,
} from "@/components/admin-shell";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { RiskBadge } from "@/components/risk-badge";
import { SelRadar } from "@/components/sel-radar";
import { KeywordCloud } from "@/components/keyword-cloud";

export default async function DashboardPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");

  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const [
    studentCount,
    activeInitial,
    activeMonthly,
    priority,
    classAverage,
    latestMonth,
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.students)
      .where(eq(schema.students.classId, klass.id))
      .then((r) => r[0]?.count ?? 0),
    getActiveInitialSession(klass.id),
    getActiveMonthlySession(klass.id),
    getPrioritizedStudents(klass.id, 3),
    getClassSelAverage(klass.id),
    getLatestRelationshipMonth(klass.id),
  ]);

  const topKeywords = await getKeywordTrend(klass.id, latestMonth ?? undefined);
  const activeSession = activeMonthly ?? activeInitial;
  const unsubmitted = activeSession
    ? await getUnsubmittedStudents(klass.id, activeSession.id)
    : [];

  const hasHighRisk = priority.some((p) => p.riskLevel === "high");
  const sessionLabel = activeSession
    ? activeSession.type === "initial"
      ? "학기초 폼 열림"
      : `${activeSession.monthLabel} 쪽지상담 열림`
    : "열린 세션 없음";

  return (
    <AdminShell
      title={klass.name}
      subtitle={`${klass.schoolYear}학년도 · 학생 ${studentCount}명 · ${sessionLabel}`}
      actions={
        <form action={logoutAdmin}>
          <Button
            variant="ghost"
            type="submit"
            className="text-ink-faint hover:text-ink"
          >
            로그아웃
          </Button>
        </form>
      }
    >
      {/* 위급 안내 — high 위험만 표시 */}
      {hasHighRisk && (
        <GlassCard tone="coral" className="p-5">
          <div className="flex items-start gap-4">
            <span className="text-2xl mt-0.5">⚠️</span>
            <div className="flex-1 space-y-2">
              <p className="font-display text-lg text-[oklch(0.4_0.16_25)]">
                관찰이 시급해 보이는 학생이 있어요
              </p>
              <p className="text-sm text-[oklch(0.45_0.13_25)] leading-relaxed">
                AI 분석은 진단이 아닙니다. 필요하다면 전문 기관과 함께해주세요.
              </p>
              <ul className="text-xs space-y-0.5 text-[oklch(0.5_0.13_25)]">
                <li>· 청소년상담복지센터 <strong>1388</strong> (24시간)</li>
                <li>· Wee센터·Wee클래스 (학교 상담실)</li>
                <li>· 아동학대 신고 <strong>112 / 129</strong></li>
              </ul>
            </div>
          </div>
        </GlassCard>
      )}

      {/* 오늘의 우선순위 */}
      <section>
        <SectionHeader
          label="오늘의 우선순위"
          description="위험도와 변화 추이를 종합해 자동 선정"
          right={<MetaChip>auto</MetaChip>}
        />
        {priority.length === 0 ? (
          <GlassCard className="p-10 text-center text-sm text-ink-faint">
            아직 분석된 응답이 없거나, 모든 학생이 일상 수준이에요.
          </GlassCard>
        ) : (
          <div className="grid gap-4 md:grid-cols-3 stagger-children">
            {priority.map((p) => (
              <Link key={p.studentId} href={`/admin/students/${p.studentId}`}>
                <GlassCard className="p-5 h-full transition-all duration-500 hover:-translate-y-0.5 group">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint tabular">
                        {p.classNumber}번
                      </p>
                      <p className="font-display text-xl text-ink mt-0.5">
                        {p.studentName}
                      </p>
                    </div>
                    <RiskBadge level={p.riskLevel} />
                  </div>
                  <p className="text-[13px] text-ink-soft leading-relaxed line-clamp-3">
                    {p.summary}
                  </p>
                  {p.riskReasons.length > 0 && (
                    <p className="text-xs text-ink-faint mt-3 border-t border-ink/8 pt-3 line-clamp-2">
                      🔍 {p.riskReasons[0]}
                    </p>
                  )}
                </GlassCard>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 미응답 학생 */}
      {activeSession && unsubmitted.length > 0 && (
        <section>
          <SectionHeader
            label="아직 응답 안 한 친구"
            right={
              <MetaChip tone="amber">
                {activeSession.type === "initial"
                  ? "학기초"
                  : activeSession.monthLabel}
              </MetaChip>
            }
          />
          <GlassCard className="p-5">
            <div className="flex flex-wrap gap-2">
              {unsubmitted.map((s) => (
                <Link key={s.id} href={`/admin/students/${s.id}`}>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs glass-quiet hover:bg-amber/10 transition-colors cursor-pointer">
                    <span className="tabular text-ink-faint">
                      {s.classNumber}
                    </span>
                    <span className="text-ink">{s.name}</span>
                  </span>
                </Link>
              ))}
            </div>
          </GlassCard>
        </section>
      )}

      {/* 인사이트 미리보기 */}
      {classAverage.studentCount > 0 && (
        <section>
          <SectionHeader
            label="반 분위기 미리보기"
            description="더 자세한 그래프는 반 인사이트에서"
            right={
              <Link href="/admin/insights">
                <Button variant="ghost" size="sm" className="text-ink-soft">
                  자세히 보기 →
                </Button>
              </Link>
            }
          />
          <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
            <GlassCard className="p-4 sm:p-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display text-base text-ink">반 평균 SEL</h3>
                <MetaChip>{classAverage.studentCount}명</MetaChip>
              </div>
              <SelRadar scores={classAverage.averages} height={210} />
            </GlassCard>

            <GlassCard className="p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-base text-ink">키워드 트렌드</h3>
                {latestMonth && <MetaChip>{latestMonth}</MetaChip>}
              </div>
              <KeywordCloud items={topKeywords.slice(0, 14)} />
            </GlassCard>
          </div>
        </section>
      )}

      {/* 빠른 이동 */}
      <section>
        <SectionHeader label="빠른 이동" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <NavCard
            href="/admin/insights"
            title="반 인사이트"
            sub="교우관계 그래프 + 반 평균"
            icon="🌐"
            featured
          />
          <NavCard
            href="/admin/students"
            title="학생 상담 기록"
            sub="학생별 응답·AI 분석·메모"
            icon="📓"
          />
          <NavCard
            href="/admin/sessions"
            title="세션 관리"
            sub="폼 열기·닫기"
            icon="🗓"
          />
          <NavCard
            href="/admin/setup"
            title="학생 관리"
            sub="명단·PIN 발급"
            icon="🪪"
          />
        </div>
        <div className="mt-3 text-right">
          <Link
            href="/admin/admin-tools"
            className="text-xs uppercase tracking-[0.18em] text-ink-faint hover:text-ink"
          >
            학급 도구 (백업 · PIN 변경 · 초기화) →
          </Link>
        </div>
      </section>
    </AdminShell>
  );
}

function NavCard({
  href,
  title,
  sub,
  icon,
  featured = false,
}: {
  href: string;
  title: string;
  sub: string;
  icon: string;
  featured?: boolean;
}) {
  return (
    <Link href={href}>
      <GlassCard
        className={`p-5 h-full transition-all duration-500 hover:-translate-y-0.5 ${
          featured ? "ring-1 ring-amber/40" : ""
        }`}
      >
        <div className="text-2xl mb-3">{icon}</div>
        <p className="font-display text-base text-ink">{title}</p>
        <p className="text-xs text-ink-faint mt-1">{sub}</p>
      </GlassCard>
    </Link>
  );
}
