"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { ConsentChecklist } from "@/components/auth/ConsentChecklist";

/**
 * 약관·개인정보 동의 페이지.
 * 첫 로그인(가입) 후, 또는 필수 동의 항목이 추가된 뒤 아직 동의하지 않은 회원에게 표시됩니다.
 * (2026-12: 보호자 확인·국외 이전 동의 추가 → 기존 회원도 1회 다시 거침)
 * 동의 일시는 DB(UserConsent)에 저장되어 법적 입증 자료가 됩니다.
 */
export default function ConsentPage() {
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const canSubmit = agreed;

  async function handleSubmit() {
    if (!canSubmit || loading) return;
    setLoading(true);
    setError("");
    const res = await fetch("/api/consent", { method: "POST" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "오류가 발생했어요. 다시 시도해주세요.");
      setLoading(false);
      return;
    }
    window.location.href = "/dashboard";
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-6 py-12 bg-surface">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-black text-ink">약관에 동의해주세요</h1>
        <p className="text-ink-muted mt-2 text-sm">
          서비스 이용에 필요한 동의예요. 한 번만 하면 돼요
        </p>
      </div>

      <BubbleCard className="w-full max-w-sm">
        <div className="bg-surface-sunken rounded-[var(--radius-md)] px-4 py-3 mb-5">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink mb-1">
            <Info className="w-4 h-4 text-ink-muted flex-shrink-0" strokeWidth={1.75} aria-hidden />
            중요 안내
          </p>
          <p className="text-xs text-ink-muted leading-relaxed">
            바른발음은 가정 학습 보조 도구이며, 의료 서비스가 아닙니다.
            발음에 우려가 있으면 반드시 언어재활사와 상담하세요.
          </p>
        </div>

        {/* 필수 동의 (약관·처리방침·보호자 확인·국외 이전) */}
        <div className="mb-5">
          <ConsentChecklist onChange={setAgreed} />
        </div>

        {error && (
          <p className="text-xs text-danger font-semibold text-center mb-3">{error}</p>
        )}

        <BubbleButton
          variant="peach"
          size="lg"
          disabled={!canSubmit || loading}
          onClick={handleSubmit}
          className="w-full"
        >
          {loading ? "저장 중..." : "동의하고 시작하기"}
        </BubbleButton>

        {!canSubmit && (
          <p className="text-xs text-center text-ink-subtle mt-3">필수 항목에 모두 동의하면 시작할 수 있어요</p>
        )}
      </BubbleCard>
    </main>
  );
}
