// Rules shared by the organiser's page, the members' page and the order text.
import { withInitials } from './backs.js'
import { SIZES, zone } from './catalog.js'

export const DEFAULT_ALLOW = { name: true, patch: null }
const CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'
export const randomId = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => CHARS[b % CHARS.length]).join('')

// One member's jacket: the shared design with their own name and, if allowed, their own patch.
export function memberDesign(design, allow, member) {
  const items = { ...design.items }
  if (allow?.name && member) {
    const text = (member.name || '').trim()
    if (text && items.name) items.name = { ...items.name, text, sample: false }; else if (!text) delete items.name
    Object.assign(items, withInitials(items, text))
  }
  if (allow?.patch && zone(allow.patch)) { if (member?.patch) items[allow.patch] = member.patch }
  return { ...design, items }
}

export function sizeTotals(members) {
  const n = new Map(); for (const m of members) n.set(m.size, (n.get(m.size) || 0) + 1)
  return [...n].sort((a, b) => SIZES.indexOf(a[0]) - SIZES.indexOf(b[0]))
}

// Spreadsheet text. A leading = + - @ would run as a formula in Excel, so it is quoted.
const cell = v => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); return /^[=+\-@]/.test(s) ? "'" + s : s }
export function membersTable(members, ar, sep = '\t') {
  const head = ar ? ['#', 'الشخص', 'الاسم على الظهر', 'المقاس', 'الهاتف', 'ملاحظات'] : ['#', 'Person', 'Back name', 'Size', 'Phone', 'Notes']
  const rows = members.map((m, i) => [i + 1, m.person, m.name, m.size, m.phone, m.notes].map(cell))
  return [head, ...rows].map(r => r.map(c => sep === ',' ? `"${String(c).replaceAll('"', '""')}"` : c).join(sep)).join('\n')
}

// Links live in the hash so the page needs no server routes: #g-<code> to join, #m-<code>-<key> to manage.
export function parseRoute(hash) {
  const join = /^#g-([a-z0-9]{8,20})$/.exec(hash), manage = /^#m-([a-z0-9]{8,20})-([a-z0-9]{20,40})$/.exec(hash)
  return join ? { screen: 'join', code: join[1] } : manage ? { screen: 'manage', code: manage[1], key: manage[2] } : { screen: 'home' }
}
export const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-') }
export const isClosed = o => !!o.closed || !!(o.info?.deadline && o.info.deadline < today())

export const problem = (e, t) => ({
  closed: t('التسجيل مقفل. كلّم مسؤول المجموعة.', 'Sign-up is closed. Contact the organiser.'), full: t('المجموعة اكتملت.', 'The group is full.'), not_found: t('الرابط غير صحيح أو انحذف الطلب.', 'This link is wrong or the order was removed.'),
  too_large: t('الصور كبيرة. احذف بعضها وجرّب مرة ثانية.', 'The pictures are too large. Remove some and try again.'), denied: t('ما تقدر تعدّل هذا الطلب من هذا الجهاز.', 'This order cannot be changed from this device.'),
}[e?.code] || t('ما قدرنا نوصل للنظام. تأكد من الإنترنت وجرّب مرة ثانية.', 'We could not reach the system. Check your connection and try again.'))
