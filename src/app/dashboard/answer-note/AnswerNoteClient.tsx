"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  CircleAlert,
  Clock,
  Gift,
  Info,
  LoaderCircle,
  Lock,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { validateKoreanWord } from "@/lib/korean-input-validation";
import { stripEnglishParens } from "@/lib/strip-english";
import { ArticulationDiagram } from "@/components/ui/ArticulationDiagram";
import { getArticulationSlug, phonemeFromPattern } from "@/lib/articulation-mapper";

// ─── 타입 ─────────────────────────────────────────────────────────────────────

interface DevelopmentalInfo {
  status: "developing" | "emerging" | "expected" | "unknown";
  expectedAge: string | null;
  badge: string | null;
  message: string | null;
  tone: "calm" | "gentle" | "none";
}

interface LocalResult {
  errorRecordId: string;
  errorCategory: string;
  errorPattern: string;
  developmental?: DevelopmentalInfo;
  localAnalysis: {
    detectedPattern: string;
    confidence: number;
    requiresGemini: boolean;
    parentHint?: string;
    description?: string;
  };
}

interface GeminiResult {
  rootCause: string;
  trainingSteps: string[];
  recommendedWords: string[];
  parentMessage?: string;
  patternName?: string;
}

// 누적 표시용 과거 기록 타입
interface PastRecord {
  id: string;
  targetWord: string;
  childPronunciation: string;
  errorPattern: string;
  errorCategory: string;
  createdAt: Date | string;
  /** 혀 모양 단면도용 목표 음소 (서버에서 추출, 없으면 null) */
  phoneme?: string | null;
  localAnalysis: { confidence: number } | null;
  geminiFeedback: {
    rootCause: string;
    trainingStep1: string;
    trainingStep2: string;
    trainingStep3: string;
    trainingStep4: string;
    recommendedWords: string;
    parentMessage: string;
  } | null;
}

interface Props {
  childId: string;
  childName: string;
  pastRecords: PastRecord[];
  isGuest?: boolean;
  /** 게스트 전용: 이번 달 남은 무료 AI 분석 횟수 */
  guestRemaining?: number;
  /** 게스트 전용: 월간 무료 한도 */
  guestLimit?: number;
  /** 회원 전용: 프리미엄 체험 남은 일수 (체험 중일 때만 전달) */
  trialDaysLeft?: number;
  /** 회원 전용: 이 아이의 실제 분석 기록 총 개수 (목록은 pageLimit건까지만 불러온다) */
  totalRecords?: number;
  /** 회원 전용: 현재 불러온 최대 건수 — "더 보기"가 이 값을 50씩 늘린다 */
  pageLimit?: number;
}

// ─── 카테고리 칩 스타일 ────────────────────────────────────────────────────────
// 디자인 시스템: 색은 의미가 있을 때만(하늘=목표 소리, 살구=아이 소리). 범주 칩은 기본 Chip(무채색).

const CATEGORY_STYLE: Record<string, { bg: string; text: string }> = {
  대치:     { bg: "bg-surface-sunken", text: "text-ink" },
  동화:     { bg: "bg-surface-sunken", text: "text-ink" },
  탈락:     { bg: "bg-surface-sunken", text: "text-ink" },
  첨가:     { bg: "bg-surface-sunken", text: "text-ink" },
  미판정:   { bg: "bg-surface-sunken", text: "text-ink-muted" },
  개별습관: { bg: "bg-surface-sunken", text: "text-ink" },
};
const DEFAULT_STYLE = { bg: "bg-surface-sunken", text: "text-ink-muted" };

// Steps: 번호는 apricot-soft 칸 안의 숫자, 단계 제목만 다르다
const STEP_LABELS = [
  { label: "조음 감각" },
  { label: "소리 느끼기" },
  { label: "연결하기" },
  { label: "일상 적용" },
];

function parsePartialJson(jsonString: string): any {
  let str = jsonString.trim();
  str = str.replace(/^```(?:json)?/, "").replace(/```$/, "").trim();
  if (str.endsWith("}")) {
    try {
      const parsed = JSON.parse(str);
      if (parsed.trainingStep1 !== undefined && !parsed.trainingSteps) {
        parsed.trainingSteps = [
          parsed.trainingStep1 || "",
          parsed.trainingStep2 || "",
          parsed.trainingStep3 || "",
          parsed.trainingStep4 || ""
        ];
      }
      if (!parsed.recommendedWords) parsed.recommendedWords = [];
      return parsed;
    } catch {}
  }
  const extractString = (key: string) => {
    const match = str.match(new RegExp(`"${key}"\\s*:\\s*"([^"]*)`));
    return match ? match[1].replace(/\\n/g, "\n").replace(/\\"/g, '"') : "";
  };
  let words: string[] = [];
  const openArr = str.match(/"recommendedWords"\s*:\s*\[([ \s\S]*)/);
  if (openArr && openArr[1]) {
    const wMatches = [...openArr[1].matchAll(/"([^"]*)/g)];
    words = wMatches.map((m) => m[1]);
  }
  return {
    patternName: extractString("patternName"),
    rootCause: extractString("rootCause"),
    trainingSteps: [
      extractString("trainingStep1"),
      extractString("trainingStep2"),
      extractString("trainingStep3"),
      extractString("trainingStep4"),
    ],
    recommendedWords: words,
    parentMessage: extractString("parentMessage"),
  };
}

// ─── 누적 기록 행 컴포넌트 (체크박스 + 클릭 펼침) ─────────────────────────────

