import { HTMLAttributes } from "react";

interface BubbleCardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: "sm" | "md" | "lg";
  color?: "white" | "peach" | "mint" | "lavender" | "yellow";
}

// 디자인 시스템 Card: 흰 면 + 1px line 테두리 + radius-lg, 그림자 없음(.bubble-card).
// 색 있는 카드는 '상태를 알리는 묶음'일 때만 — 의미가 같은 soft 토큰으로 대응시킨다.
const colorStyles = {
  white: "",
  peach: "bg-apricot-soft! border-transparent!",
  mint: "bg-leaf-soft! border-transparent!",
  lavender: "bg-sky-soft! border-transparent!",
  yellow: "bg-apricot-soft! border-transparent!",
};

// 카드 안쪽 여백: 기본 space-5(20px)
const paddingStyles = {
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

export function BubbleCard({
  padding = "md",
  color = "white",
  className = "",
  children,
  ...props
}: BubbleCardProps) {
  return (
    <div
      className={`
        bubble-card
        ${colorStyles[color]}
        ${paddingStyles[padding]}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
