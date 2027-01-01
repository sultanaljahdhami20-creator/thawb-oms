// Builds the two textures behind a 3D patch: its colours, and its relief
// (red: pile height, green: soft shadow, blue: 1 on stitching, 0 on felt backing).
import { LIBRARY, FONTS, color } from './catalog'
import { removeBackground } from './background'
import { back, drawLetters } from './backs'
import markUrl from './assets/mark.png'

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) })
const context = c => c.getContext('2d', { willReadFrequently: true })
export const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = src })

// --- artwork ---------------------------------------------------------------
const isArabic = s => /[\u0600-\u06ff]/.test(s)
async function drawText({ text, font, main, arch = 0 }, px = 190) {
  const f = FONTS.find(x => x.id === font) || FONTS[0], ar = isArabic(text), css = `${ar ? f.arWeight || f.weight : f.weight} ${px}px ${f.family}`
  await Promise.all([document.fonts.load(css, text), document.fonts.load(css, 'A')]).catch(() => {})
  const probe = context(canvas(1, 1)); probe.font = css
  const space = ar || f.id === 'script' ? 0 : px * .05; if ('letterSpacing' in probe) probe.letterSpacing = space + 'px'
  const m = probe.measureText(text), pad = px / 8, W = Math.ceil(m.width + pad * 2 + (m.actualBoundingBoxLeft > 0 ? m.actualBoundingBoxLeft : 0)), up = m.actualBoundingBoxAscent + pad, H = Math.ceil(up + m.actualBoundingBoxDescent + pad)
  const flat = canvas(W, H), g = context(flat); g.font = css; if ('letterSpacing' in g) g.letterSpacing = space + 'px'
  g.textAlign = 'center'; g.direction = ar ? 'rtl' : 'ltr'; g.fillStyle = color(main).hex; g.fillText(text, W / 2 + space / 2, up)
  if (f.id === 'graduate') { g.strokeStyle = g.fillStyle; g.lineWidth = px / 21; g.lineJoin = 'round'; g.strokeText(text, W / 2 + space / 2, up) }
  if (!arch) return flat
  // Bend the finished line in thin columns, which keeps joined Arabic letters joined.
  const angle = arch / 100 * 2.1, R = W / angle, top = R + H, half = angle / 2
  const c = canvas(2 * top * Math.sin(half) + 8, top - (R * Math.cos(half)) + 8), o = context(c)
  for (let x = 0; x < W; x++) {
    const a = (x / W - .5) * angle
    o.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), c.width / 2, top + 4); o.drawImage(flat, x, 0, 2, H, -1, -top, (top / R) * 1.15 + .6, H)
  }
  return c
}

let mark
async function drawSource(item, fine) {
  if (item.kind === 'text' || item.kind === 'letter') return drawText(item, fine ? 460 : 190)
  if (item.kind === 'back' && item.art === 'mono') return drawLetters(item)
  if (item.kind === 'back') { const img = await loadImage(back(item.art).src), c = canvas(img.naturalWidth, img.naturalHeight); context(c).drawImage(img, 0, 0); return c }
  if (item.kind === 'image') {
    const img = await loadImage(item.src), c = canvas(img.naturalWidth, img.naturalHeight), g = context(c); g.drawImage(img, 0, 0)
    if (item.cut !== false) g.putImageData(new ImageData(removeBackground(g.getImageData(0, 0, c.width, c.height), item.tolerance ?? 16, item.inside !== false), c.width, c.height), 0, 0)
    return c
  }
  if (item.lib === 'mark') {
    mark ||= await loadImage(markUrl); const c = canvas(mark.width * 2.6, mark.height * 2.6), g = context(c); g.drawImage(mark, 0, 0, c.width, c.height)
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color(item.main).hex; g.fillRect(0, 0, c.width, c.height); return c
  }
  const lib = LIBRARY.find(l => l.id === item.lib) || LIBRARY[0]
  const img = await loadImage('data:image/svg+xml,' + encodeURIComponent(lib.svg(color(item.main).hex, color(item.detail || 'white').hex)))
  const n = fine ? 1800 : 600, c = canvas(n, n); context(c).drawImage(img, 0, 0, n, n); return c
}

// Distance (px) from every pixel to the nearest one where mask is 0. Two-pass chamfer.
// `rim`: distance just past the picture's border, 1 if the outside counts as empty.
function distance(mask, w, h, rim = 1) {
  const d = new Float32Array(w * h), q = rim > 1 ? rim : Math.SQRT2
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 1e6 : 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!d[i]) continue
    d[i] = Math.min(d[i], x ? d[i - 1] + 1 : rim, y ? d[i - w] + 1 : rim, x && y ? d[i - w - 1] + Math.SQRT2 : q, y && x < w - 1 ? d[i - w + 1] + Math.SQRT2 : q)
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; if (!d[i]) continue
    d[i] = Math.min(d[i], x < w - 1 ? d[i + 1] + 1 : rim, y < h - 1 ? d[i + w] + 1 : rim, x < w - 1 && y < h - 1 ? d[i + w + 1] + Math.SQRT2 : q, x && y < h - 1 ? d[i + w - 1] + Math.SQRT2 : q)
  }
  return d
}

