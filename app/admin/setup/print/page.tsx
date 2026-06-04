import { redirect } from "next/navigation";
import Link from "next/link";
import { eq, asc } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth/session";
import { getClassSingleton } from "@/lib/auth/class";
import { db, schema } from "@/lib/db/client";
import { decryptName } from "@/lib/crypto/pii";
import { decrypt } from "@/lib/crypto/encryption";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { PrintButton } from "./print-button";

type PinCard = {
  classNumber: number;
  name: string;
  pin: string | null; // null = 아직 암호화 PIN이 없는 기존 학생 (재발급 필요)
};

export default async function PrintPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const studentsRaw = await db
    .select()
    .from(schema.students)
    .where(eq(schema.students.classId, klass.id))
    .orderBy(asc(schema.students.classNumber));

  const rows: PinCard[] = studentsRaw.map((s) => ({
    classNumber: s.classNumber,
    name: decryptName(s.name),
    pin: s.pinEnc ? decrypt(s.pinEnc) : null,
  }));

  if (rows.length === 0) {
    return (
      <main className="flex-1 flex items-center justify-center px-6">
        <GlassCard className="max-w-md p-8 text-center space-y-4 animate-rise">
          <div className="text-3xl">🪪</div>
          <h1 className="font-display text-xl text-ink">인쇄할 학생이 없어요</h1>
          <p className="text-sm text-ink-soft leading-relaxed">
            먼저 학생 명단을 등록해주세요.
          </p>
          <Link href="/admin/setup">
            <Button variant="outline" className="bg-white/70">
              학생 관리로
            </Button>
          </Link>
        </GlassCard>
      </main>
    );
  }

  const missing = rows.filter((r) => r.pin === null);

  return (
    <main className="flex-1 px-6 py-8 print:p-0">
      <div className="max-w-5xl mx-auto space-y-6 animate-rise">
        <header className="print:hidden flex items-end justify-between flex-wrap gap-4">
          <div>
            <Link
              href="/admin/setup"
              className="text-xs uppercase tracking-[0.18em] text-ink-faint hover:text-ink transition-colors"
            >
              ← 학생 관리
            </Link>
            <h1 className="font-display text-3xl text-ink mt-2">
              PIN 카드 인쇄
            </h1>
            <p className="text-sm text-ink-soft mt-1">
              학생 {rows.length}명의 PIN 카드예요.{" "}
              <span className="text-ink">필요할 때마다 몇 번이든 인쇄할 수 있어요.</span>
            </p>
          </div>
          <PrintButton />
        </header>

        {missing.length > 0 && (
          <GlassCard tone="amber" className="p-4 print:hidden">
            <p className="text-xs text-[oklch(0.4_0.13_70)]">
              ⚠️ {missing.map((m) => `${m.classNumber}번`).join(", ")} 학생은 이전 방식으로 발급돼 PIN을 다시 볼 수 없어요.{" "}
              <Link href="/admin/setup" className="underline">학생 관리</Link>에서 <span className="text-ink">“새 PIN”</span>을 눌러 재발급하면 이 카드에 나타나요.
            </p>
          </GlassCard>
        )}

        <GlassCard tone="emerald" className="p-4 print:hidden">
          <p className="text-xs text-[oklch(0.35_0.12_160)]">
            🔒 PIN은 암호화되어 안전하게 보관돼요. 이 화면은 선생님(관리자)만 볼 수 있어요. 출력물은 학생에게 나눠준 뒤 잘 관리해주세요.
          </p>
        </GlassCard>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 print:grid-cols-3 print:gap-2">
          {rows.map((r) => (
            <article
              key={r.classNumber}
              className="glass rounded-2xl p-4 break-inside-avoid text-center print:border print:border-ink/40 print:shadow-none print:bg-white"
            >
              <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                {klass.name}
              </p>
              <p className="font-display text-xl text-ink mt-1">{r.name}</p>
              <p className="text-xs tabular text-ink-soft">
                {r.classNumber}번
              </p>

              <div className="my-4 divider-dot" />

              <p className="text-[10px] uppercase tracking-[0.18em] text-ink-faint">
                pin
              </p>
              {r.pin ? (
                <p className="font-mono tabular text-3xl tracking-[0.3em] text-ink mt-1">
                  {r.pin}
                </p>
              ) : (
                <p className="font-mono text-base text-ink-faint mt-2 print:hidden">
                  재발급 필요
                </p>
              )}

              <p className="text-[10px] text-ink-faint mt-3">
                선생님께만 보여주는 비밀번호예요
              </p>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
