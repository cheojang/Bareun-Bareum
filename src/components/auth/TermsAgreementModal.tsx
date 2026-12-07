"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { BubbleButton } from "@/components/ui/BubbleButton";

interface TermsAgreementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAgree: () => void;
}

export function TermsAgreementModal({
  isOpen,
  onClose,
  onAgree,
}: TermsAgreementModalProps) {
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);

  const canAgree = agreedTerms && agreedPrivacy;

  const handleAgreeAll = () => {
    setAgreedTerms(true);
    setAgreedPrivacy(true);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center">
      <div className="bg-surface-raised w-full sm:max-w-md rounded-t-[var(--radius-xl)] sm:rounded-[var(--radius-xl)] shadow-[var(--shadow-float)] p-6 sm:p-8 max-h-[90dvh] overflow-y-auto">
        {/* 헤더 */}
        <div className="mb-6">
          <h2 className="text-xl font-bold text-ink mb-2">약관 확인</h2>
          <p className="text-sm text-ink-muted">
            서비스 이용을 위해 아래 약관에 동의해주세요.
          </p>
        </div>

        {/* 주의 박스 */}
        <div className="bg-surface-sunken rounded-[var(--radius-md)] px-4 py-3 mb-6">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink mb-1">
            <Info className="w-4 h-4 text-ink-muted flex-shrink-0" strokeWidth={1.75} aria-hidden />
            중요 안내
          </p>
          <p className="text-xs text-ink-muted leading-relaxed">
            바른발음은 가정 학습 보조 도구이며, 의료 서비스가 아닙니다.
            발음에 우려가 있으면 반드시 언어재활사와 상담하세요.
          </p>
        </div>

        {/* 전체 동의 */}
        <div className="mb-4 pb-4 border-b border-line">
          <label className="flex items-center gap-3 cursor-pointer bg-apricot-soft hover:brightness-95 p-3 rounded-[var(--radius-md)] transition-colors">
            <input
              type="checkbox"
              checked={canAgree}
              onChange={(e) => { setAgreedTerms(e.target.checked); setAgreedPrivacy(e.target.checked); }}
              className="w-5 h-5 rounded accent-apricot-strong flex-shrink-0"
            />
            <p className="text-sm font-bold text-ink">아래 약관에 모두 동의합니다</p>
          </label>
        </div>

        {/* 체크박스 1 */}
        <div className="mb-4 pb-4 border-b border-line">
          <label className="flex items-start gap-3 cursor-pointer hover:bg-surface-sunken p-2 -mx-2 rounded-[var(--radius-sm)]">
            <input
              type="checkbox"
              checked={agreedTerms}
              onChange={(e) => setAgreedTerms(e.target.checked)}
              className="w-5 h-5 rounded accent-apricot-strong mt-0.5 flex-shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-ink">
                이용약관 동의 <span className="text-apricot-strong">*</span>
              </p>
              <a
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-apricot-strong hover:underline"
              >
                약관 보기 →
              </a>
            </div>
          </label>
        </div>

        {/* 체크박스 2 */}
        <div className="mb-6 pb-4 border-b border-line">
          <label className="flex items-start gap-3 cursor-pointer hover:bg-surface-sunken p-2 -mx-2 rounded-[var(--radius-sm)]">
            <input
              type="checkbox"
              checked={agreedPrivacy}
              onChange={(e) => setAgreedPrivacy(e.target.checked)}
              className="w-5 h-5 rounded accent-apricot-strong mt-0.5 flex-shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-ink">
                개인정보 처리방침 동의 <span className="text-apricot-strong">*</span>
              </p>
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-apricot-strong hover:underline"
              >
                방침 보기 →
              </a>
            </div>
          </label>
        </div>

        {/* 버튼 */}
        <div className="flex gap-3">
          <BubbleButton
            variant="gray"
            size="lg"
            onClick={onClose}
            className="flex-1"
          >
            취소
          </BubbleButton>
          <BubbleButton
            variant="peach"
            size="lg"
            onClick={onAgree}
            disabled={!canAgree}
            className="flex-1"
          >
            {canAgree ? "동의하고 시작" : "약관에 동의해주세요"}
          </BubbleButton>
        </div>
      </div>
    </div>
  );
}