/** @returns {Promise<{color:HTMLCanvasElement, relief:HTMLCanvasElement, w:number, h:number, real:number[]}|null>} w and h are the sheet, real is the finished patch, in cm */
export async function buildPatch(item, max = 0) {
  const src = await drawSource(item, max), g = context(src), all = g.getImageData(0, 0, src.width, src.height).data
  let x0 = src.width, y0 = src.height, x1 = -1, y1 = -1
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (all[4 * (y * src.width + x) + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  if (x1 < x0) return null
  const sw = x1 - x0 + 1, sh = y1 - y0 + 1, wide = item.kind === 'text', sizePx = wide ? sw : Math.max(sw, sh)
  // Short names would fill the whole back if stretched to full width, so letter height is capped too.
  const room = (item.arch ? 12 : item.tall ? 8 : 5) * sw / sh, size = wide && room < 30 ? item.size * room / 30 : item.size
  const res = max || Math.min(item.kind === 'back' ? 1150 : wide ? 1000 : 560, Math.max(260, size * 38)), k = res / sizePx, cm = size / res // cm per pixel
  const edge = item.backing ? Math.max(3, (item.size > 15 ? .62 : .42) / cm) : 0, pad = Math.ceil(edge + .55 / cm)
  const W = Math.round(sw * k + pad * 2), H = Math.round(sh * k + pad * 2)
  const art = canvas(W, H), a = context(art); a.imageSmoothingQuality = 'high'; a.drawImage(src, x0, y0, sw, sh, pad, pad, sw * k, sh * k)
  const image = a.getImageData(0, 0, W, H), d = image.data, n = W * H
  const inMask = new Uint8Array(n), outMask = new Uint8Array(n)
  for (let i = 0; i < n; i++) { inMask[i] = d[4 * i + 3] > 110 ? 1 : 0; outMask[i] = 1 - inMask[i] }
  const inner = distance(inMask, W, H), outer = distance(outMask, W, H, 1e6)
  const felt = item.backing ? [1, 3, 5].map(s => parseInt(color(item.backing).hex.slice(s, s + 2), 16)) : [0, 0, 0]
  const relief = canvas(W, H), rg = context(relief), ri = rg.createImageData(W, H), r = ri.data
  const round = (item.finish === 'chenille' ? .42 : .2) / cm
  for (let i = 0; i < n; i++) {
    const o = 4 * i; let height = 0, kind = 0
    if (inMask[i]) { const t = Math.min(1, inner[i] / round); height = (item.backing ? .5 : .34) + (item.backing ? .5 : .66) * Math.sqrt(1 - (1 - t) ** 2); kind = 1 }
    else if (outer[i] <= edge) { const t = Math.min(1, (edge - outer[i]) / (.08 / cm)); height = .18 + .2 * t }
    if (kind) { const f = d[o + 3] / 255; if (item.backing) for (let c = 0; c < 3; c++) d[o + c] = d[o + c] * f + felt[c] * (1 - f) }
    else if (item.backing) { d[o] = felt[0]; d[o + 1] = felt[1]; d[o + 2] = felt[2] }
    r[o] = height * 255; r[o + 1] = 255 * Math.max(0, 1 - Math.max(0, outer[i] - edge) / (.5 / cm)); r[o + 2] = kind * 255; r[o + 3] = 255
  }
  if (!item.backing) bleed(d, inMask, outer, W, H)
  for (let i = 0; i < n; i++) d[4 * i + 3] = 255
  a.putImageData(image, 0, 0); rg.putImageData(ri, 0, 0)
  const trim = 2 * (pad - edge) * cm
  return { color: art, relief, w: W * cm, h: H * cm, real: [W * cm - trim, H * cm - trim].map(v => Math.round(v * 2) / 2) }
}

// The finished patch on a clear ground, large enough to digitise or print.
export async function flatPatch(item, max = 1600) {
  const p = await buildPatch(item, max); if (!p) return null
  const g = context(p.color), w = p.color.width, h = p.color.height, c = g.getImageData(0, 0, w, h), r = context(p.relief).getImageData(0, 0, w, h).data
  for (let i = 0; i < c.data.length; i += 4) c.data[i + 3] = r[i] ? 255 : 0
  g.putImageData(c, 0, 0); return { canvas: p.color, w: p.w, h: p.h, real: p.real }
}

// Without felt, edge pixels would blend into black; carry the artwork's colour a little past its edge.
function bleed(d, mask, outer, w, h) {
  const done = Uint8Array.from(mask)
  for (let pass = 1; pass < 8; pass++) {
    const add = []
    for (let i = 0; i < done.length; i++) {
      if (done[i] || outer[i] > 8) continue
      const x = i % w, y = (i / w) | 0
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && done[j]) { add.push(i, j); break }
    }
    for (let k = 0; k < add.length; k += 2) { const i = add[k], j = add[k + 1]; for (let c = 0; c < 3; c++) d[4 * i + c] = d[4 * j + c]; done[i] = 1 }
  }
}
