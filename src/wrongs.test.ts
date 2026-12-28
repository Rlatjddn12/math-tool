// 오답 규칙, 예전 기록 유지, 백업 확인
import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { makeBackup, restoreBackup } from './backup'
import * as store from './db'
import type { Wrong } from './types'
import { toRetry, weekStart, weekStats } from './wrongs'

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 10, 20) }))
afterEach(() => vi.useRealTimers())

const w = (o: Partial<Wrong>): Wrong => ({
  id: 'x', sheet: 's', number: '1', type: 'C', reason: '', unit: '', hasPhoto: false,
  circledOn: null, missedAgain: 0, createdOn: '2027-01-10', createdAt: 0, ...o,
})

it('버전 1에 있던 기록은 업데이트해도 그대로다', async () => {
  const old = await openDB('math-tool', 1, {
    upgrade(d) {
      for (const n of ['concepts', 'problems', 'photos', 'recalls', 'drills', 'solves', 'sessions']) d.createObjectStore(n, { keyPath: 'id' })
    },
  })
  const concept = { id: 'c', name: '내 개념', createdAt: 0 }
  await old.put('concepts', concept)
  old.close()
  expect(await store.listConcepts()).toEqual([concept])
  expect(await store.listWrongs()).toEqual([])
})

it('한 주는 월요일부터 일요일까지다', () => {
  expect(weekStart('2027-01-10')).toBe('2027-01-04') // 일
  expect(weekStart('2027-01-11')).toBe('2027-01-11') // 월
  expect(weekStart('2027-01-01')).toBe('2026-12-28') // 해가 바뀌는 주
})

it('이번 주 개수, 제일 많은 유형, 실수 이유 상위 3개', () => {
  const m = (reason: string, createdAt: number) => w({ type: 'M', reason, createdAt })
  const s = weekStats([
    m('계산', 1), m('계산', 2), m('부호', 3), m('단위', 4), m('급함', 5), w({ type: 'T' }),
    w({ createdOn: '2027-01-04' }), w({ createdOn: '2027-01-03' }),
  ], '2027-01-10')
  expect(s).toMatchObject({ total: 7, counts: { C: 1, M: 5, T: 1 }, top: ['M'] })
  expect(s.reasons).toEqual([{ reason: '계산', count: 2 }, { reason: '급함', count: 1 }, { reason: '단위', count: 1 }])
  expect(weekStats([w({}), w({ type: 'T' })], '2027-01-10').top).toEqual(['C', 'T'])
  expect(weekStats([], '2027-01-10').top).toEqual([])
})

it('동그라미 안 친 것만 오래된 순서로 나온다', () => {
  const list = [w({ id: 'b', createdAt: 2 }), w({ id: 'a', createdAt: 1 }), w({ id: 'c', circledOn: '2027-01-10' })]
  expect(toRetry(list).map((x) => x.id)).toEqual(['a', 'b'])
})

it('내보내고, 바뀐 뒤에 불러오면 사진까지 돌아온다. 이상한 파일은 거절한다', async () => {
  const bytes = new Uint8Array(100_000).map((_, i) => i % 256)
  const a = await store.addWrong({ sheet: 's', number: '1', type: 'C', reason: '남으면 안 됨', unit: '' }, { type: 'image/jpeg', data: bytes.buffer })
  expect(a.reason).toBe('')
  const text = await makeBackup()
  await store.deleteWrong(a.id)
  await store.addWrong({ sheet: 's', number: '2', type: 'T', reason: '', unit: '' }, null)

  for (const bad of ['x', 'null', '{}', '{"app":"math-tool","version":1,"data":{}}', text.replace('"wrongs":[{"id"', '"wrongs":[{"no"')]) {
    await expect(restoreBackup(bad)).rejects.toThrow()
  }
  expect((await store.listWrongs()).map((x) => x.number)).toEqual(['2'])

  await restoreBackup(text)
  expect(await store.listWrongs()).toEqual([a])
  expect(new Uint8Array((await store.getPhoto(a.id))!.data)).toEqual(bytes)
  expect((await store.listConcepts())[0]!.name).toBe('내 개념')
})
