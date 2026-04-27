import Link from "next/link";
import { GlassCard } from "@/components/glass-card";
import { Button } from "@/components/ui/button";
import { logoutStudent } from "../actions";

export default function DonePage() {
  const messages = [
    "잘 보내줘서 고마워요 🌟",
    "솔직하게 써준 마음, 선생님이 잘 받았어요.",
    "오늘 하루도 잘 지내요!",
    "네 이야기를 들려줘서 정말 고마워요.",
    "용기 내서 써줘서 멋져요.",
  ];
  const message = messages[Math.floor(Math.random() * messages.length)];

  return (
    <main className="flex-1 flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm space-y-6 animate-rise">
        <GlassCard className="p-8 text-center space-y-5">
          <div className="text-6xl">🌱</div>
          <h1 className="font-display text-2xl text-ink">
            선생님께 잘 전달됐어요
          </h1>
          <p className="text-sm text-ink-soft leading-relaxed">{message}</p>

          <div className="space-y-2 pt-3">
            <Link href="/student/forms">
              <Button variant="outline" className="w-full h-11 bg-white/70">
                다른 폼 보기
              </Button>
            </Link>
            <form action={logoutStudent}>
              <Button
                variant="ghost"
                className="w-full h-11 text-ink-faint hover:text-ink"
                type="submit"
              >
                나가기
              </Button>
            </form>
          </div>
        </GlassCard>
      </div>
    </main>
  );
}
