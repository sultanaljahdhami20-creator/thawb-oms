import InstallApp from '../InstallApp'
import {useState,useEffect,useRef} from 'react'
import {ChartNoAxesCombined,LayoutDashboard,Package,Tag,Undo2,Factory,Files,Users,Wallet,ReceiptText,Settings,Search,LogOut,Moon,Sun,PanelRight,PanelLeft,ChevronLeft,ChevronRight,Plus,ArrowUpLeft,ArrowUpRight,Shirt,Globe2,Check,Eye,EyeOff,LockKeyhole,Mail,CornerDownLeft,Bell,Ellipsis} from 'lucide-react'
import {Brand,Sheet,IconButton,Status,Garment} from './Core'
import {filterOrders} from '../orderFilters'
const icons={dashboard:LayoutDashboard,orders:Package,shippingLabel:Tag,errors:Shirt,refunds:Undo2,suppliers:Factory,reports:ChartNoAxesCombined,documents:Files,users:Users,accounts:Wallet,expenses:ReceiptText,settings:Settings}

export function SignIn({rtl,toggle,email,setEmail,password,setPassword,error,login}){
  const [shown,show]=useState(false)
  return <main className="entrance" dir={rtl?'rtl':'ltr'}>
    <div><header><Brand/><button className="btn" onClick={toggle}><Globe2/>{rtl?'English':'العربية'}</button></header>
      <form onSubmit={e=>{e.preventDefault();login()}}>
        <h1>{rtl?'أهلًا بعودتك':'Welcome back'}</h1>
        <p>{rtl?'سجّل دخولك إلى بوابة ثوب سينيورز.':'Sign in to the THAWB Seniors portal.'}</p>
        <label>{rtl?'البريد الإلكتروني':'Email'}<span><Mail/><input type="text" inputMode="email" name="email" autoCapitalize="none" spellCheck={false} required dir="ltr" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></span></label>
        <label htmlFor="password">{rtl?'كلمة المرور':'Password'}<span><LockKeyhole/><input id="password" type={shown?'text':'password'} name="password" required dir="ltr" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/>
          <IconButton label={shown?(rtl?'إخفاء كلمة المرور':'Hide password'):(rtl?'عرض كلمة المرور':'Show password')} onClick={()=>show(!shown)}>{shown?<EyeOff/>:<Eye/>}</IconButton>
        </span></label>
        {error&&<p role="alert">{error}</p>}
        <button type="submit" className="btn solid">{rtl?'تسجيل الدخول':'Sign in'}{rtl?<ChevronLeft/>:<ChevronRight/>}</button>
        <InstallApp rtl={rtl}/>
      </form>
      <small dir="ltr">THAWB Seniors · Oman</small>
    </div>
    <aside><span>Be Distinct.</span></aside>
  </main>
}

function Palette({rtl,links,orders,t,openOrders,view,go,close,create}){
  const [query,search]=useState(''),[pos,select]=useState(0)
  const q=query.trim().toLowerCase()
  const list=orders&&q?filterOrders(orders,{search:q}):[]
  const liveCount=list.filter(o=>!o.cancellation).length
  const actions=links.filter(([id,label])=>id.includes(q)||label.toLowerCase().includes(q)).map(([id,label])=>({id,label,Icon:icons[id],run:()=>go(id)}))
  if(create&&(!q||t.newOrder.toLowerCase().includes(q)))actions.unshift({id:'create',label:t.newOrder.replace('+',''),Icon:Plus,run:create})
  const options=[...list.slice(0,6).map(o=>({id:o.id,label:o.customer||o.phone,order:o,run:()=>view(o)})),
    ...(liveCount?[{id:'all',label:(rtl?'الطلبات النشطة المطابقة':'Active matches')+' ('+liveCount+')',Icon:Search,run:()=>openOrders({query:q})}]:[]),...actions]
  const ref=useRef(null)
  useEffect(()=>{ref.current?.querySelector('[data-current="true"]')?.scrollIntoView({block:'nearest'})},[pos])
  function choose(item){if(item){close();item.run()}}
  return <Sheet kind="command" title={rtl?'البحث السريع':'Quick search'} close={close} rtl={rtl}>
    <div className="finder"><Search/><input data-initial type="search" value={query} placeholder={rtl?'رقم طلب، اسم، هاتف أو صفحة…':'Order number, customer, phone or page…'}
      onChange={e=>{search(e.target.value);select(0)}} onKeyDown={e=>{
        if(!options.length)return
        if(e.key==='Enter'){e.preventDefault();choose(options[pos])}
        if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();select((pos+(e.key==='ArrowUp'?-1:1)+options.length)%options.length)}
      }}/></div>
    <div className="matches" ref={ref}>{options.map(({id,label,Icon,order},i)=>
      <button key={id} data-current={pos===i} onClick={()=>choose(options[i])}>{order?<Garment type={order.orderType}/>:<Icon/>}
        <span>{label}{order&&<small dir="ltr">{id} · {order.phone}</small>}</span>
        {order?.cancellation?<span className="tag" style={{background:'var(--tint)',color:'var(--accent)'}}>{rtl?'ملغى':'Cancelled'}</span>:order?<Status id={order.status} t={t}/>:<CornerDownLeft/>}
      </button>)}
      {!options.length&&<p>{rtl?'لا توجد نتائج مطابقة':'No matches'}</p>}
    </div>
  </Sheet>
}

