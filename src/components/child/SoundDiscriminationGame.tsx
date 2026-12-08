"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ImageIcon, RotateCcw, Star, Volume, Volume2 } from "lucide-react";
import { WordImage } from "@/components/ui/WordImage";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { ConfettiEffect } from "@/components/child/ConfettiEffect";
import { useTTS } from "@/lib/useTTS";

/**
 * SoundDiscriminationGame — 산출 전 "청지각 변별" 훈련 (§4-3).
 *
 * 그림(목표 단어)을 보여주고, 정발음과 아이의 오발음을 무작위 순서로 들려준 뒤
 * "그림에 맞는 소리"를 고르게 한다. 말하기 전에 두 소리의 차이를 귀로 구별하는
 * 능력을 길러 준다(조음치료의 청지각 변별 단계). 아이는 말하지 않고 듣고 고르기만 함.
 * - 정답: 초록(leaf) + 컨페티 → 다음/완료
 * - 오답: 살구색 "다시 해 봐요" + 정답 소리 다시 → 재시도
 */

// 청지각 변별은 두 소리를 정확히 구분해 들어야 하는 게임이라, 앱 기본 속도(0.7)보다도
// 더 느리게(약 0.8배) 재생해 변별력을 높인다. 기본 TTS 캐시와는 분리된 경로로 캐싱됨.
const DISCRIM_RATE = 0.56; // 0.7 × 0.8

export interface DiscrimPair {
  word: string;        // 정발음(목표 단어)
  childPron: string;   // 오발음(아이가 실제로 말한 것)
  imageSlug?: string;
}

interface Props {
  pairs: DiscrimPair[];
  onDone: () => void;
  rounds?: number;
}

interface Round {
  pair: DiscrimPair;
  /** 왼쪽 버튼이 정답인지 (무작위) */
  correctLeft: boolean;
}

