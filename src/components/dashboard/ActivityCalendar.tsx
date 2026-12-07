"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";

type Day = { date: string; count: number };

const TOTAL_DAYS = 14;
const DOW = ["일", "월", "화", "수", "목", "금", "토"];

export function ActivityCalendar({ data }: { data: Day[] }) {
  const [selected, setSelected] = useState<string | null>(null);

  const { days, todayStr } = useMemo(() => {
    const map = new Map(data.map((d) => [d.date, d.count]));

    // 클라이언트 기준 오늘 날짜 (KST)
    const now = new Date();
    const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const todayStr = kst.toISOString().slice(0, 10);

    const days = Array.from({ length: TOTAL_DAYS }, (_, i) => {
      const d = new Date(kst);
      d.setDate(kst.getDate() - (TOTAL_DAYS - 1 - i));
      const date = d.toISOString().slice(0, 10);
      const [, m, dd] = date.split("-").map(Number);
      return {
        date,
        count: map.get(date) ?? 0,
        dow: d.getDay(),   // 0=일 ~ 6=토
        dayNum: dd,
        month: m,
      };
    });

    return { days, todayStr };
  }, [data]);

  const row1 = days.slice(0, 7);  // 지난주
  const row2 = days.slice(7);     // 이번주

  const selectedDay = selected ? days.find((d) => d.date === selected) : null;

  const renderCell = (day: (typeof days)[0]) => {
    const isToday = day.date === todayStr;
    const practiced = day.count > 0;
    const isSelected = selected === day.date;

    return (
      <button
        key={day.date}
        onClick={() => setSelected(isSelected ? null : day.date)}
        className="flex flex-col items-center gap-0.5 group"
        style={{ WebkitTapHighlightColor: "transparent" }}
      >
        <div
          className="w-full aspect-square rounded-[var(--radius-sm)] flex items-center justify-center text-xs transition-transform duration-150 ease-out group-active:scale-[0.98]"
          style={{
            backgroundColor: practiced ? "var(--apricot)" : "var(--surface-sunken)",
            color: practiced ? "var(--on-apricot)" : "var(--ink-subtle)",
            fontWeight: 700,
            boxShadow: !practiced && isToday ? "0 0 0 2px var(--apricot) inset" : "none",
            outline: isToday && !practiced ? "2px solid var(--apricot)" : isSelected ? "2px solid var(--apricot-strong)" : "none",
            outlineOffset: "1px",
          }}
        >
          {day.dayNum}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-1.5">
      {/* 요일 헤더 */}
      <div className="grid grid-cols-7 gap-1 px-0.5">
        {row1.map((day) => (
          <div
            key={day.date}
            className={`text-center text-xs font-semibold ${
              day.dow === 0 ? "text-danger" : day.dow === 6 ? "text-sky-strong" : "text-ink-subtle"
            }`}
          >
            {DOW[day.dow]}
          </div>
        ))}
      </div>

      {/* 지난주 */}
      <div className="grid grid-cols-7 gap-1">
        {row1.map(renderCell)}
      </div>

      {/* 이번주 */}
      <div className="grid grid-cols-7 gap-1">
        {row2.map(renderCell)}
      </div>

      {/* 선택 툴팁 */}
      <div className="h-5 mt-0.5 px-0.5">
        {selectedDay ? (
          <p className="text-xs text-ink-muted animate-fade-in">
            <span className="font-bold text-ink">
              {selectedDay.month}월 {selectedDay.dayNum}일
            </span>
            {" — "}
            {selectedDay.count > 0
              ? (
                <span className="text-apricot-strong font-semibold">
                  {selectedDay.count}회 연습{" "}
                  <Check className="inline-block w-4 h-4 align-[-3px]" strokeWidth={1.75} aria-hidden />
                </span>
              )
              : <span className="text-ink-subtle">연습 안 했어요</span>}
          </p>
        ) : (
          <p className="text-xs text-ink-subtle">날짜를 탭하면 자세히 볼 수 있어요</p>
        )}
      </div>
    </div>
  );
}
