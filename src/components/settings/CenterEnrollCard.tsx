"use client";

import { useState } from "react";
import { Check, CircleAlert, Stethoscope } from "lucide-react";
import { BubbleButton } from "@/components/ui/BubbleButton";

interface ChildWithCenter {
  id: string;
  name: string;
  centerMappings: { centerId: string; center: { id: string; name: string } }[];
}

export function CenterEnrollCard({ children }: { children: ChildWithCenter[] }) {
  const [selectedChildId, setSelectedChildId] = useState(children[0]?.id ?? "");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [localChildren, setLocalChildren] = useState(children);

  const selectedChild = localChildren.find((c) => c.id === selectedChildId);
  const connectedCenter = selectedChild?.centerMappings[0]?.center ?? null;

  async function handleEnroll() {
    if (!inviteCode.trim() || !selectedChildId) return;
    setLoading(true);
    setMsg(null);

    const res = await fetch("/api/center/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId: selectedChildId, inviteCode: inviteCode.trim() }),
    });
    const data = await res.json();

    if (res.ok) {
      setMsg({ text: `${data.centerName}에 등록됐어요!`, ok: true });
      setInviteCode("");
      // 로컬 상태 갱신 — 페이지 새로고침 없이 반영
      setLocalChildren((prev) =>
        prev.map((c) =>
          c.id === selectedChildId
            ? {
                ...c,
                centerMappings: [
                  { centerId: data.centerId ?? "", center: { id: data.centerId ?? "", name: data.centerName } },
                ],
              }
            : c
        )
      );
      // 사이드바 반영을 위해 새로고침
      window.location.reload();
    } else {
      setMsg({ text: data.error ?? "등록에 실패했어요.", ok: false });
    }
    setLoading(false);
  }

  async function handleDisconnect() {
    if (!connectedCenter || !selectedChildId) return;
    if (!confirm(`${connectedCenter.name}에서 연결을 해제할까요?`)) return;
    setLoading(true);
    setMsg(null);

    const res = await fetch("/api/center/join", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId: selectedChildId, centerId: connectedCenter.id }),
    });

    if (res.ok) {
      setMsg({ text: "연결이 해제됐어요.", ok: true });
      setLocalChildren((prev) =>
        prev.map((c) =>
          c.id === selectedChildId ? { ...c, centerMappings: [] } : c
        )
      );
      window.location.reload();
    } else {
      setMsg({ text: "해제에 실패했어요.", ok: false });
    }
    setLoading(false);
  }

  return (
    <div className="space-y-4">
      {/* 아이 선택 (2명 이상일 때만 표시) */}
      {localChildren.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {localChildren.map((c) => (
            <button
              key={c.id}
              onClick={() => { setSelectedChildId(c.id); setMsg(null); }}
              className={`px-3 py-1.5 rounded-full text-sm font-bold transition-colors ${
                selectedChildId === c.id
                  ? "bg-apricot text-on-apricot"
                  : "bg-surface-sunken text-ink-muted"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {/* 연결 상태 */}
      {connectedCenter ? (
        <div className="flex items-center justify-between bg-leaf-soft rounded-[var(--radius-md)] px-4 py-3">
          <div>
            <p className="text-xs text-ink-muted">연결된 센터</p>
            <p className="flex items-center gap-1.5 font-bold text-ink">
              <Stethoscope className="w-5 h-5 text-leaf flex-shrink-0" strokeWidth={1.75} aria-hidden />
              {connectedCenter.name}
            </p>
          </div>
          <button
            onClick={handleDisconnect}
            disabled={loading}
            className="text-xs text-ink-subtle hover:text-danger font-semibold transition-colors disabled:opacity-50"
          >
            연결 해제
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input
            type="text"
            value={inviteCode}
            onChange={(e) => { setInviteCode(e.target.value.toUpperCase()); setMsg(null); }}
            onKeyDown={(e) => e.key === "Enter" && handleEnroll()}
            placeholder="초대코드 입력 (예: DEVTEST)"
            maxLength={20}
            className="flex-1 min-w-0 h-[52px] px-4 text-[17px] border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] font-mono font-bold text-ink placeholder:font-normal transition-colors"
          />
          <BubbleButton
            variant="peach"
            size="lg"
            onClick={handleEnroll}
            disabled={loading || !inviteCode.trim()}
          >
            {loading ? "등록 중..." : "등록"}
          </BubbleButton>
        </div>
      )}

      {msg && (
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${msg.ok ? "text-leaf" : "text-danger"}`}>
          {msg.ok ? (
            <Check className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden />
          ) : (
            <CircleAlert className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden />
          )}
          {msg.text}
        </p>
      )}

      <p className="text-xs text-ink-subtle leading-relaxed">
        초대코드는 언어재활사 선생님께 받을 수 있어요. 연결하면 선생님이 아이의 발음 기록을 확인하고 숙제를 배정할 수 있어요.
      </p>
    </div>
  );
}
