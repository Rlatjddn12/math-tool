import { useEffect, useId, useState, type ReactNode } from 'react'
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

export function Field(props: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="label">{props.label}</span>
      {props.children}
    </label>
  )
}

export function ConceptSelect(props: {
  label: string
  concepts: Concept[]
  value: string
  onChange: (id: string) => void
  allowUnknown?: boolean
}) {
  const id = useId()
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{props.label}</label>
      <select id={id} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        <option value="" disabled>골라 줘</option>
        {props.concepts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        {props.allowUnknown && <option value="unknown">모르겠어</option>}
      </select>
    </div>
  )
}

/** 사진과 책 위치만 보여 준다. 개념 이름은 힌트가 되니까 안 보여 준다. */
export function ProblemView({ problem }: { problem: Problem }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!problem.hasPhoto) return
    let alive = true
    let made: string | null = null
    void getPhoto(problem.id).then((p) => {
      if (!p || !alive) return
      made = URL.createObjectURL(new Blob([p.data], { type: p.type }))
      setUrl(made)
    })
    return () => {
      alive = false
      setUrl(null)
      if (made) URL.revokeObjectURL(made)
    }
  }, [problem.id, problem.hasPhoto])
  return (
    <div className="problem">
      <p className="ref">{problemRef(problem)}</p>
      {url && <img src={url} alt="문제 사진" />}
    </div>
  )
}
