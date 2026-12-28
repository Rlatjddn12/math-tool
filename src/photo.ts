// 사진을 줄이고 자르는 파일
const MAX_SIDE = 1600

export function fitSize(w: number, h: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(w, h))
  return { width: Math.round(w * scale), height: Math.round(h * scale) }
}

/** 사진 안의 네모. 0~1 비율. */
export type Box = { x: number; y: number; w: number; h: number }

async function draw(img: HTMLImageElement, box: Box, max: number) {
  const [sw, sh] = [img.naturalWidth * box.w, img.naturalHeight * box.h]
  const canvas = document.createElement('canvas')
  Object.assign(canvas, fitSize(sw, sh, max))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, img.naturalWidth * box.x, img.naturalHeight * box.y, sw, sh, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.8))
  if (!blob) throw new Error('toBlob')
  return { type: blob.type, data: await blob.arrayBuffer() }
}

/** 프린트 사진에서 네모 친 문제만 잘라 낸다. */
export const cropPhoto = (img: HTMLImageElement, box: Box) => draw(img, box, MAX_SIDE)

/** 긴 변을 max 이하로 줄여 JPEG로 바꾼다. 저장하는 사진은 1600px까지다. */
export async function compressPhoto(file: File, max = MAX_SIDE): Promise<{ type: string; data: ArrayBuffer }> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return await draw(img, { x: 0, y: 0, w: 1, h: 1 }, max)
  } finally {
    URL.revokeObjectURL(url)
  }
}
