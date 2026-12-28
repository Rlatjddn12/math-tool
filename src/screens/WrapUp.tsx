// 4단계 마무리
import { useEffect, useState } from 'react'
import { changeCause, listConcepts, listProblems, sessionLogs } from '../db'
import { CAUSES, dateLabel, problemRef } from '../labels'
import { shouldSuggestVariation } from '../schedule'
import type { Concept, Problem, RecallLog, SolveLog } from '../types'
import { Chips } from '../ui'

type Data = { recalls: RecallLog[]; solves: SolveLog[]; concepts: Map<string, Concept>; problems: Map<string, Problem> }

const nextDate = (due: string | null | undefined) => (due ? `다음은 ${dateLabel(due)}` : '이제 안 나와')

export function WrapUp({ sessionId, onFinish }: { sessionId: string; onFinish: () => void }) {
  const [data, setData] = useState<Data | null>(null)
  const load = async () => {
    const [logs, concepts, problems] = await Promise.all([sessionLogs(sessionId), listConcepts(), listProblems()])
    setData({
      ...logs,
      concepts: new Map(concepts.map((c) => [c.id, c])),
      problems: new Map(problems.map((p) => [p.id, p])),
    })
  }
  useEffect(() => void load(), [sessionId])
  if (!data) return null

  const { recalls, solves, concepts, problems } = data
  return (
    <>
      <h1>다음에 볼 날</h1>
      {recalls.length + solves.length === 0 && <p>이번엔 날짜가 바뀐 게 없어.</p>}
      {recalls.map((r) => (
        <div className="wrap-row" key={r.id}>
          <strong>{concepts.get(r.conceptId)?.name}</strong>
          <span>{nextDate(concepts.get(r.conceptId)?.schedule.due)}</span>
        </div>
      ))}
      {solves.map((s) => {
        const p = problems.get(s.problemId)
        return (
          <div className="wrap-row" key={s.id}>
            <strong>{p && problemRef(p)}{p?.status !== 'open' && ' (해결)'}</strong>
            <span>{nextDate(p?.schedule.due)}</span>
            {!s.correct && (
              <Chips
                label="틀린 이유 (바꿔도 돼)" options={CAUSES} value={s.cause}
                onChange={(cause) => void changeCause(s.id, cause).then(load)}
              />
            )}
            {shouldSuggestVariation(concepts.get(s.conceptId)?.lastScore ?? null, s.cause) && (
              <p className="note">
                개념은 기억하는데 시작에서 막혔어. 비슷한 변형 문제를 하나 추가해 봐.<br />
                <a className="link" href={`#/add/${s.conceptId}`}>변형 문제 추가하기</a>
              </p>
            )}
          </div>
        )
      })}
      <button className="button primary finish" onClick={onFinish}>끝내기</button>
    </>
  )
}
