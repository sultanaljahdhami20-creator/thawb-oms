import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Home, ImageUp, Palette, Plus, ShoppingBag, Type, Undo2, User, Users } from 'lucide-react'
import { SAMPLE, START, ZONES, textStyle, zone } from './catalog'
import { createScene } from './scene'
import { DEFAULT_ALLOW, parseRoute, problem, randomId, today } from './group'
import { isFilled, loadDraft, saveDraft, saveLink } from './order'
import { PREVIEW, getStore } from './store'
import { ColorsTool, DesignsTool, NameTool, References, SizePicker } from './tools'
import { JoinPanel, ManagePanel } from './Group'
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
  const host = useRef(null), scene = useRef(null), dots = useRef({}), panel = useRef(null), stamp = useRef({ key: '', at: 0 })
  const designing = screen.screen === 'design', group = kind === 'group'
  const visible = screen.screen === 'home' ? SAMPLE : designing ? design : shown || START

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
  const lookAt = useCallback((name, id) => scene.current?.view(name, id), [])

  const latest = useRef({}); useEffect(() => { latest.current = { look, setItem, designing, visible, home: screen.screen === 'home' } })
  useEffect(() => {
    let alive = true, made
    createScene(host.current, {
      onPick: id => { const c = latest.current; if (!c.designing) return; if (zone(id).text) { setActive(id); setTool('name') } else { setActive(id); setTool('designs') } },
      onMove: (id, at) => latest.current.designing && latest.current.setItem(id, at), onView: v => alive && setView(v), onProgress: (a, b) => alive && setProgress(Math.min(1, a / (b || 1800000))),
    }).then(s => { if (!alive) { s.dispose(); return } made = scene.current = s; return s.update(latest.current.visible).then(() => { if (alive) { setReady(true); if (latest.current.home) s.spin() } }) }).catch(e => { console.error(e); if (alive) setFailed(true) })
    return () => { alive = false; made?.dispose(); scene.current = null }
  }, [])
  useEffect(() => { if (!ready) return; let on = true; scene.current.update(visible).then(() => on && setSizes(scene.current?.sizes() || {})); return () => { on = false } }, [ready, visible])
  useEffect(() => { scene.current?.select(designing ? active : null) }, [active, ready, designing])
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = ar ? 'rtl' : 'ltr' }, [lang, ar])
  useEffect(() => { if (!started) return; const k = setTimeout(() => saveDraft({ kind, design, info, editing }), 400); return () => clearTimeout(k) }, [kind, design, info, editing, started])
  useEffect(() => { const f = () => { const r = routeNow(true); setShown(null); setActive(null); setScreen(r); if (r.screen === 'home') scene.current?.spin(); else scene.current?.view('hero') }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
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
      setEditing({ code, key }); saveLink('m' + code, { title, key, kind }); go(`m-${code}-${key}`)
    } catch (e) { setError(e.code || 'offline') } setBusy(false)
  }
  const editOrder = (order, code, key) => { setDesign(order.design); setInfo({ ...INFO, ...order.info, title: order.title }); setKind(order.kind); setEditing({ code, key }); setStarted(true); setPast([]); choose('colors'); go('design') }

  const TOOLS = [['colors', t('الألوان', 'Colours'), Palette], ['designs', t('التصاميم', 'Designs'), ImageUp], ['name', t('الاسم', 'Name'), Type], ['order', editing ? t('احفظ', 'Save') : group ? t('الرابط', 'Get link') : t('اطلب', 'Order'), group ? Users : ShoppingBag]]
  const at = TOOLS.findIndex(x => x[0] === tool), Next = ar ? ChevronLeft : ChevronRight

  return <main className="app" data-screen={screen.screen}>
    <section className="stage" aria-label={t('الجاكيت ثلاثي الأبعاد', '3D jacket')}>
      <div className="canvas" ref={host}/>
      <div className="dots">{empty.map(z => <button type="button" key={z.id} ref={el => { dots.current[z.id] = el }} aria-label={t('أضف هنا: ', 'Add here: ') + t(z.ar, z.en)} onClick={() => look(z.id)}><Plus/></button>)}</div>
      <header>
        <span className="brand"><i/><span><strong>THAWB</strong><small>Seniors</small></span></span>
        <span className="tools">
          {designing && <><button type="button" onClick={() => go('')} aria-label={t('البداية', 'Home')} title={t('البداية', 'Home')}><Home/></button><button type="button" onClick={undo} disabled={!past.length} aria-label={t('تراجع', 'Undo')} title={t('تراجع', 'Undo')}><Undo2/></button></>}
          <button type="button" onClick={() => setLang(ar ? 'en' : 'ar')} lang={ar ? 'en' : 'ar'}>{ar ? 'EN' : 'ع'}</button>
        </span>
      </header>
      {!ready && <p className="loading" role="status">{failed ? t('العرض ثلاثي الأبعاد ما اشتغل على هذا الجهاز. جرّب متصفح أحدث.', 'The 3D view could not start on this device. Try a newer browser.') : <>{t('نجهّز الجاكيت', 'Getting the jacket ready')}<progress value={progress} max={1}/></>}</p>}
      {screen.screen !== 'home' && <nav className="views" aria-label={t('زاوية العرض', 'Viewing angle')}>{VIEWS.map(([id, a, e]) => <button type="button" key={id} aria-pressed={view === id} onClick={() => scene.current?.view(id)}>{t(a, e)}</button>)}</nav>}
    </section>

    {screen.screen === 'home' && <section className="home">
      <h1>{t('صمّم سينيور جاكيتك', 'Design your senior jacket')}</h1>
      <div className="ways">
        <button type="button" onClick={() => start('single')}><User/><span><strong>{t('جاكيت لي', 'Just for me')}</strong><small>{t('صمّم واطلب', 'Design and order')}</small></span><Next/></button>
        <button type="button" onClick={() => start('group')}><Users/><span><strong>{t('طلب جماعي', 'Group order')}</strong><small>{t('تصميم واحد، ورابط يسجّل فيه الكل', 'One design, one link for everyone')}</small></span><Next/></button>
      </div>
      {started && <button type="button" className="resume" onClick={() => go('design')}>{t('كمّل آخر تصميم', 'Continue your last design')}<Next/></button>}
    </section>}

    {designing && <section className="panel">
      <nav className="dock" aria-label={t('أدوات التصميم', 'Design tools')}>{TOOLS.map(([id, label, Icon]) => <button type="button" key={id} aria-current={tool === id ? 'step' : undefined} data-final={id === 'order' || undefined} onClick={() => choose(id)}><Icon/>{label}</button>)}</nav>
      <div className="body" ref={panel}>
        {tool === 'colors' && <ColorsTool {...{ design, change, t }}/>}
        {tool === 'designs' && <DesignsTool key={active || 'none'} {...{ design, active, setActive, look, setItem, moveItem, removeItem, t }}/>}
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
        : <button type="button" className="primary" onClick={() => choose(TOOLS[at + 1][0])}>{t('التالي', 'Next')}<Next/></button>}</footer>
    </section>}

    {(screen.screen === 'join' || screen.screen === 'manage') && <section className="panel"><div className="body" ref={panel}>
      {screen.screen === 'join' ? <JoinPanel key={screen.code} code={screen.code} {...{ t, ar }} show={setShown} look={lookAt}/>
        : <ManagePanel key={screen.code} code={screen.code} secret={screen.key} {...{ t, ar }} show={setShown} look={lookAt} sizes={sizes} edit={o => editOrder(o, screen.code, screen.key)}/>}
      {PREVIEW && <p className="tip">{t('نسخة تجربة: الطلبات هنا للتجربة فقط.', 'Preview: orders here are only for trying it out.')}</p>}
    </div></section>}
  </main>
}
