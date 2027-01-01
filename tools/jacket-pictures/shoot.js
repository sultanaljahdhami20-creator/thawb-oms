// Takes the pictures: colour sets from the front, example jackets and names from the back. Run by shoot.mjs.
import '@fontsource/graduate/latin.css'
import '@fontsource/cairo/arabic-900.css'
import { PRESETS } from '../../src/designer/catalog.js'
import { LOOKS, blank, setName } from '../../src/designer/dress.js'
import { createScene } from '../../src/designer/scene.js'

const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = src })
let box = {}
async function trim(src, side, view) {
  const i = await load(src), c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), g = c.getContext('2d'); g.drawImage(i, 0, 0)
  if (!box[view]) { const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = 1e4, y0 = 1e4, x1 = 0, y1 = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[4 * (y * c.width + x) + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } const s = Math.max(x1 - x0, y1 - y0) + 12; box[view] = [(x0 + x1 - s) / 2, (y0 + y1 - s) / 2, s] }
  const [x, y, s] = box[view], o = Object.assign(document.createElement('canvas'), { width: side, height: side }), q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, x, y, s, s, 0, 0, side, side); return o.toDataURL('image/webp', .86)
}
const scene = await createScene(document.getElementById('host'), {})
window.take = async () => {
  const out = {}, shot = async (name, design, view, side) => { await scene.update(design); out[name] = await trim(scene.snapshots([view], 1000, 1000, null, 'image/png')[0], side, view) }
  for (const [i, p] of PRESETS.entries()) await shot('set' + i, blank(p), 'hero', 320)
  for (let i = 0; i < 4; i++) await shot('look' + i, LOOKS[i], 'heroBack', 560)
  for (const [i, n] of ['SARA', 'سالم', 'NOOR', 'مريم'].entries()) await shot('name' + i, setName(LOOKS[0], n), 'heroBack', 560)
  return out
}
window.ready = true
