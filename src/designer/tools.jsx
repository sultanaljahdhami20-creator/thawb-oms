import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, Crop, FileImage, ImageUp, Move, Palette, Trash2, Type, X } from 'lucide-react'
import { ALL_ZONES, FILL, FREE_ZONES, FINISHES, FONTS, LIBRARY, PRESETS, RIBS, SIZES, ZONES, blankItem, color, colorName, zone } from './catalog'
import { ACCEPT, readDesign, readReference } from './files'
import { isFilled } from './order'
import { Chips, ColorField, Field, Label, Stepper, Swatches, UploadButton } from './ui'
import { BACKS, LETTERS, PATCHES, PICKER, back } from './backs'
import { artItem, colours, palette, wears } from './dress'
import { useLetters } from './thumbs'
import { presetPicture } from './pictures'
import Cropper from './Cropper'
import markUrl from './assets/mark.png'

const libUri = (l, a = '#202f4d', b = '#e05e5c') => 'data:image/svg+xml,' + encodeURIComponent(l.svg(a, b))

// A picture can be cropped again later: the next crop starts from the whole picture.
const originals = new Map()
function CropButton({ item, put, t, ...rest }) {
  const [open, setOpen] = useState(false), whole = originals.get(item.src) || item.src
  const done = ({ src, clear }) => { originals.set(src, whole); put({ src, cut: clear ? false : item.cut }); setOpen(false) }
  return <><button type="button" {...rest} onClick={() => setOpen(true)}><Crop/>{t('قص', 'Crop')}</button>{open && <Cropper src={whole} onDone={done} onClose={() => setOpen(false)} t={t}/>}</>
}

// --- step 1: the customer's own design for the back, texts and smaller pictures -----------
export function BackTool({ design, onPick, onUpload, setItem, onEdit, onRemove, onText, onPatches, busy, t }) {
  const it = design.items.back, now = it?.kind === 'back' ? it.art : null, own = it?.kind === 'image' && it.src
  const texts = ALL_ZONES.filter(z => (z.free || z.text) && design.items[z.id]?.text?.trim() && !design.items[z.id].sample), mine = ZONES.filter(z => z.id !== 'back' && isFilled(design.items[z.id])).length
  return <>
    <h1>{t('حط تصميمك', 'Add your design')}</h1>
    {PICKER && <div className="backs">{BACKS.map(b => <button type="button" key={b.id} aria-pressed={now === b.id} onClick={() => onPick(b.id)}><i style={{ background: color(design.body).hex }}><img alt="" src={b.src}/></i><span>{t(b.ar, b.en)}<small>{t('رقم ', 'No. ')}<bdi dir="ltr">{b.no}</bdi></small></span></button>)}</div>}
    <div className="block"><UploadButton id="own-back" className="hero-upload" accept={ACCEPT} disabled={busy} onFiles={onUpload}>{own ? <img alt="" src={own}/> : <ImageUp/>}<span><strong>{busy ? t('لحظة، نجهّز تصميمك…', 'One moment, preparing your design…') : own ? t('غيّر تصميم الظهر', 'Change the back design') : t('ارفع تصميم الظهر', 'Upload the back design')}</strong><small>{t('صورة أو PDF، ونشيل الخلفية لك', 'Picture or PDF. We remove the background')}</small></span></UploadButton>
      {isFilled(it) && <div className="trio">{own && <CropButton id="crop" item={it} put={p => setItem('back', p)} t={t}/>}<button type="button" id="edit-back" onClick={onEdit}><Move/>{t('الحجم والمكان', 'Size and place')}</button><button type="button" id="remove-back" onClick={onRemove}><Trash2/>{t('احذف', 'Remove')}</button></div>}</div>
    <button type="button" className="extra" id="add-text" onClick={() => onText()}><Type/><span>{t('اكتب نص', 'Add text')}<small>{t('اسمك أو أي كلمة، وحطها وين ما تبغى', 'Your name or any words, anywhere you like')}</small></span><ChevronDown/></button>
    {texts.length > 0 && <div className="placed">{texts.map(z => <button type="button" key={z.id} onClick={() => onText(z.id)}><strong dir="auto">{design.items[z.id].text}</strong><span>{z.place ? t(z.place.ar, z.place.en) : t(z.ar, z.en)}</span></button>)}</div>}
    <button type="button" className="extra" id="patches" onClick={onPatches}><ImageUp/><span>{t('صور على الأكمام والصدر', 'Pictures on the sleeves and chest')}<small>{mine ? t(`أضفت ${mine}`, `${mine} added`) : t('اختياري', 'Optional')}</small></span><ChevronDown/></button>
  </>
}

