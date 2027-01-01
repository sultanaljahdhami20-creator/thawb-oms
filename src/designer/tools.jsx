import { useState } from 'react'
import { Crop, FileImage, ImageUp, Plus, Trash2, X } from 'lucide-react'
import { ALL_ZONES, FONTS, FREE_ZONES, LIBRARY, PRESETS, RIBS, SIZES, ZONES, color, colorName, zone } from './catalog'
import { ACCEPT, readReference } from './files'
import { isFilled } from './order'
import { Chips, ColorField, Field, Label, Stepper, Swatches, UploadButton } from './ui'
import { BACKS, PICKER, back } from './backs'
import { colours, wears } from './dress'
import { useLetters } from './thumbs'
import { presetPicture } from './pictures'
import Cropper from './Cropper'
import markUrl from './assets/mark.png'

const libUri = (l, a = '#202f4d', b = '#e05e5c') => 'data:image/svg+xml,' + encodeURIComponent(l.svg(a, b))

// --- colours: ready sets, or one part at a time ---
export function ColorsTool({ design, change, part, setPart, single, setSingle, t }) {
  const parts = [['body', t('الجاكيت', 'Jacket')], ['sleeves', t('الأكمام', 'Sleeves')], ['rib', t('الأطراف', 'Trims')], ['snaps', t('الأزرار', 'Buttons')]]
  return <>
    <h1>{t('اختار الألوان', 'Choose the colours')}</h1>
    <div className="two" role="group">{[[false, t('ألوان جاهزة', 'Ready sets')], [true, t('لوّن كل جزء', 'Part by part')]].map(([v, label]) => <button type="button" key={label} id={v ? 'by-part' : 'by-set'} aria-pressed={single === v} onClick={() => setSingle(v)}>{label}</button>)}</div>
    {!single ? <div className="sets">{PRESETS.map(p => <button type="button" key={p.en} aria-pressed={wears(design, p)} onClick={() => change(colours(p), 'preset' + p.en)}><img alt="" src={presetPicture(p)}/><span>{t(p.ar, p.en)}</span></button>)}</div> : <>
      <div className="parts" role="group" aria-label={t('جزء الجاكيت', 'Jacket part')}>{parts.map(([id, label]) => <button type="button" key={id} aria-pressed={part === id} onClick={() => setPart(id)}><i style={{ background: color(design[id]).hex }}/>{label}</button>)}</div>
      <div className="block" key={part}><Label value={colorName(design[part], t)}>{t('لون ', 'Colour: ')}{parts.find(p => p[0] === part)[1]}</Label><Swatches named value={design[part]} onChange={v => change({ [part]: v })} t={t}/></div>
      {part === 'rib' && <><div className="block"><Label>{t('خطوط الأطراف', 'Trim stripes')}</Label><div className="ribs">{RIBS.map(r => <button type="button" key={r.id} aria-pressed={r.id === design.ribStyle} onClick={() => change({ ribStyle: r.id })}>
        <i style={{ background: color(design.rib).hex }}>{r.bands.map(([c, w]) => <span key={c} style={{ top: (c - w / 2) * 100 + '%', height: w * 100 + '%', background: color(design.stripe).hex }}/>)}</i>{t(r.ar, r.en)}</button>)}</div></div>
        {design.ribStyle !== 'plain' && <ColorField named label={t('لون الخطوط', 'Stripe colour')} value={design.stripe} onChange={stripe => change({ stripe })} t={t}/>}</>}
    </>}
  </>
}

