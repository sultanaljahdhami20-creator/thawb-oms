import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, Crop, Dices, FileImage, ImageUp, Trash2, X } from 'lucide-react'
import { FILL, FINISHES, FONTS, LIBRARY, PRESETS, RIBS, SIZES, TEXT_ZONES, ZONES, blankItem, color, colorName, surprise, textStyle, zone } from './catalog'
import { ACCEPT, readDesign, readReference } from './files'
import { isFilled } from './order'
import { Chips, ColorField, Field, Label, Stepper, Swatches, UploadButton } from './ui'
import Cropper from './Cropper'
import markUrl from './assets/mark.png'

const KEYS = ['body', 'sleeves', 'rib', 'ribStyle', 'stripe', 'snaps']
const libUri = (l, a = '#202f4d', b = '#e05e5c') => 'data:image/svg+xml,' + encodeURIComponent(l.svg(a, b))

// --- colours: tap a part of the jacket, or its name, then a colour --------------
export function ColorsTool({ design, change, part, setPart, onSurprise, t }) {
  const parts = [['body', t('الجاكيت', 'Jacket')], ['sleeves', t('الأكمام', 'Sleeves')], ['rib', t('الريب', 'Ribbing')], ['snaps', t('الكباسات', 'Snaps')]]
  return <>
    <div className="presets"><button type="button" className="surprise" onClick={() => { change(surprise(design.body), 'surprise' + Date.now()); onSurprise() }}><Dices/>{t('فاجئني', 'Surprise me')}</button>{PRESETS.map(p => <button type="button" key={p.en} aria-label={t(p.ar, p.en)} title={t(p.ar, p.en)} aria-pressed={KEYS.every(k => p[k] === design[k])} onClick={() => change(Object.fromEntries(KEYS.map(k => [k, p[k]])), 'preset' + p.en)}>
      <i style={{ '--a': color(p.body).hex, '--b': color(p.sleeves).hex, '--c': p.ribStyle === 'plain' ? color(p.rib).hex : color(p.stripe).hex, '--d': color(p.rib).hex }}/></button>)}</div>
    <div className="parts" role="group" aria-label={t('جزء الجاكيت', 'Jacket part')}>{parts.map(([id, label]) => <button type="button" key={id} aria-pressed={part === id} onClick={() => setPart(id)}><i style={{ background: color(design[id]).hex }}/>{label}</button>)}</div>
    <div className="block" key={part}><Label value={colorName(design[part], t)}>{parts.find(p => p[0] === part)[1]}</Label><Swatches value={design[part]} onChange={v => change({ [part]: v })} t={t}/></div>
    {part === 'rib' && <><div className="ribs">{RIBS.map(r => <button type="button" key={r.id} aria-pressed={r.id === design.ribStyle} onClick={() => change({ ribStyle: r.id })}>
      <i style={{ background: color(design.rib).hex }}>{r.bands.map(([c, w]) => <span key={c} style={{ top: (c - w / 2) * 100 + '%', height: w * 100 + '%', background: color(design.stripe).hex }}/>)}</i>{t(r.ar, r.en)}</button>)}</div>
      {design.ribStyle !== 'plain' && <ColorField label={t('لون الخطوط', 'Stripe colour')} value={design.stripe} onChange={stripe => change({ stripe })} t={t}/>}</>}
  </>
}

