/**
 * 월요일 시작 주의 "N월 M주차" 라벨.
 * 규칙: 그 주의 월요일이 속한 달 기준, M = ceil((월요일의 일(日) + 그 달 1일의 요일 오프셋(월=0 … 일=6)) / 7)
 *
 * 검증된 예시:
 *   2026-12-14(월) → 12월 3주차   (12/1이 화요일 → 오프셋 1, (14+1)/7 → 3)
 *   2026-12-07(월) → 12월 2주차   (7+1)/7 → 2
 *   2026-06-01(월) → 6월 1주차    (6/1이 월요일 → 오프셋 0, (1+0)/7 → 1)
 *   2026-11-30(월) → 11월 6주차   (11/1이 일요일 → 오프셋 6, (30+6)/7 → 6)
 *
 * @param mondayKst 주 시작(월요일) 날짜를 KST 벽시계 시각으로 UTC 필드에 담은 Date (getUTC* 로 읽음)
 */
export function weekOfMonthLabel(mondayKst: Date): { month: number; week: number } {
  const y = mondayKst.getUTCFullYear();
  const m = mondayKst.getUTCMonth();
  const day = mondayKst.getUTCDate();
  const firstDow = new Date(Date.UTC(y, m, 1)).getUTCDay(); // 일=0 … 토=6
  const offset = (firstDow + 6) % 7; // 월=0 … 일=6
  return { month: m + 1, week: Math.ceil((day + offset) / 7) };
}
