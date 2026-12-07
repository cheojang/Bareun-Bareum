"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { setSelectedChild } from "@/lib/child-cookie";
import { Check, ChevronDown, LogOut } from "lucide-react";

interface Child {
  id: string;
  name: string;
  mascotLevel: number;
  image?: string | null;
}

interface Props {
  children: Child[];
  selectedId: string;
}

// 사진이 없는 아이는 이름 첫 글자를 원 안에 (예전 레벨 이모지 🥚🐣 대신)
function Initial({ name, size }: { name: string; size: "sm" | "md" }) {
  return (
    <span
      aria-hidden
      className={`grid place-items-center rounded-full bg-sky-soft text-sky-strong font-bold shrink-0 ${
        size === "sm" ? "w-6 h-6 text-[13px]" : "w-7 h-7 text-sm"
      }`}
    >
      {name.slice(0, 1)}
    </span>
  );
}

export function ChildSelector({ children, selectedId }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = children.find((c) => c.id === selectedId) ?? children[0];

  // 외부 클릭 시 닫기
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleSelect(child: Child) {
    setOpen(false);
    await setSelectedChild(child.id);
    router.refresh();
  }

  if (children.length === 0) return null;

  return (
    <div ref={ref} className="relative flex items-center">
      {/* 트리거 버튼 */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-1.5 h-9 pl-1.5 pr-2.5 rounded-full border border-line-strong bg-surface-raised hover:bg-surface-sunken transition-colors"
      >
        {selected?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={selected.image}
            alt={selected.name}
            className="w-6 h-6 rounded-full object-cover flex-shrink-0"
          />
        ) : (
          <Initial name={selected?.name ?? "?"} size="sm" />
        )}
        <span className="text-[15px] font-bold text-ink max-w-[70px] truncate">
          {selected?.name ?? "선택"}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`}
          strokeWidth={2}
          aria-hidden
        />
      </button>

      {/* 드롭다운 */}
      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-48 rounded-[var(--radius-lg)] bg-surface-raised border border-line shadow-[var(--shadow-float)] z-50 overflow-hidden"
        >
          {children.map((child) => {
            const isSelected = child.id === selected?.id;
            return (
              <button
                key={child.id}
                onClick={() => handleSelect(child)}
                className={`w-full flex items-center gap-2 px-4 min-h-11 text-left transition-colors
                  ${isSelected ? "bg-apricot-soft" : "hover:bg-surface-sunken"}`}
              >
                {child.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={child.image}
                    alt={child.name}
                    className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                  />
                ) : (
                  <Initial name={child.name} size="md" />
                )}
                <span className={`text-sm font-bold ${isSelected ? "text-apricot-strong" : "text-ink"}`}>
                  {child.name}
                </span>
                {isSelected && <Check className="ml-auto w-4 h-4 text-apricot-strong" strokeWidth={2.25} aria-label="선택됨" />}
              </button>
            );
          })}

          {/* 구분선 + 계정 메뉴 (로그아웃) — 설정은 하단 탭에 있어 제외 */}
          <div className="border-t border-line">
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="w-full flex items-center gap-2 px-4 min-h-11 text-left hover:bg-danger-soft transition-colors"
            >
              <LogOut className="w-4 h-4 text-danger" strokeWidth={2} aria-hidden />
              <span className="text-sm font-bold text-danger">로그아웃</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
