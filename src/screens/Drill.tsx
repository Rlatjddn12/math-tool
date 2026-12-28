// 2단계 첫 단계 고르기
import { GOALS, MARKS } from '../labels'
import type { Concept, Draft, DrillAnswer, Problem } from '../types'
import { Chips, Compare, ConceptSelect, Field, ProblemView } from '../ui'

export function Drill({ problem, concepts, draft, edit, submit }: {
  problem: Problem
  concepts: Concept[]
  draft: Draft
  edit: (d: Partial<Draft>) => void
  submit: () => void
}) {
  const a = draft.drill
  const set = (change: Partial<DrillAnswer>) => edit({ drill: { ...a, ...change } })
  const nameOf = (id: string) => concepts.find((c) => c.id === id)?.name ?? '모르겠어'

  if (!draft.submitted) {
    const ready = a.given.trim() !== '' && a.goal !== null && a.conceptId !== '' && a.firstStep.trim() !== ''
    return (
      <>
        <ProblemView problem={problem} />
        <p className="hint">풀지 말고 시작만 정해. {!problem.hasPhoto && '책을 펴서 문제를 봐.'}</p>
        <Field label="주어진 것">
          <input value={a.given} onChange={(e) => set({ given: e.target.value })} autoComplete="off" />
        </Field>
        <Chips label="구하는 것" options={GOALS} value={a.goal} onChange={(goal) => set({ goal })} />
        <ConceptSelect
          label="쓸 개념" concepts={concepts} value={a.conceptId} onChange={(conceptId) => set({ conceptId })} allowUnknown
        />
        <Field label="첫 단계 (한 줄)">
          <input value={a.firstStep} onChange={(e) => set({ firstStep: e.target.value })} autoComplete="off" />
        </Field>
        {!ready && <p className="hint">네 칸 다 채우면 확인할 수 있어. 모르면 "모름"이라고 써.</p>}
        <button className="button primary" disabled={!ready} onClick={() => edit({ submitted: true })}>확인하기</button>
      </>
    )
  }
  return (
    <>
      <ProblemView problem={problem} />
      <Compare label="첫 단계" mine={a.firstStep} saved={problem.firstStep} savedLabel="맞는 답" />
      <Compare label="개념" mine={nameOf(a.conceptId)} saved={nameOf(problem.conceptId)} savedLabel="맞는 답" />
      <Chips label="첫 단계가 맞았어?" options={MARKS} value={draft.mark} onChange={(mark) => edit({ mark })} />
      <button className="button primary" disabled={draft.mark === null} onClick={submit}>다음</button>
    </>
  )
}
