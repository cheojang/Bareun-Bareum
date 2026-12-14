"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, House, Star, Volume2 } from "lucide-react";
import { ConfettiEffect } from "@/components/child/ConfettiEffect";
import { MascotCharacter } from "@/components/child/MascotCharacter";
import { WordImage } from "@/components/ui/WordImage";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { useTTS } from "@/lib/useTTS";
import Link from "next/link";

interface PlayWord {
  word: string;
  imageSlug?: string;
  sampleSentence: string;
}

interface Props {
  childName: string;
  mascotLevel: number;
  playWords: PlayWord[]; // 서버에서 선정 — 단어 DB를 번들에 싣지 않음
}

export function ChildPlayClient({ childName, mascotLevel, playWords }: Props) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const [score, setScore] = useState(0);

  const currentWord = playWords[currentIndex];

  // 단어 듣기 — 학부모 연습 화면과 같은 /api/tts 훅(useTTS) 재사용, 실패 시 브라우저 음성으로 폴백
  const { play, stop } = useTTS();
  const [speaking, setSpeaking] = useState(false);

  const speakWord = useCallback(async () => {
    const word = playWords[currentIndex]?.word;
    if (!word) return;
    setSpeaking(true);
    try {
      await play(word);
    } catch {
      /* 재생 실패는 조용히 무시 */
    } finally {
      setSpeaking(false);
    }
  }, [play, playWords, currentIndex]);

  // 카드가 바뀌거나 화면을 떠나면 재생 중인 소리를 끊는다
  useEffect(() => {
    return () => {
      stop();
    };
  }, [currentIndex, stop]);

  function handleCorrect() {
    setShowSuccess(true);
    setConfetti(true);
    setScore((s) => s + 1);

    setTimeout(() => {
      setShowSuccess(false);
      setConfetti(false);
      if (currentIndex + 1 < playWords.length) {
        setCurrentIndex((i) => i + 1);
      }
    }, 2000);
  }

  function handleSkip() {
    if (currentIndex + 1 < playWords.length) {
      setCurrentIndex((i) => i + 1);
    }
  }

  if (!currentWord) {
    return (
      <div className="child-mode min-h-dvh flex flex-col items-center justify-center text-center px-6">
        <div className="mb-6 animate-bounce-in">
          <SoriMascot size={120} variant="full" animated />
        </div>
        <h2 className="text-3xl font-extrabold text-ink mb-3">와! 다 했어요!</h2>
        <p className="flex items-center justify-center gap-2 text-xl font-bold text-ink-muted mb-8">
          <Star className="w-6 h-6 text-sun fill-sun" strokeWidth={1.75} aria-hidden />
          {score}개 잘했어요!
        </p>
        <Link href="/dashboard">
          <button className="bubble-btn inline-flex items-center justify-center gap-2 bg-apricot text-on-apricot min-h-16 px-10 text-xl font-bold rounded-[var(--radius-md)]">
            <House className="w-6 h-6" strokeWidth={1.75} aria-hidden />
            홈으로 가기
          </button>
        </Link>
      </div>
    );
  }

  return (
    <div className="child-mode min-h-dvh flex flex-col">
      <ConfettiEffect trigger={confetti} />

      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-6 pb-2">
        <Link href="/dashboard">
          <button
            aria-label="홈으로"
            className="bubble-btn w-14 h-14 rounded-[var(--radius-md)] bg-surface-raised border border-line text-ink flex items-center justify-center"
          >
            <ArrowLeft className="w-6 h-6" strokeWidth={1.75} aria-hidden />
          </button>
        </Link>
        {/* 정답 순간 소리새가 콩콩 뛰며 축하 */}
        <div className={showSuccess ? "buddy-hop" : ""} style={{ transformOrigin: "bottom center" }}>
          <MascotCharacter level={mascotLevel} />
        </div>
        <div className="flex items-center gap-1.5 bg-surface-raised border border-line rounded-full px-4 py-2 font-extrabold text-ink text-lg">
          <Star className="w-5 h-5 text-sun fill-sun" strokeWidth={1.75} aria-hidden />
          {score}
        </div>
      </div>

      {/* Progress dots */}
      <div className="flex justify-center gap-2 py-4">
        {playWords.map((_, i) => (
          <div
            key={i}
            className={`rounded-full transition-all ${
              i < currentIndex
                ? "w-3 h-3 bg-apricot"
                : i === currentIndex
                ? "w-5 h-3 bg-apricot"
                : "w-3 h-3 bg-surface-raised border border-line"
            }`}
          />
        ))}
      </div>

      {/* Word card */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-6">
        {showSuccess ? (
          <div className="animate-bounce-in flex flex-col items-center text-center">
            <Star className="w-32 h-32 mb-4 text-sun fill-sun" strokeWidth={1.75} aria-hidden />
            <p className="text-3xl font-extrabold text-ink">잘했어요!</p>
          </div>
        ) : (
          <div className="w-full max-w-xs">
            {/* Big word card */}
            <div className="bg-surface-raised border border-line rounded-[var(--radius-xl)] p-8 text-center mb-6">
              <p className="text-lg font-bold text-ink-muted mb-4">소리새를 따라 말해 볼까요?</p>
              <div className="flex justify-center mb-4">
                <WordImage word={currentWord.word} imageSlug={currentWord.imageSlug} size="xl" />
              </div>
              <div className="text-5xl font-extrabold text-ink mb-2">
                {currentWord.word}
              </div>
              <p className="text-base text-ink-muted leading-relaxed">
                {currentWord.sampleSentence}
              </p>
              <button
                onClick={speakWord}
                aria-label={`${currentWord.word} 듣기`}
                className={`bubble-btn mt-5 mx-auto w-20 h-20 rounded-full flex flex-col items-center justify-center gap-0.5 border font-bold ${
                  speaking
                    ? "bg-sky text-on-sky border-sky"
                    : "bg-sky-soft text-sky-strong border-line"
                }`}
              >
                <Volume2 className="w-7 h-7" strokeWidth={1.75} aria-hidden />
                <span className="text-sm leading-none">듣기</span>
              </button>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col gap-3">
              <button
                onClick={handleCorrect}
                className="bubble-btn flex items-center justify-center gap-2 bg-apricot text-on-apricot w-full min-h-16 text-2xl font-bold rounded-[var(--radius-md)]"
              >
                <Check className="w-6 h-6" strokeWidth={1.75} aria-hidden />
                맞아요!
              </button>
              <button
                onClick={handleSkip}
                className="bubble-btn flex items-center justify-center gap-2 bg-surface-raised text-ink w-full min-h-14 text-lg font-bold rounded-[var(--radius-md)] border border-line-strong"
              >
                다음
                <ArrowRight className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Child name tag */}
      <div className="text-center pb-6">
        <span className="bg-surface-raised border border-line rounded-full px-4 py-2 text-sm text-ink-muted font-semibold">
          {childName} 연습 중
        </span>
      </div>
    </div>
  );
}
