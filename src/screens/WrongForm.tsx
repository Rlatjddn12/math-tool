// 오답 기록: 번호 쓰고 C/M/T 누르고 저장. 나머지는 선택이다.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { addWrong, deleteWrong } from '../db'
import { WRONG_TYPES } from '../labels'
import { compressPhoto, cropPhoto, type Box } from '../photo'
import { localDate } from '../schedule'
import type { Wrong, WrongType } from '../types'
import { BoxPhoto, type DoneBox } from '../BoxPhoto'
import { Chips, Field } from '../ui'
import { topReasons } from '../wrongs'

const WHOLE: Box = { x: 0, y: 0, w: 1, h: 1 }

/** 오늘 쓴 문제지 이름이 있으면 그대로, 없으면 "12/28 문제지" */
function defaultSheet(wrongs: Wrong[]) {
  const last = wrongs.at(-1)
  const today = localDate()
  if (last?.createdOn === today) return last.sheet
  const [, m, d] = today.split('-').map(Number)
  return `${m}/${d} 문제지`
}

export function WrongForm({ wrongs, reload }: { wrongs: Wrong[]; reload: () => Promise<void> }) {
  const [sheet, setSheet] = useState(() => defaultSheet(wrongs))
  const [number, setNumber] = useState('')
  const [type, setType] = useState<WrongType | null>(null)
  const [reason, setReason] = useState('')
  const [unit, setUnit] = useState('')
  const [url, setUrl] = useState<string | null>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [done, setDone] = useState<DoneBox[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<Wrong | null>(null)
  const img = useRef<HTMLImageElement>(null)
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  const reasons = [...new Set([...topReasons(wrongs, 4).map((r) => r.reason), '계산', '부호', '잘못 읽음'])].slice(0, 6)
  const units = [...new Set(wrongs.map((w) => w.unit).filter(Boolean))]

  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      // 잘라도 글씨가 보이게 크게 둔다. 저장할 때 1600px 이하로 줄인다.
      const photo = await compressPhoto(file, 3000)
      setUrl(URL.createObjectURL(new Blob([photo.data], { type: photo.type })))
      setBox(null)
      setDone([])
    } catch {
      setError('사진을 못 읽었어. 다른 사진으로 해 봐.')
    }
    setBusy(false)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!sheet.trim()) return setError('문제지 이름을 적어 줘.')
    if (!number.trim()) return setError('문제 번호를 적어 줘.')
    if (!type) return setError('C, M, T 중에 골라 줘.')
    setBusy(true)
    setError('')
    try {
      const photo = url && img.current ? await cropPhoto(img.current, box ?? WHOLE) : null
      const w = await addWrong({ sheet, number, type, reason, unit }, photo)
      // 네모를 쳤으면 같은 사진으로 다음 문제를 계속 넣고, 아니면 사진을 비운다.
      if (box) setDone([...done, { id: w.id, box, label: w.number }])
      else setUrl(null)
      setBox(null)
      setNumber('')
      setType(null)
      setReason('')
      setSaved(w)
      await reload()
    } catch {
      setError('저장을 못 했어. 저장 공간을 확인하고 다시 해 봐.')
    }
    setBusy(false)
  }

  const undo = async (w: Wrong) => {
    try {
      await deleteWrong(w.id)
      setDone(done.filter((d) => d.id !== w.id))
      setSaved(null)
      await reload()
    } catch {
      setError('되돌리지 못했어. 다시 해 봐.')
    }
  }

  return (
    <form onSubmit={(e) => void save(e)}>
      {url && (
        <>
          <p className="hint">문제만 손가락으로 네모 쳐. 답이랑 풀이는 빼고. 안 치면 사진 전체가 들어가.</p>
          <BoxPhoto url={url} imgRef={img} box={box} onBox={setBox} done={done} />
        </>
      )}
      <div className="row">
        <Field label="문제지">
          <input value={sheet} onChange={(e) => setSheet(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="문제 번호">
          <input value={number} onChange={(e) => setNumber(e.target.value)} inputMode="numeric" autoComplete="off" />
        </Field>
      </div>
      <div className="types">
        <Chips label="왜 틀렸어?" options={WRONG_TYPES} value={type} onChange={setType} />
      </div>
      {type === 'M' && (
        <>
          <Chips label="실수 이유" options={reasons.map((r) => [r, r])} value={reason} onChange={setReason} />
          <Field label="다른 이유면 짧게 써">
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={20} autoComplete="off" />
          </Field>
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button primary" disabled={busy}>저장</button>
      <p className="undo" role="status">
        {saved && (
          <>
            {saved.number}번 저장했어.
            <button type="button" className="link" onClick={() => void undo(saved)}>되돌리기</button>
          </>
        )}
      </p>
      <Field label="단원 (안 써도 돼)">
        <input value={unit} onChange={(e) => setUnit(e.target.value)} list="units" autoComplete="off" />
      </Field>
      <datalist id="units">{units.map((u) => <option key={u} value={u} />)}</datalist>
      <label className="button photo-button">
        {url ? '사진 바꾸기' : '사진 넣기 (안 넣어도 돼)'}
        <input
          type="file" accept="image/*" className="hidden-input"
          onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }}
        />
      </label>
      {url && <button type="button" className="button" onClick={() => { setUrl(null); setBox(null); setDone([]) }}>사진 빼기</button>}
    </form>
  )
}
