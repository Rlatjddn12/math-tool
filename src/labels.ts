// 화면에 쓰는 글자와 날짜 표시
import type { Cause, Goal, Help, LocalDate, Mark, Notes, Problem, WrongType } from './types'

export const CAUSES: [Cause, string][] = [
  ['M', '기억 안 남'],
  ['C', '개념 이해 부족'],
  ['A', '어떻게 시작할지 모름'],
  ['R', '문제를 잘못 읽음'],
  ['K', '계산 실수'],
  ['T', '시간 부족, 집중 흐트러짐'],
]
export const WRONG_TYPES: [WrongType, string][] = [['C', 'C 개념'], ['M', 'M 실수'], ['T', 'T 시간']]
export const GOALS: [Goal, string][] = [
  ['length', '길이'], ['square', '길이의 제곱'], ['sum', '합'], ['area', '넓이'], ['ratio', '비'], ['other', '기타'],
]
export const HELPS: [Help, string][] = [['alone', '혼자'], ['hint', '힌트 봄'], ['solution', '해설 봄']]
export const MARKS: [Mark, string][] = [['right', '맞음'], ['close', '비슷함'], ['wrong', '틀림']]
export const NOTE_FIELDS: [keyof Notes, string][] = [
  ['meaning', '뜻'], ['condition', '쓰는 조건'], ['usage', '어떤 문제에 쓰는지'], ['firstStep', '첫 단계'],
]

export function problemRef(p: Problem): string {
  const parts = [p.book, p.page && `${p.page}쪽`, p.number && `${p.number}번`].filter(Boolean)
  return parts.join(' ') || '사진 문제'
}
export function dateLabel(date: LocalDate): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return `${m}월 ${d}일 (${'일월화수목금토'[new Date(y, m - 1, d).getDay()]})`
}
export function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
