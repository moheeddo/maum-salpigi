import { redirect } from "next/navigation";
import Link from "next/link";
import { isInitialized } from "@/lib/auth/class";
import { getAdminSession } from "@/lib/auth/session";
import { loginAdmin } from "./actions";
import { GlassCard } from "@/components/glass-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default async function AdminLoginPage() {
  if (!(await isInitialized())) {
    redirect("/admin/setup/init");
  }
  if (await getAdminSession()) {
    redirect("/admin/dashboard");
  }

  return (
    <main className="flex-1 flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm space-y-6 animate-rise">
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="inline-block text-xs uppercase tracking-[0.2em] text-ink-faint hover:text-ink transition-colors"
          >
            ← 처음으로
          </Link>
          <h1 className="font-display text-3xl text-ink mt-2">선생님 로그인</h1>
          <p className="text-sm text-ink-soft">
            8자리 마스터 PIN을 입력하세요.
          </p>
        </div>

        <GlassCard className="p-7">
          <form action={loginAdmin} className="space-y-5">
            <div className="space-y-2">
              <Label
                htmlFor="masterPin"
                className="text-xs uppercase tracking-wider text-ink-soft"
              >
                마스터 PIN
              </Label>
              <Input
                id="masterPin"
                name="masterPin"
                type="password"
                inputMode="numeric"
                pattern="\d{8}"
                maxLength={8}
                minLength={8}
                autoComplete="current-password"
                required
                autoFocus
                className="h-12 text-lg tabular tracking-[0.4em] text-center bg-white/60 border-ink/15 focus-visible:bg-white/90"
              />
            </div>

            <Button type="submit" className="w-full h-12 text-base">
              들어가기
            </Button>
          </form>
        </GlassCard>
      </div>
    </main>
  );
}
