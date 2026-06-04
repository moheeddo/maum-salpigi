"use client";

import { Button } from "@/components/ui/button";

export function ReissueButton({
  count,
  action,
}: {
  count: number;
  action: () => Promise<void>;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        const ok = window.confirm(
          `PIN을 다시 볼 수 없는 ${count}명의 PIN을 새로 발급할까요?\n\n` +
            `• 기존 PIN은 즉시 무효화돼요.\n` +
            `• 새 PIN을 학생들에게 다시 나눠줘야 해요.\n` +
            `• 발급 후 인쇄 화면으로 이동해요.`,
        );
        if (!ok) e.preventDefault();
      }}
    >
      <Button type="submit" variant="outline" className="bg-white/70 text-xs">
        🔄 {count}명 PIN 일괄 재발급
      </Button>
    </form>
  );
}
