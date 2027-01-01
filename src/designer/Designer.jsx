import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, CirclePlay, Home, Plus, Rotate3d, Trash2, Type, Undo2, User, Users } from 'lucide-react'
import { ALL_ZONES, ZONES, blankItem, ground, zone } from './catalog'
import { PICKER } from './backs'
import { LOOKS, blank, choose, finish, hideSample, newText, placeText, restyle, setName } from './dress'
import { readDesign } from './files'
import { createScene } from './scene'
import { DEFAULT_ALLOW, parseRoute, problem, randomId, today } from './group'
import { isFilled, loadDraft, saveDraft, saveLink, savedLinks } from './order'
import { PREVIEW, getStore } from './store'
import { BackTool, ColorsTool, PicturesTool, References, SizePicker, TextTool } from './tools'
import { JoinPanel, ManagePanel } from './Group'
import { makeDemo } from './demo'
import Story from './Story'
import { Chips, Field, Stepper } from './ui'

const START = PICKER ? LOOKS[0] : blank(LOOKS[0]), GEOMETRY = ['dx', 'dy', 'size', 'rot', 'text', 'font', 'arch']
const VIEWS = [['front', 'أمام', 'Front'], ['right', 'يمين', 'Right'], ['back', 'خلف', 'Back'], ['left', 'يسار', 'Left']]
const INFO = { title: '', organizer: '', phone: '', area: '', notes: '', size: '', quantity: 1, deadline: '', allow: DEFAULT_ALLOW, files: [] }
const routeNow = hasDraft => hasDraft && location.hash === '#design' ? { screen: 'design' } : parseRoute(location.hash)
const go = hash => { location.hash = hash }

