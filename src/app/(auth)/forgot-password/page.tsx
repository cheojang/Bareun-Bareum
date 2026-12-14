"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleAlert, MailCheck } from "lucide-react";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { SoriMascot } from "@/components/ui/SoriMascot";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || loading) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "요청에 실패했어요. 잠시 후 다시 시도해주세요.");
        return;
      }
      setSent(true);
    } catch {
      setError("네트워크 오류가 발생했어요.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-6 py-12 bg-surface">
      <div className="text-center mb-8">
        <div className="mb-3 flex justify-center">
          <SoriMascot size={72} />
        </div>
        <h1 className="text-2xl font-black text-ink">비밀번호 찾기</h1>
        <p className="text-base text-ink-muted mt-1">
          가입한 이메일로 재설정 링크를 보내드려요
        </p>
      </div>

      <BubbleCard className="w-full max-w-sm">
        {sent ? (
          <div className="space-y-4 text-center">
            <MailCheck className="w-6 h-6 text-leaf mx-auto" strokeWidth={1.75} aria-hidden />
            <h2 className="text-xl font-bold text-ink">메일을 보냈어요</h2>
            <p className="text-base text-ink-muted leading-relaxed">
              입력하신 이메일로 가입된 계정이 있다면 비밀번호 재설정 링크를 보냈어요.
              링크는 1시간 동안만 유효해요. 메일이 보이지 않으면 스팸 메일함도 확인해보세요.
            </p>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center text-apricot-strong font-bold hover:underline"
            >
              로그인으로 돌아가기
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-sm font-bold text-ink mb-1.5">
                이메일
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="example@email.com"
                className="w-full h-[52px] px-4 text-[17px] text-ink border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors"
              />
            </div>

            {error && (
              <div className="bg-danger-soft rounded-[var(--radius-md)] px-4 py-3" role="alert">
                <p className="flex items-start gap-1.5 text-sm text-danger font-semibold">
                  <CircleAlert className="w-4 h-4 mt-0.5 flex-shrink-0" strokeWidth={1.75} aria-hidden />
                  {error}
                </p>
              </div>
            )}

            <BubbleButton
              type="submit"
              variant="peach"
              size="lg"
              disabled={loading || !email.trim()}
              className="w-full"
            >
              {loading ? "보내는 중..." : "재설정 메일 받기"}
            </BubbleButton>

            <div className="text-center">
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center text-sm text-ink-muted hover:text-ink"
              >
                로그인으로 돌아가기
              </Link>
            </div>
          </form>
        )}
      </BubbleCard>
    </main>
  );
}