// Stickers can be tapped, or picked up and let go over the jacket.
function Tray({ items, onTap, onDrop, aim, t }) {
  const [held, setHeld] = useState(null), ghost = useRef(null), stop = useRef(null); useEffect(() => () => stop.current?.(), [])
  function lift(e, it) {
    if (e.button) return; const x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse'; let up = false
    const place = q => { if (ghost.current) { ghost.current.style.transform = `translate(${q.clientX}px,${q.clientY}px)`; ghost.current.dataset.hot = !!aim(q.clientX, q.clientY) } }
    const move = q => { if (!up) { if (touch ? Math.abs(q.clientY - y0) < 9 : Math.hypot(q.clientX - x0, q.clientY - y0) < 6) return; up = true; setHeld(it); requestAnimationFrame(() => place(q)) } place(q) }
    const end = q => { stop.current(); if (up) { const at = q.type === 'pointerup' && aim(q.clientX, q.clientY); if (at) onDrop(it, at); addEventListener('click', c => { c.stopPropagation(); c.preventDefault() }, { capture: true, once: true }); setTimeout(() => dispatchEvent(new Event('click')), 0) } }
    stop.current = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); setHeld(null) }
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end)
  }
  return <><div className="tray">{items.map((it, i) => <button type="button" key={it.id} aria-label={t(it.ar, it.en)} title={t(it.ar, it.en)} style={{ '--r': (i * 37 % 13) - 6 + 'deg', '--i': i }} onPointerDown={e => lift(e, it)} onDragStart={e => e.preventDefault()} onClick={() => onTap(it)}>{it.letter ? <b>{it.letter}</b> : <img alt="" draggable={false} src={it.src}/>}</button>)}</div>
    {held && <div className="ghost" ref={ghost}>{held.letter ? <b>{held.letter}</b> : <img alt="" src={held.src}/>}</div>}</>
}
const TRAY = [{ id: 'letter', ar: 'حرف أو رقم', en: 'Letter or number', letter: 'A1' }, ...LIBRARY.map(l => ({ id: l.id, ar: l.ar, en: l.en, src: libUri(l) })), { id: 'mark', ar: 'شعار ثوب', en: 'THAWB mark', src: markUrl }]
const madeOf = it => it.letter ? { kind: 'letter', text: 'A', font: 'graduate', main: 'cream', backing: 'coral' } : { kind: 'library', lib: it.id, main: 'coral', detail: 'cream', backing: it.id === 'mark' ? null : LIBRARY.find(l => l.id === it.id).own ? 'cream' : 'navy' }
const originals = new Map() // cropped picture → the one it was cut from, so a second crop starts from the whole picture

