"use client";

import { ButtonHTMLAttributes, forwardRef } from "react";

interface BubbleButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "peach" | "mint" | "lavender" | "white" | "ghost" | "gray";
  size?: "sm" | "md" | "lg" | "xl";
}

// 디자인 시스템 Button: primary / secondary / ghost 세 가지.
// 예전 variant 이름은 호출부 수정 없이 그대로 받아 새 모양으로 대응시킨다.
//  - peach            → primary  (살구 면 + 진한 글씨. 흰 글씨는 대비 미달이라 쓰지 않음)
//  - mint·lavender·white·gray → secondary (흰 면 + 테두리)
//  - ghost            → ghost    (살구 진한 글씨만)
const primary = "bg-apricot text-on-apricot hover:brightness-95";
const secondary = "bg-surface-raised text-ink border border-line-strong hover:bg-surface-sunken";
const variantStyles = {
  peach: primary,
  mint: secondary,
  lavender: secondary,
  white: secondary,
  gray: secondary,
  ghost: "bg-transparent text-apricot-strong hover:bg-apricot-soft",
};

// 높이는 control 토큰: sm 36 · md 44 · lg/xl 52 (누르는 것은 44px 이상)
const sizeStyles = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-5 text-base",
  lg: "h-[52px] px-6 text-[17px]",
  xl: "h-[52px] px-7 text-lg",
};

export const BubbleButton = forwardRef<HTMLButtonElement, BubbleButtonProps>(
  ({ variant = "peach", size = "md", className = "", children, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled}
        className={`
          bubble-btn inline-flex items-center justify-center gap-2 font-bold whitespace-nowrap tracking-[-0.01em]
          ${disabled ? "bg-surface-sunken text-ink-subtle cursor-not-allowed" : variantStyles[variant]}
          ${sizeStyles[size]}
          ${className}
        `}
        {...props}
      >
        {children}
      </button>
    );
  }
);

BubbleButton.displayName = "BubbleButton";