// --- one text: type it, drag it on the jacket, pull its corner to size and turn it ---
export function TextTool({ design, active, setItem, onPlace, onRemove, onDone, groupName, t }) {
  const item = design.items[active], z = zone(active), put = p => setItem(active, p)
  return <>
    <div className="head"><h2>{groupName ? t('مكان أسماء المجموعة', 'Where the names go') : t('النص', 'Text')}</h2>{!groupName && <button type="button" className="icon" id="remove-text" aria-label={t('احذف النص', 'Remove the text')} title={t('احذف النص', 'Remove the text')} onClick={onRemove}><Trash2/></button>}<button type="button" className="done" onClick={onDone}><Check/>{t('تم', 'Done')}</button></div>
    {groupName ? <p className="tip">{t('هذا مثال بس. اسحبه للمكان اللي تبغى أسماء المجموعة فيه، وكل واحد يكتب اسمه بنفسه.', 'This is only a sample. Drag it to where the names should go. Everyone types their own.')}</p>
      : <Field id="text" label={t('اكتب هنا', 'Type here')} value={item.text} maxLength={28} dir="auto" autoFocus autoComplete="off" onChange={text => put({ text })}/>}
    {z.free && <div className="block"><Label>{t('المكان', 'Place')}<small>{t('أو اسحبه بإصبعك على الجاكيت', 'or drag it on the jacket')}</small></Label><Chips label={t('المكان', 'Place')} value={active} onChange={onPlace} options={FREE_ZONES.filter(q => q.free === z.free).map(q => [q.id, t(q.place.ar, q.place.en)])}/></div>}
    <div className="block"><Label>{t('الخط', 'Font')}</Label><Fonts {...{ item, put, t }}/></div>
    <Stepper label={t('الحجم', 'Size')} unit="" value={item.size} min={4} max={z.max} step={1} onChange={size => put({ size })} less={t('أصغر', 'Smaller')} more={t('أكبر', 'Larger')}/>
    <Chips label={t('شكل السطر', 'Line shape')} value={item.arch ? 40 : 0} onChange={arch => put({ arch })} options={[[0, t('مستقيم', 'Straight')], [40, t('مقوّس', 'Curved')]]}/>
    <ColorField label={t('اللون', 'Colour')} value={item.main} onChange={main => put({ main })} t={t}/>
  </>
}

