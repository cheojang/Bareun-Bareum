'use client';

import { useEffect } from 'react';
import { CircleAlert, House, RotateCcw } from 'lucide-react';
import { BubbleCard } from '@/components/ui/BubbleCard';
import { BubbleButton } from '@/components/ui/BubbleButton';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[Dashboard Error]', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-surface px-5 py-12 flex flex-col items-center justify-center">
      <div className="max-w-md w-full space-y-6">

        {/* 에러 메시지 */}
        <BubbleCard className="text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-danger-soft flex items-center justify-center mx-auto">
            <CircleAlert className="w-6 h-6 text-danger" strokeWidth={1.75} aria-hidden />
          </div>
          <h1 className="text-2xl font-black text-ink">앗, 문제가 생겼어요</h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            대시보드를 불러오는 중에 예상치 못한 오류가 발생했습니다.
          </p>
        </BubbleCard>

        {/* 상세 에러 (개발 환경에서만) */}
        {process.env.NODE_ENV === 'development' && (
          <BubbleCard>
            <p className="text-xs font-bold text-ink-muted mb-2">개발자 정보:</p>
            <pre className="text-xs text-danger overflow-auto bg-surface-sunken rounded-[var(--radius-sm)] p-2">
              {error.message}
            </pre>
          </BubbleCard>
        )}

        {/* 액션 버튼 */}
        <div className="space-y-3">
          <BubbleButton
            variant="peach"
            size="lg"
            onClick={() => reset()}
            className="w-full text-base"
          >
            <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            다시 시도해 보기
          </BubbleButton>
          <BubbleButton
            variant="white"
            size="lg"
            onClick={() => window.location.href = '/'}
            className="w-full text-base"
          >
            <House className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            처음으로 돌아가기
          </BubbleButton>
        </div>

        {/* 도움말 */}
        <BubbleCard color="lavender">
          <p className="text-sm font-bold text-ink mb-2">이렇게 시도해 보세요:</p>
          <ul className="text-xs text-ink-muted space-y-1.5 list-disc pl-5">
            <li>페이지를 새로고침(F5) 해 보세요</li>
            <li>브라우저 캐시를 지우고 다시 접속해 보세요</li>
            <li>잠시 후 다시 시도해 보세요</li>
            <li>인터넷 연결 상태를 확인해 보세요</li>
          </ul>
        </BubbleCard>
      </div>
    </div>
  );
}