export function SoundDiscriminationGame({ pairs, onDone, rounds = 2 }: Props) {
  const roundList = useMemo<Round[]>(() => {
    // 정발음≠오발음 이고 그림이 있는 쌍만 사용 (그림 없으면 아이가 정답 기준을 알 수 없음)
    const valid = pairs.filter((p) => p.childPron && p.childPron !== p.word && p.imageSlug);
    const picked: Round[] = [];
    for (let i = 0; i < Math.min(rounds, valid.length || 1); i++) {
      const pair = valid[i % Math.max(valid.length, 1)];
      if (!pair) break;
      // 결정적 셔플(빌드/렌더 안정) — 인덱스 기반으로 좌우 배치
      picked.push({ pair, correctLeft: (i % 2 === 0) });
    }
    return picked;
  }, [pairs, rounds]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [solved, setSolved] = useState(false);
  const [wrong, setWrong] = useState<"left" | "right" | null>(null);
  const [confetti, setConfetti] = useState(false);
  // 선택 대기(armed): 소리를 먼저 자유롭게 들어보고, 확정 버튼으로 답을 정한다.
  // (탭=즉시 판정이면 아이가 두 소리를 비교해 들을 수 없어 변별이 안 됨)
  const [armed, setArmed] = useState<"left" | "right" | null>(null);
  // 지금 소리가 나오고 있는 버튼 — 아이가 "어느 버튼의 소리인지" 눈으로 알 수 있게 테두리 표시
  const [playingSide, setPlayingSide] = useState<"left" | "right" | null>(null);
  const playTokenRef = useRef(0);
  const { play, stop } = useTTS();

  // 해당 버튼을 하이라이트하며 재생 — 끝나면(또는 다른 재생으로 대체되면) 해제
  const playWithHighlight = async (side: "left" | "right", word: string) => {
    const token = ++playTokenRef.current;
    setPlayingSide(side);
    try {
      await play(word, { rate: DISCRIM_RATE });
    } catch { /* TTS 실패 무시 */ }
    if (playTokenRef.current === token) setPlayingSide(null);
  };

  const round = roundList[roundIdx];

  // 유효한 변별쌍이 없으면 게임을 건너뜀.
  // ⚠️ 렌더 도중 onDone()(부모 setState)을 호출하면 React가 "Cannot update a component
  //    while rendering a different component" 오류를 던져 앱 전체가 크래시함 → effect에서 1회만 호출.
  const skippedRef = useRef(false);
  useEffect(() => {
    if (roundList.length === 0 && !skippedRef.current) {
      skippedRef.current = true;
      onDone();
    }
  }, [roundList.length, onDone]);

  // 화면의 소리1/소리2 위치 순서대로 재생할 단어를 계산.
  // ⚠️ 항상 word(정답)→childPron(오답) 순으로 재생하면 (1) 버튼 배치(소리1/소리2)와
  //    순서가 어긋나고 (2) 정답이 늘 먼저 나와 답이 새어버림. → correctLeft 기준으로
  //    소리1=왼쪽, 소리2=오른쪽 위치의 실제 소리를 그 순서대로 들려준다.
  const sound1 = round?.correctLeft ? round?.pair.word : round?.pair.childPron;
  const sound2 = round?.correctLeft ? round?.pair.childPron : round?.pair.word;

  // 라운드 진입 시 두 소리를 소리1 → 소리2 순으로 들려줌 (재생 중인 버튼 하이라이트)
  useEffect(() => {
    if (!round) return;
    let cancelled = false;
    const run = async () => {
      await new Promise((r) => setTimeout(r, 350));
      if (cancelled) return;
      await playWithHighlight("left", sound1!);
      await new Promise((r) => setTimeout(r, 250)); // 두 소리 사이 간격
      if (cancelled) return;
      await playWithHighlight("right", sound2!);
    };
    run();
    return () => {
      cancelled = true;
      playTokenRef.current++;
      setPlayingSide(null);
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundIdx, round, sound1, sound2, stop]);

  if (!round) return null; // 스킵은 위 effect에서 처리 (렌더 중 setState 금지)

  function pick(side: "left" | "right") {
    if (solved || !round) return;
    const isCorrect = (side === "left") === round.correctLeft;
    if (isCorrect) {
      setSolved(true);
      setConfetti(true);
      play(round.pair.word, { rate: DISCRIM_RATE }).catch(() => {});
      setTimeout(() => {
        setConfetti(false);
        if (roundIdx + 1 < roundList.length) {
          setRoundIdx((i) => i + 1);
          setSolved(false);
          setWrong(null);
          setArmed(null);
        } else {
          onDone();
        }
      }, 1200);
    } else {
      setWrong(side);
      setArmed(null);
      play(round.pair.word, { rate: DISCRIM_RATE }).catch(() => {});
      setTimeout(() => setWrong((w) => (w === side ? null : w)), 600);
    }
  }

  const leftIsCorrect = round.correctLeft;

  const SoundButton = ({ side }: { side: "left" | "right" }) => {
    const isCorrectSide = (side === "left") === leftIsCorrect;
    const revealed = solved && isCorrectSide;
    const isWrong = wrong === side;
    const isArmed = armed === side && !solved;
    const isPlaying = playingSide === side;
    // 탭 = 그 자리의 소리를 재생하고 '선택 대기'로 표시 (자유롭게 반복 청취·비교 가능).
    // 실제 정답 판정은 아래 확정 버튼에서만 → 두 소리를 충분히 듣고 고를 수 있음.
    const soundWord = isCorrectSide ? round.pair.word : round.pair.childPron;
    return (
      <button
        type="button"
        onClick={() => { setArmed(side); playWithHighlight(side, soundWord); }}
        className={`relative flex-1 min-h-14 rounded-[var(--radius-lg)] border-[3px] px-4 py-6 flex flex-col items-center gap-2 transition-all active:scale-[0.98] ${
          // 재생 중 하이라이트(하늘색)가 최우선 — 어느 버튼의 소리인지 즉시 보이게
          isPlaying
            ? "border-sky-strong bg-sky-soft"
            : revealed
              ? "border-leaf bg-leaf-soft"
              : isWrong
                ? "border-apricot-strong bg-apricot-soft"
                : isArmed
                  ? "border-apricot bg-apricot-soft"
                  : "border-line bg-surface-raised"
        }`}
        style={{
          opacity: solved && !isCorrectSide ? 0.4 : 1,
        }}
      >
        {isArmed && !isPlaying ? (
          <Volume className="w-10 h-10 text-apricot-strong" strokeWidth={1.75} aria-hidden />
        ) : (
          <Volume2
            className={`w-10 h-10 ${isPlaying ? "text-sky-strong animate-pulse" : "text-ink-muted"}`}
            strokeWidth={1.75}
            aria-hidden
          />
        )}
        <span className={`text-lg font-bold ${isPlaying ? "text-sky-strong" : "text-ink"}`}>
          {side === "left" ? "소리 1" : "소리 2"}
        </span>
        <span
          className={`text-xs font-bold ${isPlaying ? "text-sky-strong" : isArmed ? "text-apricot-strong" : "text-ink-subtle"}`}
        >
          {isPlaying ? "재생 중..." : isArmed ? "선택됨 · 다시 듣기 탭" : "탭해서 듣기"}
        </span>
        {revealed && (
          <>
            <span className="mt-0.5 inline-flex items-center gap-1 font-extrabold text-leaf text-lg">
              <Check className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              {round.pair.word}
            </span>
            <Star
              className="absolute -top-3 -right-3 w-8 h-8 text-sun fill-sun animate-bounce-in"
              strokeWidth={1.75}
              aria-hidden
            />
          </>
        )}
        {/* 오답 — 혼내지 않고 다시 해 보자고 알려 줌 */}
        {isWrong && (
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-apricot-strong bg-apricot-soft px-2 py-0.5 text-xs font-bold text-apricot-strong">
            <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden />
            다시 해 봐요
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      className="flex-1 flex flex-col items-center justify-center px-6 text-center py-8 -mb-28 md:-mb-10 pb-28 md:pb-10 bg-sky-soft"
    >
      <ConfettiEffect trigger={confetti} />

      {/* 라운드 점 */}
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
          <SoriMascot size={80} variant="full" animated />
        </div>
      </div>
      <h2 className="text-3xl font-extrabold text-ink mb-1">어떤 소리가 맞을까요?</h2>
      <p className="text-lg text-ink-muted mb-4">그림에 <b className="font-bold text-sky-strong">맞는 소리</b>를 골라요</p>

      {/* 목표 그림 */}
      <div className="mb-5">
        {round.pair.imageSlug ? (
          <WordImage word={round.pair.word} imageSlug={round.pair.imageSlug} size="xl" />
        ) : (
          <div className="w-24 h-24 rounded-[var(--radius-lg)] bg-surface-raised border border-line flex items-center justify-center">
            <ImageIcon className="w-10 h-10 text-ink-subtle" strokeWidth={1.75} aria-hidden />
          </div>
        )}
      </div>

      {/* 두 소리 버튼 — 탭하면 재생(반복 청취), 확정은 아래 버튼에서 */}
      <div className="flex gap-4 w-full max-w-sm">
        <SoundButton side="left" />
        <SoundButton side="right" />
      </div>

      {/* 확정 버튼 — 두 소리를 충분히 들어 비교한 뒤 답을 정함 */}
      <button
        type="button"
        disabled={!armed || solved}
        onClick={() => armed && pick(armed)}
        className={`mt-5 w-full max-w-sm min-h-16 px-6 flex items-center justify-center gap-2 rounded-[var(--radius-md)] font-bold text-lg transition-all active:scale-[0.98] disabled:cursor-not-allowed ${
          armed && !solved ? "bg-apricot text-on-apricot" : "bg-surface-sunken text-ink-subtle"
        }`}
      >
        {armed ? (
          <>
            <Check className="w-6 h-6" strokeWidth={1.75} aria-hidden />
            {`${armed === "left" ? "소리 1" : "소리 2"}(으)로 정할래요!`}
          </>
        ) : (
          "먼저 두 소리를 들어 보세요"
        )}
      </button>

      {/* 다시 듣기 (두 소리 차례로) */}
      <button
        type="button"
        onClick={async () => {
          await playWithHighlight("left", sound1!);
          await new Promise((r) => setTimeout(r, 250));
          await playWithHighlight("right", sound2!);
        }}
        className="mt-4 flex items-center gap-2 min-h-14 px-6 rounded-[var(--radius-md)] bg-surface-raised border border-line-strong text-ink text-lg font-bold transition-all active:scale-[0.98]"
      >
        <Volume2 className="w-6 h-6 text-sky-strong" strokeWidth={1.75} aria-hidden /> 두 소리 다시 듣기
      </button>

      <button
        type="button"
        onClick={onDone}
        className="mt-5 inline-flex items-center gap-1 min-h-11 px-3 text-sm text-ink-muted underline underline-offset-2"
      >
        건너뛰기
        <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}
