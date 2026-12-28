// 오늘 화면: 세션을 시작하거나 이어서 한다
import { useEffect, useState } from 'react'
import { finishedToday, listProblems, openSession, planToday, startSession } from '../db'

type State = 'loading' | 'ready' | 'resume' | 'done' | 'empty'

export function Home() {
  const [state, setState] = useState<State>('loading')
  const [hasProblems, setHasProblems] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const load = async () => {
      setHasProblems((await listProblems()).length > 0)
      if (await openSession()) return setState('resume')
      if (await finishedToday()) return setState('done')
      setState((await planToday()) ? 'ready' : 'empty')
    }
    // 앱을 켜 둔 채 날짜가 바뀔 수 있어서, 다시 볼 때마다 확인한다.
    const onShow = () => { if (document.visibilityState === 'visible') void load() }
    void load()
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])

  const start = async () => {
    setBusy(true)
    const session = await startSession()
    setBusy(false)
    if (session) window.location.hash = '#/session'
    else setState('empty')
  }

  return (
    <main className="home">
      <h1>오늘</h1>
      {(state === 'ready' || state === 'resume') && (
        <>
          <p>{state === 'ready' ? '25분이면 돼. 종이랑 펜, 책을 준비해.' : '하던 데부터 이어서 하자.'}</p>
          <button className="button primary start" disabled={busy} onClick={() => void start()}>
            {state === 'ready' ? '시작' : '이어하기'}
          </button>
        </>
      )}
      {state === 'done' && <p>오늘은 끝났어. 내일 보자.</p>}
      {state === 'empty' && <p>오늘은 할 게 없어.</p>}
      {state !== 'loading' && !hasProblems && (
        <p className="hint">
          문제를 추가하면 첫 단계 고르기랑 다시 풀기도 나와.<br />
          <a className="link" href="#/add">문제 추가하기</a>
        </p>
      )}
    </main>
  )
}
