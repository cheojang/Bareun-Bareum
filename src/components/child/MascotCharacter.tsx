"use client";

import { Crown, Star } from "lucide-react";
import { SoriMascot } from "@/components/ui/SoriMascot";

interface Props {
  level: number;
  animated?: boolean;
  size?: "sm" | "md" | "lg";
}

// 레벨 배지 색은 디자인 시스템 토큰만 사용 (면 + 읽히는 글자 짝)
const LEVEL_CONFIG = [
  { label: "아기 소리새",   badgeClass: "bg-apricot-soft text-apricot-strong", extra: null },
  { label: "꼬마 소리새",   badgeClass: "bg-apricot text-on-apricot",          extra: null },
  { label: "소리새",        badgeClass: "bg-leaf-soft text-leaf",               extra: null },
  { label: "빛나는 소리새", badgeClass: "bg-sky-soft text-sky-strong",          extra: "star" },
  { label: "전설의 소리새", badgeClass: "bg-sun text-ink",                      extra: "crown" },
];

const SIZE_PX = { sm: 72, md: 96, lg: 140 };

export function MascotCharacter({ level, animated = false, size = "md" }: Props) {
  const cfg = LEVEL_CONFIG[Math.min(level - 1, 4)];
  const px = SIZE_PX[size];

  return (
    <div className={`flex flex-col items-center gap-2 ${animated ? "animate-float" : ""}`}>
      <div className="relative flex items-center justify-center">
        {/* Level-5 왕관 (보상) */}
        {cfg.extra === "crown" && (
          <Crown
            className="absolute w-7 h-7 text-sun fill-sun"
            strokeWidth={1.75}
            style={{ top: -28, zIndex: 1 }}
            aria-hidden
          />
        )}

        {/* Level-4 별 (보상) */}
        {cfg.extra === "star" && (
          <>
            <Star className="absolute w-5 h-5 text-sun fill-sun" strokeWidth={1.75} style={{ top: -6, left: -8 }} aria-hidden />
            <Star className="absolute w-4 h-4 text-sun fill-sun" strokeWidth={1.75} style={{ bottom: 0, right: -10 }} aria-hidden />
          </>
        )}

        {/* The bird */}
        <SoriMascot size={px} variant="full" animated={animated} />
      </div>

      {/* Level badge */}
      <div className={`px-3 py-1 rounded-full text-xs font-bold ${cfg.badgeClass}`}>
        Lv.{level} {cfg.label}
      </div>
    </div>
  );
}
