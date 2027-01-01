import { useEffect, useState } from 'react'
import { Check, Copy, FileArchive, ImageDown, ImageUp, Lock, LockOpen, Pause, Pencil, Play, RefreshCw, Trash2 } from 'lucide-react'
import { blankItem, zone } from './catalog'
import { ACCEPT, readDesign } from './files'
import { isClosed, memberDesign, membersTable, problem, randomId, sizeTotals } from './group'
import { asText, designRows, saveLink, savedLinks, wa } from './order'
import { buildCard, buildPack, fileName, saveFile } from './pack'
import { getStore, pageUrl } from './store'
import { SizePicker } from './tools'
import { Field, Label, UploadButton } from './ui'

export function CopyButton({ text, children, className = 'secondary', t }) {
  const [state, setState] = useState('')
  async function copy() { try { await navigator.clipboard.writeText(text); setState('ok') } catch { setState('no') } setTimeout(() => setState(''), 2200) }
  return <button type="button" className={className} onClick={copy}>{state === 'ok' ? <Check/> : <Copy/>}{state === 'ok' ? t('انتسخ', 'Copied') : state === 'no' ? t('حدّد الرابط وانسخه يدوياً', 'Select the link and copy it') : children}</button>
}

// --- a member opens the shared link ---------------------------------------------
export function JoinPanel({ code, t, ar, show, look }) {
  const mine = savedLinks()[code]
  const [order, setOrder] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(!!mine)
  const [m, setM] = useState(() => ({ person: '', name: '', size: '', phone: '', notes: '', patch: null, ...mine?.member }))
  useEffect(() => { let on = true; getStore().then(s => s.open(code)).then(o => on && setOrder(o)).catch(e => on && setError(e.code || 'offline')); return () => { on = false } }, [code])
  useEffect(() => { if (order) show(memberDesign(order.design, order.info.allow, m)) }, [order, m, show])
  const ready = !!order; useEffect(() => { if (ready) look('back') }, [ready, look])
  if (!order) return error ? <p className="error" role="alert">{problem({ code: error }, t)}</p> : <p className="tip" role="status">{t('نفتح تصميم المجموعة…', 'Opening the group design…')}</p>
  const allow = order.info.allow || {}, closed = isClosed(order), set = p => { setM({ ...m, ...p }); setDone(false) }, place = allow.patch && zone(allow.patch)
  const need = [!m.person.trim() && t('اسمك', 'your name'), allow.name && !m.name.trim() && t('الاسم على الظهر', 'the back name'), !m.size && t('المقاس', 'your size'), m.phone.replace(/\D/g, '').length < 8 && t('الهاتف', 'your phone')].filter(Boolean)
  async function send() {
    setBusy(true); setError('')
    try { const s = await getStore(), id = mine?.id || randomId(12), key = mine?.key || randomId(28); await s.join(code, id, key, m); saveLink(code, { id, key, member: m }); setDone(true); look('back') }
    catch (e) { setError(e.code || 'offline') } setBusy(false)
  }
  async function patch([f]) { setBusy(true); try { const r = await readDesign(f); set({ patch: blankItem({ kind: 'image', src: r.src, name: f.name, cut: r.cut, tolerance: 16, inside: false, size: place.size, finish: 'embroidery', backing: null }) }); look(place.view, place.id) } catch { setError('file') } setBusy(false) }
  if (done) return <div className="success"><i><Check/></i><h1>{t('وصل طلبك', 'You are in')}</h1><p>{t(`هذا جاكيتك ضمن ${order.title}.`, `This is your jacket in ${order.title}.`)}</p>
    <dl><div><dt>{t('الاسم على الظهر', 'Back name')}</dt><dd><bdi>{m.name || '-'}</bdi></dd></div><div><dt>{t('المقاس', 'Size')}</dt><dd>{m.size}</dd></div></dl>
    {!closed && <button type="button" className="secondary" onClick={() => setDone(false)}><Pencil/>{t('عدّل طلبك', 'Change your order')}</button>}</div>
  return <>
    <div className="intro"><h1>{order.title}</h1><p>{order.info.organizer ? t(`صمّمه ${order.info.organizer}. `, `Designed by ${order.info.organizer}. `) : ''}{t('اكتب بياناتك وشوف جاكيتك.', 'Fill in your details and see your jacket.')}{order.info.deadline && !closed ? t(' آخر يوم ', ' Last day ') + order.info.deadline : ''}</p></div>
    {closed ? <p className="error">{problem({ code: 'closed' }, t)}</p> : <>
      {allow.name && <Field id="back-name" label={t('الاسم على الظهر', 'Name on the back')} hint={t('يظهر على الجاكيت وأنت تكتب', 'appears on the jacket as you type')} value={m.name} maxLength={24} dir="auto" onFocus={() => look('back')} onChange={name => set({ name })}/>}
      <SizePicker value={m.size} onChange={size => set({ size })} t={t}/>
      {place && <div className="block"><Label>{t('باتشك الخاص', 'Your own patch')}<small>{t(place.ar, place.en)}</small></Label><UploadButton id="my-patch" className="file-upload" accept={ACCEPT} disabled={busy} onFiles={patch}><ImageUp/><span>{m.patch ? t('غيّر الصورة', 'Replace picture') : t('ارفع صورة', 'Upload a picture')}<small>{t('اختياري', 'Optional')}</small></span></UploadButton>
        {m.patch && <button type="button" className="quiet danger" onClick={() => set({ patch: null })}><Trash2/>{t('احذف باتشي', 'Remove my patch')}</button>}</div>}
      <Field id="person" label={t('اسمك الكامل', 'Your full name')} value={m.person} autoComplete="name" maxLength={80} onChange={person => set({ person })}/>
      <Field id="member-phone" label={t('رقم الهاتف', 'Phone number')} type="tel" dir="ltr" autoComplete="tel" placeholder="+968" maxLength={20} value={m.phone} onChange={phone => set({ phone })}/>
      <Field id="member-notes" label={t('ملاحظة', 'Note')} hint={t('اختياري', 'optional')} value={m.notes} maxLength={300} dir="auto" onChange={notes => set({ notes })}/>
      {error && <p className="error" role="alert">{error === 'file' ? t('ما قدرنا نفتح الصورة.', 'Could not open the picture.') : problem({ code: error }, t)}</p>}
      <button type="button" className="primary" disabled={busy || need.length > 0} onClick={send}>{busy ? t('نرسل…', 'Sending…') : need.length ? t('باقي: ', 'Still needed: ') + need.join(ar ? '، ' : ', ') : mine ? t('احفظ التعديل', 'Save changes') : t('أرسل طلبي', 'Send my order')}</button>
    </>}
  </>
}

