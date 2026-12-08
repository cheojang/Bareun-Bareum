"use client";

import { useState } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { WordImage } from "@/components/ui/WordImage";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { ConfettiEffect } from "@/components/child/ConfettiEffect";
import { buildRounds, type PickCard } from "@/lib/mini-game";

/**
 * ShadowMatchGame — 단계 사이 "그림자 맞추기" 미니게임 (말 안 하는 순수 시각 놀이 = 뇌 휴식).
 *
 * 위에 검은 실루엣(그림자) 하나를 보여주고, 아래 그림 카드 중 같은 모양을 탭.
 * - 정답: 그림자가 컬러로 변신 + 컨페티 + 단어 공개 → 다음 라운드 / 완료
 * - 오답: 살구색 "다시 해 봐요" 표시(재시도)
 */

interface Props {
  pool: PickCard[];
  onDone: () => void;
  rounds?: number;
}

export function ShadowMatchGame({ pool, onDone, rounds = 2 }: Props) {
  const cardsPerRound = pool.length >= 3 ? 3 : 2;
  const [roundList] = useState(() => buildRounds(pool, rounds, cardsPerRound));
  const [roundIdx, setRoundIdx] = useState(0);
  const [solved, setSolved] = useState(false);
  const [wrongWord, setWrongWord] = useState<string | null>(null);
  const [confetti, setConfetti] = useState(false);

  const round = roundList[roundIdx];
  if (!round) return null;

  function handlePick(card: PickCard) {
    if (solved) return;
    if (card.word === round.target.word) {
      setSolved(true);
      setConfetti(true);
      setTimeout(() => {
        setConfetti(false);
        if (roundIdx + 1 < roundList.length) {
          setRoundIdx((i) => i + 1);
          setSolved(false);
          setWrongWord(null);
        } else {
          onDone();
        }
      }, 1200);
    } else {
      setWrongWord(card.word);
      setTimeout(() => setWrongWord((w) => (w === card.word ? null : w)), 600);
    }
  }

  return (
    <div
      className="flex-1 flex flex-col items-center justify-center px-6 text-center py-8 -mb-28 md:-mb-10 pb-28 md:pb-10 bg-sky-soft"
    >
      <ConfettiEffect trigger={confetti} />

      {/* 라운드 진행 점 */}
      <div className="flex gap-2 mb-4">
        {roundList.map((_, i) => (
          <div
            key={i}
            className={`h-2.5 rounded-full transition-all ${i === roundIdx ? "w-5" : "w-2.5"} ${
              i < roundIdx || (i === roundIdx && solved)
                ? "bg-leaf"
                : i === roundIdx
                ? "bg-apricot"
                : "bg-surface-raised border border-line"
            }`}
          />
        ))}
      </div>

      <div className="animate-float mb-1">
        {/* 정답 순간 소리새가 콩콩 뛰며 축하 */}
        <div className={solved ? "buddy-hop" : ""} style={{ transformOrigin: "bottom center" }}>
          <SoriMascot size={72} variant="full" animated />
        </div>
      </div>
      <h2 className="text-3xl font-extrabold text-ink mb-1">그림자는 누구일까요?</h2>
      <p className="text-lg text-ink-muted mb-4">같은 모양을 찾아 봐요</p>

      {/* 정답 실루엣(그림자) — 맞히면 컬러로 변신 */}
      <div className="bg-surface-raised border border-line rounded-[var(--radius-xl)] p-6 mb-6">
        {solved ? (
          <div className="wordimg-pop flex flex-col items-center">
            <WordImage word={round.target.word} imageSlug={round.target.imageSlug} size="xl" />
            <span className="mt-1 inline-flex items-center gap-1 font-extrabold text-leaf text-lg">
              <Check className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              {round.target.word}
            </span>
          </div>
        ) : (
          <WordImage word={round.target.word} imageSlug={round.target.imageSlug} size="xl" silhouette />
        )}
      </div>

      {/* 보기 카드 */}
      <div className={`grid gap-4 ${cardsPerRound === 3 ? "grid-cols-3" : "grid-cols-2"} w-full max-w-md`}>
        {round.options.map((card) => {
          const isTarget = card.word === round.target.word;
          const isWrong = wrongWord === card.word;
          return (
            <button
              key={card.word}
              type="button"
              onClick={() => handlePick(card)}
              disabled={solved}
              className={`relative min-h-14 rounded-[var(--radius-lg)] border-[3px] p-3 flex items-center justify-center transition-all active:scale-[0.98] ${
                solved && isTarget
                  ? "border-leaf bg-leaf-soft"
                  : isWrong
                  ? "border-apricot-strong bg-apricot-soft"
                  : "border-line bg-surface-raised"
              }`}
              style={{
                opacity: solved && !isTarget ? 0.4 : 1,
              }}
            >
              <WordImage word={card.word} imageSlug={card.imageSlug} size="lg" />
              {/* 오답 — 혼내지 않고 다시 해 보자고 알려 줌 */}
              {isWrong && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-apricot-strong bg-apricot-soft px-2 py-0.5 text-xs font-bold text-apricot-strong">
                  <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden />
                  다시 해 봐요
                </span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onDone}
        className="mt-7 inline-flex items-center gap-1 min-h-11 px-3 text-sm text-ink-muted underline underline-offset-2"
      >
        건너뛰기
        <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}
