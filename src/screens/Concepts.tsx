// 개념 화면: 개념 정리를 직접 채운다
import { useEffect, useState } from 'react'
import { addConcept, listConcepts, saveNotes } from '../db'
import { NOTE_FIELDS } from '../labels'
import type { Concept } from '../types'
import { Field } from '../ui'

export function Concepts() {
  const [concepts, setConcepts] = useState<Concept[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const reload = () => listConcepts().then(setConcepts)
  useEffect(() => void reload(), [])

  return (
    <main>
      <h1>개념</h1>
      <p className="hint">정리는 책을 보고 네 말로 채워. 비워 둬도 돼.</p>
      {concepts.map((c) =>
        c.id === openId
          ? <Editor key={c.id} concept={c} onDone={() => { setOpenId(null); void reload() }} />
          : <button key={c.id} className="list-row" onClick={() => setOpenId(c.id)}>{c.name}</button>,
      )}
      <form
        className="add-concept"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) void addConcept(name).then(() => { setName(''); return reload() })
        }}
      >
        <Field label="새 개념 이름">
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </Field>
        <button className="button" disabled={!name.trim()}>개념 추가</button>
      </form>
    </main>
  )
}

function Editor({ concept, onDone }: { concept: Concept; onDone: () => void }) {
  const [notes, setNotes] = useState(concept.notes)
  return (
    <form className="fill" onSubmit={(e) => { e.preventDefault(); void saveNotes(concept.id, notes).then(onDone) }}>
      <h2>{concept.name}</h2>
      {NOTE_FIELDS.map(([key, label]) => (
        <Field key={key} label={label}>
          <textarea rows={2} value={notes[key]} onChange={(e) => setNotes({ ...notes, [key]: e.target.value })} />
        </Field>
      ))}
      <button className="button">저장</button>
    </form>
  )
}