// --- everything that can be done to one picture, in plain sight ---
const originals = new Map() // cropped picture -> the whole one, so a second crop starts from all of it
function PictureTools({ id, item, setItem, onUpload, onRemove, busy, t }) {
  const [open, setOpen] = useState(false), put = p => setItem(id, p), whole = originals.get(item.src) || item.src, photo = item.kind === 'image'
  const done = ({ src, clear }) => { originals.set(src, whole); put({ src, cut: clear ? false : item.cut }); setOpen(false) }
  return <div className="picture">
    <div className="trio">{photo && <button type="button" id="crop" onClick={() => setOpen(true)}><Crop/>{t('قص', 'Crop')}</button>}
      <UploadButton id="replace" className="tile" accept={ACCEPT} disabled={busy} onFiles={f => onUpload(id, f)}><ImageUp/>{t('غيّر', 'Change')}</UploadButton>
      <button type="button" id="remove" onClick={() => onRemove(id)}><Trash2/>{t('احذف', 'Remove')}</button></div>
    <Stepper label={t('الحجم', 'Size')} unit={t(' سم', ' cm')} value={item.size} min={4} max={zone(id).max} step={1} onChange={size => put({ size })} less={t('أصغر', 'Smaller')} more={t('أكبر', 'Larger')}/>
    {photo && <label className="check"><input id="cut" type="checkbox" checked={item.cut !== false} onChange={e => put({ cut: e.target.checked })}/>{t('شيل خلفية الصورة', 'Remove the picture background')}</label>}
    {open && <Cropper src={whole} onDone={done} onClose={() => setOpen(false)} t={t}/>}
  </div>
}

// --- the design on the back (the customer's own, or one of the shop's with PICKER) ---
export function BackTool({ design, onPick, onUpload, setItem, onRemove, busy, t }) {
  const it = design.items.back, filled = isFilled(it)
  return <>
    <h1>{t('تصميم الظهر', 'The back design')}</h1>
    {PICKER && <div className="backs">{BACKS.map(b => <button type="button" key={b.id} aria-pressed={it?.art === b.id} onClick={() => onPick(b.id)}><i style={{ background: color(design.body).hex }}><img alt="" src={b.src}/></i><span>{t(b.ar, b.en)}<small>{t('رقم ', 'No. ')}<bdi dir="ltr">{b.no}</bdi></small></span></button>)}</div>}
    {filled ? <><p className="tip">{t('اسحب التصميم على الجاكيت عشان تغيّر مكانه.', 'Drag the design on the jacket to move it.')}</p><PictureTools id="back" item={it} {...{ setItem, onUpload, onRemove, busy, t }}/></>
      : <><UploadButton id="own-back" className="hero-upload" accept={ACCEPT} disabled={busy} onFiles={f => onUpload('back', f)}><ImageUp/><span><strong>{busy ? t('لحظة، نجهّز تصميمك…', 'One moment, preparing your design…') : t('ارفع تصميمك', 'Upload your design')}</strong><small>{t('صورة أو PDF من جوالك', 'A picture or PDF from your phone')}</small></span></UploadButton>
        <p className="tip">{t('ما عندك تصميم؟ اضغط التالي.', 'No design? Press Next.')}</p></>}
  </>
}

