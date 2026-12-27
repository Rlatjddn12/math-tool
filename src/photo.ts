const MAX_SIDE = 1600

export function fitSize(w: number, h: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(w, h))
  return { width: Math.round(w * scale), height: Math.round(h * scale) }
}

/** 긴 변을 1600px 이하로 줄여 JPEG로 바꾼다. */
export async function compressPhoto(file: File): Promise<{ type: string; data: ArrayBuffer }> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    Object.assign(canvas, fitSize(img.naturalWidth, img.naturalHeight))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.8))
    if (!blob) throw new Error('toBlob')
    return { type: blob.type, data: await blob.arrayBuffer() }
  } finally {
    URL.revokeObjectURL(url)
  }
}
