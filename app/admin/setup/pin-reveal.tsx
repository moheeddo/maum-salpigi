"use client";

import { useState } from "react";

export function PinReveal({ pin }: { pin: string | null }) {
  const [shown, setShown] = useState(false);

  if (!pin) {
    return (
      <span className="text-xs text-ink-faint tabular">
        — <span className="text-[10px]">새 PIN 필요</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setShown((v) => !v)}
      title={shown ? "숨기기" : "PIN 보기"}
      className="font-mono text-sm tabular tracking-widest text-ink-soft hover:text-ink transition-colors px-2 py-1 rounded-lg hover:bg-haze"
    >
      {shown ? pin : "••••"}
    </button>
  );
}
