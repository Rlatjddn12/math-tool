// 기기 안의 저장소(IndexedDB)에 넣고 꺼내는 일을 모두 맡는 파일
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import {
  applyRecall, applySolve, localDate, MAX_RECALL, MAX_SOLVE, newConceptSchedule, newProblemSchedule, pickDrill, pickDue,
} from './schedule'
import type {
  Cause, Concept, Draft, DrillLog, Notes, Photo, Problem, RecallLog, Session, SolveLog, StepKind, Wrong,
} from './types'

interface Schema extends DBSchema {
  concepts: { key: string; value: Concept }
  problems: { key: string; value: Problem }
  photos: { key: string; value: Photo }
  recalls: { key: string; value: RecallLog }
  drills: { key: string; value: DrillLog }
  solves: { key: string; value: SolveLog }
  sessions: { key: string; value: Session }
  wrongs: { key: string; value: Wrong }
}

const SEED = [
  '유한소수 조건', '순환소수와 분수', '거듭제곱 계산',
  '닮음과 평행선', '보조선', '닮음비', '각의 이등분선', '무게중심',
  '피타고라스 정리의 응용', '구하려는 값이 제곱이나 합인 문제',
]

export const emptyNotes = (): Notes => ({ meaning: '', condition: '', usage: '', firstStep: '' })
const newId = () => crypto.randomUUID()

function makeConcept(name: string, createdAt: number): Concept {
  return {
    id: newId(), name, notes: emptyNotes(), schedule: newConceptSchedule(localDate()), lastScore: null, createdAt,
  }
}

let opened: Promise<IDBPDatabase<Schema>> | null = null
export function db() {
  opened ??= openDB<Schema>('math-tool', 2, {
    upgrade(d, oldVersion) {
      // 버전 2: 문제지 오답이 새로 생겼다. 예전 기록은 건드리지 않는다.
      d.createObjectStore('wrongs', { keyPath: 'id' })
      if (oldVersion >= 1) return
      for (const name of ['problems', 'photos', 'recalls', 'drills', 'solves', 'sessions'] as const) {
        d.createObjectStore(name, { keyPath: 'id' })
      }
      const concepts = d.createObjectStore('concepts', { keyPath: 'id' })
      SEED.forEach((name, i) => void concepts.add(makeConcept(name, i)))
    },
    // 다른 탭이 새 버전으로 바꾸려고 하면 비켜 준다.
    blocking(_current, _next, event) { (event.target as IDBDatabase).close(); opened = null },
    // iOS가 뒤에서 연결을 끊으면 다음에 다시 연다.
    terminated() { opened = null },
  })
  return opened
}

// ── 개념 ──
export async function listConcepts() {
  return (await (await db()).getAll('concepts')).sort((a, b) => a.createdAt - b.createdAt)
}
export async function addConcept(name: string) {
  await (await db()).add('concepts', makeConcept(name.trim(), Date.now()))
}
export async function saveNotes(id: string, notes: Notes) {
  const tx = (await db()).transaction('concepts', 'readwrite')
  const c = await tx.store.get(id)
  if (c) await tx.store.put({ ...c, notes })
  await tx.done
}

// ── 문제 ──
export async function listProblems() {
  return (await (await db()).getAll('problems')).sort((a, b) => a.createdAt - b.createdAt)
}
export type NewProblem = Pick<Problem, 'book' | 'page' | 'number' | 'conceptId' | 'firstStep' | 'firstCause'>
export async function addProblem(input: NewProblem, photo: Omit<Photo, 'id'> | null) {
  const today = localDate()
  const problem: Problem = {
    ...input, id: newId(), hasPhoto: photo !== null, status: 'open', aloneDates: [],
    schedule: newProblemSchedule(today), lastDrilled: null, createdOn: today, createdAt: Date.now(),
  }
  const tx = (await db()).transaction(['problems', 'photos'], 'readwrite')
  void tx.objectStore('problems').add(problem)
  if (photo) void tx.objectStore('photos').add({ ...photo, id: problem.id })
  await tx.done
  return problem
}
export async function saveFirstStep(id: string, firstStep: string) {
  const tx = (await db()).transaction('problems', 'readwrite')
  const p = await tx.store.get(id)
  if (p) await tx.store.put({ ...p, firstStep: firstStep.trim() })
  await tx.done
}
export async function getPhoto(id: string) {
  return (await db()).get('photos', id)
}

