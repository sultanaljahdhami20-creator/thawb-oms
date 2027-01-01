// The order as text, for WhatsApp and for the review list.
import { LETTERS, back } from './backs.js'
import { ALL_ZONES, FINISHES, FONTS, LIBRARY, RIBS, WHATSAPP_NUMBER, color } from './catalog.js'

const pick = (list, id, ar) => { const x = list.find(i => i.id === id); return x ? x[ar ? 'ar' : 'en'] : '' }
export const isFilled = item => !!item && (item.kind === 'image' ? !!item.src : item.kind === 'library' || (item.kind === 'back' && item.art !== 'mono') || !!item.text?.trim())

function artName(item, ar) {
  if (item.art === 'mono') return (ar ? 'حروف الاسم ' : 'Initials ') + `"${item.text}"` + ` (${LETTERS.find(l => l[0] === item.font)[ar ? 1 : 2]})`
  const b = back(item.art); return b.no ? `${ar ? 'تصميم رقم' : 'Design no.'} ${b.no} (${b[ar ? 'ar' : 'en']})` : b[ar ? 'ar' : 'en']
}
export function describeItem(item, ar, real) {
  const what = item.kind === 'image' ? (item.name || (ar ? 'صورة العميل' : 'Customer image')) : item.kind === 'back' ? artName(item, ar) : item.kind === 'library' ? (item.lib === 'mark' ? (ar ? 'شعار ثوب' : 'THAWB mark') : pick(LIBRARY, item.lib, ar)) : `"${item.text.trim()}"`
  const bits = [what, FINISHES.find(f => f[0] === item.finish)[ar ? 1 : 2]]
  if (item.kind === 'text' || item.kind === 'letter') bits.push((ar ? 'خط ' : '') + pick(FONTS, item.font, ar) + (ar ? '' : ' font'))
  if (item.kind !== 'image' && !LIBRARY.find(l => l.id === item.lib)?.own && !(item.kind === 'back' && item.art !== 'mono')) bits.push(color(item.main)[ar ? 'ar' : 'en'] + ((item.kind === 'library' && item.lib !== 'mark') || item.kind === 'back' ? ' + ' + color(item.detail)[ar ? 'ar' : 'en'] : ''))
  if (item.backing) bits.push((ar ? 'حافة ' : 'border ') + color(item.backing)[ar ? 'ar' : 'en'])
  if (real) bits.push(`${real[0]} × ${real[1]} ${ar ? 'سم' : 'cm'}`)
  if (item.rot) bits.push((ar ? 'ميلان ' : 'rotated ') + item.rot + '°')
  return bits.join(ar ? '، ' : ', ')
}

export function designRows(d, ar, sizes = {}) {
  const c = id => color(id)[ar ? 'ar' : 'en'], rows = [[ar ? 'القماش' : 'Fabric', ar ? 'قطن' : 'Cotton'], [ar ? 'الجاكيت' : 'Jacket', c(d.body)], [ar ? 'الأكمام' : 'Sleeves', c(d.sleeves)],
    [ar ? 'الريب' : 'Ribbing', `${c(d.rib)}${ar ? '، ' : ', '}${pick(RIBS, d.ribStyle, ar)}${d.ribStyle === 'plain' ? '' : ` (${c(d.stripe)})`}`], [ar ? 'الكباسات' : 'Snaps', c(d.snaps)]]
  for (const z of ALL_ZONES) if (isFilled(d.items[z.id])) rows.push([z[ar ? 'ar' : 'en'], describeItem(d.items[z.id], ar, sizes[z.id])])
  return rows
}
export const asText = (title, rows) => [title, ...rows.filter(r => r[1]).map(([k, v]) => `${k}: ${v}`)].join('\n')

const KEY = 'thawb-designer-v2'
export const loadDraft = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return d?.design?.items && d.design.body ? d : null } catch { return null } }
export const saveDraft = draft => { try { localStorage.setItem(KEY, JSON.stringify(draft)) } catch { /* full or blocked: the design still works */ } }
const LINKS = 'thawb-designer-links'
export const savedLinks = () => { try { return JSON.parse(localStorage.getItem(LINKS)) || {} } catch { return {} } }
export const saveLink = (id, value) => { try { localStorage.setItem(LINKS, JSON.stringify({ ...savedLinks(), [id]: value })) } catch { /* the link itself still works */ } }
export const wa = (text, number = WHATSAPP_NUMBER) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`
