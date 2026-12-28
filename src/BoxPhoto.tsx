// 문제지 사진 위에 손가락으로 네모를 그리는 부품
import { useRef, type PointerEvent, type RefObject } from 'react'
import type { Box } from './photo'

/** 이미 저장한 문제의 네모 */
export type DoneBox = { id: string; box: Box; label: string }

const pct = (b: Box) => ({ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` })

export function BoxPhoto({ url, imgRef, box, onBox, done }: {
  url: string
  imgRef: RefObject<HTMLImageElement | null>
  box: Box | null
  onBox: (b: Box | null) => void
  done: DoneBox[]
}) {
  const start = useRef<{ x: number; y: number } | null>(null)
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const clamp = (v: number) => Math.min(1, Math.max(0, v))
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) }
  }
  return (
    <div
      className="box-photo"
      onPointerDown={(e) => {
        if (!e.isPrimary) return
        e.currentTarget.setPointerCapture(e.pointerId)
        start.current = at(e)
        onBox(null)
      }}
      onPointerMove={(e) => {
        const s = start.current
        if (!s || !e.isPrimary) return
        const p = at(e)
        onBox({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) })
      }}
      onPointerUp={() => {
        start.current = null
        // 살짝 건드린 것은 네모로 치지 않는다.
        if (box && (box.w < 0.05 || box.h < 0.02)) onBox(null)
      }}
      onPointerCancel={() => { start.current = null; onBox(null) }}
    >
      <img ref={imgRef} src={url} alt="고른 사진" draggable={false} />
      {done.map((d) => <span key={d.id} className="mark-box done" style={pct(d.box)}>{d.label}</span>)}
      {box && <span className="mark-box" style={pct(box)} />}
    </div>
  )
}
