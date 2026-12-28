// 앱이 처음 시작되는 파일
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// 브라우저가 저장 공간을 마음대로 비우지 않게 부탁한다.
void navigator.storage?.persist?.().catch(() => {})
