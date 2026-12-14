"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Check, CircleAlert, Megaphone, Play, RotateCcw, RotateCw, Square, Stethoscope } from "lucide-react";
import { SoriMascot } from "@/components/ui/SoriMascot";

// ─── 타입 ────────────────────────────────────────────────────────
interface AdminStats {
  users: {
    total: number;
    newThisMonth: number;
    premium: number;
    free: number;
    activeChildren7d: number;
  };
  analysis: {
    totalErrorRecords: number;
    totalGeminiCalls: number;
    cacheHitTotal: number;
    cacheItemCount: number;
    cacheHitRate: number;
  };
  engagement: {
    sessions7d: number;
    words7d: number;
    accuracy7d: number | null;
    pushSubscribers: number;
  };
  retention: {
    cohortSize: number;
    retained: number;
    rate: number | null;
  };
  monthlyGemini: { month: string; count: number }[];
  children: {
    total: number;
    ageDistribution: { label: string; count: number }[];
    genderDistribution: { label: string; count: number }[];
  };
  hourlyUsage: { hour: number; count: number }[];
  weekdayUsage: { day: string; count: number }[];
  topCachedWords: {
    targetWord: string;
    childPronunciation: string;
    hitCount: number;
    errorType: string;
    errorCategory: string;
  }[];
  errorCategories: { category: string; count: number }[];
  errorTypes: { type: string; count: number }[];
  weakPhonemes: { phoneme: string; errorCount: number }[];
  dailySignups: { date: string; count: number }[];
  generatedAt: string;
}

// ─── 하위 컴포넌트 ───────────────────────────────────────────────

function KpiCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="rounded-[var(--radius-lg)] p-4 border border-line bg-surface-raised flex flex-col gap-1">
      <p
        className="text-2xl font-bold tracking-[-0.01em]"
        style={{ color: accent ?? "var(--ink)" }}
      >
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
      <p className="text-sm font-semibold text-ink">{label}</p>
      {sub && <p className="text-xs text-ink-muted">{sub}</p>}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-base font-bold tracking-[-0.01em] text-ink mb-3">{children}</h2>
  );
}