// --- designs: upload first, then place and adjust -----------------------------
export function DesignsTool({ design, active, setActive, look, setItem, moveItem, removeItem, aim, t }) {
  const [cropping, setCropping] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [more, setMore] = useState(false)
  const item = active && design.items[active], filled = isFilled(item), z = active && zone(active), own = LIBRARY.find(l => l.id === item?.lib)?.own
  const start = (id, kind) => ({ size: zone(id).size, finish: kind === 'letter' ? 'chenille' : 'embroidery', backing: null })
  const free = taken => FILL.find(id => !isFilled(design.items[id]) && !taken.includes(id))

  async function upload(files) {
    setBusy(true); setError(''); const used = [], failed = []; let last, full = 0
    for (const f of files) {
      const id = !used.length && active ? active : free(used); if (!id) { full++; continue }
      try {
        const r = await readDesign(f), old = design.items[id]
        setItem(id, blankItem({ ...start(id, 'image'), ...(old ? { size: old.size, dx: old.dx, dy: old.dy } : {}), kind: 'image', src: r.src, name: f.name, cut: r.cut, tolerance: 16, inside: false }), true); used.push(id); last ||= id
      } catch { failed.push(f.name) }
    }
    setBusy(false)
    if (failed.length) setError(t('ما قدرنا نفتح: ', 'Could not open: ') + failed.join('، ') + t('. جرّب PNG أو JPG أو PDF.', '. Try PNG, JPG or PDF.'))
    else if (full) setError(t('كل المواضع ممتلئة. احذف باتش عشان تضيف غيره.', 'Every position is taken. Remove a patch to add another.'))
    if (last) look(last)
  }
  function add(kind, extra) { const id = active || free([]); if (!id) { setError(t('كل المواضع ممتلئة. احذف باتش عشان تضيف غيره.', 'Every position is taken. Remove a patch to add another.')); return } setItem(id, blankItem({ ...start(id, kind), kind, ...extra }), true); look(id) }
  const drop = (it, { id, dx, dy }) => { const m = madeOf(it); setItem(id, blankItem({ ...start(id, m.kind), ...m, dx, dy }), true); look(id) }
  const cropped = ({ src, clear }) => { const from = originals.get(item.src) || item.src; originals.set(src, from); setItem(active, { src, cut: clear ? false : item.cut }); setCropping(false) }

  const pickers = <>
    <UploadButton id="design-files" className="hero-upload" accept={ACCEPT} multiple={!active} disabled={busy} onFiles={upload}>
      <ImageUp/><span><strong>{busy ? t('لحظة، نجهّز تصميمك…', 'One moment, preparing your design…') : t('ارفع تصميمك', 'Upload your design')}</strong><small>{active ? t('صورة أو PDF', 'Picture or PDF') : t('صور أو PDF، تقدر تختار أكثر من ملف', 'Pictures or PDF, you can pick several')}</small></span></UploadButton>
    <div className="block"><Label>{t('باتشات جاهزة', 'Ready-made patches')}<small>{active ? t('اضغط اللي يعجبك', 'tap one') : t('اسحبها على الجاكيت', 'drag onto the jacket')}</small></Label><Tray items={TRAY} onTap={it => { const m = madeOf(it); add(m.kind, m) }} onDrop={drop} aim={aim} t={t}/></div>
    {error && <p className="error" role="alert">{error}</p>}
  </>

  if (!active) {
    const placed = ZONES.filter(q => isFilled(design.items[q.id]))
    return <>{pickers}
      {placed.length ? <div className="block"><Label>{t('على الجاكيت', 'On the jacket')}</Label><div className="placed">{placed.map(q => <button type="button" key={q.id} onClick={() => look(q.id)}><Thumb item={design.items[q.id]}/><span>{t(q.ar, q.en)}</span></button>)}</div></div>
        : null}
    </>
  }
  const other = active.replace(/^(chest|sleeve)([RL])/, (_, p, s) => p + (s === 'R' ? 'L' : 'R')), put = p => setItem(active, p)
  return <>
    <div className="head"><h2>{t(z.ar, z.en)}</h2>
      {filled && <button type="button" className="icon" aria-label={t('احذف', 'Remove')} title={t('احذف', 'Remove')} onClick={() => { removeItem(active); setActive(null) }}><Trash2/></button>}
      <button type="button" className="done" onClick={() => setActive(null)}>{filled ? <><Check/>{t('تم', 'Done')}</> : <><X/>{t('إلغاء', 'Cancel')}</>}</button></div>
    {!filled && item?.kind !== 'letter' ? pickers : <>
      {item.kind === 'letter' && <Field id="letter" label={t('الحرف أو الرقم', 'Letter or number')} value={item.text} maxLength={6} dir="auto" onChange={text => put({ text })}/>}
      <div className="steppers">
        <Stepper label={t('الحجم', 'Size')} unit={t(' سم', ' cm')} value={item.size} min={4} max={z.max} step={1} onChange={size => put({ size })} less={t('أصغر', 'Smaller')} more={t('أكبر', 'Larger')}/>
        <Stepper label={t('الميلان', 'Tilt')} unit="°" value={item.rot} min={-180} max={180} step={5} onChange={rot => put({ rot })} less={t('ميّله يسار', 'Tilt left')} more={t('ميّله يمين', 'Tilt right')}/>
      </div>
      <div className="block"><Label>{t('المكان', 'Place')}</Label>
        <Chips label={t('المكان', 'Place')} value={active} onChange={id => { moveItem(active, id); look(id) }} options={ZONES.map(q => [q.id, t(q.ar, q.en)])}/></div>
      {item.kind === 'image' && <><div className="pair"><button type="button" id="crop" onClick={() => setCropping(true)}><Crop/>{t('قص الصورة', 'Crop')}</button>
        <UploadButton id="replace" className="tile" accept={ACCEPT} disabled={busy} onFiles={upload}><ImageUp/>{t('غيّر الصورة', 'Replace')}</UploadButton></div>
        {cropping && <Cropper src={originals.get(item.src) || item.src} onDone={cropped} onClose={() => setCropping(false)} t={t}/>}<div className="row">
        <label className="check"><input id="cut" type="checkbox" checked={item.cut !== false} onChange={e => put({ cut: e.target.checked })}/>{t('شيل الخلفية', 'Remove background')}</label>
        {item.cut !== false && <label className="check"><input id="inside" type="checkbox" checked={item.inside !== false} onChange={e => put({ inside: e.target.checked })}/>{t('شيل الخلفية من داخل التصميم بعد', 'Also inside the design')}</label>}</div></>}
      {item.kind !== 'image' && !own && <ColorField label={t('اللون', 'Colour')} value={item.main} onChange={main => put({ main })} t={t}/>}
      <button type="button" className="more" aria-expanded={more} onClick={() => setMore(!more)}>{t('خيارات أكثر', 'More options')}<ChevronDown/></button>
      {more && <>
        {item.kind === 'image' && item.cut !== false && <Stepper label={t('قوة إزالة الخلفية', 'Background removal strength')} unit="" value={item.tolerance} min={4} max={52} step={4} onChange={tolerance => put({ tolerance })} less={t('أقل', 'Less')} more={t('أكثر', 'More')}/>}
        {item.kind === 'library' && item.lib !== 'mark' && !own && <ColorField label={t('لون التفاصيل', 'Detail colour')} value={item.detail} onChange={detail => put({ detail })} t={t}/>}
        <Finish {...{ item, put, t }}/>
        {other !== active && <button type="button" className="quiet" onClick={() => { setItem(other, { ...item, dx: -item.dx, rot: -item.rot }, true); look(other) }}><Copy/>{t('كرّره في الجهة الثانية', 'Repeat on the other side')}</button>}
      </>}
      {error && <p className="error" role="alert">{error}</p>}
    </>}
  </>
}
function Finish({ item, put, t }) {
  return <>
    {(item.kind === 'letter' || item.kind === 'text') && <div className="block"><Label>{t('الخط', 'Font')}</Label><Fonts {...{ item, put, t }}/></div>}
    <div className="block"><Label>{t('طريقة التنفيذ', 'Finish')}</Label><Chips label={t('طريقة التنفيذ', 'Finish')} value={item.finish} onChange={finish => put({ finish })} options={FINISHES.map(f => [f[0], t(f[1], f[2])])}/></div>
    <ColorField label={t('حافة حول الباتش', 'Border around it')} value={item.backing} onChange={backing => put({ backing })} none t={t}/>
  </>
}
const Fonts = ({ item, put, t }) => <Chips label={t('الخط', 'Font')} value={item.font} onChange={font => put({ font })} options={FONTS.map(f => [f.id, <span key="f" style={{ fontFamily: f.family, fontSize: 18 }}>{t(f.ar, f.en)}</span>])}/>
function Thumb({ item }) {
  if (item.kind === 'image') return <img alt="" src={item.src}/>
  if (item.kind === 'letter') return <b>{item.text}</b>
  return <img alt="" src={item.lib === 'mark' ? markUrl : libUri(LIBRARY.find(l => l.id === item.lib), color(item.main).hex, color(item.detail).hex)}/>
}

