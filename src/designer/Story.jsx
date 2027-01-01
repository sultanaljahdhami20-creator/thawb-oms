import { useEffect, useRef, useState } from 'react'
import { Check, FileArchive, Link2, X } from 'lucide-react'
import { PRESETS } from './catalog'
import { LOOKS } from './dress'
import JacketBack from './JacketBack'
import markUrl from './assets/mark.png'

const A = LOOKS[0], jk = (i, name) => <JacketBack {...LOOKS[i]} art={LOOKS[i].pick.art} name={name}/>
// Turns through a list, for the scenes where something changes.
function Turns({ list, ms = 900 }) {
  const [i, setI] = useState(0); useEffect(() => { const k = setInterval(() => setI(n => n + 1), ms); return () => clearInterval(k) }, [ms]); return list[i % list.length]
}
const named = [['SARA', 'S'], ['سالم', 'L'], ['NOOR', 'M'], ['مريم', 'S']].map(([n, s]) => <div className="turn" key={n}>{jk(0, n)}<b className="size">{s}</b></div>)
const designs = [0, 1, 4, 3].map(i => <div className="turn" key={i}>{jk(i)}</div>)
const dyed = [0, 2, 4, 10].map(i => <div className="turn" key={i}><JacketBack {...PRESETS[i]} art={A.pick.art}/></div>)
const scenes = t => ({
  group: [
    [t('المسؤول يصمّم الجاكيت', 'The organiser designs the jacket'), t('تصميم واحد وألوان وحدة للكل.', 'One design and one set of colours for everyone.'), <div className="sc" key="a"><Turns list={designs}/></div>],
    [t('يرسل رابط واحد للمجموعة', 'One link goes to the group'), t('في قروب الواتساب، بدون برنامج ولا تسجيل.', 'In the group chat. No app and no account.'), <div className="sc chat" key="b"><span className="link"><Link2/>{t('رابط دفعة 2027', 'Class of 2027 link')}</span>{[t('وصلني', 'Got it'), t('حلو الجاكيت', 'Love the jacket'), t('سجّلت', 'Signed up')].map((m, i) => <p key={m} style={{ '--i': i }}>{m}</p>)}</div>],
    [t('كل واحد يكتب اسمه ومقاسه', 'Everyone adds their name and size'), t('ويشوف اسمه على الجاكيت قبل ما يرسل.', 'And sees it on the jacket before sending.'), <div className="sc names" key="c"><Turns list={named}/></div>],
    [t('القائمة تكتمل لوحدها', 'The list fills itself'), t('المسؤول يشوف من سجّل وكم من كل مقاس، بعدها يرسل الطلب.', 'The organiser sees who signed up and the sizes, then sends the order.'), <div className="sc list" key="d">{[['سارة', 'S'], ['سالم', 'L'], ['Noor', 'M'], ['مريم', 'S']].map(([n, s], i) => <div key={n} style={{ '--i': i }}><Check/><span>{n}</span><b>{s}</b></div>)}</div>],
    [t('ثوب يستلم ملف التصنيع', 'THAWB gets the production file'), t('٣ صفحات: الجاكيت والباتشات والأسماء.', 'Three pages: the jacket, the patches and the names.'), <div className="sc make" key="e"><FileArchive/>{[0, 1, 2].map(i => <span key={i} className={'k' + i}>{jk(0, ['SARA', 'سالم', 'NOOR'][i])}</span>)}</div>],
  ],
  single: [
    [t('ارفع تصميم الظهر', 'Upload the back design'), t('صورة أو PDF، وتشوفها على الجاكيت مباشرة.', 'A picture or PDF, shown on the jacket straight away.'), <div className="sc" key="f"><Turns list={designs}/></div>],
    [t('اختار الألوان', 'Choose the colours'), t('كل طقم ألوان مكتوب اسمه تحته.', 'Every colour set has its name under it.'), <div className="sc" key="g"><Turns list={dyed}/></div>],
    [t('اكتب اسمك وأرسل', 'Add your name and send'), t('يوصلنا طلبك كامل ونأكده معك.', 'We get the full order and confirm it with you.'), <div className="sc names" key="h"><Turns list={named}/></div>],
  ],
})
// How it works, told like a phone story: it runs by itself, and a tap moves on.
export default function Story({ first = 'single', onClose, onStart, t }) {
  const [kind, setKind] = useState(first), [n, setN] = useState(0), dialog = useRef(null), since = useRef(0), all = scenes(t)[kind], last = n === all.length - 1
  useEffect(() => { const d = dialog.current; d.showModal(); return () => d.close() }, [])
  useEffect(() => { since.current = Date.now() }, [n, kind])
  useEffect(() => { if (last) return; const k = setTimeout(() => setN(n + 1), 4300); return () => clearTimeout(k) }, [n, last, kind])
  return <dialog className="story" ref={dialog} data-n={n % 3} onCancel={e => { e.preventDefault(); onClose() }} aria-label={t('كيف يشتغل الموقع', 'How it works')}>
    <div className="bars">{all.map((_, i) => <i key={kind + i} data-s={i < n ? 'done' : i === n ? 'on' : ''}/>)}</div>
    <header><span className="chips">{[['single', t('جاكيت لي', 'Just for me')], ['group', t('طلب جماعي', 'Group order')]].map(([id, label]) => <button type="button" key={id} aria-pressed={kind === id} onClick={() => { setKind(id); setN(0) }}>{label}</button>)}</span><button type="button" className="icon" aria-label={t('إغلاق', 'Close')} onClick={onClose}><X/></button></header>
    <button type="button" className="scene" key={kind + n} onClick={() => setN(last ? 0 : n + 1)} aria-label={t('التالي', 'Next')}>{all[n][2]}</button>
    <div className="said" aria-live="polite" key={'s' + kind + n}><h2>{all[n][0]}</h2><p>{all[n][1]}</p></div>
    <button type="button" className="primary" onClick={() => { if (!last) setN(n + 1); else if (Date.now() - since.current > 700) onStart(kind) }}>{last ? t('ابدأ التصميم', 'Start designing') : t('التالي', 'Next')}</button>
    <img className="seal" alt="" src={markUrl}/>
  </dialog>
}
