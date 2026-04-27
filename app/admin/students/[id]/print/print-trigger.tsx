"use client";

import { Button } from "@/components/ui/button";

export function PrintTrigger() {
  return (
    <Button onClick={() => window.print()} className="print:hidden">
      🖨 인쇄 / PDF 저장
    </Button>
  );
}
