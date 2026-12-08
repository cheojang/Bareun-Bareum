"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Check, ClipboardList, Stethoscope, UserRound } from "lucide-react";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { PastelBadge } from "@/components/ui/PastelBadge";

type Stats = { therapistCount: number; childCount: number; homeworkTotal: number; homeworkDone: number; completionRate: number };
type TherapistItem = { id: string; name: string; email: string; license: string | null; childCount: number; homeworkCount: number; noteCount: number };
type ChildItem = { id: string; name: string; parentName: string | null; parentEmail: string; enrolledAt: string; therapistName: string | null; pendingHomework: number };
type CenterInfo = { id: string; name: string; inviteCode: string; plan: string };

export default function CenterDashboardClient() {
  const [loading, setLoading] = useState(true);
  const [center, setCenter] = useState<CenterInfo | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [therapists, setTherapists] = useState<TherapistItem[]>([]);
  const [children, setChildren] = useState<ChildItem[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/center/dashboard")
      .then((r) => r.json())
      .then((data) => {
        setCenter(data.center);
        setStats(data.stats);
        setTherapists(data.therapists);
        setChildren(data.children);
        setLoading(false);
      });
  }, []);

  function copyCode() {
    if (!center) return;
    navigator.clipboard.writeText(center.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return <div className="flex items-center justify-center py-20"><p className="text-ink-muted">불러오는 중...</p></div>;
  }

  return (
    <div className="px-5 pt-6 md:px-8 md:pt-8 max-w-4xl mx-auto space-y-6">
      {/* 헤더 */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-black text-ink">{center?.name}</h1>
          <PastelBadge color={center?.plan === "pro" ? "lavender" : "yellow"} className="mt-1">
            {center?.plan?.toUpperCase()} 플랜
          </PastelBadge>
        </div>
      </div>

      {/* 초대코드 카드 */}
      <div className="rounded-[var(--radius-lg)] p-5 bg-surface-sunken">
        <p className="text-xs font-semibold text-ink-muted mb-2">센터 초대코드</p>
        <div className="flex items-center gap-3 flex-wrap">
          <p className="font-mono font-bold text-2xl text-apricot-strong tracking-widest">{center?.inviteCode}</p>
          <button onClick={copyCode}
            className={`inline-flex items-center gap-1 h-11 rounded-[var(--radius-md)] font-bold px-4 text-sm transition-colors ${copied ? "bg-leaf text-white" : "bg-apricot text-on-apricot hover:brightness-95"}`}>
            {copied ? (
              <>
                복사됨
                <Check className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              </>
            ) : "복사"}
          </button>
        </div>
        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
          <div className="rounded-[var(--radius-md)] p-3 bg-surface-raised border border-line">
            <p className="text-xs font-semibold text-ink-muted">부모 연결 안내</p>
            <p className="text-xs text-ink-muted mt-0.5">부모 앱 → 숙제 탭 → 초대코드 입력</p>
          </div>
          <div className="rounded-[var(--radius-md)] p-3 bg-surface-raised border border-line">
            <p className="text-xs font-semibold text-ink-muted">치료사 가입 링크</p>
            <p className="text-xs text-ink-muted mt-0.5 break-all">
              /therapist/join?code={center?.inviteCode}
            </p>
          </div>
        </div>
      </div>

      {/* 통계 */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "치료사", value: stats.therapistCount, icon: Stethoscope, unit: "명" },
            { label: "등록 아이", value: stats.childCount, icon: UserRound, unit: "명" },
            { label: "숙제 완료율", value: stats.completionRate, icon: ClipboardList, unit: "%" },
            { label: "전체 숙제", value: `${stats.homeworkDone}/${stats.homeworkTotal}`, icon: Check, unit: "" },
          ].map((s) => (
            <BubbleCard key={s.label} padding="sm" className="text-center">
              <s.icon className="w-6 h-6 text-ink-muted mx-auto mb-1" strokeWidth={1.75} aria-hidden />
              <p className="text-xl font-bold text-ink">{s.value}{s.unit}</p>
              <p className="text-xs text-ink-muted">{s.label}</p>
            </BubbleCard>
          ))}
        </div>
      )}

      <div className="md:grid md:grid-cols-2 md:gap-6 space-y-6 md:space-y-0">
        {/* 치료사 목록 */}
        <div>
          <h2 className="font-bold text-ink mb-3">치료사 ({therapists.length}명)</h2>
          {therapists.length === 0 ? (
            <BubbleCard padding="lg" className="text-center">
              <Stethoscope className="w-6 h-6 text-ink-muted mx-auto mb-2" strokeWidth={1.75} aria-hidden />
              <p className="text-sm text-ink-muted">아직 가입한 치료사가 없습니다</p>
              <p className="text-xs text-ink-subtle mt-1">위 초대코드를 공유하세요</p>
            </BubbleCard>
          ) : (
            <div className="space-y-3">
              {therapists.map((t) => (
                <BubbleCard key={t.id} padding="sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-ink">{t.name}</p>
                      <p className="text-xs text-ink-muted">{t.email}</p>
                      {t.license && <p className="text-xs text-ink-subtle">자격증: {t.license}</p>}
                    </div>
                    <div className="text-right space-y-1">
                      <p className="text-xs text-ink-muted">담당 {t.childCount}명</p>
                      <p className="text-xs text-ink-muted">일지 {t.noteCount}건</p>
                    </div>
                  </div>
                </BubbleCard>
              ))}
            </div>
          )}
        </div>

        {/* 등록 아이 목록 */}
        <div>
          <h2 className="font-bold text-ink mb-3">등록 아이 ({children.length}명)</h2>
          {children.length === 0 ? (
            <BubbleCard padding="lg" className="text-center">
              <UserRound className="w-6 h-6 text-ink-muted mx-auto mb-2" strokeWidth={1.75} aria-hidden />
              <p className="text-sm text-ink-muted">등록된 아이가 없습니다</p>
              <p className="text-xs text-ink-subtle mt-1">부모에게 초대코드를 공유하세요</p>
            </BubbleCard>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {children.map((c) => (
                <BubbleCard key={c.id} padding="sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-ink">{c.name}</p>
                      <p className="text-xs text-ink-muted">보호자: {c.parentName ?? c.parentEmail}</p>
                    </div>
                    <div className="text-right">
                      {c.therapistName ? (
                        <PastelBadge color="yellow">
                          {c.therapistName}
                        </PastelBadge>
                      ) : (
                        <PastelBadge color="peach">
                          미배정
                        </PastelBadge>
                      )}
                      {c.pendingHomework > 0 && (
                        <p className="text-xs text-ink-subtle mt-1">숙제 {c.pendingHomework}개</p>
                      )}
                    </div>
                  </div>
                </BubbleCard>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 빠른 이동 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pb-6">
        {[
          { href: "/center/children", icon: UserRound, label: "아이 배정" },
          { href: "/center/homework", icon: ClipboardList, label: "숙제 배정" },
          { href: "/center/notes", icon: BookOpen, label: "치료 일지" },
        ].map((item) => (
          <Link key={item.href} href={item.href}
            className="rounded-[var(--radius-lg)] p-4 flex flex-col items-center gap-1 text-center bg-surface-raised border border-line hover:bg-surface-sunken transition-colors">
            <item.icon className="w-6 h-6 text-ink" strokeWidth={1.75} aria-hidden />
            <p className="text-sm font-bold text-ink">{item.label}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
