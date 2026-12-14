"use client";

import { josa } from "@/lib/josa";
import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import {
  ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Check, House, Info, Lightbulb, Mic, Play,
  RotateCcw, Square, Volume2, X,
} from "lucide-react";

import { ConfettiEffect } from "@/components/child/ConfettiEffect";
import { ListenPickGame } from "@/components/child/ListenPickGame";
import { ShadowMatchGame } from "@/components/child/ShadowMatchGame";
import { PuzzleGame } from "@/components/child/PuzzleGame";
import { SoundDiscriminationGame, type DiscrimPair } from "@/components/child/SoundDiscriminationGame";
import type { PickCard } from "@/lib/mini-game";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { PastelBadge } from "@/components/ui/PastelBadge";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { stripEnglishParens } from "@/lib/strip-english";
import { postJson } from "@/lib/client-fetch";
import { useTTS } from "@/lib/useTTS";
import { usePracticeRecorder } from "@/lib/usePracticeRecorder";
import { DIFFICULTY_LABEL, type Difficulty } from "@/lib/adaptive-difficulty";
import { WordImage } from "@/components/ui/WordImage";
import { ArticulationDiagram } from "@/components/ui/ArticulationDiagram";
import { getArticulationSlug, phonemeFromPattern } from "@/lib/articulation-mapper";
import { useRecorder } from "@/lib/useRecorder";
import type { PracticeCycle } from "./page";
import Link from "next/link";

