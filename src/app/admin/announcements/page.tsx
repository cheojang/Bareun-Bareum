"use client";

import { useState, useEffect } from "react";
import { Check, CircleAlert, Eye, EyeOff, PencilLine, Trash2 } from "lucide-react";
import { SoriMascot } from "@/components/ui/SoriMascot";

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: string;
  isPublished: boolean;
  createdAt: string;
}

const TYPE_OPTIONS = [
  { value: "notice", label: "공지",      textColor: "text-apricot-strong", bg: "bg-apricot-soft" },
  { value: "update", label: "업데이트",  textColor: "text-sky-strong", bg: "bg-sky-soft" },
  { value: "event",  label: "이벤트",    textColor: "text-leaf", bg: "bg-leaf-soft" },
];

const EMPTY_FORM = { title: "", content: "", type: "notice" };

const FIELD_CLASS =
  "w-full px-4 text-[17px] text-ink border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors";

const ROW_BUTTON_CLASS =
  "inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-[var(--radius-sm)] text-sm font-semibold border border-line-strong bg-surface-raised hover:bg-surface-sunken outline-none focus-visible:shadow-[var(--focus-ring)] transition-colors";

export default function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    try {
      // 관리자용 전체 조회 (발행/비발행 포함) — 일반 GET은 published만 반환
      // 여기서는 편의상 일반 API 사용 (필요 시 별도 admin API 추가)
      const res = await fetch("/api/announcements/admin");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setAnnouncements(data);
    } finally {
      setLoading(false);
    }
  }

  function startEdit(a: Announcement) {
    setEditingId(a.id);
    setForm({ title: a.title, content: a.content, type: a.type });
    setError("");
    setSuccess("");
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      setError("제목과 내용을 입력해주세요.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const url = editingId
        ? `/api/announcements/${editingId}`
        : "/api/announcements";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error ?? "저장 실패");
      }

      setSuccess(editingId ? "수정 완료" : "공지사항이 등록됐어요.");
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했어요.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(a: Announcement) {
    try {
      await fetch(`/api/announcements/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !a.isPublished }),
      });
      await loadAll();
    } catch {
      setError("상태 변경 실패");
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("정말 삭제할까요?")) return;
    try {
      await fetch(`/api/announcements/${id}`, { method: "DELETE" });
      setSuccess("삭제됐어요.");
      await loadAll();
    } catch {
      setError("삭제 실패");
    }
  }

  const selectedTypeMeta = TYPE_OPTIONS.find((t) => t.value === form.type) ?? TYPE_OPTIONS[0];

  return (
    <div className="px-5 pt-6 pb-12 max-w-3xl mx-auto space-y-8">

      {/* 페이지 제목 */}
      <div>
        <h1 className="text-[22px] leading-[30px] font-bold tracking-[-0.015em] text-ink">공지사항 관리</h1>
        <p className="text-sm text-ink-muted mt-1">업데이트, 공지, 이벤트를 작성하고 관리해요</p>
      </div>

      {/* 글로벌 메시지 */}
      {error && (
        <div className="flex items-center gap-2 bg-danger-soft rounded-[var(--radius-md)] px-4 py-3">
          <CircleAlert className="w-5 h-5 shrink-0 text-danger" strokeWidth={1.75} aria-hidden />
          <p className="text-sm text-danger font-semibold">{error}</p>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 bg-leaf-soft rounded-[var(--radius-md)] px-4 py-3">
          <Check className="w-5 h-5 shrink-0 text-leaf" strokeWidth={1.75} aria-hidden />
          <p className="text-sm text-leaf font-semibold">{success}</p>
        </div>
      )}

      {/* ── 작성 / 수정 폼 ──────────────────────────────────────── */}
      <div
        className={`rounded-[var(--radius-lg)] p-6 space-y-4 border bg-surface-raised ${
          editingId ? "border-apricot-strong" : "border-line"
        }`}
      >
        <p className="text-lg font-bold tracking-[-0.01em] text-ink">
          {editingId ? "공지 수정" : "새 공지사항 작성"}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 유형 선택 */}
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">유형</label>
            <div className="flex gap-2 flex-wrap">
              {TYPE_OPTIONS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, type: t.value }))}
                  className={`inline-flex items-center h-9 px-4 rounded-full text-sm font-semibold border outline-none focus-visible:shadow-[var(--focus-ring)] transition-colors ${
                    form.type === t.value
                      ? `${t.bg} ${t.textColor} border-current`
                      : "bg-surface-raised text-ink-muted border-line-strong hover:bg-surface-sunken"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* 제목 */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-semibold text-ink mb-2">
              <span className={`inline-flex items-center h-6 px-2 rounded-full text-xs font-semibold ${selectedTypeMeta.bg} ${selectedTypeMeta.textColor}`}>
                {selectedTypeMeta.label}
              </span>
              제목
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="예) 바른발음 v1.1 업데이트 안내"
              maxLength={100}
              className={`${FIELD_CLASS} h-[52px]`}
            />
          </div>

          {/* 내용 */}
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">내용</label>
            <textarea
              value={form.content}
              onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              placeholder="공지 내용을 입력해주세요. 줄바꿈이 그대로 표시돼요."
              rows={5}
              className={`${FIELD_CLASS} py-3 resize-none`}
            />
          </div>

          {/* 버튼 */}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 inline-flex items-center justify-center h-[52px] rounded-[var(--radius-md)] font-bold text-base bg-apricot text-on-apricot hover:brightness-95 outline-none focus-visible:shadow-[var(--focus-ring)] transition-[filter] disabled:bg-surface-sunken disabled:text-ink-subtle disabled:cursor-not-allowed"
            >
              {saving ? "저장 중..." : editingId ? "수정 완료" : "공지 등록"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="inline-flex items-center justify-center h-[52px] px-6 rounded-[var(--radius-md)] font-bold text-base text-ink bg-surface-raised border border-line-strong hover:bg-surface-sunken outline-none focus-visible:shadow-[var(--focus-ring)] transition-colors"
              >
                취소
              </button>
            )}
          </div>
        </form>
      </div>

      {/* ── 기존 공지 목록 ─────────────────────────────────────── */}
      <div>
        <h2 className="font-bold text-ink mb-4">
          등록된 공지사항{" "}
          <span className="text-apricot-strong">{announcements.length}</span>개
        </h2>

        {loading ? (
          <p className="text-sm text-ink-muted py-6 text-center">불러오는 중...</p>
        ) : announcements.length === 0 ? (
          <div className="grid grid-cols-[72px_1fr] gap-4 items-center p-5 border border-dashed border-line-strong rounded-[var(--radius-lg)]">
            <SoriMascot size={72} />
            <div>
              <p className="text-base font-bold text-ink">등록된 공지가 없어요</p>
              <p className="text-sm text-ink-muted mt-1">위 폼에서 첫 공지를 작성해 보세요.</p>
            </div>
          </div>
        ) : (
          <div className="rounded-[var(--radius-lg)] border border-line bg-surface-raised divide-y divide-line overflow-hidden">
            {announcements.map((a) => {
              const meta = TYPE_OPTIONS.find((t) => t.value === a.type) ?? TYPE_OPTIONS[0];
              return (
                <div
                  key={a.id}
                  className={`p-4 ${!a.isPublished ? "bg-surface-sunken" : ""}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className={`inline-flex items-center h-6 px-2 rounded-full text-xs font-semibold ${meta.bg} ${meta.textColor}`}>
                          {meta.label}
                        </span>
                        {!a.isPublished && (
                          <span className="inline-flex items-center h-6 px-2 rounded-full text-xs font-semibold bg-surface-raised border border-line text-ink-muted">
                            비공개
                          </span>
                        )}
                        <span className="text-xs text-ink-muted">
                          {new Date(a.createdAt).toLocaleDateString("ko-KR", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })}
                        </span>
                      </div>
                      <p className={`font-semibold text-sm leading-snug ${a.isPublished ? "text-ink" : "text-ink-muted"}`}>{a.title}</p>
                      <p className="text-xs text-ink-muted mt-1 leading-relaxed line-clamp-2">
                        {a.content}
                      </p>
                    </div>

                    {/* 액션 버튼 */}
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button
                        onClick={() => startEdit(a)}
                        className={`${ROW_BUTTON_CLASS} text-ink`}
                      >
                        <PencilLine className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                        수정
                      </button>
                      <button
                        onClick={() => handleTogglePublish(a)}
                        className={`${ROW_BUTTON_CLASS} text-ink`}
                      >
                        {a.isPublished ? (
                          <EyeOff className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                        ) : (
                          <Eye className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                        )}
                        {a.isPublished ? "숨기기" : "공개"}
                      </button>
                      <button
                        onClick={() => handleDelete(a.id)}
                        className={`${ROW_BUTTON_CLASS} text-danger`}
                      >
                        <Trash2 className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                        삭제
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
