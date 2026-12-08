import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { BookOpen, ClipboardList, Stethoscope, UserRound } from "lucide-react";

export default async function CenterLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const role = (session.user as { role?: string }).role;
  if (role !== "therapist") redirect("/dashboard");

  const therapist = await prisma.therapist.findUnique({
    where: { userId: session.user.id },
    include: { center: { select: { name: true, inviteCode: true } } },
  });
  if (!therapist) redirect("/therapist/join");

  const isOwner = therapist.role === "owner";

  const NAV = [
    ...(isOwner ? [{ href: "/center", icon: Stethoscope, label: "상담소 현황" }] : []),
    { href: "/center/children", icon: UserRound, label: "담당 아이" },
    { href: "/center/homework", icon: ClipboardList, label: "숙제 배정" },
    { href: "/center/notes", icon: BookOpen, label: "치료 일지" },
  ];

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-40 h-14 px-5 flex items-center gap-3 bg-surface/95 backdrop-blur border-b border-line">
        <Stethoscope className="w-6 h-6 text-ink shrink-0" strokeWidth={1.75} aria-hidden />
        <div className="flex-1 min-w-0">
          <p className="font-bold text-ink text-base leading-none truncate">{therapist.center.name}</p>
          <p className="text-xs text-ink-muted font-semibold leading-none mt-1">
            {isOwner ? "상담소장" : "상담사"} · {therapist.name}
          </p>
        </div>
        <Link href="/dashboard"
          className="shrink-0 inline-flex items-center h-9 px-3 rounded-[var(--radius-md)] border border-line-strong bg-surface-raised text-sm text-ink font-semibold hover:bg-surface-sunken transition-colors">
          부모 앱으로
        </Link>
      </header>

      <div className="md:flex md:min-h-[calc(100dvh-3.5rem)]">
        <aside className="hidden md:flex flex-col w-52 sticky top-14 h-[calc(100dvh-3.5rem)] shrink-0 bg-surface border-r border-line">
          {/* 초대코드 표시 — owner만 */}
          {isOwner && (
            <div className="px-4 py-3 border-b border-line">
              <p className="text-xs font-semibold text-ink-muted mb-1">상담소 초대코드</p>
              <p className="font-mono font-bold text-apricot-strong text-sm tracking-wider">
                {therapist.center.inviteCode}
              </p>
            </div>
          )}
          <nav className="flex-1 px-3 py-4 space-y-1">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href}
                  className="flex items-center gap-3 h-11 px-3 rounded-[var(--radius-md)] transition-colors font-semibold text-ink hover:bg-surface-sunken">
                  <Icon className="w-5 h-5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
                  <span className="text-sm">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 pb-28 md:pb-10">{children}</main>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden">
        <div className="bg-surface-raised border-t border-line">
          <div className="flex items-center justify-around px-2 py-1.5">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.href} href={item.href}
                  className="flex flex-col items-center justify-center gap-0.5 min-h-11 px-2 rounded-[var(--radius-md)] text-ink-muted hover:text-ink transition-colors">
                  <Icon className="w-6 h-6" strokeWidth={1.75} aria-hidden />
                  <span className="text-xs font-semibold whitespace-nowrap">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}