// ── 세션 ──
export const emptyDraft = (): Draft => ({
  submitted: false,
  recall: emptyNotes(),
  score: null,
  drill: { given: '', goal: null, conceptId: '', firstStep: '' },
  mark: null,
  correct: null, help: null, cause: null,
})

/** 끝내지 않은 세션. 어제 것이라도 이어서 할 수 있다. */
export async function openSession() {
  return (await (await db()).getAll('sessions')).find((s) => s.finishedAt === null) ?? null
}
export async function finishedToday() {
  const today = localDate()
  return (await (await db()).getAll('sessions')).some((s) => s.finishedAt !== null && s.date === today)
}

/** 오늘 할 것을 고른다. 할 게 없으면 null. */
export async function planToday(): Promise<Session['steps'] | null> {
  const today = localDate()
  const [concepts, problems] = await Promise.all([listConcepts(), listProblems()])
  const solve = pickDue(problems, today, MAX_SOLVE).map((p) => p.id)
  const all: [StepKind, string[]][] = [
    ['recall', pickDue(concepts, today, MAX_RECALL).map((c) => c.id)],
    ['drill', pickDrill(problems, today, solve).map((p) => p.id)],
    ['solve', solve],
  ]
  const steps = all.filter(([, ids]) => ids.length > 0).map(([kind, itemIds]) => ({ kind, itemIds, seconds: 0 }))
  return steps.length ? [...steps, { kind: 'wrap', itemIds: [], seconds: 0 }] : null
}

export async function startSession() {
  const existing = await openSession()
  if (existing) return existing
  const steps = await planToday()
  if (!steps) return null
  const session: Session = {
    id: newId(), date: localDate(), startedAt: Date.now(), finishedAt: null,
    steps, stepIndex: 0, itemIndex: 0, itemSeconds: 0, draft: emptyDraft(), records: 0,
  }
  await (await db()).add('sessions', session)
  return session
}
export async function saveSession(s: Session) {
  await (await db()).put('sessions', s)
}

export function nextStep(s: Session): Session {
  return { ...s, stepIndex: s.stepIndex + 1, itemIndex: 0, itemSeconds: 0, draft: emptyDraft() }
}
function nextItem(s: Session): Session {
  const step = s.steps[s.stepIndex]!
  const done = { ...s, records: s.records + 1 }
  if (s.itemIndex + 1 >= step.itemIds.length) return nextStep(done)
  return { ...done, itemIndex: s.itemIndex + 1, itemSeconds: 0, draft: emptyDraft() }
}
function logBase(s: Session) {
  const step = s.steps[s.stepIndex]!
  const itemId = step.itemIds[s.itemIndex]!
  return { itemId, base: { id: `${s.id}:${step.kind}:${itemId}`, sessionId: s.id, date: localDate(), at: Date.now() } }
}

