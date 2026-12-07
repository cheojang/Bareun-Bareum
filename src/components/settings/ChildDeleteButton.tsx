"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Trash2 } from "lucide-react";

interface ChildDeleteButtonProps {
  childId: string;
  childName: string;
}

// 🗑️ 아이 삭제 버튼 + 경고 팝업 컴포넌트
export function ChildDeleteButton({ childId, childName }: ChildDeleteButtonProps) {
  const router = useRouter();

  // 팝업 열림/닫힘 상태
  const [isOpen, setIsOpen] = useState(false);
  // 삭제 진행 중 상태 (버튼 비활성화용)
  const [isDeleting, setIsDeleting] = useState(false);
  // 오류 메시지 상태
  const [error, setError] = useState<string | null>(null);

  // 삭제 확인 버튼 클릭 시 실행되는 함수
  async function handleDelete() {
    setIsDeleting(true);
    setError(null);

    try {
      const res = await fetch(`/api/children/${childId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "삭제에 실패했어요");
      }

      // 삭제 성공 → 페이지 새로고침으로 목록 갱신
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했어요");
      setIsDeleting(false);
    }
  }

  return (
    <>
      {/* 🗑️ 휴지통 버튼 */}
      <button
        onClick={() => setIsOpen(true)}
        className="w-11 h-11 rounded-[var(--radius-md)] flex items-center justify-center text-ink-subtle hover:bg-danger-soft hover:text-danger transition-colors"
        title="아이 삭제"
        aria-label="아이 삭제"
      >
        <Trash2 className="w-5 h-5" strokeWidth={1.75} aria-hidden />
      </button>

      {/* ── 경고 팝업 (모달) ───────────────────────────────────────── */}
      {isOpen && (
        // 배경 어둡게 처리 (오버레이)
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-5 bg-ink/45"
          style={{ backdropFilter: "blur(4px)" }}
          onClick={(e) => {
            // 배경 클릭 시 팝업 닫기 (삭제 중이면 닫기 불가)
            if (e.target === e.currentTarget && !isDeleting) setIsOpen(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-[var(--radius-xl)] p-6 bg-surface-raised border border-line shadow-[var(--shadow-float)]"
          >
            {/* 경고 아이콘 */}
            <div className="w-12 h-12 rounded-full bg-danger-soft flex items-center justify-center mx-auto mb-4">
              <CircleAlert className="w-6 h-6 text-danger" strokeWidth={1.75} aria-hidden />
            </div>

            {/* 제목 */}
            <h3 className="text-lg font-black text-ink text-center mb-2">
              정말 삭제하시겠어요?
            </h3>

            {/* 경고 문구 */}
            <p className="text-sm text-center text-ink-muted mb-1">
              <span className="font-bold text-danger">'{childName}'</span>의 모든 기록이
            </p>
            <p className="text-sm text-center text-ink-muted mb-1">
              <span className="font-bold text-danger">영구적으로 삭제</span>됩니다.
            </p>
            <p className="text-xs text-center text-ink-subtle mt-2 mb-5">
              삭제 후에는 절대 복구할 수 없습니다.
            </p>

            {/* 오류 메시지 */}
            {error && (
              <p className="text-xs text-center text-danger mb-3 font-semibold">
                {error}
              </p>
            )}

            {/* 버튼 영역 */}
            <div className="flex gap-3">
              {/* 취소 버튼 */}
              <button
                onClick={() => setIsOpen(false)}
                disabled={isDeleting}
                className="flex-1 h-11 rounded-[var(--radius-md)] font-bold text-ink bg-surface-raised border border-line-strong hover:bg-surface-sunken transition-colors disabled:opacity-50"
              >
                취소
              </button>

              {/* 삭제 확인 버튼 */}
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 h-11 rounded-[var(--radius-md)] font-bold text-white bg-danger transition-colors disabled:opacity-50"
              >
                {isDeleting ? "삭제 중..." : "삭제할게요"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
