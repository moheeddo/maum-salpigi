import Link from "next/link";
import { GlassCard } from "@/components/glass-card";

export default function Home() {
  return (
    <main className="relative flex-1 flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-3xl space-y-12 animate-rise">
        <header className="space-y-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-ink-faint">
            <span className="w-8 divider-dot" />
            마음 살피기
            <span className="w-8 divider-dot" />
          </div>
          <h1 className="font-display text-5xl sm:text-6xl tracking-tight text-ink leading-[1.05]">
            선생님과 나의
            <br />
            <span className="text-amber">조용한 대화</span>
          </h1>
          <p className="text-base text-ink-soft max-w-lg leading-relaxed">
            매월 우리반 친구들의 마음을 살피고, AI가 사회정서학습(SEL)
            관점에서 조심스럽게 분석을 거듭니다. 진심을 적는 노트, 진심을
            읽는 도구.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2 stagger-children">
          <Link
            href="/student"
            className="group block transition-transform duration-500 hover:-translate-y-0.5"
          >
            <GlassCard className="p-7 h-full space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-[0.18em] text-ink-faint">
                  for student
                </span>
                <span className="text-2xl">🌱</span>
              </div>
              <h2 className="font-display text-2xl text-ink">학생</h2>
              <p className="text-sm text-ink-soft leading-relaxed">
                출석번호와 4자리 PIN으로 들어와요. <br />
                솔직하게 써도 괜찮아요. 선생님만 봐요.
              </p>
              <div className="pt-2 text-sm font-medium text-amber group-hover:translate-x-1 transition-transform">
                들어가기 →
              </div>
            </GlassCard>
          </Link>

          <Link
            href="/admin"
            className="group block transition-transform duration-500 hover:-translate-y-0.5"
          >
            <GlassCard className="p-7 h-full space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-[0.18em] text-ink-faint">
                  for teacher
                </span>
                <span className="text-2xl">📓</span>
              </div>
              <h2 className="font-display text-2xl text-ink">선생님</h2>
              <p className="text-sm text-ink-soft leading-relaxed">
                마스터 PIN으로 학급을 관리하고, <br />
                AI 분석과 대시보드를 확인합니다.
              </p>
              <div className="pt-2 text-sm font-medium text-amber group-hover:translate-x-1 transition-transform">
                들어가기 →
              </div>
            </GlassCard>
          </Link>
        </div>

        <footer className="pt-6 flex items-center gap-3 text-xs text-ink-faint">
          <span>SEL · NVC 기반 코칭 보조</span>
          <span className="opacity-50">·</span>
          <span>학급 1개 전용 도구</span>
          <span className="opacity-50">·</span>
          <span>대학원 연구 자료</span>
        </footer>
      </div>
    </main>
  );
}