// ─── 완료 화면 컴포넌트 (코칭 카드 포함) ────────────────────────────────────────
function CompletionScreen({
  childName, totalReps, repTarget, totalGood,
  masteredCount, needsWorkCount, practiceWords, errorPattern, childId, routineMode,
}: {
  childName: string; totalReps: number; repTarget: number; totalGood: number;
  masteredCount: number; needsWorkCount: number;
  practiceWords: string[]; errorPattern?: string; childId: string; routineMode?: boolean;
}) {
  const [cards, setCards] = useState<{ context: string; phrases: string[] }[]>([]);
  const [loadingCards, setLoadingCards] = useState(true);

  useEffect(() => {
    if (practiceWords.length === 0) { setLoadingCards(false); return; }
    postJson<{ cards: { context: string; phrases: string[] }[] }>(
      "/api/coaching-cards",
      { words: practiceWords, errorPattern, childName },
    )
      .then((d) => setCards(d?.cards ?? []))
      .finally(() => setLoadingCards(false));
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex-1 flex flex-col items-center text-center px-6 pb-28 md:pb-10 -mb-28 md:-mb-10 bg-surface">
      <ConfettiEffect trigger />
      <div className="mb-4 mt-12">
        <SoriMascot size={96} />
      </div>
      <h2 className="text-3xl font-black text-ink mb-2">{childName} 최고야!</h2>
      <p className="text-ink-muted mb-6">
        {routineMode ? "오늘의 루틴을 모두 완료했어요! 내일 또 만나요" : "오늘 연습을 모두 완료했어요!"}
      </p>

      <div className="flex flex-wrap justify-center gap-2 mb-8">
        <PastelBadge color="peach">
          {totalReps >= repTarget && <Check className="w-4 h-4" strokeWidth={1.75} aria-hidden />}
          총 {totalReps}회 반복
        </PastelBadge>
        <PastelBadge color="mint">{totalGood}번 성공</PastelBadge>
        {masteredCount > 0 && (
          <PastelBadge color="mint">{masteredCount}개 완벽 마스터</PastelBadge>
        )}
        {needsWorkCount > 0 && (
          <PastelBadge color="yellow">{needsWorkCount}개 내일 다시 연습해요</PastelBadge>
        )}
      </div>

      {/* 부모 코칭 카드 */}
      <div className="w-full max-w-md text-left mb-8">
        <p className="text-sm font-black text-ink mb-3 text-center">
          오늘 일상에서도 연습해보세요
        </p>
        {loadingCards ? (
          <div className="flex justify-center gap-1.5 py-4">
            {[0,1,2].map((i) => (
              <div key={i} className="w-2 h-2 rounded-full bg-apricot animate-pulse" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
        ) : cards.map((card) => (
          <div key={card.context} className="mb-3 bg-surface-raised rounded-[var(--radius-lg)] px-4 py-3 border border-line">
            <p className="text-sm font-black text-ink mb-2">{card.context}</p>
            <ul className="space-y-1.5">
              {card.phrases.map((ph, i) => (
                <li key={i} className="text-xs text-ink-muted leading-relaxed flex gap-1.5">
                  <span className="text-apricot-strong flex-shrink-0">•</span>
                  {ph}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <Link href="/dashboard">
        <BubbleButton variant="peach" size="xl">
          <House className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          홈으로 가기
        </BubbleButton>
      </Link>
    </div>
  );
}

// ─── 청각 폭격 컴포넌트 ────────────────────────────────────────────────────────
function AuditoryBombardment({
  words,
  wordInfos,
  onDone,
}: {
  words: string[];
  wordInfos: Record<string, { imageSlug?: string }>;
  onDone: () => void;
}) {
  const BOMBARDMENT_ROUNDS = 2; // 청각 폭격은 반복 노출이 핵심 (§5)
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [round, setRound] = useState(1);
  const [done, setDone] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [speechWorked, setSpeechWorked] = useState<boolean | null>(null);
  const cancelRef = useRef<AbortController | null>(null);
  const { play, stop } = useTTS();

  const startPlaying = useCallback(async () => {
    if (isPlaying || words.length === 0) return;
    setHasStarted(true);
    setIsPlaying(true);
    setDone(false);
    setActiveIdx(null);

    const controller = new AbortController();
    cancelRef.current = controller;
    let anyWorked = false;

    // 전체 단어를 2회전 반복 재생 (아이는 따라 말하지 않고 듣기만)
    outer: for (let r = 1; r <= BOMBARDMENT_ROUNDS; r++) {
      setRound(r);
      for (let i = 0; i < words.length; i++) {
        if (controller.signal.aborted) break outer;
        setActiveIdx(i);
        try {
          await play(words[i], { signal: controller.signal });
          anyWorked = true;
        } catch (err) {
          if ((err as any)?.name === "AbortError") break outer;
        }
        if (controller.signal.aborted) break outer;
        await new Promise((r) => setTimeout(r, 900));
      }
    }
    if (!controller.signal.aborted) {
      setActiveIdx(null);
      setSpeechWorked(anyWorked);
      setDone(true);
    }
    setIsPlaying(false);
  }, [isPlaying, words, play]);

  useEffect(() => {
    return () => {
      cancelRef.current?.abort();
      stop();
    };
  }, [stop]);

  const activeWord = activeIdx !== null ? words[activeIdx] : null;
  const activeSlug = activeWord ? (wordInfos[activeWord]?.imageSlug ?? null) : null;

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-4 py-10 -mb-28 md:-mb-10 bg-surface">
      {/* 헤더: 제목+안내를 한 묶음으로 */}
      <div className="flex items-center justify-center gap-3">
        <div className="text-center">
          <h2 className="text-xl font-black text-ink leading-tight">먼저 귀로 담아요</h2>
          <p className="text-xs text-ink-muted">
            따라 말하지 말고 <b className="text-apricot-strong">듣기만</b> 해요
            {isPlaying && ` · ${round}/${BOMBARDMENT_ROUNDS}회전`}
          </p>
        </div>
      </div>

      {/* 단어 이미지 — 재생 중에만 표시 (빈 플레이스홀더 제거) */}
      {isPlaying && (
        <div className="flex items-center justify-center w-[160px] h-[160px]">
          {activeSlug ? (
            <WordImage
              key={activeWord}
              word={activeWord!}
              imageSlug={activeSlug}
              size="xl"
              className="word-img-swap"
            />
          ) : (
            <div className="w-full h-full rounded-[var(--radius-lg)] flex items-center justify-center bg-surface-sunken border-2 border-dashed border-line">
              <Volume2 className="w-6 h-6 text-ink-subtle" strokeWidth={1.75} aria-hidden />
            </div>
          )}
        </div>
      )}

      {/* 단어 칩 */}
      <div className="flex flex-wrap justify-center gap-2 max-w-sm">
        {words.map((w, i) => (
          <span
            key={w}
            className={`px-4 py-2 rounded-full text-base font-black transition-all duration-300 ${
              i === activeIdx ? "bg-apricot text-on-apricot scale-[1.15]" : "bg-surface-sunken text-ink-muted"
            }`}
          >
            {w}
          </span>
        ))}
      </div>

      {/* 첫 진입 — 시작 / 넘어가기 버튼 나란히 (자동재생 정책 우회) */}
      {!hasStarted && (
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-3">
            <BubbleButton variant="peach" size="md" onClick={startPlaying}>
              <Play className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              듣기 시작
            </BubbleButton>
            <BubbleButton variant="gray" size="md" onClick={onDone}>
              넘어가기 →
            </BubbleButton>
          </div>
          <p className="text-xs text-ink-subtle">듣기 시작을 누르면 단어를 차례로 들려줘요</p>
        </div>
      )}

      {/* 재생 중 */}
      {hasStarted && isPlaying && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-xs text-ink-subtle animate-pulse">재생 중...</p>
          <BubbleButton variant="gray" size="md" onClick={onDone}>
            건너뛰기 →
          </BubbleButton>
        </div>
      )}

      {/* 재생 완료 */}
      {done && !isPlaying && (
        <div className="flex flex-col items-center gap-3">
          {speechWorked === false && (
            <p className="text-xs text-ink-muted text-center max-w-xs leading-relaxed">
              <Info className="inline w-4 h-4 mr-1 -mt-0.5 align-middle" strokeWidth={1.75} aria-hidden />
              음성이 안 들렸어요. 다시 듣기를 눌러보거나 건너뛰기를 누르세요.
            </p>
          )}
          <div className="flex items-center gap-3">
            <BubbleButton variant="gray" size="lg" onClick={startPlaying}>
              <Volume2 className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              다시 듣기
            </BubbleButton>
            <BubbleButton variant="peach" size="lg" onClick={onDone}>
              연습 시작하기 →
            </BubbleButton>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── 타입 ──────────────────────────────────────────────────────────────────────

interface ErrorWord {
  word: string;
  errorPattern: string;
  trainingTip?: string;
  childPronunciation?: string;
}

interface SimilarWord {
  word: string;
  sourceWord: string;
}

interface Props {
  childId: string;
  childName: string;
  childImage?: string | null;
  mascotLevel: number;
  stage1Words: ErrorWord[];
  stage2Words: SimilarWord[];
  wordInfos: Record<string, { imageSlug?: string; difficulty?: string; ageGroup?: string }>;
  errorPattern?: string;
  routineMode?: boolean;
  difficulty?: Difficulty;
  cycles?: PracticeCycle[];
  initialSavedWords?: string[];
  skipBombardment?: boolean;
  practiceRemaining?: number;
  practiceLimit?: number;
}

type Stage = 1 | 2 | 3;
type DotResult = "good" | "bad" | null;
type MasteryLevel = "mastered" | "medium" | "hard";

interface PracticeItem {
  text: string;
  kind: "word" | "sentence";
  badge?: string;
  trainingTip?: string;
  similarTo?: string;
  childPron?: string;
  scheduleId?: string;
  /** 세션 첫머리 성공경험용 워밍업 카드 (쉬운 같은-음소 단어) */
  isWarmup?: boolean;
}

interface CycleItem extends PracticeItem {
  cycleIdx: number;
  cycleEnd: boolean;
}

function buildCycleItems(
  cycles: PracticeCycle[],
  wordInfos?: Record<string, { difficulty?: string }>,
): CycleItem[] {
  const items: CycleItem[] = [];
  cycles.forEach((cycle, ci) => {
    const cycleItems: CycleItem[] = [];

    // 🌱 성공 우선(§4-1): 첫 사이클은 "쉬운 같은-음소 유사단어"를 워밍업으로 먼저 제시하고
    //    가장 어려운 오답단어를 그 뒤로 미룬다. 초반 실패 연속으로 인한 좌절·이탈 방지.
    //    (2~3번째 사이클부터는 이미 몸이 풀린 상태이므로 기존 순서 유지)
    const easyLead =
      ci === 0 && wordInfos
        ? cycle.similarWords.find((s) => wordInfos[s.word]?.difficulty === "easy")
        : undefined;
    if (easyLead) {
      cycleItems.push({
        text: easyLead.word,
        kind: "word",
        similarTo: easyLead.sourceWord,
        isWarmup: true,
        cycleIdx: ci,
        cycleEnd: false,
      });
    }

    if (cycle.mainWord) {
      cycleItems.push({
        text: cycle.mainWord.word,
        kind: "word",
        badge: cycle.mainWord.errorPattern,
        trainingTip: cycle.mainWord.trainingTip,
        childPron: cycle.mainWord.childPronunciation,
        cycleIdx: ci,
        cycleEnd: false,
      });
    }
    cycle.similarWords.forEach((s) => {
      if (easyLead && s.word === easyLead.word) return; // 워밍업으로 이미 앞세운 단어 중복 방지
      cycleItems.push({
        text: s.word,
        kind: "word",
        similarTo: s.sourceWord,
        cycleIdx: ci,
        cycleEnd: false,
      });
    });
    if (cycle.sentence) {
      cycleItems.push({ text: cycle.sentence, kind: "sentence", cycleIdx: ci, cycleEnd: true });
    } else if (cycleItems.length > 0) {
      cycleItems[cycleItems.length - 1].cycleEnd = true;
    }
    items.push(...cycleItems);
  });
  return items;
}

const MAX_DOTS = 5;

const STAGE_META: Record<string, { label: string; desc: string; color: string; bg: string }> = {
  1: { label: "1단계 · 오답 단어", desc: "틀렸던 단어부터 다시 연습해요", color: "var(--apricot-strong)", bg: "var(--apricot-soft)" },
  2: { label: "2단계 · 유사 패턴 단어", desc: "같은 소리가 들어간 단어들이에요", color: "var(--sky-strong)", bg: "var(--sky-soft)" },
  3: { label: "3단계 · 문장으로 확장", desc: "연습한 단어가 들어간 짧은 문장이에요", color: "var(--leaf)", bg: "var(--leaf-soft)" },
};

const CYCLE_META = {
  word: { label: "발음연습", color: "var(--apricot-strong)", bg: "var(--apricot-soft)" },
  sentence: { label: "문장연습", color: "var(--leaf)", bg: "var(--leaf-soft)" },
};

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
    <div className="flex items-center gap-2 mt-2.5">
      {slots.map((result, i) => {
        const isGood = result === "good";
        const isBad = result === "bad";
        const isEmpty = result === null;
        const isLatest = !isEmpty && slots.findLastIndex((s) => s !== null) === i;

        return (
          <div
            key={i}
            className={`w-[22px] h-[22px] rounded-full transition-all duration-300 flex items-center justify-center ${
              isGood ? "bg-leaf text-white" : isBad ? "bg-apricot text-on-apricot" : "bg-surface-sunken border-2 border-line text-ink-subtle"
            }`}
            style={{ transform: isLatest ? "scale(1.3)" : "scale(1)" }}
          >
            <span className="text-xs font-extrabold leading-none">
              {i + 1}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function PracticeClient({
  childId,
  childName,
  childImage,
  mascotLevel,
  stage1Words,
  stage2Words,
  wordInfos,
  errorPattern,
  routineMode,
  difficulty,
  cycles,
  initialSavedWords,
  skipBombardment,
  practiceRemaining,
  practiceLimit,
}: Props) {
  const isCycleMode = !!(cycles && cycles.length > 0);
  const startStage: Stage = 1;
  const [stage, setStage] = useState<Stage>(startStage);

  const makeItems = useCallback((s: Stage): PracticeItem[] => {
    if (s === 1) return stage1Words.map((e) => ({
      text: e.word, kind: "word" as const, badge: e.errorPattern,
      trainingTip: e.trainingTip, childPron: e.childPronunciation,
    }));
    if (s === 2) return stage2Words.map((w) => ({ text: w.word, kind: "word" as const, similarTo: w.sourceWord }));
    return [];
  }, [stage1Words, stage2Words]);

  const cycleItems = useMemo<CycleItem[]>(() => {
    if (!isCycleMode || !cycles) return [];
    return buildCycleItems(cycles, wordInfos);
  }, [isCycleMode, cycles, wordInfos]);

  const [items, setItems] = useState<PracticeItem[]>(() => isCycleMode ? cycleItems : makeItems(startStage));
  const [stage3Loading, setStage3Loading] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dotSlots, setDotSlots] = useState<DotResult[][]>(() => {
    const len = isCycleMode ? cycleItems.length : Math.max(makeItems(startStage).length, 1);
    return Array.from({ length: Math.max(len, 1) }, () => Array(MAX_DOTS).fill(null));
  });

  const [autoSavedItems, setAutoSavedItems] = useState<Map<string, MasteryLevel>>(new Map());
  const [savedWords, setSavedWords] = useState<Set<string>>(() => new Set(initialSavedWords ?? []));
  const [savingWord, setSavingWord] = useState<string | null>(null);
  const [confetti, setConfetti] = useState(false);
  const [allDone, setAllDone] = useState(false);
  const [showTongue, setShowTongue] = useState(false);
  const [totalReps, setTotalReps] = useState(0);
  const REP_TARGET = 50;

  const [phase, setPhase] = useState<"bombardment" | "practice">(
    !skipBombardment && (isCycleMode ? cycleItems.length > 0 : stage1Words.length > 0)
      ? "bombardment" : "practice"
  );

  // 청각 폭격(§5): 목표 음소 단어를 넉넉히(최대 12개) 모아 반복 노출.
  //   기존 6개·1회전은 기법 효과를 내기엔 노출량이 부족했음. 같은-음소 단어(오답+유사)를
  //   중복 제거해 12개까지 확보 → 컴포넌트에서 2회전 재생.
  const bombardmentWords = useMemo(() => {
    const raw = isCycleMode && cycles
      ? (cycles.flatMap((c) => [c.mainWord?.word, ...c.similarWords.map((s) => s.word)]).filter(Boolean) as string[])
      : [...stage1Words.map((e) => e.word), ...stage2Words.map((w) => w.word)];
    return [...new Set(raw)].slice(0, 12);
  }, [isCycleMode, cycles, stage1Words, stage2Words]);

  const [prefetchedS3, setPrefetchedS3] = useState<string[] | null>(null);
  const prefetchInFlightRef = useRef(false);
  const [showSentenceReview, setShowSentenceReview] = useState(false);
  const [allSentences, setAllSentences] = useState<string[]>([]);

  const [showInterstitial, setShowInterstitial] = useState(false);
  const [gameType, setGameType] = useState<"listen" | "shadow" | "puzzle" | "discrim">("listen");
  const interstitialCountRef = useRef(0);
  const nextIndexAfterGameRef = useRef<number | null>(null);

  // 청지각 변별 게임(§4-3)용 최소대립 쌍: 오답단어(정발음 vs 오발음 + 그림)
  const discrimPool = useMemo<DiscrimPair[]>(() => {
    const seen = new Set<string>();
    const out: DiscrimPair[] = [];
    const collect = (word?: string | null, childPron?: string | null) => {
      if (!word || !childPron || childPron === word || seen.has(word)) return;
      // 그림 없는 단어는 제외 — 글을 모르는 아이는 그림 없이 "맞는 소리"를 고를 수 없음
      const imageSlug = wordInfos[word]?.imageSlug;
      if (!imageSlug) return;
      seen.add(word);
      out.push({ word, childPron, imageSlug });
    };
    if (isCycleMode && cycles) {
      for (const c of cycles) collect(c.mainWord?.word, c.mainWord?.childPronunciation);
    } else {
      for (const e of stage1Words) collect(e.word, e.childPronunciation);
    }
    return out;
  }, [isCycleMode, cycles, stage1Words, wordInfos]);

  // 사용 가능한 미니게임 목록 — 변별 쌍이 있으면 discrim을 포함해 로테이션
  const availableGames = useMemo(
    () => (discrimPool.length > 0
      ? (["discrim", "listen", "shadow", "puzzle"] as const)
      : (["listen", "shadow", "puzzle"] as const)),
    [discrimPool.length],
  );

  const currentCycleIdx = isCycleMode
    ? (items[currentIndex] as CycleItem | undefined)?.cycleIdx ?? 0 : 0;

  const gamePool = useMemo<PickCard[]>(() => {
    const seen = new Set<string>();
    const out: PickCard[] = [];
    if (isCycleMode) {
      const cycleWordItems = (items as CycleItem[]).filter(
        (it) => it.cycleIdx === currentCycleIdx && it.kind === "word"
      );
      for (const it of cycleWordItems) {
        const info = wordInfos[it.text];
        if (info?.imageSlug && !seen.has(it.text)) { seen.add(it.text); out.push({ word: it.text, imageSlug: info.imageSlug }); }
      }
    } else {
      for (const w of [...stage1Words.map((e) => e.word), ...stage2Words.map((s) => s.word)]) {
        const info = wordInfos[w];
        if (!info?.imageSlug) continue;
        if (!seen.has(w)) { seen.add(w); out.push({ word: w, imageSlug: info.imageSlug }); }
      }
    }
    return out;
  }, [isCycleMode, items, currentCycleIdx, wordInfos, stage1Words, stage2Words]);

  const totalGood = dotSlots.flat().filter((s) => s === "good").length;
  const currentSlots = dotSlots[currentIndex] ?? Array(MAX_DOTS).fill(null);
  const filledCount = currentSlots.filter((s) => s !== null).length;
  const isSlotsFull = filledCount >= MAX_DOTS;
  const currentMastery = isSlotsFull ? getMastery(currentSlots) : null;
  const currentItem = items[currentIndex];

  const tonguePhoneme = currentItem?.kind === "sentence"
    ? null : phonemeFromPattern(currentItem?.badge) ?? phonemeFromPattern(errorPattern);
  const hasTongueDiagram = !!getArticulationSlug(tonguePhoneme);

  const { play: playWord, stop: stopWord } = useTTS();

  useEffect(() => {
    const text = currentItem?.text;
    if (!text || stage3Loading) return;
    if (phase !== "practice") return;
    let cancelled = false;
    const t = setTimeout(() => { if (!cancelled) playWord(text).catch(() => {}); }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
      // 카드 전환: 재생 중 오디오 정지 + 진행 중인 음절 시퀀스("천천히 듣기") 무효화
      // → 이전 카드 소리가 다음 카드로 넘어와 중첩되는 것 방지
      syllableRunRef.current++;
      setSyllablePlaying(false);
      stopWord();
    };
  }, [currentItem?.text, currentItem?.kind, stage3Loading, phase, playWord, stopWord]);

  const handleReplay = useCallback(() => {
    const text = currentItem?.text;
    if (text) playWord(text).catch(() => {});
  }, [currentItem?.text, playWord]);

  // 음절 단위 연습(§4-2): 소리→음절→단어 위계. 단어를 음절로 나눠 천천히 들려준 뒤 이어 말하기.
  const [syllablePlaying, setSyllablePlaying] = useState(false);
  // 진행 중인 음절 시퀀스 무효화 토큰 — 카드 전환 시 증가시켜, 이전 카드의 루프가
  // 다음 카드 위에서 계속 재생되며 소리가 중첩되는 것을 막는다.
  const syllableRunRef = useRef(0);
  const playSyllables = useCallback(async (word: string) => {
    const sylls = Array.from(word).filter((ch) => {
      const c = ch.charCodeAt(0);
      return c >= 0xac00 && c <= 0xd7a3; // 완성형 한글 음절만
    });
    if (sylls.length <= 1) { playWord(word).catch(() => {}); return; }
    const run = ++syllableRunRef.current;
    const alive = () => syllableRunRef.current === run;
    setSyllablePlaying(true);
    try {
      // 음절을 쉼표로 이어 한 번에 합성 ("허, 수, 아, 비") — 음절마다 별도 요청하면
      // 레이트리밋 초과분이 브라우저 내장 음성으로 폴백돼 글자마다 목소리(남/여)가
      // 바뀌고 발음도 이상해지던 문제 해결. 한 요청 = 한 목소리 + 쉼표의 자연스러운 끊김.
      await playWord(sylls.join(", "));
      if (!alive()) return;
      await new Promise((r) => setTimeout(r, 250));
      if (!alive()) return;
      await playWord(word); // 마지막에 전체 단어로 이어 말하기
    } catch { /* TTS 실패 무시 */ }
    finally {
      if (alive()) setSyllablePlaying(false);
    }
  }, [playWord]);

  const { recState, elapsedSec, micError, startRec, stopRec, playRec, resetRec } = useRecorder();
  const recTime = `${String(Math.floor(elapsedSec / 60)).padStart(2, "0")}:${String(elapsedSec % 60).padStart(2, "0")}`;

  useEffect(() => { resetRec(); }, [currentIndex, resetRec]);

  const transitionToStage = useCallback(async (target: Stage) => {
    setCurrentIndex(0);
    setStage(target);
    if (target === 1) {
      const s1 = makeItems(1);
      setItems(s1);
      setDotSlots(Array.from({ length: s1.length }, () => Array(MAX_DOTS).fill(null)));
    } else if (target === 2) {
      const s2 = makeItems(2);
      setItems(s2);
      setDotSlots(Array.from({ length: s2.length }, () => Array(MAX_DOTS).fill(null)));
    } else if (target === 3) {
      if (prefetchedS3 && prefetchedS3.length > 0) {
        const s3Items: PracticeItem[] = prefetchedS3.map((s) => ({ text: s, kind: "sentence" }));
        setItems(s3Items);
        setDotSlots(Array.from({ length: s3Items.length }, () => Array(MAX_DOTS).fill(null)));
        setAllSentences(prefetchedS3);
        return;
      }
      const placeholder: PracticeItem[] = [{ text: "문장 준비 중...", kind: "sentence" }];
      setItems(placeholder);
      setDotSlots([Array(MAX_DOTS).fill(null)]);
      setStage3Loading(true);
      const allWords = [...stage1Words.map((e) => e.word), ...stage2Words.map((w) => w.word)];
      try {
        const res = await fetch("/api/practice-sentences", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ words: allWords, errorPattern }),
        });
        const data = await res.json();
        const s3Items: PracticeItem[] = (data.sentences as string[]).map((s) => ({ text: s, kind: "sentence" }));
        setItems(s3Items);
        setDotSlots(Array.from({ length: s3Items.length }, () => Array(MAX_DOTS).fill(null)));
        setAllSentences(data.sentences as string[]);
      } catch {
        const fallback: PracticeItem[] = allWords.slice(0, 5).map((w) => ({ text: `${josa(w, "을/를")} 말해 봐요!`, kind: "sentence" }));
        setItems(fallback);
        setDotSlots(Array.from({ length: fallback.length }, () => Array(MAX_DOTS).fill(null)));
        setAllSentences(fallback.map((f) => f.text));
      } finally {
        setStage3Loading(false);
      }
    }
  }, [makeItems, stage1Words, stage2Words, errorPattern, prefetchedS3]);

  useEffect(() => {
    if (isCycleMode) return;
    if (prefetchedS3 || prefetchInFlightRef.current) return;
    if (stage1Words.length === 0) return;
    const triggerIdx = Math.max(0, items.length - 2);
    const isStage1Trigger = stage === 1 && currentIndex >= triggerIdx && stage2Words.length === 0;
    const isStage2Trigger = stage === 2 && currentIndex >= triggerIdx;
    if (!isStage1Trigger && !isStage2Trigger) return;
    prefetchInFlightRef.current = true;
    const allWords = [...stage1Words.map((e) => e.word), ...stage2Words.map((w) => w.word)];
    postJson<{ sentences?: string[] }>("/api/practice-sentences", { words: allWords, errorPattern })
      .then((data) => { if (Array.isArray(data?.sentences) && data.sentences.length > 0) setPrefetchedS3(data.sentences); })
      .finally(() => { prefetchInFlightRef.current = false; });
  }, [isCycleMode, stage, currentIndex, items.length, prefetchedS3, stage1Words, stage2Words, errorPattern]);

  const fillDot = useCallback((result: "good" | "bad") => {
    if (isSlotsFull) return;
    setTotalReps((n) => n + 1);
    setDotSlots((prev) => {
      const next = prev.map((row) => [...row]);
      const slots = next[currentIndex];
      const emptyIdx = slots.findIndex((s) => s === null);
      if (emptyIdx === -1) return prev;
      slots[emptyIdx] = result;
      const filled = slots.filter((s) => s !== null).length;
      if (filled === MAX_DOTS && result === "good" && slots.every((s) => s === "good")) {
        setConfetti(true);
        setTimeout(() => setConfetti(false), 2000);
      }
      return next;
    });
  }, [currentIndex, isSlotsFull]);

  const recordWord = usePracticeRecorder(childId);

  useEffect(() => {
    if (!isSlotsFull || !currentItem) return;
    const goodCount = currentSlots.filter((s) => s === "good").length;
    if (currentItem.kind !== "sentence") recordWord(currentItem.text, goodCount >= 3);
    if (currentItem.scheduleId) {
      const quality = toQuality(goodCount);
      fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduleId: currentItem.scheduleId, quality }) }).catch(() => {});
      return;
    }
    if (currentItem.kind === "sentence") return;
    if (autoSavedItems.has(currentItem.text)) return;
    setAutoSavedItems((prev) => new Map(prev).set(currentItem.text, getMastery(currentSlots)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSlotsFull]);

  const toggleSaveWord = useCallback(() => {
    const item = items[currentIndex] as CycleItem | undefined;
    if (!item || item.kind === "sentence") return;
    const word = item.text;
    if (savingWord === word) return;
    const alreadySaved = savedWords.has(word);
    setSavingWord(word);
    if (alreadySaved) {
      fetch(`/api/saved-words?word=${encodeURIComponent(word)}&childId=${encodeURIComponent(childId)}`, { method: "DELETE" })
        .then((r) => { if (!r.ok) throw new Error(); setSavedWords((prev) => { const next = new Set(prev); next.delete(word); return next; }); })
        .catch(() => {}).finally(() => setSavingWord(null));
    } else {
      const mastery = getMastery(currentSlots);
      fetch("/api/saved-words", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ childId, word, targetPhoneme: item.badge ?? errorPattern ?? "연습",
          difficulty: mastery === "mastered" ? "easy" : mastery === "medium" ? "medium" : "hard" }) })
        .then((r) => { if (!r.ok) throw new Error(); setSavedWords((prev) => new Set(prev).add(word)); })
        .catch(() => {}).finally(() => setSavingWord(null));
    }
  }, [items, currentIndex, savedWords, savingWord, childId, errorPattern, currentSlots]);

  const proceedToNextStage = useCallback(() => {
    if (stage === 1 && stage2Words.length > 0) { transitionToStage(2); }
    else if (stage === 1 || stage === 2) { transitionToStage(3); }
    else { setShowSentenceReview(true); }
  }, [stage, stage2Words.length, transitionToStage]);

  const proceedAfterGame = useCallback(() => {
    setShowInterstitial(false);
    if (isCycleMode) {
      const nextIdx = nextIndexAfterGameRef.current;
      if (nextIdx !== null && nextIdx < items.length) { setCurrentIndex(nextIdx); nextIndexAfterGameRef.current = null; }
      else { setAllDone(true); }
    } else { proceedToNextStage(); }
  }, [isCycleMode, items.length, proceedToNextStage]);

  const handleNext = useCallback(() => {
    if (isCycleMode) {
      const ci = (items[currentIndex] as CycleItem | undefined);
      if (ci?.cycleEnd && currentIndex + 1 < items.length) {
        if (gamePool.length >= 2) {
          const idx = interstitialCountRef.current++;
          setGameType(availableGames[idx % availableGames.length]);
          nextIndexAfterGameRef.current = currentIndex + 1;
          setShowInterstitial(true);
        } else { setCurrentIndex(currentIndex + 1); }
        return;
      }
      if (currentIndex + 1 >= items.length) {
        if (ci?.cycleEnd && gamePool.length >= 2) {
          const idx = interstitialCountRef.current++;
          setGameType(availableGames[idx % availableGames.length]);
          nextIndexAfterGameRef.current = null;
          setShowInterstitial(true);
        } else { setAllDone(true); }
        return;
      }
      setCurrentIndex((i) => i + 1);
      return;
    }
    if (currentIndex + 1 < items.length) { setCurrentIndex((i) => i + 1); return; }
    if (stage === 3) { setShowSentenceReview(true); return; }
    if (gamePool.length >= 2) {
      const idx = interstitialCountRef.current++;
      setGameType(availableGames[idx % availableGames.length]);
      setShowInterstitial(true);
    } else { proceedToNextStage(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCycleMode, currentIndex, items, stage, gamePool.length, proceedToNextStage]);

  useEffect(() => {
    if (!isSlotsFull) return;
    const timer = setTimeout(() => { handleNext(); }, 2500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSlotsFull, currentIndex]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) { setCurrentIndex((i) => i - 1); return; }
    if (isCycleMode) return;
    let prevStage: Stage | null = null;
    if (stage === 3) { prevStage = stage2Words.length > 0 ? 2 : 1; }
    else if (stage === 2) { prevStage = 1; }
    if (prevStage === null) return;
    const prevItems = makeItems(prevStage);
    setStage(prevStage);
    setItems(prevItems);
    setDotSlots((prev) => {
      if (prev.length === prevItems.length) return prev;
      return Array.from({ length: Math.max(prevItems.length, 1) }, () => Array(MAX_DOTS).fill(null));
    });
    setCurrentIndex(prevItems.length - 1);
  }, [currentIndex, isCycleMode, stage, stage2Words, makeItems]);

  if (practiceRemaining === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6 -mb-28 md:-mb-10 bg-surface">
        <div className="mb-5"><SoriMascot size={72} /></div>
        <h2 className="text-2xl font-black text-ink mb-2">이번 달 연습을 모두 사용했어요</h2>
        <p className="text-ink-muted mb-2 leading-relaxed">무료 회원은 매월 {practiceLimit ?? 10}회까지<br />발음연습을 이용할 수 있어요.</p>
        <p className="text-sm text-ink-muted mb-8">다음 달 1일에 자동으로 초기화돼요.</p>
        <Link href="/subscribe"><BubbleButton variant="peach" size="lg">프리미엄으로 무제한 연습하기 →</BubbleButton></Link>
        <Link href="/dashboard" className="mt-3 text-sm text-ink-muted underline underline-offset-2">홈으로 돌아가기</Link>
      </div>
    );
  }

  const isEmpty = isCycleMode ? cycleItems.length === 0 : stage1Words.length === 0;
  if (isEmpty) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6 -mb-28 md:-mb-10 bg-surface">
        <div className="mb-5"><SoriMascot size={72} /></div>
        <h2 className="text-2xl font-black text-ink mb-2">연습 단어가 없어요</h2>
        <p className="text-ink-muted mb-6 leading-relaxed">발음 분석에서 발음을 먼저 입력하면<br />AI가 단계별 연습을 만들어드려요.</p>
        <Link href="/dashboard/answer-note"><BubbleButton variant="peach" size="lg">발음 분석 작성하기 →</BubbleButton></Link>
      </div>
    );
  }

  if (showSentenceReview) {
    return (
      <div className="flex-1 flex flex-col items-center px-5 pt-8 pb-28 md:pb-10 -mb-28 md:-mb-10 bg-surface">
        <div className="max-w-lg w-full mx-auto flex-1 flex flex-col">
          <div className="text-center mb-6">
            <div className="mb-3"><SoriMascot size={72} /></div>
            <h2 className="text-2xl font-black text-ink mb-1">모두 완료했어요!</h2>
            <p className="text-sm text-ink-muted">지금까지 연습한 문장이에요. 한 번 더 천천히 읽어볼까요?</p>
          </div>
          <div className="flex-1 space-y-3 mb-6">
            {allSentences.map((s, i) => (
              <div key={`${i}-${s}`} className="bg-surface-raised rounded-[var(--radius-lg)] px-5 py-4 border border-line flex items-start gap-3">
                <span className="flex-shrink-0 w-7 h-7 rounded-full bg-apricot-soft text-ink font-black text-sm flex items-center justify-center">{i + 1}</span>
                <p className="flex-1 text-lg font-bold text-ink leading-relaxed pt-0.5">{s}</p>
              </div>
            ))}
          </div>
          <BubbleButton variant="peach" size="xl" onClick={() => { setShowSentenceReview(false); setAllDone(true); }} className="w-full">
            연습 마치기
          </BubbleButton>
        </div>
      </div>
    );
  }

  const tongueModal = showTongue && tonguePhoneme ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6 bg-ink/45" onClick={() => setShowTongue(false)}>
      <div className="bg-surface-raised rounded-[var(--radius-xl)] p-6 w-full max-w-xs shadow-[var(--shadow-float)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <p className="text-base font-black text-ink">혀 위치</p>
          <button onClick={() => setShowTongue(false)} aria-label="닫기" className="w-8 h-8 flex items-center justify-center rounded-[var(--radius-md)] bg-surface-sunken hover:bg-apricot-soft text-ink-muted transition-colors">
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        <ArticulationDiagram phoneme={tonguePhoneme} size="lg" className="w-full" />
      </div>
    </div>
  ) : null;

  if (allDone) {
    const masteredCount = [...autoSavedItems.values()].filter((v) => v === "mastered").length;
    const needsWorkCount = [...autoSavedItems.values()].filter((v) => v === "hard").length;
    const practiceWords = isCycleMode && cycles
      ? cycles.flatMap((c) => [c.mainWord?.word, ...c.similarWords.map((s) => s.word)]).filter(Boolean) as string[]
      : [...stage1Words.map((e) => e.word), ...stage2Words.map((w) => w.word)];
    return (
      <CompletionScreen childName={childName} totalReps={totalReps} repTarget={REP_TARGET} totalGood={totalGood}
        masteredCount={masteredCount} needsWorkCount={needsWorkCount} practiceWords={practiceWords}
        errorPattern={errorPattern} childId={childId} routineMode={routineMode} />
    );
  }

  if (phase === "bombardment") {
    return (
      <AuditoryBombardment words={bombardmentWords} wordInfos={wordInfos} onDone={() => setPhase("practice")} />
    );
  }

  if (showInterstitial) {
    if (gameType === "discrim") return <SoundDiscriminationGame pairs={discrimPool} onDone={proceedAfterGame} />;
    if (gameType === "shadow") return <ShadowMatchGame pool={gamePool} onDone={proceedAfterGame} />;
    if (gameType === "puzzle") return <PuzzleGame pool={gamePool} onDone={proceedAfterGame} />;
    return <ListenPickGame pool={gamePool} onDone={proceedAfterGame} />;
  }

  const masteryInfo = currentMastery ? getMasteryLabel(currentMastery) : null;
  const cycleMeta = isCycleMode ? (currentItem?.kind === "sentence" ? CYCLE_META.sentence : CYCLE_META.word) : null;
  const meta = STAGE_META[String(stage)];
  const stageSteps = isCycleMode ? [] : (
    [{ key: 1 as Stage, show: stage1Words.length > 0 }, { key: 2 as Stage, show: stage2Words.length > 0 }, { key: 3 as Stage, show: true }] as { key: Stage; show: boolean }[]
  ).filter((s) => s.show);
  const stageIdx = stageSteps.findIndex((s) => s.key === stage);

  return (
    <div className="flex-1 flex flex-col -mb-28 md:-mb-10 pb-28 md:pb-10 bg-surface">
      {tongueModal}
      <ConfettiEffect trigger={confetti} />

      {/* 진행 표시 바 */}
      <div className="max-w-lg mx-auto w-full px-5 py-2">
        <div className="flex items-center justify-between mb-1.5">
          {isCycleMode ? (
            <div className="flex items-center gap-2">
              {cycles!.map((_, ci) => (
                <div key={ci}
                  className={`rounded-full transition-all duration-300 flex items-center justify-center text-xs font-black ${
                    ci < currentCycleIdx ? "bg-leaf text-white" : ci === currentCycleIdx ? "bg-apricot text-on-apricot" : "bg-surface-sunken text-ink-subtle"
                  }`}
                  style={{ width: ci === currentCycleIdx ? 28 : 20, height: ci === currentCycleIdx ? 28 : 20 }}>
                  {ci < currentCycleIdx ? <Check className="w-3.5 h-3.5" strokeWidth={1.75} aria-label="완료" /> : ci + 1}
                </div>
              ))}
            </div>
          ) : (
            <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ backgroundColor: meta.bg, color: meta.color }}>
              {meta.label}
            </span>
          )}
          <span className="text-xs text-ink-muted font-semibold">
            {difficulty && <span className="mr-2 text-ink-muted">난이도 {DIFFICULTY_LABEL[difficulty]}</span>}
            {currentIndex + 1} / {items.length}
          </span>
        </div>
        <div className="h-2 bg-surface-sunken rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-500 bg-apricot"
            style={{ width: `${((currentIndex + 1) / items.length) * 100}%` }} />
        </div>
      </div>

      {/* 비-사이클 모드: 스텝 인디케이터 */}
      {!isCycleMode && (
        <div className="max-w-lg mx-auto w-full flex justify-center gap-2 mb-1">
          {stageSteps.map((s, i) => {
            const isPast = i < stageIdx;
            const isCurrent = i === stageIdx;
            return (
              <div key={String(s.key)} className="flex items-center gap-1">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  isCurrent ? "bg-apricot text-on-apricot" : isPast ? "bg-leaf text-white" : "bg-surface-sunken text-ink-subtle"
                }`}>
                  {isPast ? <Check className="w-4 h-4" strokeWidth={1.75} aria-label="완료" /> : i + 1}
                </div>
                {i < stageSteps.length - 1 && <div className={`w-6 h-0.5 rounded ${isPast ? "bg-leaf" : "bg-line"}`} />}
              </div>
            );
          })}
        </div>
      )}

      {/* 메인 영역 — 모바일: 상단 정렬 / 데스크탑: 중앙 정렬 */}
      <div className="flex-1 flex flex-col items-center justify-start md:justify-center gap-2 pt-2 md:pt-0 pb-4">
        <div className="max-w-lg mx-auto w-full flex flex-col items-center gap-2 px-5 md:px-6">

          <div className="w-full">
            {/* 카드 밖 상단 — 혀(좌) / 녹음+저장(우) */}
            <div className="flex items-center justify-between px-1 mb-2.5 z-10">
              <div>
                {hasTongueDiagram && !stage3Loading ? (
                  <button onClick={() => setShowTongue(true)}
                    className="h-9 px-3 flex items-center justify-center rounded-[var(--radius-md)] bg-surface-raised border border-line-strong text-ink transition-all active:scale-[0.98] hover:bg-surface-sunken" title="혀 위치 보기">
                    <span className="text-xs font-bold leading-none">혀 위치</span>
                  </button>
                ) : <span />}
              </div>

              <div className="flex items-center gap-1.5">
                {!stage3Loading && (
                  <>
                    {recState === "idle" && (
                      <button onClick={startRec} className="flex items-center gap-1 h-11 px-3 rounded-[var(--radius-md)] border transition-all active:scale-[0.98] bg-surface-raised hover:bg-surface-sunken border-line-strong text-ink">
                        <Mic className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                        <span className="text-xs font-bold leading-none">녹음</span>
                      </button>
                    )}
                    {recState === "recording" && (
                      <button onClick={stopRec} aria-label="녹음 중지" className="flex items-center gap-2 h-11 px-3 rounded-[var(--radius-md)] border transition-all active:scale-[0.98] bg-danger-soft border-danger text-danger">
                        <span className="relative flex w-3 h-3" aria-hidden>
                          <span className="absolute inset-0 rounded-full bg-danger opacity-60 animate-ping" />
                          <span className="relative w-3 h-3 rounded-full bg-danger" />
                        </span>
                        <span className="text-sm font-bold leading-none tabular-nums" aria-live="off">{recTime}</span>
                        <Square className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                        <span className="text-xs font-bold leading-none">중지</span>
                      </button>
                    )}
                    {recState === "recorded" && (
                      <>
                        <button onClick={playRec} className="flex items-center gap-1 h-11 px-3 rounded-[var(--radius-md)] border transition-all active:scale-[0.98] bg-surface-raised hover:bg-surface-sunken border-line-strong text-ink">
                          <Play className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                          <span className="text-xs font-bold leading-none">듣기</span>
                        </button>
                        <button onClick={resetRec} aria-label="다시 녹음" className="w-11 h-11 flex items-center justify-center rounded-[var(--radius-md)] bg-surface-raised border border-line-strong text-ink-muted transition-all active:scale-[0.98] hover:bg-surface-sunken" title="다시 녹음">
                          <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                        </button>
                      </>
                    )}
                  </>
                )}
                {currentItem && currentItem.kind !== "sentence" && !stage3Loading && (
                  <button onClick={toggleSaveWord} disabled={savingWord === currentItem.text}
                    className={`flex items-center gap-1 h-9 px-3 rounded-[var(--radius-md)] border transition-all active:scale-[0.98] disabled:opacity-60 ${
                      savedWords.has(currentItem.text) ? "bg-apricot border-apricot text-on-apricot" : "bg-surface-raised hover:bg-surface-sunken border-line-strong text-ink"
                    }`} title={savedWords.has(currentItem.text) ? "저장됨 — 누르면 해제" : "단어장에 저장"}>
                    {savedWords.has(currentItem.text)
                      ? <BookmarkCheck className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                      : <Bookmark className="w-5 h-5" strokeWidth={1.75} aria-hidden />}
                    <span className="text-xs font-bold leading-none">{savedWords.has(currentItem.text) ? "저장됨" : "저장"}</span>
                  </button>
                )}
              </div>
            </div>
            {!stage3Loading && recState === "recording" && (
              <p className="flex items-center justify-end gap-1.5 px-1 -mt-1 mb-2.5 text-xs font-bold text-danger" role="status">
                녹음 중이에요 · 중지하려면 한 번 더 누르세요
              </p>
            )}
            {!stage3Loading && recState === "idle" && micError && (
              <p className="px-1 -mt-1 mb-2.5 text-xs font-semibold text-danger text-right" role="alert">{micError}</p>
            )}

            {/* 연습 카드 */}
            <div className="relative w-full bg-surface-raised rounded-[var(--radius-lg)] border border-line text-center">
              {/* 🌱 워밍업 카드: 쉬운 소리부터 가볍게 시작 (성공경험 우선) */}
              {currentItem?.isWarmup && (
                <span className="inline-block text-xs font-bold px-3 py-1 rounded-full mt-4 mb-1 bg-leaf-soft text-leaf">
                  워밍업 · 쉬운 소리부터
                </span>
              )}
              {currentItem?.similarTo && !currentItem?.isWarmup && (
                <span className="block text-xs font-semibold text-ink-muted pt-4 pb-1">
                  <span className="text-apricot-strong">{currentItem.similarTo}</span>와 유사
                </span>
              )}
              {currentItem?.badge && (
                <span className="inline-block text-xs font-bold px-3 py-1 rounded-full mt-4 mb-1"
                  style={{ backgroundColor: isCycleMode ? cycleMeta!.bg : meta.bg, color: isCycleMode ? cycleMeta!.color : meta.color }}>
                  {stripEnglishParens(currentItem.badge)}
                </span>
              )}

              {/* 단어 표시 영역 */}
              <div className="flex items-center justify-center gap-1 px-2 py-5 md:py-6">
                <button onClick={handlePrev} disabled={currentIndex === 0 && (isCycleMode || stage === startStage)} aria-label="이전"
                  className="group flex-shrink-0 disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-[0.98]">
                  <span className="w-10 h-10 rounded-[var(--radius-md)] bg-surface-raised border border-line-strong flex items-center justify-center text-ink-muted group-enabled:group-hover:bg-apricot-soft group-enabled:group-hover:text-apricot-strong transition-colors">
                    <ArrowLeft className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                  </span>
                </button>

                <div className="flex-1 min-w-0 flex items-center justify-center px-1">
                  {(() => {
                    const text = currentItem?.text ?? "";
                    const childPron = currentItem?.childPron ?? "";
                    const maxLen = Math.max(text.length, childPron.length);
                    const compareLeft  = maxLen <= 2 ? "2rem" : maxLen === 3 ? "1.75rem" : maxLen === 4 ? "1.5rem" : "1.125rem";
                    const compareRight = maxLen <= 2 ? "2.5rem" : maxLen === 3 ? "2rem" : maxLen === 4 ? "1.75rem" : "1.375rem";
                    const singleSize = text.length <= 2 ? "4rem" : text.length === 3 ? "3.25rem" : text.length === 4 ? "2.5rem" : "2rem";

                    if (currentItem?.childPron && currentItem?.kind !== "sentence") {
                      return (
                        <div className="flex items-center justify-center gap-2">
                          <div className="text-center min-w-0 flex-shrink-0">
                            <p className="text-xs text-ink-muted mb-0.5">아이 발음</p>
                            <p className="font-bold text-apricot-strong whitespace-nowrap" style={{ fontSize: compareLeft }}>{childPron}</p>
                          </div>
                          <span className="text-xl text-ink-subtle flex-shrink-0">→</span>
                          <div className="text-center min-w-0 flex-shrink-0">
                            <p className="text-xs text-ink-muted mb-0.5">옳은 표현</p>
                            <p className="font-black text-ink whitespace-nowrap" style={{ fontSize: compareRight }}>{text}</p>
                          </div>
                        </div>
                      );
                    }
                    if (stage3Loading) {
                      return (
                        <div className="py-6">
                          <p className="text-base font-bold text-ink">AI가 문장을 만들고 있어요</p>
                          <p className="text-xs text-ink-muted mt-1 animate-pulse">잠시만 기다려주세요...</p>
                        </div>
                      );
                    }
                    const slug = currentItem?.kind === "sentence" ? undefined : wordInfos[text]?.imageSlug;
                    const syllables = currentItem?.kind === "sentence"
                      ? []
                      : Array.from(text).filter((ch) => { const c = ch.charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3; });
                    return (
                      <div className="flex flex-col items-center gap-2">
                        {slug && <WordImage word={text} imageSlug={slug} size="2xl" />}
                        <p className="font-black text-ink tracking-wide leading-snug"
                          style={{ fontSize: currentItem?.kind === "sentence" ? "1.75rem" : singleSize }}>
                          {text}
                        </p>
                        {/* 음절 나눠 연습(§4-2): 2음절 이상 단어에서 소리→음절→단어 위계 지원 */}
                        {syllables.length >= 2 && !stage3Loading && (
                          <div className="flex flex-col items-center gap-1.5 mt-1">
                            <div className="flex items-center gap-1.5">
                              {syllables.map((syl, si) => (
                                <span key={si} className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => playWord(syl).catch(() => {})}
                                    className="px-3 py-1.5 rounded-[var(--radius-md)] bg-apricot-soft border border-apricot text-apricot-strong font-black text-lg transition-all active:scale-[0.98] hover:brightness-95"
                                  >
                                    {syl}
                                  </button>
                                  {si < syllables.length - 1 && <span className="text-ink-subtle text-xs">·</span>}
                                </span>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => playSyllables(text)}
                              disabled={syllablePlaying}
                              className="flex items-center gap-1 text-xs font-bold text-apricot-strong disabled:opacity-50"
                            >
                              <Volume2 className="w-4 h-4" strokeWidth={1.75} aria-hidden />
                              {syllablePlaying ? "천천히 듣는 중…" : "한 글자씩 천천히 듣기"}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <button onClick={handleNext} aria-label="다음" className="group flex-shrink-0 transition-all active:scale-[0.98]">
                  <span className="w-10 h-10 rounded-[var(--radius-md)] bg-surface-raised border border-line-strong flex items-center justify-center text-ink-muted group-hover:bg-apricot-soft group-hover:text-apricot-strong transition-colors">
                    <ArrowRight className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                  </span>
                </button>
              </div>

              {currentItem?.trainingTip && !stage3Loading && currentItem?.kind !== "sentence" && (
                <p className="text-xs text-ink-muted px-6 pb-3 leading-relaxed">
                  <Lightbulb className="inline w-4 h-4 mr-1 -mt-0.5 align-middle" strokeWidth={1.75} aria-hidden />
                  {currentItem.trainingTip}
                </p>
              )}
            </div>
          </div>

          <ResultDots slots={currentSlots} />

          {masteryInfo && (
            <div className={`w-full rounded-[var(--radius-lg)] px-5 py-3 text-center ${masteryInfo.className}`}>
              <p className="font-black flex items-center justify-center gap-1.5">
                {masteryInfo.success && <Check className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden />}
                {masteryInfo.text}
              </p>
              {!currentItem?.scheduleId && currentItem?.kind !== "sentence" && !savedWords.has(currentItem?.text ?? "") && (
                <p className="text-xs mt-1 text-ink-muted">저장 버튼을 누르면 단어장에 보관돼요</p>
              )}
            </div>
          )}

          {!isSlotsFull && (
            <div className="text-center space-y-1">
              <p className="text-xs text-ink-subtle">소리내어 읽으면 부모님이 판단해주세요</p>
              <p className="text-xs text-ink-subtle">아이 발음을 듣고 버튼을 눌러주세요</p>
            </div>
          )}

          {!isSlotsFull && !stage3Loading && (
            <div className="flex gap-3 w-full mt-2">
              <button onClick={() => { fillDot("bad"); if (currentItem?.text && filledCount < MAX_DOTS - 1) playWord(currentItem.text).catch(() => {}); }}
                className="flex-1 py-3 rounded-[var(--radius-md)] font-black text-sm whitespace-nowrap transition-all active:scale-[0.98] inline-flex items-center justify-center gap-1.5 bg-surface-raised border border-line-strong text-ink">
                <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                아직 어려워요
              </button>
              <button onClick={() => { fillDot("good"); if (currentItem?.text && filledCount < MAX_DOTS - 1) playWord(currentItem.text).catch(() => {}); }}
                className="flex-1 py-3 rounded-[var(--radius-md)] font-black text-sm whitespace-nowrap transition-all active:scale-[0.98] inline-flex items-center justify-center gap-1.5 bg-leaf-soft border border-leaf text-leaf">
                <Check className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                잘 됐어요
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
