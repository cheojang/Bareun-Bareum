"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { fetchJson } from "@/lib/client-fetch";

import type { Mission } from "@/types/missions";

interface Props {
  childId: string;
}

const META: Record<Mission["type"], { label: string; color: string; textColor: string; href: string }> = {
  review: {
    label: "오늘의 복습",
    color: "bg-apricot-soft",
    textColor: "text-apricot-strong",
    href: "/dashboard/bookmarks",
  },
  weakness: {
    label: "약점 훈련",
    color: "bg-sky-soft",
    textColor: "text-sky-strong",
    href: "/dashboard/practice",
  },
  challenge: {
    label: "새 도전",
    color: "bg-surface-sunken",
    textColor: "text-ink-muted",
    href: "/dashboard/practice",
  },
};

export function DailyMissionsCard({ childId }: Props) {
  const [missions, setMissions] = useState<Mission[] | null>(null);
  const [totalPending, setTotalPending] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchJson<{ missions?: Mission[]; totalReviewPending?: number }>(
      `/api/daily-missions?childId=${encodeURIComponent(childId)}`,
    )
      .then((d) => {
        if (cancelled) return;
        setMissions(d?.missions ?? []);
        setTotalPending(d?.totalReviewPending ?? 0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [childId]);

  return (
    <BubbleCard>
      <div className="flex items-baseline justify-between mb-3">
        <div>
          <p className="text-base font-black text-ink">오늘의 미션</p>
          <p className="text-xs text-ink-muted mt-0.5">
            5~7분이면 끝나요. 하나씩 눌러 시작해 보세요.
          </p>
        </div>
        {totalPending > 3 && (
          <span className="text-xs font-bold text-apricot-strong bg-apricot-soft rounded-full px-2.5 py-0.5">
            복습 대기 {totalPending}개
          </span>
        )}
      </div>

      {loading && (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-[var(--radius-md)] bg-surface-sunken animate-pulse" />
          ))}
        </div>
      )}

      {!loading && missions && missions.length === 0 && (
        <div className="bg-surface-sunken rounded-[var(--radius-md)] px-4 py-4">
          <p className="text-sm font-bold text-ink">오늘은 부담 없이 쉬어요</p>
          <p className="text-xs text-ink-muted mt-1">
            새 오답을 입력하거나 추천 단어를 저장하면 미션이 채워져요.
          </p>
        </div>
      )}

      {!loading && missions && missions.length > 0 && (
        <div className="space-y-2">
          {missions.map((m, i) => {
            const meta = META[m.type];
            const word =
              m.type === "review" || m.type === "challenge" ? m.targetWord : `${m.phoneme} 훈련`;
            return (
              <Link
                key={i}
                href={meta.href}
                className={`flex items-center gap-3 ${meta.color} rounded-[var(--radius-md)] px-4 py-3 hover:brightness-[0.98] transition`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className={`text-xs font-bold ${meta.textColor}`}>{meta.label}</span>
                    <span className="text-sm font-bold text-ink truncate">{word}</span>
                  </div>
                  <p className="text-xs text-ink-muted truncate">{m.hint}</p>
                </div>
                <span className="text-ink-muted text-sm flex-shrink-0">→</span>
              </Link>
            );
          })}
        </div>
      )}
    </BubbleCard>
  );
}
