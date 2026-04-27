import { redirect } from "next/navigation";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import { AdminShell, SectionHeader } from "@/components/admin-shell";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeMasterPin, resetForNewYear } from "./actions";

export default async function AdminToolsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const [studentCount, responseCount, analysisCount] = await Promise.all([
    db
      .select({ id: schema.students.id })
      .from(schema.students)
      .where(eq(schema.students.classId, klass.id))
      .then((r) => r.length),
    db
      .select({ id: schema.responses.id })
      .from(schema.responses)
      .innerJoin(
        schema.students,
        eq(schema.responses.studentId, schema.students.id),
      )
      .where(eq(schema.students.classId, klass.id))
      .then((r) => r.length),
    db
      .select({ id: schema.analyses.id })
      .from(schema.analyses)
      .innerJoin(
        schema.responses,
        eq(schema.analyses.responseId, schema.responses.id),
      )
      .innerJoin(
        schema.students,
        eq(schema.responses.studentId, schema.students.id),
      )
      .where(eq(schema.students.classId, klass.id))
      .then((r) => r.length),
  ]);

  return (
    <AdminShell
      crumbs={[
        { href: "/admin/dashboard", label: "대시보드" },
        { label: "학급 도구" },
      ]}
      title="학급 도구"
      subtitle="백업, PIN 변경, 학년말 초기화"
    >
      {/* 데이터 백업 */}
      <section>
        <SectionHeader
          label="데이터 백업"
          description="학생 응답·AI 분석·코칭 노트를 JSON으로 내려받아 보관"
        />
        <GlassCard className="p-6 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <Stat label="학생" value={studentCount} />
            <Stat label="응답" value={responseCount} />
            <Stat label="분석" value={analysisCount} />
          </div>
          <p className="text-xs text-ink-soft leading-relaxed">
            아래 버튼을 누르면 모든 학생·응답·분석·코칭 노트를 한 파일로 내려받습니다.
            안전한 외장 디스크나 학교 클라우드에 보관하세요.
          </p>
          <a
            href="/api/export"
            download={`마음살피기-${klass.name}-${new Date().toISOString().slice(0, 10)}.json`}
          >
            <Button className="w-full">전체 데이터 JSON 다운로드</Button>
          </a>
        </GlassCard>
      </section>

      {/* 마스터 PIN 변경 */}
      <section>
        <SectionHeader
          label="마스터 PIN 변경"
          description="현재 PIN을 알아야 변경할 수 있어요"
        />
        <GlassCard className="p-6">
          <form action={changeMasterPin} className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="currentPin" className="text-xs uppercase tracking-wider text-ink-soft">
                현재 PIN
              </Label>
              <Input
                id="currentPin"
                name="currentPin"
                type="password"
                pattern="\d{8}"
                maxLength={8}
                minLength={8}
                required
                className="h-11 tabular tracking-[0.3em] text-center bg-white/65"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="newPin" className="text-xs uppercase tracking-wider text-ink-soft">
                새 PIN (8자리)
              </Label>
              <Input
                id="newPin"
                name="newPin"
                type="password"
                pattern="\d{8}"
                maxLength={8}
                minLength={8}
                required
                className="h-11 tabular tracking-[0.3em] text-center bg-white/65"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirmPin" className="text-xs uppercase tracking-wider text-ink-soft">
                새 PIN 확인
              </Label>
              <Input
                id="confirmPin"
                name="confirmPin"
                type="password"
                pattern="\d{8}"
                maxLength={8}
                minLength={8}
                required
                className="h-11 tabular tracking-[0.3em] text-center bg-white/65"
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" variant="outline" className="bg-white/70">
                PIN 변경
              </Button>
            </div>
          </form>
        </GlassCard>
      </section>

      {/* 학년말 초기화 */}
      <section>
        <SectionHeader
          label="학년말 초기화"
          description="새 학년을 맞이하기 전, 학생·응답·분석·노트를 모두 삭제"
        />
        <GlassCard tone="coral" className="p-6 space-y-4">
          <p className="text-sm text-[oklch(0.4_0.14_25)] leading-relaxed">
            <strong>주의:</strong> 이 작업은 되돌릴 수 없어요. 먼저 위의{" "}
            <strong>전체 데이터 JSON 다운로드</strong>로 백업한 뒤 진행하세요.
            <br />
            마스터 PIN, 학급 정보, 양식(설문 템플릿)은 유지됩니다.
          </p>
          <form action={resetForNewYear} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider text-[oklch(0.45_0.13_25)]">
                확인 문구 입력
              </Label>
              <Input
                name="confirmText"
                placeholder="초기화"
                required
                className="h-11 bg-white/80"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider text-[oklch(0.45_0.13_25)]">
                마스터 PIN
              </Label>
              <Input
                name="confirmPin"
                type="password"
                pattern="\d{8}"
                maxLength={8}
                minLength={8}
                required
                className="h-11 tabular tracking-[0.3em] text-center bg-white/80"
              />
            </div>
            <Button
              type="submit"
              className="h-11 self-end bg-coral text-white hover:bg-coral/90"
              onClick={undefined}
            >
              초기화 실행
            </Button>
          </form>
        </GlassCard>
      </section>

      <div className="text-center pt-4">
        <Link
          href="/admin/dashboard"
          className="text-xs uppercase tracking-[0.18em] text-ink-faint hover:text-ink"
        >
          ← 대시보드로
        </Link>
      </div>
    </AdminShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white/55 border border-ink/8 p-4">
      <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint">
        {label}
      </p>
      <p className="font-display text-3xl text-ink mt-1 tabular">
        {value.toLocaleString()}
      </p>
    </div>
  );
}
