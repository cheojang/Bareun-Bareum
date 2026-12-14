import { prisma } from "./prisma";
import { getKSTEndOfDay } from "./kst-utils";
import { resolveFeedback, displayPattern, type FeedbackShape } from "./training-content";

/**
 * "오늘 복습할 단어" — 홈·저장 단어·오늘의 복습·루틴이 모두 이 기준을 쓴다.
 *
 * 기준: 졸업하지 않았고 예정일이 오늘(한국 시간)까지인 복습 일정을 "단어쌍(목표 단어+아이 발음)" 단위로 센다.
 * 같은 단어를 여러 번 분석하면 일정이 여러 개 생기는데, 화면마다 개수를 다르게 세거나(79 vs 20)
 * 같은 카드가 반복 노출되던 문제가 있었다.
 */

export const REVIEW_PAGE_SIZE = 20;

function dueWhere(childId: string, end: Date = getKSTEndOfDay()) {
  return { childId, isLearned: false, nextReviewAt: { lte: end } };
}

/** 오늘 복습할 단어쌍 수 (중복 제거) */
export async function countDueReviewPairs(childId: string): Promise<number> {
  const groups = await prisma.reviewSchedule.groupBy({
    by: ["targetWord", "childPronunciation"],
    where: dueWhere(childId),
  });
  return groups.length;
}

export interface DueReviewItem {
  id: string;
  targetWord: string;
  childPronunciation: string;
  phoneme: string;
  errorPattern: string;
  reviewCount: number;
  interval: number;
  nextReviewAt: string;
  trainingStep1: string;
  trainingStep2: string;
  trainingStep3: string;
  trainingStep4: string;
}

/** 오늘 복습 카드 — 단어쌍 중복 제거, 처방전 없는 카드는 로컬 가이드로 채움 */
export async function getDueReviewItems(
  childId: string,
  limit: number = REVIEW_PAGE_SIZE,
): Promise<{ items: DueReviewItem[]; total: number }> {
  const rows = await prisma.reviewSchedule.findMany({
    where: dueWhere(childId),
    orderBy: { nextReviewAt: "asc" },
    include: {
      errorRecord: {
        select: {
          geminiFeedback: {
            select: {
              rootCause: true, trainingStep1: true, trainingStep2: true, trainingStep3: true,
              trainingStep4: true, recommendedWords: true, parentMessage: true,
            },
          },
        },
      },
    },
  });

  // 같은 단어쌍은 가장 많이 복습한 일정 하나만 (동률이면 예정일이 빠른 것)
  const best = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    const key = `${r.targetWord}\u0000${r.childPronunciation}`;
    const cur = best.get(key);
    if (!cur || r.reviewCount > cur.reviewCount) best.set(key, r);
  }
  const unique = [...best.values()].sort((a, b) => a.nextReviewAt.getTime() - b.nextReviewAt.getTime());
  const page = unique.slice(0, limit);

  const feedback = await resolveFeedback(
    page.map((r) => ({
      id: r.id,
      targetWord: r.targetWord,
      childPronunciation: r.childPronunciation,
      geminiFeedback: (r.errorRecord?.geminiFeedback as FeedbackShape | null) ?? null,
    })),
  );

  return {
    total: unique.length,
    items: page.map((r) => {
      const f = feedback.get(r.id)!;
      return {
        id: r.id,
        targetWord: r.targetWord,
        childPronunciation: r.childPronunciation,
        phoneme: r.phoneme === "미분류" ? "전체" : r.phoneme,
        errorPattern: displayPattern(r.targetWord, r.childPronunciation, r.errorPattern),
        reviewCount: r.reviewCount,
        interval: r.interval,
        nextReviewAt: r.nextReviewAt.toISOString(),
        trainingStep1: f.trainingStep1,
        trainingStep2: f.trainingStep2,
        trainingStep3: f.trainingStep3,
        trainingStep4: f.trainingStep4,
      };
    }),
  };
}

/** 이미 복습 일정이 있는(졸업 전) 단어쌍인지 — 새 분석 때 일정이 또 생기지 않게 */
export async function hasOpenSchedule(childId: string, targetWord: string, childPronunciation: string): Promise<boolean> {
  const n = await prisma.reviewSchedule.count({
    where: { childId, targetWord, childPronunciation, isLearned: false },
  });
  return n > 0;
}
