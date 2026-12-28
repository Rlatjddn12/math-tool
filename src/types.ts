// 저장하는 데이터의 모양을 모아 둔 파일

/** 'YYYY-MM-DD', 기기의 현지 날짜 */
export type LocalDate = string

export type Schedule = {
  /** INTERVALS 안의 위치 (0=1일 … 4=30일) */
  level: number
  /** 다음에 나올 날짜. null이면 더 안 나온다. */
  due: LocalDate | null
  /** 마지막으로 결과가 반영된 날짜 */
  lastReviewed: LocalDate | null
}

export type Notes = {
  meaning: string
  condition: string
  usage: string
  firstStep: string
}

export type Concept = {
  id: string
  name: string
  /** 내가 직접 채우는 정리 */
  notes: Notes
  schedule: Schedule
  lastScore: number | null
  createdAt: number
}

export type Cause = 'M' | 'C' | 'A' | 'R' | 'K' | 'T'
export type Help = 'alone' | 'hint' | 'solution'
/** open: 복습 중, solved: 해결(30일 뒤 확인 남음), closed: 확인까지 끝 */
export type ProblemStatus = 'open' | 'solved' | 'closed'

export type Problem = {
  id: string
  book: string
  page: string
  number: string
  hasPhoto: boolean
  conceptId: string
  /** 비어 있으면 첫 단계 고르기에서 빠진다. */
  firstStep: string
  firstCause: Cause
  status: ProblemStatus
  /** 혼자 맞은 서로 다른 날짜 */
  aloneDates: LocalDate[]
  schedule: Schedule
  lastDrilled: LocalDate | null
  createdOn: LocalDate
  createdAt: number
}

/** Safari의 Blob 저장 문제를 피하려고 바이트로 저장한다. id는 문제 id와 같다. */
export type Photo = { id: string; type: string; data: ArrayBuffer }

export type Goal = 'length' | 'square' | 'sum' | 'area' | 'ratio' | 'other'
export type Mark = 'right' | 'close' | 'wrong'

type LogBase = { id: string; sessionId: string; date: LocalDate; at: number }
export type RecallLog = LogBase & { conceptId: string; score: number; answer: Notes }
export type DrillAnswer = {
  given: string
  goal: Goal | null
  /** 'unknown'은 "모르겠어" */
  conceptId: string
  firstStep: string
}
export type DrillLog = LogBase & { problemId: string; conceptId: string; answer: DrillAnswer; mark: Mark }
export type SolveLog = LogBase & {
  problemId: string
  conceptId: string
  correct: boolean
  help: Help
  cause: Cause | null
  seconds: number
}

export type StepKind = 'recall' | 'drill' | 'solve' | 'wrap'
export type Draft = {
  /** 내 답을 냈는지. true가 되기 전에는 정답을 보여 주지 않는다. */
  submitted: boolean
  recall: Notes
  score: number | null
  drill: DrillAnswer
  mark: Mark | null
  correct: boolean | null
  help: Help | null
  cause: Cause | null
}
export type Session = {
  id: string
  date: LocalDate
  startedAt: number
  finishedAt: number | null
  steps: { kind: StepKind; itemIds: string[]; seconds: number }[]
  stepIndex: number
  itemIndex: number
  itemSeconds: number
  draft: Draft
  /** 이 세션에서 남긴 기록 수 */
  records: number
}

/** 문제지에 쓰는 기호. C 개념 모름, M 실수, T 시간 부족 */
export type WrongType = 'C' | 'M' | 'T'
/** 학원 문제지 오답 하나 */
export type Wrong = {
  id: string
  sheet: string
  number: string
  type: WrongType
  /** M일 때만 쓰는 이유 */
  reason: string
  unit: string
  hasPhoto: boolean
  /** 다시 풀어서 맞은 날. null이면 아직 동그라미를 안 쳤다. */
  circledOn: LocalDate | null
  /** "또 틀림"을 누른 횟수 */
  missedAgain: number
  createdOn: LocalDate
  createdAt: number
}
