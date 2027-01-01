// Turns one choice (a back design) into a whole jacket whose colours always belong together.
// Everything made here carries auto: true, so it follows later changes of colour until the customer edits it.
import { BACKS, back, withInitials } from './backs.js'
import { PRESETS, blankItem, color } from './catalog.js'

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
function nameItem(d, text, sample) {
  const old = d.items.name, c = palette(d), keep = old?.moved ? { dx: old.dx, dy: old.dy, size: old.size, rot: old.rot, moved: true } : {}; if (old && !old.auto) return { ...old, text, sample }
  return blankItem({ ...NAME, ...(d.items.back ? {} : { dy: 0, size: 31, arch: 40 }), ...keep, main: c.main, text, sample })
}
// Bring the automatic parts in line with the jacket's present colours.
export function restyle(d) {
  let items = { ...d.items }; const fresh = d.pick ? make(d) : {}
  for (const id in fresh) { const o = items[id]; if (o?.auto) items[id] = { ...fresh[id], dx: o.dx, dy: o.dy, size: o.size, rot: o.rot, ...(o.styled && { font: o.font, styled: true }) } }
  const n = items.name; if (n?.auto) items.name = nameItem({ ...d, items }, n.text, n.sample)
  if (n && !n.sample) items = withInitials(items, n.text)
  return { ...d, items }
}
// Choosing a design dresses every automatic position again and leaves the customer's own patches, and what they took off, alone.
export function choose(d, pick) {
  const next = { ...d, pick: { ...d.pick, ...pick } }, fresh = make(next), items = { ...d.items }
  for (const id in fresh) if ((id === 'back' && pick.art) || items[id]?.auto || (!items[id] && !d.off?.includes(id))) items[id] = { ...fresh[id], ...(items[id]?.styled && { font: items[id].font, styled: true }) }
  return restyle({ ...next, items })
}
// The wearer's name. Without one, a sample shows where it goes; finish() takes the sample off an order for one person.
export const setName = (d, text, sample) => restyle({ ...d, items: { ...d.items, name: nameItem(d, text || sample, !text) } })
export const finish = d => { const items = { ...d.items }; if (items.name?.sample) delete items.name; return { ...d, items } }
const KEYS = ['body', 'sleeves', 'rib', 'ribStyle', 'stripe', 'snaps', 'accent']
export const colours = p => Object.fromEntries(KEYS.map(k => [k, p[k]]))
export const wears = (d, p) => KEYS.every(k => d[k] === p[k])
// Where a customer begins: a jacket in these colours with room on the back for their own design.
export const blank = (d, name) => setName(choose({ ...colours(d), items: {} }, { art: null }), '', name)
export const jacket = (preset, art, accent, name) => setName(choose({ ...colours(PRESETS[preset]), ...(accent && { accent }), items: {} }, { art }), name)
// The jackets on the first screen, one for each back design.
const SHOW = [[1, '099', 'royal', 'SARA'], [5, '077', 'pink', 'NOOR'], [1, '095', 'mustard', 'LAYAN'], [0, '066', 'coral', 'SALIM'], [2, '064', 'mustard', 'OMAR'], [1, '081', 'sky', 'YOUSEF'], [5, '071', 'pink', 'MALAK'], [0, '087', 'coral', 'HIND'], [1, '074', 'burgundy', 'REEM'], [5, '079', 'pink', 'JUDE'], [11, '086', 'sky', 'AHMED'], [1, '078', 'pink', 'MARYAM'],
  [1, '067', 'red', 'FATMA'], [10, '072', 'mustard', 'HAMED'], [3, '069', 'mustard', 'NASSER'], [1, '062b', 'red', 'RENAD'], [11, '096', 'coral', 'ZAHRA'], [6, '088', 'black', 'KHALID'], [1, '080', 'navy', 'ALI'], [5, '076', 'gray', 'SAID']]
export const LOOKS = SHOW.map(a => jacket(...a))
