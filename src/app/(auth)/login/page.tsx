"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn, signOut } from "next-auth/react";
import Link from "next/link";
import { CircleAlert, Info, Mail } from "lucide-react";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { SoriMascot } from "@/components/ui/SoriMascot";

// useSearchParams()는 Suspense 경계 안에서만 정적 프리렌더 가능 (Next.js 빌드 요구사항)
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  );
}

/** 오류 코드 → 사용자가 바로 할 수 있는 행동 위주의 안내 문구 */
function describeAuthFailure(error: string | null, reason: string | null): string {
  const r = reason ?? "";
  if (error === "OAuthAccountNotLinked") {
    return "이미 다른 방법으로 가입된 이메일이에요. 처음 가입하신 방법으로 로그인해주세요.";
  }
  if (error === "AccessDenied" || error === "OAuthCallbackError" || /access_denied/.test(r)) {
    return "로그인이 취소되었거나 동의가 거부됐어요. 다시 시도해주세요.";
  }
  if (/pkce|state|nonce|InvalidCheck/.test(r)) {
    return "로그인 도중 브라우저가 바뀌어 확인 정보가 사라졌어요. 이 화면에서 처음부터 다시 시도해주세요.";
  }
  if (/invalid_grant|KOE320/.test(r)) {
    return "로그인 확인 시간이 지났어요. 다시 시도해주세요.";
  }
  if (/invalid_client|unauthorized_client|client_auth|KOE0\d\d|KOE1\d\d|missing_secret/.test(r)) {
    return "로그인 서비스 설정에 문제가 있어요. 아래 오류 코드를 고객센터에 알려주시면 바로 고칠게요.";
  }
  if (/db_unreachable|P10\d\d|timeout|fetch_failed|ETIMEDOUT|ECONN|EAI_AGAIN/.test(r)) {
    return "서버 연결이 잠시 불안정해요. 잠시 후 다시 시도해주세요.";
  }
  return "로그인 중 오류가 발생했어요. 잠시 후 다시 시도해주세요.";
}

