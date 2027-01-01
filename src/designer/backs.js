// The shop's own designs, cut from pictures of its embroidery files and never recoloured or redrawn: only the
// wearer's name changes. "no" is the shop's file number. To swap in a sharper picture, replace assets/designs/<id>.webp.
import { color } from './catalog.js'

// The designs dress the jackets on the first screen and in the examples. true also lets customers choose from them.
export const PICKER = false

const url = id => new URL(`./assets/designs/${id}.webp`, import.meta.url).href
export const BACKS = [
  ['099', 'كحلي وأبيض', 'Navy and white'], ['077', 'القبعة الوردية', 'Pink cap'], ['095', 'القصاصات الملوّنة', 'Magazine letters'], ['066', 'كحلي بلمعة', 'Navy shine'], ['064', 'عنابي مزخرف', 'Ornate burgundy'], ['081', '20 فوق 27', 'Stacked 2027'],
  ['071', 'سبعة وعشرون', 'Arabic twenty-seven'], ['087', 'بيج بخطين', 'Beige double line'], ['074', 'فضاء عنابي', 'Burgundy space'], ['079', 'سينيور ناعم', 'Soft script'], ['086', 'أزرق بالنجوم', 'Blue stars'], ['078', 'الفيونكة', 'The bow'],
  ['067', 'أحمر', 'Red'], ['072', 'فضاء رمادي', 'Gray space'], ['069', 'مفرّغ أبيض', 'White outline'], ['062b', 'مفرّغ وأحمر', 'Outline and red'], ['096', 'تونتي بالطول', 'Tall twenty'], ['088', 'أبيض بخطين', 'White double line'],
  ['080', 'ختم التخرج', 'Graduation seal'], ['076', 'النخلة والغزال', 'Palm and fawn'], ['073', 'النجوم والقبعة', 'Stars and cap'], ['084', 'الشرايط الوردية', 'Pink ribbons'], ['063', 'كلية الأعمال', 'Class of business'], ['083', 'كحلي ووردي', 'Navy and pink'],
  ['075', 'كحلي بشريط', 'Navy with sash'], ['086b', 'عنابي وأبيض', 'Burgundy and white'], ['082', 'قصاصات ونجوم', 'Letters and stars'],
].map(([id, ar, en]) => ({ id, ar, en, no: id.replace('b', ' (2)'), src: url(id) }))
// dark: made with black thread, so it gets a white edge on dark cloth.
export const PATCHES = [
  ['stars', 'نجوم ذهبية', 'Gold stars'], ['cap', 'قبعة التخرج', 'Graduation cap', 1], ['books', 'كتب', 'Books'], ['bouquet', 'باقة ورد', 'Bouquet'], ['lily', 'زهرة', 'Lily'], ['tiger3', 'نمر صور', 'Sur leopard'], ['horse', 'حصان', 'Horse'],
  ['guitar', 'قيتار', 'Guitar'], ['planet', 'كوكب', 'Planet', 1], ['sun', 'شمس', 'Sun'], ['chess', 'شطرنج', 'Chess queen', 1], ['swans', 'بجعتين', 'Swans'], ['bow', 'قوس وسهم', 'Bow and arrow'], ['proud', 'لا توقف', 'Don’t stop'], ['dontstop', 'لا توقف بنجوم', 'Don’t stop, stars'],
  ['wedo', 'نحن ما نفعل', 'We are what we do', 1], ['viva', 'فيفا لا فيدا', 'Viva la vida', 1], ['findx', 'أوجد س', 'Find x'], ['flowers', 'ورود وعبارة', 'Flowers', 1], ['09r', '09 بنجوم', '09 with stars', 1], ['09c', '09 بتاج', '09 with crown', 1],
].map(([id, ar, en, dark]) => ({ id: 'p-' + id, ar, en, dark: !!dark, src: url('p-' + id) }))
export const back = id => BACKS.find(b => b.id === id) || PATCHES.find(b => b.id === id) || BACKS[0]