function BarRow({
  label,
  count,
  maxCount,
  color = "var(--apricot)",
  labelWidth = "w-12",
}: {
  label: string;
  count: number;
  maxCount: number;
  color?: string;
  labelWidth?: string;
}) {
  const pct = maxCount > 0 ? (count / maxCount) * 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <span className={`text-xs text-ink-muted ${labelWidth} text-right shrink-0`}>
        {label}
      </span>
      <div className="flex-1 h-4 bg-surface-sunken rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-xs text-ink-muted w-10 text-right shrink-0">
        {count.toLocaleString()}
      </span>
    </div>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-[var(--radius-lg)] p-5 border border-line bg-surface-raised ${className}`}>
      {children}
    </div>
  );
}

// 일별 가입자 미니 스파크라인
function SignupSparkline({ data }: { data: { date: string; count: number }[] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <div className="flex items-end gap-0.5 h-12">
      {data.map((d, i) => {
        const pct = (d.count / max) * 100;
        const isToday = i === data.length - 1;
        return (
          <div
            key={d.date}
            className="flex-1 rounded-t-sm transition-all"
            style={{
              height: `${Math.max(pct, 4)}%`,
              backgroundColor: isToday ? "var(--apricot-strong)" : d.count > 0 ? "var(--apricot)" : "var(--line)",
            }}
            title={`${d.date}: ${d.count}명`}
          />
        );
      })}
    </div>
  );
}

// ─── 메인 페이지 ─────────────────────────────────────────────────
export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    setError("");
    try {
      const res = await fetch("/api/admin/stats");
      if (!res.ok) throw new Error("통계 조회 실패");
      setStats(await res.json());
    } catch {
      setError("데이터를 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-8 h-8 rounded-full border-4 border-apricot border-t-transparent animate-spin" />
        <p className="text-sm text-ink-muted font-semibold">통계 불러오는 중...</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <p className="flex items-center gap-2 text-sm text-danger font-semibold">
          <CircleAlert className="w-6 h-6 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
        <button
          onClick={() => fetchStats()}
          className="inline-flex items-center gap-1.5 h-11 px-5 rounded-[var(--radius-md)] text-sm font-bold bg-apricot text-on-apricot hover:brightness-95 outline-none focus-visible:shadow-[var(--focus-ring)] transition-[filter]"
        >
          <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          다시 시도
        </button>
      </div>
    );
  }

  const { users, analysis, engagement, retention, monthlyGemini, children, hourlyUsage,
    weekdayUsage, topCachedWords, errorCategories, errorTypes, weakPhonemes,
    dailySignups, generatedAt } = stats;

  const boyCount  = children.genderDistribution.find((g) => g.label === "남아")?.count ?? 0;
  const girlCount = children.genderDistribution.find((g) => g.label === "여아")?.count ?? 0;
  const unknownCount = children.genderDistribution.find((g) => g.label === "미입력")?.count ?? 0;
  const genderTotal = boyCount + girlCount + unknownCount;
  const boyPct  = genderTotal > 0 ? Math.round((boyCount  / genderTotal) * 100) : 0;
  const girlPct = genderTotal > 0 ? Math.round((girlCount / genderTotal) * 100) : 0;

  const maxHour = Math.max(...hourlyUsage.map((h) => h.count), 1);
  const maxDay  = Math.max(...weekdayUsage.map((d) => d.count), 1);
  const maxAge  = Math.max(...children.ageDistribution.map((a) => a.count), 1);
  const maxErr  = Math.max(...errorTypes.map((e) => e.count), 1);
  const maxPhon = Math.max(...weakPhonemes.map((p) => p.errorCount), 1);

  const conversionRate =
    users.total > 0 ? ((users.premium / users.total) * 100).toFixed(1) : "0.0";

  const updatedAt = new Date(generatedAt).toLocaleString("ko-KR", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });

  return (
    <div className="px-4 pt-6 pb-16 max-w-5xl mx-auto space-y-8">

      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[22px] leading-[30px] font-bold tracking-[-0.015em] text-ink">대시보드</h1>
          <p className="text-xs text-ink-muted mt-0.5">업데이트: {updatedAt} (KST)</p>
        </div>
        <button
          onClick={() => fetchStats(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 h-11 px-4 rounded-[var(--radius-md)] text-sm font-semibold bg-surface-raised border border-line-strong text-ink hover:bg-surface-sunken outline-none focus-visible:shadow-[var(--focus-ring)] transition-colors disabled:opacity-50"
        >
          <RotateCw className={`w-5 h-5 ${refreshing ? "animate-spin" : ""}`} strokeWidth={1.75} aria-hidden />
          새로고침
        </button>
      </div>

      {/* ── KPI 카드 ────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="총 회원수" value={users.total} sub={`이번 달 +${users.newThisMonth}명`} />
        <KpiCard label="프리미엄 구독" value={users.premium} sub={`전환율 ${conversionRate}%`} accent="var(--apricot-strong)" />
        <KpiCard label="무료 회원" value={users.free} />
        <KpiCard label="활성 아이 (7일)" value={users.activeChildren7d} sub="오답 입력 기준" accent="var(--leaf)" />
      </div>

      {/* ── 학습 활동 KPI (최근 7일) ─────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="연습 세션 (7일)" value={engagement?.sessions7d ?? 0} />
        <KpiCard label="연습 단어 (7일)" value={engagement?.words7d ?? 0} />
        <KpiCard
          label="평균 정확도 (7일)"
          value={engagement?.accuracy7d === null || engagement === undefined ? "—" : `${engagement.accuracy7d}%`}
          accent="var(--leaf)"
        />
        <KpiCard label="푸시 구독 기기" value={engagement?.pushSubscribers ?? 0} accent="var(--sky-strong)" />
      </div>

      {/* ── 리텐션 + Gemini 월별 추이 ───────────────────────────── */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <SectionTitle>7일 리텐션 (재방문율)</SectionTitle>
          {retention?.cohortSize === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">
              코호트 데이터가 아직 없어요 (가입 후 7일이 지난 일반 회원 기준)
            </p>
          ) : (
            <div className="flex items-center gap-5">
              <p
                className="text-4xl font-bold tracking-[-0.02em]"
                style={{
                  color: (retention?.rate ?? 0) >= 40 ? "var(--leaf)"
                       : (retention?.rate ?? 0) >= 20 ? "var(--apricot-strong)" : "var(--danger)",
                }}
              >
                {retention?.rate ?? 0}%
              </p>
              <div className="text-xs text-ink-muted leading-relaxed">
                최근 가입자 <b>{retention?.cohortSize}</b>명 중 <b>{retention?.retained}</b>명이
                <br />
                가입 후 7일 안에 다시 와서 연습했어요
                <br />
                <span className="text-xs text-ink-muted">
                  (가입 7~37일 전 코호트 · 테스트 계정 제외)
                </span>
              </div>
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle>Gemini 호출 월별 추이 (6개월)</SectionTitle>
          <div className="flex items-end gap-2 h-24">
            {monthlyGemini?.map((m) => {
              const max = Math.max(...monthlyGemini.map((x) => x.count), 1);
              const pct = (m.count / max) * 100;
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-semibold text-ink-muted">
                    {m.count.toLocaleString()}
                  </span>
                  <div
                    className="w-full rounded-t-[var(--radius-sm)] transition-all"
                    style={{
                      height: `${Math.max(pct, 3)}%`,
                      backgroundColor: "var(--sky-strong)",
                      opacity: 0.4 + (pct / 100) * 0.6,
                    }}
                  />
                  <span className="text-xs text-ink-muted">{m.month.slice(5)}월</span>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-ink-muted mt-2">
            Flash 기준 1,000회 ≈ $1 미만 — 캐시 히트는 호출에 포함되지 않음
          </p>
        </Card>
      </div>

      {/* ── AI 분석 현황 ─────────────────────────────────────────── */}
      <Card>
        <SectionTitle>AI 분석 현황</SectionTitle>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-2xl font-bold text-ink">
              {analysis.totalErrorRecords.toLocaleString()}
            </p>
            <p className="text-xs text-ink-muted mt-1 font-semibold">총 오답 입력</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-sky-strong">
              {analysis.totalGeminiCalls.toLocaleString()}
            </p>
            <p className="text-xs text-ink-muted mt-1 font-semibold">Gemini 호출</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-leaf">
              {analysis.cacheHitTotal.toLocaleString()}
            </p>
            <p className="text-xs text-ink-muted mt-1 font-semibold">캐시 히트</p>
          </div>
          <div className="text-center">
            <p
              className="text-2xl font-bold"
              style={{
                color: analysis.cacheHitRate >= 70 ? "var(--leaf)"
                     : analysis.cacheHitRate >= 40 ? "var(--apricot-strong)"
                     : "var(--danger)",
              }}
            >
              {analysis.cacheHitRate}%
            </p>
            <p className="text-xs text-ink-muted mt-1 font-semibold">캐시 히트율</p>
          </div>
        </div>
        {/* 히트율 게이지 */}
        <div className="mt-4">
          <div className="h-3 bg-surface-sunken rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${analysis.cacheHitRate}%`,
                backgroundColor: analysis.cacheHitRate >= 70 ? "var(--leaf)"
                               : analysis.cacheHitRate >= 40 ? "var(--apricot)"
                               : "var(--danger)",
              }}
            />
          </div>
          <div className="flex justify-between mt-1">
            <span className="text-xs text-ink-muted">캐시 항목 {analysis.cacheItemCount.toLocaleString()}개 저장됨</span>
            <span className="text-xs text-ink-muted">
              절감된 Gemini 호출 {analysis.cacheHitTotal.toLocaleString()}회
            </span>
          </div>
        </div>
      </Card>

      {/* ── 신규 가입 추이 + 성별 분포 ───────────────────────────── */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <SectionTitle>신규 가입 추이 (최근 30일)</SectionTitle>
          <SignupSparkline data={dailySignups} />
          <div className="flex justify-between mt-2">
            <span className="text-xs text-ink-muted">
              {dailySignups[0]?.date.slice(5)}
            </span>
            <span className="text-xs text-ink font-semibold">
              총 {dailySignups.reduce((s, d) => s + d.count, 0)}명
            </span>
            <span className="text-xs text-ink-muted">
              {dailySignups[dailySignups.length - 1]?.date.slice(5)}
            </span>
          </div>
        </Card>

        <Card>
          <SectionTitle>아이 성별 분포 (총 {children.total}명)</SectionTitle>
          {genderTotal === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">데이터 없음</p>
          ) : (
            <div className="space-y-4">
              {/* 게이지 바 */}
              <div>
                <div className="flex h-8 rounded-[var(--radius-sm)] overflow-hidden">
                  {boyPct > 0 && (
                    <div
                      className="flex items-center justify-center text-xs font-bold text-white transition-all"
                      style={{ width: `${boyPct}%`, backgroundColor: "var(--sky-strong)" }}
                    >
                      {boyPct >= 15 && `${boyPct}%`}
                    </div>
                  )}
                  {girlPct > 0 && (
                    <div
                      className="flex items-center justify-center text-xs font-bold text-on-apricot transition-all"
                      style={{ width: `${girlPct}%`, backgroundColor: "var(--apricot)" }}
                    >
                      {girlPct >= 15 && `${girlPct}%`}
                    </div>
                  )}
                  {unknownCount > 0 && (
                    <div
                      className="flex-1 flex items-center justify-center text-xs font-semibold text-ink-muted"
                      style={{ backgroundColor: "var(--surface-sunken)" }}
                    >
                      미입력
                    </div>
                  )}
                </div>
              </div>
              {/* 수치 */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-sky-soft rounded-[var(--radius-md)] py-3">
                  <p className="text-lg font-bold text-sky-strong">{boyCount.toLocaleString()}</p>
                  <p className="text-xs text-ink-muted font-semibold mt-0.5">남아</p>
                </div>
                <div className="bg-apricot-soft rounded-[var(--radius-md)] py-3">
                  <p className="text-lg font-bold text-apricot-strong">{girlCount.toLocaleString()}</p>
                  <p className="text-xs text-ink-muted font-semibold mt-0.5">여아</p>
                </div>
                <div className="bg-surface-sunken rounded-[var(--radius-md)] py-3">
                  <p className="text-lg font-bold text-ink-muted">{unknownCount.toLocaleString()}</p>
                  <p className="text-xs text-ink-muted font-semibold mt-0.5">미입력</p>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* ── 아이 연령 분포 ────────────────────────────────────────── */}
      <Card>
        <SectionTitle>아이 연령 분포 (총 {children.total}명)</SectionTitle>
        <div className="grid md:grid-cols-2 gap-x-8 gap-y-1.5">
          {children.ageDistribution.map(({ label, count }) => (
            <BarRow
              key={label}
              label={label}
              count={count}
              maxCount={maxAge}
              color="var(--sun)"
              labelWidth="w-16"
            />
          ))}
        </div>
      </Card>

      {/* ── 시간대별 + 요일별 ────────────────────────────────────── */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <SectionTitle>시간대별 사용량 (최근 30일·KST)</SectionTitle>
          <div className="space-y-1">
            {hourlyUsage
              .filter((_, i) => i % 1 === 0)
              .map(({ hour, count }) => (
                <BarRow
                  key={hour}
                  label={`${String(hour).padStart(2, "0")}시`}
                  count={count}
                  maxCount={maxHour}
                  color="var(--apricot)"
                  labelWidth="w-10"
                />
              ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <SectionTitle>요일별 사용량 (최근 30일)</SectionTitle>
            <div className="space-y-1.5">
              {weekdayUsage.map(({ day, count }) => (
                <BarRow
                  key={day}
                  label={day}
                  count={count}
                  maxCount={maxDay}
                  color="var(--sky-strong)"
                  labelWidth="w-5"
                />
              ))}
            </div>
          </Card>

          {/* 오류 유형 분포 */}
          <Card>
            <SectionTitle>오류 카테고리</SectionTitle>
            {errorCategories.length === 0 ? (
              <p className="text-xs text-ink-muted">데이터 없음</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {errorCategories.map(({ category, count }) => (
                  <div key={category} className="bg-surface-sunken rounded-[var(--radius-md)] p-3 text-center">
                    <p className="text-lg font-bold text-ink">
                      {count.toLocaleString()}
                    </p>
                    <p className="text-xs text-ink-muted font-semibold mt-0.5">{category}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* ── 오류 유형 Top 10 + 약점 음소 ────────────────────────── */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <SectionTitle>오류 유형 Top 10</SectionTitle>
          {errorTypes.length === 0 ? (
            <p className="text-xs text-ink-muted">데이터 없음</p>
          ) : (
            <div className="space-y-1.5">
              {errorTypes.map(({ type, count }) => (
                <BarRow
                  key={type}
                  label={type}
                  count={count}
                  maxCount={maxErr}
                  color="var(--danger)"
                  labelWidth="w-16"
                />
              ))}
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle>약점 음소 Top 10</SectionTitle>
          {weakPhonemes.length === 0 ? (
            <p className="text-xs text-ink-muted">데이터 없음</p>
          ) : (
            <div className="space-y-1.5">
              {weakPhonemes.map(({ phoneme, errorCount }) => (
                <BarRow
                  key={phoneme}
                  label={phoneme}
                  count={errorCount}
                  maxCount={maxPhon}
                  color="var(--leaf)"
                  labelWidth="w-6"
                />
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* ── 단어쌍 캐시 Top 10 ──────────────────────────────────── */}
      <Card>
        <SectionTitle>자주 조회된 단어쌍 캐시 Top 10</SectionTitle>
        {topCachedWords.length === 0 ? (
          <div className="grid grid-cols-[72px_1fr] gap-4 items-center p-5 border border-dashed border-line-strong rounded-[var(--radius-lg)]">
            <SoriMascot size={72} />
            <div>
              <p className="text-base font-bold text-ink">캐시 데이터가 없어요</p>
              <p className="text-sm text-ink-muted mt-1">
                오답이 입력되면 자동으로 누적됩니다
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="text-left py-2 pr-4 text-xs font-semibold text-ink-muted">순위</th>
                  <th className="text-left py-2 pr-4 text-xs font-semibold text-ink-muted">목표 단어</th>
                  <th className="text-left py-2 pr-4 text-xs font-semibold text-ink-muted">아이 발음</th>
                  <th className="text-left py-2 pr-4 text-xs font-semibold text-ink-muted">오류 유형</th>
                  <th className="text-right py-2 text-xs font-semibold text-ink-muted">조회수</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {topCachedWords.map((w, i) => (
                  <tr key={i} className="hover:bg-surface-sunken">
                    <td className="py-2 pr-4">
                      <span
                        className={`text-xs font-bold ${
                          i === 0 ? "text-apricot-strong" : "text-ink-muted"
                        }`}
                      >
                        {i + 1}위
                      </span>
                    </td>
                    <td className="py-2 pr-4 font-semibold text-ink">{w.targetWord}</td>
                    <td className="py-2 pr-4 text-apricot-strong font-semibold">{w.childPronunciation}</td>
                    <td className="py-2 pr-4">
                      <span className="inline-flex items-center h-6 px-2 rounded-full text-xs font-semibold bg-surface-sunken text-ink">
                        {w.errorType}
                      </span>
                    </td>
                    <td className="py-2 text-right font-bold text-ink">
                      {w.hitCount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ── DB 대량 시딩 ─────────────────────────────────────────── */}
      <BulkSeedPanel />

      {/* ── 훈련법 고도화 재생성 ──────────────────────────────────── */}
      <RegenerateTemplatesPanel />

      {/* ── 관리 바로가기 ─────────────────────────────────────────── */}
      <Card className="border-dashed">
        <SectionTitle>관리 작업</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {[
            { href: "/admin/announcements", label: "공지사항 관리", icon: Megaphone },
            { href: "/admin/centers",       label: "센터 관리",     icon: Stethoscope },
          ].map(({ href, label, icon: Icon }) => (
            <a
              key={href}
              href={href}
              className="inline-flex items-center gap-1.5 h-11 px-4 rounded-[var(--radius-md)] text-sm font-semibold text-ink bg-surface-raised border border-line-strong hover:bg-surface-sunken outline-none focus-visible:shadow-[var(--focus-ring)] transition-colors"
            >
              <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              {label}
            </a>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ─── 대량 시딩 패널 ──────────────────────────────────────────────

interface BulkStatus {
  totalPatterns: number;
  donePatterns: number;
  remainingPatterns: number;
  totalWordPairs: number;
  targetWordPairs: number;
  nextBatch: { phoneme: string; position: string; errorType: string }[];
}

// ─── 훈련법 고도화 재생성 패널 ──────────────────────────────────────────────
function RegenerateTemplatesPanel() {
  const [total, setTotal] = useState<number | null>(null);
  const [done, setDone] = useState(0);
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const stopRef = useRef(false);

  useEffect(() => {
    fetch("/api/admin/seed-templates")
      .then((r) => r.json())
      .then((d) => setTotal(d.total ?? d.done + d.remaining));
  }, []);

  const runBatch = useCallback(async () => {
    const res = await fetch("/api/admin/seed-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit: 20, force: true }),
    });
    return res.ok ? await res.json() : null;
  }, []);

  const handleStart = useCallback(async () => {
    if (running) return;
    setRunning(true);
    stopRef.current = false;
    setDone(0);
    setLog([]);

    let processed = 0;
    const totalCount = total ?? 325;

    while (processed < totalCount && !stopRef.current) {
      const data = await runBatch();
      if (!data) break;
      processed += data.success ?? 0;
      const pct = Math.round((processed / totalCount) * 100);
      const ts = new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setDone(processed);
      setLog((prev) => [
        `[${ts}] ${data.success}개 업데이트 · 누적 ${processed}/${totalCount} (${pct}%)${data.failed > 0 ? ` · 실패 ${data.failed}개` : ""}`,
        ...prev,
      ].slice(0, 50));
      if (data.success === 0) break; // 더 없으면 종료
      await new Promise((r) => setTimeout(r, 1000)); // API 부하 방지
    }

    setRunning(false);
    if (!stopRef.current) {
      setLog((prev) => [`전체 재생성 완료 (총 ${processed}개)`, ...prev]);
    }
  }, [running, total, runBatch]);

  return (
    <Card>
      <div className="flex items-start justify-between mb-4">
        <div>
          <SectionTitle>훈련법 고도화 재생성</SectionTitle>
          <p className="text-xs text-ink-muted -mt-2">
            DB의 PhonemeTemplate {total ?? "…"}개를 멀티센서리·소품·부모신호 기반으로 전부 업데이트
          </p>
        </div>
        {done > 0 && !running && (
          <span className="shrink-0 inline-flex items-center gap-1 h-7 px-3 rounded-full text-xs font-semibold bg-leaf-soft text-leaf">
            <Check className="w-4 h-4" strokeWidth={1.75} aria-hidden />
            {done}개 완료
          </span>
        )}
      </div>

      {/* 진행바 */}
      {total !== null && (
        <div className="mb-4">
          <div className="flex justify-between text-xs text-ink-muted mb-1">
            <span>{done} / {total}개</span>
            <span>{Math.round((done / total) * 100)}%</span>
          </div>
          <div className="h-3 bg-surface-sunken rounded-full overflow-hidden">
            <div
              className="h-full bg-apricot rounded-full transition-all duration-500"
              style={{ width: `${Math.round((done / total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={running ? () => { stopRef.current = true; } : handleStart}
          className={`inline-flex items-center gap-1.5 h-11 px-5 rounded-[var(--radius-md)] font-bold text-sm outline-none focus-visible:shadow-[var(--focus-ring)] transition-colors ${
            running
              ? "bg-danger text-white hover:brightness-95"
              : "bg-surface-raised border border-line-strong text-ink hover:bg-surface-sunken"
          }`}
        >
          {running ? (
            <Square className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          ) : (
            <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          )}
          {running ? "중지" : "전체 재생성 시작"}
        </button>
        {running && (
          <div className="flex items-center gap-1.5 text-xs text-sky-strong font-semibold">
            <div className="w-3 h-3 rounded-full border-2 border-sky-strong border-t-transparent animate-spin" />
            재생성 중… (20개씩 자동 처리)
          </div>
        )}
      </div>

      <p className="text-xs text-ink-muted mb-3 leading-relaxed">
        325개 기준 약 16~17회 호출 · 완료까지 약 5~10분 소요 · Gemini Flash 기준 ~$0.05 이하
      </p>

      {log.length > 0 && (
        <div className="bg-surface-sunken border border-line rounded-[var(--radius-md)] p-3 max-h-36 overflow-y-auto">
          {log.map((line, i) => (
            <p key={i} className="text-xs font-mono text-ink-muted leading-relaxed">{line}</p>
          ))}
        </div>
      )}
    </Card>
  );
}

function BulkSeedPanel() {
  const [status, setStatus] = useState<BulkStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [autoLoop, setAutoLoop] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const autoLoopRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    const res = await fetch("/api/admin/bulk-seed");
    if (res.ok) setStatus(await res.json());
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  const runOnce = useCallback(async (): Promise<boolean> => {
    const res = await fetch("/api/admin/bulk-seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit: 3 }),
    });
    const data = await res.json();
    const ts = new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    if (data.message) {
      setLog((prev) => [`[${ts}] 완료 — 모든 패턴 처리됨, 단어쌍 ${data.totalWordPairs?.toLocaleString()}개`, ...prev]);
      await fetchStatus();
      return false; // 더 이상 할 것 없음
    }

    setLog((prev) => [
      `[${ts}] ${data.success}패턴 처리 · 단어쌍 +${data.wordPairsCreated}개 · 누적 ${data.totalWordPairs?.toLocaleString()}개 (남은 패턴: ${data.remainingPatterns})`,
      ...(data.errors?.length > 0 ? [`[${ts}] 오류: ${data.errors.join(" | ")}`] : []),
      ...prev,
    ].slice(0, 50));
    await fetchStatus();
    return Number(data.remainingPatterns) > 0;
  }, [fetchStatus]);

  const handleStart = useCallback(async () => {
    if (running) return;
    setRunning(true);
    autoLoopRef.current = autoLoop;

    try {
      let hasMore = await runOnce();
      while (hasMore && autoLoopRef.current) {
        await new Promise((r) => setTimeout(r, 1500)); // 서버 부하 방지 딜레이
        hasMore = await runOnce();
      }
    } finally {
      setRunning(false);
    }
  }, [running, autoLoop, runOnce]);

  const handleStop = () => { autoLoopRef.current = false; };

  if (!status) return null;

  // 서버의 donePatterns는 DB의 PhonemeTemplate 전체 행 수라 목록(PHONEME_COMBINATIONS)에 없는
  // 템플릿(수동·구버전 생성분)까지 세어 total을 넘을 수 있다. remaining은 목록 기준이므로
  // 완료 수 = total - remaining 으로 같은 기준에 맞추고, 0~total로 제한한다.
  const totalPatterns = Math.max(0, status.totalPatterns);
  const remainingPatterns = Math.min(totalPatterns, Math.max(0, status.remainingPatterns));
  const donePatterns = Math.min(totalPatterns, Math.max(0, totalPatterns - remainingPatterns));
  const patternPct = totalPatterns > 0
    ? Math.min(100, Math.round((donePatterns / totalPatterns) * 100)) : 0;
  const pairPct = status.targetWordPairs > 0
    ? Math.min(100, Math.round((status.totalWordPairs / status.targetWordPairs) * 100)) : 0;
  const isDone = remainingPatterns === 0;

  return (
    <Card>
      <div className="flex items-start justify-between mb-4">
        <div>
          <SectionTitle>단어쌍 + 발음교정 DB 대량 시딩</SectionTitle>
          <p className="text-xs text-ink-muted -mt-2">
            패턴당 Gemini 1회 호출 → 훈련법 1개 + 단어쌍 100개 동시 생성
          </p>
        </div>
        {isDone && (
          <span className="shrink-0 inline-flex items-center gap-1 h-7 px-3 rounded-full text-xs font-semibold bg-leaf-soft text-leaf">
            <Check className="w-4 h-4" strokeWidth={1.75} aria-hidden />
            완료
          </span>
        )}
      </div>

      {/* 진행 현황 */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="border border-line rounded-[var(--radius-md)] p-4">
          <p className="text-2xl font-bold text-sky-strong">
            {donePatterns} <span className="text-base font-semibold">/ {totalPatterns}</span>
          </p>
          <p className="text-xs text-ink-muted font-semibold mt-1">발음교정 패턴 완료</p>
          <div className="mt-2 h-2 bg-surface-sunken rounded-full overflow-hidden">
            <div className="h-full bg-sky-strong rounded-full transition-all" style={{ width: `${patternPct}%` }} />
          </div>
          <p className="text-xs text-ink-muted mt-1">{patternPct}% · 남은 패턴 {remainingPatterns}개</p>
        </div>
        <div className="border border-line rounded-[var(--radius-md)] p-4">
          <p className="text-2xl font-bold text-leaf">
            {status.totalWordPairs.toLocaleString()} <span className="text-base font-semibold">/ {status.targetWordPairs.toLocaleString()}</span>
          </p>
          <p className="text-xs text-ink-muted font-semibold mt-1">단어쌍 캐시 생성</p>
          <div className="mt-2 h-2 bg-surface-sunken rounded-full overflow-hidden">
            <div className="h-full bg-leaf rounded-full transition-all" style={{ width: `${pairPct}%` }} />
          </div>
          <p className="text-xs text-ink-muted mt-1">{pairPct}% · 목표 {status.targetWordPairs.toLocaleString()}쌍</p>
        </div>
      </div>

      {/* 다음 배치 미리보기 */}
      {!isDone && status.nextBatch.length > 0 && (
        <div className="mb-4 bg-surface-sunken rounded-[var(--radius-md)] px-4 py-3">
          <p className="text-xs font-semibold text-ink-muted mb-1.5">다음 처리 배치 ({status.nextBatch.length}개 패턴)</p>
          <div className="flex flex-wrap gap-1.5">
            {status.nextBatch.map((b) => (
              <span key={`${b.phoneme}|${b.position}|${b.errorType}`}
                className="inline-flex items-center h-6 px-2 rounded-full text-xs font-semibold bg-surface-raised border border-line text-ink">
                {b.phoneme} {b.position} {b.errorType}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 버튼 */}
      {!isDone && (
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <button
            onClick={running ? handleStop : handleStart}
            className={`inline-flex items-center gap-1.5 h-11 px-5 rounded-[var(--radius-md)] font-bold text-sm outline-none focus-visible:shadow-[var(--focus-ring)] transition-[filter] hover:brightness-95 ${
              running
                ? "bg-danger text-white"
                : "bg-apricot text-on-apricot"
            }`}
          >
            {running ? (
              <Square className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            ) : (
              <Play className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            )}
            {running ? "중지" : "시딩 실행 (3패턴)"}
          </button>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoLoop}
              onChange={(e) => setAutoLoop(e.target.checked)}
              disabled={running}
              className="w-4 h-4 accent-apricot-strong"
            />
            <span className="text-sm font-semibold text-ink">자동 반복 ({remainingPatterns}패턴 끝까지)</span>
          </label>
          {running && (
            <div className="flex items-center gap-1.5 text-xs text-apricot-strong font-semibold">
              <div className="w-3 h-3 rounded-full border-2 border-apricot border-t-transparent animate-spin" />
              처리 중...
            </div>
          )}
        </div>
      )}

      {/* 실행 로그 */}
      {log.length > 0 && (
        <div className="bg-surface-sunken border border-line rounded-[var(--radius-md)] p-3 max-h-36 overflow-y-auto">
          {log.map((line, i) => (
            <p key={i} className="text-xs font-mono text-ink-muted leading-relaxed">
              {line}
            </p>
          ))}
        </div>
      )}

      {/* 예상 비용 안내 */}
      <p className="text-xs text-ink-muted mt-3 leading-relaxed">
        패턴당 약 2,000~3,000 토큰 사용 · 296패턴 완료 시 약 70~90만 토큰 (Gemini Flash 기준 ~$0.10 이하)
      </p>
    </Card>
  );
}

