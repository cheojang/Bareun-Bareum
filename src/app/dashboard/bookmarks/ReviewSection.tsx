"use client";

import { josa } from "@/lib/josa";
import { useState } from "react";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { PastelBadge } from "@/components/ui/PastelBadge";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { Check, RotateCcw } from "lucide-react";

interface ReviewItem {
  id: string;
  targetWord: string;
  childPronunciation: string;
  phoneme: string;
  errorPattern: string;
  reviewCount: number;
  interval: number;
  nextReviewAt: string;
  trainingStep1?: string | null;
  trainingStep2?: string | null;
  trainingStep3?: string | null;
  trainingStep4?: string | null;
}

interface ReviewSectionProps {
  initialItems: ReviewItem[];
  childName: string;
  /** 오늘 복습할 단어쌍 전체 수(중복 제거) — 한 번에 보여주는 카드 수보다 클 수 있다 */
  totalDue?: number;
}

const STEP_LABELS = ["1단계", "2단계", "3단계", "4단계"];
const STEP_COLORS = [
  "text-apricot-strong",
  "text-apricot-strong",
  "text-apricot-strong",
  "text-apricot-strong",
];


// 일반화 프로브(졸업 시험) 진행 상태 — scheduleId별
interface ProbeState {
  words: string[];
  phoneme: string;
  results: (boolean | null)[]; // 각 새 단어를 아이가 잘했는지
}

