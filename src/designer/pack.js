// The production file: everything the workshop needs for one order, in one ZIP.
//   1-production.pdf  the jacket from four sides, colours, every patch with its size and place, and the list of people: three pages at most
//   patches/, names/, own-patches/  each artwork alone on a clear ground, ready to digitise
//   list.csv, views/
import { ALL_ZONES, ZONES, color, zone } from './catalog'
import { isFilled, describeItem, designRows } from './order'
import { memberDesign, membersTable, sizeTotals } from './group'
import { flatPatch, loadImage } from './patchArt'
import { PREVIEW } from './store'

const W = 1654, H = 2339, M = 110, FONT = '"Alexandria Variable", Arial', INK = '#202f4d', CORAL = '#e05e5c'
const page = ar => {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.direction = ar ? 'rtl' : 'ltr'; g.textBaseline = 'alphabetic'
  const X = x => ar ? W - x : x // distance from the reading edge
  const text = (s, x, y, size = 30, weight = 400, fill = INK, max = W - 2 * M) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = fill; g.textAlign = ar ? 'right' : 'left'; g.fillText(s, X(x), y, max) }
  return { c, g, X, text }
}
const png = c => new Promise(ok => c.toBlob(async b => ok(new Uint8Array(await b.arrayBuffer())), 'image/png'))
const bytes = url => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0))
const safe = s => String(s || '').replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'item'
const ltr = s => '\u2066' + s + '\u2069'
const no = i => String(i + 1).padStart(2, '0')

function head(p, title, order, n) { p.g.fillStyle = CORAL; p.g.fillRect(0, 0, W, 18); p.text(title, M, 130, 52, 700); p.text(order.title, M, 185, 30, 400, '#56617a'); p.g.textAlign = 'center'; p.g.font = `500 24px ${FONT}`; p.g.fillStyle = '#56617a'; p.g.fillText('THAWB Seniors  ·  ' + n, W / 2, H - 50) }

