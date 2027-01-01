import { Minus, Plus } from 'lucide-react'
import { COLORS, colorName } from './catalog'

export function Swatches({ value, onChange, t, none, named }) {
  return <div className={named ? 'swatches named' : 'swatches'}>
    {none && <button type="button" className="none" aria-pressed={!value} aria-label={none} title={none} onClick={() => onChange(null)}/>}
    {COLORS.map(c => <button type="button" key={c.id} style={{ '--c': c.hex }} aria-pressed={c.id === value} aria-label={t(c.ar, c.en)} title={t(c.ar, c.en)} onClick={() => onChange(c.id)}>{named && t(c.ar, c.en)}</button>)}
  </div>
}
export const Label = ({ children, value }) => <p className="label">{children}{value && <b>{value}</b>}</p>
export function ColorField({ label, value, onChange, t, none, named }) { return <div className="block"><Label value={colorName(value, t)}>{label}</Label><Swatches {...{ value, onChange, t, named }} none={none && t('بدون', 'None')}/></div> }

// One scrolling row of options; the chosen one is filled.
export function Chips({ label, options, value, onChange, wrap }) {
  return <div className={wrap ? 'chips wrap' : 'chips'} role="group" aria-label={label}>{options.map(([id, text, mark]) => <button type="button" key={id} aria-pressed={id === value} onClick={() => onChange(id)}>{mark}{text}</button>)}</div>
}
export function Stepper({ label, value, unit, step, min, max, onChange, less, more }) {
  const set = v => onChange(Math.round(Math.min(max, Math.max(min, v)) * 10) / 10)
  return <div className="stepper"><span>{label}</span><div><button type="button" aria-label={less} disabled={value <= min} onClick={() => set(value - step)}><Minus/></button><output dir={/[\u0600-\u06ff]/.test(unit) ? undefined : 'ltr'}>{value}{unit}</output><button type="button" aria-label={more} disabled={value >= max} onClick={() => set(value + step)}><Plus/></button></div></div>
}
export function Field({ id, label, hint, value, onChange, area, children, ...rest }) {
  const Tag = area ? 'textarea' : 'input'
  return <label className="field" htmlFor={id}><span>{label}{hint && <small>{hint}</small>}</span><Tag id={id} value={value} onChange={e => onChange(e.target.value)} {...rest}/>{children}</label>
}
// A real <label> around the input, so the phone's own picker opens everywhere, including embedded pages.
export function UploadButton({ id, className, accept, multiple, disabled, onFiles, children }) {
  const drop = e => { e.preventDefault(); if (!disabled) onFiles([...e.dataTransfer.files]) }
  return <label className={'upload ' + (className || '')} data-busy={disabled || undefined} onDragOver={e => e.preventDefault()} onDrop={drop}>
    <input id={id} type="file" accept={accept} multiple={multiple} disabled={disabled} onChange={e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) onFiles(f) }}/>{children}</label>
}
