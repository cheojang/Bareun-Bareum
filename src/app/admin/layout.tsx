import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { isAdmin } from "@/lib/admin-auth";
import AdminNav from "./_components/AdminNav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  // isAdmin 단일 게이트 — API 라우트들과 동일 기준 (개발 계정 포함)
  if (!isAdmin(session?.user?.email)) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-dvh bg-surface">
      {/* 관리자 상단 바 */}
      <header className="sticky top-0 z-40 bg-surface">
        <div className="px-6 py-3 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-ink-muted" strokeWidth={1.75} aria-hidden />
          <p className="font-bold text-ink">관리자 패널</p>
          <span className="text-xs text-ink-muted ml-auto">{session?.user?.email}</span>
        </div>
        <AdminNav />
      </header>
      {children}
    </div>
  );
}
