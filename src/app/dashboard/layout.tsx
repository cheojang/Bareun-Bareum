import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SoriLogo } from "@/components/ui/SoriMascot";
import { Lock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSelectedChildId } from "@/lib/child-cookie";
import { hasConsent } from "@/lib/consent";
import { ChildSelector } from "@/components/dashboard/ChildSelector";
import { SidebarNavItems, BottomNavItems } from "@/components/dashboard/DashboardNav";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { ServiceWorkerRegistrar } from "@/components/dashboard/ServiceWorkerRegistrar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const isGuest = session.user.isGuest === true;

  // 네 쿼리를 병렬 실행 — 각각 독립적이므로 순차 await 불필요
  const [childList, savedId, unreadCount, consented] = await Promise.all([
    isGuest
      ? Promise.resolve<{ id: string; name: string; mascotLevel: number; image: string | null }[]>([])
      : prisma.child.findMany({
          where: { userId: session.user.id! },
          orderBy: { createdAt: "asc" },
          select: { id: true, name: true, mascotLevel: true, image: true },
        }),
    isGuest ? Promise.resolve("") : getSelectedChildId(),
    isGuest
      ? Promise.resolve(0)
      : prisma.announcement.count({
          where: {
            isPublished: true,
            reads: { none: { userId: session.user.id! } },
          },
        }).catch(() => 0), // 테이블 미생성 시 0으로 폴백
    hasConsent(session.user.id!),
  ]);

  // 약관 동의 기록이 없으면 동의 페이지로 (최초 1회만 — 동의 일시는 DB에 보존)
  if (!consented) redirect("/consent");
  const validId =
    childList.find((c) => c.id === savedId)?.id ?? childList[0]?.id ?? "";

  // 상담소 기능 2단계에서 활성화 예정 — 현재 비활성화
  const hasTherapistLink = false;

  return (
    <div
      className="min-h-dvh flex flex-col bg-surface"
    >
      <ServiceWorkerRegistrar />
      {/* ── 모바일: 상단 헤더 (md 이상에서 숨김) ─────────────────── */}
      {/* 디자인 시스템 TopBar: 56px, 흰 바탕 + 1px line, 소리새 로고 + 이름 + 알림 */}
      <header
        className="sticky top-0 z-40 md:hidden bg-surface/95 backdrop-blur border-b border-line"
        // 전체화면/translucent 상태바에서 바탕이 노치 영역까지 채워 시계와 겹치지 않게 함
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="mx-auto max-w-lg flex items-center gap-2 h-14 px-5">
          <SoriLogo size={32} />
          <Link href="/dashboard" className="flex-1 min-w-0">
            <p className="text-lg font-extrabold text-ink leading-none tracking-[-0.02em]">
              바른발음
            </p>
          </Link>
          {childList.length > 0 && (
            <ChildSelector children={childList} selectedId={validId} />
          )}
          <NotificationBell initialUnreadCount={unreadCount} />
        </div>
      </header>

      {/* ── 태블릿/데스크탑: 사이드바 + 콘텐츠 (md 이상) ──────────── */}
      {/* flex-1 + flex-col(모바일)/flex-row(md)로 높이를 자식까지 전파 →
          페이지가 짧아도 콘텐츠 영역(및 그 배경)이 항상 뷰포트를 꽉 채움 */}
      <div className="flex-1 flex flex-col md:flex-row">

        {/* 사이드바 (md 이상에서 표시) */}
        <aside
          className="hidden md:flex flex-col w-60 lg:w-64 sticky top-0 h-dvh shrink-0 z-40 bg-surface border-r border-line"
        >
          {/* 로고 */}
          <div className="flex items-center gap-2 h-14 px-5 border-b border-line">
            <SoriLogo size={32} />
            <Link href="/dashboard">
              <p className="text-lg font-extrabold text-ink leading-none tracking-[-0.02em]">
                바른발음
              </p>
            </Link>
          </div>

          {/* 내비게이션 아이템 */}
          <SidebarNavItems hasTherapistLink={hasTherapistLink} />

          {/* 하단 버전 표시 */}
          <div className="px-5 py-4 border-t border-line">
            <p className="text-xs text-ink-subtle">바른발음 v{process.env.NEXT_PUBLIC_APP_VERSION}</p>
          </div>
        </aside>

        {/* 메인 콘텐츠 영역 */}
        <div className="flex-1 flex flex-col min-w-0">

          {/* 데스크탑 상단 바 (md 이상, 우측 상단 아이 선택기) */}
          <div
            className="hidden md:flex items-center justify-end gap-2 h-14 px-6 sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-line"
          >
            {childList.length > 0 && (
              <ChildSelector children={childList} selectedId={validId} />
            )}
            <NotificationBell initialUnreadCount={unreadCount} />
          </div>

          {/* 게스트 배너 */}
          {isGuest && (
            // 디자인 시스템 Notice(기본): 잠금 아이콘 + 한 문장 + 링크 하나
            <div className="bg-surface-sunken border-b border-line px-5 py-2.5 flex items-center gap-3">
              <Lock className="w-5 h-5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden />
              <p className="flex-1 text-sm text-ink">비회원은 기록이 저장되지 않아요</p>
              <Link href="/signup" className="text-sm font-bold text-apricot-strong hover:underline shrink-0">
                회원가입
              </Link>
            </div>
          )}

          {/* 페이지 콘텐츠 */}
          <main className="flex-1 flex flex-col pb-28 md:pb-10">{children}</main>
        </div>
      </div>

      {/* ── 모바일: 하단 탭바 (md 이상에서 숨김) ────────────────────── */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden">
        <div
          className="mx-auto max-w-lg bg-surface-raised border-t border-line"
          // 전체화면에서 하단 홈 인디케이터 영역만큼 여백 확보
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <BottomNavItems />
        </div>
      </nav>
    </div>
  );
}
