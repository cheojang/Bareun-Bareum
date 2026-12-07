"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, CircleAlert, Stethoscope } from "lucide-react";
import { SoriMascot } from "@/components/ui/SoriMascot";

type HomeworkItem = {
  id: string;
  targetWords: string[];
  targetPhoneme: string | null;
  description: string | null;
  dueDate: string;
  status: string;
  therapistName: string;
};

type ChildInfo = { id: string; name: string; therapist: { id: string; name: string } | null };

export default function ParentHomeworkPage() {
  const searchParams = useSearchParams();
  const [children, setChildren] = useState<ChildInfo[]>([]);
  const [selectedChildId, setSelectedChildId] = useState(searchParams.get("childId") ?? "");
  const [homeworks, setHomeworks] = useState<HomeworkItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinMsg, setJoinMsg] = useState("");

  // 아이 목록은 현재 쿠키로 선택된 아이를 기반으로 — 대신 간단하게 parent API 통해 조회
  useEffect(() => {
    fetch("/api/parent/children")
      .then((r) => r.json())
      .then((data) => {
        setChildren(data.children ?? []);
        if (!selectedChildId && data.children?.length > 0) {
          setSelectedChildId(data.children[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedChildId) return;
    setLoading(true);
    fetch(`/api/parent/homework?childId=${selectedChildId}`)
      .then((r) => r.json())
      .then((data) => { setHomeworks(data.homeworks ?? []); setLoading(false); });
  }, [selectedChildId]);

  async function markDone(homeworkId: string) {
    await fetch("/api/parent/homework", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homeworkId }),
    });
    setHomeworks((prev) => prev.map((h) => h.id === homeworkId ? { ...h, status: "done" } : h));
  }

  async function joinCenter() {
    if (!inviteCode.trim() || !selectedChildId) return;
    setJoining(true);
    setJoinMsg("");
    const res = await fetch("/api/center/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId: selectedChildId, inviteCode: inviteCode.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setJoinMsg(`${data.centerName}에 연결되었습니다! 치료사 배정 후 숙제가 표시됩니다.`);
      setInviteCode("");
    } else {
      setJoinMsg(data.error ?? "오류 발생");
    }
    setJoining(false);
  }

  const selectedChild = children.find((c) => c.id === selectedChildId);
  const pending = homeworks.filter((h) => h.status === "pending");
  const done = homeworks.filter((h) => h.status === "done");

  return (
    <div className="px-5 pt-6 md:px-8 md:pt-8 max-w-lg md:max-w-2xl mx-auto space-y-5 pb-8">
      <div>
        <h1 className="text-2xl font-black text-ink">숙제</h1>
        <p className="text-sm text-ink-muted mt-1">치료사가 배정한 연습 단어예요</p>
      </div>

      {/* 아이 선택 */}
      {children.length > 1 && (
        <select
          value={selectedChildId}
          onChange={(e) => setSelectedChildId(e.target.value)}
          className="w-full h-[52px] px-4 text-[17px] border border-line-strong rounded-[var(--radius-md)] bg-surface-raised outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] font-semibold text-ink"
        >
          {children.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      )}

      {/* 치료사 없을 때: 센터 연결 안내 */}
      {selectedChild && !selectedChild.therapist && homeworks.length === 0 && !loading && (
        <div className="rounded-[var(--radius-lg)] p-5 space-y-4 bg-surface-sunken">
          <div className="text-center space-y-1">
            <Stethoscope className="w-6 h-6 text-ink-muted mx-auto" strokeWidth={1.75} aria-hidden />
            <p className="font-bold text-ink">아직 치료사와 연결되지 않았어요</p>
            <p className="text-xs text-ink-muted">
              언어치료센터에서 받은 초대코드를 입력하면 치료사가 숙제를 배정해드려요
            </p>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="초대코드 입력..."
              className="flex-1 min-w-0 h-[52px] px-4 text-[17px] border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] text-ink"
            />
            <button
              onClick={joinCenter}
              disabled={joining || !inviteCode.trim()}
              className="h-[52px] rounded-[var(--radius-md)] bg-apricot text-on-apricot font-bold px-5 text-base whitespace-nowrap disabled:bg-surface-sunken disabled:text-ink-subtle"
            >
              {joining ? "연결 중..." : "연결하기"}
            </button>
          </div>
          {joinMsg && (
            <p className={`flex items-center justify-center gap-1.5 text-xs font-semibold text-center ${joinMsg.includes("연결") ? "text-leaf" : "text-danger"}`}>
              {joinMsg.includes("연결") ? (
                <Check className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden />
              ) : (
                <CircleAlert className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden />
              )}
              {joinMsg}
            </p>
          )}
        </div>
      )}

      {/* 숙제 목록 */}
      {loading ? (
        <p className="text-center text-sm text-ink-muted py-8">불러오는 중...</p>
      ) : (
        <>
          {/* 진행 중 숙제 */}
          {pending.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-bold text-ink">진행 중 ({pending.length})</h2>
              {pending.map((hw) => {
                const isOverdue = new Date(hw.dueDate) < new Date();
                return (
                  <div
                    key={hw.id}
                    className={`rounded-[var(--radius-lg)] p-4 space-y-2.5 bg-surface-raised border ${
                      isOverdue ? "border-danger" : "border-line"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1.5 flex-1">
                        {hw.targetPhoneme && (
                          <span className="inline-block text-xs bg-sky-soft text-sky-strong font-bold px-2.5 py-0.5 rounded-full">
                            목표 음소: {hw.targetPhoneme}
                          </span>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {hw.targetWords.map((w) => (
                            <span
                              key={w}
                              className="text-sm font-bold text-ink bg-surface-sunken px-2.5 py-1 rounded-[var(--radius-sm)]"
                            >
                              {w}
                            </span>
                          ))}
                        </div>
                        {hw.description && (
                          <p className="text-xs text-ink-muted">{hw.description}</p>
                        )}
                        <p className={`text-xs font-semibold ${isOverdue ? "text-danger" : "text-ink-subtle"}`}>
                          {isOverdue ? "기한 초과 · " : ""}마감: {new Date(hw.dueDate).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}
                        </p>
                        <p className="text-xs text-ink-subtle">배정: {hw.therapistName} 치료사</p>
                      </div>
                      <button
                        onClick={() => markDone(hw.id)}
                        className="shrink-0 inline-flex items-center gap-1 h-11 rounded-[var(--radius-md)] bg-apricot text-on-apricot font-bold px-3 text-sm"
                      >
                        완료
                        <Check className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 완료된 숙제 */}
          {done.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-bold text-sm text-ink-muted">완료됨 ({done.length})</h2>
              {done.map((hw) => (
                <div
                  key={hw.id}
                  className="rounded-[var(--radius-lg)] p-4 opacity-60 bg-leaf-soft"
                >
                  <div className="flex flex-wrap gap-1.5">
                    {hw.targetWords.map((w) => (
                      <span key={w} className="text-sm font-semibold text-leaf line-through">
                        {w}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-ink-muted mt-1">
                    {new Date(hw.dueDate).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })} · {hw.therapistName} 치료사
                  </p>
                </div>
              ))}
            </div>
          )}

          {homeworks.length === 0 && selectedChild?.therapist && (
            <div className="grid grid-cols-[72px_1fr] gap-4 items-center p-5 border border-dashed border-line-strong rounded-[var(--radius-lg)]">
              <SoriMascot size={72} />
              <div>
                <p className="text-base font-bold text-ink">아직 숙제가 없어요</p>
                <p className="text-sm text-ink-muted mt-1">{selectedChild.therapist.name} 치료사가 곧 배정할 거예요</p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
