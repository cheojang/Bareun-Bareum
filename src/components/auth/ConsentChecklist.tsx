"use client";

import { useState } from "react";

/**
 * 가입·동의 화면 공용 필수 동의 목록.
 * - 이용약관 / 개인정보 처리방침
 * - 보호자(법정대리인) 확인 — 만 14세 미만 아이 정보를 보호자가 입력·처리하는 서비스라서
 * - 개인정보 국외 이전 — AI 분석(Google)·서버(Vercel)·인증 메일(Resend)이 미국에서 처리됨
 * 네 항목 모두 필수. 줄마다 터치 영역 44px 이상.
 */
type Key = "terms" | "privacy" | "guardian" | "overseas";

const ITEMS: { key: Key; label: string; detail?: string; href?: string }[] = [
  { key: "terms", label: "이용약관 동의", href: "/terms" },
  { key: "privacy", label: "개인정보 처리방침 동의", href: "/privacy" },
  {
    key: "guardian",
    label: "보호자 확인",
    detail: "만 14세 이상 보호자(법정대리인)로서 아이의 이름·생년월일·사진·발음 기록을 입력하고 처리하는 데 동의합니다.",
  },
  {
    key: "overseas",
    label: "개인정보 국외 이전 동의",
    detail: "AI 분석(Google)·서버(Vercel)·인증 메일(Resend) 처리를 위해 일부 정보가 미국으로 이전돼요.",
    href: "/privacy#overseas",
  },
];

export function ConsentChecklist({ onChange }: { onChange: (allAgreed: boolean) => void }) {
  const [checked, setChecked] = useState<Record<Key, boolean>>({
    terms: false,
    privacy: false,
    guardian: false,
    overseas: false,
  });
  const all = ITEMS.every((i) => checked[i.key]);

  function update(next: Record<Key, boolean>) {
    setChecked(next);
    onChange(ITEMS.every((i) => next[i.key]));
  }

  return (
    <div className="space-y-1">
      <label className="flex items-center gap-3 min-h-12 cursor-pointer bg-apricot-soft hover:brightness-95 px-4 py-2 rounded-[var(--radius-md)] transition-colors">
        <input
          type="checkbox"
          checked={all}
          onChange={(e) =>
            update({ terms: e.target.checked, privacy: e.target.checked, guardian: e.target.checked, overseas: e.target.checked })
          }
          className="w-5 h-5 accent-apricot-strong flex-shrink-0"
        />
        <span className="text-[15px] font-bold text-ink">아래 항목에 모두 동의합니다</span>
      </label>

      {ITEMS.map((item) => (
        <div key={item.key} className="flex items-start gap-1 rounded-[var(--radius-md)] hover:bg-surface-sunken transition-colors">
          <label className="flex items-start gap-3 flex-1 min-h-11 cursor-pointer pl-4 py-2.5">
            <input
              type="checkbox"
              checked={checked[item.key]}
              onChange={(e) => update({ ...checked, [item.key]: e.target.checked })}
              className="w-5 h-5 mt-0.5 accent-apricot-strong flex-shrink-0"
            />
            <span className="text-sm text-ink leading-snug">
              {item.label} <span className="text-apricot-strong">(필수)</span>
              {item.detail && <span className="block text-[13px] text-ink-muted mt-0.5">{item.detail}</span>}
            </span>
          </label>
          {item.href && (
            <a
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center min-h-11 px-3 text-[13px] font-semibold text-apricot-strong hover:underline flex-shrink-0"
            >
              보기
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
