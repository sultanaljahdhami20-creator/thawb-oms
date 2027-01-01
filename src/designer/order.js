import { ALL_ZONES, FINISHES, FONTS, LIBRARY, RIBS, SAMPLE, color } from './catalog'

const KEY = 'thawb-designer-v1'
const pick = (list, id, ar) => { const x = list.find(i => i.id === id); return x ? x[ar ? 'ar' : 'en'] : '' }

export function loadDraft() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.items && d.body) return { ...SAMPLE, ...d } } catch { /* storage may be blocked */ }
  return null
}
export function saveDraft(design) { try { localStorage.setItem(KEY, JSON.stringify(design)) } catch { /* full or blocked: the design still works */ } }

export const isFilled = item => !!item && (item.kind === 'image' ? !!item.src : item.kind === 'library' || !!item.text?.trim())

export function describeItem(item, ar, real) {
  const what = item.kind === 'image' ? (ar ? 'صورة العميل' : 'Customer image') : item.kind === 'library' ? (item.lib === 'mark' ? (ar ? 'شعار ثوب' : 'THAWB mark') : pick(LIBRARY, item.lib, ar)) : `"${item.text.trim()}"`
  const bits = [what, FINISHES.find(f => f[0] === item.finish)[ar ? 1 : 2]]
  if (item.kind === 'text' || item.kind === 'letter') bits.push((ar ? 'خط ' : '') + pick(FONTS, item.font, ar) + (ar ? '' : ' font'))
  if (item.kind !== 'image') bits.push(color(item.main)[ar ? 'ar' : 'en'] + (item.kind === 'library' && item.lib !== 'mark' ? ' + ' + color(item.detail)[ar ? 'ar' : 'en'] : ''))
  if (item.backing) bits.push((ar ? 'حافة ' : 'border ') + color(item.backing)[ar ? 'ar' : 'en'])
  if (real) bits.push(`${real[0]} × ${real[1]} ${ar ? 'سم' : 'cm'}`)
  if (item.rot) bits.push((ar ? 'ميلان ' : 'rotated ') + item.rot + '°')
  return bits.join(ar ? '، ' : ', ')
}

export function summary(d, ar, sizes = {}) {
  const c = id => color(id)[ar ? 'ar' : 'en'], rows = []
  rows.push([ar ? 'القماش' : 'Fabric', ar ? 'قطن' : 'Cotton'], [ar ? 'لون الجاكيت' : 'Jacket', c(d.body)], [ar ? 'لون الأكمام' : 'Sleeves', c(d.sleeves)],
    [ar ? 'الريب' : 'Ribbing', `${c(d.rib)}${ar ? '، ' : ', '}${pick(RIBS, d.ribStyle, ar)}${d.ribStyle === 'plain' ? '' : ` (${c(d.stripe)})`}`], [ar ? 'الكباسات' : 'Snaps', c(d.snaps)])
  for (const z of ALL_ZONES) if (isFilled(d.items[z.id])) rows.push([z[ar ? 'ar' : 'en'], describeItem(d.items[z.id], ar, sizes[z.id])])
  rows.push([ar ? 'المقاس' : 'Size', d.size || (ar ? 'لم يُحدد' : 'Not chosen')], [ar ? 'العدد' : 'Quantity', String(d.quantity)])
  if (d.customer.trim()) rows.push([ar ? 'الاسم' : 'Name', d.customer.trim()])
  if (d.phone.trim()) rows.push([ar ? 'الهاتف' : 'Phone', d.phone.trim()])
  if (d.area.trim()) rows.push([ar ? 'منطقة التوصيل' : 'Delivery area', d.area.trim()])
  if (d.notes.trim()) rows.push([ar ? 'ملاحظات' : 'Notes', d.notes.trim()])
  return rows
}
export const summaryText = (d, ar, sizes) => [(ar ? 'طلب سينيور جاكيت' : 'Senior jacket order'), ...summary(d, ar, sizes).map(([k, v]) => `${k}: ${v}`)].join('\n')

export function missing(d, ar) {
  const m = []
  if (!d.size) m.push(ar ? 'المقاس' : 'size')
  if (!d.customer.trim()) m.push(ar ? 'اسمك' : 'your name')
  if (d.phone.replace(/\D/g, '').length < 8) m.push(ar ? 'رقم الهاتف' : 'phone number')
  return m
}
