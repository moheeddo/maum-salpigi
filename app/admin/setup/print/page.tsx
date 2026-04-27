import { redirect } from "next/navigation";
import Link from "next/link";
import { getAdminSession } from "@/lib/auth/session";
import { readFlash } from "@/lib/auth/flash";
import { getClassSingleton } from "@/lib/auth/class";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { PrintButton } from "./print-button";

type PinRow = { classNumber: number; name: string; pin: string };

export default async function PrintPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  const klass = await getClassSingleton();
  if (!klass) redirect("/admin/setup/init");

  const rows = await readFlash<PinRow[]>();

  if (!rows || rows.length === 0) {
    return (
      <main className="flex-1 flex items-center justify-center px-6">
        <GlassCard className="max-w-md p-8 text-center space-y-4 animate-rise">
          <div className="text-3xl">🔒</div>
          <h1 className="font-display text-xl text-ink">표시할 PIN이 없어요</h1>
          <p className="text-sm text-ink-soft leading-relaxed">
            PIN은 발급 직후 한 번만 볼 수 있어요. 학생 관리 화면에서{" "}
            <span className="text-ink">"새 PIN"</span>을 눌러 재발급하세요.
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
              이 화면을 떠나면 PIN을 다시 볼 수 없어요.{" "}
              <span className="text-ink">지금 인쇄하거나 옮겨 적어두세요.</span>
            </p>
          </div>
          <PrintButton />
        </header>

        <GlassCard tone="amber" className="p-4 print:hidden">
          <p className="text-xs text-[oklch(0.4_0.13_70)]">
            🔒 이 PIN들은 데이터베이스에 평문으로 저장돼있지 않아요. 새로고침·뒤로가기 후 다시 들어오면 비어있어요. 5분 후 자동 만료.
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
              <p className="font-mono tabular text-3xl tracking-[0.3em] text-ink mt-1">
                {r.pin}
              </p>

              <p className="text-[10px] text-ink-faint mt-3">
                선생님께만 보여주는 비밀번호예요
              </p>
            </article>
          ))}
        </div>

        <p className="text-xs text-center text-ink-faint print:hidden">
          5분 후 자동으로 사라져요.
        </p>
      </div>
    </main>
  );
}
