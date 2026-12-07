"use client";

import { signOut } from "next-auth/react";

export function SignOutButton() {
  return (
    <button
      className="flex-1 h-11 rounded-[var(--radius-md)] text-sm font-bold text-ink bg-surface-raised border border-line-strong hover:bg-surface-sunken transition-colors"
      onClick={() => signOut({ callbackUrl: "/" })}
    >
      로그아웃
    </button>
  );
}
