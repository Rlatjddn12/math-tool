// 3단계 다시 풀기
import { CAUSES, HELPS } from '../labels'
import type { Draft, Problem } from '../types'
import { Chips, ProblemView } from '../ui'

export function Solve({ problem, draft, edit, submit }: {
  problem: Problem
  draft: Draft
  edit: (d: Partial<Draft>) => void
  submit: () => void
}) {
  if (!draft.submitted) {
    return (
      <>
        <ProblemView problem={problem} />
        <p className="hint">종이에 끝까지 풀어. 해설은 덮어 둬.</p>
        <button className="button primary" onClick={() => edit({ submitted: true })}>다 풀었어</button>
      </>
    )
  }
  const { correct, help, cause } = draft
  const ready = correct !== null && help !== null && (correct || cause !== null)
  return (
    <>
      <ProblemView problem={problem} />
      <p>책에서 답을 확인해 봐.</p>
      <Chips
        label="결과" options={[['yes', '정답'], ['no', '오답']]}
        value={correct === null ? null : correct ? 'yes' : 'no'}
        onChange={(v) => edit({ correct: v === 'yes' })}
      />
      <Chips label="어떻게 풀었어?" options={HELPS} value={help} onChange={(v) => edit({ help: v })} />
      {correct === false && (
        <Chips label="제일 큰 이유 하나" options={CAUSES} value={cause} onChange={(v) => edit({ cause: v })} />
      )}
      <button className="button primary" disabled={!ready} onClick={submit}>다음</button>
    </>
  )
}
