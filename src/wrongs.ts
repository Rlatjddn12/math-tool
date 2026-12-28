// 문제지 오답을 고르고 세는 규칙 (저장이나 화면과 상관없는 계산만)
import { addDays } from './schedule'
import type { LocalDate, Wrong, WrongType } from './types'

/** 다시 풀 문제: 동그라미를 안 친 것만, 오래된 것부터 */
export function toRetry(wrongs: Wrong[]): Wrong[] {
  return wrongs.filter((w) => w.circledOn === null).sort((a, b) => a.createdAt - b.createdAt)
}

/** 이번 주 월요일 */
export function weekStart(today: LocalDate): LocalDate {
  const day = new Date(`${today}T00:00:00Z`).getUTCDay()
  return addDays(today, -((day + 6) % 7))
}

/** 자주 나온 순서. 횟수가 같으면 최근에 쓴 것이 먼저다. */
export function topReasons(wrongs: Wrong[], limit: number): { reason: string; count: number }[] {
  const found = new Map<string, { count: number; last: number }>()
  for (const w of wrongs) {
    if (w.type !== 'M' || !w.reason) continue
    const f = found.get(w.reason) ?? { count: 0, last: 0 }
    found.set(w.reason, { count: f.count + 1, last: Math.max(f.last, w.createdAt) })
  }
  return [...found]
    .sort(([, a], [, b]) => b.count - a.count || b.last - a.last)
    .slice(0, limit)
    .map(([reason, { count }]) => ({ reason, count }))
}

/** 이번 주(월~일)에 새로 적은 오답 */
export function weekStats(wrongs: Wrong[], today: LocalDate) {
  const from = weekStart(today)
  const to = addDays(from, 6)
  const week = wrongs.filter((w) => w.createdOn >= from && w.createdOn <= to)
  const counts: Record<WrongType, number> = { C: 0, M: 0, T: 0 }
  for (const w of week) counts[w.type]++
  const most = Math.max(...Object.values(counts))
  const top = (['C', 'M', 'T'] as const).filter((t) => most > 0 && counts[t] === most)
  return { from, to, total: week.length, counts, top, reasons: topReasons(week, 3) }
}
