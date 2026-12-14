"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CircleAlert, PencilLine, UserRound } from "lucide-react";
import { BubbleButton } from "@/components/ui/BubbleButton";
import { BubbleCard } from "@/components/ui/BubbleCard";

const PRESETS = [
  { path: "/avatars/bunny.svg", label: "토끼" },
  { path: "/avatars/bear.svg", label: "곰" },
  { path: "/avatars/cat.svg", label: "고양이" },
  { path: "/avatars/dog.svg", label: "강아지" },
  { path: "/avatars/frog.svg", label: "개구리" },
  { path: "/avatars/penguin.svg", label: "펭귄" },
  { path: "/avatars/fox.svg", label: "여우" },
  { path: "/avatars/panda.svg", label: "판다" },
  { path: "/avatars/chick.svg", label: "병아리" },
  { path: "/avatars/hamster.svg", label: "햄스터" },
  { path: "/avatars/lion.svg", label: "사자" },
  { path: "/avatars/koala.svg", label: "코알라" },
];

async function compressToSquare(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new window.Image();
      img.onerror = reject;
      img.onload = () => {
        const SIZE = 256;
        const canvas = document.createElement("canvas");
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext("2d")!;
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, SIZE, SIZE);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.src = e.target!.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export default function OnboardingPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState<"남아" | "여아" | "">("");
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const today = new Date().toISOString().split("T")[0];
  const displayImage = photoPreview ?? selectedAvatar;

  async function handlePhotoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) { setError("이미지 파일만 선택해주세요."); return; }
    try {
      const compressed = await compressToSquare(file);
      setPhotoPreview(compressed);
      setSelectedAvatar(null);
    } catch {
      setError("사진 처리 중 오류가 발생했어요.");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError("아이 이름 또는 별명을 입력해주세요"); return; }
    if (birthDate && birthDate > today) { setError("생년월일은 오늘 이전 날짜여야 해요"); return; }

    setLoading(true);
    try {
      const image = photoPreview ?? selectedAvatar ?? null;
      const res = await fetch("/api/children", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), birthDate: birthDate || null, gender: gender || null, image }),
      });

      if (res.ok) {
        router.push("/dashboard");
      } else {
        const data = await res.json();
        setError(data.error ?? "오류가 발생했어요");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-6 py-12 bg-surface">
      <div className="text-center mb-8">
        <button
          type="button"
          onClick={() => setShowAvatarPicker(true)}
          aria-label="캐릭터 또는 사진 선택"
          className="relative inline-block mb-4 group"
        >
          <div className="w-24 h-24 rounded-full overflow-hidden flex items-center justify-center bg-apricot-soft transition-transform group-hover:scale-105">
            {displayImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={displayImage} alt="아이 사진" className="w-full h-full object-cover" />
            ) : (
              <UserRound className="w-12 h-12 text-apricot-strong" strokeWidth={1.75} aria-hidden />
            )}
          </div>
          <div className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-apricot border-2 border-surface flex items-center justify-center text-on-apricot">
            <PencilLine className="w-4 h-4" strokeWidth={1.75} aria-hidden />
          </div>
        </button>
        <p className="text-xs text-ink-subtle mb-3">
          {displayImage ? "사진을 변경하려면 탭하세요" : "캐릭터 또는 사진을 선택해보세요 (선택사항)"}
        </p>
        <h1 className="text-2xl font-black text-ink">아이 정보를 알려주세요</h1>
        <p className="text-ink-muted mt-2 text-sm">
          아이에게 맞는 단어와 연습법을 추천해드려요
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        aria-label="아이 사진 업로드"
        className="hidden"
        onChange={handlePhotoFile}
      />

      <BubbleCard className="w-full max-w-sm">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="child-name" className="block text-sm font-semibold text-ink mb-2">
              아이 이름 또는 별명 <span className="text-apricot-strong">*</span>
            </label>
            <input
              id="child-name"
              type="text"
              aria-label="아이 이름 또는 별명"
              value={name}
              onChange={(e) => { setName(e.target.value); setError(""); }}
              placeholder="별명이나 이름을 등록해주세요"
              className="w-full h-[52px] px-4 text-[17px] text-ink border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors"
              maxLength={20}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink mb-2">
              성별 <span className="text-ink-subtle font-normal">(선택)</span>
            </label>
            <div className="flex gap-2">
              {(["남아", "여아"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => { setGender(gender === g ? "" : g); setError(""); }}
                  aria-pressed={gender === g}
                  className={`flex-1 h-11 rounded-[var(--radius-md)] border font-bold text-sm transition-colors ${
                    gender === g
                      ? "bg-apricot-soft border-apricot-strong text-apricot-strong"
                      : "bg-surface-raised border-line-strong text-ink-muted"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="child-birthdate" className="block text-sm font-semibold text-ink mb-2">
              생년월일 <span className="text-ink-subtle font-normal">(선택)</span>
            </label>
            <input
              id="child-birthdate"
              type="date"
              aria-label="아이 생년월일"
              value={birthDate}
              onChange={(e) => { setBirthDate(e.target.value); setError(""); }}
              max={today}
              className="w-full h-[52px] px-4 text-[17px] text-ink border border-line-strong rounded-[var(--radius-md)] bg-surface-raised placeholder:text-ink-subtle outline-none focus:border-apricot-strong focus:shadow-[var(--focus-ring)] transition-colors"
            />
          </div>

          {error && (
            <p className="text-sm text-danger text-center">
              <CircleAlert className="inline-block w-4 h-4 mr-1 -mt-0.5 align-middle" strokeWidth={1.75} aria-hidden />
              {error}
            </p>
          )}

          <BubbleButton
            type="submit"
            variant="peach"
            size="lg"
            disabled={loading}
            className="w-full mt-2"
          >
            {loading ? "저장 중..." : "시작하기"}
          </BubbleButton>
        </form>
      </BubbleCard>

      {/* 아바타/사진 선택 모달 */}
      {showAvatarPicker && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
          onClick={() => setShowAvatarPicker(false)}
        >
          <div
            className="bg-surface-raised rounded-t-[var(--radius-xl)] shadow-[var(--shadow-float)] w-full max-w-sm p-5 pb-10"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-center font-bold text-ink text-base mb-4">캐릭터 선택</h3>
            <div className="grid grid-cols-4 gap-3 mb-5">
              {PRESETS.map((p) => (
                <button
                  key={p.path}
                  type="button"
                  onClick={() => { setSelectedAvatar(p.path); setPhotoPreview(null); setShowAvatarPicker(false); setError(""); }}
                  className="flex flex-col items-center gap-1 group"
                >
                  <div className={`w-14 h-14 rounded-full overflow-hidden ring-2 transition-all ${
                    selectedAvatar === p.path && !photoPreview
                      ? "ring-apricot-strong scale-105"
                      : "ring-transparent group-hover:ring-line-strong"
                  }`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.path} alt={p.label} className="w-full h-full object-cover" />
                  </div>
                  <span className="text-xs text-ink-muted">{p.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setShowAvatarPicker(false); fileInputRef.current?.click(); }}
              className="w-full h-11 flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line-strong bg-surface-raised text-sm text-ink hover:bg-surface-sunken transition-colors mb-2"
            >
              <Camera className="w-5 h-5" strokeWidth={1.75} aria-hidden />
              직접 사진 업로드
            </button>
            <button
              type="button"
              onClick={() => setShowAvatarPicker(false)}
              className="w-full min-h-11 py-2 text-xs text-ink-muted"
            >
              나중에 설정할게요
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