// --- name -----------------------------------------------------------------------
export function NameTool({ design, setItem, group, t }) {
  const [id, setId] = useState('name'), [more, setMore] = useState(false), item = design.items[id] || textStyle(id), put = p => setItem(id, { ...item, ...p }, true)
  return <>
    <Chips label={t('السطر', 'Line')} value={id} onChange={setId} options={TEXT_ZONES.map(z => [z.id, t(z.ar, z.en)])}/>
    {group && <p className="tip">{id === 'name' ? t('كل شخص بيكتب اسمه بنفسه من الرابط. اكتب هنا اسم كمثال عشان تختار الشكل.', 'Each person writes their own name from the link. Type a sample here to choose the look.') : t('هذا السطر نفسه للكل.', 'This line is the same for everyone.')}</p>}
    <Field id={'text-' + id} label={id === 'name' ? t('الاسم', 'Name') : t('السطر', 'Line')} value={item.text} onChange={text => put({ text })} dir="auto" maxLength={24} placeholder={id === 'name' ? t('بالعربي أو الإنجليزي', 'Arabic or English') : 'CLASS OF 2027'}/>
    <Fonts {...{ item, put, t }}/>
    <ColorField label={t('لون الكتابة', 'Lettering')} value={item.main} onChange={main => put({ main })} t={t}/>
    <button type="button" className="more" aria-expanded={more} onClick={() => setMore(!more)}>{t('خيارات أكثر', 'More options')}<ChevronDown/></button>
    {more && <>
      <div className="steppers"><Stepper label={t('الحجم', 'Size')} unit="" value={item.size} min={12} max={zone(id).max} step={2} onChange={size => put({ size })} less={t('أصغر', 'Smaller')} more={t('أكبر', 'Larger')}/>
        <Stepper label={t('التقوّس', 'Arch')} unit="%" value={item.arch} min={0} max={100} step={20} onChange={arch => put({ arch })} less={t('أقل', 'Less')} more={t('أكثر', 'More')}/></div>
      <div className="block"><Label>{t('طريقة التنفيذ', 'Finish')}</Label><Chips label={t('طريقة التنفيذ', 'Finish')} value={item.finish} onChange={finish => put({ finish })} options={FINISHES.map(f => [f[0], t(f[1], f[2])])}/></div>
      <ColorField label={t('حافة حول الكتابة', 'Border around it')} value={item.backing} onChange={backing => put({ backing })} none t={t}/>
    </>}
  </>
}

