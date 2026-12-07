"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AudioLines,
  Bookmark,
  ClipboardList,
  House,
  Mic,
  NotebookPen,
  Settings,
  type LucideIcon,
} from "lucide-react";

// 디자인 시스템 TabBar: 이모지 대신 lucide 선 아이콘(1.75), 현재 탭은 apricot-strong 아이콘+라벨.
interface NavItem {
  href: string;
  icon: LucideIcon;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", icon: House, label: "홈" },
  { href: "/dashboard/answer-note", icon: AudioLines, label: "발음 분석" },
  { href: "/dashboard/practice", icon: Mic, label: "발음 연습" },
  { href: "/dashboard/bookmarks", icon: Bookmark, label: "저장 단어" },
  { href: "/dashboard/settings", icon: Settings, label: "설정" },
];

const B2B_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard/homework", icon: ClipboardList, label: "숙제" },
  { href: "/dashboard/therapy-notes", icon: NotebookPen, label: "치료 일지" },
];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname.startsWith(href);
}

/** 태블릿/데스크탑 사이드바 내비게이션 */
export function SidebarNavItems({ hasTherapistLink = false }: { hasTherapistLink?: boolean }) {
  const pathname = usePathname();

  const renderItem = (item: NavItem) => {
    const active = isActive(pathname, item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-3 h-11 px-3 rounded-[var(--radius-md)] transition-colors text-[15px] ${
          active
            ? "bg-apricot-soft text-apricot-strong font-bold"
            : "text-ink font-semibold hover:bg-surface-sunken"
        }`}
      >
        <Icon className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden />
        <span>{item.label}</span>
      </Link>
    );
  };

  return (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {NAV_ITEMS.map(renderItem)}
      {hasTherapistLink && (
        <div className="pt-3 border-t border-line mt-3 space-y-1">
          <p className="text-[13px] font-semibold text-ink-muted px-3 pb-1">치료사 연계</p>
          {B2B_NAV_ITEMS.map(renderItem)}
        </div>
      )}
    </nav>
  );
}

/** 모바일 하단 탭바 내비게이션 */
export function BottomNavItems() {
  const pathname = usePathname();

  return (
    <div className="grid grid-cols-5 px-2 pt-1.5 pb-1.5">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-11 min-w-0 rounded-[var(--radius-md)] transition-colors focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] ${
              active ? "text-apricot-strong" : "text-ink-subtle hover:text-ink"
            }`}
          >
            <Icon className="w-6 h-6" strokeWidth={active ? 2 : 1.75} aria-hidden />
            <span className={`text-xs whitespace-nowrap ${active ? "font-bold" : "font-semibold"}`}>
              {item.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
