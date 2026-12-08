"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, House, RotateCcw, Volume2 } from "lucide-react";

import { ConfettiEffect } from "@/components/child/ConfettiEffect";
import { MascotCharacter } from "@/components/child/MascotCharacter";
import { ReviewBuddy, type BuddyReaction } from "@/components/child/ReviewBuddy";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { PastelBadge } from "@/components/ui/PastelBadge";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { WordImage } from "@/components/ui/WordImage";
import { useTTS } from "@/lib/useTTS";
import { usePracticeRecorder } from "@/lib/usePracticeRecorder";

// 복습 시퀀스 아이템: 분석단어(평가·SM-2) 또는 유사단어(그림·연습)
export type ReviewSeqItem = {
  kind: "analysis" | "similar";
  key: string;
  word: string;
  phoneme: string;
  // analysis 전용
  scheduleId?: string;
  childPronunciation?: string;
  reviewCount?: number;
  // similar 전용
  imageSlug?: string;
  sourceWord?: string;
};

interface Props {
  childId: string;
  childName: string;
  childImage?: string | null;
  mascotLevel: number;
  sequence: ReviewSeqItem[];
  /** 오늘의 루틴 1단계로 진입 — 완료 시 집중 연습으로 체인 연결 */
  routineMode?: boolean;
}

const MAX_DOTS = 5;
type DotResult = "good" | "bad" | null;
type MasteryLevel = "mastered" | "medium" | "hard";

function getMastery(slots: DotResult[]): MasteryLevel {
  const goodCount = slots.filter((s) => s === "good").length;
  if (goodCount === MAX_DOTS) return "mastered";
  if (goodCount >= 3) return "medium";
  return "hard";
}

function getMasteryLabel(level: MasteryLevel) {
  if (level === "mastered") return { success: true, text: "완벽해요! 잘 훈련된 단어예요", className: "bg-leaf-soft text-leaf" };
  if (level === "medium")   return { success: false, text: "잘 하고 있어요! 조금 더 연습해봐요", className: "bg-sky-soft text-sky-strong" };
  return { success: false, text: "더 연습이 필요한 단어예요", className: "bg-surface-sunken text-ink" };
}

function toQuality(goodCount: number): number {
  if (goodCount >= 5) return 5;
  if (goodCount >= 4) return 4;
  if (goodCount >= 3) return 3;
  if (goodCount >= 2) return 1;
  return 0;
}

function ResultDots({ slots }: { slots: DotResult[] }) {
  return (
    <div className="flex items-center gap-2">
      {slots.map((result, i) => {
        const isGood = result === "good";
        const isBad = result === "bad";
        const isEmpty = result === null;
        const isLatest = !isEmpty && slots.findLastIndex((s) => s !== null) === i;

        return (
          <div
            key={i}
            className={`w-[22px] h-[22px] rounded-full transition-all duration-300 ${
              isGood ? "bg-leaf" : isBad ? "bg-apricot" : "bg-surface-sunken border-2 border-line"
            }`}
            style={{ transform: isLatest ? "scale(1.3)" : "scale(1)" }}
          />
        );
      })}
    </div>
  );
}

