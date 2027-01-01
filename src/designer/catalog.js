import { STICKERS } from './stickers.js'

// Everything the shop may want to change lives here: colours, sizes, fonts, positions, contact number.

// International format without "+", e.g. 9689XXXXXXX. Empty: WhatsApp asks the customer to choose the chat.
export const WHATSAPP_NUMBER = ''

export const COLORS = [
  ['black', '#17171a', 'أسود', 'Black'], ['charcoal', '#3c3f45', 'فحمي', 'Charcoal'], ['gray', '#9da1a6', 'رمادي', 'Gray'],
  ['white', '#f3f2ee', 'أبيض', 'White'], ['cream', '#e9dfc9', 'كريمي', 'Cream'], ['beige', '#c9ae87', 'بيج', 'Beige'],
  ['brown', '#5a3a28', 'بني', 'Brown'], ['navy', '#1d2c4c', 'كحلي', 'Navy'], ['royal', '#1f47a8', 'أزرق ملكي', 'Royal blue'],
  ['sky', '#8fb6da', 'سماوي', 'Sky blue'], ['teal', '#15686c', 'تركوازي غامق', 'Teal'], ['forest', '#1d4532', 'أخضر غامق', 'Forest green'],
  ['olive', '#5c5f38', 'زيتي', 'Olive'], ['burgundy', '#651c2c', 'عنابي', 'Burgundy'], ['red', '#b3202b', 'أحمر', 'Red'],
  ['coral', '#e05e5c', 'مرجاني', 'Coral'], ['pink', '#e7a9b6', 'وردي', 'Pink'], ['purple', '#4a2f6b', 'بنفسجي', 'Purple'],
  ['mustard', '#d39a2c', 'خردلي', 'Mustard'], ['orange', '#d8672a', 'برتقالي', 'Orange'],
].map(([id, hex, ar, en]) => ({ id, hex, ar, en }))
export const color = id => COLORS.find(c => c.id === id) || COLORS[0]

export const RIBS = [
  { id: 'plain', ar: 'سادة', en: 'Plain', bands: [] },
  { id: 'one', ar: 'خط واحد', en: 'One stripe', bands: [[.5, .2]] },
  { id: 'two', ar: 'خطين', en: 'Two stripes', bands: [[.34, .13], [.66, .13]] },
  { id: 'three', ar: 'عريض وخطين', en: 'Wide and two thin', bands: [[.5, .24], [.24, .07], [.76, .07]] },
]

// Ready colour sets. accent is the second colour of the lettering.
export const PRESETS = [
  { ar: 'كحلي وكريمي', en: 'Navy and cream', body: 'navy', sleeves: 'cream', rib: 'navy', ribStyle: 'two', stripe: 'cream', snaps: 'cream', accent: 'coral' },
  { ar: 'أسود وأبيض', en: 'Black and white', body: 'black', sleeves: 'white', rib: 'black', ribStyle: 'two', stripe: 'white', snaps: 'white', accent: 'red' },
  { ar: 'عنابي وكريمي', en: 'Burgundy and cream', body: 'burgundy', sleeves: 'cream', rib: 'burgundy', ribStyle: 'three', stripe: 'cream', snaps: 'cream', accent: 'mustard' },
  { ar: 'أخضر وكريمي', en: 'Green and cream', body: 'forest', sleeves: 'cream', rib: 'forest', ribStyle: 'two', stripe: 'mustard', snaps: 'mustard', accent: 'mustard' },
  { ar: 'أزرق وأبيض', en: 'Blue and white', body: 'royal', sleeves: 'white', rib: 'royal', ribStyle: 'two', stripe: 'white', snaps: 'white', accent: 'mustard' },
  { ar: 'أسود كامل', en: 'All black', body: 'black', sleeves: 'black', rib: 'black', ribStyle: 'one', stripe: 'white', snaps: 'black', accent: 'gray' },
  { ar: 'أحمر وأبيض', en: 'Red and white', body: 'red', sleeves: 'white', rib: 'black', ribStyle: 'two', stripe: 'white', snaps: 'white', accent: 'black' },
  { ar: 'كريمي وبني', en: 'Cream and brown', body: 'cream', sleeves: 'brown', rib: 'brown', ribStyle: 'two', stripe: 'cream', snaps: 'brown', accent: 'mustard' },
  { ar: 'سماوي وأبيض', en: 'Sky and white', body: 'sky', sleeves: 'white', rib: 'navy', ribStyle: 'two', stripe: 'white', snaps: 'navy', accent: 'navy' },
  { ar: 'وردي وأبيض', en: 'Pink and white', body: 'pink', sleeves: 'white', rib: 'burgundy', ribStyle: 'one', stripe: 'white', snaps: 'white', accent: 'burgundy' },
  { ar: 'بنفسجي وأبيض', en: 'Purple and white', body: 'purple', sleeves: 'white', rib: 'purple', ribStyle: 'two', stripe: 'white', snaps: 'white', accent: 'mustard' },
  { ar: 'فحمي ورمادي', en: 'Charcoal and gray', body: 'charcoal', sleeves: 'gray', rib: 'charcoal', ribStyle: 'two', stripe: 'gray', snaps: 'charcoal', accent: 'coral' },
]