const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) })
const ctx = c => c.getContext('2d', { willReadFrequently: true })
const isArabic = s => /[\u0600-\u06ff]/.test(s)
// font: [css weight and family, extra weight as a share of the letter height]
const FACE = { block: ['400', '"Graduate"', .012], serif: ['900', '"Playfair Display"', 0], script: ['400', '"Lobster"', .01], gothic: ['700', '"UnifrakturCook"', .012] }
const ARABIC = { block: ['900', '"Cairo"', 0], serif: ['700', '"Amiri"', .02], script: ['700', '"Aref Ruqaa"', .015], gothic: ['700', '"Aref Ruqaa"', .015] }
const face = (f, text) => isArabic(text) ? ARABIC[f] || ARABIC.block : FACE[f] || FACE.block
// One line of lettering as its own picture, cut to its edges. ring: a second line around it, with a gap between.
function line(text, f, { main, ring, gap = .035, band = .06, px = 340, space = .03 }) {
  const [weight, family, fat] = face(f, text), ar = isArabic(text), css = `${weight} ${px}px ${family}`, reach = ring ? (gap + band) * px : 0, pad = px * .5
  const probe = ctx(cv(1, 1)); probe.font = css; const gapPx = ar || ['script', 'gothic'].includes(f) ? 0 : space * px; if ('letterSpacing' in probe) probe.letterSpacing = gapPx + 'px'
  const m = probe.measureText(text), W = m.width + 2 * pad, H = px * 1.9 + pad, c = cv(W, H), g = ctx(c)
  g.font = css; if ('letterSpacing' in g) g.letterSpacing = gapPx + 'px'; g.textAlign = 'center'; g.direction = ar ? 'rtl' : 'ltr'; g.lineJoin = f === 'block' ? 'miter' : 'round'; g.miterLimit = 2.4
  const x = W / 2 + gapPx / 2, y = px * 1.3, draw = (col, w, op) => { g.globalCompositeOperation = op || 'source-over'; g.fillStyle = g.strokeStyle = col; if (w) { g.lineWidth = w; g.strokeText(text, x, y) } g.fillText(text, x, y) }
  if (ring) { draw(ring, 2 * reach + fat * px); draw('#000', 2 * gap * px + fat * px, 'destination-out') }
  draw(main, fat * px)
  return trim(c)
}
function trim(c) {
  const d = ctx(c).getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height; let x0 = w, y0 = h, x1 = 0, y1 = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[4 * (y * w + x) + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 < x0) return cv(4, 4)
  const o = cv(x1 - x0 + 1, y1 - y0 + 1); ctx(o).drawImage(c, -x0, -y0); return o
}
// Draws a picture with a clear line around it, so it reads as a separate piece lying on top.
function over(g, c, x, y, w, h, gap = 16) { g.save(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 16; i++) g.drawImage(c, x - w / 2 + gap * Math.cos(i * Math.PI / 8), y - h / 2 + gap * Math.sin(i * Math.PI / 8), w, h); g.restore(); g.drawImage(c, x - w / 2, y - h / 2, w, h) }
// The wearer's initials for the chest, one step down like the shop's own letters.
function monogram(text, style, o) {
  const s = [...text], [A, B] = s, f = style || 'block', opt = f === 'block' ? { main: o.main, ring: o.ring, gap: .012, band: .026, px: 420 } : { main: o.main, px: 420 }, a = line(A || 'S', f, opt); if (!B) return a
  const b = line(B, f, opt), c = cv(a.width * .92 + b.width, Math.max(a.height, b.height) * 1.5), g = ctx(c); g.drawImage(a, 0, 0); over(g, b, a.width * .9 + b.width / 2, c.height - b.height / 2, b.width, b.height, 12); return trim(c)
}
const FONTS_USED = [...Object.values(FACE), ...Object.values(ARABIC)].map(f => [`${f[0]} 20px ${f[1]}`, 'A2ع'])
/** The wearer's initials on a clear ground. */
export async function drawLetters({ text, font, main, detail }) {
  await Promise.all(FONTS_USED.map(f => document.fonts.load(...f))).catch(() => {})
  return monogram(text, font, { main: color(main).hex, ring: color(detail || 'black').hex })
}
export const initials = name => { const w = String(name || '').trim().split(/\s+/).filter(Boolean).map(p => p.replace(/^(al|ال)-?(?=.{2})/i, '')); return w.length ? [...w[0]][0].toUpperCase() + (w.length > 1 ? [...w.at(-1)][0].toUpperCase() : '') : '' }
export const LETTERS = [['block', 'جامعي', 'College', '"Graduate","Cairo"'], ['serif', 'كلاسيك', 'Classic', '"Playfair Display","Amiri"'], ['script', 'خط يد', 'Script', '"Lobster","Aref Ruqaa"'], ['gothic', 'قوطي', 'Gothic', '"UnifrakturCook","Aref Ruqaa"']]
// Initials follow the wearer's name until someone types other letters into them.
export const withInitials = (items, name) => { const s = initials(name); if (!s) return items; const out = { ...items }; for (const id in out) if (out[id]?.art === 'mono' && !out[id].typed) out[id] = { ...out[id], text: s }; return out }
