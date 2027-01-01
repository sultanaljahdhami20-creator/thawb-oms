import { useEffect, useRef, useState } from 'react'
import { Check, FileArchive, Link2, X } from 'lucide-react'
import { LIBRARY } from './catalog'
import markUrl from './assets/mark.png'

const art = id => 'data:image/svg+xml,' + encodeURIComponent(LIBRARY.find(l => l.id === id).svg('#e05e5c', '#f6ecd6'))
// A flat jacket for the explainer, seen from behind.
function Mini({ name, children, className }) {
  return <svg className={'mini ' + (className || '')} viewBox="0 0 200 190" aria-hidden="true">
    <g className="sl" stroke="#202f4d" strokeWidth="3" strokeLinejoin="round"><path d="M52 34C30 44 20 90 14 146l25 6 20-62zM148 34c22 10 32 56 38 112l-25 6-20-62z"/></g>
    <g className="rb" stroke="#202f4d" strokeWidth="3" strokeLinejoin="round"><path d="m13 146 27 6-3 16-27-6zM187 146l-27 6 3 16 27-6zM50 158h100v18H50zM74 24c8-12 44-12 52 0l-4 10H78z"/></g>
    <path className="bd" stroke="#202f4d" strokeWidth="3" strokeLinejoin="round" d="M76 30c14 8 34 8 48 0l26 8c6 34 4 80 1 121H49c-3-41-5-87 1-121z"/>
    <path d="M50 167h100" stroke="#f6ecd6" strokeWidth="4"/>{name && <text key={name} x="100" y="72" textAnchor="middle">{name}</text>}{children}</svg>
}
function Names() {
  const list = [['SARA', 'S'], ['سالم', 'L'], ['NOOR', 'M'], ['مريم', 'S'], ['OMAR', 'XL']], [i, setI] = useState(0)
  useEffect(() => { const k = setInterval(() => setI(n => n + 1), 800); return () => clearInterval(k) }, [])
  const [name, size] = list[i % list.length]; return <><Mini name={name}><image href={art('x-tiger')} x="72" y="84" width="56" height="56"/></Mini><b className="size" key={i}>{size}</b></>
}
const scenes = t => ({
  group: [
    [t('المسؤول يصمّم الجاكيت', 'The organiser designs the jacket'), t('ألوان وباتشات مرة وحدة للكل.', 'Colours and patches, once for everyone.'), <div className="sc paint" key="a"><Mini name="SENIORS"/>{['x-tiger', 'x-flame', 'x-rocket'].map((id, i) => <img key={id} alt="" src={art(id)} style={{ '--i': i }}/>)}</div>],
    [t('يرسل رابط واحد للمجموعة', 'One link goes to the group'), t('في قروب الواتساب، بدون برنامج ولا تسجيل.', 'In the group chat. No app and no account.'), <div className="sc chat" key="b"><span className="link"><Link2/>{t('رابط دفعة 2027', 'Class of 2027 link')}</span>{[t('وصلني', 'Got it'), t('حلو الجاكيت', 'Love the jacket'), t('سجّلت', 'Signed up')].map((m, i) => <p key={m} style={{ '--i': i }}>{m}</p>)}</div>],
    [t('كل واحد يكتب اسمه ومقاسه', 'Everyone adds their name and size'), t('ويشوف اسمه على الجاكيت قبل ما يرسل.', 'And sees it on the jacket before sending.'), <div className="sc names" key="c"><Names/></div>],
    [t('القائمة تكتمل لوحدها', 'The list fills itself'), t('المسؤول يشوف من سجّل وكم من كل مقاس، بعدها يرسل الطلب.', 'The organiser sees who signed up and the sizes, then sends the order.'), <div className="sc list" key="d">{[['سارة', 'S'], ['سالم', 'L'], ['Noor', 'M'], ['مريم', 'S']].map(([n, s], i) => <div key={n} style={{ '--i': i }}><Check/><span>{n}</span><b>{s}</b></div>)}</div>],
    [t('ثوب يستلم ملف التصنيع', 'THAWB gets the production file'), t('كل باتش بمقاسه الحقيقي، وكل اسم جاهز للتطريز.', 'Every patch at true size and every name ready to stitch.'), <div className="sc make" key="e"><FileArchive/>{[0, 1, 2].map(i => <Mini key={i} name={['SARA', 'سالم', 'NOOR'][i]} className={'k' + i}/>)}</div>],
  ],
  single: [
    [t('اختار الألوان', 'Pick the colours'), t('اضغط على أي جزء من الجاكيت وغيّر لونه.', 'Tap any part of the jacket to recolour it.'), <div className="sc paint" key="f"><Mini/></div>],
    [t('حط باتشاتك', 'Add your patches'), t('ارفع صورتك أو اسحب من الجاهزة على الجاكيت.', 'Upload a picture or drag a ready-made one on.'), <div className="sc paint" key="g"><Mini/>{['x-tiger', 'x-flame', 'x-rocket'].map((id, i) => <img key={id} alt="" src={art(id)} style={{ '--i': i }}/>)}</div>],
    [t('اكتب اسمك وأرسل', 'Add your name and send'), t('يوصلنا طلبك كامل ونأكده معك.', 'We get the full order and confirm it with you.'), <div className="sc names" key="h"><Names/></div>],
  ],
})
// How it works, told like a phone story: it runs by itself, and a tap moves on.
export default function Story({ first = 'group', onClose, onStart, t }) {
  const [kind, setKind] = useState(first), [n, setN] = useState(0), dialog = useRef(null), since = useRef(0), all = scenes(t)[kind], last = n === all.length - 1
  useEffect(() => { const d = dialog.current; d.showModal(); return () => d.close() }, [])
  useEffect(() => { since.current = Date.now() }, [n, kind])
  useEffect(() => { if (last) return; const k = setTimeout(() => setN(n + 1), 4300); return () => clearTimeout(k) }, [n, last, kind])
  return <dialog className="story" ref={dialog} data-n={n % 3} onCancel={e => { e.preventDefault(); onClose() }} aria-label={t('كيف يشتغل الموقع', 'How it works')}>
    <div className="bars">{all.map((_, i) => <i key={kind + i} data-s={i < n ? 'done' : i === n ? 'on' : ''}/>)}</div>
    <header><span className="chips">{[['group', t('طلب جماعي', 'Group order')], ['single', t('جاكيت لي', 'Just for me')]].map(([id, label]) => <button type="button" key={id} aria-pressed={kind === id} onClick={() => { setKind(id); setN(0) }}>{label}</button>)}</span><button type="button" className="icon" aria-label={t('إغلاق', 'Close')} onClick={onClose}><X/></button></header>
    <button type="button" className="scene" key={kind + n} onClick={() => setN(last ? 0 : n + 1)} aria-label={t('التالي', 'Next')}>{all[n][2]}</button>
    <div className="said" aria-live="polite" key={'s' + kind + n}><h2>{all[n][0]}</h2><p>{all[n][1]}</p></div>
    <button type="button" className="primary" onClick={() => { if (!last) setN(n + 1); else if (Date.now() - since.current > 700) onStart(kind) }}>{last ? t('ابدأ التصميم', 'Start designing') : t('التالي', 'Next')}</button>
    <img className="seal" alt="" src={markUrl}/>
  </dialog>
}
