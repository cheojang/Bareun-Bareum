'use client';

import { useEffect } from 'react';
import { CircleAlert, House, RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[Global Error]', error);
  }, [error]);

  return (
    <html>
      <body>
        <div className="min-h-screen bg-surface px-5 py-12 flex flex-col items-center justify-center font-sans">
          <div className="max-w-sm w-full space-y-6">

            {/* 에러 헤더 */}
            <div className="text-center space-y-2">
              <div className="mx-auto w-12 h-12 rounded-full bg-danger-soft text-danger flex items-center justify-center">
                <CircleAlert className="w-6 h-6" strokeWidth={1.75} aria-hidden />
              </div>
              <h1 className="text-2xl font-black text-ink">시스템 오류</h1>
              <p className="text-sm text-ink-muted">
                앱 전체에 예상치 못한 오류가 발생했습니다.
              </p>
            </div>

            {/* 디버그 정보 (개발 모드에서만) + 프로덕션은 digest만 노출 */}
            {process.env.NODE_ENV === 'development' ? (
              <div className="bg-surface-raised border border-line rounded-[var(--radius-lg)] p-4 space-y-2">
                <p className="text-xs font-bold text-danger">에러 메시지:</p>
                <pre className="text-xs text-danger overflow-auto bg-danger-soft rounded-[var(--radius-sm)] p-2">
                  {error.message}
                </pre>
              </div>
            ) : (
              error.digest && (
                <p className="text-xs text-ink-muted text-center font-mono">오류 코드: {error.digest}</p>
              )
            )}

            {/* 액션 버튼 */}
            <div className="space-y-3">
              <button
                onClick={() => reset()}
                className="w-full h-[52px] flex items-center justify-center gap-2 bg-apricot text-on-apricot font-bold px-4 rounded-[var(--radius-md)] hover:brightness-95 transition-colors text-base"
              >
                <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                다시 시도
              </button>
              <button
                onClick={() => window.location.href = '/'}
                className="w-full h-[52px] flex items-center justify-center gap-2 bg-surface-raised text-ink border border-line-strong font-bold px-4 rounded-[var(--radius-md)] hover:bg-surface-sunken transition-colors text-base"
              >
                <House className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                처음으로 이동
              </button>
            </div>

            {/* 도움말 */}
            <div className="bg-surface-sunken rounded-[var(--radius-lg)] p-4">
              <p className="text-sm font-bold text-ink mb-2">문제 해결:</p>
              <ul className="text-xs text-ink-muted space-y-1">
                <li>• F5로 새로고침 해보세요</li>
                <li>• 브라우저 캐시를 지워보세요</li>
                <li>• 잠시 후 다시 방문하세요</li>
              </ul>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