// --- the organiser, and the shop, open the private link ----------------------------
export function ManagePanel({ code, secret, t, ar, show, look, edit, sizes, scene }) {
  const [order, setOrder] = useState(null), [error, setError] = useState(''), [open, setOpen] = useState(null), [busy, setBusy] = useState(false), [confirm, setConfirm] = useState(null), [play, setPlay] = useState(false), [making, setMaking] = useState(null)
  const load = async () => { setBusy(true); try { const o = await (await getStore()).manage(code, secret); setOrder(o); setError('') } catch (e) { setError(e.code || 'offline') } setBusy(false) }
  useEffect(() => { let on = true; const go = () => getStore().then(s => s.manage(code, secret)).then(o => { if (on) { setOrder(o); setError('') } }).catch(e => on && setError(e.code || 'offline')); go(); const k = setInterval(() => document.hidden || go(), 25000); return () => { on = false; clearInterval(k) } }, [code, secret])
  const member = order?.members.find(m => m.id === open); useEffect(() => { if (order) show(member ? memberDesign(order.design, order.info.allow, member) : order.design) }, [order, member, show])
  // The fashion show: one turn per person, the name changing while the back is out of sight.
  const ids = order?.members.map(m => m.id).join()
  useEffect(() => {
    if (!play || !ids) return; const list = ids.split(','); let i = 0, k
    const next = () => { scene()?.whirl('back'); const id = list[i++ % list.length]; k = setTimeout(() => setOpen(id), 650) }
    next(); const every = setInterval(next, 3000); return () => { clearInterval(every); clearTimeout(k) }
  }, [play, ids, scene])
  if (!order) return error ? <p className="error" role="alert">{problem({ code: error }, t)}</p> : <p className="tip" role="status">{t('نفتح الطلب…', 'Opening the order…')}</p>
  const act = async (name, ...a) => { setBusy(true); try { await (await getStore())[name](code, secret, ...a); await load() } catch (e) { setError(e.code || 'offline') } setBusy(false) }
  const group = order.kind === 'group', closed = isClosed(order), share = `${pageUrl()}#g-${code}`, manage = `${pageUrl()}#m-${code}-${secret}`, i = order.info, n = order.members.length, totals = sizeTotals(order.members)
  const rows = [[t('الطلب', 'Order'), order.title], [t('المسؤول', 'Contact'), i.organizer], [t('الهاتف', 'Phone'), i.phone], [t('منطقة التوصيل', 'Delivery area'), i.area], [t('ملاحظات', 'Notes'), i.notes]].filter(r => r[1])
  const count = group ? [[t('العدد', 'Jackets'), String(n)], [t('المقاسات', 'Sizes'), totals.map(([s, c]) => `${s}×${c}`).join(ar ? '، ' : ', ')]] : [[t('المقاس', 'Size'), i.size], [t('العدد', 'Quantity'), String(i.quantity || 1)]]
  const message = asText(group ? t('طلب جماعي، سينيور جاكيت', 'Group order, senior jackets') : t('طلب سينيور جاكيت', 'Senior jacket order'), [...rows, ...count, ...designRows(order.design, ar, sizes), [t('كل التفاصيل والصور', 'All details and pictures'), manage]])
  const invite = t(`${order.title}: اكتب اسمك ومقاسك وشوف جاكيتك هنا\n${share}`, `${order.title}: add your name and size and see your jacket here\n${share}`)
  async function make(kind) {
    setPlay(false); setOpen(null); setMaking(kind === 'pack' ? 0 : null); setError(''); setBusy(true)
    try {
      await scene().update(order.design)
      if (kind === 'pack') await saveFile(fileName(order.title, 'zip'), await buildPack(order, { ar, shots: scene().snapshots(['front', 'back', 'right', 'left'], 900, 1000, '#f1f2f4'), onStep: setMaking }))
      else await saveFile(fileName(order.title, 'png'), await buildCard(order, { ar, shots: scene().snapshots(['hero', 'heroBack'], 1080, 1200, null, 'image/png') }))
    } catch (e) { if (e?.code !== 'declined') { console.error(e); setError('file') } } setMaking(null); setBusy(false)
  }
  return <>
    <div className="intro"><h1>{order.title}</h1>{!group && <p>{t('طلبك محفوظ. أرسله لنا عشان نأكده معك.', 'Your order is saved. Send it to us so we can confirm it with you.')}</p>}</div>
    {group && <section className="share"><h2>{closed ? t('التسجيل مقفل', 'Sign-up is closed') : t('أرسل الرابط لمجموعتك', 'Send this link to your group')}</h2>
      {!closed && <><input id="share-link" readOnly dir="ltr" value={share} aria-label={t('رابط المجموعة', 'Group link')} onFocus={e => e.target.select()}/><div className="pair"><a className="primary" href={wa(invite, '')} target="_blank" rel="noreferrer">{t('أرسله واتساب', 'Share on WhatsApp')}</a><CopyButton text={share} t={t}>{t('انسخ الرابط', 'Copy link')}</CopyButton></div></>}</section>}
    {group && <section><div className="head"><h2>{t('سجّلوا', 'Signed up')} <b>{n}</b></h2><button type="button" className="icon" aria-label={t('حدّث القائمة', 'Refresh list')} title={t('حدّث القائمة', 'Refresh list')} disabled={busy} onClick={load}><RefreshCw/></button></div>
      {n ? <><button type="button" className="show" aria-pressed={play} onClick={() => setPlay(!play)}>{play ? <Pause/> : <Play/>}{play ? t('وقّف العرض', 'Stop') : t('شوف جاكيتات الكل', 'See everyone’s jackets')}</button><div className="totals">{totals.map(([s, c]) => <span key={s}><b>{c}</b>{s}</span>)}</div>
        <ul className="members">{order.members.map(m => <li key={m.id} data-open={open === m.id}><button type="button" aria-expanded={open === m.id} onClick={() => { const next = open === m.id ? null : m.id; setPlay(false); setOpen(next); setConfirm(null); if (next) look('back') }}><span><strong>{m.person}</strong><small dir="auto">{m.name}</small></span><b>{m.size}</b></button>
          {open === m.id && <div><p><bdi dir="ltr">{m.phone}</bdi>{m.notes && <><br/>{m.notes}</>}</p>{confirm === m.id ? <div className="row"><span>{t('نحذفه من القائمة؟', 'Remove from the list?')}</span><button type="button" className="quiet danger" disabled={busy} onClick={() => act('remove', m.id)}>{t('نعم، احذف', 'Yes, remove')}</button><button type="button" className="quiet" onClick={() => setConfirm(null)}>{t('لا', 'No')}</button></div> : <button type="button" className="quiet danger" onClick={() => setConfirm(m.id)}><Trash2/>{t('احذفه من القائمة', 'Remove from list')}</button>}</div>}</li>)}</ul>
        <div className="row"><CopyButton className="quiet" text={membersTable(order.members, ar)} t={t}>{t('انسخ القائمة لإكسل', 'Copy list for Excel')}</CopyButton></div></>
        : <p className="tip">{t('ما سجّل أحد إلى الآن. أول ما يكتب أي شخص بياناته يظهر هنا.', 'Nobody has signed up yet. Each person appears here once they fill in their details.')}</p>}</section>}
    <section><h2>{group ? t('لما يكتمل العدد', 'When everyone has signed up') : t('آخر خطوة', 'Last step')}</h2>
      <a className="primary" href={wa(message)} target="_blank" rel="noreferrer">{t('أرسل الطلب لثوب على واتساب', 'Send the order to THAWB on WhatsApp')}</a>
      <div className="row">{group && <button type="button" className="quiet" disabled={busy} onClick={() => act('update', { closed: !order.closed })}>{order.closed ? <LockOpen/> : <Lock/>}{order.closed ? t('افتح التسجيل', 'Reopen sign-up') : t('اقفل التسجيل', 'Close sign-up')}</button>}
        <button type="button" className="quiet" onClick={() => edit(order)}><Pencil/>{t('عدّل التصميم', 'Edit design')}</button>
        <CopyButton className="quiet" text={manage} t={t}>{group ? t('انسخ رابط الإدارة', 'Copy organiser link') : t('انسخ رابط الطلب', 'Copy order link')}</CopyButton>
        <button type="button" className="quiet" id="card" disabled={busy} onClick={() => make('card')}><ImageDown/>{t('نزّل صورة الجاكيت للمشاركة', 'Download a picture to share')}</button></div>
      {group && <p className="tip">{t('رابط الإدارة خاص فيك، فيه أرقام الكل. لا ترسله للمجموعة.', 'The organiser link is private and shows everyone’s numbers. Do not send it to the group.')}</p>}</section>
    {error && <p className="error" role="alert">{error === 'file' ? t('ما قدرنا نجهّز الملف على هذا الجهاز. جرّب من كمبيوتر.', 'The file could not be made on this device. Try a computer.') : problem({ code: error }, t)}</p>}
    <details className="maker"><summary>{t('خاص بثوب: ملف التصنيع', 'For THAWB: production file')}</summary><p>{group ? t('ملف من ٣ صفحات: الجاكيت والألوان، الباتشات بمقاسها ومكانها، ثم الأسماء والمقاسات. ومعه صور الباتشات والأسماء.', 'A 3-page file: jacket and colours, patches with size and place, then names and sizes. The artwork comes with it.') : t('ملف من صفحتين: الجاكيت والألوان، ثم الباتشات بمقاسها ومكانها. ومعه صور الباتشات.', 'A 2-page file: jacket and colours, then patches with size and place. The artwork comes with it.')}</p>
      <button type="button" className="secondary" id="pack" disabled={busy} style={{ '--p': (making || 0) * 100 + '%' }} data-making={making !== null || undefined} onClick={() => make('pack')}><FileArchive/>{making !== null ? t('نجهّز الملف…', 'Preparing the file…') : t('نزّل ملف التصنيع', 'Download production file')}</button></details>
    <details><summary>{t('تفاصيل التصميم', 'Design details')}</summary><dl>{[...rows, ...designRows(order.design, ar, sizes)].map(([k, v], x) => <div key={k + x}><dt>{k}</dt><dd><bdi>{v}</bdi></dd></div>)}</dl>
      {i.files?.length > 0 && <div className="files large">{i.files.map((f, x) => <figure key={x}><img src={f.src} alt={f.name}/></figure>)}</div>}</details>
  </>
}
