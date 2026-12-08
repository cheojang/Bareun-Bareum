"use client";

import { useEffect, useState } from "react";
import { BookOpen, Check, CircleAlert, ClipboardList } from "lucide-react";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { SoriMascot } from "@/components/ui/SoriMascot";

type WeakPhoneme = { phoneme: string; level: string; errorRate: number };
type ChildItem = {
  id: string;
  name: string;
  birthDate: string | null;
  assignedAt: string;
  parentName: string | null;
  parentEmail: string;
  weakPhonemes: WeakPhoneme[];
  pendingHomework: { dueDate: string } | null;
  lastSession: { date: string; performance: number } | null;
};

const LEVEL_COLOR: Record<string, string> = {
  집중교정필요: "bg-danger-soft text-danger",
  꾸준한연습필요: "bg-apricot-soft text-apricot-strong",
  관찰중: "bg-sky-soft text-sky-strong",
  정상범위: "bg-leaf-soft text-leaf",
};

export default function TherapistChildrenPage() {
  const [children, setChildren] = useState<ChildItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteInput, setInviteInput] = useState("");
  const [childIdInput, setChildIdInput] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    const res = await fetch("/api/center/children");
    if (res.ok) {
      const data = await res.json();
      setChildren(data.children);
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function assignChild() {
    if (!childIdInput.trim()) { setMsg("아이 ID를 입력해주세요"); return; }
    setAssigning(true);
    setMsg("");
    const res = await fetch("/api/center/children", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId: childIdInput.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg("담당 배정 완료");
      setChildIdInput("");
      load();
    } else {
      setMsg(data.error ?? "오류 발생");
    }
    setAssigning(false);
  }

  async function unassign(childId: string, name: string) {
    if (!confirm(`${name} 담당을 해제하시겠습니까?`)) return;
    await fetch("/api/center/children", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ childId }),
    });
    load();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-ink-muted">불러오는 중...</p>
      </div>
    );
  }

  return (
    <div className="px-5 pt-6 md:px-8 md:pt-8 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-black text-ink">담당 아이 목록</h1>
        <p className="text-sm text-ink-muted mt-1">배정된 아이 {children.length}명</p>
      </div>

      {/* 아이 배정 섹션 */}
      <div className="rounded-[var(--radius-lg)] p-5 space-y-3 bg-surface-sunken">
        <p className="font-bold text-ink text-sm">새 아이 담당 배정</p>
        <p className="text-xs text-ink-muted">
          센터에 등록된 아이의 ID를 입력하세요. (아이 ID는 부모 앱 설정에서 확인)
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={childIdInput}
            onChange={(e) => setChildIdInput(e.target.value)}
            placeholder="아이 ID 입력..."
            className="flex-1 min-w-0 h-[52px] px-4 text-[17px] border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] text-ink"
          />
          <BubbleButton
            onClick={assignChild}
            disabled={assigning}
            size="lg"
          >
            배정
          </BubbleButton>
        </div>
        {msg && (
          <p className={`flex items-center gap-1.5 text-xs font-semibold ${msg.includes("완료") ? "text-leaf" : "text-danger"}`}>
            {msg.includes("완료") ? (
              <Check className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden />
            ) : (
              <CircleAlert className="w-4 h-4 flex-shrink-0" strokeWidth={1.75} aria-hidden />
            )}
            {msg}
          </p>
        )}
      </div>

      {/* 아이 목록 */}
      {children.length === 0 ? (
        <div className="grid grid-cols-[72px_1fr] gap-4 items-center p-5 border border-dashed border-line-strong rounded-[var(--radius-lg)]">
          <SoriMascot size={72} />
          <div>
            <p className="text-base font-bold text-ink">담당 아이가 없습니다</p>
            <p className="text-sm text-ink-muted mt-1">위에서 아이를 배정해주세요</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {children.map((child) => (
            <div
              key={child.id}
              className="rounded-[var(--radius-lg)] p-4 space-y-3 bg-surface-raised border border-line"
            >
              {/* 헤더 */}
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-black text-ink text-base">{child.name}</p>
                  <p className="text-xs text-ink-muted">
                    보호자: {child.parentName ?? child.parentEmail}
                  </p>
                </div>
                <button
                  onClick={() => unassign(child.id, child.name)}
                  className="shrink-0 h-9 px-2 rounded-[var(--radius-sm)] text-xs font-semibold text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors"
                >
                  담당 해제
                </button>
              </div>

              {/* 약점 음소 */}
              {child.weakPhonemes.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-ink-muted mb-1.5">취약 음소</p>
                  <div className="flex flex-wrap gap-1.5">
                    {child.weakPhonemes.map((w) => (
                      <span
                        key={w.phoneme}
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${LEVEL_COLOR[w.level] ?? "bg-surface-sunken text-ink-muted"}`}
                      >
                        {w.phoneme} {w.errorRate}%
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 메타 정보 */}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                {child.lastSession && (
                  <div className="flex items-center gap-1">
                    <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden />
                    <span>
                      최근 세션: {new Date(child.lastSession.date).toLocaleDateString("ko-KR", { month: "short", day: "numeric" })}
                      {" "}({child.lastSession.performance}점)
                    </span>
                  </div>
                )}
                {child.pendingHomework && (
                  <div className="flex items-center gap-1">
                    <ClipboardList className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden />
                    <span>
                      숙제 마감: {new Date(child.pendingHomework.dueDate).toLocaleDateString("ko-KR", { month: "short", day: "numeric" })}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
