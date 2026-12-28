// 모든 기록과 사진을 JSON 파일 하나로 내보내고 다시 불러오는 파일
import { db } from './db'
import { localDate } from './schedule'
import type { Photo } from './types'

const STORES = ['concepts', 'problems', 'photos', 'recalls', 'drills', 'solves', 'sessions', 'wrongs'] as const
type Row = { id: string }
type SavedPhoto = { id: string; type: string; data: string }
type Backup = { app: 'math-tool'; version: 1; exportedAt: string; data: Record<(typeof STORES)[number], Row[]> }

function toBase64(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data)
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}
function fromBase64(text: string): ArrayBuffer {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer
}

export async function makeBackup(): Promise<string> {
  const tx = (await db()).transaction(STORES)
  const rows = await Promise.all(STORES.map((name) => tx.objectStore(name).getAll()))
  await tx.done
  const data = Object.fromEntries(STORES.map((name, i) => {
    const list: Row[] = rows[i]!
    return [name, name === 'photos' ? (list as Photo[]).map((p): SavedPhoto => ({ ...p, data: toBase64(p.data) })) : list]
  })) as Backup['data']
  return JSON.stringify({ app: 'math-tool', version: 1, exportedAt: new Date().toISOString(), data } satisfies Backup)
}

/** 파일을 먼저 끝까지 확인하고, 괜찮을 때만 지금 기록을 바꾼다. 중간에 실패하면 원래대로 남는다. */
export async function restoreBackup(text: string) {
  const file = JSON.parse(text) as Partial<Backup> | null
  const data = file?.data
  if (file?.app !== 'math-tool' || file.version !== 1 || !data) throw new Error('다른 파일')
  for (const name of STORES) {
    if (!Array.isArray(data[name]) || !data[name].every((r) => typeof r?.id === 'string')) throw new Error('깨진 파일')
  }
  const photos = (data.photos as SavedPhoto[]).map((p): Photo => ({ ...p, data: fromBase64(p.data) }))
  const tx = (await db()).transaction(STORES, 'readwrite')
  for (const name of STORES) {
    const store = tx.objectStore(name)
    void store.clear()
    for (const row of name === 'photos' ? photos : data[name]) void store.put(row as never)
  }
  await tx.done
}

/** 폰에서는 공유 창(파일에 저장), 컴퓨터에서는 바로 내려받기 */
export async function shareBackup() {
  const file = new File([await makeBackup()], `math-tool-${localDate()}.json`, { type: 'application/json' })
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (e) {
      if ((e as Error).name === 'AbortError') return // 네가 공유 창을 닫음
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
