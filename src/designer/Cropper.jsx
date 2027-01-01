import { useEffect, useRef, useState } from 'react'
import { Check, Circle, RotateCcw, Scissors, Square, X } from 'lucide-react'
import { cropPicture } from './files'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
// Full-screen cutting table: a box, a circle, or free scissors.
export default function Cropper({ src, onDone, onClose, t }) {
  const [shape, setShape] = useState('box'), [box, setBox] = useState({ x: .06, y: .06, w: .88, h: .88 }), [path, setPath] = useState([]), [busy, setBusy] = useState(false)
  const pic = useRef(null), dialog = useRef(null)
  useEffect(() => { const d = dialog.current; d.showModal(); return () => d.close() }, [])
  const at = e => { const r = pic.current.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)] }
  function follow(e, move) { e.preventDefault(); const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop) }; addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop) }
  function grab(e, sx, sy) {
    e.stopPropagation(); const [x0, y0] = at(e), b = box
    follow(e, q => { const [x, y] = at(q), dx = x - x0, dy = y - y0
      if (!sx) { setBox({ ...b, x: clamp(b.x + dx, 0, 1 - b.w), y: clamp(b.y + dy, 0, 1 - b.h) }); return }
      const l = sx < 0 ? clamp(b.x + dx, 0, b.x + b.w - .08) : b.x, r = sx > 0 ? clamp(b.x + b.w + dx, b.x + .08, 1) : b.x + b.w, u = sy < 0 ? clamp(b.y + dy, 0, b.y + b.h - .08) : b.y, d = sy > 0 ? clamp(b.y + b.h + dy, b.y + .08, 1) : b.y + b.h
      setBox({ x: l, y: u, w: r - l, h: d - u }) })
  }
  function draw(e) { if (shape !== 'free') return; const pts = [at(e)]; setPath(pts); follow(e, q => { const p = at(q), last = pts.at(-1); if (Math.hypot(p[0] - last[0], p[1] - last[1]) > .008) { pts.push(p); setPath([...pts]) } }) }
  const ready = shape !== 'free' || path.length > 8
  async function cut() { setBusy(true); try { onDone(await cropPicture(src, { shape, box, path })) } catch { setBusy(false) } }
  const pct = v => v * 100 + '%', area = shape === 'free' ? path.map(p => p.map(v => v * 100).join()).join(' ') : null
  return <dialog className="cropper" ref={dialog} onCancel={e => { e.preventDefault(); onClose() }} aria-label={t('قص الصورة', 'Crop the picture')}>
    <header><h2>{t('قص الصورة', 'Crop the picture')}</h2><button type="button" className="icon" aria-label={t('إغلاق', 'Close')} onClick={onClose}><X/></button></header>
    <div className="table"><div className="sheet" ref={pic} data-shape={shape} onPointerDown={draw}>
      <img src={src} alt="" draggable={false}/>
      {shape === 'free' ? <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path className="veil" fillRule="evenodd" d={'M0 0H100V100H0z' + (path.length > 2 ? 'M' + area.replaceAll(' ', 'L') + 'z' : '')}/><polygon className="cutline" points={area}/></svg>
        : <div className="window" style={{ left: pct(box.x), top: pct(box.y), width: pct(box.w), height: pct(box.h) }} onPointerDown={e => grab(e)}>{[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => <i key={x + '' + y} style={{ left: x < 0 ? 0 : '100%', top: y < 0 ? 0 : '100%' }} onPointerDown={e => grab(e, x, y)}/>)}</div>}
    </div></div>
    {shape === 'free' && !path.length && <p className="tip">{t('ارسم بإصبعك حول الجزء اللي تبيه.', 'Draw around the part you want with your finger.')}</p>}
    <div className="chips" role="group">{[['box', t('مربع', 'Box'), Square], ['round', t('دائرة', 'Circle'), Circle], ['free', t('قص حر', 'Free cut'), Scissors]].map(([id, label, Icon]) => <button type="button" key={id} aria-pressed={shape === id} onClick={() => { setShape(id); setPath([]) }}><Icon/>{label}</button>)}
      {path.length > 0 && <button type="button" onClick={() => setPath([])}><RotateCcw/>{t('من جديد', 'Start over')}</button>}</div>
    <button type="button" className="primary" id="crop-done" disabled={!ready || busy} onClick={cut}><Check/>{t('قص', 'Crop')}</button>
  </dialog>
}
