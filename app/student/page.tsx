import { redirect } from "next/navigation";
import Link from "next/link";
import { getStudentSession } from "@/lib/auth/session";
import { isInitialized } from "@/lib/auth/class";
import { loginStudent } from "./actions";
import { GlassCard } from "@/components/glass-card";
import { PinLoginForm } from "@/components/pin-login-form";

export default async function StudentLoginPage() {
  if (!(await isInitialized())) {
    return (
      <main className="flex-1 flex items-center justify-center px-5 sm:px-6">
        <GlassCard className="max-w-md p-8 text-center space-y-3 animate-rise">
          <div className="text-3xl">🌿</div>
          <h1 className="font-display text-2xl text-ink">아직 준비 중이에요</h1>
          <p className="text-sm text-ink-soft">
            선생님이 먼저 학급을 준비해야 들어올 수 있어요.
          </p>
        </GlassCard>
      </main>
    );
  }

  if (await getStudentSession()) {
    redirect("/student/forms");
  }

  return (
    <main className="flex-1 flex items-center justify-center px-5 sm:px-6 py-12">
      <div className="w-full max-w-sm space-y-6 animate-rise">
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="inline-block text-xs uppercase tracking-[0.2em] text-ink-faint hover:text-ink transition-colors"
          >
            ← 처음으로
          </Link>
          <h1 className="font-display text-3xl text-ink mt-2">
            안녕! 들어와요 🌱
          </h1>
          <p className="text-sm text-ink-soft leading-relaxed">
            솔직하게 써도 괜찮아요.
            <br />
            <span className="text-ink font-medium">선생님만 봐요.</span>
          </p>
        </div>

        <GlassCard className="p-6 sm:p-7">
          <PinLoginForm
            action={loginStudent}
            submitLabel="들어가기"
            pendingLabel="들어가는 중…"
            fields={[
              {
                name: "classNumber",
                label: "출석번호",
                type: "number",
                inputMode: "numeric",
                min: 1,
                max: 50,
                autoFocus: true,
                className:
                  "h-12 text-lg tabular bg-white/60 border-ink/15 focus-visible:bg-white/90 disabled:opacity-60",
              },
              {
                name: "pin",
                label: "4자리 PIN",
                pattern: "\\d{4}",
                minLength: 4,
                maxLength: 4,
                className:
                  "h-12 text-lg tabular tracking-[0.5em] text-center bg-white/60 border-ink/15 focus-visible:bg-white/90 disabled:opacity-60",
              },
            ]}
          />
        </GlassCard>

        <p className="text-xs text-center text-ink-faint">
          PIN을 잊었다면 선생님께 살짝 말해주세요 ✨
        </p>
      </div>
    </main>
  );
}
