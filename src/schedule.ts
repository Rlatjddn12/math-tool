// 다음 복습 날짜와 오늘 할 것을 정하는 규칙
import type { Cause, Concept, Help, LocalDate, Problem, Schedule } from './types'

export const INTERVALS = [1, 3, 7, 14, 30] as const
export const CHECK_AFTER_DAYS = 30
export const MAX_RECALL = 2
export const MAX_DRILL = 3
export const MAX_SOLVE = 2

const pad = (n: number) => String(n).padStart(2, '0')

/** 기기의 현지 날짜 */
export function localDate(now: Date = new Date()): LocalDate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** 날짜만 계산한다. UTC로 계산해서 서머타임의 영향을 받지 않는다. */
export function addDays(date: LocalDate, days: number): LocalDate {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

type Move = 'up' | 'same' | 'reset'

function move(s: Schedule, how: Move, today: LocalDate): Schedule {
  const level = how === 'reset' ? 0 : how === 'up' ? Math.min(s.level + 1, INTERVALS.length - 1) : s.level
  return { level, due: addDays(today, INTERVALS[level]!), lastReviewed: today }
}

export const newConceptSchedule = (today: LocalDate): Schedule => ({ level: 0, due: today, lastReviewed: null })
export const newProblemSchedule = (today: LocalDate): Schedule => ({
  level: 0,
  due: addDays(today, INTERVALS[0]),
  lastReviewed: null,
})

export function applyRecall(c: Concept, score: number, today: LocalDate): Concept {
  if (c.schedule.lastReviewed === today) return c
  const how: Move = score >= 4 ? 'up' : score === 3 ? 'same' : 'reset'
  return { ...c, lastScore: score, schedule: move(c.schedule, how, today) }
}

export function applySolve(p: Problem, r: { correct: boolean; help: Help }, today: LocalDate): Problem {
  if (p.schedule.lastReviewed === today) return p
  const alone = r.correct && r.help === 'alone'

  // 해결 뒤 30일 확인
  if (p.status !== 'open') {
    if (alone) return { ...p, status: 'closed', schedule: { ...p.schedule, due: null, lastReviewed: today } }
    return { ...p, status: 'open', aloneDates: [], schedule: move(p.schedule, r.correct ? 'same' : 'reset', today) }
  }

  if (!alone) return { ...p, schedule: move(p.schedule, r.correct ? 'same' : 'reset', today) }

  const aloneDates = [...new Set([...p.aloneDates, today])]
  const schedule = move(p.schedule, 'up', today)
  if (aloneDates.length < 2) return { ...p, aloneDates, schedule }
  return { ...p, aloneDates, status: 'solved', schedule: { ...schedule, due: addDays(today, CHECK_AFTER_DAYS) } }
}

/**
 * 개념은 기억하는데(4~5점) 시작을 못 해서 틀렸으면 변형 문제를 권한다.
 * 문제를 틀려도 개념 복습 날짜는 건드리지 않으므로 복습이 더 잡히지 않는다.
 */
export function shouldSuggestVariation(lastScore: number | null, cause: Cause | null): boolean {
  return cause === 'A' && lastScore !== null && lastScore >= 4
}

/** 가장 오래 밀린 것부터 limit개. 나머지는 그대로 두면 내일 다시 후보가 된다. */
export function pickDue<T extends { schedule: Schedule; createdAt: number }>(
  items: T[],
  today: LocalDate,
  limit: number,
): T[] {
  return items
    .filter((i) => i.schedule.due !== null && i.schedule.due <= today)
    .sort((a, b) => (a.schedule.due! < b.schedule.due! ? -1 : a.schedule.due! > b.schedule.due! ? 1 : a.createdAt - b.createdAt))
    .slice(0, limit)
}

/** 첫 단계 고르기 문제. 오래 안 한 것부터, 되도록 같은 개념이 연달아 나오지 않게. */
export function pickDrill(problems: Problem[], today: LocalDate, excludeIds: string[], limit = MAX_DRILL): Problem[] {
  // 오늘 추가한 문제는 첫 단계를 방금 적었으니 맨 뒤로 보낸다.
  const key = (p: Problem) => (p.createdOn === today ? '9' : (p.lastDrilled ?? '0'))
  const pool = problems
    .filter((p) => p.firstStep.trim() !== '' && !excludeIds.includes(p.id))
    .sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : a.createdAt - b.createdAt))
  const picked: Problem[] = []
  while (picked.length < limit && pool.length > 0) {
    const prev = picked.at(-1)?.conceptId
    const i = pool.findIndex((p) => p.conceptId !== prev)
    picked.push(...pool.splice(Math.max(i, 0), 1))
  }
  return picked
}
