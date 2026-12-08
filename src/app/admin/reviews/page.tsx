"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera, Check, CircleAlert, Clock, Link as LinkIcon, RotateCcw, X } from "lucide-react";

/**
 * 관리자 후기 심사 페이지.
 * 심사중(pending) 제출을 승인/거절할 수 있다. 2일이 지나면 자동 승인되므로,
 * 거절할 것이 있으면 그 전에 여기서 처리한다.
 */

interface Submission {
  id: string;
  url: string | null;
  screenshotUrl: string | null;
  channel: string;
  status: string;
  rejectReason: string | null;
  createdAt: string;
  approvedAt: string | null;
  user: { email: string | null; name: string | null; reviewBonusCount: number };
}

const CHANNEL_LABEL: Record<string, string> = {
  blog: "블로그",
  sns: "SNS",
  community: "커뮤니티",
  playstore: "플레이스토어",
};

const STATUS_META: Record<string, { label: string; bg: string; color: string }> = {
  pending: { label: "심사중", bg: "var(--apricot-soft)", color: "var(--apricot-strong)" },
  approved: { label: "승인", bg: "var(--leaf-soft)", color: "var(--leaf)" },
  rejected: { label: "거절", bg: "var(--danger-soft)", color: "var(--danger)" },
};

function remainHours(createdAt: string): number {
  const deadline = new Date(createdAt).getTime() + 2 * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.round((deadline - Date.now()) / (60 * 60 * 1000)));
}

export default function AdminReviewsPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/reviews");
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "불러오기 실패");
      setSubmissions(data.submissions ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(id: string, action: "approve" | "reject") {
    if (action === "reject" && !confirm("이 후기를 거절할까요? 사용자에게 '출처 확인이 어려웠다'는 안내가 표시됩니다.")) return;
    setActing(id);
    setError("");
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "처리 실패");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setActing(null);
    }
  }

  const pending = submissions.filter((s) => s.status === "pending");
  const done = submissions.filter((s) => s.status !== "pending");

  return (
    <div className="px-6 py-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] leading-[30px] font-bold tracking-[-0.015em] text-ink">후기 심사</h1>
          <p className="text-xs text-ink-muted mt-1">
            심사중 후기는 제출 2일 후 자동 승인돼요. 거절할 건이 있으면 그 전에 처리하세요.
          </p>
        </div>
        <button
          onClick={load}
          className="shrink-0 inline-flex items-center gap-1.5 h-11 px-4 rounded-[var(--radius-md)] text-sm font-semibold bg-surface-raised border border-line-strong text-ink hover:bg-surface-sunken outline-none focus-visible:shadow-[var(--focus-ring)] transition-colors"
        >
          <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
          새로고침
        </button>
      </div>

      {error && (
        <p className="flex items-center gap-2 text-sm font-semibold text-danger bg-danger-soft rounded-[var(--radius-md)] px-4 py-3">
          <CircleAlert className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden />
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-ink-muted py-10 text-center">불러오는 중...</p>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="font-bold text-ink">
              심사중 <span className="text-apricot-strong">{pending.length}</span>건
            </h2>
            {pending.length === 0 && (
              <p className="text-sm text-ink-muted rounded-[var(--radius-lg)] border border-dashed border-line-strong px-4 py-6 text-center">
                심사할 후기가 없어요
              </p>
            )}
            {pending.map((s) => (
              <SubmissionCard key={s.id} s={s} acting={acting} onAct={act} />
            ))}
          </section>

          <section className="space-y-3">
            <h2 className="font-bold text-ink">처리 완료 {done.length}건</h2>
            {done.slice(0, 30).map((s) => (
              <SubmissionCard key={s.id} s={s} acting={acting} onAct={act} />
            ))}
          </section>
        </>
      )}
    </div>
  );
}

function SubmissionCard({
  s,
  acting,
  onAct,
}: {
  s: Submission;
  acting: string | null;
  onAct: (id: string, action: "approve" | "reject") => void;
}) {
  const meta = STATUS_META[s.status] ?? STATUS_META.pending;
  const isPending = s.status === "pending";

  return (
    <div className="bg-surface-raised rounded-[var(--radius-lg)] p-4 border border-line space-y-2.5">
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className="inline-flex items-center h-6 px-2.5 rounded-full text-xs font-semibold"
          style={{ backgroundColor: meta.bg, color: meta.color }}
        >
          {meta.label}
        </span>
        <span className="text-xs font-semibold text-ink">
          {s.user.name ?? "이름 없음"}
        </span>
        <span className="text-xs text-ink-muted">{s.user.email}</span>
        <span className="text-xs text-ink-muted">
          누적 승인 {s.user.reviewBonusCount}회
        </span>
        <span className="text-xs text-ink-muted ml-auto">
          {new Date(s.createdAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>

      <div className="flex items-center gap-x-3 gap-y-2 text-xs text-ink-muted flex-wrap">
        <span className="inline-flex items-center h-6 px-2 rounded-full bg-surface-sunken font-semibold">
          {CHANNEL_LABEL[s.channel] ?? s.channel}
        </span>
        {s.screenshotUrl && (
          <a href={s.screenshotUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-strong font-semibold hover:underline">
            <Camera className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden />
            캡처본 보기
          </a>
        )}
        {s.url ? (
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-strong font-semibold hover:underline break-all">
            <LinkIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden />
            {s.url.length > 50 ? s.url.slice(0, 50) + "…" : s.url}
          </a>
        ) : (
          <span className="text-ink-muted">URL 미제출</span>
        )}
        {isPending && (
          <span className="inline-flex items-center gap-1 text-apricot-strong font-semibold">
            <Clock className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden />
            {remainHours(s.createdAt)}시간 후 자동 승인
          </span>
        )}
      </div>

      {isPending && (
        <div className="flex gap-2 pt-1">
          <button
            onClick={() => onAct(s.id, "approve")}
            disabled={acting === s.id}
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-11 rounded-[var(--radius-md)] text-sm font-bold bg-leaf-soft text-leaf hover:brightness-95 outline-none focus-visible:shadow-[var(--focus-ring)] transition-[filter,transform] active:scale-[.98] disabled:opacity-50"
          >
            {acting === s.id ? (
              "처리 중..."
            ) : (
              <>
                <Check className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                승인
              </>
            )}
          </button>
          <button
            onClick={() => onAct(s.id, "reject")}
            disabled={acting === s.id}
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-11 rounded-[var(--radius-md)] text-sm font-bold bg-danger-soft text-danger hover:brightness-95 outline-none focus-visible:shadow-[var(--focus-ring)] transition-[filter,transform] active:scale-[.98] disabled:opacity-50"
          >
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden />
            거절
          </button>
        </div>
      )}
    </div>
  );
}