export function Navigation({page,t,rtl,sections,go,can,user,logout,dark,toggleDark,toggle,orders,allOrders,openOrders,view,create,season,collapsed,collapse,refunds}){
  const [overlay,setOverlay]=useState(null)
  const active=['detail','cancellations'].includes(page)?'orders':page
  const links=sections.flatMap(([,items])=>items.filter(([id])=>can(id)))
  const lookup=Object.fromEntries(links), Arrow=rtl?ArrowUpLeft:ArrowUpRight
  const close=()=>setOverlay(null)
  function navigate(id){close();go(id)}
  useEffect(()=>{
    function key(e){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open],.ui-modal-layer,.je-overlay')){
        e.preventDefault();setOverlay('find')
      }
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[])
  const urgent=can('orders')?orders.filter(o=>o.isUrgent&&o.status!==12):[]
  const pending=can('refunds')?refunds.filter(r=>r.status==='pending_review'):[]
  const attention=urgent.length+pending.length
  const mode=dark?(rtl?'الوضع الفاتح':'Light mode'):(rtl?'الوضع الداكن':'Dark mode')
  function navButton([id,label]){
    const Icon=icons[id]
    return <button key={id} data-nav={id} title={label} aria-label={label} aria-current={active===id?'page':undefined} onClick={()=>navigate(id)}>
      <Icon/><span>{label}</span>{id==='orders'&&<small>{orders.length}</small>}
    </button>
  }
  const menu=<>
    <nav>{sections.map(([name,items])=>{
      const options=items.filter(([id])=>can(id))
      return options.length>0&&<section key={name}><h3>{name}</h3>{options.map(navButton)}</section>
    })}</nav>
    <footer>
      <InstallApp rtl={rtl}/>
      <div className="identity"><span>{user.name?.[0]||user.email?.[0]}</span><div><b>{user.name}</b><small>{user.role==='admin'?t.adminRole:t.csRole}</small></div>
        <IconButton label={rtl?'تسجيل الخروج':'Log out'} onClick={logout}><LogOut/></IconButton>
      </div>
    </footer>
  </>
  return <>
    <aside className="rail">
      <header><Brand/></header>
      {menu}
    </aside>
    <header className="bar">
      <IconButton className="fold" label={collapsed?(rtl?'توسيع القائمة':'Expand menu'):(rtl?'طي القائمة':'Collapse menu')} onClick={collapse}>{rtl?<PanelRight/>:<PanelLeft/>}</IconButton>
      <button className="mobile-brand" aria-label={rtl?"القائمة":"Navigation"} onClick={()=>setOverlay('menu')}><Brand/></button>
      <button className="search" onClick={()=>setOverlay('find')} aria-label={rtl?'البحث':'Search'}>
        <Search/><span>{rtl?'ابحث عن طلب أو عميل أو صفحة…':'Search orders, people and pages…'}</span><kbd dir="ltr">⌘ K</kbd>
      </button>
      <div className="bar-end">
        <span className="season"><span>{rtl?'الموسم':'Season'}</span><bdi>{season}</bdi></span>
        <button className="lang" onClick={toggle} title={rtl?'English':'العربية'}>{rtl?'EN':'عربي'}</button>
        <IconButton label={mode} onClick={toggleDark}>{dark?<Sun/>:<Moon/>}</IconButton>
        <IconButton className="alarm" label={rtl?'تحتاج متابعة':'Needs attention'} onClick={()=>setOverlay('alerts')}><Bell/>{attention>0&&<i/>}</IconButton>
      </div>
    </header>
    <nav className="dock" aria-label={rtl?'التنقل الرئيسي':'Main navigation'}>
      {['dashboard','orders'].filter(id=>lookup[id]).map(id=>navButton([id,lookup[id]]))}
      {create&&<button className="dock-add" onClick={create} aria-label={t.newOrder}><Plus/></button>}
      {['accounts','reports','suppliers','errors'].filter(id=>lookup[id]).slice(0,1).map(id=>navButton([id,lookup[id]]))}
      <button onClick={()=>setOverlay('menu')} aria-label={rtl?'المزيد':'More'}><Ellipsis/><span>{rtl?'المزيد':'More'}</span></button>
    </nav>
    {overlay==='menu'&&<Sheet kind="nav-sheet" title={rtl?'القائمة':'Navigation'} rtl={rtl} close={close}>
      <div className="pocket">{menu}</div>
    </Sheet>}
    {overlay==='find'&&<Palette {...{links,t,rtl,view,openOrders,go,create,close}} orders={can('orders')?allOrders:null}/>}
    {overlay==='alerts'&&<Sheet kind="alerts" title={rtl?'تحتاج متابعة':'Needs attention'} close={close} rtl={rtl}>
      <div className="matches">
        {pending.length>0&&<button onClick={()=>navigate('refunds')}><Undo2/><span>{rtl?'تعويضات بانتظار المراجعة':'Refunds awaiting review'}</span><b>{pending.length}</b><Arrow/></button>}
        {urgent.length>0&&<h3>{rtl?'طلبات مستعجلة':'Urgent orders'}</h3>}
        {urgent.map(o=><button key={o.id} onClick={()=>{close();view(o)}}><Garment type={o.orderType}/><span>{o.customer}<small>{o.id}</small></span><Status id={o.status} t={t}/></button>)}
        {!attention&&<p><Check/>{rtl?'لا توجد حالات تحتاج متابعة':'Nothing pending'}</p>}
      </div>
    </Sheet>}
  </>
}