export async function buildPack(order, { ar, shots, onStep }) {
  const t = (a, e) => ar ? a : e, d = order.design, members = order.members || [], group = order.kind === 'group', files = {}, pages = []
  await document.fonts.load(`700 52px ${FONT}`, 'ثوب THAWB').catch(() => {})
  const steps = ALL_ZONES.filter(z => isFilled(d.items[z.id])).length + members.length + 2; let done = 0; const tick = () => onStep?.(++done / steps)
  const parts = []; for (const z of ALL_ZONES) { let item = d.items[z.id]; if (z.id === 'name' && group && item && !isFilled(item)) item = { ...item, text: members.find(m => m.name)?.name || '' }; if (!isFilled(item)) continue; const art = await flatPatch(item); tick(); if (art) parts.push({ z, item, art }) }

  // overview
  { const p = page(ar); head(p, t('ملف التصنيع', 'Production file'), order, 1); pages.push(p.c)
    const names = [t('الأمام', 'Front'), t('الخلف', 'Back'), t('اليمين', 'Right'), t('اليسار', 'Left')]
    for (let i = 0; i < 4; i++) { const im = await loadImage(shots[i]), w = 640, h = 711, x = i % 2 ? W - M - w : M, y = 230 + (i > 1 ? 1 : 0) * 760, cell = ar ? W - x - w : x; p.g.fillStyle = '#f1f2f4'; p.g.fillRect(cell, y, w, h); p.g.drawImage(im, cell, y, w, h); p.text(names[i], x + 20, y + 46, 28, 600); files[`views/${['front', 'back', 'right', 'left'][i]}.jpg`] = bytes(shots[i]) }
    let y = 1810; const c = [[t('الجاكيت', 'Jacket'), d.body], [t('الأكمام', 'Sleeves'), d.sleeves], [t('الريب', 'Ribbing'), d.rib], ...(d.ribStyle === 'plain' ? [] : [[t('خطوط الريب', 'Rib stripes'), d.stripe]]), [t('الكباسات', 'Snaps'), d.snaps]], step = (W - 2 * M) / c.length
    c.forEach(([k, id], i) => { const q = color(id), x = M + i * step; p.g.fillStyle = q.hex; p.g.fillRect(ar ? W - x - step + 20 : x, y, step - 20, 90); p.g.strokeStyle = '#0003'; p.g.strokeRect(ar ? W - x - step + 20 : x, y, step - 20, 90); p.text(k, x, y + 130, 26, 600, INK, step - 20); p.text(`${q[ar ? 'ar' : 'en']} ${ltr(q.hex)}`, x, y + 166, 22, 400, '#56617a', step - 20) })
    y += 235; const i = order.info, rib = designRows(d, ar)[3][1]
    for (const [k, v] of [[t('الريب', 'Ribbing'), rib], [t('العدد والمقاسات', 'Quantity and sizes'), group ? `${members.length}  (${sizeTotals(members).map(([s, n]) => ltr(`${s} × ${n}`)).join(t('،  ', ',  '))})` : ltr(`${i.size} × ${i.quantity || 1}`)], [t('المسؤول', 'Contact'), [i.organizer, i.phone, i.area].filter(Boolean).join('   ')], [t('ملاحظات', 'Notes'), i.notes]]) if (v) { p.text(k, M, y, 26, 600); p.text(String(v).replace(/\s*\n\s*/g, '، '), M + 300, y, 26, 400, INK, W - 2 * M - 300); y += 46 } }

  // every patch on one page, with its size and place; the full-size artwork is in patches/
  if (parts.length) { const p = page(ar); pages.push(p.c); head(p, t('الباتشات: المقاس والمكان', 'Patches: size and place'), order, pages.length)
    const cols = parts.length > 6 ? 3 : 2, rows = Math.ceil(parts.length / cols), gap = 26, w = (W - 2 * M - gap * (cols - 1)) / cols, h = Math.min(640, (H - 330) / rows - gap)
    for (const [i, { z, item, art }] of parts.entries()) {
      const x = M + i % cols * (w + gap), y = 230 + Math.floor(i / cols) * (h + gap), left = ar ? W - x - w : x, box = h - 156, k = Math.min((w - 40) / art.w, (box - 30) / art.h)
      p.g.fillStyle = color(z.panel.startsWith('sleeve') ? d.sleeves : d.body).hex; p.g.fillRect(left, y, w, box); p.g.strokeStyle = '#0003'; p.g.strokeRect(left, y, w, box); p.g.imageSmoothingQuality = 'high'; p.g.drawImage(art.canvas, left + (w - art.w * k) / 2, y + (box - art.h * k) / 2, art.w * k, art.h * k)
      const u = Math.round((z.at[0] + item.dx) * 10) / 10, v = Math.round(-(z.at[1] + item.dy) * 10) / 10, side = Math.abs(u) < .3 ? t('على خط الوسط', 'on the centre line') : t(`${Math.abs(u)} سم من خط الوسط`, `${Math.abs(u)} cm from the centre line`), turn = item.rot ? t(`، ميلان ${item.rot}°`, `, turned ${item.rot}°`) : ''
      p.text(`${i + 1}. ${z[ar ? 'ar' : 'en']}`, x, y + box + 40, 30, 700, INK, w * .6); p.g.font = `700 30px ${FONT}`; p.g.fillStyle = CORAL; p.g.textAlign = ar ? 'left' : 'right'; p.g.fillText(ltr(`${art.real[0]} × ${art.real[1]}`) + t(' سم', ' cm'), ar ? left : left + w, y + box + 40)
      p.text(describeItem(item, ar), x, y + box + 78, 23, 400, '#56617a', w); p.text(t(`${side}، ${v} سم تحت أعلى القطعة${turn}`, `${side}, ${v} cm below the top${turn}`), x, y + box + 112, 23, 400, '#56617a', w)
      files[`patches/${no(i)}-${z.id}-${art.real.join('x')}cm.png`] = await png(art.canvas)
      if (item.kind === 'image') files[`patches/originals/${no(i)}-${z.id}.${/^data:image\/(\w+)/.exec(item.src)?.[1] || 'png'}`] = bytes(item.src)
    } }

  // everyone on one page: bigger groups get smaller rows and more columns; list.csv has the full list
  if (group && members.length) {
    const n = members.length, cols = Math.min(6, Math.ceil(n / 48)), per = Math.ceil(n / cols), gap = 30, w = (W - 2 * M - gap * (cols - 1)) / cols, rh = Math.min(62, (H - 400) / per), size = Math.min(27, rh * .5, 15 + w / 60), p = page(ar); pages.push(p.c); head(p, t('الأسماء والمقاسات', 'Names and sizes'), order, pages.length)
    const at = [0, .07, .42, .76, .88].map(k => k * w), room = [.06, .34, .33, .11, .12].map(k => k * w), one = cols === 1, heads = ['#', t('الشخص', 'Person'), one ? t('الاسم على الظهر', 'Back name') : t('الاسم', 'Name'), t('المقاس', 'Size'), one ? t('ملاحظة', 'Note') : '']
    for (let c = 0; c < cols; c++) { const x = M + c * (w + gap); heads.forEach((s, i) => p.text(s, x + at[i], 265, size, 700, INK, room[i]))
      members.slice(c * per, (c + 1) * per).forEach((m, r) => { const y = 290 + r * rh; if (r % 2 === 0) { p.g.fillStyle = '#f4f4f4'; p.g.fillRect(ar ? W - x - w : x, y, w, rh) } [c * per + r + 1, m.person, m.name, m.size, one ? m.notes : m.notes && '*'].forEach((v, i) => v && p.text(String(v), x + at[i], y + rh * .68, size, i === 3 || i === 2 ? 650 : 400, INK, room[i])) }) }
    if (!one && members.some(m => m.notes)) p.text(t('* له ملاحظة في ملف list.csv', '* has a note in list.csv'), M, H - 90, 22, 400, '#56617a')
    const allow = order.info.allow || {}, made = new Map() // many people share the same initials
    for (const [i, m] of members.entries()) { const own = memberDesign(d, allow, m).items
      if (allow.name && own.name && m.name) { const a = await flatPatch(own.name); if (a) files[`names/${no(i)}-${safe(m.name)}-${m.size}.png`] = await png(a.canvas)
        for (const z of ZONES) if (own[z.id]?.art === 'mono' && !own[z.id].typed) { const key = z.id + own[z.id].text; if (!made.has(key)) { const q = await flatPatch(own[z.id]); made.set(key, q && await png(q.canvas)) } if (made.get(key)) files[`names/${no(i)}-${safe(m.name)}-${z.id}-${safe(own[z.id].text)}.png`] = made.get(key) } }
      if (allow.patch && m.patch) { const a = await flatPatch(m.patch); if (a) files[`own-patches/${no(i)}-${safe(m.person)}-${zone(allow.patch).id}.png`] = await png(a.canvas) } tick() }
    files['list.csv'] = new TextEncoder().encode('\ufeff' + membersTable(members, ar, ','))
  }
  for (const [i, f] of (order.info.files || []).entries()) files[`customer-files/${no(i)}-${safe(f.name.replace(/\.\w+$/, ''))}.${/^data:image\/(\w+)/.exec(f.src)?.[1] || 'png'}`] = bytes(f.src)

  const { jsPDF } = await import('jspdf'), pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true }); pages.forEach((c, i) => { if (i) pdf.addPage(); pdf.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, 210, 297) })
  files['1-production.pdf'] = new Uint8Array(pdf.output('arraybuffer')); tick()
  const { zip } = await import('fflate'); return new Promise((ok, bad) => zip(files, { level: 0 }, (e, out) => e ? bad(e) : ok(new Blob([out], { type: 'application/zip' }))))
}