// --- texts: type, then every choice is below; the jacket shows it straight away ---
export function TextTool({ design, active, setItem, onType, onSelect, onAdd, onPlace, onRemove, groupName, t }) {
  const item = design.items[active], z = item && zone(active), put = p => setItem(active, p), texts = ALL_ZONES.filter(q => (q.free || q.text) && design.items[q.id]?.text?.trim() && !design.items[q.id].sample)
  return <>
    <h1>{groupName ? t('مكان أسماء المجموعة', 'Where the names go') : t('اكتب على الجاكيت', 'Write on the jacket')}</h1>
    {groupName ? <p className="tip">{t('كلمة «اسم» مثال بس. اسحبها للمكان اللي تبغاه، وكل واحد يكتب اسمه بنفسه.', 'This word is only a sample. Drag it where the names should go. Everyone types their own.')}</p> : <>
      {(texts.length > 1 || (texts.length === 1 && !item)) && <div className="texts" role="group" aria-label={t('النصوص', 'Texts')}>{texts.map(q => <button type="button" key={q.id} dir="auto" aria-pressed={q.id === active} onClick={() => onSelect(q.id)}>{design.items[q.id].text}</button>)}</div>}
      <Field id="text" label={item ? t('النص', 'Text') : t('اسمك أو أي كلمة', 'Your name or any words')} placeholder={t('اكتب هنا', 'Type here')} value={item?.text || ''} maxLength={28} dir="auto" autoComplete="off" onChange={text => item ? put({ text }) : onType(text)}/>
      {!item && <p className="tip">{t('ما تبغى نص؟ اضغط التالي.', 'No text? Press Next.')}</p>}
      {item?.text.trim() && <div className="trio"><button type="button" id="add-text" onClick={onAdd}><Plus/>{t('نص ثاني', 'Another text')}</button><button type="button" id="remove-text" onClick={() => onRemove(active)}><Trash2/>{t('احذف النص', 'Remove text')}</button></div>}</>}
    {item && <>
      {z.free && <div className="block"><Label>{t('المكان', 'Place')}<small>{t('أو اسحبه على الجاكيت', 'or drag it on the jacket')}</small></Label><Chips wrap label={t('المكان', 'Place')} value={active} onChange={onPlace} options={FREE_ZONES.filter(q => q.free === z.free).map(q => [q.id, t(q.place.ar, q.place.en)])}/></div>}
      <Stepper label={t('الحجم', 'Size')} unit="" value={item.size} min={4} max={z.max} step={1} onChange={size => put({ size })} less={t('أصغر', 'Smaller')} more={t('أكبر', 'Larger')}/>
      <div className="block"><Label>{t('الخط', 'Font')}</Label><Chips wrap label={t('الخط', 'Font')} value={item.font} onChange={font => put({ font })} options={FONTS.map(f => [f.id, <span key="f" style={{ fontFamily: f.family, fontSize: 18 }}>{t(f.ar, f.en)}</span>])}/></div>
      <div className="block"><Label>{t('شكل السطر', 'Line shape')}</Label><Chips wrap label={t('شكل السطر', 'Line shape')} value={item.arch ? 40 : 0} onChange={arch => put({ arch })} options={[[0, t('مستقيم', 'Straight')], [40, t('مقوّس', 'Curved')]]}/></div>
      <ColorField label={t('لون النص', 'Text colour')} value={item.main} onChange={main => put({ main })} t={t}/></>}
  </>
}

// --- pictures on the chest and sleeves: every position is a named box ---
export function PicturesTool({ design, active, onSelect, onUpload, setItem, onRemove, busy, t }) {
  const item = active && design.items[active], on = isFilled(item)
  return <>
    <h1>{on ? t('صورة ', 'Picture: ') + t(zone(active).ar, zone(active).en) : t('صور على الصدر والأكمام', 'Pictures on the chest and sleeves')}</h1>
    {on && <><p className="tip">{t('اسحب الصورة على الجاكيت عشان تغيّر مكانها.', 'Drag the picture on the jacket to move it.')}</p><PictureTools key={active} id={active} {...{ item, setItem, onUpload, onRemove, busy, t }}/></>}
    <p className="tip">{on ? t('تبغى صورة ثانية؟ اختار مكانها.', 'Another picture? Choose its place.') : t('اختار المكان وارفع صورة، أو اضغط التالي.', 'Choose a place to upload a picture, or press Next.')}</p>
    <div className="places">{ZONES.filter(z => z.id !== 'back').map(z => { const it = design.items[z.id], label = <span>{t(z.ar, z.en)}</span>
      return isFilled(it) ? <button type="button" key={z.id} aria-pressed={z.id === active} onClick={() => onSelect(z.id)}><Thumb item={it}/>{label}</button>
        : <UploadButton key={z.id} id={'up-' + z.id} accept={ACCEPT} disabled={busy} onFiles={f => onUpload(z.id, f)}><Plus/>{label}</UploadButton> })}</div>
  </>
}
function Thumb({ item }) {
  const letters = useLetters(item.art === 'mono' ? item : null); if (item.kind === 'back') return item.art !== 'mono' || letters ? <img alt="" src={letters || back(item.art).src}/> : <b/>
  if (item.kind === 'image') return <img alt="" src={item.src}/>
  if (item.kind === 'letter') return <b>{item.text}</b>
  return <img alt="" src={item.lib === 'mark' ? markUrl : libUri(LIBRARY.find(l => l.id === item.lib), color(item.main).hex, color(item.detail).hex)}/>
}

export const SizePicker = ({ value, onChange, t }) => <div className="block"><Label>{t('المقاس', 'Size')}</Label><div className="sizes" id="sizes" tabIndex={-1} role="group" aria-label={t('المقاس', 'Size')}>{SIZES.map(s => <button type="button" key={s} aria-pressed={s === value} onClick={() => onChange(s)}>{s}</button>)}</div></div>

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
