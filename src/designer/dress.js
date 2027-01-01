// Turns one choice (a back design) into a whole jacket whose colours always belong together.
// Everything made here carries auto: true, so it follows later changes of colour until the customer edits it.
import { BACKS, back, withInitials } from './backs.js'
import { ALL_ZONES, PRESETS, TEXTS, blankItem, color, zone } from './catalog.js'

const rgb = id => [1, 3, 5].map(i => parseInt(color(id).hex.slice(i, i + 2), 16))
const light = id => { const [r, g, b] = rgb(id).map(v => (v /= 255) <= .04 ? v / 12.9 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
export const contrast = (a, b) => { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }
const apart = (a, b) => a !== b && Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) > 75
export function palette(d) {
  const main = [d.sleeves, d.stripe, 'cream', 'navy'].find(c => contrast(c, d.body) > 2.6), ring = [d.accent, d.stripe, d.sleeves, 'coral', 'mustard', 'navy'].find(c => c && apart(c, main) && apart(c, d.body))
  const onSleeve = [d.body, main, d.rib, 'navy', 'cream'].find(c => contrast(c, d.sleeves) > 2.6)
  return { main, ring, onSleeve, edge: [d.accent, ring, main, 'cream', 'black'].find(c => c && apart(c, onSleeve) && apart(c, d.sleeves)) || ring }
}
const NAME = { kind: 'text', font: 'graduate', arch: 0, size: 25, dx: 0, dy: -33, rot: 0, finish: 'embroidery', auto: true }
export const isDark = id => contrast(id, 'white') > 5
// One of the shop's pictures as a patch. Its own colours stay; only cloth too close to them gets an edge around it.
export const artItem = (art, cloth) => ({ kind: 'back', art, finish: 'embroidery', backing: back(art).dark ? (isDark(cloth) ? 'white' : null) : contrast(cloth, 'white') < 2.6 && BACKS.some(b => b.id === art) ? 'black' : null })
function make(d) {
  const { art } = d.pick, c = palette(d), auto = { auto: true }, out = {
    chestL: blankItem({ kind: 'back', art: 'mono', text: 'S', font: 'block', main: c.main, detail: c.ring, finish: 'embroidery', size: 9.5, ...auto }),
    sleeveR1: blankItem({ kind: 'letter', text: '27', font: 'graduate', main: c.onSleeve, backing: c.edge, size: 11, ...auto }),
  }
  if (art) out.sleeveL1 = blankItem({ ...artItem('p-cap', d.sleeves), size: 11, ...auto })
  if (art) out.back = blankItem({ ...artItem(art, d.body), size: 29, dy: 3.6, ...auto })
  return out
}
// Heights on the back that are still clear of the design and of other lettering.
function room(d, me) {
  const used = ALL_ZONES.filter(z => z.panel === 'back' && z.id !== 'back' && z.id !== me && d.items[z.id]?.kind === 'text').map(z => z.at[1] + d.items[z.id].dy)
  const rows = d.items.back ? [-46, -10, -41] : [-13, -24, -35, -46]; return rows.find(y => used.every(u => Math.abs(u - y) > 6)) ?? rows[0]
}
const inkFor = (d, id) => { const c = palette(d); return zone(id).panel.startsWith('sleeve') ? c.onSleeve : c.main }
/** An empty text on the back, ready to be typed in and moved. */
export function newText(d) {
  const empty = ALL_ZONES.find(z => z.free && d.items[z.id] && !d.items[z.id].text.trim()), n = empty?.free || TEXTS.find(n => !ALL_ZONES.some(z => z.free === n && d.items[z.id])); if (!n) return null
  const id = empty?.id || `text${n}B`; return { id, item: d.items[id] || blankItem({ kind: 'text', text: '', font: 'graduate', arch: 0, size: 28, tall: true, finish: 'embroidery', main: inkFor(d, id), dy: room(d, id) - zone(id).at[1], auto: true }) }
}
/** Moves a text to another part of the jacket. */
export function placeText(d, from, to, at) {
  const items = { ...d.items }, z = zone(to), old = items[from]; delete items[from]
  items[to] = { ...old, ...(at || { dx: 0, dy: z.part === 'B' ? room({ items }, to) - z.at[1] : 0, size: z.size }) }; items[to].size = Math.min(z.max, items[to].size); return restyle({ ...d, items })
}
function nameItem(d, text, sample) {
  const old = d.items.name, c = palette(d), keep = old?.moved ? { dx: old.dx, dy: old.dy, size: old.size, rot: old.rot, moved: true } : {}; if (old && !old.auto) return { ...old, text, sample }
  return blankItem({ ...NAME, dy: room(d, 'name') + 13, ...(!d.items.back && { size: 28, tall: true }), ...keep, main: c.main, text, sample })
}
// Bring the automatic parts in line with the jacket's present colours.
export function restyle(d) {
  let items = { ...d.items }; const fresh = d.pick ? make(d) : {}
  for (const id in fresh) { const o = items[id]; if (o?.auto) items[id] = { ...fresh[id], dx: o.dx, dy: o.dy, size: o.size, rot: o.rot, ...(o.styled && { font: o.font, styled: true }) } }
  const n = items.name; if (n?.auto) items.name = nameItem({ ...d, items }, n.text, n.sample)
  if (n?.text && !n.sample) items = withInitials(items, n.text)
  for (const id in items) if (zone(id)?.free && items[id].auto) items[id] = { ...items[id], main: inkFor(d, id) }
  return { ...d, items }
}
// Choosing a design dresses every automatic position again and leaves the customer's own patches, and what they took off, alone.
export function choose(d, pick) {
  const next = { ...d, pick: { ...d.pick, ...pick } }, fresh = make(next), items = { ...d.items }
  for (const id in fresh) if ((id === 'back' && pick.art) || items[id]?.auto || (!items[id] && !d.off?.includes(id))) items[id] = { ...fresh[id], ...(items[id]?.styled && { font: items[id].font, styled: true }) }
  return restyle({ ...next, items })
}
// The wearer's name on a group jacket. sample: shown only while the organiser chooses where names go.
export const setName = (d, text, sample) => restyle({ ...d, items: { ...d.items, name: nameItem(d, text || sample, !text) } })
export const hideSample = d => d.items.name?.sample ? { ...d, items: { ...d.items, name: { ...d.items.name, text: '' } } } : d
/** What is stored: no samples and no empty texts. A group keeps the place for its names. */
export function finish(d, group) {
  const items = { ...(group && !d.items.name ? setName(d, '', ' ') : d).items }; for (const id in items) if (items[id].kind === 'text' && id !== 'name' && !items[id].text.trim()) delete items[id]
  if (items.name?.sample || items.name?.text === '') { if (group) { items.name = { ...items.name, text: '' }; delete items.name.sample } else delete items.name }
  return { ...d, items }
}
const KEYS = ['body', 'sleeves', 'rib', 'ribStyle', 'stripe', 'snaps', 'accent']
export const colours = p => Object.fromEntries(KEYS.map(k => [k, p[k]]))
export const wears = (d, p) => KEYS.every(k => d[k] === p[k])
// Where a customer begins: a plain jacket in these colours. Everything on it is theirs to add.
export const blank = d => ({ ...colours(d), pick: { art: null }, items: {} })
export const jacket = (preset, art, accent, name) => setName(choose({ ...colours(PRESETS[preset]), ...(accent && { accent }), items: {} }, { art }), name)
// The jackets on the first screen, made with the shop's designs.
const SHOW = [[1, '099', 'royal', 'SARA'], [5, '077', 'pink', 'NOOR'], [0, '087', 'coral', 'HIND'], [1, '095', 'mustard', 'LAYAN'], [3, '069', 'mustard', 'NASSER'], [5, '071', 'pink', 'MALAK'], [0, '066', 'coral', 'SALIM'], [1, '081', 'sky', 'YOUSEF'], [11, '086', 'sky', 'AHMED'], [5, '079', 'pink', 'JUDE']]
export const LOOKS = SHOW.map(a => jacket(...a))
