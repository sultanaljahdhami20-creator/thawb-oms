import {types,nfmt} from './format'
import {useEffect,useId,useRef} from 'react'
import {X,ChevronLeft,ChevronRight} from 'lucide-react'
import mark from './mark.png'

export function Brand(){
  return <span className="wordmark" dir="ltr"><i style={{maskImage:'url("'+mark+'")'}}/><strong>THAWB<small>SENIORS</small></strong></span>
}
export function IconButton({label,children,className='',...props}){
  return <button type="button" className={'ib '+className} title={label} aria-label={label} {...props}>{children}</button>
}
export function Forward({rtl}){return rtl?<ChevronLeft/>:<ChevronRight/>}
export function Sheet({title,rtl,close,children,kind='',submit=false}){
  const ref=useRef(null), id=useId()
  useEffect(()=>{
    const el=ref.current
    el.showModal()
    el.querySelector('[data-initial]')?.focus()
    return ()=>el.close()
  },[])
  return <dialog className={'sheet '+kind} ref={ref} dir={rtl?'rtl':'ltr'} aria-labelledby={id}
    data-enter-scope={submit?'':undefined} onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===ref.current)close()}}>
    <section>
      <header><h2 id={id}>{title}</h2><IconButton label={rtl?'إغلاق':'Close'} onClick={close}><X/></IconButton></header>
      {children}
    </section>
  </dialog>
}
export function Status({id,t}){
  return <span className={'tag st'+id}><i/>{t.statuses[id-1]||'—'}</span>
}
export function Money({value}){return <bdi className="money" dir="ltr">{nfmt(value)} <small>OMR</small></bdi>}
// Original miniature technical flats identify the five product types, not customer artwork.
export function Garment({type,large=false}){
  const i=types.indexOf(type),hood=i===3
  const body=['#31516b','#303844','#21314d','#a84e53','#285852'][i]||'#60748c'
  const sleeve=['#476781','#242733','#f4eee2','#c36261','#d6e3df'][i]||'#95acbc'
  const id=useId().replaceAll(':','')
  return <span className={'garment'+(large?' big':'')} aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none" strokeWidth="1" strokeLinejoin="round">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2=".25">
          <stop stopColor="#000" stopOpacity=".22"/><stop offset=".3" stopColor="#fff" stopOpacity=".05"/><stop offset=".6" stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#000" stopOpacity=".27"/>
        </linearGradient>
      </defs>
      <g stroke="#0b193531">
        {[false,true].map(f=><g key={String(f)} transform={f?'translate(64 0) scale(-1 1)':undefined}>
          <path d="M20 12Q13 12 10 19L3 47Q2 51 6 52L12 54Q15 54 16 50L22 33Z" fill={sleeve}/>
          <path d="M20 12Q13 12 10 19L3 47Q2 51 6 52L12 54Q15 54 16 50L22 33Z" fill={'url(#'+id+')'}/>
          <path d="M5 51L14 53 12.6 58 4 56Z" fill={body}/><path d="M4 54L13 56" stroke="#f4f3e7"/>
          <path d="M9 38l6 3-7-1M16 24l-2 10 3-8" fill="#0001" stroke="none"/>
        </g>)}
        <path d="M17 13L26 9H38L47 13Q44 21 48 29L48 50Q48 55 44 55H20Q16 55 16 50V29Q20 21 17 13Z" fill={body}/>
        <path d="M17 13L26 9H38L47 13Q44 21 48 29L48 50Q48 55 44 55H20Q16 55 16 50V29Q20 21 17 13Z" fill={'url(#'+id+')'}/>
        <path d="M18 53H46V58H18Z" fill={body}/>
        {hood?<><path d="M24 13C18-3 46-3 40 13L32 18Z" fill={body}/><path d="M26 12Q32 5 38 12L32 17Z" fill="#0006"/><path d="M25 39H39L43 49H21Z" fill={body}/><path d="M29 16L28 29M35 16L36 29" stroke="#fff"/></>:
          <><path d="M18 55H46M19 46L24 40M45 46L40 40" stroke="#f4eee2" strokeWidth="1.5"/>
            <path d="M24 10Q24 5 27 5H37Q40 5 40 10L32 17Z" fill={body}/>
            <path d="M25 8L32 14L39 8M26 6L32 11L38 6" stroke="#f4eee2"/>
            <path d="M32 16V58" stroke="#0004" strokeWidth="2"/>
            {[19,26,33,40,47,54].map(y=><circle key={y} cx="32" cy={y} r="1.12" fill="#fff7e4"/>)}
            <path d="M36 24h7v2h-2v5h-3v-5h-2Z" fill="#de645d" stroke="#f4eee2" strokeWidth=".65"/>
          </>}
      </g>
    </svg>
  </span>
}
