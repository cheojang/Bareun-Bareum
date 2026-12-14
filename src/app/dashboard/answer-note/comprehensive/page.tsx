import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Lightbulb } from "lucide-react";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { PastelBadge } from "@/components/ui/PastelBadge";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { getSelectedChildId } from "@/lib/child-cookie";
import { getPhonemePracticeStats } from "@/lib/practice-stats";

// ─── 오류 유형 메타 (부모 친화) ────────────────────────────────────────────────
// 실제 언어재활에서 정의하는 오류 유형을 부모가 바로 이해할 수 있는 표현으로
const CATEGORY_META: Record<string, {
  label: string;
  parentLabel: string;   // 제목 표시용
  example: string;       // "예: 사과 → 다과"처럼 구체적 예시
  tip: string;           // 왜 생기는지 한 줄 설명
  barColor: string;
}> = {
  대치: {
    label: "다른 소리로 바꿔요",
    parentLabel: "소리 바꿈",
    example: "예: '사과'를 '다과'처럼 말해요",
    tip: "특정 소리를 아직 정확히 만들지 못해 비슷한 소리로 대신해요. 가장 흔한 발음 오류예요.",
    barColor: "var(--apricot)",
  },
  탈락: {
    label: "소리를 빠뜨려요",
    parentLabel: "소리 생략",
    example: "예: '기린'을 '이린'처럼 말해요",
    tip: "발음하기 어려운 소리를 아예 빼고 말해요. 혀나 입술 조절이 아직 발달 중이에요.",
    barColor: "var(--apricot)",
  },
  동화: {
    label: "주변 소리를 따라가요",
    parentLabel: "소리 퍼짐",
    example: "예: '밥먹어'를 '맘먹어'처럼 말해요",
    tip: "앞뒤 소리가 서로 영향을 주어 같은 소리가 반복돼요. 말의 흐름을 조절하는 과정이에요.",
    barColor: "var(--apricot)",
  },
  기타: {
    label: "아직 분류 중이에요",
    parentLabel: "분류 중",
    example: "예: 여러 소리가 한꺼번에 달라진 단어",
    tip: "한 가지 유형으로 나누기 어려운 기록이에요. 분석 기록에서 단어별 설명을 확인해 주세요.",
    barColor: "var(--ink-subtle)",
  },
  첨가: {
    label: "없는 소리를 끼워요",
    parentLabel: "소리 추가",
    example: "예: '그림'을 '그으림'처럼 말해요",
    tip: "단어 사이에 없는 소리가 들어가요. 소리를 연결하는 방법을 아직 익히는 중이에요.",
    barColor: "var(--apricot)",
  },
};

// ─── 심각도 메타 ────────────────────────────────────────────────────────────────
const LEVEL_META: Record<string, {
  label: string;
  sublabel: string;
  color: "pink" | "yellow" | "mint" | "lavender";
  bgColor: string;
  barColor: string;
}> = {
  집중교정필요: {
    label: "집중 연습 필요",
    sublabel: "최근 오답 중 30% 이상 — 전문 상담도 권장해요",
    color: "pink",
    bgColor: "var(--surface-sunken)",
    barColor: "var(--danger)",
  },
  꾸준한연습필요: {
    label: "꾸준한 연습 필요",
    sublabel: "최근 오답 중 20~30% — 매일 조금씩 연습하면 좋아져요",
    color: "yellow",
    bgColor: "var(--surface-sunken)",
    barColor: "var(--apricot)",
  },
  관찰중: {
    label: "발달 중",
    sublabel: "최근 오답 중 10~20% — 정상 발달 범위 내에서 지켜봐요",
    color: "mint",
    bgColor: "var(--surface-sunken)",
    barColor: "var(--leaf)",
  },
  정상범위: {
    label: "잘 하고 있어요",
    sublabel: "최근 오답 중 10% 미만 — 또래 수준에서 잘 내는 소리예요",
    color: "lavender",
    bgColor: "var(--surface-sunken)",
    barColor: "var(--sky)",
  },
};