// --- step 2: ready colour sets with their names; single parts only when asked for ---
export function ColorsTool({ design, change, part, setPart, open, setOpen, t }) {
  const parts = [['body', t('الجاكيت', 'Jacket')], ['sleeves', t('الأكمام', 'Sleeves')], ['rib', t('الياقة والأطراف', 'Collar and cuffs')], ['snaps', t('الأزرار', 'Buttons')]]
  return <>
    <h1>{t('اختار الألوان', 'Choose the colours')}</h1>
    <div className="sets">{PRESETS.map(p => <button type="button" key={p.en} aria-pressed={wears(design, p)} onClick={() => change(colours(p), 'preset' + p.en)}><img alt="" src={presetPicture(p)}/><span>{t(p.ar, p.en)}</span></button>)}</div>
    <button type="button" className="extra" id="parts" aria-expanded={open} onClick={() => setOpen(!open)}><Palette/><span>{t('أغيّر لون كل جزء بنفسي', 'Colour each part myself')}<small>{t('اختياري', 'Optional')}</small></span><ChevronDown/></button>
    {open && <>
      <div className="parts" role="group" aria-label={t('جزء الجاكيت', 'Jacket part')}>{parts.map(([id, label]) => <button type="button" key={id} aria-pressed={part === id} onClick={() => setPart(id)}><i style={{ background: color(design[id]).hex }}/>{label}</button>)}</div>
      <div className="block" key={part}><Label value={colorName(design[part], t)}>{t('لون ', 'Colour: ')}{parts.find(p => p[0] === part)[1]}</Label><Swatches named value={design[part]} onChange={v => change({ [part]: v })} t={t}/></div>
      {part === 'rib' && <><div className="ribs">{RIBS.map(r => <button type="button" key={r.id} aria-pressed={r.id === design.ribStyle} onClick={() => change({ ribStyle: r.id })}>
        <i style={{ background: color(design.rib).hex }}>{r.bands.map(([c, w]) => <span key={c} style={{ top: (c - w / 2) * 100 + '%', height: w * 100 + '%', background: color(design.stripe).hex }}/>)}</i>{t(r.ar, r.en)}</button>)}</div>
        {design.ribStyle !== 'plain' && <ColorField named label={t('لون الخطوط', 'Stripe colour')} value={design.stripe} onChange={stripe => change({ stripe })} t={t}/>}</>}
    </>}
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
  return <><div className="tray" data-few={items.length < 4 || undefined}>{items.map((it, i) => <button type="button" key={it.id} aria-label={t(it.ar, it.en)} title={t(it.ar, it.en)} style={{ '--r': (i * 37 % 13) - 6 + 'deg', '--i': i }} onPointerDown={e => lift(e, it)} onDragStart={e => e.preventDefault()} onClick={() => onTap(it)}><Face it={it}/><small>{t(it.ar, it.en)}</small></button>)}</div>
    {held && <div className="ghost" ref={ghost}><Face it={held}/></div>}</>
}
const LETTER = { art: 'mono', text: 'AB', font: 'block', main: 'white', detail: 'coral' }
const TRAY = [{ id: 'mono', ar: 'حروف', en: 'Letters' }, ...(PICKER ? PATCHES : []), { id: 'mark', ar: 'شعار ثوب', en: 'THAWB mark', src: markUrl }]
function Face({ it }) { const letters = useLetters(it.id === 'mono' ? LETTER : null), src = it.src || letters; return src ? <img alt="" draggable={false} src={src}/> : <i/> }
function madeOf(it, design, zoneId) {
  const c = palette(design), sleeve = zoneId?.startsWith('sleeve'), main = sleeve ? c.onSleeve : c.main, detail = sleeve ? c.edge : c.ring
  if (it.id === 'mono') return { ...LETTER, kind: 'back', main, detail, typed: true }
  return it.id === 'mark' ? { kind: 'library', lib: 'mark', main } : artItem(it.id, sleeve ? design.sleeves : design.body)
}
// --- extra patches (optional) ----------------------------------------------------
export function DesignsTool({ design, active, setActive, look, setItem, moveItem, removeItem, aim, onBack, t }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [more, setMore] = useState(false)
  const item = active && design.items[active], filled = isFilled(item), z = active && zone(active), own = LIBRARY.find(l => l.id === item?.lib)?.own || (item?.kind === 'back' && item.art !== 'mono'), mono = item?.art === 'mono', lettered = mono || item?.kind === 'letter'
  const start = id => ({ size: zone(id).size, finish: 'embroidery', backing: null })
  const free = taken => FILL.find(id => !isFilled(design.items[id]) && !taken.includes(id))

  async function upload(files) {
    setBusy(true); setError(''); const used = [], failed = []; let last, full = 0
    for (const f of files) {
      const id = !used.length && active ? active : free(used); if (!id) { full++; continue }
      try {
        const r = await readDesign(f), old = design.items[id]
        setItem(id, blankItem({ ...start(id), ...(old ? { size: old.size, dx: old.dx, dy: old.dy } : {}), kind: 'image', src: r.src, name: f.name, cut: r.cut, tolerance: 16, inside: false }), true); used.push(id); last ||= id
      } catch { failed.push(f.name) }
    }
    setBusy(false)
    if (failed.length) setError(t('ما قدرنا نفتح: ', 'Could not open: ') + failed.join('، ') + t('. جرّب PNG أو JPG أو PDF.', '. Try PNG, JPG or PDF.'))
    else if (full) setError(t('كل المواضع ممتلئة. احذف باتش عشان تضيف غيره.', 'Every position is taken. Remove a patch to add another.'))
    if (last) look(last)
  }
  function add(it) { const id = active || free([]); if (!id) { setError(t('كل المواضع ممتلئة. احذف باتش عشان تضيف غيره.', 'Every position is taken. Remove a patch to add another.')); return } setItem(id, blankItem({ ...start(id), ...madeOf(it, design, id) }), true); look(id) }
  const drop = (it, { id, dx, dy }) => { setItem(id, blankItem({ ...start(id), ...madeOf(it, design, id), dx, dy }), true); look(id) }

  const pickers = <>
    <UploadButton id="design-files" className="hero-upload" accept={ACCEPT} multiple={!active} disabled={busy} onFiles={upload}>
      <ImageUp/><span><strong>{busy ? t('لحظة، نجهّز تصميمك…', 'One moment, preparing your design…') : t('ارفع صورة أو شعار', 'Upload a picture or logo')}</strong><small>{active ? t('صورة أو PDF', 'Picture or PDF') : t('صور أو PDF، تقدر تختار أكثر من ملف', 'Pictures or PDF, you can pick several')}</small></span></UploadButton>
    <div className="block"><Label>{PICKER ? t('باتشات جاهزة', 'Ready-made patches') : t('أو حط حروف', 'Or add letters')}<small>{active ? t('اضغط اللي يعجبك', 'tap one') : t('اسحبها على الجاكيت', 'drag onto the jacket')}</small></Label><Tray items={TRAY} onTap={add} onDrop={drop} aim={aim} t={t}/></div>
    {error && <p className="error" role="alert">{error}</p>}
  </>

  if (!active) {
    const placed = ZONES.filter(q => q.id !== 'back' && isFilled(design.items[q.id]))
    return <><div className="head"><h2>{t('الأكمام والصدر', 'Sleeves and chest')}</h2><button type="button" className="done" onClick={onBack}><Check/>{t('تم', 'Done')}</button></div>{pickers}
      {placed.length ? <div className="block"><Label>{t('على الجاكيت', 'On the jacket')}</Label><div className="placed">{placed.map(q => <button type="button" key={q.id} onClick={() => look(q.id)}><Thumb item={design.items[q.id]}/><span>{t(q.ar, q.en)}</span></button>)}</div></div>
        : null}
    </>
  }
  const other = active.replace(/^(chest|sleeve)([RL])/, (_, p, s) => p + (s === 'R' ? 'L' : 'R')), put = p => setItem(active, p)
  return <>
    <div className="head"><h2>{t(z.ar, z.en)}</h2>
      {filled && <button type="button" className="icon" aria-label={t('احذف', 'Remove')} title={t('احذف', 'Remove')} onClick={() => { removeItem(active); if (active === 'back') onBack(); else setActive(null) }}><Trash2/></button>}
      <button type="button" className="done" onClick={() => active === 'back' ? onBack() : setActive(null)}>{filled ? <><Check/>{t('تم', 'Done')}</> : <><X/>{t('إلغاء', 'Cancel')}</>}</button></div>
    {!filled && !lettered ? pickers : <>
      {lettered && <Field id="letter" label={mono ? t('الحروف', 'Letters') : t('الحرف أو الرقم', 'Letter or number')} value={item.text} maxLength={mono ? 2 : 6} dir="auto" onChange={text => put({ text, typed: true })}/>}
      {mono && <div className="block"><Label>{t('شكل الحروف', 'Letter style')}</Label><Chips label={t('شكل الحروف', 'Letter style')} value={item.font} onChange={font => put({ font, styled: true })} options={LETTERS.map(([id, a, e, family]) => [id, <span key="f" style={{ fontFamily: family, fontSize: 18 }}>{t(a, e)}</span>])}/></div>}
      <Stepper label={t('الحجم', 'Size')} unit={t(' سم', ' cm')} value={item.size} min={4} max={z.max} step={1} onChange={size => put({ size })} less={t('أصغر', 'Smaller')} more={t('أكبر', 'Larger')}/>
      <div className="block"><Label>{t('المكان', 'Place')}</Label>
        <Chips label={t('المكان', 'Place')} value={active} onChange={id => { moveItem(active, id); look(id) }} options={ZONES.map(q => [q.id, t(q.ar, q.en)])}/></div>
      {item.kind === 'image' && <><div className="pair"><CropButton id="crop" {...{ item, put, t }}/>
        <UploadButton id="replace" className="tile" accept={ACCEPT} disabled={busy} onFiles={upload}><ImageUp/>{t('غيّر الصورة', 'Replace')}</UploadButton></div><div className="row">
        <label className="check"><input id="cut" type="checkbox" checked={item.cut !== false} onChange={e => put({ cut: e.target.checked })}/>{t('شيل الخلفية', 'Remove background')}</label></div></>}
      {item.kind !== 'image' && !own && <ColorField label={t('اللون', 'Colour')} value={item.main} onChange={main => put({ main })} t={t}/>}
      <button type="button" className="more" aria-expanded={more} onClick={() => setMore(!more)}>{t('خيارات أكثر', 'More options')}<ChevronDown/></button>
      {more && <>
        <Stepper label={t('الميلان', 'Tilt')} unit="°" value={item.rot} min={-180} max={180} step={5} onChange={rot => put({ rot })} less={t('ميّله يسار', 'Tilt left')} more={t('ميّله يمين', 'Tilt right')}/>
        {item.kind === 'image' && item.cut !== false && <label className="check"><input id="inside" type="checkbox" checked={item.inside !== false} onChange={e => put({ inside: e.target.checked })}/>{t('شيل الخلفية من داخل التصميم بعد', 'Also remove it inside the design')}</label>}
        {item.kind === 'image' && item.cut !== false && <Stepper label={t('قوة إزالة الخلفية', 'Background removal strength')} unit="" value={item.tolerance} min={4} max={52} step={4} onChange={tolerance => put({ tolerance })} less={t('أقل', 'Less')} more={t('أكثر', 'More')}/>}
        {(item.kind === 'library' || item.kind === 'back') && item.lib !== 'mark' && !own && <ColorField label={t('لون التفاصيل', 'Detail colour')} value={item.detail} onChange={detail => put({ detail })} t={t}/>}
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
  const letters = useLetters(item.art === 'mono' ? item : null); if (item.kind === 'back') return item.art !== 'mono' || letters ? <img alt="" src={letters || back(item.art).src}/> : <b/>
  if (item.kind === 'image') return <img alt="" src={item.src}/>
  if (item.kind === 'letter') return <b>{item.text}</b>
  return <img alt="" src={item.lib === 'mark' ? markUrl : libUri(LIBRARY.find(l => l.id === item.lib), color(item.main).hex, color(item.detail).hex)}/>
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