function LoginContent() {
  // 약관 동의는 첫 로그인(가입) 후 /consent 에서 1회 수집해 DB에 일시 기록.
  // 로그인 화면에서는 매번 체크하지 않고 고지 문구로 안내.

  // NextAuth 에러(예: Configuration) 발생 시 ?error=... 쿼리로 이 페이지로 리디렉트됨
  const searchParams = useSearchParams();
  const authError = searchParams.get("error");
  // 서버가 덧붙인 실제 원인 요약 (lib/auth-diagnostics.ts) — Configuration만으로는 구분 불가
  const authReason = searchParams.get("reason");
  const authHint = describeAuthFailure(authError, authReason);

  // 이메일/비밀번호 로그인 상태
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);

  // DB 워밍업: Supabase가 유휴 상태면 OAuth 콜백의 첫 DB 호출이 타임아웃돼
  // "카카오 첫 로그인만 실패" 증상이 났다. 로그인 화면에 들어온 순간 미리 깨워두고,
  // 사용자가 화면에 머무는 동안(카카오/구글 동의 화면 포함) 25초마다 핑을 유지해
  // 콜백 시점에 DB가 다시 잠들어 있지 않게 한다. (실패해도 무시)
  useEffect(() => {
    const ping = () => fetch("/api/health").catch(() => {});
    ping();
    const id = setInterval(ping, 25_000);
    return () => clearInterval(id);
  }, []);

  // OAuth(카카오/구글) 로그인
  // ⚠️ 최초 로그인이 실패하던 버그 수정:
  //   이 앱은 비회원(게스트) 모드를 적극 권장 → 사용자가 카카오 로그인을 누를 때
  //   거의 항상 게스트 세션 쿠키가 남아 있다. 그 상태로 OAuth 콜백이 돌아오면
  //   "기존(게스트) 세션에 계정 연결" 경로로 처리돼 최초 1회가 실패하고,
  //   두 번째 시도에서야 (이미 만들어진 계정으로) 로그인되는 증상이 있었다.
  //   → OAuth 시작 전에 기존 세션을 정리해 항상 "새 로그인"으로 시작하게 한다.
  async function socialLogin(provider: "kakao" | "google") {
    // 화면에 오래 머물러 DB가 다시 잠들었을 수 있으니 클릭 시점에도 워밍업
    fetch("/api/health").catch(() => {});
    try {
      await signOut({ redirect: false });
    } catch {
      // 세션이 없거나 정리 실패해도 로그인 시도는 계속
    }
    await signIn(provider, { callbackUrl: "/dashboard" });
  }

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;

    setEmailLoading(true);
    setEmailError("");

    const res = await signIn("credentials", {
      email: email.trim(),
      password,
      redirect: false,
    });

    if (res?.error) {
      setEmailError("이메일 또는 비밀번호가 맞지 않아요.");
      setEmailLoading(false);
      return;
    }

    window.location.href = "/dashboard";
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-6 py-12 bg-surface">
      <div className="text-center mb-10">
        <div className="mb-4 flex justify-center">
          <SoriMascot size={96} />
        </div>
        <h1 className="text-3xl font-black text-ink">바른발음</h1>
        <p className="text-ink-muted mt-2">발음 연습, 놀이처럼 즐겁게</p>
      </div>

      <BubbleCard className="w-full max-w-sm">
        <h2 className="text-xl font-bold text-ink text-center mb-5">시작하기</h2>

        {authError && (
          <div className="bg-danger-soft rounded-[var(--radius-md)] px-4 py-3 mb-4 text-center">
            <p className="text-xs font-semibold text-danger">
              <CircleAlert className="inline-block w-4 h-4 mr-1 -mt-0.5 align-middle" strokeWidth={1.75} aria-hidden />
              {authHint}
            </p>
            {/* 원인 추적용 오류 코드 — 문의 시 이 코드를 알려주면 빠른 진단 가능 */}
            <p className="text-xs text-ink-muted mt-1 break-all">
              오류 코드: {authError}
              {authReason ? ` · ${authReason}` : ""}
            </p>
          </div>
        )}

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

        <div className="flex flex-col gap-3">
          {/* 카카오 */}
          <button
            onClick={() => socialLogin("kakao")}
            className="w-full h-[52px] flex items-center justify-center gap-3 rounded-[var(--radius-md)] px-6 font-bold text-base bubble-btn transition-all bg-[#FEE500] hover:bg-[#F5DC00] text-[#191919]"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 3C6.48 3 2 6.58 2 11c0 2.78 1.56 5.22 3.9 6.73-.15.55-.97 3.63-.97 3.63-.02.09.03.18.11.22.08.04.17.02.23-.04l4.24-2.81c.82.13 1.66.2 2.49.2 5.52 0 10-3.58 10-8S17.52 3 12 3z" />
            </svg>
            카카오로 계속하기
          </button>

          {/* 구글 */}
          <button
            onClick={() => socialLogin("google")}
            className="w-full h-[52px] flex items-center justify-center gap-3 rounded-[var(--radius-md)] px-6 font-bold text-base bubble-btn transition-all border border-line-strong bg-surface-raised hover:bg-surface-sunken text-ink"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Google로 계속하기
          </button>

          {/* 이메일 로그인 토글 */}
          <button
            onClick={() => setShowEmailLogin((v) => !v)}
            className="w-full h-[52px] flex items-center justify-center gap-3 rounded-[var(--radius-md)] px-6 font-bold text-base bubble-btn transition-all border border-line-strong bg-surface-raised hover:bg-surface-sunken text-ink"
          >
            <Mail className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            이메일로 로그인
          </button>
        </div>

        {/* 이메일/비밀번호 로그인 폼 */}
        {showEmailLogin && (
          <form onSubmit={handleEmailLogin} className="mt-4 pt-4 border-t border-line space-y-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="이메일"
              className="w-full h-[52px] px-4 text-[17px] text-ink border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호"
              className="w-full h-[52px] px-4 text-[17px] text-ink border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors"
            />
            {emailError && (
              <p className="text-xs text-danger font-semibold">{emailError}</p>
            )}
            <BubbleButton
              type="submit"
              variant="peach"
              size="md"
              disabled={emailLoading || !email.trim() || !password}
              className="w-full"
            >
              {emailLoading ? "로그인 중..." : "로그인"}
            </BubbleButton>
            <div className="text-center">
              <Link
                href="/forgot-password"
                className="inline-flex min-h-11 items-center text-sm text-ink-muted hover:text-apricot-strong underline-offset-2 hover:underline transition-colors"
              >
                비밀번호를 잊으셨나요?
              </Link>
            </div>
          </form>
        )}

        {/* 약관 고지 — 동의 수집은 첫 로그인 후 /consent 에서 1회 */}
        <p className="text-xs text-center text-ink-muted mt-4 leading-relaxed">
          로그인 시{" "}
          <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">이용약관</a>
          {" "}및{" "}
          <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">개인정보 처리방침</a>
          에 동의하게 됩니다
        </p>

        {/* 회원가입 + 비회원 */}
        <div className="mt-5 pt-4 border-t border-line text-center space-y-3">
          <p className="text-xs text-ink-muted">
            아직 계정이 없으신가요?{" "}
            <Link href="/signup" className="text-apricot-strong font-bold hover:underline">
              회원가입
            </Link>
          </p>
          <button
            onClick={async () => {
              const res = await signIn("guest", { redirect: false });
              if (!res?.error) window.location.href = "/dashboard/answer-note";
            }}
            className="w-full min-h-11 text-xs text-ink-muted hover:text-ink py-2 transition-colors"
          >
            비회원으로 체험하기 →
          </button>
        </div>

      </BubbleCard>
    </main>
  );
}