export function ReviewSection({ initialItems, childName, totalDue }: ReviewSectionProps) {
  const [items, setItems] = useState<ReviewItem[]>(initialItems);
  const [done, setDone] = useState<Record<string, { quality: number; message: string }>>({});
  const [loading, setLoading] = useState<string | null>(null);
  const [probes, setProbes] = useState<Record<string, ProbeState>>({});
  // 훈련 가이드는 기본 2줄만 보이고, 누르면 전체가 펼쳐진다 (예전엔 50자에서 잘려 전문을 볼 수 없었음)
  const [openGuide, setOpenGuide] = useState<Record<string, boolean>>({});

  async function handleReview(id: string, quality: number) {
    setLoading(id);
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduleId: id, quality }),
      });
      const data = await res.json();

      // 🎓 5회 성공 → 졸업 시험(일반화 프로브)으로 전환: 새 단어로도 되는지 확인
      if (data.needsProbe && Array.isArray(data.probeWords) && data.probeWords.length > 0) {
        setProbes((prev) => ({
          ...prev,
          [id]: { words: data.probeWords, phoneme: data.phoneme ?? "", results: data.probeWords.map(() => null) },
        }));
        return;
      }

      setDone((prev) => ({ ...prev, [id]: { quality, message: data.message } }));
      if (data.isLearned) {
        setTimeout(() => {
          setItems((prev) => prev.filter((item) => item.id !== id));
        }, 1500);
      }
    } catch {
      // 실패해도 UI는 정상 유지
    } finally {
      setLoading(null);
    }
  }

  function markProbeWord(id: string, idx: number, ok: boolean) {
    setProbes((prev) => {
      const p = prev[id];
      if (!p) return prev;
      const results = [...p.results];
      results[idx] = ok;
      return { ...prev, [id]: { ...p, results } };
    });
  }

  async function submitProbe(id: string) {
    const p = probes[id];
    if (!p || p.results.some((r) => r === null)) return;
    const good = p.results.filter((r) => r === true).length;
    const pass = good * 2 >= p.words.length; // 과반 성공 = 통과
    setLoading(id);
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduleId: id, probe: pass ? "pass" : "fail" }),
      });
      const data = await res.json();
      setProbes((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setDone((prev) => ({ ...prev, [id]: { quality: pass ? 5 : 1, message: data.message } }));
      if (data.graduated) {
        setTimeout(() => setItems((prev) => prev.filter((item) => item.id !== id)), 1500);
      }
    } catch {
      // 실패해도 UI 유지
    } finally {
      setLoading(null);
    }
  }

  const doneCount = Object.keys(done).length;
  const allDone = doneCount > 0 && doneCount >= items.length;

  if (items.length === 0) return null;

  return (
    <section>
      {/* 섹션 헤더 */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <p className="text-base font-bold text-ink">오늘 복습할 단어 {totalDue ?? items.length}개</p>
          {doneCount < items.length && (
            <span className="text-xs font-bold px-2 py-0.5 bg-apricot-soft text-apricot-strong rounded-full">
              지금 {items.length - doneCount}개 남음
            </span>
          )}
        </div>
        <p className="text-xs text-ink-muted">망각 곡선 복습</p>
      </div>

      {/* 전체 완료 상태 */}
      {allDone ? (
        <BubbleCard color="mint" className="text-center py-4">
          <div className="flex justify-center mb-2">
            <SoriMascot size={96} />
          </div>
          <p className="text-sm font-bold text-ink">오늘 복습 완료!</p>
          <p className="text-xs text-ink-muted mt-0.5">{josa(childName, "이/가")} 열심히 했어요</p>
        </BubbleCard>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const result = done[item.id];
            const isLoading = loading === item.id;
            const steps = [item.trainingStep1, item.trainingStep2, item.trainingStep3, item.trainingStep4];
            const hasSteps = steps.some(Boolean);

            const probe = probes[item.id];

            return (
              <BubbleCard key={item.id} padding="sm">
                {result ? (
                  /* 평가 완료 */
                  <div className="flex items-center gap-2">
                    {result.quality >= 3 ? (
                      <Check className="w-5 h-5 text-leaf flex-shrink-0" strokeWidth={1.75} aria-hidden />
                    ) : (
                      <RotateCcw className="w-5 h-5 text-ink-muted flex-shrink-0" strokeWidth={1.75} aria-hidden />
                    )}
                    <div className="flex-1">
                      <p className="text-sm font-bold text-ink">{item.targetWord}</p>
                      <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                        {result.message}
                      </p>
                    </div>
                  </div>
                ) : probe ? (
                  /* 🎓 졸업 시험 (일반화 프로브) — 처음 보는 같은-소리 단어로 전이 확인 */
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-black text-ink">졸업 시험</p>
                      <span className="text-xs font-bold px-2 py-0.5 bg-sky-soft text-sky-strong rounded-full">
                        {probe.phoneme} 소리
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed">
                      &lsquo;{item.targetWord}&rsquo;를 잘하게 됐어요! 이번엔 <b>처음 보는 단어</b>도 잘 말하는지 확인해요.
                      아이에게 아래 단어를 하나씩 말하게 해주세요.
                    </p>
                    <div className="space-y-1.5">
                      {probe.words.map((w, wi) => (
                        <div key={w} className="flex items-center gap-2 bg-surface-sunken rounded-[var(--radius-md)] px-3 py-2">
                          <span className="text-base font-black text-ink flex-1">{w}</span>
                          <button
                            onClick={() => markProbeWord(item.id, wi, true)}
                            className={`text-xs font-bold px-2.5 py-1 rounded-full border-2 transition ${
                              probe.results[wi] === true
                                ? "bg-leaf border-leaf text-white"
                                : "bg-surface-raised border-line-strong text-ink-muted"
                            }`}
                          >
                            잘함
                          </button>
                          <button
                            onClick={() => markProbeWord(item.id, wi, false)}
                            className={`text-xs font-bold px-2.5 py-1 rounded-full border-2 transition ${
                              probe.results[wi] === false
                                ? "bg-apricot border-apricot text-on-apricot"
                                : "bg-surface-raised border-line-strong text-ink-muted"
                            }`}
                          >
                            어려움
                          </button>
                        </div>
                      ))}
                    </div>
                    <BubbleButton
                      variant="peach"
                      size="sm"
                      disabled={loading === item.id || probe.results.some((r) => r === null)}
                      onClick={() => submitProbe(item.id)}
                      className="w-full text-xs"
                    >
                      {loading === item.id
                        ? "..."
                        : probe.results.some((r) => r === null)
                        ? "단어를 모두 평가해주세요"
                        : "졸업 시험 결과 확인"}
                    </BubbleButton>
                  </div>
                ) : (
                  /* 평가 전 */
                  <div className="space-y-2">
                    {/* 단어 정보 */}
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-black text-sky-strong">{item.targetWord}</span>
                      <span className="text-ink-subtle text-xs">→</span>
                      <span className="text-base font-bold text-apricot-strong">{item.childPronunciation}</span>
                      <div className="flex gap-1 flex-wrap ml-auto">
                        <PastelBadge color="lavender">{item.phoneme}</PastelBadge>
                        <PastelBadge color="neutral">{item.errorPattern}</PastelBadge>
                        <PastelBadge color="neutral">
                          {item.reviewCount === 0 ? "첫 복습" : `${item.reviewCount}회차`}
                        </PastelBadge>
                      </div>
                    </div>

                    {/* 4단계 훈련법 요약 */}
                    {hasSteps && (
                      <div className="bg-surface-sunken rounded-[var(--radius-md)] px-3 py-2 space-y-1">
                        <p className="text-sm font-bold text-ink-muted mb-1">훈련 가이드</p>
                        {steps.map((step, i) =>
                          step ? (
                            <div key={i} className="flex gap-2 items-start">
                              <span className={`text-sm font-bold flex-shrink-0 ${STEP_COLORS[i]}`}>
                                {STEP_LABELS[i]}
                              </span>
                              <p className={`text-base text-ink-muted leading-snug ${openGuide[item.id] ? "" : "line-clamp-2"}`}>
                                {step.replace(/^【[^】]*】\s*/, "").replace(/^\d단계[^:：]*[:：]\s*/, "")}
                              </p>
                            </div>
                          ) : null
                        )}
                        <button
                          type="button"
                          onClick={() => setOpenGuide((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                          aria-expanded={!!openGuide[item.id]}
                          className="min-h-11 -mb-1 text-sm font-bold text-apricot-strong"
                        >
                          {openGuide[item.id] ? "접기" : "전체 보기"}
                        </button>
                      </div>
                    )}

                    {/* 평가 버튼 */}
                    <div className="flex gap-1.5">
                      <BubbleButton
                        variant="mint"
                        size="sm"
                        disabled={isLoading}
                        onClick={() => handleReview(item.id, 5)}
                        className="flex-1 text-xs"
                      >
                        {isLoading ? (
                          "..."
                        ) : (
                          <>
                            <Check className="w-5 h-5 text-leaf" strokeWidth={1.75} aria-hidden />
                            잘 했어요
                          </>
                        )}
                      </BubbleButton>
                      <BubbleButton
                        variant="white"
                        size="sm"
                        disabled={isLoading}
                        onClick={() => handleReview(item.id, 1)}
                        className="flex-1 text-xs"
                      >
                        {isLoading ? "..." : "아직 어려워요"}
                      </BubbleButton>
                    </div>
                  </div>
                )}
              </BubbleCard>
            );
          })}
        </div>
      )}
    </section>
  );
}
