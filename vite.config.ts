import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // GitHub Pages는 /저장소이름/ 아래에서 열리니까 상대 주소를 쓴다.
  base: './',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
})