export default function Designer() {
  const [lang, setLang] = useState('ar'), ar = lang === 'ar', t = useCallback((a, e) => ar ? a : e, [ar])
  const [draft] = useState(() => { const d = loadDraft(); return d && { ...d, design: finish(d.design, d.kind === 'group') } }), [screen, setScreen] = useState(() => routeNow(!!draft)), [kind, setKind] = useState(draft?.kind || 'single'), [editing, setEditing] = useState(draft?.editing || null)
  const [design, setDesign] = useState(draft?.design || START), [info, setInfo] = useState({ ...INFO, ...draft?.info }), [started, setStarted] = useState(!!draft), [past, setPast] = useState([])
  const [tool, setTool] = useState('colors'), [active, setActive] = useState(null), [view, setView] = useState('heroBack'), [shown, setShown] = useState(null)
  const [progress, setProgress] = useState(0), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sizes, setSizes] = useState({})
  const [look3, setLook] = useState(0), [part, setPart] = useState('body'), [single, setSingle] = useState(false), [below, setBelow] = useState(false), [picked, setPicked] = useState(false), [story, setStory] = useState(null)
  const host = useRef(null), ring = useRef(null), scene = useRef(null), dots = useRef({}), panel = useRef(null), stamp = useRef({ key: '', at: 0 }), from = useRef(null), fresh = useRef(false)
  const home = screen.screen === 'home', designing = screen.screen === 'design', group = kind === 'group'
  const shownDesign = useMemo(() => active === 'name' ? design : hideSample(design), [design, active]), visible = home ? LOOKS[look3] : designing ? shownDesign : shown || START

  // Quick repeats (typing, tapping + several times) collapse into one undo step.
  const change = useCallback((patch, key = Object.keys(patch).join()) => {
    const fresh = stamp.current.key !== key || Date.now() - stamp.current.at > 900; stamp.current = { key, at: Date.now() }
    setDesign(d => { const next = { ...d, ...(typeof patch === 'function' ? patch(d) : patch) }; if (fresh) setPast(p => p.at(-1) === d ? p : [...p.slice(-30), d]); return next })
  }, [])
  // Moving or resizing keeps an automatic patch automatic; changing what it shows makes it the customer's own.
  const setItem = useCallback((id, patch, replace) => change(d => {
    const keys = Object.keys(patch), still = keys.every(k => GEOMETRY.includes(k)) && patch.typed === undefined || (patch.styled && d.items[id]?.auto)
    return { items: { ...d.items, [id]: replace || !d.items[id] ? patch : { ...d.items[id], ...patch, ...(still ? { moved: true } : { auto: false }) } } }
  }, id + Object.keys(patch).join()), [change])
  const removeItem = useCallback(id => change(d => { const items = { ...d.items }; delete items[id]; return { items, off: [...(d.off || []), id] } }, 'remove' + id), [change])
  const recolour = (patch, key) => change(d => restyle({ ...d, ...patch }), key || Object.keys(patch).join())
  const undo = () => { const last = past.at(-1); if (last) { setDesign(last); setPast(past.slice(0, -1)); if (active && !last.items[active]) setActive(null); stamp.current = { key: '', at: 0 } } }
  const look = useCallback((id, item) => { setActive(id); setTool(id === 'back' ? 'back' : zone(id).free || zone(id).text ? 'text' : 'pictures'); scene.current?.view(zone(id).view, id, item); panel.current?.scrollTo(0, 0) }, [])
  const getScene = useCallback(() => scene.current, [])
  const lookAt = useCallback((name, id) => scene.current?.view(name, id), [])

  const latest = useRef({}); useEffect(() => { latest.current = { look, setItem, change, designing, visible, home, tool, design } })
  useEffect(() => {
    let alive = true, made
    createScene(host.current, {
      onPart: (p, at) => { const c = latest.current; if (c.designing && c.tool === 'colors') { from.current = at; setPart(p); setSingle(true) } },
      onPick: id => { const c = latest.current; if (c.designing) c.look(id, c.design.items[id]) },
      onMove: (id, at, from) => { const c = latest.current; if (!c.designing) return; if (from === id) c.setItem(id, at); else { c.change(d => d.items[from] ? placeText(d, from, id, at) : {}, 'place' + id); setActive(id) } }, onView: v => alive && setView(v), onProgress: (a, b) => alive && setProgress(Math.min(1, a / (b || 1800000))),
    }).then(s => { if (!alive) { s.dispose(); return } made = scene.current = s; return s.update(latest.current.visible).then(() => { if (alive) { setReady(true); if (latest.current.home) s.whirl('heroBack', true) } }) }).catch(e => { console.error(e); if (alive) setFailed(true) })
    return () => { alive = false; made?.dispose(); scene.current = null }
  }, [])
  useEffect(() => {
    if (!ready) return; let on = true; const opts = { show: fresh.current, from: from.current }; fresh.current = false
    scene.current.update(visible, opts).then(() => on && setSizes(scene.current?.sizes() || {})); return () => { on = false }
  }, [ready, visible])
  // First screen: a new jacket every few seconds, dressed while it turns.
  useEffect(() => {
    if (!ready || !home || story || picked || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const next = (look3 + 1) % LOOKS.length, k = setTimeout(() => { fresh.current = true; setLook(next); scene.current?.whirl('heroBack', true) }, 6200); return () => clearTimeout(k)
  }, [ready, home, story, picked, look3])
  // Says so when a step has more under the fold.
  useEffect(() => { const e = panel.current; if (!designing || !e) return; const f = () => setBelow(e.scrollHeight - e.clientHeight - e.scrollTop > 40), o = new ResizeObserver(f); f(); o.observe(e); for (const c of e.children) o.observe(c); e.addEventListener('scroll', f, { passive: true }); return () => { o.disconnect(); e.removeEventListener('scroll', f) } }, [designing, tool, single, part, active, kind, design.items])
  useEffect(() => { scene.current?.hold(!!story) }, [story, ready])
  useEffect(() => { scene.current?.ring(ring.current) })
  useEffect(() => { scene.current?.select(designing ? active : null) }, [active, ready, designing])
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = ar ? 'rtl' : 'ltr' }, [lang, ar])
  useEffect(() => { if (!started) return; const k = setTimeout(() => saveDraft({ kind, design, info, editing }), 400); return () => clearTimeout(k) }, [kind, design, info, editing, started])
  useEffect(() => { const f = () => { const r = routeNow(true); setShown(null); setActive(null); fresh.current = true; setPicked(false); setScreen(r); if (r.screen === 'home') scene.current?.whirl('heroBack', true); else scene.current?.whirl(r.screen === 'design' ? 'hero' : 'back') }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const empty = useMemo(() => designing && tool === 'pictures' ? ZONES.filter(z => z.id !== 'back' && !isFilled(design.items[z.id])) : [], [designing, tool, design.items]), emptyKey = empty.map(z => z.id).join()
  useEffect(() => { if (ready) scene.current.setDots(emptyKey ? emptyKey.split(',').map(id => ({ id, el: dots.current[id] })).filter(d => d.el) : []) }, [ready, emptyKey])

  function start(next = 'single') { setDesign(PICKER ? LOOKS[look3] : blank(LOOKS[look3])); setInfo({ ...INFO }); setPast([]); setEditing(null); setKind(next); setStarted(true); setTool('colors'); setActive(null); setSingle(false); go('design') }
  const typeText = text => { const made = newText(design); if (!made) { setError('texts'); return } setError(''); setItem(made.id, { ...made.item, text }, true); setActive(made.id); scene.current?.view('back', made.id, made.item) }
  const anotherText = () => { setError(newText(design) ? '' : 'texts'); if (newText(design)) { setActive(null); document.getElementById('text')?.focus() } }
  const movePlace = to => { const next = placeText(design, active, to); change(d => placeText(d, active, to), 'place' + to); look(to, next.items[to]) }
  const remove = id => { removeItem(id); setActive(null) }
  const placeNames = () => { change(d => setName(d, '', t('اسم', 'NAME')), 'names'); look('name', setName(design, '', ' ').items.name) }
  const turn = by => { setPicked(true); fresh.current = true; setLook(i => (i + by + LOOKS.length) % LOOKS.length); scene.current?.whirl('heroBack', true) }
  function step(id) {
    const first = id === 'back' ? (isFilled(design.items.back) ? 'back' : null) : id === 'text' ? ALL_ZONES.find(z => (z.free || z.text) && design.items[z.id]?.text?.trim() && !design.items[z.id].sample)?.id : null
    setTool(id); setActive(first || null); setError(''); panel.current?.scrollTo(0, 0)
    if (first) scene.current?.view(zone(first).view, first, design.items[first]); else scene.current?.view({ colors: 'hero', pictures: 'hero' }[id] || 'back')
  }
  async function upload(id, [f]) {
    setBusy(true); setError(''); const old = design.items[id], item = { ...(id === 'back' ? { size: 27, dy: 3.6 } : { size: zone(id).size }), ...(isFilled(old) && { size: old.size, dx: old.dx, dy: old.dy, rot: old.rot }) }
    try { const r = await readDesign(f); change(d => restyle({ ...d, pick: id === 'back' ? { ...d.pick, art: null } : d.pick, items: { ...d.items, [id]: blankItem({ ...item, kind: 'image', src: r.src, name: f.name, cut: r.cut, tolerance: 16, inside: false, finish: 'embroidery' }) } }), 'own' + id); look(id, blankItem(item)) } catch { setError('file') } setBusy(false)
  }
  const put = p => setInfo(i => ({ ...i, ...p }))
  const need = [group && !info.title.trim() && [t('اسم المجموعة', 'group name'), 'title'], !group && !info.size && [t('المقاس', 'size'), 'sizes'], !info.organizer.trim() && [t('اسمك', 'your name'), 'organizer'], info.phone.replace(/\D/g, '').length < 8 && [t('الهاتف', 'phone'), 'phone']].filter(Boolean)
  const missing = id => { const el = document.getElementById(id); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.focus({ preventScroll: true }) }
  async function save() {
    setBusy(true); setError('')
    try {
      const store = await getStore(), done = finish(design, group), title = group ? info.title.trim() : t('طلب ', 'Order for ') + info.organizer.trim()
      const { code, key } = editing || { code: randomId(10), key: randomId(28) }
      if (editing) await store.update(code, key, { title, info, design: done }); else await store.create(code, key, { kind, title, info, design: done })
      setEditing({ code, key }); saveLink('m' + code, { title, key, kind }); go(`m-${code}-${key}`); setTimeout(() => { scene.current?.whirl('back'); scene.current?.celebrate() }, 250)
    } catch (e) { setError(e.code || 'offline') } setBusy(false)
  }
  async function demo() { setBusy(true); try { const { code, key } = await makeDemo(await getStore()); go(`m-${code}-${key}`) } catch { setError('offline') } setBusy(false) }
  const pickOn = active && designing && isFilled(design.items[active]), naming = active === 'name' && (group || !!design.items.name?.sample)
  const editOrder = (order, code, key) => { setDesign(order.design); setInfo({ ...INFO, ...order.info, title: order.title }); setKind(order.kind); setEditing({ code, key }); setStarted(true); setPast([]); setTool('colors'); setActive(null); go('design') }

  const STEPS = [['colors', t('الألوان', 'Colours')], ['back', t('الظهر', 'Back')], ['text', t('النص', 'Text')], ['pictures', t('الصور', 'Pictures')], ['order', editing ? t('احفظ', 'Save') : t('الطلب', 'Order')]]
  const at = naming ? 4 : STEPS.findIndex(x => x[0] === tool), Next = ar ? ChevronLeft : ChevronRight, Back = ar ? ChevronRight : ChevronLeft
  const saved = home ? Object.entries(savedLinks()).filter(([k, v]) => k[0] === 'm' && v.key).at(-1) : null

  return <main className="app" data-screen={screen.screen} style={{ '--ground': home ? '#e05e5c' : ground(visible.body) }}>
    <section className="stage" aria-label={t('الجاكيت ثلاثي الأبعاد', '3D jacket')}>
      <div className="canvas" ref={host}/>
      <div className="dots">{empty.map(z => <button type="button" key={z.id} ref={el => { dots.current[z.id] = el }} aria-label={t('أضف هنا: ', 'Add here: ') + t(z.ar, z.en)} onClick={() => document.getElementById('up-' + z.id)?.click()}><Plus/></button>)}</div>
      {pickOn && !['colors', 'order'].includes(tool) && <div className="ring" ref={ring}><button type="button" className="grip" aria-label={t('كبّر ولفّ', 'Resize and turn')} onPointerDown={e => scene.current.grip(e.nativeEvent)}><Rotate3d/></button>{!naming && <button type="button" className="bin" aria-label={t('احذف', 'Remove')} onClick={() => remove(active)}><Trash2/></button>}</div>}
      {home && ready && <nav className="looks" aria-label={t('أمثلة من تصاميمنا', 'Examples of our work')}><button type="button" aria-label={t('السابق', 'Previous')} onClick={() => turn(-1)}><Back/></button><button type="button" aria-label={t('التالي', 'Next')} onClick={() => turn(1)}><Next/></button>
        <p>{LOOKS.map((l, i) => <i key={l.pick.art} data-on={i === look3 || undefined}/>)}</p></nav>}
      <header>
        <span className="brand"><i/><span><strong>THAWB</strong><small>Seniors</small></span></span>
        <span className="tools">
          {!home && <button type="button" className="back-home" onClick={() => go('')}><Home/>{t('الرئيسية', 'Home')}</button>}
          {designing && <button type="button" className="back-home" onClick={undo} disabled={!past.length}><Undo2/>{t('تراجع', 'Undo')}</button>}
          <button type="button" onClick={() => setLang(ar ? 'en' : 'ar')} lang={ar ? 'en' : 'ar'}>{ar ? 'EN' : 'ع'}</button>
        </span>
      </header>
      {!ready && <p className="loading" role="status">{failed ? t('العرض ثلاثي الأبعاد ما اشتغل على هذا الجهاز. جرّب متصفح أحدث.', 'The 3D view could not start on this device. Try a newer browser.') : <>{t('نجهّز الجاكيت', 'Getting the jacket ready')}<progress value={progress} max={1}/></>}</p>}
      {!home && <nav className="views" aria-label={t('زاوية العرض', 'Viewing angle')}>{VIEWS.map(([id, a, e]) => <button type="button" key={id} aria-pressed={view === id || view === { front: 'hero', back: 'heroBack' }[id]} onClick={() => scene.current?.view(id)}>{t(a, e)}</button>)}</nav>}
    </section>

    {home && <section className="home">
      <h1>{t('صمّم سينيور جاكيتك', 'Design your senior jacket')}</h1>
      <p className="lead">{t('اختار الألوان، ارفع تصميمك، واكتب اللي تبغاه. لك وحدك أو للدفعة كلها.', 'Choose the colours, upload your design and add any text. For you or the whole class.')}</p>
      <button type="button" className="primary" id="start" onClick={() => start()}>{t('صمّم جاكيتك', 'Design yours')}<Next/></button>
      <div className="more-ways"><button type="button" onClick={() => setStory('single')}><CirclePlay/>{t('كيف يشتغل؟', 'How it works')}</button>
        {started && <button type="button" onClick={() => { step('colors'); go('design') }}>{t('كمّل تصميمك السابق', 'Continue your design')}</button>}
        {saved && <button type="button" onClick={() => go(`m-${saved[0].slice(1)}-${saved[1].key}`)}>{t('طلبي المحفوظ: ', 'My saved order: ')}{saved[1].title}</button>}
        {PREVIEW && <button type="button" disabled={busy} onClick={demo}>{t('مثال طلب جماعي', 'Sample group')}</button>}</div>
    </section>}
    {story && <Story first={story} t={t} onClose={() => setStory(null)} onStart={k => { setStory(null); start(k) }}/>}

    {designing && <section className="panel">
      <nav className="steps" aria-label={t('خطوات التصميم', 'Design steps')}>{STEPS.map(([id, label], i) => <button type="button" key={id} data-past={i < at || undefined} aria-current={i === at ? 'step' : undefined} onClick={() => step(id)}><b>{i + 1}</b>{label}</button>)}</nav>
      <div className="body" ref={panel}>
        {tool === 'colors' && <ColorsTool {...{ design, part, setPart: p => { setPart(p); scene.current?.view('hero') }, single, setSingle, t }} change={recolour}/>}
        {tool === 'back' && <BackTool {...{ design, busy, setItem, t }} onPick={art => { change(d => choose(d, { art }), 'art' + art); look('back') }} onUpload={upload} onRemove={remove}/>}
        {tool === 'text' && <TextTool {...{ design, active, setItem, t }} groupName={naming} onType={typeText} onSelect={id => look(id, design.items[id])} onAdd={anotherText} onPlace={movePlace} onRemove={remove}/>}
        {tool === 'pictures' && <PicturesTool {...{ design, active, busy, setItem, t }} onSelect={id => look(id, design.items[id])} onUpload={upload} onRemove={remove}/>}
        {tool === 'order' && <>
          <h1>{editing ? t('احفظ التعديلات', 'Save your changes') : t('بيانات الطلب', 'Order details')}</h1>
          {!editing && <div className="who" role="group" aria-label={t('لمن الجاكيت؟', 'Who is it for?')}>
            <button type="button" aria-pressed={!group} onClick={() => setKind('single')}><User/><span><strong>{t('جاكيت لي', 'Just for me')}</strong></span></button>
            <button type="button" aria-pressed={group} onClick={() => setKind('group')}><Users/><span><strong>{t('طلب جماعي', 'Group order')}</strong></span></button></div>}
          {group ? <><p className="tip">{t('نعطيك رابط ترسله للدفعة. كل واحد يكتب اسمه ومقاسه بنفسه.', 'You get a link to send to your class. Everyone adds their own name and size.')}</p>
            <Field id="title" label={t('اسم المجموعة', 'Group name')} placeholder={t('مثال: دفعة 2027', 'For example: Class of 2027')} value={info.title} maxLength={60} dir="auto" onChange={title => put({ title })}/>
            <button type="button" className="extra" id="names" onClick={placeNames}><Type/><span>{t('مكان الأسماء على الجاكيت', 'Where the names go')}<small>{design.items.name?.moved ? t('اخترت المكان', 'You chose the place') : design.items.back ? t('تحت تصميم الظهر، اضغط إذا تبغى تغيّره', 'Under the back design. Tap to change') : t('على الظهر، اضغط إذا تبغى تغيّره', 'On the back. Tap to change')}</small></span><Next/></button></>
            : <SizePicker value={info.size} onChange={size => put({ size })} t={t}/>}
          <Field id="organizer" label={t('اسمك الكامل', 'Your full name')} autoComplete="name" value={info.organizer} maxLength={80} onChange={organizer => put({ organizer })}/>
          <Field id="phone" label={t('رقم الهاتف', 'Phone number')} type="tel" dir="ltr" autoComplete="tel" placeholder="+968" maxLength={20} value={info.phone} onChange={phone => put({ phone })}/>
          {group ? <><Field id="deadline" label={t('آخر يوم للتسجيل', 'Last day to sign up')} hint={t('اختياري', 'optional')} type="date" min={today()} value={info.deadline} onChange={deadline => put({ deadline })}/>
            <label className="check"><input id="allow-patch" type="checkbox" checked={!!info.allow.patch} onChange={e => put({ allow: { ...info.allow, patch: e.target.checked ? 'sleeveR2' : null } })}/>{t('كل واحد يقدر يرفع صورة خاصة فيه', 'Everyone may upload one picture of their own')}</label>
            {info.allow.patch && <div className="block"><p className="label">{t('مكان الصورة الخاصة', 'Where their picture goes')}</p><Chips wrap label={t('مكان الصورة الخاصة', 'Where their picture goes')} value={info.allow.patch} onChange={patch => put({ allow: { ...info.allow, patch } })} options={ZONES.filter(z => z.id !== 'back').map(z => [z.id, t(z.ar, z.en)])}/></div>}</>
            : <Stepper label={t('كم جاكيت؟', 'How many jackets?')} unit="" value={info.quantity} min={1} max={200} step={1} onChange={quantity => put({ quantity })} less={t('أقل', 'Less')} more={t('أكثر', 'More')}/>}
          <Field id="area" label={t('منطقة التوصيل', 'Delivery area')} hint={t('اختياري', 'optional')} value={info.area} maxLength={80} onChange={area => put({ area })}/>
          <Field id="notes" area rows={2} label={t('ملاحظات', 'Notes')} hint={t('اختياري', 'optional')} dir="auto" value={info.notes} maxLength={1000} onChange={notes => put({ notes })}/>
          <References files={info.files} onChange={files => put({ files })} t={t}/>
        </>}
        {error && <p className="error" role="alert">{error === 'texts' ? t('تقدر تحط ٤ نصوص. احذف واحد عشان تضيف غيره.', 'Up to 4 texts. Remove one to add another.') : error === 'file' ? t('ما قدرنا نفتح الملف. جرّب PNG أو JPG أو PDF.', 'Could not open the file. Try PNG, JPG or PDF.') : problem({ code: error }, t)}</p>}
      </div>
      {below && <button type="button" className="below" onClick={() => panel.current.scrollBy({ top: panel.current.clientHeight * .8, behavior: 'smooth' })}><ChevronDown/>{t('باقي تحت', 'More below')}</button>}
      <footer>{at > 0 && !naming && <button type="button" className="secondary" id="prev" onClick={() => step(STEPS[at - 1][0])}>{t('رجوع', 'Previous')}</button>}
        {naming ? <button type="button" className="primary" id="names-done" onClick={() => step('order')}>{t('تم', 'Done')}</button>
          : tool === 'order' ? <button type="button" className="primary" id="save" data-need={need.length > 0 || undefined} disabled={busy} onClick={() => need.length ? missing(need[0][1]) : save()}>{busy ? t('نحفظ…', 'Saving…') : need.length ? t('باقي: ', 'Still needed: ') + need.map(n => n[0]).join(ar ? '، ' : ', ') : editing ? t('احفظ التعديلات', 'Save changes') : group ? t('اعمل رابط المجموعة', 'Create the group link') : t('احفظ الطلب', 'Save the order')}</button>
            : <button type="button" className="primary" id="next" onClick={() => step(STEPS[at + 1][0])}>{t('التالي: ', 'Next: ')}{STEPS[at + 1][1]}<Next/></button>}</footer>
    </section>}

    {(screen.screen === 'join' || screen.screen === 'manage') && <section className="panel"><div className="body" ref={panel}>
      {screen.screen === 'join' ? <JoinPanel key={screen.code} code={screen.code} {...{ t, ar }} show={setShown} look={lookAt}/>
        : <ManagePanel key={screen.code} code={screen.code} secret={screen.key} {...{ t, ar }} show={setShown} look={lookAt} sizes={sizes} scene={getScene} edit={o => editOrder(o, screen.code, screen.key)}/>}
      {PREVIEW && <p className="tip">{t('نسخة تجربة: الطلبات هنا للتجربة فقط.', 'Preview: orders here are only for trying it out.')}</p>}
    </div></section>}
  </main>
}