// Positions are centimetres on the flat pattern piece: x from its centre line, y down from the neck / sleeve top.
// Left and right are the wearer's.
export const ZONES = [
  { id: 'chestR', panel: 'front', at: [-14, -21], size: 9, max: 15, view: 'front', ar: 'الصدر يمين', en: 'Right chest', group: 'front' },
  { id: 'chestL', panel: 'front', at: [14, -21], size: 9, max: 15, view: 'front', ar: 'الصدر يسار', en: 'Left chest', group: 'front' },
  { id: 'sleeveR1', panel: 'sleeve+', at: [0, -5], size: 9, max: 15, view: 'right', ar: 'الكم اليمين، فوق', en: 'Right sleeve, top', group: 'right' },
  { id: 'sleeveR2', panel: 'sleeve+', at: [0, -18], size: 9, max: 14, view: 'right', ar: 'الكم اليمين، وسط', en: 'Right sleeve, middle', group: 'right' },
  { id: 'sleeveR3', panel: 'sleeve+', at: [0, -31], size: 8, max: 13, view: 'right', ar: 'الكم اليمين، تحت', en: 'Right sleeve, lower', group: 'right' },
  { id: 'sleeveL1', panel: 'sleeve-', at: [0, -5], size: 9, max: 15, view: 'left', ar: 'الكم اليسار، فوق', en: 'Left sleeve, top', group: 'left' },
  { id: 'sleeveL2', panel: 'sleeve-', at: [0, -18], size: 9, max: 14, view: 'left', ar: 'الكم اليسار، وسط', en: 'Left sleeve, middle', group: 'left' },
  { id: 'sleeveL3', panel: 'sleeve-', at: [0, -31], size: 8, max: 13, view: 'left', ar: 'الكم اليسار، تحت', en: 'Left sleeve, lower', group: 'left' },
  { id: 'back', panel: 'back', at: [0, -30], size: 21, max: 34, view: 'back', ar: 'تصميم الظهر', en: 'Back design', group: 'back' },
]
export const TEXT_ZONES = [
  { id: 'name', panel: 'back', at: [0, -13], size: 30, max: 40, view: 'back', ar: 'الاسم الخلفي', en: 'Back name', text: true },
  { id: 'line', panel: 'back', at: [0, -46.5], size: 26, max: 40, view: 'back', ar: 'السطر السفلي', en: 'Lower line', text: true },
]
// The customer's own texts: up to four, each free to move over the whole jacket. The id says which text and which part it is on now.
const PART = [['B', 'back', [0, -13], 'back', 28, 40, 'الظهر', 'Back'], ['L', 'front', [14, -21], 'front', 15, 26, 'الصدر يسار', 'Left chest'], ['R', 'front', [-14, -21], 'front', 15, 26, 'الصدر يمين', 'Right chest'], ['r', 'sleeve+', [0, -12], 'right', 17, 28, 'الكم اليمين', 'Right sleeve'], ['l', 'sleeve-', [0, -12], 'left', 17, 28, 'الكم اليسار', 'Left sleeve']]
export const TEXTS = [1, 2, 3, 4]
export const FREE_ZONES = TEXTS.flatMap(n => PART.map(([part, panel, at, view, size, max, ar, en]) => ({ id: `text${n}${part}`, free: n, part, panel, at, size, max, view, ar: `نص، ${ar}`, en: `Text, ${en.toLowerCase()}`, place: { ar, en } })))
export const partAt = (n, panel, x) => FREE_ZONES.find(z => z.free === n && z.panel === panel && (panel !== 'front' || z.at[0] * x >= 0))
export const ALL_ZONES = [...ZONES, ...TEXT_ZONES, ...FREE_ZONES]
export const zone = id => ALL_ZONES.find(z => z.id === id)
// Keep the patch's centre on its own side of the pattern piece, and the whole patch (w by h cm) off the pocket, which cannot be stitched over.
const POCKET = { x: 11.5, y: -33 }
export function limit(z, dx, dy, w = 0, h = 0) {
  const box = z.panel === 'front' ? [[z.at[0] < 0 ? -22 : 7, z.at[0] < 0 ? -7 : 22], [-46, -11]] : z.panel === 'back' ? [[-16, 16], [-50, -8]] : [[-9, 9], [-41, 0]]
  const keep = (v, [a, b]) => Math.min(b, Math.max(a, v)); let x = keep(z.at[0] + dx, box[0]), y = keep(z.at[1] + dy, box[1])
  if (z.panel === 'front' && Math.abs(x) + w / 2 > POCKET.x && y - h / 2 < POCKET.y) {
    const up = Math.min(-11, POCKET.y + h / 2), inward = POCKET.x - w / 2
    if (inward >= 7 && Math.abs(x) - inward < up - y) x = Math.sign(z.at[0]) * inward; else y = up
  }
  const r = v => Math.round(v * 10) / 10; return { dx: r(x - z.at[0]), dy: r(y - z.at[1]) }
}
export const GROUPS = [['front', 'الأمام', 'Front'], ['right', 'الكم اليمين', 'Right sleeve'], ['left', 'الكم اليسار', 'Left sleeve'], ['back', 'الظهر', 'Back']]

