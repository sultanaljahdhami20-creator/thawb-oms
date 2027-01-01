import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Copy, ImageUp, Plus, RotateCcw, Trash2, Undo2 } from 'lucide-react'
import { COLORS, FINISHES, FONTS, GROUPS, LIBRARY, PRESETS, RIBS, SAMPLE, SIZES, TEXT_ZONES, WHATSAPP_NUMBER, ZONES, blankItem, color, zone } from './catalog'
import { createScene } from './scene'
import { readUpload } from './patchArt'
import { describeItem, isFilled, loadDraft, missing, saveDraft, summary, summaryText } from './order'
import markUrl from './assets/mark.png'

const STEPS = [['colors', 'الألوان', 'Colours'], ['patches', 'الباتشز', 'Patches'], ['name', 'الاسم', 'Name'], ['details', 'المقاس والبيانات', 'Size and details'], ['review', 'المراجعة', 'Review']]
const VIEWS = [['front', 'الأمام', 'Front'], ['right', 'الكم اليمين', 'Right sleeve'], ['back', 'الظهر', 'Back'], ['left', 'الكم اليسار', 'Left sleeve']]

function Swatches({ label, value, onChange, t, none }) {
  const chosen = value && color(value)
  return <fieldset className="swatches">
    <legend>{label} <b>{chosen ? t(chosen.ar, chosen.en) : none}</b></legend>
    <div>
      {none && <button type="button" className="none" aria-pressed={!value} aria-label={none} title={none} onClick={() => onChange(null)}/>}
      {COLORS.map(c => <button type="button" key={c.id} style={{ '--c': c.hex }} aria-pressed={c.id === value} aria-label={t(c.ar, c.en)} title={t(c.ar, c.en)} onClick={() => onChange(c.id)}/>)}
    </div>
  </fieldset>
}

function Choice({ label, options, value, onChange }) {
  return <fieldset className="choice"><legend>{label}</legend><div>{options.map(([id, text]) => <button type="button" key={id} aria-pressed={id === value} onClick={() => onChange(id)}>{text}</button>)}</div></fieldset>
}

function Slider({ id, label, value, unit = '', onChange, ...range }) {
  return <label className="slider" htmlFor={id}><span>{label} <b dir="ltr">{value}{unit}</b></span><input id={id} type="range" value={value} onChange={e => onChange(Number(e.target.value))} {...range}/></label>
}

const libUri = (l, a = '#202f4d', b = '#e05e5c') => 'data:image/svg+xml,' + encodeURIComponent(l.svg(a, b))

