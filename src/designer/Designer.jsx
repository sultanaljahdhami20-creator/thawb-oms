import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, CirclePlay, Hand, Home, Move3d, Palette, Plus, Rotate3d, ShoppingBag, Sticker, Trash2, Type, Undo2, User, Users } from 'lucide-react'
import { LOOKS, START, ZONES, ground, textStyle, zone } from './catalog'
import { createScene } from './scene'
import { DEFAULT_ALLOW, parseRoute, problem, randomId, today } from './group'
import { isFilled, loadDraft, saveDraft, saveLink } from './order'
import { PREVIEW, getStore } from './store'
import { ColorsTool, DesignsTool, NameTool, References, SizePicker } from './tools'
import { JoinPanel, ManagePanel } from './Group'
import { makeDemo } from './demo'
import Story from './Story'
import { Chips, Field, Label, Stepper } from './ui'

const VIEWS = [['front', 'أمام', 'Front'], ['right', 'يمين', 'Right'], ['back', 'خلف', 'Back'], ['left', 'يسار', 'Left']]
const INFO = { title: '', organizer: '', phone: '', area: '', notes: '', size: '', quantity: 1, deadline: '', allow: DEFAULT_ALLOW, files: [] }
const routeNow = hasDraft => hasDraft && location.hash === '#design' ? { screen: 'design' } : parseRoute(location.hash)
const go = hash => { location.hash = hash }