export const FONTS = [
  { id: 'graduate', ar: 'جامعي', en: 'College', family: '"Graduate","Cairo"', weight: 400, arWeight: 900 },
  { id: 'block', ar: 'عريض', en: 'Block', family: '"Alfa Slab One","Lalezar"', weight: 400 },
  { id: 'serif', ar: 'كلاسيك', en: 'Classic', family: '"Playfair Display","Amiri"', weight: 900, arWeight: 700 },
  { id: 'script', ar: 'خط يد', en: 'Script', family: '"Yellowtail","Aref Ruqaa"', weight: 400, arWeight: 700 },
]

export const FINISHES = [['chenille', 'شنيل', 'Chenille'], ['embroidery', 'تطريز', 'Embroidery']]
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL']

const svg = (body, w = 100, h = 100) => (a, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 6}" height="${h * 6}">${body.replaceAll('A', a).replaceAll('B', b)}</svg>`
// Ready-made shapes. "A" is the main colour and "B" the detail colour.
const SHAPES = [
  { id: 'star', ar: 'نجمة', en: 'Star', svg: svg('<path fill="A" d="m50 4 14 29 32 5-23 23 5 33-28-15-28 15 5-33L4 38l32-5z"/><path fill="B" d="m50 24 8 17 18 3-13 13 3 18-16-8-16 8 3-18-13-13 18-3z"/>') },
  { id: 'cap', ar: 'قبعة التخرج', en: 'Graduation cap', svg: svg('<path fill="A" d="M50 16 2 38l48 22 48-22z"/><path fill="A" d="M22 52v19c0 8 14 14 28 14s28-6 28-14V52L50 65z"/><path fill="none" stroke="B" stroke-width="4.5" stroke-linecap="round" d="M50 38l37 10v22"/><circle cx="50" cy="38" r="5" fill="B"/><path fill="B" d="M81 68h12l3 19H78z"/>') },
  { id: 'crown', ar: 'تاج', en: 'Crown', svg: svg('<path fill="A" d="M8 28l20 20 22-34 22 34 20-20-9 47H17z"/><path fill="B" d="M17 80h66v9H17z"/><circle cx="8" cy="25" r="6" fill="B"/><circle cx="92" cy="25" r="6" fill="B"/><circle cx="50" cy="12" r="7" fill="B"/><path fill="B" d="m50 48 8 11-8 11-8-11z"/>') },
  { id: 'bolt', ar: 'برق', en: 'Bolt', svg: svg('<path fill="A" d="M62 2 16 56h26L30 98l54-60H55z"/><path fill="B" d="M52 24 33 48h20l-8 24 22-26H46z"/>') },
  { id: 'laurel', ar: 'إكليل', en: 'Laurel', svg: () => '' },
  { id: 'heart', ar: 'قلب', en: 'Heart', svg: svg('<path fill="A" d="M50 92 11 52C-4 34 6 9 28 9c10 0 18 6 22 14C54 15 62 9 72 9c22 0 32 25 17 43z"/><path fill="B" d="M28 20c-9 0-15 8-13 17 1 3 7 2 7-1 0-5 3-8 7-9 5-1 4-7-1-7z"/>') },
  { id: 'smile', ar: 'وجه مبتسم', en: 'Smiley', svg: svg('<circle cx="50" cy="50" r="46" fill="A"/><ellipse cx="35" cy="40" rx="6" ry="10" fill="B"/><ellipse cx="65" cy="40" rx="6" ry="10" fill="B"/><path fill="none" stroke="B" stroke-width="7" stroke-linecap="round" d="M24 60c8 22 44 22 52 0"/>') },
  { id: 'ball', ar: 'كرة', en: 'Football', svg: svg('<circle cx="50" cy="50" r="46" fill="A"/><path fill="B" d="m50 32 17 12-6 20H39l-6-20zM50 4c8 0 16 2 22 6L50 23 28 10c6-4 14-6 22-6zM5 44l17-4 8-24c-14 8-24 18-25 28zm90 0-17-4-8-24c14 8 24 18 25 28zM20 84l6-19-20-8c2 11 6 20 14 27zm60 0-6-19 20-8c-2 11-6 20-14 27zM38 77h24l7 16c-12 5-26 5-38 0z"/>') },
]
SHAPES.find(l => l.id === 'laurel').svg = (a, b) => {
  const leaf = [...Array(6)].map((_, i) => {
    const t = (203 - i * 21) * Math.PI / 180, x = 50 + 38 * Math.cos(t), y = 50 - 38 * Math.sin(t), r = -t * 180 / Math.PI - 90
    return `<ellipse rx="5" ry="11.5" fill="${i % 2 ? b : a}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(r + 28).toFixed(0)}) translate(0 2)"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="600" height="600"><g transform="rotate(-8 50 50)">${leaf}</g><g transform="translate(100 0) scale(-1 1) rotate(-8 50 50)">${leaf}</g><path fill="${a}" d="m50 30 6 12 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z"/></svg>`
}

const item = (o) => ({ dx: 0, dy: 0, rot: 0, finish: 'chenille', backing: null, ...o })
export const LIBRARY = [...STICKERS, ...SHAPES]
// Uploaded designs land on the first free position in this order.
export const FILL = ['chestL', 'back', 'sleeveL1', 'sleeveR1', 'chestR', 'sleeveL2', 'sleeveR2', 'sleeveL3', 'sleeveR3']
export const blankItem = item
export const colorName = (id, t) => id ? t(color(id).ar, color(id).en) : t('بدون', 'None')
// Page colour behind the jacket while designing: a step away from the cloth, never a colour that competes with it.
export const ground = id => ['white', 'cream', 'gray', 'sky', 'beige', 'pink'].includes(id) ? '#aebaca' : '#e3e7ec'
