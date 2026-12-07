"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/admin",               label: "📊 대시보드" },
  { href: "/admin/users",         label: "👥 회원 관리" },
  { href: "/admin/announcements", label: "📢 공지사항" },
  { href: "/admin/reviews",       label: "✍️ 후기 심사" },
  { href: "/admin/centers",       label: "🏥 센터 관리" },
];

export default function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 px-4 py-2.5 border-b border-line overflow-x-auto">
      {NAV_ITEMS.map(({ href, label }) => {
        const active =
          href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`px-4 py-1.5 rounded-xl text-sm font-bold whitespace-nowrap transition-colors ${
              active
                ? "bg-apricot text-on-apricot"
                : "text-ink-muted hover:bg-surface-sunken"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
