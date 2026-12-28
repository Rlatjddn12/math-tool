// 여러 화면이 같이 쓰는 부품 (버튼 묶음, 입력칸, 문제 사진)
import { useEffect, useId, useState, cloneElement, type ReactElement } from 'react'
import { getPhoto } from './db'
import { problemRef } from './labels'
import type { Concept, Problem } from './types'

export function Chips<T extends string>(props: {
  label: string
  options: [T, string][]
  value: T | null
  onChange: (v: T) => void
}) {
  const id = useId()
  return (
    <div className="field" role="radiogroup" aria-labelledby={id}>
      <span className="label" id={id}>{props.label}</span>
      <div className="chips">
        {props.options.map(([value, text]) => (
          <button
            key={value} type="button" role="radio" className="chip"
            aria-checked={props.value === value} onClick={() => props.onChange(value)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

/** 라벨과 입력칸을 id로 잇는다. 감싸면 입력한 글까지 라벨로 읽힌다. */
export function Field(props: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId()
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{props.label}</label>
      {cloneElement(props.children, { id })}
    </div>
  )
}

export function ConceptSelect(props: {
  label: string
  concepts: Concept[]
  value: string
  onChange: (id: string) => void
  allowUnknown?: boolean
}) {
  return (
    <Field label={props.label}>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        <option value="" disabled>골라 줘</option>
        {props.concepts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        {props.allowUnknown && <option value="unknown">모르겠어</option>}
      </select>
    </Field>
  )
}

/** 저장된 사진 */
export function SavedPhoto({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    let made: string | null = null
    void getPhoto(id).then((p) => {
      if (!p || !alive) return
      made = URL.createObjectURL(new Blob([p.data], { type: p.type }))
      setUrl(made)
    })
    return () => {
      alive = false
      setUrl(null)
      if (made) URL.revokeObjectURL(made)
    }
  }, [id])
  return url && <img src={url} alt="문제 사진" />
}

/** 사진과 책 위치만 보여 준다. 개념 이름은 힌트가 되니까 안 보여 준다. */
export function ProblemView({ problem }: { problem: Problem }) {
  return (
    <div className="problem">
      <p className="ref">{problemRef(problem)}</p>
      {problem.hasPhoto && <SavedPhoto id={problem.id} />}
    </div>
  )
}

export function Compare(props: { label: string; mine: string; saved: string; savedLabel: string }) {
  return (
    <dl className="compare">
      <dt>{props.label}: 내가 쓴 것</dt>
      <dd>{props.mine || '안 씀'}</dd>
      {props.saved && <><dt>{props.label}: {props.savedLabel}</dt><dd className="saved">{props.saved}</dd></>}
    </dl>
  )
}
