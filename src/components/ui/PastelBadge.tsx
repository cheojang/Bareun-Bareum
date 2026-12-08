import { HTMLAttributes } from "react";

interface PastelBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  color?: "peach" | "mint" | "lavender" | "yellow" | "pink" | "neutral";
}

// 디자인 시스템 Chip: 짧은 분류·상태 표시. 색은 의미별 soft 바탕 + strong 글자.
const colorStyles = {
  peach: "bg-apricot-soft text-apricot-strong",
  mint: "bg-leaf-soft text-leaf",
  lavender: "bg-sky-soft text-sky-strong",
  yellow: "bg-surface-sunken text-ink",
  neutral: "bg-surface-sunken text-ink",
  pink: "bg-danger-soft text-danger",
};

export function PastelBadge({
  color = "peach",
  className = "",
  children,
  ...props
}: PastelBadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center gap-1
        h-7 px-3 rounded-full text-[13px] leading-[18px] font-semibold whitespace-nowrap
        ${colorStyles[color]}
        ${className}
      `}
      {...props}
    >
      {children}
    </span>
  );
}
