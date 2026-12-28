// 1단계 떠올리기
import { NOTE_FIELDS } from '../labels'
import type { Concept, Draft } from '../types'
import { Chips, Compare, Field } from '../ui'

const SCORES: [string, string][] = ['0', '1', '2', '3', '4', '5'].map((n) => [n, n])

export function Recall({ concept, draft, edit, submit }: {
  concept: Concept
  draft: Draft
  edit: (d: Partial<Draft>) => void
  submit: () => void
}) {
  if (!draft.submitted) {
    return (
      <>
        <h1>{concept.name}</h1>
        <p className="hint">책은 덮어. 종이에 써도 돼.</p>
        {NOTE_FIELDS.map(([key, label]) => (
          <Field key={key} label={label}>
            <textarea
              rows={2} value={draft.recall[key]}
              onChange={(e) => edit({ recall: { ...draft.recall, [key]: e.target.value } })}
            />
          </Field>
        ))}
        <button className="button primary" onClick={() => edit({ submitted: true })}>다 떠올렸어</button>
      </>
    )
  }
  return (
    <>
      <h1>{concept.name}</h1>
      <p>이제 책을 펴고 비교해 봐.</p>
      {NOTE_FIELDS.map(([key, label]) =>
        (draft.recall[key] || concept.notes[key]) && (
          <Compare key={key} label={label} mine={draft.recall[key]} saved={concept.notes[key]} savedLabel="내 정리" />
        ))}
      <Chips
        label="얼마나 맞았어? (0 전혀, 5 완벽)" options={SCORES}
        value={draft.score === null ? null : String(draft.score)}
        onChange={(v) => edit({ score: Number(v) })}
      />
      <button className="button primary" disabled={draft.score === null} onClick={submit}>다음</button>
    </>
  )
}
