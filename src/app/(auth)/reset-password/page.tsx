"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { SoriMascot } from "@/components/ui/SoriMascot";

const inputClass =
  "w-full h-[52px] px-4 text-[17px] text-ink border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors";

// useSearchParams()는 Suspense 경계 안에서만 정적 프리렌더 가능
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordContent />
    </Suspense>
  );
}

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const email = searchParams.get("email") ?? "";
  const linkValid = token.length > 0 && email.length > 0;

  const [password, setPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const pwStrong = password.length >= 8 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
  const pwMatch = password === confirmPw;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError("");
    if (!pwStrong) {
      setError("비밀번호는 8자 이상, 영문과 숫자를 포함해야 해요.");
      return;
    }
    if (!pwMatch) {
      setError("비밀번호가 일치하지 않아요.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, email, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "비밀번호를 바꾸지 못했어요. 잠시 후 다시 시도해주세요.");
        return;
      }
      setDone(true);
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
        <h1 className="text-2xl font-black text-ink">새 비밀번호 설정</h1>
      </div>

      <BubbleCard className="w-full max-w-sm">
        {done ? (
          <div className="space-y-4 text-center">
            <CircleCheck className="w-6 h-6 text-leaf mx-auto" strokeWidth={1.75} aria-hidden />
            <h2 className="text-xl font-bold text-ink">비밀번호를 바꿨어요</h2>
            <p className="text-base text-ink-muted leading-relaxed">
              새 비밀번호로 로그인해주세요.
            </p>
            <Link href="/login" className="block">
              <BubbleButton variant="peach" size="lg" className="w-full">
                로그인하러 가기
              </BubbleButton>
            </Link>
          </div>
        ) : !linkValid ? (
          <div className="space-y-4 text-center">
            <p className="text-base text-ink-muted leading-relaxed">
              재설정 링크가 올바르지 않아요. 메일에 있는 링크를 다시 눌러보시거나, 비밀번호 찾기를 다시 진행해주세요.
            </p>
            <Link
              href="/forgot-password"
              className="inline-flex min-h-11 items-center text-apricot-strong font-bold hover:underline"
            >
              비밀번호 찾기
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-base text-ink-muted">
              <span className="font-bold text-ink break-all">{email}</span> 계정의 새 비밀번호를 입력해주세요.
            </p>

            <div>
              <label htmlFor="reset-password" className="block text-sm font-bold text-ink mb-1.5">
                새 비밀번호
              </label>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                placeholder="8자 이상, 영문+숫자"
                className={inputClass}
              />
              {password.length > 0 && !pwStrong && (
                <p className="text-sm text-danger mt-1">8자 이상, 영문과 숫자를 포함해주세요</p>
              )}
            </div>

            <div>
              <label htmlFor="reset-password-confirm" className="block text-sm font-bold text-ink mb-1.5">
                새 비밀번호 확인
              </label>
              <input
                id="reset-password-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPw}
                onChange={(e) => {
                  setConfirmPw(e.target.value);
                  setError("");
                }}
                placeholder="비밀번호를 다시 입력해주세요"
                className={inputClass}
              />
              {confirmPw.length > 0 && !pwMatch && (
                <p className="text-sm text-danger mt-1">비밀번호가 일치하지 않아요</p>
              )}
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
              disabled={loading || !password || !confirmPw}
              className="w-full"
            >
              {loading ? "바꾸는 중..." : "비밀번호 바꾸기"}
            </BubbleButton>
          </form>
        )}
      </BubbleCard>
    </main>
  );
}