/** 분석 결과 하단 고지 — 결과 화면에는 항상 표시 (의료 서비스가 아님) */
function MedicalNotice() {
  return (
    <p className="flex items-start gap-2 rounded-[var(--radius-md)] bg-surface-sunken px-4 py-3 text-sm text-ink-muted leading-relaxed">
      <Info className="w-5 h-5 mt-0.5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
      <span>
        이 분석은 가정 학습을 돕는 참고 정보이며 <b className="text-ink">의료 서비스가 아니에요</b>.
        발음이 걱정되면 언어재활사 등 전문가와 상담해 주세요.
      </span>
    </p>
  );
}

function RecordRow({
  record,
  isLast,
  isSelected,
  onToggle,
}: {
  record: PastRecord;
  isLast: boolean;
  isSelected: boolean;
  onToggle: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const categoryStyle = CATEGORY_STYLE[record.errorCategory] ?? DEFAULT_STYLE;
  const gemini = record.geminiFeedback;
  const steps = gemini
    ? [gemini.trainingStep1, gemini.trainingStep2, gemini.trainingStep3, gemini.trainingStep4]
    : [];
  let recWords: string[] = [];
  try {
    recWords = gemini?.recommendedWords ? JSON.parse(gemini.recommendedWords) : [];
  } catch {}

  return (
    <div className={!isLast ? "border-b border-line" : ""}>
      {/* 요약 행 */}
      <div
        className="flex items-center gap-3 min-h-12 py-2 px-1 cursor-pointer hover:bg-surface-sunken rounded-[var(--radius-md)] transition-colors"
        onClick={() => setExpanded((v) => !v)}
      >
        {/* 체크박스 */}
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggle(record.id)}
          onClick={(e) => e.stopPropagation()}
          className="w-5 h-5 rounded border-line-strong flex-shrink-0 cursor-pointer accent-apricot-strong"
        />

        {/* 단어 비교: 목표 = sky, 아이 = apricot */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-base font-bold text-sky-strong truncate">{record.targetWord}</span>
          <ArrowRight className="w-4 h-4 text-ink-subtle flex-shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="text-base font-bold text-apricot-strong truncate">{record.childPronunciation}</span>
        </div>

        {/* AI 완료 여부 */}
        {gemini ? (
          <Check className="w-5 h-5 text-leaf flex-shrink-0" strokeWidth={1.75} aria-hidden />
        ) : (
          <Clock className="w-5 h-5 text-ink-subtle flex-shrink-0" strokeWidth={1.75} aria-hidden />
        )}

        {/* 펼치기 화살표 */}
        <ChevronDown
          className={`w-5 h-5 text-ink-subtle flex-shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
          strokeWidth={1.75}
          aria-hidden
        />
      </div>

      {/* 펼친 상세 내용 */}
      {expanded && (
        <div className="mx-1 mb-3 rounded-[var(--radius-md)] bg-surface-sunken px-4 py-3 space-y-3">
          {gemini ? (
            <>
              <div>
                <p className="text-xs font-semibold text-ink-muted mb-1">왜 이런 발음이 나올까요?</p>
                <p className="text-sm text-ink leading-relaxed">{gemini.rootCause}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-ink-muted mb-2">부모님께서 해주시는 훈련법</p>
                {(() => {
                  const ph = record.phoneme ?? phonemeFromPattern(record.errorPattern);
                  return ph && getArticulationSlug(ph) ? (
                    <div className="flex justify-center py-2">
                      <ArticulationDiagram phoneme={ph} size="sm" />
                    </div>
                  ) : null;
                })()}
                <ol className="space-y-2">
                  {steps.filter(Boolean).map((step, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="w-6 h-6 rounded-[var(--radius-sm)] bg-apricot-soft text-apricot-strong text-xs font-extrabold grid place-items-center flex-shrink-0">
                        {i + 1}
                      </span>
                      <p className="text-sm text-ink leading-relaxed">{step}</p>
                    </li>
                  ))}
                </ol>
              </div>
              {recWords.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-ink-muted mb-2">유사 패턴 연습 단어</p>
                  <div className="flex flex-wrap gap-1.5">
                    {recWords.map((word, i) => (
                      <span key={i} className="inline-flex items-center h-7 px-3 bg-surface-raised rounded-full text-xs font-semibold text-ink border border-line">
                        {word}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <MedicalNotice />
            </>
          ) : (
            <p className="text-xs text-ink-muted">AI 처방전이 저장되지 않았어요. 위 입력창에 같은 단어를 다시 입력하면 분석됩니다.</p>
          )}
        </div>
      )}
    </div>
  );
}

// ─── 현재 분석 결과 카드 ──────────────────────────────────────────────────────

function CurrentAnalysisCard({
  targetWord,
  childPronunciation,
  childName,
  localResult,
  geminiLoading,
  geminiResult,
  geminiError,
  fromGlobalCache,
  isGuest,
}: {
  targetWord: string;
  childPronunciation: string;
  childName: string;
  localResult: LocalResult;
  geminiLoading: boolean;
  geminiResult: GeminiResult | null;
  geminiError: string;
  fromGlobalCache: boolean;
  isGuest?: boolean;
}) {
  const categoryStyle = CATEGORY_STYLE[localResult.errorCategory] ?? DEFAULT_STYLE;

  return (
    <div className="space-y-4">
      {/* 오류 유형 카드 — 디자인 시스템 SoundCompare 모양(목표 = sky, 아이 = apricot) */}
      <BubbleCard className="space-y-4">
        {/* 단어 비교 */}
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <div className="rounded-[var(--radius-md)] bg-sky-soft text-sky-strong px-2 py-4 text-center">
              <p className="text-2xl leading-8 font-bold tracking-[-0.01em] break-all">{targetWord}</p>
            </div>
            <p className="mt-2 text-xs font-semibold text-ink-muted text-center">목표</p>
          </div>
          <ArrowRight className="w-6 h-6 mt-8 text-ink-subtle flex-shrink-0" strokeWidth={1.75} aria-hidden />
          <div className="flex-1 min-w-0">
            <div className="rounded-[var(--radius-md)] bg-apricot-soft text-apricot-strong px-2 py-4 text-center">
              <p className="text-2xl leading-8 font-bold tracking-[-0.01em] break-all">{childPronunciation}</p>
            </div>
            <p className="mt-2 text-xs font-semibold text-ink-muted text-center">{childName} 발음</p>
          </div>
        </div>

        <div>
          <span className={`inline-flex items-center h-7 px-3 rounded-full text-xs font-semibold ${categoryStyle.bg} ${categoryStyle.text}`}>
            {localResult.errorCategory}
          </span>
          <p className="mt-3 text-xs font-semibold text-ink-muted">오류 유형</p>
          <p className="text-lg leading-[26px] font-bold text-ink">
            {(geminiResult as any)?.patternName ? (
              stripEnglishParens((geminiResult as any).patternName)
            ) : (
              <>
                {stripEnglishParens(localResult.errorPattern)}
                {geminiLoading && <span className="text-sm font-semibold text-ink-muted ml-2 animate-pulse">(상세 분석중...)</span>}
              </>
            )}
          </p>
        </div>
      </BubbleCard>

      {/* 발달 규준 안내 — 아직 습득 시기가 안 된 소리면 부모 안심시키는 맥락 제공 (Notice) */}
      {localResult.developmental?.message && localResult.developmental.tone !== "none" && (
        <div
          className={`flex items-start gap-3 rounded-[var(--radius-md)] px-4 py-3 ${
            localResult.developmental.tone === "calm" ? "bg-sky-soft" : "bg-surface-sunken"
          }`}
        >
          <Info
            className={`w-5 h-5 flex-shrink-0 ${
              localResult.developmental.tone === "calm" ? "text-sky-strong" : "text-ink-muted"
            }`}
            strokeWidth={1.75}
            aria-hidden
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span
                className={`inline-flex items-center h-7 px-3 rounded-full bg-surface-raised text-xs font-bold ${
                  localResult.developmental.tone === "calm" ? "text-sky-strong" : "text-ink"
                }`}
              >
                {localResult.developmental.badge}
              </span>
              {localResult.developmental.expectedAge && (
                <span className="text-xs text-ink-muted">
                  보통 {localResult.developmental.expectedAge}에 완성돼요
                </span>
              )}
            </div>
            <p className="text-sm leading-relaxed text-ink">
              {localResult.developmental.message}
            </p>
          </div>
        </div>
      )}

      {/* 글로벌 캐시 HIT 배지 */}
      {fromGlobalCache && geminiResult?.rootCause && (
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center h-7 px-3 rounded-full bg-sky-soft text-sky-strong text-xs font-semibold">
            저장된 분석 결과
          </span>
        </div>
      )}

      {/* Gemini 로딩 스켈레톤 - 어떤 필드도 아직 안 왔을 때만 */}
      {geminiLoading && !geminiResult?.rootCause && (geminiResult?.trainingSteps.length ?? 0) === 0 && (
        <BubbleCard>
          <div className="flex items-center gap-3 mb-4">
            <LoaderCircle className="w-6 h-6 text-apricot-strong animate-spin flex-shrink-0" strokeWidth={1.75} aria-hidden />
            <div>
              <p className="font-bold text-ink text-sm">AI 선생님이 처방전을 작성 중이에요</p>
              <p className="text-xs text-ink-muted">원인 분석부터 순서대로 보여드릴게요...</p>
            </div>
          </div>
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex gap-3 items-center">
                <div className="w-8 h-8 rounded-[var(--radius-sm)] bg-surface-sunken animate-pulse flex-shrink-0" />
                <div className="flex-1 h-4 bg-surface-sunken rounded-full animate-pulse" style={{ width: `${70 + i * 5}%` }} />
              </div>
            ))}
          </div>
        </BubbleCard>
      )}

      {/* Gemini 에러 (Notice danger) */}
      {geminiError && !geminiLoading && (
        <div role="alert" className="flex items-start gap-3 rounded-[var(--radius-md)] bg-danger-soft px-4 py-3">
          <CircleAlert className="w-5 h-5 text-danger flex-shrink-0" strokeWidth={1.75} aria-hidden />
          <p className="text-sm text-ink whitespace-pre-line">{geminiError}</p>
        </div>
      )}

      {/* 원인 카드 - rootCause가 있을 때 */}
      {geminiResult?.rootCause && (
        <BubbleCard>
          <h3 className="text-lg leading-[26px] font-bold tracking-[-0.01em] text-ink mb-2">왜 이런 발음이 나올까요?</h3>
          <p className="text-base text-ink leading-relaxed">{geminiResult.rootCause}</p>
        </BubbleCard>
      )}

      {/* 4단계 훈련법 - 단계가 1개 이상 도착했거나 원인이 끝났고 다음을 기다리는 중일 때 */}
      {geminiResult && (geminiResult.trainingSteps.length > 0 || (geminiResult.rootCause && geminiLoading)) && (
        <BubbleCard>
          <h3 className="text-lg leading-[26px] font-bold tracking-[-0.01em] text-ink mb-4">부모님께서 해주시는 훈련법</h3>
          {(() => {
            const ph = phonemeFromPattern(localResult.errorPattern);
            return ph && getArticulationSlug(ph) ? (
              <div className="flex justify-center mb-4">
                <ArticulationDiagram phoneme={ph} size="md" />
              </div>
            ) : null;
          })()}
          {/* Steps: apricot-soft 번호 칸 + 단계 제목 + 설명, 단계 사이 1px line */}
          <ol className="flex flex-col">
            {geminiResult.trainingSteps.map((step, i) => {
              const meta = STEP_LABELS[i] ?? STEP_LABELS[0];
              return (
                <li key={i} className="grid grid-cols-[32px_1fr] gap-3 py-4 border-t border-line first:border-t-0 first:pt-0">
                  <span className="w-8 h-8 rounded-[var(--radius-sm)] bg-apricot-soft text-apricot-strong text-[15px] font-extrabold grid place-items-center">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <h4 className="mt-1 mb-1 text-base leading-6 font-bold text-ink">{meta.label}</h4>
                    <p className="text-[15px] leading-[23px] text-ink-muted whitespace-pre-line">{step.replace(/^【[^】]*】\s*/, "")}</p>
                  </div>
                </li>
              );
            })}
            {/* 다음 단계 기다리는 중: 타이핑 커서 */}
            {geminiLoading && geminiResult.trainingSteps.length < 4 && (
              <li className="flex gap-3 items-center pl-11 py-4 border-t border-line first:border-t-0 first:pt-0">
                <div className="flex gap-1" aria-hidden>
                  <span className="w-1.5 h-1.5 rounded-full bg-ink-subtle animate-pulse" />
                  <span className="w-1.5 h-1.5 rounded-full bg-ink-subtle animate-pulse [animation-delay:0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-ink-subtle animate-pulse [animation-delay:0.3s]" />
                </div>
                <span className="text-xs text-ink-muted">다음 단계 작성 중...</span>
              </li>
            )}
          </ol>
        </BubbleCard>
      )}

      {/* 추천 단어 */}
      {geminiResult && geminiResult.recommendedWords.length > 0 && (
        <BubbleCard>
          <h3 className="text-lg leading-[26px] font-bold tracking-[-0.01em] text-ink mb-1">유사 패턴 연습 단어</h3>
          <p className="text-sm text-ink-muted mb-3">이 발음도 비슷하게 틀릴 수 있어요 — 함께 연습해 보세요.</p>
          <div className="flex flex-wrap gap-2">
            {geminiResult.recommendedWords.map((word, i) => (
              <span key={i} className="inline-flex items-center h-9 px-4 bg-surface-sunken rounded-full text-base font-semibold text-ink">
                {word}
              </span>
            ))}
          </div>
        </BubbleCard>
      )}

      {/* 아이와 연습하기 버튼 — 게스트는 가입 유도 CTA로 대체 */}
      {isGuest ? (
        <BubbleCard>
          <p className="text-base font-bold text-ink mb-1">이 분석은 저장되지 않아요</p>
          <p className="text-sm text-ink-muted mb-4 leading-relaxed">
            회원가입하면 분석 기록이 차곡차곡 쌓이고, 단계별 연습·복습·종합 리포트까지 모두 이용할 수 있어요.
          </p>
          <Link href="/signup">
            <BubbleButton variant="peach" size="lg" className="w-full">
              회원가입하고 기록 저장하기
              <ArrowRight className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            </BubbleButton>
          </Link>
        </BubbleCard>
      ) : (
        <BubbleButton
          variant="peach"
          size="lg"
          onClick={() => {
            window.location.href = `/dashboard/practice?errorRecordId=${localResult.errorRecordId}`;
          }}
          className="w-full"
        >
          바로 연습 시작하기
          <ArrowRight className="w-5 h-5" strokeWidth={1.75} aria-hidden />
        </BubbleButton>
      )}

      <MedicalNotice />
    </div>
  );
}

// ─── 메인 컴포넌트 ─────────────────────────────────────────────────────────────

export function AnswerNoteClient({ childId, childName, pastRecords, isGuest, guestRemaining, guestLimit, trialDaysLeft, totalRecords, pageLimit }: Props) {
  // 누적 기록 상태 (새 분석 완료 시 맨 앞에 추가)
  const [records, setRecords] = useState<PastRecord[]>(pastRecords);

  // 게스트 남은 무료 분석 횟수 (성공 시 클라이언트에서 감소 — 서버가 최종 권위)
  const [remaining, setRemaining] = useState<number | undefined>(guestRemaining);

  const [targetWord, setTargetWord] = useState("");
  const [childPronunciation, setChildPronunciation] = useState("");

  // 로컬 분석 상태
  const [localLoading, setLocalLoading] = useState(false);
  const [localResult, setLocalResult] = useState<LocalResult | null>(null);
  const [currentTargetWord, setCurrentTargetWord] = useState("");
  const [currentPronunciation, setCurrentPronunciation] = useState("");

  // Gemini 분석 상태
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiResult, setGeminiResult] = useState<GeminiResult | null>(null);
  const [geminiError, setGeminiError] = useState("");
  const [fromGlobalCache, setFromGlobalCache] = useState(false);

  const [error, setError] = useState("");
  const [targetWordError, setTargetWordError] = useState("");
  const [pronunciationError, setPronunciationError] = useState("");

  // 체크박스 선택 상태
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // 아이 변경 시 props로 받은 새 pastRecords로 state 동기화 + 진행중 분석 초기화
  useEffect(() => {
    setRecords(pastRecords);
    setSelectedIds(new Set());
    setLocalResult(null);
    setGeminiResult(null);
    setGeminiError("");
    setError("");
    setFromGlobalCache(false);
  }, [childId, pastRecords]);

  async function handleAnalyze() {
    const targetErr = validateKoreanWord(targetWord);
    const pronunciationErr = validateKoreanWord(childPronunciation);

    setTargetWordError(targetErr ?? "");
    setPronunciationError(pronunciationErr ?? "");
    setError("");

    if (targetErr || pronunciationErr) return;

    if (targetWord.trim() === childPronunciation.trim()) {
      setError("목표 단어와 아이 발음이 같아요. 오류가 있는 발음을 입력해 주세요.");
      return;
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

    setError("");
    setLocalLoading(true);
    setLocalResult(null);
    setGeminiResult(null);
    setGeminiError("");
    setFromGlobalCache(false);

    // 현재 분석 단어 저장 (결과 카드에서 참조용)
    const tw = targetWord.trim();
    const cp = childPronunciation.trim();
    setCurrentTargetWord(tw);
    setCurrentPronunciation(cp);

    try {
      // ── 1단계: 로컬 분석 ──────────────────────────────────────────────────
      const res = await fetch("/api/error-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ childId, targetWord: tw, childPronunciation: cp }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        // 비회원 월 한도 소진 — 서버가 분석 자체를 막는다
        if (err?.isMonthlyLimitReached && err?.isGuest) {
          setRemaining(0);
          setError(`이번 달 비회원 분석 ${err.limit ?? guestLimit ?? 5}회를 모두 사용했어요.\n회원가입하면 매달 10회 무료로 이용할 수 있고, 분석 기록도 쌓을 수 있어요.`);
          setLocalLoading(false);
          return;
        }
        // 완전히 다른 단어 입력 — 친절한 안내
        if (err?.tooDifferent) {
          setError(`${err.error}\n${err.hint ?? ""}`.trim());
          setLocalLoading(false);
          return;
        }
        throw new Error(err?.error || "분석 중 오류가 발생했습니다");
      }

      const local: LocalResult = await res.json();
      setLocalResult(local);
      setLocalLoading(false);

      // ── 회원은 errorRecordId 필요. 게스트는 단어쌍을 직접 전달(저장 안 함) ──────
      if (!isGuest && !local.errorRecordId) {
        setGeminiLoading(false);
        return;
      }

      // ── 2단계: Gemini 처방전 ──────────────────────────────────────────────
      setGeminiLoading(true);
      const geminiBody = isGuest
        ? {
            targetWord: tw,
            childPronunciation: cp,
            errorType: local.localAnalysis.detectedPattern,
            errorCategory: local.errorCategory,
            errorPattern: local.errorPattern,
          }
        : { errorRecordId: local.errorRecordId };
      const geminiRes = await fetch("/api/gemini-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(geminiBody),
      });

      if (!geminiRes.ok) {
        const err = await geminiRes.json().catch(() => null);
        if (err?.isMonthlyLimitReached && err?.isGuest) {
          setRemaining(0);
          setGeminiError(`이번 달 비회원 AI 분석 횟수(${err.limit ?? guestLimit ?? 5}회)를 모두 사용했어요.\n회원가입하면 매달 10회 무료로 이용할 수 있고, 분석 기록도 쌓을 수 있어요.`);
        } else if (err?.isDailyLimitReached) {
          setGeminiError(`프리미엄 체험 중에는 하루 ${err.limit ?? 30}회까지 분석할 수 있어요.\n내일 다시 이용해 주세요.`);
        } else if (err?.isMonthlyLimitReached) {
          setGeminiError("이번 달 AI 분석 횟수(10회)를 모두 사용했어요.\n다음 달 1일에 자동 초기화돼요.\n프리미엄으로 업그레이드하면 무제한으로 이용할 수 있어요.");
        } else if (err?.isQuotaError) {
          setGeminiError("AI 서버 일일 사용량이 가득 찼어요.\n내일 오전에 자동으로 초기화돼요.\n발음 오류 유형은 이미 분석됐으니 바로 연습을 시작할 수 있어요.");
        } else if (err?.isServiceBusy || geminiRes.status === 503) {
          setGeminiError("AI 서버가 잠시 바빠요. '분석하기'를 다시 눌러 주세요.");
        } else if (geminiRes.status === 429) {
          setGeminiError(err?.error || "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.");
        } else {
          setGeminiError(err?.error || "AI 처방전을 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
        }
        setGeminiLoading(false);
        return;
      }

      // JSON 응답 = 글로벌 캐시 HIT, 스트림 = 신규 Gemini 호출 (비회원은 둘 다 서버에서 1회 차감)
      const contentType = geminiRes.headers.get("Content-Type") ?? "";
      const stepBuffer: (string | undefined)[] = [undefined, undefined, undefined, undefined];
      let acc: GeminiResult = {
        rootCause: "",
        trainingSteps: [],
        recommendedWords: [],
      };
      let streamError: { message: string; quota: boolean; serviceBusy: boolean } | null = null;

      // ── 캐시 HIT: JSON 즉시 반환 ────────────────────────────────────────
      if (contentType.includes("application/json")) {
        const raw = await geminiRes.json();
        acc = {
          patternName:      raw.patternName,
          rootCause:        raw.rootCause ?? "",
          trainingSteps:    [raw.trainingStep1, raw.trainingStep2, raw.trainingStep3, raw.trainingStep4].filter(Boolean),
          recommendedWords: Array.isArray(raw.recommendedWords) ? raw.recommendedWords : [],
          parentMessage:    raw.parentMessage,
        };
        setGeminiResult(acc);
        setGeminiLoading(false);
        if (raw.fromGlobalCache) setFromGlobalCache(true);
      }
      // ── 캐시 MISS: NDJSON 스트림 파싱 ───────────────────────────────────
      else if (geminiRes.body) {
        const reader = geminiRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let firstFieldArrived = false;

        const commitStepBuffer = () => {
          acc = { ...acc, trainingSteps: stepBuffer.filter((s): s is string => !!s) };
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          // 줄 단위로 분리, 마지막 줄은 아직 미완성일 수 있으므로 버퍼에 남겨둠
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.trim()) continue;
            let msg: any;
            try { msg = JSON.parse(line); } catch { continue; }

            if (msg.type === "error") {
              streamError = {
                message: msg.error ?? "AI 분석 중 오류가 발생했습니다",
                quota: !!msg.isQuotaError,
                serviceBusy: !!msg.isServiceBusy,
              };
              continue;
            }

            if (msg.type === "field") {
              if (!firstFieldArrived) {
                firstFieldArrived = true;
                setGeminiLoading(false);
              }
              if (msg.field === "rootCause") {
                acc = { ...acc, rootCause: msg.value };
              } else if (msg.field === "patternName") {
                acc = { ...acc, patternName: msg.value };
              } else if (msg.field === "parentMessage") {
                acc = { ...acc, parentMessage: msg.value };
              } else if (typeof msg.field === "string" && msg.field.startsWith("trainingStep")) {
                const idx = Number(msg.field.slice("trainingStep".length)) - 1;
                if (idx >= 0 && idx < 4) {
                  stepBuffer[idx] = msg.value;
                  commitStepBuffer();
                }
              }
              setGeminiResult({ ...acc });
            } else if (msg.type === "array" && msg.field === "recommendedWords") {
              acc = { ...acc, recommendedWords: Array.isArray(msg.value) ? msg.value : [] };
              setGeminiResult({ ...acc });
            }
          }
        }
      }

      if (streamError) {
        if (streamError.quota) {
          setGeminiError("AI 서버 일일 사용량이 가득 찼어요.\n내일 오전에 자동으로 초기화돼요.\n발음 오류 유형은 이미 분석됐으니 바로 연습을 시작할 수 있어요.");
        } else if (streamError.serviceBusy) {
          setGeminiError("AI 서버가 잠시 바빠요. '분석하기'를 다시 눌러 주세요.");
        } else {
          setGeminiError(streamError.message);
        }
        setGeminiLoading(false);
        return;
      }
      setGeminiLoading(false);
      const finalGemini: GeminiResult = acc;

      // ── 게스트: 저장·누적 안 함. 남은 횟수만 차감하고 현재 결과 카드로 보여줌 ──────
      if (isGuest) {
        // 서버는 결과를 줄 때마다(캐시 HIT 포함) 1회 차감한다 — 배너도 같이 줄인다
        setRemaining((r) => (typeof r === "number" ? Math.max(0, r - 1) : r));
        setTargetWord("");
        setChildPronunciation("");
        return;
      }

      // ── 회원: 완료 후 누적 기록 맨 앞에 추가 ───────────────────────────────────
      const newRecord: PastRecord = {
        id: local.errorRecordId,
        targetWord: tw,
        childPronunciation: cp,
        errorPattern: local.errorPattern,
        errorCategory: local.errorCategory,
        createdAt: new Date().toISOString(),
        phoneme: phonemeFromPattern(local.errorPattern),
        localAnalysis: { confidence: local.localAnalysis.confidence },
        geminiFeedback: finalGemini ? {
          rootCause: finalGemini.rootCause ?? "",
          trainingStep1: finalGemini.trainingSteps?.[0] ?? "",
          trainingStep2: finalGemini.trainingSteps?.[1] ?? "",
          trainingStep3: finalGemini.trainingSteps?.[2] ?? "",
          trainingStep4: finalGemini.trainingSteps?.[3] ?? "",
          recommendedWords: JSON.stringify(finalGemini.recommendedWords ?? []),
          parentMessage: finalGemini.parentMessage ?? "",
        } : null,
      };
      setRecords((prev) => [newRecord, ...prev.filter((r) => r.id !== local.errorRecordId)]);

      // 입력 폼 초기화
      setTargetWord("");
      setChildPronunciation("");

    } catch (err) {
      setError(err instanceof Error ? err.message : "네트워크 오류가 발생했습니다.");
      setLocalLoading(false);
    } finally {
      setGeminiLoading(false);
    }
  }

  // 전체 초기화 요청
  async function handleResetAll() {
    if (!confirm("분석 기록을 전부 삭제할까요?\n복습 스케줄도 함께 삭제돼요.")) return;
    try {
      const res = await fetch("/api/error-analysis", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ childId }),
      });
      if (res.ok) {
        setRecords([]);
        setSelectedIds(new Set());
        setLocalResult(null);
      } else {
        alert("초기화에 실패했습니다.");
      }
    } catch {
      alert("네트워크 오류가 발생했습니다.");
    }
  }

  // 실제 삭제 로직
  async function executeDelete(id: string) {
    try {
      const res = await fetch("/api/error-analysis", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ errorRecordId: id }),
      });
      if (res.ok) {
        setRecords((prev) => prev.filter((r) => r.id !== id));
        if (localResult?.errorRecordId === id) setLocalResult(null);
      } else {
        alert("삭제에 실패했습니다.");
      }
    } catch {
      alert("네트워크 오류가 발생했습니다.");
    }
  }

  // 체크박스 토글
  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // 일괄 삭제
  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    if (!confirm(`선택한 ${selectedIds.size}개의 분석 기록을 삭제할까요?`)) return;
    const ids = [...selectedIds];
    for (const id of ids) {
      await executeDelete(id);
    }
    setSelectedIds(new Set());
  }

  // 일괄 내보내기 (새 탭에서 인쇄 페이지 열기)
  function handleBulkExport() {
    if (selectedIds.size === 0) return;
    const ids = [...selectedIds].join(",");
    window.open(`/dashboard/answer-note/print/bulk?ids=${ids}`, "_blank");
  }

  return (
    <div className="px-5 pt-6 pb-8 md:px-8 md:pt-8 max-w-lg md:max-w-2xl mx-auto space-y-5">

      {/* 헤더 */}
      <div>
        <h1 className="text-[22px] leading-[30px] font-bold tracking-[-0.015em] text-ink">발음 분석</h1>
        <p className="text-[15px] leading-[22px] text-ink-muted mt-1">
          {childName}의 발음을 입력하면 AI가 원인을 분석해드려요
        </p>
      </div>

      {/* 회원 체험 중: 프리미엄 체험 잔여일 안내 (Notice info) */}
      {!isGuest && typeof trialDaysLeft === "number" && trialDaysLeft > 0 && (
        <div className="rounded-[var(--radius-md)] px-4 py-3 flex items-center gap-3 bg-sky-soft">
          <Gift className="w-5 h-5 text-sky-strong flex-shrink-0" strokeWidth={1.75} aria-hidden />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-ink">
              프리미엄 체험 중 · <b className="font-bold">{trialDaysLeft}일 남음</b>
            </p>
            <p className="text-xs text-ink-muted">지금은 모든 기능을 무제한에 가깝게 쓸 수 있어요</p>
          </div>
          <Link href="/subscribe" className="flex-shrink-0 text-sm font-bold text-apricot-strong hover:underline">
            계속 쓰기
          </Link>
        </div>
      )}

      {/* 게스트: 남은 무료 AI 분석 횟수 안내 (Notice — 가입 유도) */}
      {isGuest && typeof remaining === "number" && (
        <div className={`rounded-[var(--radius-md)] px-4 py-3 flex items-center gap-3 ${remaining > 0 ? "bg-sky-soft" : "bg-surface-sunken"}`}>
          {remaining > 0 ? (
            <Info className="w-5 h-5 text-sky-strong flex-shrink-0" strokeWidth={1.75} aria-hidden />
          ) : (
            <Lock className="w-5 h-5 text-ink-muted flex-shrink-0" strokeWidth={1.75} aria-hidden />
          )}
          <div className="flex-1 min-w-0">
            {remaining > 0 ? (
              <p className="text-sm text-ink">
                무료 AI 분석 <b className="font-bold">{remaining}회</b> 남았어요
                <span className="text-ink-muted"> · 가입하면 10회, 프리미엄은 무제한</span>
              </p>
            ) : (
              <p className="text-sm text-ink">
                이번 달 무료 분석을 다 썼어요 · <span className="text-ink-muted">가입하면 10회, 프리미엄은 무제한</span>
              </p>
            )}
          </div>
          <Link href="/signup" className="flex-shrink-0 text-sm font-bold text-apricot-strong hover:underline">
            가입
          </Link>
        </div>
      )}

      {/* 입력 폼 — 두 입력창 나란히 + 주 버튼 */}
      <BubbleCard>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 items-start">
            <div className="flex flex-col gap-2 min-w-0">
              <label className="text-sm font-semibold text-ink">목표 발음</label>
              <input
                type="text"
                value={targetWord}
                onChange={(e) => { setTargetWord(e.target.value); setTargetWordError(""); }}
                placeholder="예) 사과"
                disabled={localLoading}
                className={`w-full min-w-0 h-[52px] px-4 text-[17px] text-ink border ${targetWordError ? "border-danger" : "border-line-strong"} rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors disabled:opacity-50`}
              />
              {targetWordError && (
                <p className="text-xs text-danger flex items-start gap-1">
                  <CircleAlert className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden />
                  <span>{targetWordError}</span>
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2 min-w-0">
              <label className="text-sm font-semibold text-ink truncate">{childName}의 발음</label>
              <input
                type="text"
                value={childPronunciation}
                onChange={(e) => { setChildPronunciation(e.target.value); setPronunciationError(""); }}
                placeholder="예) 따과"
                disabled={localLoading}
                onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
                className={`w-full min-w-0 h-[52px] px-4 text-[17px] text-ink border ${pronunciationError ? "border-danger" : "border-line-strong"} rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors disabled:opacity-50`}
              />
              {pronunciationError && (
                <p className="text-xs text-danger flex items-start gap-1">
                  <CircleAlert className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden />
                  <span>{pronunciationError}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 -mt-1">
            <p className="text-xs text-ink-muted">단어나 짧은 어절을 입력하세요 (최대 5글자)</p>
            {(targetWord || childPronunciation) && (
              <button
                type="button"
                onClick={() => {
                  setTargetWord("");
                  setChildPronunciation("");
                  setTargetWordError("");
                  setPronunciationError("");
                  setError("");
                }}
                className="min-h-11 -my-2 text-sm font-semibold text-ink-muted hover:text-apricot-strong flex items-center gap-1 flex-shrink-0 transition-colors"
              >
                <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden /> 내용 지우기
              </button>
            )}
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-3 bg-danger-soft rounded-[var(--radius-md)] px-4 py-3">
              <CircleAlert className="w-5 h-5 text-danger flex-shrink-0" strokeWidth={1.75} aria-hidden />
              <p className="text-sm text-ink text-left whitespace-pre-line">{error}</p>
            </div>
          )}

          <BubbleButton
            variant="peach"
            size="lg"
            onClick={handleAnalyze}
            disabled={localLoading || !targetWord.trim() || !childPronunciation.trim() || (isGuest && remaining === 0)}
            className="w-full"
          >
            {localLoading ? (
              <LoaderCircle className="w-5 h-5 animate-spin" strokeWidth={1.75} aria-hidden />
            ) : (
              <AudioLines className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            )}
            {localLoading ? "분석 중..." : "분석하기"}
          </BubbleButton>
        </div>
      </BubbleCard>

      {/* 1단계 로딩 */}
      {localLoading && (
        <BubbleCard className="flex items-center gap-3">
          <LoaderCircle className="w-6 h-6 text-apricot-strong animate-spin flex-shrink-0" strokeWidth={1.75} aria-hidden />
          <div>
            <p className="font-bold text-ink">발음 오류 분석 중...</p>
            <p className="text-xs text-ink-muted mt-0.5">금방 끝나요</p>
          </div>
        </BubbleCard>
      )}

      {/* 현재 분석 결과 */}
      {localResult && !localLoading && (
        <CurrentAnalysisCard
          targetWord={currentTargetWord}
          childPronunciation={currentPronunciation}
          childName={childName}
          localResult={localResult}
          geminiLoading={geminiLoading}
          geminiResult={geminiResult}
          geminiError={geminiError}
          fromGlobalCache={fromGlobalCache}
          isGuest={isGuest}
        />
      )}

      {/* ── 누적 분석 기록 ──────────────────────────────────────────────────── */}
      {records.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg leading-[26px] font-bold tracking-[-0.01em] text-ink">분석 기록</h2>
            <span className="inline-flex items-center h-7 px-3 text-xs font-semibold text-ink-muted bg-surface-sunken rounded-full">
              총 {Math.max(totalRecords ?? 0, records.length)}개
            </span>
            {selectedIds.size > 0 && (
              <span className="inline-flex items-center h-7 px-3 text-xs font-semibold text-apricot-strong bg-apricot-soft rounded-full">
                {selectedIds.size}개 선택
              </span>
            )}
            <div className="ml-auto flex items-center gap-3">
              {selectedIds.size > 0 ? (
                <>
                  <button
                    onClick={handleBulkExport}
                    className="min-h-11 inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-ink transition-colors"
                  >
                    <Printer className="w-5 h-5" strokeWidth={1.75} aria-hidden /> 내보내기
                  </button>
                  <button
                    onClick={handleBulkDelete}
                    className="min-h-11 inline-flex items-center gap-1 text-sm font-semibold text-danger transition-colors"
                  >
                    <Trash2 className="w-5 h-5" strokeWidth={1.75} aria-hidden /> 선택 삭제
                  </button>
                  <button
                    onClick={() => setSelectedIds(new Set())}
                    className="min-h-11 inline-flex items-center text-sm font-semibold text-ink-muted hover:text-ink transition-colors"
                  >
                    취소
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href={`/dashboard/answer-note/comprehensive?childId=${childId}`}
                    className="min-h-11 inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-apricot-strong transition-colors"
                  >
                    <ChartNoAxesColumn className="w-5 h-5" strokeWidth={1.75} aria-hidden /> 종합 분석하기
                  </Link>
                  <button
                    onClick={handleResetAll}
                    className="min-h-11 inline-flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-danger transition-colors"
                  >
                    <Trash2 className="w-5 h-5" strokeWidth={1.75} aria-hidden /> 전체 초기화
                  </button>
                </>
              )}
            </div>
          </div>

          <BubbleCard padding="sm">
            {records.map((record, index) => {
              const curDateObj = new Date(record.createdAt);
              const curDateStr = `${curDateObj.getMonth() + 1}월 ${curDateObj.getDate()}일`;

              const prevDateObj = index > 0 ? new Date(records[index - 1].createdAt) : null;
              const prevDateStr = prevDateObj ? `${prevDateObj.getMonth() + 1}월 ${prevDateObj.getDate()}일` : null;

              const isNewDay = curDateStr !== prevDateStr;

              return (
                <div key={record.id}>
                  {isNewDay && (
                    <div className="flex items-center gap-3 py-2">
                      <div className="h-[1px] flex-1 bg-line" />
                      <span className="text-xs font-semibold text-ink-muted">
                        {curDateStr}
                      </span>
                      <div className="h-[1px] flex-1 bg-line" />
                    </div>
                  )}
                  <RecordRow
                    record={record}
                    isLast={index === records.length - 1}
                    isSelected={selectedIds.has(record.id)}
                    onToggle={toggleSelect}
                  />
                </div>
              );
            })}
          </BubbleCard>

          {typeof totalRecords === "number" && typeof pageLimit === "number" && totalRecords > records.length && (
            <div className="text-center">
              <Link
                href={`/dashboard/answer-note?limit=${pageLimit + 50}`}
                scroll={false}
                className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-md)] border border-line-strong text-sm font-bold text-ink hover:bg-surface-sunken"
              >
                이전 기록 더 보기 ({totalRecords - records.length}개 남음)
              </Link>
            </div>
          )}
        </div>
      )}

      {/* 기록 없는 경우 */}
      {records.length === 0 && !localResult && (
        // EmptyState: 왼쪽 소리새 + 제목 한 줄 + 설명 한 줄, 점선 line-strong 테두리
        <div className="grid grid-cols-[72px_1fr] gap-4 items-center p-5 border border-dashed border-line-strong rounded-[var(--radius-lg)]">
          <SoriMascot size={72} />
          <div>
            <p className="text-base font-bold text-ink">아직 분석 기록이 없어요</p>
            <p className="text-sm text-ink-muted mt-1">위에서 목표 단어와 {childName}의 발음을 입력해 보세요.</p>
          </div>
        </div>
      )}

    </div>
  );
}
