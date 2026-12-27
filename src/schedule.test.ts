import { describe, expect, it } from 'vitest'
import {
  addDays, applyRecall, applySolve, localDate, newConceptSchedule, newProblemSchedule,
  pickDrill, pickDue, shouldSuggestVariation,
} from './schedule'
import type { Concept, Problem } from './types'

const D = '2027-01-10'
const concept = (o: Partial<Concept> = {}): Concept => ({
  id: 'c', name: 'c', notes: { meaning: '', condition: '', usage: '', firstStep: '' },
  schedule: newConceptSchedule(D), lastScore: null, createdAt: 0, ...o,
})
const problem = (o: Partial<Problem> = {}): Problem => ({
  id: 'p', book: 'b', page: '1', number: '1', hasPhoto: false, conceptId: 'c', firstStep: 'x', firstCause: 'A',
  status: 'open', aloneDates: [], schedule: newProblemSchedule(D), lastDrilled: null, createdOn: D, createdAt: 0, ...o,
})
const ALONE = { correct: true, help: 'alone' } as const
const HINT = { correct: true, help: 'hint' } as const
const WRONG = { correct: false, help: 'alone' } as const

describe('날짜', () => {
  it('달, 해, 윤년을 넘어간다', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
  })
  it('자정 직전과 직후를 현지 날짜로 나눈다', () => {
    expect(localDate(new Date(2027, 0, 10, 23, 59, 59))).toBe('2027-01-10')
    expect(localDate(new Date(2027, 0, 11, 0, 0, 0))).toBe('2027-01-11')
  })
})

describe('개념 떠올리기', () => {
  it('새 개념은 오늘 나온다', () => {
    expect(pickDue([concept()], D, 2)).toHaveLength(1)
  })
  it('계속 4~5점이면 3, 7, 14, 30, 30일로 늘어난다', () => {
    let c = concept()
    let day = D
    for (const gap of [3, 7, 14, 30, 30]) {
      c = applyRecall(c, gap % 2 ? 4 : 5, day)
      expect(c.schedule.due).toBe(addDays(day, gap))
      day = c.schedule.due!
    }
  })
  it('3점은 같은 간격, 0~2점은 1일', () => {
    const c = concept({ schedule: { level: 2, due: D, lastReviewed: null } })
    expect(applyRecall(c, 3, D).schedule).toMatchObject({ level: 2, due: addDays(D, 7) })
    for (const s of [0, 1, 2]) expect(applyRecall(c, s, D).schedule).toMatchObject({ level: 0, due: addDays(D, 1) })
  })
  it('하루에 한 번만 바뀐다', () => {
    const once = applyRecall(concept(), 5, D)
    expect(applyRecall(once, 0, D)).toEqual(once)
  })
})

describe('문제 다시 풀기', () => {
  it('새 문제는 정확히 내일 나온다', () => {
    expect(pickDue([problem()], D, 2)).toHaveLength(0)
    expect(pickDue([problem()], addDays(D, 1), 2)).toHaveLength(1)
  })
  it('혼자 정답은 올라가고, 힌트나 해설은 그대로, 오답은 1일', () => {
    const p = problem({ schedule: { level: 1, due: D, lastReviewed: null } })
    expect(applySolve(p, ALONE, D).schedule).toMatchObject({ level: 2, due: addDays(D, 7) })
    expect(applySolve(p, HINT, D).schedule).toMatchObject({ level: 1, due: addDays(D, 3) })
    expect(applySolve(p, { correct: true, help: 'solution' }, D).schedule.due).toBe(addDays(D, 3))
    expect(applySolve(p, WRONG, D).schedule).toMatchObject({ level: 0, due: addDays(D, 1) })
  })
  it('다음 날짜 하루 전에는 안 나오고 그날 나온다', () => {
    const p = applySolve(problem(), ALONE, D)
    expect(pickDue([p], addDays(D, 2), 2)).toHaveLength(0)
    expect(pickDue([p], addDays(D, 3), 2)).toHaveLength(1)
  })
  it('서로 다른 두 날짜에 혼자 맞아야 해결된다', () => {
    const a = applySolve(problem(), ALONE, D)
    expect(a.status).toBe('open')
    expect(applySolve(a, ALONE, D).status).toBe('open') // 같은 날
    expect(applySolve(a, HINT, addDays(D, 3)).status).toBe('open')
    const b = applySolve(a, ALONE, addDays(D, 3))
    expect(b.status).toBe('solved')
    expect(b.schedule.due).toBe(addDays(D, 33))
  })
  it('30일 뒤 확인: 통과하면 끝, 실패하면 다시 열고 처음부터 센다', () => {
    const day = addDays(D, 33)
    const solved = applySolve(applySolve(problem(), ALONE, D), ALONE, addDays(D, 3))
    expect(applySolve(solved, ALONE, day)).toMatchObject({ status: 'closed', schedule: { due: null } })
    const reopened = applySolve(solved, WRONG, day)
    expect(reopened).toMatchObject({ status: 'open', aloneDates: [], schedule: { due: addDays(day, 1) } })
    expect(applySolve(reopened, ALONE, addDays(day, 1)).status).toBe('open')
    expect(applySolve(solved, HINT, day).status).toBe('open')
  })
  it('하루에 한 번만 바뀐다', () => {
    const once = applySolve(problem(), WRONG, D)
    expect(applySolve(once, ALONE, D)).toEqual(once)
  })
})

describe('고르기', () => {
  it('가장 오래 밀린 것부터 고르고, 남은 것은 다음 날 먼저 나온다', () => {
    const mk = (id: string, due: string) => problem({ id, schedule: { level: 0, due, lastReviewed: null } })
    const all = [mk('a', '2027-01-09'), mk('b', '2027-01-01'), mk('c', '2027-01-05'), mk('d', '2027-01-11')]
    expect(pickDue(all, D, 2).map((p) => p.id)).toEqual(['b', 'c'])
    const rest = all.map((p) => (['b', 'c'].includes(p.id) ? applySolve(p, WRONG, D) : p))
    expect(pickDue(rest, addDays(D, 1), 2).map((p) => p.id)[0]).toBe('a')
  })
  it('첫 단계 고르기는 개념을 섞고, 첫 단계가 없거나 오늘 풀 문제는 뺀다', () => {
    const old = { createdOn: '2027-01-01' }
    const all = [
      problem({ ...old, id: '1', conceptId: 'x', createdAt: 1 }),
      problem({ ...old, id: '2', conceptId: 'x', createdAt: 2 }),
      problem({ ...old, id: '3', conceptId: 'y', createdAt: 3 }),
      problem({ ...old, id: '4', conceptId: 'z', createdAt: 4, firstStep: ' ' }),
      problem({ ...old, id: '5', conceptId: 'z', createdAt: 5 }),
    ]
    expect(pickDrill(all, D, ['5']).map((p) => p.id)).toEqual(['1', '3', '2'])
  })
  it('같은 개념뿐이면 그냥 나오고, 오늘 추가한 문제는 뒤로 간다', () => {
    const all = [problem({ id: 'new' }), problem({ id: 'old', createdOn: '2027-01-01', lastDrilled: '2027-01-09' })]
    expect(pickDrill(all, D, []).map((p) => p.id)).toEqual(['old', 'new'])
  })
})

it('기억은 하는데 시작을 못 했을 때만 변형 문제를 권한다', () => {
  expect(shouldSuggestVariation(4, 'A')).toBe(true)
  expect(shouldSuggestVariation(3, 'A')).toBe(false)
  expect(shouldSuggestVariation(5, 'K')).toBe(false)
  expect(shouldSuggestVariation(null, 'A')).toBe(false)
})
