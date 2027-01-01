// Where orders are kept. The site uses Supabase (migration 20270102090000_designer_orders).
// A preview build (VITE_DESIGNER_PREVIEW=1) keeps them with the preview page instead.
import { isClosed } from './group.js'

const fail = code => Object.assign(new Error(code), { code })

function supabaseStore(client) {
  const call = async (name, args) => {
    const { data, error } = await client.rpc('designer_' + name, args)
    if (error) throw fail(['closed', 'full', 'denied', 'not_found', 'too_large', 'incomplete'].find(c => error.message?.includes(c)) || 'offline')
    return data
  }
  return {
    create: (code, key, o) => call('create', { p_code: code, p_key: key, p_kind: o.kind, p_title: o.title, p_info: o.info, p_design: o.design }),
    open: async code => { const o = await call('open', { p_code: code }); if (!o) throw fail('not_found'); return o },
    join: (code, id, key, member) => call('join', { p_code: code, p_id: id, p_key: key, p_member: member }),
    manage: async (code, key) => { const o = await call('manage', { p_code: code, p_key: key }); if (!o) throw fail('not_found'); return o },
    update: (code, key, patch) => call('update', { p_code: code, p_key: key, p_patch: patch }),
    remove: (code, key, id) => call('remove', { p_code: code, p_key: key, p_id: id }),
  }
}

// --- preview: small documents, with every picture in a document of its own ----
export const memoryDocs = (box = new Map()) => ({
  get: async p => box.has(p) ? structuredClone(box.get(p)) : null, set: async (p, v) => { box.set(p, structuredClone(v)) }, del: async p => { box.delete(p) },
  list: async c => [...box].filter(([k]) => k.startsWith(c + '/') && !k.slice(c.length + 1).includes('/')).map(([, v]) => structuredClone(v)),
})
const PRE = 'thawb-preview/'
const browserDocs = () => ({
  get: async p => JSON.parse(localStorage.getItem(PRE + p)), set: async (p, v) => localStorage.setItem(PRE + p, JSON.stringify(v)), del: async p => localStorage.removeItem(PRE + p),
  list: async c => Object.keys(localStorage).filter(k => k.startsWith(PRE + c + '/') && !k.slice(PRE.length + c.length + 1).includes('/')).map(k => JSON.parse(localStorage.getItem(k))),
})
const claudeDocs = db => ({
  get: async p => { const s = await db.doc(p).get(); return s.exists ? structuredClone(s.data()) : null }, set: (p, v) => db.doc(p).set(v), del: p => db.doc(p).delete(),
  list: async c => (await db.collection(c).limit(1000).get()).docs.map(d => structuredClone(d.data())),
})

export function documentStore(docs, shrink = async s => s) {
  const pack = async (value, code) => {
    if (typeof value === 'string' && value.startsWith('data:')) {
      const data = await shrink(value), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data)))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('')
      await docs.set(`pictures/${code}-${h}`, { data }); return 'picture:' + code + '-' + h
    }
    if (Array.isArray(value)) return Promise.all(value.map(v => pack(v, code)))
    if (value && typeof value === 'object') return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await pack(v, code)])))
    return value
  }
  const unpack = async value => {
    if (typeof value === 'string' && value.startsWith('picture:')) return (await docs.get('pictures/' + value.slice(8)))?.data || ''
    if (Array.isArray(value)) return Promise.all(value.map(unpack))
    if (value && typeof value === 'object') return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await unpack(v)])))
    return value
  }
  const find = async code => { const o = await docs.get('orders/' + code); if (!o) throw fail('not_found'); return o }
  const mine = async (code, key) => { const o = await find(code); if (o.key !== key) throw fail('not_found'); return o }
  const noKey = o => { const c = { ...o }; delete c.key; return c }
  const members = code => docs.list(`orders/${code}/members`)
  return {
    create: async (code, key, o) => docs.set('orders/' + code, { ...await pack(o, code), key, closed: false, created: new Date().toISOString() }),
    open: async code => { const o = await unpack(await find(code)), { organizer, deadline, allow } = o.info; return { kind: o.kind, title: o.title, design: o.design, closed: o.closed, info: { organizer, deadline, allow }, count: (await members(code)).length } },
    join: async (code, id, key, member) => {
      if (isClosed(await find(code))) throw fail('closed')
      const path = `orders/${code}/members/${id}`, old = await docs.get(path); if (old && old.key !== key) throw fail('denied')
      await docs.set(path, { ...await pack(member, code), id, key, at: old?.at || new Date().toISOString() })
    },
    manage: async (code, key) => { return { ...await unpack(noKey(await mine(code, key))), members: (await Promise.all((await members(code)).map(m => unpack(noKey(m))))).sort((a, b) => a.at < b.at ? -1 : 1) } },
    update: async (code, key, patch) => docs.set('orders/' + code, { ...await mine(code, key), ...await pack(patch, code) }),
    remove: async (code, key, id) => { await mine(code, key); await docs.del(`orders/${code}/members/${id}`) },
  }
}

export const PREVIEW = import.meta.env?.VITE_DESIGNER_PREVIEW === '1'
let ready
export function getStore() {
  return ready ||= (async () => {
    if (!PREVIEW) return supabaseStore((await import('../supabase.js')).supabase)
    const db = await Promise.race([window.claude?.use?.('db') ?? null, new Promise(r => setTimeout(r, 12000, null))]).catch(() => null)
    const { fitPicture } = await import('./files.js'); return documentStore(db ? claudeDocs(db) : browserDocs(), s => fitPicture(s, 170000))
  })()
}
export const pageUrl = () => (import.meta.env.VITE_DESIGNER_URL || location.href).split('#')[0]
