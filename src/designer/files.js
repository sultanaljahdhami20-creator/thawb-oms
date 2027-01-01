// Turns whatever the customer picks (photo, PNG, SVG, PDF) into a picture the designer can use.
import { hasTransparency, isPlainBackground } from './background.js'
import { loadImage } from './patchArt.js'

const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) })
function encode(c, clear, quality = .9) {
  // Safari cannot write WebP and silently returns a large PNG; use JPEG there when nothing is see-through.
  const webp = c.toDataURL('image/webp', quality); if (webp.startsWith('data:image/webp')) return webp
  return clear ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', quality)
}
async function shrink(src, max) {
  const img = await loadImage(src), w = img.naturalWidth || 1000, h = img.naturalHeight || 1000, k = img.naturalWidth ? Math.min(1, max / Math.max(w, h)) : max / 1000
  const c = sheet(w * k, h * k), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c
}
export async function fitPicture(src, limit) {
  for (let max = 1000, tries = 0; src.length > limit && tries < 6; tries++, max *= .75) { const c = await shrink(src, max); src = encode(c, hasTransparency(c.getContext('2d').getImageData(0, 0, c.width, c.height).data), .8) }
  return src
}

async function pdfPages(file, limit) {
  const [pdf, worker] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.mjs')]); globalThis.pdfjsWorker = worker
  const doc = await pdf.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise, pages = []
  for (let i = 1; i <= Math.min(limit, doc.numPages); i++) {
    const page = await doc.getPage(i), box = page.getViewport({ scale: 1 }), view = page.getViewport({ scale: 1400 / Math.max(box.width, box.height) }), c = sheet(view.width, view.height)
    await page.render({ canvas: c, canvasContext: c.getContext('2d', { willReadFrequently: true }), viewport: view }).promise; pages.push(c)
  }
  return pages
}
// Cuts a picture to a box, an oval inside it, or a hand-drawn outline. All positions are fractions of the picture.
export async function cropPicture(src, { shape, box, path }) {
  const img = await loadImage(src), W = img.naturalWidth, H = img.naturalHeight
  const b = shape === 'free' ? (xs => ys => ({ x: Math.max(0, Math.min(...xs)), y: Math.max(0, Math.min(...ys)), r: Math.min(1, Math.max(...xs)), b: Math.min(1, Math.max(...ys)) }))(path.map(p => p[0]))(path.map(p => p[1])) : { x: box.x, y: box.y, r: box.x + box.w, b: box.y + box.h }
  const c = sheet((b.r - b.x) * W, (b.b - b.y) * H), g = c.getContext('2d'); g.beginPath()
  if (shape === 'round') g.ellipse(c.width / 2, c.height / 2, c.width / 2, c.height / 2, 0, 0, 7); else if (shape === 'free') path.forEach(([x, y]) => g.lineTo((x - b.x) * W, (y - b.y) * H)); else g.rect(0, 0, c.width, c.height)
  g.clip(); g.drawImage(img, -b.x * W, -b.y * H); const clear = hasTransparency(g.getImageData(0, 0, c.width, c.height).data)
  return { src: await fitPicture(encode(c, clear, .92), 450000), clear }
}

const isPdf = f => f.type === 'application/pdf' || /\.(pdf|ai)$/i.test(f.name)
export const ACCEPT = 'image/*,.pdf,.ai,application/pdf'

async function open(file, max, pages) {
  if (file.size > 40e6) throw new Error('large')
  if (isPdf(file)) return (await pdfPages(file, pages))
  const url = URL.createObjectURL(file); try { return [await shrink(url, max)] } finally { URL.revokeObjectURL(url) }
}
export async function readDesign(file) {
  let [c] = await open(file, 1000, 1); if (Math.max(c.width, c.height) > 1000) c = await shrink(c.toDataURL(), 1000)
  const px = c.getContext('2d').getImageData(0, 0, c.width, c.height), clear = hasTransparency(px.data)
  return { src: await fitPicture(encode(c, clear), 450000), name: file.name, cut: !clear && isPlainBackground(px) }
}
export async function readReference(file) { 
  const pages = await open(file, 1400, 4)
  return Promise.all(pages.map(async (c, i) => ({ src: await fitPicture(encode(c, true, .82), 450000), name: pages.length > 1 ? `${file.name} (${i + 1})` : file.name })))
}
