import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { ChildPlayClient } from "./ChildPlayClient";
import { getSelectedChildId } from "@/lib/child-cookie";
import { WORD_DATABASE, getSimilarPatternWords, type PhonemePosition } from "@/lib/word-database";
import { WORD_IMAGE_SLUGS } from "@/lib/word-images";
import { analyzeError } from "@/lib/jamo-analysis";

export default async function ChildPage() {
  const session = await auth();
  const userId = session!.user!.id!;

  // 아이 목록 + 선택 ID 병렬 조회
  const [children, savedId] = await Promise.all([
    prisma.child.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, mascotLevel: true },
    }),
    getSelectedChildId(),
  ]);

  if (children.length === 0) redirect("/onboarding");

  const child = children.find((c) => c.id === savedId) ?? children[0];

  // 최근 연습 단어 + 약한 소리(WeakPhoneme) + 최근 오류 기록을 한 번에 조회
  const [recentRecords, weakRows, errorRows] = await Promise.all([
    prisma.wordRecord.findMany({
      where: { session: { childId: child.id } },
      orderBy: { practicedAt: "desc" },
      take: 20,
      select: { targetWord: true },
    }),
    prisma.weakPhoneme.findMany({
      where: { childId: child.id, weaknessLevel: { not: "정상범위" } },
      orderBy: { errorRate: "desc" },
      take: 4,
      select: { phoneme: true },
    }),
    prisma.errorRecord.findMany({
      where: { childId: child.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { targetWord: true, childPronunciation: true, errorPattern: true },
    }),
  ]);

  // 목표 소리(자음) 후보: WeakPhoneme 우선, 그다음 최근 오류에서 바뀐 목표 자음 (빈도순)
  const targets: { phoneme: string; position: PhonemePosition }[] = [];
  const seenTargets = new Set<string>();
  const addTarget = (phoneme: string | undefined, position: PhonemePosition) => {
    if (!phoneme || !/^[ㄱ-ㅎ]$/.test(phoneme) || seenTargets.has(phoneme)) return;
    seenTargets.add(phoneme);
    targets.push({ phoneme, position });
  };
  for (const w of weakRows) addTarget(w.phoneme, "onset");
  const errorFreq = new Map<string, { n: number; position: PhonemePosition }>();
  for (const e of errorRows) {
    try {
      const r = analyzeError(e.targetWord, e.childPronunciation) as { targetJamo?: string };
      const jamo = r.targetJamo;
      if (!jamo || !/^[ㄱ-ㅎ]$/.test(jamo)) continue;
      const position: PhonemePosition = e.errorPattern.includes("종성") ? "coda" : "onset";
      const cur = errorFreq.get(jamo);
      errorFreq.set(jamo, { n: (cur?.n ?? 0) + 1, position: cur?.position ?? position });
    } catch {
      /* 분석 불가한 기록은 건너뜀 */
    }
  }
  for (const [jamo, v] of [...errorFreq.entries()].sort((a, b) => b[1].n - a[1].n)) addTarget(jamo, v.position);

  // 서버에서 8개 선정 — 단어 DB 전체(2000개)를 클라이언트 번들에 싣지 않음
  const recentWords = new Set(recentRecords.map((r) => r.targetWord));
  const TOTAL = 8;
  const picked: { word: string; imageSlug?: string; sampleSentence: string }[] = [];
  const pickedSet = new Set<string>();
  const push = (w: { word: string; imageSlug?: string; sampleSentence: string }) => {
    if (pickedSet.has(w.word)) return;
    pickedSet.add(w.word);
    picked.push({ word: w.word, imageSlug: w.imageSlug, sampleSentence: w.sampleSentence });
  };

  // 목표 소리마다 그림이 있는 쉬운 단어를 번갈아 담는다 (소리 하나에 쏠리지 않게)
  if (targets.length > 0) {
    const pools = targets.map((t) =>
      getSimilarPatternWords(t.phoneme, t.position, "easy").filter(
        (w) => !recentWords.has(w.word) && !!w.imageSlug,
      ),
    );
    for (let round = 0; picked.length < TOTAL && round < TOTAL; round++) {
      let added = false;
      for (const pool of pools) {
        if (picked.length >= TOTAL) break;
        const w = pool.find((x) => !pickedSet.has(x.word));
        if (w) {
          push(w);
          added = true;
        }
      }
      if (!added) break;
    }
  }

  // 데이터가 없거나 모자라면 기존 방식(최근 안 한 단어 순서대로)으로 채운다
  // (그림이 있는 단어를 먼저 — 아이 화면은 그림이 핵심. 단어 DB의 imageSlug는 비어 있을 수 있어 슬러그 맵으로 보강)
  for (const withImage of [true, false]) {
    for (const w of WORD_DATABASE) {
      if (picked.length >= TOTAL) break;
      const imageSlug = w.imageSlug ?? WORD_IMAGE_SLUGS[w.word];
      if (recentWords.has(w.word) || !!imageSlug !== withImage) continue;
      push({ word: w.word, imageSlug, sampleSentence: w.sampleSentence });
    }
  }
  const playWords = picked;

  return (
    <ChildPlayClient
      childName={child.name}
      mascotLevel={child.mascotLevel}
      playWords={playWords}
    />
  );
}
