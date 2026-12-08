"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartNoAxesColumn,
  Megaphone,
  PencilLine,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";

const NAV_ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin",               label: "대시보드",  icon: ChartNoAxesColumn },
  { href: "/admin/users",         label: "회원 관리", icon: Users },
  { href: "/admin/announcements", label: "공지사항",  icon: Megaphone },
  { href: "/admin/reviews",       label: "후기 심사", icon: PencilLine },
  { href: "/admin/centers",       label: "센터 관리", icon: Stethoscope },
];

export default function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 px-4 py-2 border-b border-line overflow-x-auto">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-[var(--radius-md)] text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:shadow-[var(--focus-ring)] ${
              active
                ? "bg-apricot-soft text-apricot-strong"
                : "text-ink-muted hover:bg-surface-sunken hover:text-ink"
            }`}
          >
            <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
