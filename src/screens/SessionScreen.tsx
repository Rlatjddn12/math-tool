// 세션 화면: 네 단계를 차례로 보여 주고 쓰는 대로 저장한다
import { useEffect, useRef, useState } from 'react'
import {
  finishSession, listConcepts, listProblems, nextStep, openSession, saveSession, submitDrill, submitRecall, submitSolve,
} from '../db'
import { clock } from '../labels'
import type { Concept, Draft, Problem, Session, StepKind } from '../types'
import { Drill } from './Drill'
import { Recall } from './Recall'
import { Solve } from './Solve'
import { WrapUp } from './WrapUp'

const STEP: Record<StepKind, { title: string; minutes: number }> = {
  recall: { title: '떠올리기', minutes: 5 },
  drill: { title: '첫 단계 고르기', minutes: 5 },
  solve: { title: '다시 풀기', minutes: 15 },
  wrap: { title: '마무리', minutes: 2 },
}
const SUBMIT = { recall: submitRecall, drill: submitDrill, solve: submitSolve }

export function SessionScreen() {
  const [session, setSession] = useState<Session | null>(null)
  const [concepts, setConcepts] = useState<Concept[]>([])
  const [problems, setProblems] = useState<Problem[]>([])
  const [error, setError] = useState('')
  const latest = useRef<Session | null>(null)
  // 저장하는 동안에는 타이머나 입력이 옛 상태를 덮어쓰지 못하게 막는다.
  const locked = useRef(false)

  const show = (s: Session) => { latest.current = s; setSession(s) }
  const failed = () => setError('저장을 못 했어. 저장 공간을 확인해 봐.')

  useEffect(() => {
    let alive = true
    void Promise.all([openSession(), listConcepts(), listProblems()]).then(([s, c, p]) => {
      if (!alive) return
      if (!s) return window.location.replace('#/')
      setConcepts(c)
      setProblems(p)
      show(s)
    })
    const timer = setInterval(() => {
      const s = latest.current
      if (!s || locked.current || document.visibilityState !== 'visible') return
      const steps = s.steps.map((st, i) => (i === s.stepIndex ? { ...st, seconds: st.seconds + 1 } : st))
      const next = { ...s, steps, itemSeconds: s.itemSeconds + (s.draft.submitted ? 0 : 1) }
      show(next)
      if (steps[s.stepIndex]!.seconds % 5 === 0) saveSession(next).catch(failed)
    }, 1000)
    return () => { alive = false; clearInterval(timer) }
  }, [])

  const position = session && `${session.stepIndex}/${session.itemIndex}/${session.draft.submitted}`
  useEffect(() => { window.scrollTo(0, 0) }, [position])

  if (!session) return <main />
  const step = session.steps[session.stepIndex]!
  const { title, minutes } = STEP[step.kind]
  const itemId = step.itemIds[session.itemIndex]
  const itemKey = `${step.kind}:${itemId}`

  // 한 글자 쓸 때마다 저장한다.
  const edit = (change: Partial<Draft>) => {
    const s = latest.current
    if (!s || locked.current) return
    const next = { ...s, draft: { ...s.draft, ...change } }
    show(next)
    saveSession(next).catch(failed)
  }
  const run = async (action: (s: Session) => Promise<Session>) => {
    if (locked.current || !latest.current) return
    locked.current = true
    setError('')
    try {
      show(await action(latest.current))
    } catch {
      failed()
    }
    locked.current = false
  }
  const submit = () => {
    if (step.kind !== 'wrap') void run(SUBMIT[step.kind])
  }
  const skip = () => run(async (s) => {
    const next = nextStep(s)
    await saveSession(next)
    return next
  })
  const finish = async () => {
    if (locked.current || !latest.current) return
    locked.current = true
    try {
      await finishSession(latest.current)
      window.location.replace('#/')
    } catch {
      locked.current = false
      failed()
    }
  }

  const common = { draft: session.draft, edit, submit }
  const concept = concepts.find((c) => c.id === itemId)
  const problem = problems.find((p) => p.id === itemId)

  return (
    <>
      <header className="session-bar">
        <a className="link" href="#/">나가기</a>
        <span className="timer" role="timer">{clock(step.seconds)} <small>/ {minutes}분</small></span>
        {step.kind === 'wrap' ? <span /> : <button className="link" onClick={() => void skip()}>건너뛰기</button>}
      </header>
      <main>
        <p className="step-title">
          {title}{step.itemIds.length > 1 && ` ${session.itemIndex + 1}/${step.itemIds.length}`}
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        {step.kind === 'recall' && concept && <Recall key={itemKey} concept={concept} {...common} />}
        {step.kind === 'drill' && problem && <Drill key={itemKey} problem={problem} concepts={concepts} {...common} />}
        {step.kind === 'solve' && problem && <Solve key={itemKey} problem={problem} {...common} />}
        {step.kind === 'wrap' && <WrapUp sessionId={session.id} onFinish={() => void finish()} />}
      </main>
    </>
  )
}