// ─── 음소별 조음 방법 설명 (언어재활사 관점, 부모 친화) ───────────────────────
// 음소를 어떻게 만드는지 부모가 이해할 수 있게 설명 → '집중 훈련 처방전'에서 활용
const PHONEME_HOW: Record<string, string> = {
  "ㄱ": "혀 뒤쪽을 입천장에 붙였다 떼며 내는 소리예요",
  "ㄴ": "혀끝을 윗니 뒤에 댄 채 코로 내보내는 소리예요",
  "ㄷ": "혀끝을 윗니 뒤에 붙였다 떼며 내는 소리예요",
  "ㄹ": "혀끝을 입천장에 가볍게 한 번 튕겨 내는 소리예요 — 아이들이 가장 늦게 완성하는 소리 중 하나예요",
  "ㅁ": "두 입술을 모은 채 코로 내보내는 소리예요",
  "ㅂ": "두 입술을 모았다 힘 있게 터뜨려 내는 소리예요",
  "ㅅ": "혀끝과 윗잇몸 사이의 좁은 틈으로 바람을 새어 내는 소리예요",
  "ㅈ": "혀 앞쪽을 입천장에 붙였다 떼며 바람을 내보내는 소리예요",
  "ㅊ": "ㅈ와 같은 위치에서 더 강한 바람을 내보내는 소리예요",
  "ㅋ": "ㄱ와 같은 위치에서 더 강한 바람을 내보내는 소리예요",
  "ㅌ": "ㄷ와 같은 위치에서 더 강한 바람을 내보내는 소리예요",
  "ㅍ": "ㅂ와 같은 위치에서 더 강한 바람을 내보내는 소리예요",
  "ㅎ": "목구멍에서 바람이 흘러나오는 소리예요",
  "ㄲ": "힘을 주어 혀 뒤쪽으로 내는 된소리예요",
  "ㄸ": "힘을 주어 혀끝으로 내는 된소리예요",
  "ㅃ": "두 입술을 힘 있게 터뜨리는 된소리예요",
  "ㅆ": "힘을 주어 내는 된마찰소리예요",
  "ㅉ": "힘을 주어 내는 된파찰소리예요",
};

// ─── 정상 발달 습득 연령 (한국어 조음 발달 기준) ──────────────────────────────
const PHONEME_AGE: Record<string, string> = {
  "ㅁ": "2~3세", "ㅂ": "2~3세", "ㄴ": "2~3세",
  "ㄷ": "3~4세", "ㄱ": "3~4세", "ㅋ": "3~4세",
  "ㅌ": "3~4세", "ㅍ": "3~4세", "ㅎ": "3~4세",
  "ㅅ": "4~5세", "ㅈ": "4~5세", "ㅊ": "4~5세",
  "ㄹ": "5~6세", "ㅆ": "5~6세", "ㅉ": "5~6세",
};

// ─── 처방전 합성 (서버 사이드) ──────────────────────────────────────────────────
function buildPrescriptionContext(
  childName: string,
  weakPhonemes: { phoneme: string; weaknessLevel: string; errorRate: number }[],
  topCategory: { parentLabel: string; pct: number; tip: string } | null,
) {
  const urgentPhonemes = weakPhonemes.filter((w) => w.weaknessLevel === "집중교정필요");
  const practicePhonemes = weakPhonemes.filter((w) => w.weaknessLevel === "꾸준한연습필요");

  const lines: string[] = [];

  if (topCategory) {
    lines.push(
      `${childName}의 발음 오류 중 가장 많은 유형은 **"${topCategory.parentLabel}"**(${topCategory.pct}%)이에요. ${topCategory.tip}`
    );
  }

  if (urgentPhonemes.length > 0) {
    lines.push(
      `특히 ${urgentPhonemes.map((p) => p.phoneme).join(", ")} 소리에서 집중 연습이 필요해요.`
    );
  } else if (practicePhonemes.length > 0) {
    lines.push(
      `${practicePhonemes.map((p) => p.phoneme).join(", ")} 소리를 꾸준히 연습하면 큰 효과를 기대할 수 있어요.`
    );
  }

  return lines.join(" ");
}

