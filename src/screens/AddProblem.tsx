// 문제 추가 화면: 첫 단계 연습에 쓸 책 문제를 넣는다
import { useEffect, useState } from 'react'
import { addProblem, listConcepts, listProblems, saveFirstStep } from '../db'
import { CAUSES, problemRef } from '../labels'
import { compressPhoto } from '../photo'
import type { Cause, Concept, Problem } from '../types'
import { Chips, ConceptSelect, Field, ProblemView } from '../ui'

export function AddProblem({ conceptId: initialConcept }: { conceptId: string }) {
  const [concepts, setConcepts] = useState<Concept[]>([])
  const [problems, setProblems] = useState<Problem[]>([])
  const [photo, setPhoto] = useState<{ type: string; data: ArrayBuffer } | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [book, setBook] = useState('')
  const [page, setPage] = useState('')
  const [number, setNumber] = useState('')
  const [conceptId, setConceptId] = useState(initialConcept)
  const [firstStep, setFirstStep] = useState('')
  const [cause, setCause] = useState<Cause | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  const reload = async () => {
    const [c, p] = await Promise.all([listConcepts(), listProblems()])
    setConcepts(c)
    setProblems(p)
    return p
  }
  useEffect(() => {
    // 마지막에 쓴 책 이름을 미리 넣어 둔다.
    void reload().then((p) => setBook((b) => b || (p.at(-1)?.book ?? '')))
  }, [])
  useEffect(() => {
    if (!photo) return setPreview(null)
    const url = URL.createObjectURL(new Blob([photo.data], { type: photo.type }))
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      setPhoto(await compressPhoto(file))
    } catch {
      setError('사진을 못 읽었어. 다른 사진으로 해 봐.')
    }
    setBusy(false)
  }

  const located = photo !== null || (book.trim() !== '' && page.trim() !== '' && number.trim() !== '')
  const missing = !located ? '사진을 넣거나 책, 쪽, 번호를 다 적어 줘.' : !conceptId ? '개념을 골라 줘.' : !cause ? '틀린 이유를 골라 줘.' : ''

  const save = async () => {
    if (missing || !cause) return setError(missing)
    setBusy(true)
    setError('')
    setSaved('')
    try {
      await addProblem(
        { book: book.trim(), page: page.trim(), number: number.trim(), conceptId, firstStep: firstStep.trim(), firstCause: cause },
        photo,
      )
      setPhoto(null)
      setNumber('')
      setFirstStep('')
      setCause(null)
      setSaved('저장했어. 내일 다시 나와.')
      window.scrollTo(0, 0)
      await reload()
    } catch {
      setError('저장을 못 했어. 저장 공간을 확인하고 다시 해 봐.')
    }
    setBusy(false)
  }

  const books = [...new Set(problems.map((p) => p.book).filter(Boolean))]
  const toFill = problems.filter((p) => !p.firstStep)

  return (
    <main>
      <h1>문제 추가</h1>
      <p className="message" role="status">{saved}</p>
      <form onSubmit={(e) => { e.preventDefault(); void save() }}>
        <label className="button photo-button">
          {photo ? '사진 바꾸기' : '사진 넣기'}
          <input
            type="file" accept="image/*" className="hidden-input"
            onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = '' }}
          />
        </label>
        {preview
          ? <div className="problem"><img src={preview} alt="고른 사진" /></div>
          : <p className="hint">풀이나 답이 안 나오게 찍어.</p>}
        <Field label="책">
          <input value={book} onChange={(e) => setBook(e.target.value)} list="books" autoComplete="off" />
        </Field>
        <datalist id="books">{books.map((b) => <option key={b} value={b} />)}</datalist>
        <div className="row">
          <Field label="쪽">
            <input value={page} onChange={(e) => setPage(e.target.value)} inputMode="numeric" autoComplete="off" />
          </Field>
          <Field label="번호">
            <input value={number} onChange={(e) => setNumber(e.target.value)} autoComplete="off" />
          </Field>
        </div>
        <ConceptSelect label="개념" concepts={concepts} value={conceptId} onChange={setConceptId} />
        <Field label="맞는 첫 단계 (나중에 써도 돼)">
          <input value={firstStep} onChange={(e) => setFirstStep(e.target.value)} autoComplete="off" />
        </Field>
        <Chips label="처음 틀린 이유" options={CAUSES} value={cause} onChange={setCause} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button primary" disabled={busy}>저장</button>
      </form>

      {toFill.length > 0 && (
        <section>
          <h2>첫 단계 채우기</h2>
          <p className="hint">채우면 첫 단계 고르기에 나와.</p>
          {toFill.map((p) => <FillRow key={p.id} problem={p} onSaved={reload} />)}
        </section>
      )}
    </main>
  )
}

function FillRow({ problem, onSaved }: { problem: Problem; onSaved: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  if (!open) return <button className="list-row" onClick={() => setOpen(true)}>{problemRef(problem)}</button>
  return (
    <form
      className="fill"
      onSubmit={(e) => {
        e.preventDefault()
        if (text.trim()) void saveFirstStep(problem.id, text).then(onSaved)
      }}
    >
      <ProblemView problem={problem} />
      <Field label="맞는 첫 단계">
        <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      </Field>
      <button className="button" disabled={!text.trim()}>채우기</button>
    </form>
  )
}
