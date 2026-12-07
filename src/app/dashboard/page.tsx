import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSelectedChildId } from "@/lib/child-cookie";
import Link from "next/link";
import { BubbleCard } from "@/components/ui/BubbleCard";
import { BubbleButton } from "@/components/ui/BubbleButton";

// 항상 최신 DB 데이터를 가져옴 (캐시 비활성화)
export const dynamic = "force-dynamic";
import { SoriMascot } from "@/components/ui/SoriMascot";
import { ActivityCalendar } from "@/components/dashboard/ActivityCalendar";
import { getKSTDateString } from "@/lib/kst-utils";
import { ArrowRight, ChartNoAxesColumn, Check, Flame, Sun } from "lucide-react";

export default async function DashboardHome() {
  const session = await auth();
  const userId = session!.user!.id!;
  const isGuest = session?.user?.isGuest === true;

  // ── 게스트: 발음 분석으로 바로 안내 ───────────────────────────────────────
  if (isGuest) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center">
        <SoriMascot size={120} variant="full" animated />
        <h2 className="text-2xl font-black text-ink mt-4 mb-2">체험 모드예요</h2>
        <p className="text-sm text-ink-muted mb-6 leading-relaxed">
          발음 분석 기능을 바로 사용해 볼 수 있어요.<br />
          기록 저장은 회원가입 후 가능해요.
        </p>
        <div className="flex flex-col gap-3 w-full max-w-xs">
          <Link href="/dashboard/answer-note">
            <BubbleButton variant="peach" size="lg" className="w-full">
              발음 분석 체험하기
            </BubbleButton>
          </Link>
          <Link href="/signup">
            <BubbleButton variant="white" size="md" className="w-full">
              회원가입하고 모든 기능 이용하기
            </BubbleButton>
          </Link>
        </div>
      </div>
    );
  }

  // 아이 목록 + 선택 ID 병렬 조회
  const [children, savedId] = await Promise.all([
    prisma.child.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, mascotLevel: true, image: true, streakDays: true, totalWords: true },
    }),
    getSelectedChildId(),
  ]);

  if (children.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center">
        <SoriMascot size={72} />
        <h2 className="text-2xl font-black text-ink mt-4 mb-2">아이를 등록해주세요</h2>
        <p className="text-ink-muted mb-6">아이 정보를 입력하면 맞춤 연습을 시작할 수 있어요</p>
        <Link href="/onboarding">
          <BubbleButton variant="peach" size="lg">아이 등록하기</BubbleButton>
        </Link>
      </div>
    );
  }

  const child = children.find((c) => c.id === savedId) ?? children[0];

  // 3개 독립 쿼리 병렬 실행
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  const calendarStart = new Date();
  calendarStart.setDate(calendarStart.getDate() - 14);

  const [reviewDueCount, recentSessions, calendarRecords] = await Promise.all([
    // ── 오늘 복습 개수 (SM-2)
    prisma.reviewSchedule.count({
      where: { childId: child.id, isLearned: false, nextReviewAt: { lte: todayEnd } },
    }),
    // ── 최근 연습 기록 (5개)
    prisma.practiceSession.findMany({
      where: { userId, childId: child.id },
      orderBy: { startedAt: "desc" },
      take: 5,
      include: {
        child: { select: { name: true } },
        wordRecords: {
          select: { targetWord: true },
          orderBy: { practicedAt: "asc" },
        },
      },
    }),
    // ── 활동 캘린더 데이터 (2주)
    prisma.wordRecord.findMany({
      where: {
        session: { childId: child.id },
        practicedAt: { gte: calendarStart },
      },
      select: { practicedAt: true },
    }),
  ]);

  // UTC+9(KST) 기준으로 날짜별 카운트 집계
  const calendarMap: Record<string, number> = {};
  for (const r of calendarRecords) {
    const date = getKSTDateString(r.practicedAt);
    calendarMap[date] = (calendarMap[date] ?? 0) + 1;
  }
  const calendarData = Object.entries(calendarMap).map(([date, count]) => ({ date, count }));

  // ── 전체 연습일 수 (기간 제한 없이 고유 날짜 카운트) ─────────────────────────
  const allSessions = await prisma.practiceSession.findMany({
    where: { childId: child.id },
    select: { startedAt: true },
  });
  const practiceDateSet = new Set<string>();
  for (const s of allSessions) {
    practiceDateSet.add(getKSTDateString(s.startedAt));
  }
  const totalPracticeDays = practiceDateSet.size;
  // 오늘(KST) 연습 세션이 있으면 루틴 완료로 간주
  const routineDoneToday = practiceDateSet.has(getKSTDateString(new Date()));

  return (
    <div className="px-5 pt-6 md:pt-8 md:px-8 max-w-lg md:max-w-5xl mx-auto">

      <div className="flex flex-col gap-5 md:grid md:grid-cols-2 md:gap-8">

        {/* ── 왼쪽 컬럼 ─────────────────────────────────────────── */}
        <div className="flex flex-col gap-5">

          {/* 인사 + 마스코트 */}
          <div className="flex items-center gap-3">
            <MascotAvatar level={child.mascotLevel} image={child.image} />
            <div>
              <p className="text-sm text-ink-muted">안녕하세요</p>
              <h2 className="text-xl font-black text-ink">{child.name} 성장 중</h2>
            </div>
            <div className="ml-auto flex items-center gap-1 bg-apricot-soft text-apricot-strong rounded-full px-3 h-8">
              <Flame className="w-4 h-4" strokeWidth={1.75} aria-hidden />
              <span className="font-bold text-sm">{child.streakDays}일</span>
            </div>
          </div>

          {/* 요약 통계 */}
          <div className="grid grid-cols-3 gap-3">
            <StatMini value={child.totalWords} label="단어" />
            <StatMini value={child.streakDays} label="연속" />
            <StatMini value={totalPracticeDays} label="연습일" />
          </div>

          {/* 활동 캘린더 */}
          <BubbleCard>
            <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
              <p className="font-bold text-ink">연습 기록 (2주)</p>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-[4px] bg-surface-sunken" />
                  <span className="text-xs text-ink-muted">미연습</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded-[4px] bg-apricot" />
                  <span className="text-xs text-ink-muted">연습</span>
                </div>
              </div>
            </div>
            <ActivityCalendar data={calendarData} />
          </BubbleCard>

        </div>

        {/* ── 오른쪽 컬럼 ───────────────────────────────────────── */}
        <div className="flex flex-col gap-5">

          {/* 오늘의 루틴 CTA — 복습→집중연습→보상 자동 시퀀스 (하루 5~7분) */}
          <Link href="/dashboard/routine" className="block">
            <BubbleCard
              padding="sm"
              color={routineDoneToday ? "mint" : "peach"}
              className="flex items-center gap-3 cursor-pointer hover:brightness-[0.98] transition"
            >
              {routineDoneToday ? (
                <Check className="w-6 h-6 text-leaf flex-shrink-0" strokeWidth={1.75} aria-hidden />
              ) : (
                <Sun className="w-6 h-6 text-apricot-strong flex-shrink-0" strokeWidth={1.75} aria-hidden />
              )}
              <div className="flex-1">
                <p className="font-black text-ink">
                  {routineDoneToday ? "오늘 루틴 완료!" : "오늘의 루틴 시작"}
                </p>
                <p className="text-xs text-ink-muted mt-0.5">
                  {routineDoneToday
                    ? "내일 또 만나요 — 한 번 더 하고 싶으면 눌러 주세요"
                    : reviewDueCount > 0
                      ? `복습 ${reviewDueCount}개 + 집중 연습 · 약 5분`
                      : "집중 연습 · 약 5분"}
                </p>
              </div>
              {!routineDoneToday && (
                <span className="flex items-center gap-1 h-9 px-3 rounded-[var(--radius-md)] bg-apricot text-on-apricot text-sm font-bold flex-shrink-0">
                  GO
                  <ArrowRight className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                </span>
              )}
            </BubbleCard>
          </Link>

          {/* 주간 리포트 진입 */}
          <Link href="/dashboard/report" className="block">
            <BubbleCard
              padding="sm"
              className="flex items-center gap-3 cursor-pointer hover:bg-surface-sunken! transition-colors"
            >
              <ChartNoAxesColumn className="w-6 h-6 text-sky-strong flex-shrink-0" strokeWidth={1.75} aria-hidden />
              <div className="flex-1">
                <p className="font-black text-ink">주간 리포트</p>
                <p className="text-xs text-ink-muted mt-0.5">
                  이번 주 연습 성과와 다음 주 코칭을 확인해요
                </p>
              </div>
              <span className="text-xs text-ink-muted font-bold">보기 →</span>
            </BubbleCard>
          </Link>

          {/* 최근 연습 기록 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-ink">최근 연습</h3>
              <Link href="/dashboard/progress">
                <span className="text-xs text-apricot-strong font-semibold">전체 보기 →</span>
              </Link>
            </div>

            {recentSessions.length === 0 ? (
              <div className="p-5 border border-dashed border-line-strong rounded-[var(--radius-lg)]">
                <p className="text-base font-bold text-ink">아직 연습 기록이 없어요</p>
                <p className="text-sm text-ink-muted mt-1">첫 연습을 시작해 보세요</p>
              </div>
            ) : (() => {
              // 날짜별로 그 날 연습한 모든 단어 합치기 (중복 제거, 순서 유지)
              const dateMap = new Map<string, string[]>();
              for (const s of recentSessions) {
                // 서버는 UTC — KST로 변환 안 하면 한국 새벽 연습이 전날로 표시됨
                const label = new Date(s.startedAt).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" });
                if (!dateMap.has(label)) dateMap.set(label, []);
                const arr = dateMap.get(label)!;
                for (const w of s.wordRecords) {
                  if (!arr.includes(w.targetWord)) arr.push(w.targetWord);
                }
              }
              // 최신순 유지(원본 sort가 startedAt desc)
              const groups: { dateLabel: string; words: string[] }[] = [];
              for (const [dateLabel, words] of dateMap) groups.push({ dateLabel, words });

              const MAX_CHIPS = 6; // 줄 넘침 방지

              return (
                <BubbleCard padding="sm">
                  {groups.map((group, gi) => {
                    const isLastGroup = gi === groups.length - 1;
                    const visible = group.words.slice(0, MAX_CHIPS);
                    const remaining = group.words.length - visible.length;
                    return (
                      <div key={group.dateLabel}>
                        {/* 날짜 구분선 */}
                        <div className={`flex items-center gap-3 ${gi > 0 ? "mt-1" : ""} py-2`}>
                          <div className="h-[1px] flex-1 bg-line" />
                          <span className="text-xs font-bold text-ink-muted">{group.dateLabel}</span>
                          <div className="h-[1px] flex-1 bg-line" />
                        </div>
                        {/* 해당 날짜의 단어 모음 */}
                        <div className={`flex items-start gap-3 py-3 px-1 ${!isLastGroup ? "border-b border-line" : ""}`}>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-ink-muted mb-1.5">
                              {group.words.length}개 단어
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {visible.map((w) => (
                                <span
                                  key={w}
                                  className="inline-block text-xs font-semibold text-ink bg-surface-raised border border-line rounded-full px-2.5 py-0.5"
                                >
                                  {w}
                                </span>
                              ))}
                              {remaining > 0 && (
                                <span className="inline-block text-xs font-semibold text-ink-muted bg-surface-sunken rounded-full px-2.5 py-0.5">
                                  외 {remaining}개
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </BubbleCard>
              );
            })()}
          </div>

        </div>
      </div>
    </div>
  );
}

function StatMini({ value, label }: { value: number; label: string }) {
  return (
    <BubbleCard padding="sm" className="text-center">
      <p className="text-xl font-black text-ink">{value}</p>
      <p className="text-xs text-ink-muted">{label}</p>
    </BubbleCard>
  );
}

function MascotAvatar({ level, image }: { level: number; image?: string | null }) {
  return (
    <div className="relative flex-shrink-0">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt="아이 프로필"
          className="w-14 h-14 rounded-full object-cover border-2 border-apricot"
        />
      ) : (
        <SoriMascot size={56} variant="logo" animated={false} />
      )}
      <span className="absolute -bottom-1 -right-1 bg-apricot text-on-apricot text-xs font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center">
        {level}
      </span>
    </div>
  );
}
