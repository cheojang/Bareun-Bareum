'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { House, Info, RotateCcw } from 'lucide-react';
import { BubbleCard } from '@/components/ui/BubbleCard';
import { BubbleButton } from '@/components/ui/BubbleButton';
import { SoriMascot } from '@/components/ui/SoriMascot';

export default function AnswerNoteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // ✨ Pro Fix 1: useRouter 훅 사용 (SPA 라우팅)
  const router = useRouter();

  useEffect(() => {
    console.error('[AnswerNote Error]', error);
  }, [error]);

  return (
    <div className="px-5 pt-6 pb-8 max-w-lg mx-auto space-y-5 animate-in fade-in duration-300">
      {/* 헤더 */}
      <div>
        <h1 className="text-[22px] leading-[30px] font-bold tracking-[-0.015em] text-ink">발음 분석</h1>
        <p className="text-sm text-ink-muted mt-1">발음 분석 도구</p>
      </div>

      {/* 에러 카드 */}
      <BubbleCard className="space-y-4">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <SoriMascot size={72} />
          </div>
          <div>
            <p className="text-lg font-bold text-ink">어라, 뭔가 잘못됐어요</p>
            <p className="text-sm text-ink-muted mt-2 leading-relaxed">
              분석 중에 예상치 못한 오류가 발생했어요.
              <br />
              잠깐 후 다시 시도해 주실 수 있을까요?
            </p>
          </div>
        </div>

        {/* ✨ Pro Fix 3: 개발 환경은 에러 메시지, 상용 환경은 CS 코드(digest) 표시 */}
        {process.env.NODE_ENV === 'development' ? (
          <details className="text-xs text-ink-muted bg-surface-sunken rounded-[var(--radius-sm)] p-2 cursor-pointer">
            <summary className="font-semibold">기술 정보 (개발자용)</summary>
            <pre className="mt-2 overflow-auto text-xs text-danger">
              {error.message}
            </pre>
          </details>
        ) : error.digest ? (
          <div className="text-center mt-2">
            <p className="text-xs text-ink-subtle">
              오류 코드: {error.digest}
            </p>
          </div>
        ) : null}

        {/* 액션 버튼 */}
        <div className="flex gap-3 pt-2">
          <BubbleButton
            variant="peach"
            size="md"
            onClick={() => reset()}
            className="flex-1"
          >
            <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            다시 시도
          </BubbleButton>
          <BubbleButton
            variant="white"
            size="md"
            // ✨ Pro Fix 1: 부드러운 SPA 라우팅으로 성능 보존
            onClick={() => router.push('/dashboard')}
            className="flex-1"
          >
            <House className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            대시보드
          </BubbleButton>
        </div>
      </BubbleCard>

      {/* ✨ Pro Fix 2: 팁 카드 - 사용자 친화적 용어로 순화 */}
      <div className="flex items-start gap-3 rounded-[var(--radius-md)] bg-sky-soft px-4 py-3">
        <Info className="w-5 h-5 text-sky-strong flex-shrink-0" strokeWidth={1.75} aria-hidden />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-ink mb-1">문제가 계속되면:</p>
          <ul className="text-sm text-ink space-y-1">
            <li>• 인터넷 연결 상태를 확인해주세요</li>
            <li>• 일시적인 서버 지연일 수 있어요. 나중에 다시 시도해주세요.</li>
            <li>• 계속 오류가 발생하면 고객센터로 알려주세요.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
