import {Archive,Undo2} from 'lucide-react'
import {canDiscard} from '../cancellations'
import {StatusSheet,Selection,BatchBar} from "./OrderActions"
import {typeName,types,shortDate,balance,phases} from './format'
import {useState} from 'react'
import {Factory,CircleCheck,CircleAlert,ChevronDown,Check,Filter,Search,Zap,Wallet,Trash2,Package,ArrowUpDown,Plus,Ellipsis,X,UserRound,MapPin,Truck,ReceiptText,ArrowLeft,ArrowRight} from 'lucide-react'
import {Garment,Status,Money,IconButton,Sheet,Forward} from './Core'
import {Module} from './Operations'
import {orderAgeLabel} from '../orderDates'
import {filterOrders} from '../orderFilters'

const clearFilters={statuses:[],suppliers:[],urgentOnly:false,dueOnly:false}
const dueLabel=rtl=>rtl?'طلبات عليها متبقي':'Outstanding orders'
const toggle=(arr,item)=>arr.includes(item)?arr.filter(v=>v!==item):[...arr,item]
function Filters({t,rtl,filters,apply,suppliers,close}){
  const [draft,update]=useState(filters)
  return <Sheet title={rtl?'تصفية الطلبات':'Filter orders'} close={close} rtl={rtl}>
    <div className="sheet-content">
      <h3>{t.status}</h3>
      <div className="checks">{t.statuses.map((s,i)=><label key={i}><input type="checkbox" checked={draft.statuses.includes(i+1)} onChange={()=>update({...draft,statuses:toggle(draft.statuses,i+1)})}/>{s}</label>)}</div>
      <h3>{t.supplier}</h3>
      <div className="checks">{suppliers.map(s=><label key={s.id}><input type="checkbox" checked={draft.suppliers.includes(s.name)} onChange={()=>update({...draft,suppliers:toggle(draft.suppliers,s.name)})}/>{s.name}</label>)}</div>
      <h3>{rtl?'حالة الدفع':'Payment'}</h3>
      <label className="urgent-check"><input type="checkbox" checked={draft.dueOnly} onChange={()=>update({...draft,dueOnly:!draft.dueOnly})}/>{dueLabel(rtl)}</label>
      <h3>{rtl?'الأولوية':'Priority'}</h3>
      <label className="urgent-check"><input type="checkbox" checked={draft.urgentOnly} onChange={()=>update({...draft,urgentOnly:!draft.urgentOnly})}/>{rtl?'الطلبات المستعجلة فقط':'Urgent orders only'}</label>
    </div>
    <footer><button className="btn" onClick={()=>update(clearFilters)}>{t.clearFilters}</button>
      <button className="btn solid" onClick={()=>{apply(draft);close()}}><Check/>{rtl?'تطبيق':'Apply'}</button></footer>
  </Sheet>
}
function OrderLine({o,t,rtl,can,actions,selected,select,selecting,changeStatus}){
  const due=balance(o)
  const [more,setMore]=useState(false)
  const details=more?[
    [t.date,shortDate(o.date,rtl,true)],[t.phone,o.phone],[t.jackets,o.jackets],[t.extrasShort,o.extras||0],
    [t.total,<Money value={o.total}/>],[t.paid,<Money value={o.paid}/>],[t.balance,<Money value={due}/>],
    [t.supplier,o.supplier||t.unassigned],[t.deliveryArea,o.deliveryArea||'—'],[t.deliveryPayment,o.deliveryPaid===false?t.deliveryUnpaid:t.deliveryPaid],
    [rtl?'نوع الطلب':'Order type',typeName(o.orderType,rtl)],
    ...(o.status===12?[]:[[rtl?'عمر الطلب':'Order age',orderAgeLabel(o.date,rtl)]])
  ]:[]
  const urgentText=o.isUrgent?(rtl?'إلغاء الاستعجال':'Remove urgency'):(rtl?'تحديد كمستعجل':'Mark urgent')
  return <article className={'row-unit'+(selected?' chosen':'')+(more&&!selecting?' expanded':'')}>
    <div className="ord-row">
      <label className="select-box"><input aria-label={o.id} type="checkbox" checked={selected} onChange={select}/></label>
      <button className="client" aria-pressed={selecting?selected:undefined} onClick={selecting?select:()=>actions.view(o)}>
        <Garment type={o.orderType}/><span><bdi>{o.customer||o.phone}</bdi><small dir="ltr">{o.id}{o.isUrgent&&<Zap className="hot"/>}</small></span>
      </button>
      <span className="ord-date">{shortDate(o.date,rtl)}<small dir="ltr">{o.phone}</small></span>
      <span className="ord-qty">{o.jackets}<small>{typeName(o.orderType,rtl)}</small></span>
      <span className="ord-vendor">{o.supplier||t.unassigned}</span>
      <button className="ord-stage" disabled={!changeStatus} aria-haspopup="dialog"
        aria-label={(rtl?'تغيير الحالة':'Change status')+' · '+o.id+' · '+t.statuses[o.status-1]} onClick={changeStatus}>
        <Status t={t} id={o.status}/>{changeStatus&&<ChevronDown/>}
      </button>
      <span className="ord-price"><Money value={o.total}/>
        <small className={due>0?'due':'ok'}>{due===0?(rtl?'مدفوع':'Paid'):<>{due>0?t.balance:(rtl?'رصيد زائد':'Credit')} <bdi>{Math.abs(due)}</bdi></>}</small>
      </span>
      <div className="row-tools">
        {selecting?<button className="toggle-row" onClick={select} aria-pressed={selected}>
          {selected?<Check/>:<Plus/>}{selected?(rtl?'إلغاء':'Remove'):(rtl?'تحديد':'Select')}
        </button>:<>{can('payments')&&<IconButton label={t.recordPayment.replace('+','').trim()} onClick={()=>actions.pay(o)}><Wallet/></IconButton>}
        <IconButton className="fold-row" aria-expanded={more} label={rtl?'تفاصيل سريعة':'Quick details'} onClick={()=>setMore(!more)}>{more?<X/>:<Ellipsis/>}</IconButton></>}
      </div>
    </div>
    {more&&!selecting&&<div className="extra-info">
      <dl>{details.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="buttons">
        <button className="btn solid" onClick={()=>actions.view(o)}>{t.view}<Forward rtl={rtl}/></button>
        {can('payments')&&<button className="btn" onClick={()=>actions.pay(o)}><Wallet/>{t.pay}</button>}
        {can('orders')&&<button className="btn" onClick={()=>actions.urgent(o)}><Zap/>{urgentText}</button>}
        {can('cancelOrders')&&<button className="btn cancel-action" onClick={()=>actions.cancel(o.id)}><Undo2/>{rtl?'إلغاء الطلب':'Cancel order'}</button>}
        {can('deleteOrders')&&canDiscard(o)&&<IconButton label={t.deleteOrder} className="danger" onClick={()=>actions.remove(o)}><Trash2/></IconButton>}
      </div>
    </div>}
  </article>
}
export function OrderDesk({t,rtl,can,actions,suppliers,orders,cancelled,filters,apply,query,search,result,filtered,sort,changeSort,selected,select,changePage,tools,batch}){
  const [show,setShow]=useState('')
  const {statuses,suppliers:by,urgentOnly,dueOnly}=filters
  const reset=()=>{apply(clearFilters);search('')}
  const count=statuses.length+by.length+Number(urgentOnly)+Number(dueOnly)
  const list=result.rows
  const scope=filterOrders(orders,{search:query,suppliers:by,type:dueOnly?'outstanding':'all'})
  const tabs=[
    [rtl?'الكل':'All',[]],...phases.map(([ar,en,ids])=>[rtl?ar:en,ids]),
    [rtl?'المستعجلة':'Urgent',[],true]
  ]
  const sortOptions=[[t.date,'date'],[t.jackets,'jackets'],[t.total,'total'],[t.customer,'customer']]
  const selectedIds=new Set(selected)
  const picked=orders.filter(o=>selectedIds.has(o.id))
  const all=filtered.length>0&&filtered.every(o=>selectedIds.has(o.id))
  const selectAll=<label className="select-box"><Selection checked={all} partial={!all&&filtered.some(o=>selectedIds.has(o.id))} aria-label={rtl?'تحديد كل النتائج':'Select all results'} onChange={()=>select(all?[]:filtered.map(o=>o.id))}/></label>
  const dueOrders=filtered.filter(o=>balance(o)>0)
  const amountDue=dueOrders.reduce((sum,o)=>sum+balance(o),0)
  return <div className="orders">
    <header className="page-head">
      <h1>{t.orders}<span className="number">{orders.length}</span></h1>
      <div className="buttons"><button className="btn" onClick={()=>setShow('tools')}><Ellipsis/>{rtl?'أدوات':'Tools'}</button>
        {can('orders')&&<button className="btn solid" onClick={actions.create}><Plus/>{t.newOrder.replace('+','').trim()}</button>}</div>
    </header>
    <div className="tile ledger">
      <nav className="pills">{tabs.map(([name,ids,urgent])=>{
        const active=Boolean(urgent)===urgentOnly&&ids.join()===statuses.join()
        return <button key={name} aria-pressed={active} onClick={()=>apply({...filters,statuses:ids,urgentOnly:!!urgent})}>
          {urgent&&<Zap/>}{name}<small>{scope.filter(o=>urgent?o.isUrgent:ids.length?ids.includes(o.status):true).length}</small>
        </button>
      })}
        <button onClick={actions.register}><Archive/>{rtl?'الملغاة':'Cancelled'}<small>{cancelled.length}</small></button>
      </nav>
      <div className="filterbar">
        <label className="lookup"><Search/><input type="search" aria-label={t.searchPlaceholder} placeholder={rtl?'اسم العميل أو رقم الطلب أو الهاتف':'Customer, order ID or phone'} value={query} onChange={e=>search(e.target.value)}/></label>
        <button className={'btn'+(count?' accented':'')} onClick={()=>setShow('filters')}><Filter/>{rtl?'تصفية':'Filters'}{count>0&&<b>{count}</b>}</button>
        <label className="sort"><ArrowUpDown/><select aria-label={rtl?'ترتيب حسب':'Sort by'} value={sort} onChange={e=>changeSort(e.target.value)}>
          {sortOptions.flatMap(([label,key])=>['desc','asc'].map(d=><option key={key+d} value={key+'-'+d}>{label} {d==='desc'?'↓':'↑'}</option>))}
        </select></label>
      </div>
      <div className="collection-line">
        <button className="balance-filter" aria-pressed={dueOnly} onClick={()=>apply({...filters,dueOnly:!dueOnly})}>
          <Wallet/>{dueLabel(rtl)}<b>{dueOrders.length}</b>{dueOnly&&<X/>}
        </button>
        {can('financialSummary')&&<span>{rtl?'المتبقي للتحصيل':'Due'} <Money value={amountDue}/></span>}
      </div>
      {(count>0||query)&&<div className="chips">
        {statuses.map(id=><button key={id} onClick={()=>apply({...filters,statuses:toggle(statuses,id)})}>{t.statuses[id-1]}<X/></button>)}
        {by.map(id=><button key={id} onClick={()=>apply({...filters,suppliers:toggle(by,id)})}>{id}<X/></button>)}
        {urgentOnly&&<button onClick={()=>apply({...filters,urgentOnly:false})}>{rtl?'مستعجل':'Urgent'}<X/></button>}
        <button className="reset" onClick={reset}>{t.clearFilters}</button>
      </div>}
      <div className="ord-row labels">{selectAll}<span>{t.customer}</span><span className="ord-date">{t.date}</span>
        <span className="ord-qty">{t.jackets}</span><span className="ord-vendor">{t.supplier}</span><span>{t.status}</span><span>{t.total}</span><span>{t.actions}</span></div>
      <div className="select-mobile">{selectAll}{rtl?'تحديد الكل':'Select all'}<small>{filtered.length} {t.ordersFound}</small></div>
      {list.map(o=><OrderLine key={o.id} {...{o,t,rtl,can,actions}} selected={selectedIds.has(o.id)} select={()=>select(prev=>toggle(prev,o.id))}
        selecting={!!picked.length} changeStatus={!picked.length&&can('orders')?()=>setShow(o):undefined}/>)}
      {!list.length&&<div className="nothing"><Package/><h3>{rtl?'ما حصلنا طلبات مطابقة':'No matching orders'}</h3><button className="btn" onClick={reset}>{t.clearFilters}</button></div>}
      <footer className="pagination">
        <span>{filtered.length} {t.ordersFound}</span>
        <IconButton label={rtl?'السابق':'Previous'} disabled={result.page<=1} onClick={()=>changePage(result.page-1)}><Forward rtl={!rtl}/></IconButton>
        <bdi dir="ltr">{result.page} / {result.pages}</bdi>
        <IconButton label={rtl?'التالي':'Next'} disabled={result.page>=result.pages} onClick={()=>changePage(result.page+1)}><Forward rtl={rtl}/></IconButton>
      </footer>
    </div>
    {picked.length>0&&<BatchBar {...{rtl,t,can,actions}} clear={()=>select([])} selected={picked} more={batch}/>}
    {show?.id&&<StatusSheet {...{t,rtl}} orders={[show]} close={()=>setShow('')}
      save={async status=>{const ok=await actions.update(show.id,status);if(ok)setShow('');return ok}}/>}
    {show==='filters'&&<Filters {...{t,rtl,filters,apply,suppliers}} close={()=>setShow('')}/>}
    {show==='tools'&&<Sheet title={rtl?'أدوات الطلبات':'Order tools'} rtl={rtl} close={()=>setShow('')} kind="command">
      <div className="tool-list" onClick={e=>{if(e.target.closest('button'))setShow('')}}>{tools}</div>
    </Sheet>}
  </div>
}

export function Detail({o,t,rtl,can,back,pay,update,changeVendor,tools,children}){
  const [panel,show]=useState('')
  const steps=phases.slice(0,-1).map(phase=>phase[2][0])
  const labels=rtl?['الطلب','التصميم','الإنتاج','الشحن','التسليم']:['Intake','Design','Production','Dispatch','Delivery']
  const due=balance(o)
  const stage=o.status===13?-1:steps.findLastIndex(n=>o.status>=n)
  return <div className="record">
    <button className="text-link back" onClick={back}>{rtl?<ArrowRight/>:<ArrowLeft/>}{can('orders')?t.orders:t.suppliers}</button>
    <header className="page-head">
      <h1 dir="ltr">{o.id}{o.isUrgent&&<Zap className="hot"/>}</h1>
      <div className="buttons">
        <button className="btn" onClick={()=>show('tools')}><Ellipsis/>{t.actions}</button>
        {can('payments')&&<button className="btn solid" onClick={pay}><Wallet/>{t.recordPayment.replace('+','').trim()}</button>}
      </div>
    </header>
    <div className="tile dossier">
      <div className="summary-client">
        <Garment type={o.orderType} large/>
        <div><h2>{o.customer||o.phone}</h2><p><MapPin/>{o.deliveryArea||'—'}<span>·</span>{typeName(o.orderType,rtl)}<span>·</span>{o.jackets} {t.jackets}</p></div>
        <button className="btn change-state" aria-label={(rtl?'تغيير الحالة':'Change status')+' · '+t.statuses[o.status-1]} disabled={!can('orders')} onClick={()=>show('status')}><Status id={o.status} t={t}/><ChevronDown/></button>
      </div>
      <div className="steps" key={o.status}>
        {steps.map((s,i)=><button key={s} aria-current={stage===i?"step":undefined} style={{"--step":i}} title={labels[i]} disabled={!can('orders')} onClick={()=>show(s)} className={stage>i?'done':stage===i?'now':''}>
          <i>{stage>i?<Check/>:i+1}</i>{labels[i]}
        </button>)}
      </div>
      <button className="record-vendor" disabled={!can('suppliers')} onClick={changeVendor}>
        <Factory/><span>{t.supplier}</span><strong>{o.supplier||t.unassigned}</strong>{can('suppliers')&&<ChevronDown/>}
      </button>
      <div className="paid-strip">
        {[[t.total,o.total],[t.paid,o.paid],[due<0?(rtl?'رصيد زائد':'Credit'):t.balance,Math.abs(due)]].map(([l,v])=><div key={l} className={due<=0?'settled':''}><small>{l}</small><Money value={v}/></div>)}
        <div><small>{rtl?'نسبة التحصيل':'Collected'}</small><strong>{o.total?Math.round(100*o.paid/o.total):0}%</strong><progress value={o.paid} max={o.total||1}/></div>
      </div>
    </div>
    <Module name="record-panels">{children}</Module>
    {(panel==='status'||typeof panel==='number')&&<StatusSheet {...{t,rtl}} orders={[o]}
      start={typeof panel==='number'?panel:undefined} close={()=>show('')} save={async status=>{const ok=await update(o.id,status);if(ok)show('');return ok}}/>}
    {panel==='tools'&&<Sheet title={t.actions} rtl={rtl} close={()=>show('')}>
      <div className="tool-list" onClick={e=>{if(e.target.closest('button'))show('')}}>{tools}</div>
    </Sheet>}
  </div>
}

export function CreateOrder({rtl,t,form,change,close,save,busy,id,error}){
  function input(key,label,kind='text',required=false){
    return <label><span>{label.replace('*','').trim()}{required&&<em> *</em>}</span><input data-initial={key==='customer'?'':undefined} required={required} aria-label={label} value={form[key]} onChange={e=>change(old=>({...old,[key]:e.target.value}))} type={kind} step={kind==='number'?(['total','paid'].includes(key)?'0.001':'1'):undefined} inputMode={kind==='number'?(['total','paid'].includes(key)?'decimal':'numeric'):undefined} placeholder={kind==='number'?'0':undefined}/></label>
  }
  return <Sheet title={t.createOrder} rtl={rtl} close={close} submit>
    <div className="sheet-content">
      <div className="order-code">{rtl?'رقم الطلب':'Order ID'}<bdi>{id}</bdi></div>
      <h3><UserRound/>{t.customerInfo}</h3>
      <div className="field-pair">{input('customer',t.customerName)}{input('phone',t.phoneNumber,'tel',true)}</div>
      <h3><Package/>{rtl?'تفاصيل الطلب':'Order details'}</h3>
      <label>{rtl?'نوع الطلب':'Order type'}<select value={form.orderType} onChange={e=>change({...form,orderType:e.target.value})}>
        <option value="">{rtl?'اختر النوع':'Select a type'}</option>
        {types.map(v=><option key={v} value={v}>{typeName(v,rtl)}</option>)}</select></label>
      <div className="field-pair">{input('jackets',t.numJackets,'number',true)}{input('extras',t.extras,'number')}</div>
      <h3><Truck/>{rtl?'التوصيل':'Delivery'}</h3>
      <div className="field-pair">{input('deliveryArea',t.deliveryArea)}
        <label>{t.deliveryPayment}<select value={String(form.deliveryPaid)} onChange={e=>change({...form,deliveryPaid:e.target.value==='true'})}>
          <option value="true">{t.deliveryPaid}</option><option value="false">{t.deliveryUnpaid}</option></select></label>
      </div>
      <h3><ReceiptText/>{t.financialSummary}</h3>
      <div className="field-pair">{input('total',t.totalAmount,'number',true)}{input('paid',t.paidAmount,'number')}</div>
      <div className="balance">{t.balance}<Money value={balance(form)}/></div>
    </div>
    {error&&<div role="alert">{error}</div>}
    <footer><button className="btn" onClick={close} disabled={busy}>{t.cancel}</button>
      <button className="btn solid" data-enter-submit="" onClick={save} disabled={busy}><Check/>{t.createOrder}</button></footer>
  </Sheet>
}

export function Receipt({rtl,t,o,close,save,busy,error}){
  const [amount,set]=useState(''), [ref,reference]=useState(''),[note,notes]=useState('')
  const remaining=balance(o)
  const after=balance(o,Number(amount))
  const hasAmount=Number.isFinite(Number(amount))&&Number(amount)>0
  return <Sheet title={t.recordPayment.replace('+','').trim()} rtl={rtl} close={close} submit kind="collect">
    <div className="sheet-content">
      <div className="order-code">{o.customer||o.phone}<bdi>{o.id}</bdi></div>
      <div className="due-card"><div>{remaining<0?(rtl?'رصيد زائد':'Credit'):t.remainBal}<strong><Money value={Math.abs(remaining)}/></strong></div>
        <div>{t.alreadyPaid}<strong><Money value={o.paid}/></strong></div></div>
      <label><span>{t.payAmount}</span><input data-initial type="number" step="0.001" inputMode="decimal" value={amount} onChange={e=>set(e.target.value)} aria-invalid={!!amount&&!hasAmount} placeholder="0.000"/></label>
      {remaining>0&&<button className="text-link" onClick={()=>set(String(+remaining.toFixed(3)))}>{rtl?'سداد المتبقي بالكامل':'Use full balance'}</button>}
      {amount&&!hasAmount&&<p className="due" role="status">{t.invalidAmount}</p>}
      {hasAmount&&<div className={'payment-after '+(after<0?'credit':after===0?'cleared':'')} role="status">
        <div>{after<0?<CircleAlert/>:after===0?<CircleCheck/>:<Wallet/>}
          {after<0?(rtl?'المبلغ الزائد بعد الدفع':'Credit after payment'):after===0?(rtl?'سداد كامل':'Fully paid'):(rtl?'المتبقي بعد الدفع':'Balance after payment')}
          <Money value={Math.abs(after)}/>
        </div>
        <progress max={o.total||1} value={Math.max(0,Number(o.paid)+Number(amount))}/>
      </div>}
      <label>{t.refNumber}<input value={ref} onChange={e=>reference(e.target.value)}/></label>
      <label>{t.notes}<textarea value={note} onChange={e=>notes(e.target.value)} rows={3} placeholder={t.notesPlaceholder}/></label>
    </div>
    {error&&<div role="alert">{error}</div>}
    <footer><button disabled={busy} className="btn" onClick={close}>{t.cancel}</button>
      <button disabled={busy||!hasAmount} className="btn solid" data-enter-submit="" onClick={()=>save(Number(amount),ref,note)}><Check/>{t.savePayment}</button></footer>
  </Sheet>
}
