import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { cropPicture } from './files'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), FULL = { x: 0, y: 0, w: 1, h: 1 }
/** The whole picture with a frame around it: pull a corner in, press Done. */
export default function Cropper({ src, onDone, onClose, t }) {
  const [box, setBox] = useState(FULL), [busy, setBusy] = useState(false), pic = useRef(null), dialog = useRef(null)
  useEffect(() => { const d = dialog.current; d.showModal(); return () => d.close() }, [])
  function grab(e, sx, sy) {
    e.preventDefault(); e.stopPropagation(); const r = pic.current.getBoundingClientRect(), b = box
    const move = q => { const dx = (q.clientX - e.clientX) / r.width, dy = (q.clientY - e.clientY) / r.height
      if (!sx) { setBox({ ...b, x: clamp(b.x + dx, 0, 1 - b.w), y: clamp(b.y + dy, 0, 1 - b.h) }); return }
      const L = sx < 0 ? clamp(b.x + dx, 0, b.x + b.w - .08) : b.x, R = sx > 0 ? clamp(b.x + b.w + dx, b.x + .08, 1) : b.x + b.w, T = sy < 0 ? clamp(b.y + dy, 0, b.y + b.h - .08) : b.y, D = sy > 0 ? clamp(b.y + b.h + dy, b.y + .08, 1) : b.y + b.h
      setBox({ x: L, y: T, w: R - L, h: D - T }) }
    const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop) }
    addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop)
  }
  async function cut() { setBusy(true); try { onDone(await cropPicture(src, box)) } catch { setBusy(false) } }
  const pct = v => v * 100 + '%'
  return <dialog className="cropper" ref={dialog} onCancel={e => { e.preventDefault(); onClose() }} aria-label={t('قص الصورة', 'Crop the picture')}>
    <p className="tip">{t('اسحب الزوايا على الجزء اللي تبغاه.', 'Pull the corners to the part you want.')}</p>
    <div className="table"><div className="sheet" ref={pic}><img src={src} alt="" draggable={false}/>
      <div className="veil"><i style={{ left: pct(box.x), top: pct(box.y), width: pct(box.w), height: pct(box.h) }}/></div>
      <div className="window" style={{ left: pct(box.x), top: pct(box.y), width: pct(box.w), height: pct(box.h) }} onPointerDown={e => grab(e)}>{[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => <i key={x + '' + y} data-c={x + '' + y} style={{ left: x < 0 ? 0 : '100%', top: y < 0 ? 0 : '100%' }} onPointerDown={e => grab(e, x, y)}/>)}</div></div></div>
    <div className="pair"><button type="button" className="secondary" onClick={onClose}>{t('إلغاء', 'Cancel')}</button><button type="button" className="primary" id="crop-done" disabled={busy} onClick={cut}><Check/>{t('تم', 'Done')}</button></div>
  </dialog>
}
