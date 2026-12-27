import { useEffect, useState } from 'react'
import { AddProblem } from './screens/AddProblem'
import { Concepts } from './screens/Concepts'

// 화면 주소는 #/add 처럼 쓴다. 뒤로 가기가 되고 서버 설정이 필요 없다.
const readHash = () => window.location.hash.replace(/^#\/?/, '').split('/')

const TABS = [['', '오늘'], ['add', '문제 추가'], ['concepts', '개념']] as const

export function App() {
  const [[screen = '', arg = ''], setRoute] = useState(readHash)
  useEffect(() => {
    const onChange = () => { setRoute(readHash()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  return (
    <>
      {screen === 'add' ? <AddProblem conceptId={arg} />
        : screen === 'concepts' ? <Concepts />
        : <main><h1>오늘</h1></main>}
      <nav>
        {TABS.map(([path, text]) => (
          <a key={path} href={`#/${path}`} aria-current={screen === path ? 'page' : undefined}>{text}</a>
        ))}
      </nav>
    </>
  )
}
