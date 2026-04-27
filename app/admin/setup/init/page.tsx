import { redirect } from "next/navigation";
import Link from "next/link";
import { isInitialized } from "@/lib/auth/class";
import { initializeClass } from "./actions";
import { GlassCard } from "@/components/glass-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default async function InitPage() {
  if (await isInitialized()) {
    redirect("/admin");
  }

  return (
    <main className="flex-1 flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md space-y-6 animate-rise">
        <div className="space-y-2">
          <Link
            href="/"
            className="inline-block text-xs uppercase tracking-[0.2em] text-ink-faint hover:text-ink transition-colors"
          >
            ← 처음으로
          </Link>
          <h1 className="font-display text-3xl text-ink mt-2">처음 설정</h1>
          <p className="text-sm text-ink-soft leading-relaxed">
            학급 정보와 마스터 PIN을 설정합니다. 이 PIN은{" "}
            <span className="text-ink font-medium">선생님만 알고 있어야</span>{" "}
            합니다. 학생 PIN 분실 시 재발급에 사용됩니다.
          </p>
        </div>

        <GlassCard className="p-7">
          <form action={initializeClass} className="space-y-5">
            <div className="space-y-2">
              <Label
                htmlFor="className"
                className="text-xs uppercase tracking-wider text-ink-soft"
              >
                학급 이름
              </Label>
              <Input
                id="className"
                name="className"
                placeholder="예: 4학년 3반"
                required
                minLength={2}
                maxLength={30}
                className="h-11 bg-white/60 border-ink/15"
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="schoolYear"
                className="text-xs uppercase tracking-wider text-ink-soft"
              >
                학년도
              </Label>
              <Input
                id="schoolYear"
                name="schoolYear"
                type="number"
                defaultValue={new Date().getFullYear()}
                required
                min={2020}
                max={2050}
                className="h-11 tabular bg-white/60 border-ink/15"
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="masterPin"
                className="text-xs uppercase tracking-wider text-ink-soft"
              >
                마스터 PIN (8자리 숫자)
              </Label>
              <Input
                id="masterPin"
                name="masterPin"
                type="password"
                inputMode="numeric"
                pattern="\d{8}"
                maxLength={8}
                minLength={8}
                autoComplete="new-password"
                required
                className="h-11 tabular tracking-[0.3em] text-center bg-white/60 border-ink/15"
              />
              <p className="text-[11px] text-ink-faint">
                생일·전화번호 등 추측 가능한 숫자는 피해주세요.
              </p>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="masterPinConfirm"
                className="text-xs uppercase tracking-wider text-ink-soft"
              >
                마스터 PIN 확인
              </Label>
              <Input
                id="masterPinConfirm"
                name="masterPinConfirm"
                type="password"
                inputMode="numeric"
                pattern="\d{8}"
                maxLength={8}
                minLength={8}
                autoComplete="new-password"
                required
                className="h-11 tabular tracking-[0.3em] text-center bg-white/60 border-ink/15"
              />
            </div>

            <Button type="submit" className="w-full h-12">
              설정 완료
            </Button>
          </form>
        </GlassCard>
      </div>
    </main>
  );
}