// 기록, 복습 날짜, 세션 위치를 한 번에 저장한다. 중간에 꺼져도 반만 저장되지 않는다.
export async function submitRecall(s: Session) {
  const { score } = s.draft
  if (score === null) throw new Error('점수를 안 골랐어')
  const { itemId, base } = logBase(s)
  const next = nextItem(s)
  const tx = (await db()).transaction(['concepts', 'recalls', 'sessions'], 'readwrite')
  const c = await tx.objectStore('concepts').get(itemId)
  if (c) {
    void tx.objectStore('concepts').put(applyRecall(c, score, base.date))
    void tx.objectStore('recalls').put({ ...base, conceptId: itemId, score, answer: s.draft.recall })
  }
  void tx.objectStore('sessions').put(next)
  await tx.done
  return next
}
export async function submitDrill(s: Session) {
  const { mark } = s.draft
  if (mark === null) throw new Error('채점을 안 했어')
  const { itemId, base } = logBase(s)
  const next = nextItem(s)
  const tx = (await db()).transaction(['problems', 'drills', 'sessions'], 'readwrite')
  const p = await tx.objectStore('problems').get(itemId)
  if (p) {
    void tx.objectStore('problems').put({ ...p, lastDrilled: base.date })
    void tx.objectStore('drills').put({ ...base, problemId: itemId, conceptId: p.conceptId, answer: s.draft.drill, mark })
  }
  void tx.objectStore('sessions').put(next)
  await tx.done
  return next
}
export async function submitSolve(s: Session) {
  const { correct, help, cause } = s.draft
  if (correct === null || help === null || (!correct && cause === null)) throw new Error('결과를 다 고르지 않았어')
  const { itemId, base } = logBase(s)
  const next = nextItem(s)
  const tx = (await db()).transaction(['problems', 'solves', 'sessions'], 'readwrite')
  const p = await tx.objectStore('problems').get(itemId)
  if (p) {
    void tx.objectStore('problems').put(applySolve(p, { correct, help }, base.date))
    void tx.objectStore('solves').put({
      ...base, problemId: itemId, conceptId: p.conceptId, correct, help, cause: correct ? null : cause, seconds: s.itemSeconds,
    })
  }
  void tx.objectStore('sessions').put(next)
  await tx.done
  return next
}

export async function sessionLogs(sessionId: string) {
  const d = await db()
  const [recalls, solves] = await Promise.all([d.getAll('recalls'), d.getAll('solves')])
  const mine = <T extends { sessionId: string; at: number }>(logs: T[]) =>
    logs.filter((l) => l.sessionId === sessionId).sort((a, b) => a.at - b.at)
  return { recalls: mine(recalls), solves: mine(solves) }
}
export async function changeCause(logId: string, cause: Cause) {
  const tx = (await db()).transaction('solves', 'readwrite')
  const log = await tx.store.get(logId)
  if (log) await tx.store.put({ ...log, cause })
  await tx.done
}
/** 기록이 하나도 없는 세션은 한 것으로 치지 않고 지운다. */
export async function finishSession(s: Session) {
  if (s.records === 0) await (await db()).delete('sessions', s.id)
  else await saveSession({ ...s, finishedAt: Date.now() })
}

// ── 문제지 오답 ──
export async function listWrongs() {
  return (await (await db()).getAll('wrongs')).sort((a, b) => a.createdAt - b.createdAt)
}
export type NewWrong = Pick<Wrong, 'sheet' | 'number' | 'type' | 'reason' | 'unit'>
export async function addWrong(input: NewWrong, photo: Omit<Photo, 'id'> | null) {
  const wrong: Wrong = {
    id: newId(), sheet: input.sheet.trim(), number: input.number.trim(), type: input.type,
    reason: input.type === 'M' ? input.reason.trim() : '', unit: input.unit.trim(), hasPhoto: photo !== null,
    circledOn: null, missedAgain: 0, createdOn: localDate(), createdAt: Date.now(),
  }
  const tx = (await db()).transaction(['wrongs', 'photos'], 'readwrite')
  void tx.objectStore('wrongs').add(wrong)
  if (photo) void tx.objectStore('photos').add({ ...photo, id: wrong.id })
  await tx.done
  return wrong
}
export async function saveWrong(wrong: Wrong) {
  await (await db()).put('wrongs', wrong)
}
export async function deleteWrong(id: string) {
  const tx = (await db()).transaction(['wrongs', 'photos'], 'readwrite')
  void tx.objectStore('wrongs').delete(id)
  void tx.objectStore('photos').delete(id)
  await tx.done
}