export const SizePicker = ({ value, onChange, t }) => <div className="block"><Label>{t('المقاس', 'Size')}</Label><div className="sizes" role="group" aria-label={t('المقاس', 'Size')}>{SIZES.map(s => <button type="button" key={s} aria-pressed={s === value} onClick={() => onChange(s)}>{s}</button>)}</div></div>

// Full artwork, mock-ups or PDFs the shop should see, not placed on the jacket.
export function References({ files, onChange, t }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  async function add(list) {
    setBusy(true); setError(''); const out = []
    for (const f of list) { try { out.push(...await readReference(f)) } catch { setError(t('ما قدرنا نفتح ', 'Could not open ') + f.name) } }
    const all = [...files, ...out]; if (all.length > 8) setError(t('الحد الأعلى 8 صور', 'Up to 8 pictures')); onChange(all.slice(0, 8)); setBusy(false)
  }
  return <div className="block"><Label>{t('عندك تصميم جاهز أو ملف المصمم؟', 'Have a finished design or designer file?')}</Label>
    {files.length > 0 && <div className="files">{files.map((f, i) => <figure key={i}><img src={f.src} alt={f.name}/><button type="button" aria-label={t('احذف ', 'Remove ') + f.name} onClick={() => onChange(files.filter((_, k) => k !== i))}><X/></button></figure>)}</div>}
    <UploadButton id="reference-files" className="file-upload" accept={ACCEPT} multiple disabled={busy} onFiles={add}><FileImage/><span>{busy ? t('لحظة…', 'One moment…') : t('ارفع التصميم الكامل', 'Upload the full design')}<small>{t('يوصلنا مع الطلب كما هو، صور أو PDF', 'Sent with the order as it is, pictures or PDF')}</small></span></UploadButton>
    {error && <p className="error" role="alert">{error}</p>}</div>
}
