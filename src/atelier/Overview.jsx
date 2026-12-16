import {shortDate,nfmt,phases as stages} from './format'
import {useState,useMemo,useId} from 'react'
import {ChevronDown,ArrowUpLeft,ArrowUpRight,Wallet,Hourglass,CircleCheck,Plus,CalendarDays,Package,ArrowDownToLine,SlidersHorizontal,Truck,Factory,Shirt} from 'lucide-react'
import {Forward,Garment,Money,Status,Sheet,IconButton} from './Core'

const sum=(orders,field)=>orders.reduce((s,o)=>s+Number(o[field]||0),0)
const day=i=>new Date(Date.now()+14400000-i*86400000).toISOString().slice(0,10)
function curve(values,top,w,h){
  const step=w/(values.length-1)
  return values.map((v,i)=>{
    const y=h-v/top*h, x=i*step
    if(!i)return 'M0 '+y
    const mid=x-step*.5
    return 'C'+mid+' '+(h-values[i-1]/top*h)+' '+mid+' '+y+' '+x+' '+y
  }).join(' ')
}
function Spark({series}){
  const path=curve(series,Math.max(1,...series),100,31), id=useId().replaceAll(':','')
  return <svg className="sparkline" viewBox="0 -3 100 38" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".21"/><stop offset="1" stopColor="currentColor" stopOpacity=".01"/></linearGradient></defs>
    <path d={path+' L100 35 H0Z'} fill={'url(#'+id+')'}/><path d={path} stroke="currentColor" strokeWidth="1.8" fill="none" vectorEffect="non-scaling-stroke"/>
  </svg>
}
function Totals({t,orders,financial,sales,paid,rtl,open}){
  const stats=financial?[[t.totalSales,sales,Wallet],[t.collected,paid,CircleCheck],[t.outstanding,sales-paid,Hourglass]]:
    [[t.totalJackets,sum(orders,'jackets'),Shirt],[t.activeOrders,orders.filter(o=>o.status!==12).length,Package],[t.statuses[11],orders.filter(o=>o.status===12).length,Truck]]
  const spark=useMemo(()=>Array.from({length:14},(_,i)=>{
    const os=orders.filter(o=>o.date===day(13-i))
    return financial?[sum(os,'total'),sum(os,'paid'),sum(os,'total')-sum(os,'paid')]:[sum(os,'jackets'),os.filter(o=>o.status!==12).length,os.filter(o=>o.status===12).length]
  }),[orders,financial])
  return <div className="totals">
    <button className="tile cover" disabled={!open} onClick={()=>open()}>
      <span>{t.totalOrders}</span><strong>{nfmt(orders.length)}</strong>
      {open&&<span className="see">{rtl?'عرض الطلبات':'Open orders'}<Forward rtl={rtl}/></span>}
    </button>
    {stats.map(([label,v,Icon],i)=>{
      const link=open && (financial ? i===2 ? {outstanding:true} : null : [null,{active:true},{status:12}][i])
      const Card=link?'button':'section'
      return <Card className={'tile summary tone'+i} key={label} onClick={link?()=>open(link):undefined}>
        <span><i><Icon/></i>{label}{link&&<Forward rtl={rtl}/>}</span>
        <strong>{financial?<Money value={v}/>:nfmt(v)}</strong>
        <div className="mini"><small>{rtl?'آخر 14 يومًا':'Past 14 days'}</small><Spark series={spark.map(vals=>vals[i])}/></div>
      </Card>
    })}
  </div>
}
function Trends({orders,t,rtl,financial}){
  const [period,range]=useState(14),[target,focus]=useState(null)
  const [field,choose]=useState(financial?'money':'units')
  const money=field==='money'&&financial, id=useId().replaceAll(':','')
  const series=useMemo(()=>{
    const points=Array.from({length:period},(_,i)=>({date:day(period-i-1),a:0,b:0}))
    const map=new Map(points.map(p=>[p.date,p]))
    for(const order of orders){
      const p=map.get(order.date)
      if(p){p.a+=money?order.total:order.jackets;if(!money)p.b++}
      if(money)for(const receipt of order.payments||[]){const d=map.get(receipt.date);if(d)d.b+=Number(receipt.amount)||0}
    }
    return points
  },[orders,period,money])
  const max=Math.max(4,...series.flatMap(v=>[v.a,v.b]))
  const base=10**Math.max(0,Math.floor(Math.log10(max/4)))
  const top=Math.ceil(max/4/base)*4*base
  const pathA=curve(series.map(v=>v.a),top,640,190),pathB=curve(series.map(v=>v.b),top,640,190)
  const at=target!==null?series[target]:null
  const labelA=money?t.totalSales:t.jackets,labelB=money?t.collected:t.orders
  const suffix=money?' OMR':''
  const mark=x=>focus(Math.max(0,Math.min(period-1,x)))
  const split=period===7?6:period===14?6:5
  return <section className="tile plot">
    <header className="block-head">
      {financial?<label className="switch-plot"><select aria-label={rtl?'نوع الرسم':'Chart metric'} value={field} onChange={e=>{choose(e.target.value);focus(null)}}>
        <option value="money">{rtl?'حركة المبيعات':'Sales activity'}</option><option value="units">{rtl?'حركة الطلبات':'Order activity'}</option>
      </select><ChevronDown/></label>:<h2>{rtl?'حركة الطلبات':'Order activity'}</h2>}
      <label className="period"><CalendarDays/><select aria-label={rtl?'الفترة':'Period'} value={period} onChange={e=>{range(+e.target.value);focus(null)}}>
        {[7,14,30].map(n=><option key={n} value={n}>{rtl?'آخر '+n+(n===7?' أيام':' يومًا'):'Last '+n+' days'}</option>)}
      </select><ChevronDown/></label>
    </header>
    <div className="keys"><span><i/>{labelA}</span><span><i/>{labelB}</span>{money&&<b>OMR</b>}</div>
    <div className="axes" dir="ltr">
      <div className="vertical">{[4,3,2,1,0].map(n=><span key={n}>{nfmt(top*n/4)}</span>)}</div>
      <div className="chart" tabIndex={0} role="slider" aria-label={rtl?'تفاصيل الأيام':'Daily details'} aria-valuemin={1} aria-valuemax={period} aria-valuenow={(target??period-1)+1}
        aria-valuetext={at?shortDate(at.date,rtl)+' '+labelA+' '+at.a+' '+labelB+' '+at.b:undefined}
        onPointerMove={e=>{const box=e.currentTarget.getBoundingClientRect();mark(Math.round((e.clientX-box.left)/box.width*(period-1)))}}
        onPointerDown={e=>{const box=e.currentTarget.getBoundingClientRect();mark(Math.round((e.clientX-box.left)/box.width*(period-1)))}}
        onPointerLeave={e=>{if(e.pointerType==='mouse')focus(null)}} onFocus={()=>focus(pos=>pos??period-1)} onBlur={()=>focus(null)}
        onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();mark((target??period-1)+(e.key==='ArrowRight'?1:-1))}if(e.key==='Escape')focus(null)}}>
        <svg key={period+field} viewBox="0 0 640 190" preserveAspectRatio="none" fill="none">
          <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="var(--graph)" stopOpacity=".21"/><stop offset="1" stopColor="var(--graph)" stopOpacity=".01"/></linearGradient></defs>
          {[0,1,2,3,4].map(i=><path key={i} d={'M0 '+i*47.5+'H640'} stroke="var(--line)" strokeDasharray="4 5"/>)}
          <path className="wash" d={pathA+'L640 190H0Z'} fill={'url(#'+id+')'}/>
          <path className="draw" d={pathA} pathLength="1" stroke="var(--graph)" strokeWidth="2.8" vectorEffect="non-scaling-stroke"/>
          <path className="draw" d={pathB} pathLength="1" stroke="#e05e5c" strokeWidth="2.4" vectorEffect="non-scaling-stroke"/>
        </svg>
        {at&&<div className="hairline" style={{left:target/(period-1)*100+'%'}}>
          <i style={{bottom:at.a/top*100+'%'}}/><i style={{bottom:at.b/top*100+'%'}}/>
          <div dir={rtl?'rtl':'ltr'} style={target>=(period-1)/2?{right:9}:{left:9}}>
            <strong>{shortDate(at.date,rtl)}</strong><span>{labelA} <bdi>{nfmt(at.a)+suffix}</bdi></span><span>{labelB} <bdi>{nfmt(at.b)+suffix}</bdi></span>
          </div>
        </div>}
        <div className="horizontal">{Array.from({length:split+1},(_,i)=><span key={i}>{shortDate(series[Math.round((period-1)*i/split)].date,rtl)}</span>)}</div>
      </div>
    </div>
  </section>
}
function StageMix({orders,t,rtl,open}){
  const [hover,current]=useState(null),[full,show]=useState(false)
  let start=0
  const items=[]
  for(const [ar,en,ids,ink] of stages){
    const count=orders.filter(o=>ids.includes(o.status)).length, share=count/(orders.length||1)*100
    items.push({label:rtl?ar:en,count,share,ids,ink,start});start+=share
  }
  const look=ids=>open?.({stages:ids})
  return <section className="tile mix">
    <header className="block-head"><h2>{t.ordersByStatus}</h2><IconButton label={rtl?'كل الحالات':'All statuses'} onClick={()=>show(true)}><SlidersHorizontal/></IconButton></header>
    <div className="split">
      <div className="wheel" dir="ltr">
        <svg viewBox="0 0 120 120" strokeWidth="12" fill="none" aria-hidden="true">
          {!orders.length&&<circle cx="60" cy="60" r="52" stroke="var(--line)"/>}
          {items.map((g,i)=>g.count>0&&<circle key={i} cx="60" cy="60" r="52" pathLength="100" stroke={g.ink}
            strokeDasharray={(g.share-Math.min(1.2,g.share*.15))+' 100'} strokeDashoffset={-g.start} opacity={hover===null||hover===i?1:.2}
            onPointerEnter={()=>current(i)} onPointerLeave={()=>current(null)} onClick={()=>look(g.ids)}/>)}
        </svg>
        <div><strong>{hover===null?orders.length:items[hover].count}</strong><small>{hover===null?t.orders:items[hover].label}</small></div>
      </div>
      <div className="mix-list">{items.map((g,i)=><button key={i} disabled={!open} onMouseEnter={()=>current(i)} onMouseLeave={()=>current(null)} onFocus={()=>current(i)} onBlur={()=>current(null)} onClick={()=>look(g.ids)}>
        <i style={{background:g.ink}}/>{g.label}<b>{g.count}</b>
      </button>)}</div>
    </div>
    {full&&<Sheet kind="all-status" title={t.ordersByStatus} rtl={rtl} close={()=>show(false)}>
      <div className="matches">{t.statuses.map((s,i)=><button disabled={!open} key={s} onClick={()=>look([i+1])}><Status id={i+1} t={t}/><b>{orders.filter(o=>o.status===i+1).length}</b><Forward rtl={rtl}/></button>)}</div>
    </Sheet>}
  </section>
}
export default function Overview(props){
  const {t,rtl,orders,suppliers,view,open,create,financial,go,can}=props
  const recent=useMemo(()=>[...orders].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6),[orders])
  const loads=suppliers.map(s=>({...s,active:orders.filter(o=>o.supplier===s.name&&o.status!==12).length})).sort((a,b)=>b.active-a.active)
  const largest=Math.max(1,...loads.map(s=>s.active))
  const today=new Date().toLocaleDateString(rtl?'ar-OM-u-nu-latn':'en-GB',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'Asia/Muscat'})
  const mini={t,rtl,orders,financial,open}
  return <div className="overview">
    <header className="page-head">
      <div><h1>{rtl?'نظرة عامة':'Overview'}</h1><p>{today}</p></div>
      <div className="buttons">
        {can('reports')&&<button className="btn report-link" onClick={()=>go('reports')}><ArrowDownToLine/>{rtl?'التقارير':'Reports'}</button>}
        {create&&<button className="btn solid" onClick={create}><Plus/>{t.newOrder.replace('+','').trim()}</button>}
      </div>
    </header>
    <Totals {...props}/>
    <div className="overview-grid">
      <Trends {...mini}/><StageMix {...mini}/>
      <section className="tile latest" data-financial={!!financial}>
        <header className="block-head"><h2>{t.recentOrders}</h2>{open&&<button className="text-link" onClick={()=>open()}>{rtl?'كل الطلبات':'All orders'}{rtl?<ArrowUpLeft/>:<ArrowUpRight/>}</button>}</header>
        <div className="latest-row head"><span>{t.customer}</span><span>{t.jackets}</span>{financial&&<span>{t.total}</span>}<span>{t.status}</span><span/></div>
        {recent.map(o=><button key={o.id} disabled={!view} onClick={()=>view(o)} className="latest-row">
          <span className="client"><Garment type={o.orderType}/><span><bdi>{o.customer||o.phone}</bdi><small dir="ltr">{o.id}</small></span></span>
          <span>{o.jackets}</span>{financial&&<span><Money value={o.total}/></span>}
          <Status id={o.status} t={t}/><Forward rtl={rtl}/>
        </button>)}{!orders.length&&<p>{rtl?'لا توجد طلبات':'No orders yet'}</p>}
      </section>
      <section className="tile workloads"><header className="block-head"><h2>{t.supplierWorkload}</h2>
        {can('suppliers')&&<IconButton label={t.suppliers} onClick={()=>go('suppliers')}>{rtl?<ArrowUpLeft/>:<ArrowUpRight/>}</IconButton>}</header>
        {loads.map((s,i)=><button key={s.id} disabled={!open} onClick={()=>open({supplier:s.name,active:true})}>
          <span className="mill"><Factory/></span><span><b>{s.name}</b><em><i style={{width:s.active/largest*100+'%',background:stages[[0,2,4,3][i%4]][3]}}/></em></span>
          <span><strong>{s.active}</strong><small>{t.activeOrders}</small></span>
        </button>)}
        {!loads.length&&<p>{t.noSuppliersYet}</p>}
      </section>
    </div>
  </div>
}