// Everything that can be changed on one patch.
function PatchEditor({ id, item, set, remove, t }) {
  const z = zone(id), other = id.replace(/^(chest|sleeve)([RL])/, (_, p, s) => p + (s === 'R' ? 'L' : 'R'))
  const [tab, setTab] = useState(item?.kind || 'image'), [busy, setBusy] = useState(false), [error, setError] = useState(''), file = useRef(null)
  const put = patch => set(id, patch)
  const base = { size: z.size, finish: 'embroidery', backing: null }
  async function upload(f) {
    if (!f) return
    if (!f.type.startsWith('image/')) { setError(t('اختر ملف صورة', 'Choose an image file')); return }
    setBusy(true); setError('')
    try { const r = await readUpload(f); set(id, blankItem({ ...base, size: item?.size || z.size, kind: 'image', src: r.src, transparent: r.transparent, cut: !r.transparent, tolerance: 16, inside: true }), true) }
    catch { setError(t('تعذر فتح الصورة. جرّب صيغة PNG أو JPG.', 'This image could not be opened. Try a PNG or JPG.')) }
    setBusy(false)
  }
  const show = item?.kind === tab
  return <div className="editor">
    <Choice label={t('نوع الباتش', 'Patch type')} value={tab} onChange={setTab} options={[['image', t('صورتك', 'Your image')], ['letter', t('حرف أو رقم', 'Letter or number')], ['library', t('جاهز', 'Ready-made')]]}/>
    {tab === 'image' && <>
      <input ref={file} id={'file-' + id} className="hidden" type="file" accept="image/*" onChange={e => { upload(e.target.files[0]); e.target.value = '' }}/>
      <button type="button" className="drop" disabled={busy} onClick={() => file.current.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); upload(e.dataTransfer.files[0]) }}>
        <ImageUp/><span><strong>{busy ? t('جارٍ التجهيز…', 'Preparing…') : show ? t('غيّر الصورة', 'Replace image') : t('ارفع صورة الباتش', 'Upload patch image')}</strong>{t('الخلفية تنشال تلقائياً', 'The background is removed automatically')}</span>
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      {show && <>
        <label className="check"><input id="cut" type="checkbox" checked={item.cut !== false} onChange={e => put({ cut: e.target.checked })}/>{t('إزالة الخلفية', 'Remove background')}</label>
        {item.cut !== false && <>
          <Slider id="tolerance" label={t('قوة الإزالة', 'Removal strength')} min={4} max={50} value={item.tolerance} onChange={tolerance => put({ tolerance })}/>
          <label className="check"><input id="inside" type="checkbox" checked={item.inside !== false} onChange={e => put({ inside: e.target.checked })}/>{t('فرّغ المساحات الداخلية أيضاً', 'Also clear enclosed areas')}</label>
        </>}
      </>}
    </>}
    {tab === 'letter' && <label className="field">{t('الحرف أو الرقم', 'Letter or number')}
      <input id="letter" maxLength={6} dir="auto" value={show ? item.text : ''} placeholder="S" onChange={e => show ? put({ text: e.target.value }) : set(id, blankItem({ ...base, finish: 'chenille', kind: 'letter', text: e.target.value, font: 'graduate', main: 'cream', backing: 'coral' }), true)}/></label>}
    {tab === 'library' && <div className="library">{[...LIBRARY, { id: 'mark', ar: 'شعار ثوب', en: 'THAWB mark' }].map(l => <button type="button" key={l.id} aria-pressed={show && item.lib === l.id} aria-label={t(l.ar, l.en)} title={t(l.ar, l.en)}
      onClick={() => show ? put({ lib: l.id }) : set(id, blankItem({ ...base, kind: 'library', lib: l.id, main: 'navy', detail: 'coral', backing: l.id === 'mark' ? null : 'cream' }), true)}><img alt="" src={l.id === 'mark' ? markUrl : libUri(l)}/></button>)}</div>}
    {show && isFilled(item) && <>
      {tab === 'letter' && <Choice label={t('الخط', 'Font')} value={item.font} onChange={font => put({ font })} options={FONTS.map(f => [f.id, t(f.ar, f.en)])}/>}
      {tab !== 'image' && <Swatches label={t('اللون', 'Colour')} value={item.main} onChange={main => put({ main })} t={t}/>}
      {tab === 'library' && item.lib !== 'mark' && <Swatches label={t('لون التفاصيل', 'Detail colour')} value={item.detail} onChange={detail => put({ detail })} t={t}/>}
      <Look {...{ item, put, t, z }}/>
      <div className="row">
        {other !== id && <button type="button" className="quiet" onClick={() => set(other, { ...item, dx: -item.dx, rot: -item.rot }, true)}><Copy/>{t('انسخه للجهة الثانية', 'Copy to other side')}</button>}
        <button type="button" className="quiet danger" onClick={() => remove(id)}><Trash2/>{t('احذف الباتش', 'Remove patch')}</button>
      </div>
    </>}
  </div>
}

