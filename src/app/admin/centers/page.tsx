"use client";

import { useEffect, useState } from "react";
import { Check, CircleAlert, Copy, RotateCcw, Trash2 } from "lucide-react";

type Center = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  plan: string;
  inviteCode: string;
  createdAt: string;
  _count: { therapists: number; children: number };
};

const INPUT_CLASS =
  "w-full h-[52px] px-4 text-[17px] text-ink border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors";

const SMALL_BUTTON_CLASS =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--radius-sm)] text-sm font-semibold outline-none focus-visible:shadow-[var(--focus-ring)] transition-colors";

export default function AdminCentersPage() {
  const [centers, setCenters] = useState<Center[]>([]);
  const [loading, setLoading] = useState(true);

  // 생성 폼
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [plan, setPlan] = useState("basic");
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    const res = await fetch("/api/admin/centers");
    if (res.ok) setCenters((await res.json()).centers);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function createCenter() {
    if (!name.trim()) { setMsg("센터명을 입력해주세요"); return; }
    setCreating(true); setMsg("");
    const res = await fetch("/api/admin/centers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, address, plan }),
    });
    if (res.ok) {
      setMsg("센터 생성 완료");
      setName(""); setPhone(""); setAddress("");
      load();
    } else {
      setMsg((await res.json()).error ?? "오류 발생");
    }
    setCreating(false);
  }

  async function regenerateCode(centerId: string) {
    if (!confirm("초대코드를 재발급하면 기존 코드는 무효가 됩니다. 계속할까요?")) return;
    await fetch("/api/admin/centers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ centerId, regenerateCode: true }),
    });
    load();
  }

  async function deleteCenter(centerId: string, centerName: string) {
    if (!confirm(`"${centerName}" 센터를 삭제하시겠습니까? 모든 데이터가 삭제됩니다.`)) return;
    await fetch("/api/admin/centers", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ centerId }),
    });
    load();
  }

  const msgOk = msg.includes("완료");

  return (
    <div className="px-6 py-8 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-[22px] leading-[30px] font-bold tracking-[-0.015em] text-ink">센터 관리</h1>
        <p className="text-sm text-ink-muted mt-1">언어치료센터 등록 및 초대코드 관리</p>
      </div>

      {/* 센터 생성 */}
      <div className="rounded-[var(--radius-lg)] border border-line bg-surface-raised p-5 space-y-4">
        <p className="text-lg font-bold tracking-[-0.01em] text-ink">새 센터 등록</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-semibold text-ink block mb-1.5">센터명 *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="강남 언어치료센터"
              className={INPUT_CLASS} />
          </div>
          <div>
            <label className="text-sm font-semibold text-ink block mb-1.5">전화번호</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="02-1234-5678"
              className={INPUT_CLASS} />
          </div>
          <div className="md:col-span-2">
            <label className="text-sm font-semibold text-ink block mb-1.5">주소</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="서울시 강남구..."
              className={INPUT_CLASS} />
          </div>
          <div>
            <label className="text-sm font-semibold text-ink block mb-1.5">플랜</label>
            <select value={plan} onChange={(e) => setPlan(e.target.value)}
              className={INPUT_CLASS}>
              <option value="basic">Basic (₩49,000/월)</option>
              <option value="pro">Pro (₩99,000/월)</option>
            </select>
          </div>
        </div>
        <button onClick={createCenter} disabled={creating}
          className="inline-flex items-center justify-center h-[52px] px-6 rounded-[var(--radius-md)] bg-apricot text-on-apricot font-bold text-base hover:brightness-95 outline-none focus-visible:shadow-[var(--focus-ring)] transition-[filter] disabled:bg-surface-sunken disabled:text-ink-subtle disabled:cursor-not-allowed">
          {creating ? "생성 중..." : "센터 등록하기"}
        </button>
        {msg && (
          <p className={`flex items-center gap-1.5 text-sm font-semibold ${msgOk ? "text-leaf" : "text-danger"}`}>
            {msgOk ? (
              <Check className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden />
            ) : (
              <CircleAlert className="w-5 h-5 shrink-0" strokeWidth={1.75} aria-hidden />
            )}
            {msg}
          </p>
        )}
      </div>

      {/* 센터 목록 */}
      <div>
        <h2 className="font-bold text-ink mb-4">등록된 센터 ({centers.length})</h2>
        {loading ? (
          <p className="text-sm text-ink-muted">불러오는 중...</p>
        ) : centers.length === 0 ? (
          <p className="text-sm text-ink-muted text-center py-8 rounded-[var(--radius-lg)] border border-dashed border-line-strong">등록된 센터가 없습니다</p>
        ) : (
          <div className="space-y-4">
            {centers.map((c) => (
              <div key={c.id} className="rounded-[var(--radius-lg)] border border-line bg-surface-raised p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-ink">{c.name}</p>
                      <span className={`inline-flex items-center h-6 px-2 rounded-full text-xs font-semibold ${c.plan === "pro" ? "bg-apricot-soft text-apricot-strong" : "bg-sky-soft text-sky-strong"}`}>
                        {c.plan.toUpperCase()}
                      </span>
                    </div>
                    {c.phone && <p className="text-xs text-ink-muted mt-0.5">{c.phone}</p>}
                    {c.address && <p className="text-xs text-ink-muted">{c.address}</p>}
                  </div>
                  <div className="flex gap-2 text-xs shrink-0">
                    <span className="inline-flex items-center h-6 px-2 rounded-full bg-surface-sunken text-ink-muted font-semibold">치료사 {c._count.therapists}명</span>
                    <span className="inline-flex items-center h-6 px-2 rounded-full bg-surface-sunken text-ink-muted font-semibold">아이 {c._count.children}명</span>
                  </div>
                </div>

                {/* 초대코드 */}
                <div className="rounded-[var(--radius-md)] bg-surface-sunken p-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-ink-muted mb-0.5">초대코드 (치료사/부모 공유용)</p>
                    <p className="font-mono font-bold text-ink tracking-widest">{c.inviteCode}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { navigator.clipboard.writeText(c.inviteCode); }}
                      className={`${SMALL_BUTTON_CLASS} border border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken`}>
                      <Copy className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                      복사
                    </button>
                    <button
                      onClick={() => regenerateCode(c.id)}
                      className={`${SMALL_BUTTON_CLASS} border border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken`}>
                      <RotateCcw className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                      재발급
                    </button>
                  </div>
                </div>

                {/* 치료사 가입 링크 */}
                <div className="rounded-[var(--radius-md)] bg-sky-soft p-3">
                  <p className="text-xs font-semibold text-sky-strong mb-0.5">치료사 가입 링크</p>
                  <p className="text-xs text-ink font-mono break-all">
                    {typeof window !== "undefined" ? window.location.origin : ""}/therapist/join?code={c.inviteCode}
                  </p>
                </div>

                <div className="flex justify-end">
                  <button onClick={() => deleteCenter(c.id, c.name)}
                    className={`${SMALL_BUTTON_CLASS} text-danger hover:bg-danger-soft`}>
                    <Trash2 className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                    센터 삭제
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
