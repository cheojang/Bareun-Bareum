import { prisma } from "./prisma";
import { analyzeError } from "./jamo-analysis";
import { buildLocalGuide, isGenericGuideText } from "./training-guide";

/**
 * 인쇄물·복습 카드 등 "저장된 처방전을 보여주는 화면"이 쓰는 서버 헬퍼.
 *
 * 처방전 우선순위: ① 이 기록의 AI 처방전 → ② 같은 단어쌍의 공용 캐시 → ③ 로컬 훈련 가이드.
 * (과거 폴백이 남긴 일반 문구 "ㄱ→가→고양이…"는 처방전이 없는 것으로 보고 ②·③으로 대체한다.)
 * → 처방전이 없는 기록도 빈 훈련지/빈 카드가 되지 않는다.
 */

export interface FeedbackShape {
  rootCause: string;
  trainingStep1: string;
  trainingStep2: string;
  trainingStep3: string;
  trainingStep4: string;
  /** JSON 문자열(["단어", …]) — 기존 GeminiFeedback.recommendedWords와 같은 형식 */
  recommendedWords: string;
  parentMessage: string;
}

export interface FeedbackSource {
  id: string;
  targetWord: string;
  childPronunciation: string;
  geminiFeedback: FeedbackShape | null;
}

/** 비표준 의성어·같은 글자 반복("랄라", "룰루", "루루")은 연습 단어로 쓰지 않는다 */
const NONWORD_BLOCKLIST = new Set(["랄라", "룰루", "루루", "라라", "리리", "롤로", "랄랄"]);
export function cleanRecommendedWords(words: unknown): string[] {
  if (!Array.isArray(words)) return [];
  return words
    .filter((w): w is string => typeof w === "string")
    .map((w) => w.trim())
    .filter((w) => w.length >= 1 && !NONWORD_BLOCKLIST.has(w) && !(w.length === 2 && w[0] === w[1]));
}
function cleanWordsJson(json: string): string {
  try {
    return JSON.stringify(cleanRecommendedWords(JSON.parse(json)));
  } catch {
    return json;
  }
}

function usable(f: FeedbackShape | null | undefined): f is FeedbackShape {
  if (!f) return false;
  const steps = [f.trainingStep1, f.trainingStep2, f.trainingStep3, f.trainingStep4];
  // 비어 있거나 "1", "2"처럼 형식만 있는 껍데기 처방전은 사용하지 않는다
  if (!f.rootCause || f.rootCause.length < 10 || steps.some((s) => !s || s.trim().length < 10)) return false;
  return !steps.some((s) => isGenericGuideText(s));
}

/** 기록 id → 항상 채워진 처방전 */
export async function resolveFeedback(records: FeedbackSource[]): Promise<Map<string, FeedbackShape>> {
  const out = new Map<string, FeedbackShape>();
  const missing: FeedbackSource[] = [];
  for (const r of records) {
    if (usable(r.geminiFeedback)) out.set(r.id, { ...r.geminiFeedback, recommendedWords: cleanWordsJson(r.geminiFeedback.recommendedWords) });
    else missing.push(r);
  }
  if (missing.length === 0) return out;

  // ② 같은 단어쌍의 공용 캐시
  let pairCache: Array<FeedbackShape & { targetWord: string; childPronunciation: string }> = [];
  try {
    pairCache = await prisma.wordPairCache.findMany({
      where: { OR: missing.map((r) => ({ targetWord: r.targetWord, childPronunciation: r.childPronunciation })) },
      select: {
        targetWord: true, childPronunciation: true, rootCause: true,
        trainingStep1: true, trainingStep2: true, trainingStep3: true, trainingStep4: true,
        recommendedWords: true, parentMessage: true,
      },
    });
  } catch {
    // 캐시 조회 실패는 로컬 가이드로 넘어가면 되므로 무시
  }
  const byPair = new Map(pairCache.filter(usable).map((c) => [`${c.targetWord}\u0000${c.childPronunciation}`, c]));

  for (const r of missing) {
    const cached = byPair.get(`${r.targetWord}\u0000${r.childPronunciation}`);
    if (cached) {
      out.set(r.id, { ...cached, recommendedWords: cleanWordsJson(cached.recommendedWords) });
      continue;
    }
    // ③ 로컬 훈련 가이드 — 단어쌍만으로 즉시 생성
    const g = buildLocalGuide(r.targetWord, r.childPronunciation);
    out.set(r.id, {
      rootCause: g.rootCause,
      trainingStep1: g.steps[0],
      trainingStep2: g.steps[1],
      trainingStep3: g.steps[2],
      trainingStep4: g.steps[3],
      recommendedWords: JSON.stringify(g.recommendedWords),
      parentMessage: g.parentMessage,
    });
  }
  return out;
}

/**
 * 화면에 보여줄 오류 유형 이름 — 저장된 문자열이 아니라 현재 분석 엔진 기준으로 다시 계산한다.
 * 과거 엔진이 남긴 "기음화"·"경음화"·"(미등록 패턴)" 같은 이름이 화면마다 달라 보이던 문제를 막는다.
 * 엔진이 판정하지 못하면("패턴미인식" 등) 사용자 친화 문구로 바꾼다.
 */
export function displayPattern(targetWord: string, childWord: string, stored?: string): string {
  const a = analyzeError(targetWord, childWord) as Record<string, unknown>;
  const fresh = typeof a.errorPattern === "string" ? a.errorPattern : "";
  const bad = !fresh || fresh.includes("미등록") || fresh === "패턴미인식" || fresh === "맥락 필요";
  if (!bad) return fresh;
  return friendlyPattern(stored);
}

/** 저장된 이름을 사용자 표현으로: "ㅊ→ㅌ (미등록 패턴)" → "ㅊ→ㅌ 소리 변화" */
export function friendlyPattern(stored?: string): string {
  const s = (stored ?? "").trim();
  if (!s || s === "미판정" || s === "패턴미인식" || s === "복합오류" || s === "맥락 필요") return "소리 바뀜 (분석 중)";
  return s
    .replace(/\s*\(미등록 패턴\)/g, " 소리 변화")
    .replace(/미등록 패턴/g, "소리 변화");
}
