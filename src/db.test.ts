import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as store from './db'

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 10, 20) }))
afterEach(() => vi.useRealTimers())

const input = { book: '쎈', page: '10', number: '3', firstStep: '식 세우기', firstCause: 'A' as const }

it('추가 → 세션 → 다음 날짜까지 이어진다', async () => {
  const concepts = await store.listConcepts()
  expect(concepts).toHaveLength(10)
  expect(concepts.every((c) => Object.values(c.notes).every((v) => v === ''))).toBe(true)

  const photo = { type: 'image/jpeg', data: new Uint8Array([1, 2, 3]).buffer }
  const p = await store.addProblem({ ...input, conceptId: concepts[0]!.id }, photo)
  expect([...new Uint8Array((await store.getPhoto(p.id))!.data)]).toEqual([1, 2, 3])

  // 하루 뒤: 풀 차례인 문제는 첫 단계 고르기에 안 나온다.
  vi.setSystemTime(new Date(2027, 0, 11, 20))
  let s = (await store.startSession())!
  expect(s.steps.map((x) => x.kind)).toEqual(['recall', 'solve', 'wrap'])

  // 쓰다가 꺼도 그대로 남는다.
  s = { ...s, draft: { ...s.draft, recall: { ...s.draft.recall, meaning: '쓰던 글' } } }
  await store.saveSession(s)
  s = (await store.startSession())!
  expect(s.draft.recall.meaning).toBe('쓰던 글')

  s = await store.submitRecall({ ...s, draft: { ...s.draft, score: 5 } })
  s = await store.submitRecall({ ...s, draft: { ...s.draft, score: 1 } })
  expect(s.draft.recall.meaning).toBe('')
  await expect(store.submitSolve(s)).rejects.toThrow()
  s = await store.submitSolve({ ...s, draft: { ...s.draft, correct: false, help: 'alone', cause: 'A' } })
  expect(s.steps[s.stepIndex]!.kind).toBe('wrap')

  const after = await store.listConcepts()
  expect(after.slice(0, 3).map((c) => c.schedule.due)).toEqual(['2027-01-14', '2027-01-12', '2027-01-10'])
  expect((await store.listProblems())[0]!.schedule.due).toBe('2027-01-12')

  expect(await store.finishedToday()).toBe(false)
  await store.finishSession(s)
  expect(await store.finishedToday()).toBe(true)
  vi.setSystemTime(new Date(2027, 0, 12, 0, 1))
  expect(await store.finishedToday()).toBe(false)
  // 어제 밀린 개념(세 번째, 네 번째)이 먼저다.
  expect((await store.planToday())![0]!.itemIds).toEqual([after[2]!.id, after[3]!.id])
})

it('다 건너뛴 세션은 한 것으로 치지 않는다', async () => {
  let s = (await store.startSession())!
  while (s.steps[s.stepIndex]!.kind !== 'wrap') s = store.nextStep(s)
  await store.finishSession(s)
  expect(await store.openSession()).toBeNull()
})
