import Link from "next/link";
import { GlassCard } from "@/components/glass-card";

export default function Home() {
  return (
    <main className="relative flex-1 flex flex-col px-5 sm:px-6 py-10 sm:py-14">
      {/* 우상단 작은 선생님 진입 — 아이들이 누를 생각 안 들도록 작게, 모서리에, 회색 톤 */}
      <div className="absolute top-5 right-5 z-10">
        <Link
          href="/admin"
          className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs text-ink-faint hover:text-ink-soft transition-colors bg-white/40 hover:bg-white/65 backdrop-blur-sm ring-1 ring-ink/8"
          aria-label="선생님 로그인 (관리자 전용)"
        >
          <span className="opacity-60 group-hover:opacity-100 transition-opacity">
            👤
          </span>
          <span>선생님</span>
        </Link>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-2xl mx-auto animate-rise">
        <header className="text-center space-y-3 mb-10 sm:mb-12">
          <div className="flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.22em] text-ink-faint">
            <span className="w-8 divider-dot" />
            마음 살피기
            <span className="w-8 divider-dot" />
          </div>
          <h1 className="font-display text-4xl sm:text-5xl tracking-tight text-ink leading-[1.1]">
            안녕!
            <br />
            <span className="text-amber">오늘 마음</span>은 어때요?
          </h1>
          <p className="text-sm sm:text-base text-ink-soft max-w-md mx-auto leading-relaxed">
            솔직하게 써도 괜찮아요.
            <br className="sm:hidden" />
            <span className="text-ink font-medium">선생님만 봐요.</span>
          </p>
        </header>

        {/* 학생 카드 — 전면, 크게, 따뜻하게 */}
        <Link href="/student" className="block w-full group">
          <GlassCard className="p-8 sm:p-12 transition-all duration-500 group-hover:-translate-y-1 group-active:scale-[0.99]">
            <div className="flex flex-col items-center text-center space-y-6">
              <div className="text-7xl sm:text-8xl select-none">🌱</div>

              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.22em] text-amber">
                  for student
                </p>
                <h2 className="font-display text-3xl sm:text-4xl text-ink">
                  들어가기
                </h2>
                <p className="text-sm text-ink-soft">
                  출석번호와 4자리 PIN으로 들어와요
                </p>
              </div>

              <div className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-ink text-canvas text-sm font-medium group-hover:gap-3 transition-all">
                시작하기
                <span className="transition-transform group-hover:translate-x-1">
                  →
                </span>
              </div>
            </div>
          </GlassCard>
        </Link>
      </div>

      <footer className="mt-8 sm:mt-12 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-ink-faint">
        <span>SEL · NVC 기반 코칭 보조</span>
        <span className="opacity-50">·</span>
        <span>학급 1개 전용 도구</span>
      </footer>
    </main>
  );
}