// A tall picture of both sides, for stories and group chats.
export async function buildCard(order, { shots, ar }) {
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 }), g = c.getContext('2d'); g.fillStyle = CORAL; g.fillRect(0, 0, 1080, 1920); g.textAlign = 'center'; g.direction = ar ? 'rtl' : 'ltr'
  await document.fonts.load(`400 300px "Alfa Slab One"`).catch(() => {}); g.fillStyle = '#ffffff24'; g.font = '400 300px "Alfa Slab One"'; for (const [y, x] of [[560, 380], [1000, 700], [1440, 380]]) g.fillText('SENIORS', x, y)
  const [front, back] = await Promise.all(shots.map(loadImage)); g.drawImage(back, 250, 640, 900, 1000); g.drawImage(front, -70, 160, 900, 1000)
  g.fillStyle = '#fff'; g.font = `700 64px ${FONT}`; g.fillText(order.title, 540, 1730, 960); g.font = `800 44px ${FONT}`; g.direction = 'ltr'; g.fillText('THAWB Seniors', 540, 1810)
  return new Promise(ok => c.toBlob(ok, 'image/png'))
}

export async function saveFile(filename, blob) {
  if (PREVIEW && window.claude) { const d = await window.claude.use('downloads'); if (!d) throw new Error('unavailable'); return d.save({ filename, data: blob }) }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
export const fileName = (title, ext) => `THAWB-${safe(title)}.${ext}`

