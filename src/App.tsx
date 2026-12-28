// 주소에 맞는 화면을 고르고 아래 탭을 보여 주는 파일
import { useEffect, useState } from 'react'
import { AddProblem } from './screens/AddProblem'
import { Concepts } from './screens/Concepts'
import { Home } from './screens/Home'
import { Wrongs } from './screens/Wrongs'
import { SessionScreen } from './screens/SessionScreen'

// 화면 주소는 #/add 처럼 쓴다. 뒤로 가기가 되고 서버 설정이 필요 없다.
const readHash = () => window.location.hash.replace(/^#\/?/, '').split('/')

const TABS = [['', '오늘'], ['wrong', '오답'], ['add', '문제 추가'], ['concepts', '개념']] as const

export function App() {
  const [[screen = '', arg = ''], setRoute] = useState(readHash)
  useEffect(() => {
    const onChange = () => { setRoute(readHash()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  // 세션 중에는 아래 탭을 숨긴다.
  if (screen === 'session') return <SessionScreen />

  return (
    <>
      {screen === 'add' ? <AddProblem key={arg} conceptId={arg} />
        : screen === 'wrong' ? <Wrongs view={arg} />
        : screen === 'concepts' ? <Concepts />
        : <Home />}
      <nav>
        {TABS.map(([path, text]) => (
          <a key={path} href={`#/${path}`} aria-current={screen === path ? 'page' : undefined}>{text}</a>
        ))}
      </nav>
    </>
  )
}
