// 오답 화면: 기록 / 다시 풀기 / 이번 주를 위쪽 버튼으로 오간다
import { useEffect, useState } from 'react'
import { restoreBackup, shareBackup } from '../backup'
import { listWrongs, saveWrong } from '../db'
import { dateLabel, WRONG_TYPES } from '../labels'
import { localDate } from '../schedule'
import type { Wrong } from '../types'
import { SavedPhoto } from '../ui'
import { toRetry, weekStats } from '../wrongs'
import { WrongForm } from './WrongForm'

const VIEWS = [['', '기록'], ['retry', '다시 풀기'], ['week', '이번 주']] as const
const refOf = (w: Wrong) => `${w.sheet} ${w.number}번`

export function Wrongs({ view }: { view: string }) {
  const [wrongs, setWrongs] = useState<Wrong[] | null>(null)
  const reload = async () => setWrongs(await listWrongs())
  useEffect(() => void reload(), [])

  return (
    <main>
      <h1>오답</h1>
      <div className="views">
        {VIEWS.map(([path, text]) => (
          <a key={path} href={`#/wrong/${path}`} aria-current={view === path ? 'page' : undefined}>{text}</a>
        ))}
      </div>
      {wrongs && (view === 'retry' ? <Retry wrongs={wrongs} reload={reload} />
        : view === 'week' ? <Week wrongs={wrongs} reload={reload} />
        : <WrongForm wrongs={wrongs} reload={reload} />)}
    </main>
  )
}

function Retry({ wrongs, reload }: { wrongs: Wrong[]; reload: () => Promise<void> }) {
  const [last, setLast] = useState<{ before: Wrong; text: string } | null>(null)
  const [error, setError] = useState('')
  const list = toRetry(wrongs)

  const change = async (before: Wrong, after: Wrong, text: string) => {
    setError('')
    try {
      await saveWrong(after)
      setLast(text ? { before, text } : null)
      await reload()
    } catch {
      setError('저장을 못 했어. 다시 해 봐.')
    }
  }

  return (
    <>
      <p className="undo" role="status">
        {last && (
          <>
            {last.text}
            <button className="link" onClick={() => void change(last.before, last.before, '')}>되돌리기</button>
          </>
        )}
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {list.length === 0 && <p>다시 풀 문제가 없어.</p>}
      {list.map((w) => (
        <article className="wrong" key={w.id}>
          <p className="ref"><span className="type">{w.type}</span> {refOf(w)}</p>
          <p className="hint">
            {[dateLabel(w.createdOn), w.unit, w.reason, w.missedAgain > 0 && `또 틀림 ${w.missedAgain}번`].filter(Boolean).join(' · ')}
          </p>
          {w.hasPhoto && <details><summary>문제 보기</summary><SavedPhoto id={w.id} /></details>}
          <div className="row">
            <button className="button" onClick={() => void change(w, { ...w, missedAgain: w.missedAgain + 1 }, `${refOf(w)} 또 틀림으로 적었어.`)}>
              또 틀림
            </button>
            <button className="button primary" onClick={() => void change(w, { ...w, circledOn: localDate() }, `${refOf(w)}에 동그라미 쳤어.`)}>
              맞음
            </button>
          </div>
        </article>
      ))}
    </>
  )
}

function Week({ wrongs, reload }: { wrongs: Wrong[]; reload: () => Promise<void> }) {
  const [message, setMessage] = useState('')
  const s = weekStats(wrongs, localDate())
  const label = (t: Wrong['type']) => WRONG_TYPES.find(([k]) => k === t)![1]

  const restore = async (file: File | undefined) => {
    if (!file || !window.confirm('지금 앱에 있는 기록을 모두 지우고 이 파일로 바꿀까?')) return
    try {
      await restoreBackup(await file.text())
      await reload()
      setMessage('불러왔어.')
    } catch {
      setMessage('불러오지 못했어. 지금 기록은 그대로야. 이 앱에서 내보낸 파일인지 확인해 봐.')
    }
  }

  return (
    <>
      <p className="hint">{dateLabel(s.from)} ~ {dateLabel(s.to)}</p>
      {s.total === 0 ? <p>이번 주 기록이 아직 없어.</p> : (
        <>
          <dl className="counts">
            {WRONG_TYPES.map(([t, text]) => <div key={t}><dt>{text}</dt><dd>{s.counts[t]}개</dd></div>)}
          </dl>
          <p>제일 많은 유형: <strong>{s.top.map(label).join(', ')}</strong></p>
          {s.reasons.length > 0 && (
            <>
              <h2>자주 나온 실수 이유</h2>
              <ol>{s.reasons.map((r) => <li key={r.reason}>{r.reason} {r.count}번</li>)}</ol>
            </>
          )}
        </>
      )}
      <section>
        <h2>백업</h2>
        <p className="hint">앱 전체 기록과 사진을 파일 하나로 저장해.</p>
        <p role="status">{message}</p>
        <button className="button" onClick={() => void shareBackup().catch(() => setMessage('내보내지 못했어. 다시 해 봐.'))}>내보내기</button>
        <label className="button photo-button">
          불러오기
          <input
            type="file" accept="application/json,.json" className="hidden-input"
            onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = '' }}
          />
        </label>
      </section>
    </>
  )
}
