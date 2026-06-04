import { redirect } from "next/navigation";
import Link from "next/link";
import { eq, asc } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import { AdminShell, SectionHeader } from "@/components/admin-shell";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  bulkRegisterStudents,
  resetStudentPin,
  removeStudent,
  reissueMissingPins,
} from "./actions";
import { decryptName } from "@/lib/crypto/pii";
import { decrypt } from "@/lib/crypto/encryption";
import { PinReveal } from "./pin-reveal";
import { ReissueButton } from "./reissue-button";

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ pin?: string; n?: string }>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const params = await searchParams;
  const justIssuedPin = params.pin;
  const justIssuedNumber = params.n;

  const studentsRaw = await db
    .select()
    .from(schema.students)
    .where(eq(schema.students.classId, klass.id))
    .orderBy(asc(schema.students.classNumber));
  const students = studentsRaw.map((s) => ({
    ...s,
    name: decryptName(s.name),
    pin: s.pinEnc ? decrypt(s.pinEnc) : null,
  }));
  const missingCount = students.filter((s) => s.pin === null).length;

  return (
    <AdminShell
      crumbs={[
        { href: "/admin/dashboard", label: "대시보드" },
        { label: "학생 관리" },
      ]}
      title="학생 관리"
      subtitle={`${klass.name} · 등록된 학생 ${students.length}명`}
      actions={
        students.length > 0 ? (
          <Link href="/admin/setup/print">
            <Button variant="outline" className="bg-white/70">
              PIN 카드 인쇄
            </Button>
          </Link>
        ) : null
      }
    >
      {justIssuedPin && (
        <GlassCard tone="emerald" className="p-5 animate-rise">
          <p className="text-sm text-[oklch(0.35_0.12_160)]">
            <span className="font-display text-base">
              {justIssuedNumber}번 학생
            </span>
            의 PIN이 발급됐어요:{" "}
            <span className="font-mono text-2xl tracking-widest tabular text-[oklch(0.3_0.12_160)] mx-2">
              {justIssuedPin}
            </span>
          </p>
          <p className="text-xs text-[oklch(0.45_0.1_160)] mt-2">
            이 PIN은 학생 목록의 <span className="text-ink">“••••”</span>를 눌러 언제든 다시 볼 수 있고, PIN 카드 인쇄도 여러 번 할 수 있어요.
          </p>
        </GlassCard>
      )}

      {missingCount > 0 && (
        <GlassCard tone="amber" className="p-5 animate-rise flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <p className="text-sm text-[oklch(0.4_0.13_70)]">
              <span className="font-display text-base">{missingCount}명</span>의
              학생은 이전 방식으로 발급돼 PIN을 다시 볼 수 없어요.
            </p>
            <p className="text-xs text-[oklch(0.45_0.11_70)] mt-1">
              일괄 재발급하면 새 PIN이 발급돼 열람·인쇄할 수 있어요. 기존 PIN은
              무효화되니, 새 PIN을 학생들에게 다시 나눠주세요.
            </p>
          </div>
          <ReissueButton count={missingCount} action={reissueMissingPins} />
        </GlassCard>
      )}

      {students.length === 0 ? (
        <GlassCard className="p-7 space-y-5">
          <div>
            <h2 className="font-display text-xl text-ink">학생 명단 등록</h2>
            <p className="text-sm text-ink-soft mt-2 leading-relaxed">
              한 줄에 한 명씩{" "}
              <code className="px-1.5 py-0.5 rounded bg-haze text-ink text-xs">
                번호,이름
              </code>{" "}
              형식으로 입력하세요.
              <br />
              예시: <code className="text-ink-soft text-xs">1,김민지</code>
            </p>
          </div>

          <form action={bulkRegisterStudents} className="space-y-4">
            <Label htmlFor="roster" className="sr-only">
              학생 명단
            </Label>
            <Textarea
              id="roster"
              name="roster"
              required
              rows={12}
              placeholder={"1,김민지\n2,이서준\n3,박지호\n..."}
              className="font-mono text-sm bg-white/65 border-ink/15"
            />
            <Button type="submit" className="w-full h-11">
              일괄 등록 + PIN 발급
            </Button>
          </form>
        </GlassCard>
      ) : (
        <section>
          <SectionHeader label="학생 명단" />
          <GlassCard className="p-1 overflow-hidden">
            <ul className="divide-y divide-ink/8">
              {students.map((s) => (
                <li
                  key={s.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-haze grid place-items-center text-xs tabular text-ink-soft">
                      {s.classNumber}
                    </span>
                    <span className="text-sm text-ink truncate">{s.name}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <PinReveal pin={s.pin} />
                    <form action={resetStudentPin}>
                      <input type="hidden" name="studentId" value={s.id} />
                      <Button
                        variant="ghost"
                        size="sm"
                        type="submit"
                        className="text-xs"
                      >
                        새 PIN
                      </Button>
                    </form>
                    <form action={removeStudent}>
                      <input type="hidden" name="studentId" value={s.id} />
                      <Button
                        variant="ghost"
                        size="sm"
                        type="submit"
                        className="text-xs text-coral hover:text-coral/80"
                      >
                        삭제
                      </Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </GlassCard>
        </section>
      )}
    </AdminShell>
  );
}