function Look({ item, put, t, z }) {
  return <>
    <Choice label={t('طريقة التنفيذ', 'Finish')} value={item.finish} onChange={finish => put({ finish })} options={FINISHES.map(f => [f[0], t(f[1], f[2])])}/>
    <Swatches label={t('حافة اللباد', 'Felt border')} value={item.backing} none={t('بدون', 'None')} onChange={backing => put({ backing })} t={t}/>
    <Slider id={'size-' + z.id} label={t('الحجم', 'Size')} unit={t(' سم', ' cm')} min={4} max={z.max} step={.5} value={item.size} onChange={size => put({ size })}/>
    <Slider id={'rot-' + z.id} label={t('الميلان', 'Rotation')} unit="°" min={-45} max={45} value={item.rot} onChange={rot => put({ rot })}/>
    <p className="tip">{t('اسحب الباتش على الجاكيت عشان تغيّر مكانه.', 'Drag the patch on the jacket to move it.')}
      {(item.dx || item.dy || item.rot) ? <button type="button" onClick={() => put({ dx: 0, dy: 0, rot: 0 })}>{t('رجّعه للوسط', 'Reset position')}</button> : null}</p>
  </>
}

export default function Designer() {
  const [lang, setLang] = useState('ar'), ar = lang === 'ar', t = useCallback((a, e) => ar ? a : e, [ar])
  const [design, setDesign] = useState(() => loadDraft() || SAMPLE), [past, setPast] = useState([])
  const [step, setStep] = useState('colors'), [active, setActive] = useState(null), [view, setView] = useState('hero')
  const [progress, setProgress] = useState(0), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [shots, setShots] = useState([]), [sizes, setSizes] = useState({}), [copied, setCopied] = useState('')
  const host = useRef(null), scene = useRef(null), dots = useRef({}), panel = useRef(null), stamp = useRef({ key: '', at: 0 })

  // Slider drags and typing collapse into one undo step.
  const change = useCallback((patch, key = Object.keys(patch).join()) => {
    const fresh = stamp.current.key !== key || Date.now() - stamp.current.at > 900; stamp.current = { key, at: Date.now() }
    setDesign(d => { const next = { ...d, ...(typeof patch === 'function' ? patch(d) : patch) }; if (fresh) setPast(p => p.at(-1) === d ? p : [...p.slice(-30), d]); return next })
  }, [])
  const setItem = useCallback((id, patch, replace) => change(d => ({ items: { ...d.items, [id]: replace ? patch : { ...d.items[id], ...patch } } }), id + Object.keys(patch).join()), [change])
  const removeItem = id => change(d => { const items = { ...d.items }; delete items[id]; return { items } }, 'remove' + id)
  const undo = () => { const last = past.at(-1); if (last) { setDesign(last); setPast(past.slice(0, -1)); stamp.current = { key: '', at: 0 } } }

  const open = useCallback((id, fly = true) => {
    setActive(id); const text = zone(id).text; setStep(text ? 'name' : 'patches'); if (fly) scene.current?.view(zone(id).view, id)
    requestAnimationFrame(() => document.getElementById('edit-' + id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }, [])
  const handlers = useRef({}), latest = useRef(design); useEffect(() => { handlers.current = { open, setItem }; latest.current = design })

  useEffect(() => {
    let alive = true, made
    createScene(host.current, {
      onPick: id => handlers.current.open(id, false), onMove: (id, at) => handlers.current.setItem(id, at), onView: v => alive && setView(v),
      onProgress: (a, b) => alive && setProgress(Math.min(1, a / (b || 1800000))),
    }).then(s => { if (!alive) { s.dispose(); return } made = scene.current = s; return s.update(latest.current).then(() => alive && setReady(true)) }).catch(e => { console.error(e); if (alive) setFailed(true) })
    return () => { alive = false; made?.dispose(); scene.current = null }
  }, [])
  useEffect(() => { if (ready) scene.current.update(design) }, [ready, design])
  useEffect(() => { const k = setTimeout(() => saveDraft(design), 400); return () => clearTimeout(k) }, [design])
  useEffect(() => { scene.current?.select(active) }, [active, ready])
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = ar ? 'rtl' : 'ltr' }, [lang, ar])
  const empty = step === 'patches' ? ZONES.filter(z => !isFilled(design.items[z.id])) : [], emptyKey = empty.map(z => z.id).join()
  useEffect(() => { if (ready) scene.current.setDots(emptyKey ? emptyKey.split(',').map(id => ({ id, el: dots.current[id] })).filter(d => d.el) : []) }, [ready, emptyKey])

  function goStep(next) {
    setStep(next); setActive(null); panel.current?.scrollTo(0, 0)
    const s = scene.current; if (!s) return
    if (next === 'review') { s.update(design).then(() => { if (scene.current) { setShots(scene.current.snapshots()); setSizes(scene.current.sizes()) } }); s.view('hero') }
    else s.view({ colors: 'hero', patches: 'front', name: 'back', details: 'hero' }[next])
  }
  const index = STEPS.findIndex(s => s[0] === step), Next = ar ? ArrowLeft : ArrowRight
  const need = missing(design, ar), text = summaryText(design, ar, sizes)
  async function copy() { try { await navigator.clipboard.writeText(text); setCopied('ok') } catch { setCopied('no') } setTimeout(() => setCopied(''), 2500) }
  const field = (key, label, props = {}) => <label className="field">{label}<input id={key} value={design[key]} onChange={e => change({ [key]: e.target.value })} {...props}/></label>

  return <main className="designer" data-step={step}>
    <section className="stage" aria-label={t('الجاكيت ثلاثي الأبعاد', '3D jacket')}>
      <div className="canvas" ref={host}/>
      <div className="dots">{empty.map(z => <button type="button" key={z.id} ref={el => { dots.current[z.id] = el }} aria-label={t('أضف باتش: ', 'Add patch: ') + t(z.ar, z.en)} onClick={() => open(z.id)}><Plus/></button>)}</div>
      <header>
        <span className="brand"><i/><span><strong>THAWB</strong><small>Seniors</small></span></span>
        <span className="tools">
          <button type="button" onClick={undo} disabled={!past.length} aria-label={t('تراجع', 'Undo')} title={t('تراجع', 'Undo')}><Undo2/></button>
          <button type="button" onClick={() => setLang(ar ? 'en' : 'ar')} lang={ar ? 'en' : 'ar'}>{ar ? 'English' : 'عربي'}</button>
        </span>
      </header>
      {!ready && <p className="loading" role="status">{failed ? t('تعذر تشغيل العرض ثلاثي الأبعاد على هذا الجهاز. جرّب متصفحاً أحدث.', 'The 3D view could not start on this device. Try a newer browser.') : <>{t('جاري تجهيز جاكيتك', 'Getting your jacket ready')}<progress value={progress} max={1}/></>}</p>}
      <nav className="views" aria-label={t('زاوية العرض', 'Viewing angle')}>{VIEWS.map(([id, a, e]) => <button type="button" key={id} aria-pressed={view === id} onClick={() => scene.current?.view(id)}>{t(a, e)}</button>)}</nav>
    </section>

    <section className="panel">
      <nav className="steps" aria-label={t('خطوات التصميم', 'Design steps')}>{STEPS.map(([id, a, e]) => <button type="button" key={id} aria-current={step === id ? 'step' : undefined} onClick={() => goStep(id)}>{t(a, e)}</button>)}</nav>
      <div className="body" ref={panel}>
        {step === 'colors' && <>
          <h1>{t('صمّم سينيور جاكيتك', 'Design your senior jacket')}</h1>
          <p className="lead">{t('لفّ الجاكيت بإصبعك وشوفه من كل جهة. هذا تصميم تجريبي، غيّر فيه اللي تبيه.', 'Turn the jacket to see every side. This is a sample design, so change anything you like.')}</p>
          <div className="presets">{PRESETS.map(p => { const keys = ['body', 'sleeves', 'rib', 'ribStyle', 'stripe', 'snaps'], on = keys.every(k => p[k] === design[k]); return <button type="button" key={p.en} aria-pressed={on} onClick={() => change(Object.fromEntries(keys.map(k => [k, p[k]])), 'preset' + p.en)}>
            <i style={{ '--a': color(p.body).hex, '--b': color(p.sleeves).hex, '--c': color(p.stripe).hex, '--d': color(p.rib).hex }}/>{t(p.ar, p.en)}</button> })}</div>
          <Swatches label={t('لون الجاكيت', 'Jacket')} value={design.body} onChange={body => change({ body })} t={t}/>
          <Swatches label={t('لون الأكمام', 'Sleeves')} value={design.sleeves} onChange={sleeves => change({ sleeves })} t={t}/>
          <Swatches label={t('لون الريب', 'Ribbing')} value={design.rib} onChange={rib => change({ rib })} t={t}/>
          <fieldset className="ribs"><legend>{t('شكل الريب', 'Ribbing style')}</legend><div>{RIBS.map(r => <button type="button" key={r.id} aria-pressed={r.id === design.ribStyle} onClick={() => change({ ribStyle: r.id })}>
            <i style={{ background: color(design.rib).hex }}>{r.bands.map(([c, w]) => <span key={c} style={{ top: (c - w / 2) * 100 + '%', height: w * 100 + '%', background: color(design.stripe).hex }}/>)}</i>{t(r.ar, r.en)}</button>)}</div></fieldset>
          {design.ribStyle !== 'plain' && <Swatches label={t('لون خطوط الريب', 'Stripe colour')} value={design.stripe} onChange={stripe => change({ stripe })} t={t}/>}
          <Swatches label={t('لون الكباسات', 'Snaps')} value={design.snaps} onChange={snaps => change({ snaps })} t={t}/>
        </>}

        {step === 'patches' && <>
          <div className="title"><h2>{t('وين تبي الباتشز؟', 'Where do the patches go?')}</h2>
            {ZONES.some(z => design.items[z.id]) && <button type="button" className="quiet" onClick={() => { setActive(null); change(d => ({ items: Object.fromEntries(TEXT_ZONES.filter(z => d.items[z.id]).map(z => [z.id, d.items[z.id]])) }), 'clear') }}><RotateCcw/>{t('امسح الكل', 'Clear all')}</button>}</div>
          <p className="lead">{t('اختر مكان من القائمة، أو اضغط علامة + على الجاكيت.', 'Choose a position from the list, or tap a + on the jacket.')}</p>
          {GROUPS.map(([g, a, e]) => <div className="group" key={g}><h3>{t(a, e)}</h3>{ZONES.filter(z => z.group === g).map(z => { const item = design.items[z.id], on = active === z.id; return <div className="slot" key={z.id} id={'edit-' + z.id} data-open={on}>
            <button type="button" className="slot-head" aria-expanded={on} onClick={() => on ? setActive(null) : open(z.id)}>
              <strong>{t(z.ar, z.en)}</strong><small>{isFilled(item) ? describeItem(item, ar) : t('فاضي', 'Empty')}</small>{isFilled(item) ? <Check/> : <Plus/>}</button>
            {on && <PatchEditor key={z.id + (item?.kind || '')} id={z.id} item={item} set={setItem} remove={removeItem} t={t}/>}
          </div> })}</div>)}
        </>}

        {step === 'name' && <>
          <h2>{t('الاسم على الظهر', 'Name on the back')}</h2>
          <p className="lead">{t('اكتب بالعربي أو الإنجليزي وشوفه على الجاكيت مباشرة.', 'Write in Arabic or English and see it on the jacket right away.')}</p>
          {TEXT_ZONES.map(z => { const item = design.items[z.id] || blankItem({ kind: 'text', text: '', font: 'graduate', main: 'cream', arch: z.id === 'name' ? 40 : 0, size: z.size }); const put = p => setItem(z.id, { ...item, ...p }, true); return <div className="text-zone" key={z.id} id={'edit-' + z.id}>
            <label className="field big">{t(z.ar, z.en)}<input id={'text-' + z.id} dir="auto" maxLength={24} value={item.text} placeholder={z.id === 'name' ? t('اسمك', 'Your name') : 'CLASS OF 2027'} onFocus={() => { if (active !== z.id) { setActive(z.id); scene.current?.view('back') } }} onChange={e => put({ text: e.target.value })}/></label>
            {item.text.trim() && <>
              <Choice label={t('الخط', 'Font')} value={item.font} onChange={font => put({ font })} options={FONTS.map(f => [f.id, t(f.ar, f.en)])}/>
              <Swatches label={t('لون الكتابة', 'Lettering')} value={item.main} onChange={main => put({ main })} t={t}/>
              <Slider id={'arch-' + z.id} label={t('التقوّس', 'Arch')} unit="%" min={0} max={100} step={5} value={item.arch} onChange={arch => put({ arch })}/>
              <Look {...{ item, put, t, z }}/></>}
          </div> })}
        </>}

        {step === 'details' && <>
          <h2>{t('المقاس والبيانات', 'Size and details')}</h2>
          <Choice label={t('المقاس', 'Size')} value={design.size} onChange={size => change({ size })} options={SIZES.map(s => [s, s])}/>
          <label className="field">{t('العدد', 'Quantity')}<input id="quantity" type="number" inputMode="numeric" min={1} max={500} value={design.quantity} onChange={e => change({ quantity: Math.max(1, Math.min(500, Math.round(Number(e.target.value)) || 1)) })}/></label>
          {field('customer', t('اسمك', 'Your name'), { autoComplete: 'name' })}
          {field('phone', t('رقم الهاتف', 'Phone number'), { type: 'tel', dir: 'ltr', autoComplete: 'tel', placeholder: '+968' })}
          {field('area', t('منطقة التوصيل', 'Delivery area'))}
          <label className="field">{t('ملاحظات', 'Notes')}<textarea id="notes" rows={4} dir="auto" value={design.notes} placeholder={t('أي تفاصيل تبينا ننتبه لها', 'Anything we should know')} onChange={e => change({ notes: e.target.value })}/></label>
        </>}

        {step === 'review' && <>
          <h2>{t('راجع جاكيتك', 'Review your jacket')}</h2>
          <div className="shots">{shots.map((s, i) => <figure key={i}><img src={s} alt=""/><figcaption>{t(...[['الأمام', 'Front'], ['الظهر', 'Back'], ['الكم اليمين', 'Right sleeve'], ['الكم اليسار', 'Left sleeve']][i])}</figcaption></figure>)}</div>
          <dl>{summary(design, ar, sizes).map(([k, v]) => <div key={k}><dt>{k}</dt><dd dir="auto">{v}</dd></div>)}</dl>
          {need.length > 0 && <p className="error">{t('باقي تكمل: ', 'Still needed: ')}{need.join(t('، ', ', '))} <button type="button" onClick={() => goStep('details')}>{t('أكملها', 'Complete')}</button></p>}
          <div className="send">
            {need.length ? null : <a className="primary" href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">{t('أرسل الطلب على واتساب', 'Send order on WhatsApp')}</a>}
            <button type="button" className="secondary" onClick={copy}><Copy/>{copied === 'ok' ? t('انتسخ', 'Copied') : copied === 'no' ? t('ما قدرنا ننسخه', 'Could not copy') : t('انسخ تفاصيل الطلب', 'Copy order details')}</button>
          </div>
          <p className="tip">{t('واتساب يرسل التفاصيل مكتوبة. اضغط مطولاً على أي صورة فوق عشان تحفظها وترفقها.', 'WhatsApp sends the written details. Press and hold any picture above to save and attach it.')}</p>
        </>}
      </div>
      {index < STEPS.length - 1 && <footer><button type="button" className="primary" onClick={() => goStep(STEPS[index + 1][0])}>{t('التالي: ', 'Next: ')}{t(STEPS[index + 1][1], STEPS[index + 1][2])}<Next/></button></footer>}
    </section>
  </main>
}
