import { Toaster } from "@/components/ui/sonner";

export const dynamic = "force-dynamic";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      {/* 양식 저장 등 toast 알림 — 앱이 라이트 톤 단일이라 OS 다크모드를 따르지 않는다 */}
      <Toaster position="top-center" theme="light" />
    </>
  );
}