// ─── 페이지 ─────────────────────────────────────────────────────────────────────
export default async function ComprehensivePage({
  searchParams,
}: {
  searchParams: Promise<{ childId?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { childId: qChildId } = await searchParams;
  const savedId = await getSelectedChildId();
  const childId = qChildId ?? savedId ?? "";

  const child = await prisma.child.findUnique({
    where: { id: childId },
    select: { id: true, name: true, userId: true },
  });
  if (!child || child.userId !== session.user.id) redirect("/dashboard/answer-note");

  // ── 병렬 DB 조회 ──────────────────────────────────────────────────────────────
  const [weakPhonemesRaw, totalCount, daechi, tallak, donghwa, cheomga, practiceStats] = await Promise.all([
    prisma.weakPhoneme.findMany({
      where: { childId },
      orderBy: { errorRate: "desc" },
    }),
    prisma.errorRecord.count({ where: { childId } }),
    prisma.errorRecord.count({ where: { childId, errorCategory: "대치" } }),
    prisma.errorRecord.count({ where: { childId, errorCategory: "탈락" } }),
    prisma.errorRecord.count({ where: { childId, errorCategory: "동화" } }),
    prisma.errorRecord.count({ where: { childId, errorCategory: "첨가" } }),
    getPhonemePracticeStats(childId), // §6-2: 진짜 성공률(성공÷전체시도)
  ]);

  // 설명·습득 시기가 있는 자음만 표시 — 과거 데이터에 남은 모음·ㅇ·잘못된 자모 행("유령 자모")은 숨긴다
  const weakPhonemes = weakPhonemesRaw.filter((w) => w.phoneme in PHONEME_HOW);

  // ── 데이터 부족 처리 ──────────────────────────────────────────────────────────
  if (totalCount < 10) {
    return (
      <div className="px-5 pt-10 max-w-lg mx-auto text-center">
        <BubbleCard>
          <div className="flex justify-center mb-3">
            <SoriMascot size={72} />
          </div>
          <p className="font-bold text-ink text-lg mb-2">데이터를 조금 더 모아 봐요</p>
          <p className="text-sm text-ink-muted leading-relaxed">
            현재 <span className="font-bold text-apricot-strong">{totalCount}개</span> 기록이 있어요.
            <br />10개 이상 입력하면 종합 분석이 가능해요.
          </p>
          <div className="h-3 bg-surface-sunken rounded-full mt-4 overflow-hidden">
            <div className="h-full bg-apricot rounded-full" style={{ width: `${(totalCount / 10) * 100}%` }} />
          </div>
          <p className="text-xs text-ink-muted mt-2">{totalCount} / 10개</p>
          <Link href="/dashboard/answer-note" className="inline-flex items-center justify-center gap-2 mt-5 h-11 px-5 bg-apricot text-on-apricot rounded-[var(--radius-md)] text-base font-bold">
            발음 분석 하러 가기
            <ArrowRight className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          </Link>
        </BubbleCard>
      </div>
    );
  }

  // ── 오류 유형 분포 계산 ───────────────────────────────────────────────────────
  const rawCategories = [
    { key: "대치", count: daechi },
    { key: "탈락", count: tallak },
    { key: "동화", count: donghwa },
    { key: "첨가", count: cheomga },
  ];
  // 4개 유형에 들지 않는 기록(미판정·패턴미인식 등)도 "아직 분류 중"으로 함께 보여 합계가 항상 100%가 되게 한다.
  const classified = rawCategories.reduce((s, c) => s + c.count, 0);
  const unclassified = Math.max(0, totalCount - classified);
  const withOther = unclassified > 0 ? [...rawCategories, { key: "기타", count: unclassified }] : rawCategories;
  // 최대잔여법: 반올림 오차로 합이 99·101%가 되지 않도록 소수 부분이 큰 항목부터 1%씩 배분
  const exact = withOther.map((c) => (totalCount > 0 ? (c.count / totalCount) * 100 : 0));
  const floors = exact.map(Math.floor);
  let spare = totalCount > 0 ? 100 - floors.reduce((s, n) => s + n, 0) : 0;
  [...exact.keys()]
    .sort((a, b) => (exact[b] - floors[b]) - (exact[a] - floors[a]))
    .forEach((i) => { if (spare > 0 && withOther[i].count > 0) { floors[i] += 1; spare -= 1; } });
  const categoryStats = withOther
    .map((c, i) => ({
      ...c,
      ...(CATEGORY_META[c.key] ?? CATEGORY_META["기타"]),
      pct: floors[i],
    }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  // ── 심각도별 음소 그룹핑 ──────────────────────────────────────────────────────
  const grouped = {
    집중교정필요: weakPhonemes.filter((w) => w.weaknessLevel === "집중교정필요"),
    꾸준한연습필요: weakPhonemes.filter((w) => w.weaknessLevel === "꾸준한연습필요"),
    관찰중: weakPhonemes.filter((w) => w.weaknessLevel === "관찰중"),
    정상범위: weakPhonemes.filter((w) => w.weaknessLevel === "정상범위"),
  };
  const hasAnyPhoneme = weakPhonemes.length > 0;

  // ── PhonemeTemplate 캐시 조회 (집중교정필요 우선, 없으면 꾸준한연습필요) ─────
  const prescriptionPhonemes = [
    ...grouped["집중교정필요"],
    ...grouped["꾸준한연습필요"],
  ].slice(0, 3).map((w) => w.phoneme);

  const templates = (
    await Promise.all(
      prescriptionPhonemes.map((p) =>
        prisma.phonemeTemplate.findFirst({
          where: { phoneme: p },
          select: { phoneme: true, errorType: true, rootCause: true, trainingStep1: true, recommendedWords: true, parentHint: true },
        })
      )
    )
  ).filter(Boolean) as NonNullable<Awaited<ReturnType<typeof prisma.phonemeTemplate.findFirst>>>[];

  // 처방전 합성 문장
  const topCategory = categoryStats[0] ?? null;
  const prescriptionContext = buildPrescriptionContext(
    child.name,
    weakPhonemes,
    topCategory ? { parentLabel: topCategory.parentLabel, pct: topCategory.pct, tip: topCategory.tip } : null,
  );

  const today = new Date().toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" });

  return (
    <div className="px-5 pt-6 md:px-8 md:pt-8 max-w-lg md:max-w-2xl mx-auto space-y-5 pb-8">

      {/* ── 헤더 ── */}
      <div>
        <Link href="/dashboard/answer-note" className="inline-flex items-center gap-1 min-h-11 text-sm text-ink-muted mb-1 hover:text-apricot-strong transition-colors">
          <ArrowLeft className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          발음 분석으로
        </Link>
        <h2 className="text-[22px] leading-[30px] font-bold tracking-[-0.015em] text-ink">종합 발음 리포트</h2>
        <p className="text-sm text-ink-muted mt-1">{child.name} · {totalCount}개 기록 기준 · {today}</p>
      </div>

      {/* ── 섹션 1: 발음 분석 요약 ── */}
      <BubbleCard>
        <h3 className="text-lg leading-[26px] font-bold tracking-[-0.01em] text-ink mb-4">발음 분석 요약</h3>
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-apricot-soft rounded-[var(--radius-md)] p-3 text-center">
            <p className="text-2xl font-bold text-apricot-strong">{weakPhonemes.length}</p>
            <p className="text-xs font-semibold text-ink mt-1">분석한 소리</p>
            <p className="text-xs text-ink-muted">종류</p>
          </div>
          <div className="bg-danger-soft rounded-[var(--radius-md)] p-3 text-center">
            <p className="text-2xl font-bold text-danger">{grouped["집중교정필요"].length + grouped["꾸준한연습필요"].length}</p>
            <p className="text-xs font-semibold text-ink mt-1">연습이 필요한</p>
            <p className="text-xs text-ink-muted">소리</p>
          </div>
          <div className="bg-leaf-soft rounded-[var(--radius-md)] p-3 text-center">
            <p className="text-2xl font-bold text-leaf">{grouped["관찰중"].length + grouped["정상범위"].length}</p>
            <p className="text-xs font-semibold text-ink mt-1">잘 따라오는</p>
            <p className="text-xs text-ink-muted">소리</p>
          </div>
        </div>
        <p className="text-xs text-ink-muted mt-3 text-center">
          분석한 소리 {weakPhonemes.length}종 = 연습이 필요한 {grouped["집중교정필요"].length + grouped["꾸준한연습필요"].length}종 + 잘 따라오는 {grouped["관찰중"].length + grouped["정상범위"].length}종 · 총 {totalCount}개 기록 기준
        </p>
      </BubbleCard>

      {/* ── 섹션 2: 오류 유형 분석 ── */}
      {categoryStats.length > 0 && (
        <BubbleCard>
          <h3 className="text-lg leading-[26px] font-bold tracking-[-0.01em] text-ink mb-1">발음 오류 유형 분석</h3>
          <p className="text-sm text-ink-muted mb-4 leading-relaxed">
            아이가 어떤 방식으로 소리를 틀리는지 분류한 결과예요.
            가장 많은 유형에 집중하면 효과적으로 도울 수 있어요.
          </p>
          <div className="space-y-4">
            {categoryStats.map((cat, i) => (
              <div key={cat.key} className={`rounded-[var(--radius-md)] p-3 ${i === 0 ? "bg-apricot-soft" : "bg-surface-sunken"}`}>
                {/* 제목 행 */}
                <div className="flex items-start justify-between mb-1 gap-1">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {i === 0 && (
                        <span className="text-xs font-bold bg-apricot text-on-apricot px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0">
                          가장 많아요
                        </span>
                      )}
                      <span className="text-sm font-bold text-ink whitespace-nowrap">{cat.parentLabel}</span>
                    </div>
                    <span className="text-xs text-ink-muted whitespace-nowrap">— {cat.label}</span>
                  </div>
                  <span className="text-sm font-bold text-ink flex-shrink-0 ml-1">{cat.pct}%</span>
                </div>
                {/* 바 */}
                <div className="h-2.5 bg-surface-raised rounded-full overflow-hidden mb-2">
                  <div className="h-full rounded-full" style={{ width: `${cat.pct}%`, backgroundColor: cat.barColor }} />
                </div>
                {/* 예시 + 설명 */}
                <p className="text-xs font-semibold text-ink mb-0.5">{cat.example}</p>
                <p className="text-xs text-ink-muted leading-relaxed">{cat.tip}</p>
              </div>
            ))}
          </div>
        </BubbleCard>
      )}

      {/* ── 섹션 3: 조음 발달 현황 ── */}
      {hasAnyPhoneme && (
        <BubbleCard>
          <h3 className="text-lg leading-[26px] font-bold tracking-[-0.01em] text-ink mb-1">조음 발달 현황</h3>
          <p className="text-sm text-ink-muted mb-4 leading-relaxed">
            부모님이 기록한 오답에서 각 소리가 얼마나 자주 나왔는지로 분류했어요.
            (발음 실패율이 아니라 오답 중 비중이에요.)
            언어재활사는 이 목록을 참고해 어디서부터 연습할지 판단해요.
          </p>
          <div className="space-y-3">
            {(["집중교정필요", "꾸준한연습필요", "관찰중", "정상범위"] as const).map((level) => {
              const group = grouped[level];
              if (group.length === 0) return null;
              const meta = LEVEL_META[level];
              return (
                <div key={level} className="rounded-[var(--radius-md)] p-3" style={{ backgroundColor: meta.bgColor }}>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <PastelBadge color={meta.color}>{meta.label}</PastelBadge>
                    <span className="text-xs text-ink-muted">{meta.sublabel}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {group.map((w) => {
                      const isTrainable = level === "집중교정필요" || level === "꾸준한연습필요";
                      const acc = practiceStats[w.phoneme];
                      const card = (
                        <div className="bg-surface-raised rounded-[var(--radius-md)] px-3.5 py-3 border border-line h-full">
                          <p className="text-xl font-extrabold text-ink leading-none mb-1.5">{w.phoneme}</p>
                          {PHONEME_AGE[w.phoneme] && (
                            <p className="text-xs text-ink-muted font-bold leading-none mb-1">
                              습득 {PHONEME_AGE[w.phoneme]}
                            </p>
                          )}
                          {/* §6-2: 연습 정확도 — 진짜 성공률(성공÷전체시도). 오답 분포와 달리 왜곡 없음 */}
                          {acc && acc.attempts >= 3 && (
                            <p className="text-xs font-bold leading-snug mb-1"
                              style={{ color: acc.accuracyPct >= 70 ? "var(--leaf)" : acc.accuracyPct >= 40 ? "var(--apricot-strong)" : "var(--danger)" }}>
                              연습 정확도 {acc.accuracyPct}% <span className="font-normal text-ink-muted">({acc.attempts}번 중 {acc.correct}번)</span>
                            </p>
                          )}
                          {PHONEME_HOW[w.phoneme] && (
                            <p className="text-xs text-ink-muted leading-snug">
                              {PHONEME_HOW[w.phoneme]}
                            </p>
                          )}
                          {isTrainable && (
                            <p className="inline-flex items-center gap-0.5 text-xs font-bold text-apricot-strong mt-1.5 leading-none">
                              대립쌍 훈련
                              <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden />
                            </p>
                          )}
                        </div>
                      );
                      return isTrainable ? (
                        <Link
                          key={w.phoneme}
                          href={`/dashboard/practice/minimal-pairs?phoneme=${encodeURIComponent(w.phoneme)}&childId=${child.id}`}
                          className="block h-full transition-transform active:scale-[0.98]"
                        >
                          {card}
                        </Link>
                      ) : (
                        <div key={w.phoneme} className="h-full">{card}</div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-ink-subtle text-right mt-2">최근 {Math.min(totalCount, 300)}개 기록 기준</p>
        </BubbleCard>
      )}

      {/* ── 섹션 4: 집중 훈련 처방전 ── */}
      {(prescriptionContext || templates.length > 0) && (
        <BubbleCard>
          <h3 className="text-lg leading-[26px] font-bold tracking-[-0.01em] text-ink mb-3">집중 훈련 처방전</h3>

          {/* 종합 소견 — 오류 유형 + 약점 음소를 연결해서 설명 */}
          {prescriptionContext && (
            <div className="bg-surface-sunken rounded-[var(--radius-md)] px-4 py-3 mb-4">
              <p className="text-xs font-bold text-ink-muted mb-1">종합 소견</p>
              <p className="text-sm text-ink leading-relaxed">
                {prescriptionContext.split("**").map((part, i) =>
                  i % 2 === 1 ? <strong key={i}>{part}</strong> : part
                )}
              </p>
            </div>
          )}

          {/* 음소별 처방 (PhonemeTemplate 캐시) */}
          {templates.length > 0 ? (
            <div className="space-y-4">
              <p className="text-xs font-bold text-ink-muted">음소별 연습 처방</p>
              {templates.map((t, idx) => {
                let words: string[] = [];
                try { words = JSON.parse(t.recommendedWords).slice(0, 5); } catch {}
                const how = PHONEME_HOW[t.phoneme];
                return (
                  <div key={t.phoneme} className="border-b border-line pb-4 last:border-0 last:pb-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-6 h-6 rounded-[var(--radius-sm)] bg-apricot-soft text-apricot-strong text-xs font-extrabold grid place-items-center flex-shrink-0">
                        {idx + 1}
                      </span>
                      <PastelBadge color="peach">{t.phoneme} 소리</PastelBadge>
                    </div>
                    {/* 이 소리가 왜 어려운지 */}
                    {how && (
                      <p className="text-xs text-ink-muted mb-2 pl-8">{how}</p>
                    )}
                    {t.parentHint && (
                      <p className="flex items-start gap-1 text-xs font-semibold text-sky-strong mb-2 pl-8">
                        <Lightbulb className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden />
                        <span>{t.parentHint}</span>
                      </p>
                    )}
                    <p className="text-xs text-ink leading-relaxed mb-2 pl-8">{t.rootCause}</p>
                    <div className="bg-surface-sunken rounded-[var(--radius-sm)] px-3 py-2 ml-8">
                      <p className="text-xs font-bold text-apricot-strong mb-1">첫 번째 연습 단계</p>
                      <p className="text-xs text-ink leading-relaxed">{t.trainingStep1?.replace(/^【[^】]*】\s*/, "")}</p>
                    </div>
                    {words.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2 ml-8">
                        {words.map((w) => (
                          <span key={w} className="text-xs bg-surface-sunken text-ink font-semibold px-2.5 py-1 rounded-full">
                            {w}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-ink-muted text-center py-3">
              발음 분석을 더 많이 입력하면 맞춤 처방이 생성돼요
            </p>
          )}
        </BubbleCard>
      )}

    </div>
  );
}
