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

export const PRESETS = [
  { ar: 'كحلي وكريمي', en: 'Navy and cream', body: 'navy', sleeves: 'cream', rib: 'navy', ribStyle: 'two', stripe: 'cream', snaps: 'cream' },
  { ar: 'أسود وأبيض', en: 'Black and white', body: 'black', sleeves: 'white', rib: 'black', ribStyle: 'two', stripe: 'white', snaps: 'white' },
  { ar: 'عنابي وكريمي', en: 'Burgundy and cream', body: 'burgundy', sleeves: 'cream', rib: 'burgundy', ribStyle: 'three', stripe: 'cream', snaps: 'burgundy' },
  { ar: 'أخضر وكريمي', en: 'Green and cream', body: 'forest', sleeves: 'cream', rib: 'forest', ribStyle: 'one', stripe: 'mustard', snaps: 'cream' },
  { ar: 'ملكي وأبيض', en: 'Royal and white', body: 'royal', sleeves: 'white', rib: 'royal', ribStyle: 'two', stripe: 'white', snaps: 'white' },
  { ar: 'أسود كامل', en: 'All black', body: 'black', sleeves: 'black', rib: 'black', ribStyle: 'plain', stripe: 'white', snaps: 'black' },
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
export const ALL_ZONES = [...ZONES, ...TEXT_ZONES]
export const zone = id => ALL_ZONES.find(z => z.id === id)
// Keep the patch's centre on its own side of the pattern piece.
export function limit(z, dx, dy) {
  const box = z.panel === 'front' ? [[z.at[0] < 0 ? -22 : 7, z.at[0] < 0 ? -7 : 22], [-46, -11]] : z.panel === 'back' ? [[-16, 16], [-50, -8]] : [[-9, 9], [-41, 0]]
  const move = (at, d, [a, b]) => Math.round((Math.min(b, Math.max(a, at + d)) - at) * 10) / 10
  return { dx: move(z.at[0], dx, box[0]), dy: move(z.at[1], dy, box[1]) }
}
export const GROUPS = [['front', 'الأمام', 'Front'], ['right', 'الكم اليمين', 'Right sleeve'], ['left', 'الكم اليسار', 'Left sleeve'], ['back', 'الظهر', 'Back']]

export const FONTS = [
  { id: 'graduate', ar: 'جامعي', en: 'College', family: '"Graduate","Cairo"', weight: 400, arWeight: 900 },
  { id: 'block', ar: 'عريض', en: 'Block', family: '"Alfa Slab One","Lalezar"', weight: 400 },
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
const lib = (id, size, o) => item({ kind: 'library', lib: id, main: 'coral', detail: 'cream', finish: 'embroidery', size, ...o }), x = (id, size, o) => lib('x-' + id, size, { backing: 'cream', ...o })
const letter = (text, size, main, backing, o) => item({ kind: 'letter', text, font: 'graduate', main, backing, size, ...o })
const words = (text, main, backing, o) => item({ kind: 'text', text, font: 'graduate', main, backing, arch: 40, size: 34, ...o })
// The jackets that take turns on the first screen. field: page colour, word: the big lettering behind, view: the side shown.
export const LOOKS = [
  { field: '#e05e5c', word: 'SENIORS', view: 'hero', body: 'navy', sleeves: 'cream', rib: 'navy', ribStyle: 'two', stripe: 'cream', snaps: 'cream', items: {
    chestL: letter('S', 13, 'cream', 'coral'), chestR: x('tiger', 10), sleeveR1: letter('27', 12, 'coral', 'navy'), sleeveR2: x('rocket', 11, { backing: null }), sleeveR3: x('ball', 9), sleeveL1: x('crescent', 11), sleeveL2: x('flame', 10),
    back: x('tiger', 21, { dy: -1.5 }), name: words('SENIORS', 'cream', 'coral'), line: words('CLASS OF 2027', 'coral', 'cream', { arch: 0, size: 32 }) } },
  { field: '#c47d14', word: 'عُمان', view: 'heroBack', body: 'forest', sleeves: 'cream', rib: 'forest', ribStyle: 'three', stripe: 'mustard', snaps: 'mustard', items: {
    chestL: x('khanjar', 11), chestR: letter('27', 11, 'mustard', 'cream'), sleeveL1: x('palm', 12), sleeveL2: x('karak', 11), sleeveR1: x('palm', 12), sleeveR2: x('karak', 11), sleeveR3: x('crescent', 9),
    back: x('falcon', 21, { dy: -1.5 }), name: words('عُمان', 'cream', 'mustard', { font: 'block', arch: 20, size: 32 }), line: words('SENIORS 27', 'mustard', 'cream', { arch: 0, size: 28 }) } },
  { field: '#3574b0', word: 'GAME ON', view: 'heroRight', body: 'black', sleeves: 'white', rib: 'black', ribStyle: 'two', stripe: 'coral', snaps: 'coral', items: {
    chestL: x('flame', 12), chestR: letter('27', 11, 'coral', 'white'), sleeveL1: x('eight', 11), sleeveL2: x('game', 12), sleeveL3: x('trophy', 9), sleeveR1: x('game', 12), sleeveR2: lib('bolt', 10, { main: 'mustard', detail: 'white', backing: 'black' }),
    back: x('flame', 21, { dy: -1.5 }), name: words('GAME ON', 'coral', 'white'), line: words('SINCE 2027', 'white', 'coral', { arch: 0, size: 28 }) } },
  { field: '#202f4d', word: 'دفعة ٢٧', view: 'heroBack', body: 'coral', sleeves: 'cream', rib: 'navy', ribStyle: 'two', stripe: 'cream', snaps: 'navy', items: {
    chestL: x('flower', 12), chestR: x('bear', 11), sleeveL1: x('rose', 12), sleeveL2: x('planet', 11), sleeveR1: x('cap', 12), sleeveR2: x('rose', 11), sleeveR3: x('flower', 9),
    back: x('bear', 21, { dy: -1.5 }), name: words('دفعة ٢٧', 'cream', 'navy', { font: 'block', arch: 30, size: 33 }), line: words('BE DISTINCT', 'navy', 'cream', { arch: 0, size: 30 }) } },
]
// Where a customer starts: a finished colourway with every position free.
export const START = { ...PRESETS[0], items: {} }
// Uploaded designs land on the first free position in this order.
export const FILL = ['chestL', 'back', 'sleeveL1', 'sleeveR1', 'chestR', 'sleeveL2', 'sleeveR2', 'sleeveL3', 'sleeveR3']
export const textStyle = (id, text = '') => item({ kind: 'text', text, font: 'graduate', main: 'cream', backing: id === 'name' ? 'coral' : null, finish: id === 'name' ? 'chenille' : 'embroidery', arch: id === 'name' ? 40 : 0, size: id === 'name' ? 31 : 26 })
export const blankItem = item
export const colorName = (id, t) => id ? t(color(id).ar, color(id).en) : t('بدون', 'None')
// A random jacket whose colours always belong together.
const PAIRS = [['navy', 'cream', 'coral'], ['black', 'white', 'red'], ['forest', 'cream', 'mustard'], ['burgundy', 'beige', 'cream'], ['royal', 'white', 'mustard'], ['teal', 'cream', 'orange'], ['purple', 'white', 'pink'], ['coral', 'cream', 'navy'], ['mustard', 'navy', 'cream'], ['sky', 'white', 'navy'], ['olive', 'cream', 'orange'], ['charcoal', 'sky', 'white'], ['pink', 'white', 'burgundy'], ['brown', 'beige', 'cream'], ['red', 'black', 'white']]
export function surprise(now) {
  const any = l => l[Math.floor(Math.random() * l.length)], [body, sleeves, stripe] = any(PAIRS.filter(p => p[0] !== now))
  return { body, sleeves, stripe, rib: Math.random() < .75 ? body : stripe === 'white' || stripe === 'cream' ? body : sleeves, ribStyle: any(['one', 'two', 'three']), snaps: any([sleeves, stripe]) }
}

// Page colour that makes a jacket stand out.
const GROUND = { navy: '#f5b3aa', royal: '#f7c98b', sky: '#f5b3aa', teal: '#f7cfa0', black: '#f2c45c', charcoal: '#f2c45c', gray: '#f5b3aa', white: '#8fc1e6', cream: '#8fc1e6', beige: '#9ccbe0', burgundy: '#f6cf9b', red: '#9fcdec', coral: '#9fcdec', pink: '#a9d3c4', purple: '#f5cb66', mustard: '#9ccbea', orange: '#a5d2ea', brown: '#f3c98f', forest: '#f6c08f', olive: '#f4c9a0' }
export const ground = id => GROUND[id] || '#f5b3aa'
