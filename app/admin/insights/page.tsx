import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";
import {
  getRelationshipGraph,
  getLatestRelationshipMonth,
} from "@/lib/dashboard/relationships";
import {
  getClassSelAverage,
  getKeywordTrend,
} from "@/lib/dashboard/insights";
import { AdminShell, MetaChip, SectionHeader } from "@/components/admin-shell";
import { GlassCard } from "@/components/glass-card";
import { SelRadar } from "@/components/sel-radar";
import { RelationshipGraph } from "@/components/relationship-graph";
import { KeywordCloud } from "@/components/keyword-cloud";

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const params = await searchParams;
  const requestedMonth = params.month;
  const latestMonth = await getLatestRelationshipMonth(klass.id);
  const targetMonth = requestedMonth ?? latestMonth ?? undefined;

  const [graph, classAverage, keywords] = await Promise.all([
    getRelationshipGraph(klass.id, targetMonth),
    getClassSelAverage(klass.id),
    getKeywordTrend(klass.id, targetMonth),
  ]);

  return (
    <AdminShell
      crumbs={[
        { href: "/admin/dashboard", label: "대시보드" },
        { label: "반 인사이트" },
      ]}
      title="반 인사이트"
      subtitle="교우관계, 정서·관계 역량, 키워드 트렌드를 한눈에"
    >
      <section>
        <SectionHeader
          label="교우관계 네트워크"
          description="응답에서 언급된 친한·불편한 관계를 시각화"
          right={targetMonth && <MetaChip>{targetMonth}</MetaChip>}
        />
        <GlassCard className="p-3 sm:p-5">
          <RelationshipGraph data={graph} />
        </GlassCard>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <GlassCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base text-ink">반 평균 SEL</h3>
            <MetaChip>{classAverage.studentCount}명 분석</MetaChip>
          </div>
          {classAverage.studentCount === 0 ? (
            <p className="text-sm text-ink-faint py-12 text-center">
              아직 분석된 응답이 없어요.
            </p>
          ) : (
            <SelRadar scores={classAverage.averages} height={280} />
          )}
          <div className="grid grid-cols-5 gap-0.5 sm:gap-1 text-center text-[11px] sm:text-xs pt-3 border-t border-ink/8">
            {[
              { label: "자기인식", v: classAverage.averages.selfAwareness },
              { label: "자기관리", v: classAverage.averages.selfManagement },
              { label: "사회인식", v: classAverage.averages.socialAwareness },
              { label: "관계기술", v: classAverage.averages.relationships },
              { label: "의사결정", v: classAverage.averages.decisionMaking },
            ].map(({ label, v }) => (
              <div key={label}>
                <p className="text-ink-faint">{label}</p>
                <p className="font-display text-base text-ink tabular mt-0.5">
                  {v.toFixed(1)}
                </p>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base text-ink">키워드 트렌드</h3>
            {targetMonth && <MetaChip>{targetMonth}</MetaChip>}
          </div>
          <KeywordCloud items={keywords} />
        </GlassCard>
      </section>
    </AdminShell>
  );
}
