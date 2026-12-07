"use client";

// 연습량 단계 색 (0 · 1~2 · 3~5 · 6+) — 살구 토큰의 농도로 표현
const LEVEL_COLORS = [
  "var(--surface-sunken)",
  "color-mix(in srgb, var(--apricot) 30%, var(--surface))",
  "color-mix(in srgb, var(--apricot) 60%, var(--surface))",
  "var(--apricot)",
];

interface GrassCalendarProps {
  data: Record<string, number>; // "2024-01-15" -> count
  weeks?: number;
}

export function GrassCalendar({ data, weeks = 12 }: GrassCalendarProps) {
  const today = new Date();
  const days: { date: string; count: number }[] = [];

  for (let i = weeks * 7 - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split("T")[0];
    days.push({ date: key, count: data[key] ?? 0 });
  }

  // Group into weeks (columns)
  const grid: { date: string; count: number }[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    grid.push(days.slice(i, i + 7));
  }

  function getColor(count: number): string {
    if (count === 0) return LEVEL_COLORS[0];
    if (count <= 2) return LEVEL_COLORS[1];
    if (count <= 5) return LEVEL_COLORS[2];
    return LEVEL_COLORS[3];
  }

  function getLabel(count: number): string {
    if (count === 0) return "연습 없음";
    return `${count}개 단어`;
  }

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1 min-w-max">
        {grid.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {week.map((day) => (
              <div
                key={day.date}
                title={`${day.date}: ${getLabel(day.count)}`}
                className="grass-cell w-4 h-4"
                style={{ backgroundColor: getColor(day.count) }}
              />
            ))}
          </div>
        ))}
      </div>
      {/* Legend */}
      <div className="flex items-center gap-2 mt-3 text-xs text-ink-muted">
        <span>적음</span>
        {LEVEL_COLORS.map((c) => (
          <div key={c} className="grass-cell w-4 h-4" style={{ backgroundColor: c }} />
        ))}
        <span>많음</span>
      </div>
    </div>
  );
}