export function ReviewClient({ childId, childName, childImage, mascotLevel, sequence, routineMode }: Props) {
  const [items] = useState(sequence);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dotSlots, setDotSlots] = useState<DotResult[][]>(
    () => Array.from({ length: Math.max(items.length, 1) }, () => Array(MAX_DOTS).fill(null))
  );
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [confetti, setConfetti] = useState(false);
  const [allDone, setAllDone] = useState(false);
  // 소리새 친구 반응 — 평가할 때마다 id 증가
  const [buddy, setBuddy] = useState<{ type: BuddyReaction; id: number }>({ type: null, id: 0 });

  const currentItem = items[currentIndex];
  const currentSlots = dotSlots[currentIndex] ?? Array(MAX_DOTS).fill(null);
  const goodCount = currentSlots.filter((s) => s === "good").length;

  // ── 단어 자동 재생 + 다시 듣기 ─────────────────────────────────────────────
  const { play: playWord, stop: stopWord } = useTTS();
  const lastPlayedRef = useRef<string>("");

  useEffect(() => {
    const text = currentItem?.word;
    if (!text) return;
    if (lastPlayedRef.current === text) return;
    lastPlayedRef.current = text;
    const t = setTimeout(() => { playWord(text).catch(() => {}); }, 250);
    return () => { clearTimeout(t); stopWord(); };
  }, [currentItem?.word, playWord, stopWord]);

  const handleReplay = useCallback(() => {
    const text = currentItem?.word;
    if (text) playWord(text).catch(() => {});
  }, [currentItem?.word, playWord]);
  const filledCount = currentSlots.filter((s) => s !== null).length;
  const isSlotsFull = filledCount >= MAX_DOTS;
  const totalGood = dotSlots.flat().filter((s) => s === "good").length;
  const isLastItem = currentIndex + 1 >= items.length;

  const fillDot = useCallback((result: "good" | "bad") => {
    if (isSlotsFull) return;
    setDotSlots((prev) => {
      const next = prev.map((row) => [...row]);
      const slots = next[currentIndex];
      const emptyIdx = slots.findIndex((s) => s === null);
      if (emptyIdx === -1) return prev;
      slots[emptyIdx] = result;

      const filled = slots.filter((s) => s !== null).length;
      if (filled === MAX_DOTS && result === "good" && slots.every((s) => s === "good")) {
        setConfetti(true);
        setTimeout(() => setConfetti(false), 1200);
      }
      return next;
    });
  }, [currentIndex, isSlotsFull]);

  // ── 단어별 세션 기록: 5도트 완료 즉시 저장 ──────────────────────────────────
  // 복습은 기존에 PracticeSession을 아예 안 만들어 홈 최근연습·캘린더·
  // 오늘 루틴 완료 표시에 누락됐었음 — 분석/유사 단어 모두 기록
  const recordWord = usePracticeRecorder(childId);
  useEffect(() => {
    if (!isSlotsFull || !currentItem?.word) return;
    const goodCount = currentSlots.filter((s) => s === "good").length;
    recordWord(currentItem.word, goodCount >= 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSlotsFull]);

  // 5개 채워졌을 때 SM-2 업데이트 (분석단어만, 한 번만)
  if (isSlotsFull && currentItem?.kind === "analysis" && currentItem.scheduleId && !savedIds.has(currentItem.scheduleId)) {
    const goodCount = currentSlots.filter((s) => s === "good").length;
    const quality = toQuality(goodCount);
    const sid = currentItem.scheduleId;
    setSavedIds((prev) => new Set(prev).add(sid));
    fetch("/api/review", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scheduleId: sid, quality }),
    }).catch(() => {});
  }

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1);
  }, [currentIndex]);

  const handleNext = useCallback(() => {
    if (currentIndex + 1 < items.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      setAllDone(true);
    }
  }, [currentIndex, items.length]);

  // ── 빈 상태 ─────────────────────────────────────────────────────────────
  if (items.length === 0) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center text-center px-6 bg-surface">
        <div className="mb-5"><SoriMascot size={72} /></div>
        <h2 className="text-2xl font-black text-ink mb-2">오늘 복습할 단어가 없어요</h2>
        <p className="text-ink-muted mb-6 leading-relaxed">
          분석단어 훈련 후 평가를 매기면<br />
          망각 곡선에 맞춰 복습 일정이 잡혀요.
        </p>
        <Link href="/dashboard/practice">
          <BubbleButton variant="peach" size="lg">분석단어 훈련하기 →</BubbleButton>
        </Link>
      </div>
    );
  }

  // ── 완료 화면 ────────────────────────────────────────────────────────────
  if (allDone) {
    const masteredCount = savedIds.size;
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center text-center px-6 bg-surface">
        <ConfettiEffect trigger />
        <div className="mb-4"><SoriMascot size={96} /></div>
        <h2 className="text-3xl font-black text-ink mb-2">{childName} 잘했어요!</h2>
        <p className="text-ink-muted mb-6">
          {routineMode ? "루틴 1단계 · 복습" : "오늘의 복습"} {masteredCount}개를 완료했어요
        </p>
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          <PastelBadge color="mint">{totalGood}번 성공</PastelBadge>
        </div>
        {routineMode ? (
          <div className="flex flex-col items-center gap-3">
            <Link href="/dashboard/practice?routine=1">
              <BubbleButton variant="peach" size="xl">다음: 집중 연습 →</BubbleButton>
            </Link>
            <Link href="/dashboard" className="text-xs text-ink-muted underline">
              오늘은 여기까지 할래요
            </Link>
          </div>
        ) : (
          <Link href="/dashboard">
            <BubbleButton variant="peach" size="xl">
              <House className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              홈으로 가기
            </BubbleButton>
          </Link>
        )}
      </div>
    );
  }

  const masteryInfo = isSlotsFull ? getMasteryLabel(getMastery(currentSlots)) : null;

  return (
    <div className="min-h-dvh flex flex-col bg-surface">
      <ConfettiEffect trigger={confetti} />

      {/* 진행 표시 바 */}
      <div className="max-w-lg mx-auto w-full px-5 py-2">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-leaf-soft text-leaf">
            {routineMode ? "오늘의 루틴 1/2 · 복습" : "오늘의 복습"}
          </span>
          <span className="text-xs text-ink-muted font-semibold">
            {currentIndex + 1} / {items.length}
          </span>
        </div>
        <div className="h-2 bg-surface-sunken rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500 bg-apricot"
            style={{ width: `${((currentIndex + 1) / items.length) * 100}%` }}
          />
        </div>
      </div>

      {/* 메인 영역 — 상단 정렬로 카드를 위로 당겨 세로 여백 축소(하단은 향후 그림 자리) */}
      <div className="flex-1 flex flex-col items-center justify-start gap-2.5 pt-3">
        <div className="max-w-lg mx-auto w-full flex flex-col items-center gap-2.5 px-6">

          {/* 단어 카드 */}
          <div
            className="w-full bg-surface-raised rounded-[var(--radius-lg)] border border-line text-center relative"
            style={{ padding: "2rem 1.5rem" }}
          >
            {/* ← 이전 */}
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              aria-label="이전"
              className="group absolute left-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
            >
              <span className="w-10 h-10 rounded-[var(--radius-md)] bg-surface-raised border border-line-strong flex items-center justify-center text-ink-muted group-enabled:group-hover:bg-apricot-soft group-enabled:group-hover:text-apricot-strong transition-colors">
                <ArrowLeft className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="text-xs text-ink-muted font-semibold">이전</span>
            </button>

            {/* → 다음 */}
            <button
              onClick={handleNext}
              aria-label="다음"
              className="group absolute right-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 transition-all active:scale-[0.98]"
            >
              <span className="w-10 h-10 rounded-[var(--radius-md)] bg-surface-raised border border-line-strong flex items-center justify-center text-ink-muted group-hover:bg-apricot-soft group-hover:text-apricot-strong transition-colors">
                <ArrowRight className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="text-xs text-ink-muted font-semibold">다음</span>
            </button>

            {/* 음소 배지 (+ 유사단어면 출처) — 항상 한 줄, 높이 고정 */}
            <div className="flex items-center justify-center gap-1.5 mb-3 h-6">
              <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-sky-soft text-sky-strong">
                {currentItem.phoneme}
              </span>
              {currentItem.kind === "similar" && currentItem.sourceWord && (
                <span className="text-xs text-ink-muted">
                  <b className="text-apricot-strong">{currentItem.sourceWord}</b>의 유사패턴 단어
                </span>
              )}
            </div>

            {/* 콘텐츠 슬롯 — 분석(비교)·유사(이미지+단어) 높이를 통일해 버튼이 안 튐 */}
            <div className="flex flex-col items-center justify-center gap-2" style={{ minHeight: 188 }}>
              {currentItem.kind === "similar" ? (
                (() => {
                  const w = currentItem.word;
                  const size = w.length <= 2 ? "3.5rem" : w.length === 3 ? "2.75rem" : "2.25rem";
                  return (
                    <>
                      <WordImage
                        word={w}
                        imageSlug={currentItem.imageSlug}
                        size="xl"
                        className={goodCount === MAX_DOTS ? "wordimg-pop" : ""}
                      />
                      <p className="font-black text-ink whitespace-nowrap leading-none" style={{ fontSize: size }}>
                        {w}
                      </p>
                    </>
                  );
                })()
              ) : (
                (() => {
                  const text = currentItem.word;
                  const childPron = currentItem.childPronunciation ?? "";
                  const maxLen = Math.max(text.length, childPron.length);
                  const left  = maxLen <= 2 ? "2.75rem" : maxLen === 3 ? "2.25rem" : maxLen === 4 ? "1.875rem" : "1.5rem";
                  const right = maxLen <= 2 ? "3.5rem"  : maxLen === 3 ? "2.75rem" : maxLen === 4 ? "2.25rem" : "1.875rem";
                  return (
                    <div className="flex items-center justify-center gap-3">
                      <div className="text-center min-w-0">
                        <p className="text-xs text-ink-muted mb-0.5">아이 발음</p>
                        <p className="font-bold text-apricot-strong whitespace-nowrap" style={{ fontSize: left }}>
                          {childPron}
                        </p>
                      </div>
                      <span className="text-2xl text-ink-subtle flex-shrink-0">→</span>
                      <div className="text-center min-w-0">
                        <p className="text-xs text-ink-muted mb-0.5">옳은 표현</p>
                        <p className="font-black text-sky-strong whitespace-nowrap" style={{ fontSize: right }}>
                          {text}
                        </p>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>

            {/* 🔊 단어 다시 듣기 — 글자 못 읽는 아이도 소리로 확인 가능 (공통) */}
            <div className="flex justify-center mt-4">
              <button
                type="button"
                onClick={handleReplay}
                className="flex items-center gap-2 px-4 py-2 rounded-[var(--radius-md)] bg-surface-raised hover:bg-surface-sunken border border-line-strong text-ink font-bold text-sm transition-all active:scale-[0.98]"
                aria-label="단어 다시 듣기"
              >
                <Volume2 className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                다시 듣기
              </button>
            </div>

            {/* 안내 문구 — 항상 한 줄, 높이 고정 */}
            <p className="text-xs text-ink-subtle mt-3 leading-relaxed h-4">
              {currentItem.kind === "analysis"
                ? `${currentItem.reviewCount}회째 복습이에요`
                : "비슷한 소리 단어로 연습해요"}
            </p>
          </div>

          <ResultDots slots={currentSlots} />

          {masteryInfo && (
            <div className={`w-full rounded-[var(--radius-lg)] px-5 py-3 text-center ${masteryInfo.className}`}>
              <p className="font-black flex items-center justify-center gap-1.5">
                {masteryInfo.success && <Check className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden />}
                {masteryInfo.text}
              </p>
            </div>
          )}

          {!isSlotsFull && (
            <div className="text-center space-y-1">
              <p className="text-xs text-ink-subtle">소리내어 읽으면 부모님이 판단해주세요</p>
              <p className="text-xs text-ink-subtle">
                아이 발음을 듣고 버튼을 눌러주세요 ({filledCount}/{MAX_DOTS})
              </p>
            </div>
          )}

          {/* 평가 버튼 + 다음 — 콘텐츠 묶음 안에 배치 (연습 화면과 통일) */}
          {!isSlotsFull && (
            <div className="flex gap-3 w-full mt-1">
              <button
                onClick={() => {
                  fillDot("bad");
                  setBuddy((b) => ({ type: "oops", id: b.id + 1 }));
                  // 마지막(5번째) 도트가 아닐 때만 TTS 재생 — 다음 단어 직전엔 안 들려줌
                  if (currentItem?.word && filledCount < MAX_DOTS - 1) {
                    playWord(currentItem.word).catch(() => {});
                  }
                }}
                className="flex-1 py-4 rounded-[var(--radius-md)] font-black text-sm whitespace-nowrap transition-all active:scale-[0.98] inline-flex items-center justify-center gap-1.5 bg-surface-raised border border-line-strong text-ink"
              >
                <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                아직 어려워요
              </button>
              <button
                onClick={() => {
                  fillDot("good");
                  // 5번째(마지막) good이면 환호, 아니면 칭찬
                  const willComplete = filledCount + 1 >= MAX_DOTS;
                  setBuddy((b) => ({ type: willComplete ? "celebrate" : "cheer", id: b.id + 1 }));
                  // 마지막(5번째) 도트가 아닐 때만 TTS 재생
                  if (currentItem?.word && filledCount < MAX_DOTS - 1) {
                    playWord(currentItem.word).catch(() => {});
                  }
                }}
                className="flex-1 py-4 rounded-[var(--radius-md)] font-black text-sm whitespace-nowrap transition-all active:scale-[0.98] inline-flex items-center justify-center gap-1.5 bg-leaf-soft border border-leaf text-leaf"
              >
                <Check className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                잘 됐어요
              </button>
            </div>
          )}

          <BubbleButton
            variant="white"
            size="md"
            onClick={handleNext}
            className="w-full mt-1"
          >
            {isLastItem ? "복습 완료" : "다음 →"}
          </BubbleButton>
        </div>

        {/* 소리새 친구 — 화면 하단에서 함께 응원 */}
        <div className="mt-auto pt-2 pb-4">
          <ReviewBuddy reactionType={buddy.type} reactionId={buddy.id} />
        </div>
      </div>
    </div>
  );
}