export default function Designer() {
  const [lang, setLang] = useState('ar'), ar = lang === 'ar', t = useCallback((a, e) => ar ? a : e, [ar])
  const [draft] = useState(loadDraft), [screen, setScreen] = useState(() => routeNow(!!draft)), [kind, setKind] = useState(draft?.kind || 'single'), [editing, setEditing] = useState(draft?.editing || null)
  const [design, setDesign] = useState(draft?.design || { ...START }), [info, setInfo] = useState({ ...INFO, ...draft?.info }), [started, setStarted] = useState(!!draft), [past, setPast] = useState([])
  const [tool, setTool] = useState('colors'), [active, setActive] = useState(null), [view, setView] = useState('hero'), [shown, setShown] = useState(null)
  const [progress, setProgress] = useState(0), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sizes, setSizes] = useState({})
  const [look3, setLook] = useState(0), [part, setPart] = useState('body'), [story, setStory] = useState(null), [hint, setHint] = useState(null), hinted = useRef(new Set())
  const host = useRef(null), ring = useRef(null), scene = useRef(null), dots = useRef({}), panel = useRef(null), stamp = useRef({ key: '', at: 0 }), from = useRef(null), fresh = useRef(false)
  const home = screen.screen === 'home', designing = screen.screen === 'design', group = kind === 'group'
  const visible = home ? LOOKS[look3] : designing ? design : shown || START

  // Quick repeats (typing, tapping + several times) collapse into one undo step.
  const change = useCallback((patch, key = Object.keys(patch).join()) => {
    const fresh = stamp.current.key !== key || Date.now() - stamp.current.at > 900; stamp.current = { key, at: Date.now() }
    setDesign(d => { const next = { ...d, ...(typeof patch === 'function' ? patch(d) : patch) }; if (fresh) setPast(p => p.at(-1) === d ? p : [...p.slice(-30), d]); return next })
  }, [])
  const setItem = useCallback((id, patch, replace) => change(d => ({ items: { ...d.items, [id]: replace ? patch : { ...d.items[id], ...patch } } }), id + Object.keys(patch).join()), [change])
  const removeItem = useCallback(id => change(d => { const items = { ...d.items }; delete items[id]; return { items } }, 'remove' + id), [change])
  // Moving onto a taken position swaps the two.
  const moveItem = (from, to) => change(d => { const items = { ...d.items }, a = items[from], b = items[to], fit = (i, id) => ({ ...i, dx: 0, dy: 0, size: Math.min(i.size, zone(id).max) }); items[to] = fit(a, to); if (isFilled(b)) items[from] = fit(b, from); else delete items[from]; return { items } }, 'move' + from + to)
  const undo = () => { const last = past.at(-1); if (last) { setDesign(last); setPast(past.slice(0, -1)); setActive(null); stamp.current = { key: '', at: 0 } } }
  const look = useCallback(id => { setActive(id); setTool('designs'); scene.current?.view(zone(id).view, id); panel.current?.scrollTo(0, 0) }, [])
  const getScene = useCallback(() => scene.current, [])
  const lookAt = useCallback((name, id) => scene.current?.view(name, id), [])

  const latest = useRef({}); useEffect(() => { latest.current = { look, setItem, designing, visible, home, tool } })
  useEffect(() => {
    let alive = true, made
    createScene(host.current, {
      onPart: (p, at) => { const c = latest.current; if (c.designing && c.tool === 'colors') { from.current = at; setPart(p) } },
      onPick: id => { const c = latest.current; if (!c.designing) return; if (zone(id).text) { setActive(id); setTool('name') } else { setActive(id); setTool('designs') } },
      onMove: (id, at) => latest.current.designing && latest.current.setItem(id, at), onView: v => alive && setView(v), onProgress: (a, b) => alive && setProgress(Math.min(1, a / (b || 1800000))),
    }).then(s => { if (!alive) { s.dispose(); return } made = scene.current = s; return s.update(latest.current.visible).then(() => { if (alive) { setReady(true); if (latest.current.home) s.whirl(LOOKS[0].view, true) } }) }).catch(e => { console.error(e); if (alive) setFailed(true) })
    return () => { alive = false; made?.dispose(); scene.current = null }
  }, [])
  useEffect(() => {
    if (!ready) return; let on = true; const opts = { show: fresh.current, from: from.current }; fresh.current = false
    scene.current.update(visible, opts).then(() => on && setSizes(scene.current?.sizes() || {})); return () => { on = false }
  }, [ready, visible])
  // First screen: a new jacket every few seconds, dressed while it turns.
  useEffect(() => {
    if (!ready || !home || story || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const next = (look3 + 1) % LOOKS.length, k = setTimeout(() => { fresh.current = true; setLook(next); scene.current?.whirl(LOOKS[next].view, true) }, 6200); return () => clearTimeout(k)
  }, [ready, home, story, look3])
  useEffect(() => { scene.current?.hold(!!story) }, [story, ready])
  useEffect(() => { scene.current?.ring(ring.current) })
  // One short moving hint the first time each tool opens.
  const moment = !designing || !ready ? null : active && isFilled(design.items[active]) && tool === 'designs' ? 'edit' : tool === 'colors' ? 'colors' : tool === 'designs' && !active ? 'designs' : null
  useEffect(() => { if (!moment || hinted.current.has(moment)) return; const a = setTimeout(() => { hinted.current.add(moment); setHint(moment) }, 900), b = setTimeout(() => setHint(null), 7500); return () => { clearTimeout(a); clearTimeout(b); setHint(null) } }, [moment])
  useEffect(() => { scene.current?.select(designing ? active : null) }, [active, ready, designing])
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = ar ? 'rtl' : 'ltr' }, [lang, ar])
  useEffect(() => { if (!started) return; const k = setTimeout(() => saveDraft({ kind, design, info, editing }), 400); return () => clearTimeout(k) }, [kind, design, info, editing, started])
  useEffect(() => { const f = () => { const r = routeNow(true); setShown(null); setActive(null); fresh.current = true; setLook(0); setScreen(r); setHint(null); if (r.screen === 'home') scene.current?.whirl(LOOKS[0].view, true); else if (r.screen === 'design') scene.current?.whirl('hero'); else scene.current?.view('hero') }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const empty = useMemo(() => designing && tool === 'designs' && !active ? ZONES.filter(z => !isFilled(design.items[z.id])) : [], [designing, tool, active, design.items]), emptyKey = empty.map(z => z.id).join()
  useEffect(() => { if (ready) scene.current.setDots(emptyKey ? emptyKey.split(',').map(id => ({ id, el: dots.current[id] })).filter(d => d.el) : []) }, [ready, emptyKey])

  function start(next) {
    if (kind !== next || !started || editing) { setDesign(next === 'group' ? { ...START, items: { name: textStyle('name', t('اسم الشخص', 'NAME')) } } : { ...START }); setInfo({ ...INFO }); setPast([]); setEditing(null) }
    setKind(next); setStarted(true); choose('colors'); go('design')
  }
  function choose(id) { setTool(id); setActive(null); setError(''); panel.current?.scrollTo(0, 0); scene.current?.view({ colors: 'hero', designs: 'front', name: 'back', order: 'hero' }[id]) }
  const put = p => setInfo(i => ({ ...i, ...p }))
  const need = [group && !info.title.trim() && t('اسم المجموعة', 'group name'), !group && !info.size && t('المقاس', 'size'), !info.organizer.trim() && t('اسمك', 'your name'), info.phone.replace(/\D/g, '').length < 8 && t('الهاتف', 'phone')].filter(Boolean)
  async function save() {
    setBusy(true); setError('')
    try {
      const store = await getStore(), title = group ? info.title.trim() : t('طلب ', 'Order for ') + info.organizer.trim()
      const { code, key } = editing || { code: randomId(10), key: randomId(28) }
      if (editing) await store.update(code, key, { title, info, design }); else await store.create(code, key, { kind, title, info, design })
      setEditing({ code, key }); saveLink('m' + code, { title, key, kind }); go(`m-${code}-${key}`); setTimeout(() => { scene.current?.whirl('back'); scene.current?.celebrate() }, 250)
    } catch (e) { setError(e.code || 'offline') } setBusy(false)
  }
  async function demo() { setBusy(true); try { const { code, key } = await makeDemo(await getStore()); go(`m-${code}-${key}`) } catch { setError('offline') } setBusy(false) }
  const aim = (x, y) => scene.current?.target(x, y, Object.keys(design.items))
  const pickOn = active && designing && !zone(active).text && isFilled(design.items[active])
  const editOrder = (order, code, key) => { setDesign(order.design); setInfo({ ...INFO, ...order.info, title: order.title }); setKind(order.kind); setEditing({ code, key }); setStarted(true); setPast([]); choose('colors'); go('design') }

  const TOOLS = [['colors', t('الألوان', 'Colours'), Palette], ['designs', t('الباتشات', 'Patches'), Sticker], ['name', t('الاسم', 'Name'), Type], ['order', editing ? t('احفظ', 'Save') : group ? t('الرابط', 'Get link') : t('اطلب', 'Order'), group ? Users : ShoppingBag]]
  const at = TOOLS.findIndex(x => x[0] === tool), Next = ar ? ChevronLeft : ChevronRight

  const L = LOOKS[look3], tint = home ? L.field : ground(visible.body), steps = TOOLS.length - 1
  const HINTS = { colors: [Hand, t('اضغط على أي جزء من الجاكيت وغيّر لونه', 'Tap any part of the jacket to recolour it')], designs: [Move3d, t('اسحب الباتش وحطه على الجاكيت', 'Drag a patch onto the jacket')], edit: [Rotate3d, t('اسحبه مكانه، ومن الزاوية كبّره ولفّه', 'Drag to move it, use the corner to resize and turn')] }, [HintIcon, hintText] = HINTS[hint] || []

  return <main className="app" data-screen={screen.screen} style={{ '--field': tint }}>
    <section className="stage" aria-label={t('الجاكيت ثلاثي الأبعاد', '3D jacket')}>
      {home ? <div className="poster" aria-hidden="true">{[LOOKS[(look3 + LOOKS.length - 1) % LOOKS.length], L].map((q, i) => <div key={q.word} className={i ? 'wall in' : 'wall'} style={{ background: q.field }}>{[0, 1, 2].map(row => <p key={row} lang={/[a-z]/i.test(q.word) ? 'en' : 'ar'} dir="ltr">{[0, 1].map(k => <span key={k}>{(q.word + '\u00a0\u00a0').repeat(4)}</span>)}</p>)}</div>)}</div>
        : <div className="hoop" aria-hidden="true"><svg viewBox="0 0 400 400"><circle cx="200" cy="200" r="192"/></svg></div>}
      <div className="canvas" ref={host}/>
      <div className="dots">{empty.map(z => <button type="button" key={z.id} ref={el => { dots.current[z.id] = el }} aria-label={t('أضف هنا: ', 'Add here: ') + t(z.ar, z.en)} onClick={() => look(z.id)}><Plus/></button>)}</div>
      {pickOn && <div className="ring" ref={ring}><button type="button" className="grip" aria-label={t('كبّر ولفّ', 'Resize and turn')} onPointerDown={e => scene.current.grip(e.nativeEvent)}><Rotate3d/></button><button type="button" className="bin" aria-label={t('احذف', 'Remove')} onClick={() => { removeItem(active); setActive(null) }}><Trash2/></button></div>}
      {hint && <p className="hint" role="status" key={hint}><HintIcon/>{hintText}</p>}
      <header>
        <span className="brand"><i/><span><strong>THAWB</strong><small>Seniors</small></span></span>
        <span className="tools">
          {designing && <><button type="button" onClick={() => go('')} aria-label={t('البداية', 'Home')} title={t('البداية', 'Home')}><Home/></button><button type="button" onClick={undo} disabled={!past.length} aria-label={t('تراجع', 'Undo')} title={t('تراجع', 'Undo')}><Undo2/></button></>}
          <button type="button" onClick={() => setLang(ar ? 'en' : 'ar')} lang={ar ? 'en' : 'ar'}>{ar ? 'EN' : 'ع'}</button>
        </span>
      </header>
      {!ready && <p className="loading" role="status">{failed ? t('العرض ثلاثي الأبعاد ما اشتغل على هذا الجهاز. جرّب متصفح أحدث.', 'The 3D view could not start on this device. Try a newer browser.') : <>{t('نجهّز الجاكيت', 'Getting the jacket ready')}<progress value={progress} max={1}/></>}</p>}
      {!home && <nav className="views" aria-label={t('زاوية العرض', 'Viewing angle')}>{VIEWS.map(([id, a, e]) => <button type="button" key={id} aria-pressed={view === id} onClick={() => scene.current?.view(id)}>{t(a, e)}</button>)}</nav>}
    </section>

    {home && <section className="home">
      <h1>{t('صمّم سينيور جاكيتك', 'Design your senior jacket')}</h1>
      <div className="ways">
        <button type="button" onClick={() => start('single')}><User/><span><strong>{t('جاكيت لي', 'Just for me')}</strong><small>{t('صمّم واطلب', 'Design and order')}</small></span><Next/></button>
        <button type="button" onClick={() => start('group')}><Users/><span><strong>{t('طلب جماعي', 'Group order')}</strong><small>{t('تصميم واحد، ورابط يسجّل فيه الكل', 'One design, one link for everyone')}</small></span><Next/></button>
      </div>
      <div className="more-ways"><button type="button" onClick={() => setStory('group')}><CirclePlay/>{t('كيف يشتغل؟', 'How it works')}</button>
        {started && <button type="button" onClick={() => go('design')}>{t('كمّل تصميمك', 'Continue')}<Next/></button>}
        {PREVIEW && <button type="button" disabled={busy} onClick={demo}>{t('مثال طلب جماعي', 'Sample group')}</button>}</div>
    </section>}
    {story && <Story first={story} t={t} onClose={() => setStory(null)} onStart={k => { setStory(null); start(k) }}/>}

    {designing && <section className="panel">
      <nav className="steps" aria-label={t('خطوات التصميم', 'Design steps')} style={{ '--done': at / steps }}><i className="thread"/>{TOOLS.map(([id, label, Icon], i) => <button type="button" key={id} data-past={i < at || undefined} aria-current={tool === id ? 'step' : undefined} onClick={() => choose(id)}><span><Icon/></span>{label}</button>)}</nav>
      <div className="body" ref={panel}>
        {tool === 'colors' && <ColorsTool {...{ design, change, part, setPart, t }} onSurprise={() => scene.current?.whirl('hero')}/>}
        {tool === 'designs' && <DesignsTool key={active || 'none'} {...{ design, active, setActive, look, setItem, moveItem, removeItem, aim, t }}/>}
        {tool === 'name' && <NameTool {...{ design, setItem, group, t }}/>}
        {tool === 'order' && <>
          <div className="intro"><h1>{group ? t('جهّز رابط المجموعة', 'Set up the group link') : t('بيانات الطلب', 'Order details')}</h1>{group && <p>{t('كل شخص يفتح الرابط ويكتب اسمه ومقاسه، ويشوف جاكيته. وأنت تشوف القائمة كاملة.', 'Everyone opens the link, adds their name and size and sees their jacket. You see the full list.')}</p>}</div>
          {group ? <>
            <Field id="title" label={t('اسم المجموعة', 'Group name')} placeholder={t('مثال: دفعة 2027', 'For example: Class of 2027')} value={info.title} maxLength={60} dir="auto" onChange={title => put({ title })}/>
            <Field id="deadline" label={t('آخر يوم للتسجيل', 'Last day to sign up')} hint={t('اختياري', 'optional')} type="date" min={today()} value={info.deadline} onChange={deadline => put({ deadline })}/>
            <div className="block"><Label>{t('شو يقدر يغيّر كل شخص؟', 'What can each person change?')}</Label>
              <label className="check"><input id="allow-name" type="checkbox" checked={!!info.allow.name} onChange={e => put({ allow: { ...info.allow, name: e.target.checked } })}/>{t('الاسم على الظهر', 'The name on the back')}</label>
              <label className="check"><input id="allow-patch" type="checkbox" checked={!!info.allow.patch} onChange={e => put({ allow: { ...info.allow, patch: e.target.checked ? 'sleeveR1' : null } })}/>{t('باتش خاص يرفعه بنفسه', 'One patch of their own')}</label>
              {info.allow.patch && <Chips label={t('مكان الباتش الخاص', 'Where their patch goes')} value={info.allow.patch} onChange={patch => put({ allow: { ...info.allow, patch } })} options={ZONES.map(z => [z.id, t(z.ar, z.en)])}/>}</div>
          </> : <><SizePicker value={info.size} onChange={size => put({ size })} t={t}/><Stepper label={t('العدد', 'Quantity')} unit="" value={info.quantity} min={1} max={200} step={1} onChange={quantity => put({ quantity })} less={t('أقل', 'Less')} more={t('أكثر', 'More')}/></>}
          <References files={info.files} onChange={files => put({ files })} t={t}/>
          <Field id="organizer" label={group ? t('اسم المسؤول', 'Organiser’s name') : t('اسمك', 'Your name')} autoComplete="name" value={info.organizer} maxLength={80} onChange={organizer => put({ organizer })}/>
          <Field id="phone" label={t('رقم الهاتف', 'Phone number')} type="tel" dir="ltr" autoComplete="tel" placeholder="+968" maxLength={20} value={info.phone} onChange={phone => put({ phone })}/>
          <Field id="area" label={t('منطقة التوصيل', 'Delivery area')} hint={t('اختياري', 'optional')} value={info.area} maxLength={80} onChange={area => put({ area })}/>
          <Field id="notes" area rows={3} label={t('ملاحظات', 'Notes')} hint={t('اختياري', 'optional')} dir="auto" value={info.notes} maxLength={1000} onChange={notes => put({ notes })}/>
          {error && <p className="error" role="alert">{problem({ code: error }, t)}</p>}
        </>}
      </div>
      <footer>{tool === 'order' ? <button type="button" className="primary" disabled={busy || need.length > 0} onClick={save}>{busy ? t('نحفظ…', 'Saving…') : need.length ? t('باقي: ', 'Still needed: ') + need.join(ar ? '، ' : ', ') : editing ? t('احفظ التعديلات', 'Save changes') : group ? t('اعمل الرابط', 'Create the link') : t('احفظ الطلب', 'Save the order')}</button>
        : <button type="button" className="primary" onClick={() => choose(TOOLS[at + 1][0])}>{t('التالي: ', 'Next: ')}{TOOLS[at + 1][1]}<Next/></button>}</footer>
    </section>}

    {(screen.screen === 'join' || screen.screen === 'manage') && <section className="panel"><div className="body" ref={panel}>
      {screen.screen === 'join' ? <JoinPanel key={screen.code} code={screen.code} {...{ t, ar }} show={setShown} look={lookAt}/>
        : <ManagePanel key={screen.code} code={screen.code} secret={screen.key} {...{ t, ar }} show={setShown} look={lookAt} sizes={sizes} scene={getScene} edit={o => editOrder(o, screen.code, screen.key)}/>}
      {PREVIEW && <p className="tip">{t('نسخة تجربة: الطلبات هنا للتجربة فقط.', 'Preview: orders here are only for trying it out.')}</p>}
    </div></section>}
  </main>
}
