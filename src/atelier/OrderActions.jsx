import {useState} from 'react'
import {Check, Factory, Ellipsis, X, ListChecks, Package, ChevronDown, CircleAlert, Search, UserRoundMinus} from 'lucide-react'
import {Sheet, IconButton, Status, Garment} from './Core'
import {phases, nfmt} from './format'
import {filterOrders} from '../orderFilters'

export function Selection({checked,partial,...props}){
  return <input type="checkbox" ref={node=>{if(node)node.indeterminate=!!partial}} checked={checked} {...props}/>
}

export function BatchBar({rtl,t,selected,can,actions,clear,more}){
  const [open,show]=useState(false)
  const count=selected.length
  const jackets=selected.reduce((n,o)=>n+o.jackets,0)
  const clearLabel=rtl?'إلغاء التحديد':'Clear selection'
  const statusLabel=rtl?'تغيير الحالة':'Change status'
  const showMore=can('deleteOrders')||selected.some(o=>o.status===10)
  return <div className="batch">
    <section role="group" aria-label={rtl?'إجراءات الطلبات المحددة':'Selected order actions'}>
      <IconButton label={clearLabel} onClick={clear}><X/></IconButton>
      <span aria-live="polite"><strong>{count} {rtl?'محدد':'selected'}</strong><small>{nfmt(jackets)} {t.jackets}</small></span>
      {can('orders')&&<button aria-label={statusLabel} onClick={actions.bulk}><ListChecks/>{t.status}</button>}
      {can('suppliers')&&<button aria-label={t.assignOrders} onClick={actions.assign}><Factory/>{t.supplier}</button>}
      {showMore&&<IconButton label={t.actions} onClick={()=>show(true)}><Ellipsis/></IconButton>}
    </section>
    {open&&<Sheet title={t.actions+' ('+count+')'} rtl={rtl} close={()=>show(false)} kind="command">
      <div className="tool-list" onClick={e=>{if(e.target.closest('button'))show(false)}}>{more}</div>
    </Sheet>}
  </div>
}

function OrderStamp({o,t}){
  return <div className="order-stamp">
    <Garment type={o.orderType}/>
    <span><strong>{o.customer||o.phone}</strong><small dir="ltr">{o.id}</small></span>
    <Status id={o.status} t={t}/>
  </div>
}

export function StatusSheet({t,rtl,orders,save,close,start}){
  const first=orders[0]
  const current=orders.every(o=>o.status===first?.status)?first?.status:null
  const [next,choose]=useState(current)
  const [busy,setBusy]=useState(false)
  const [failed,setFailed]=useState(false)
  const count=orders.filter(o=>o.status!==next).length
  const target=start??current??1
  async function apply(){
    if(busy||!next||!count)return
    setBusy(true)
    setFailed(false)
    try{setFailed(await save(next)===false)}finally{setBusy(false)}
  }
  return <Sheet kind="work-sheet status-sheet" rtl={rtl} title={rtl?'تغيير الحالة':'Change status'} close={()=>{if(!busy)close()}}>
    {orders.length===1?<OrderStamp o={first} t={t}/>:
      <div className="order-stamp"><Package/><strong>{rtl?'الطلبات المحددة':'Selected orders'} · {orders.length}</strong>{current&&<Status t={t} id={current}/>}</div>}
    <div className="status-list scroll-list">
      {phases.map(([ar,en,ids])=><section key={en}>
        <h3>{rtl?ar:en}</h3>
        {ids.map(id=><button key={id} data-initial={target===id?'':undefined} aria-pressed={next===id} disabled={busy}
          onClick={()=>choose(id)}>
          <b>{String(id).padStart(2,'0')}</b><Status t={t} id={id}/>
          {id===current&&<small>{rtl?'الحالية':'Current'}</small>}
          {id===next&&<Check/>}
        </button>)}
      </section>)}
    </div>
    {failed&&<div role="alert">{rtl?'تعذّر تأكيد التغيير. حدّث الصفحة وتحقق من حالة الطلبات.':'Change not confirmed. Refresh and check the orders.'}</div>}
    <footer>
      <span aria-live="polite">{next?<Status t={t} id={next}/>:<small>{rtl?'اختر الحالة الجديدة':'Choose a status'}</small>}</span>
      <button className="btn solid" onClick={apply} disabled={busy||!next||!count}><Check/>{rtl?'تأكيد التغيير':'Apply change'}{orders.length>1?' ('+count+')':''}</button>
    </footer>
  </Sheet>
}

// Editing a supplier's roster allows additions and removals. Transfer from
// another supplier stays exclusive to the existing assignment workflow.
export function AssignmentSheet({t,rtl,orders,suppliers,vendorId,chooseVendor,editing,selected,select,close,save,error}){
  const [initial]=useState(()=>new Set(selected))
  const [query,search]=useState('')
  const [tab,show]=useState(!editing&&initial.size?'selected':'all')
  const [busy,setBusy]=useState(false)
  const target=editing||suppliers.find(s=>String(s.id)===String(vendorId))
  const ids=new Set(selected)
  const picked=orders.filter(o=>ids.has(o.id))
  const locked=o=>!!(editing&&o.supplier&&o.supplier!==editing.name)
  const list=orders.filter(o=>editing||initial.has(o.id)||(o.status>=3&&o.status<=11))
  const scoped=tab==='selected'?picked:tab==='free'?list.filter(o=>!o.supplier):list
  const matches=filterOrders(scoped,{search:query})
  const editable=matches.filter(o=>!locked(o))
  const marked=editable.filter(o=>ids.has(o.id)).length
  const jackets=picked.reduce((n,o)=>n+o.jackets,0)
  const transfers=target?picked.filter(o=>o.supplier&&o.supplier!==target.name).length:0
  const changed=editing?list.filter(o=>(o.supplier===editing.name)!==ids.has(o.id)).length:picked.length
  const noChange=!target||!changed||busy
  const title=editing?(rtl?'تعديل الطلبات المسندة':'Edit assigned orders'):t.assignOrders
  const scopeLabel=rtl?'تحديد نتائج البحث':'Select matching orders'
  const searchLabel=rtl?'الاسم أو رقم الطلب أو الهاتف':'Customer, order ID or phone'
  function toggle(rows,checked){
    const next=new Set(ids)
    for(const row of rows)if(!locked(row)){if(checked)next.add(row.id);else next.delete(row.id)}
    select([...next])
  }
  async function apply(){
    if(noChange)return
    setBusy(true)
    try{await save()}finally{setBusy(false)}
  }
  return <Sheet kind="work-sheet assign-sheet" rtl={rtl} title={title} close={()=>{if(!busy)close()}}>
    <div className="assignment-tools">
      {editing?<h3><Factory/>{editing.name}</h3>:<label className="choose-vendor">
        <Factory/><select value={vendorId} aria-label={t.selectSupplier} disabled={busy} onChange={e=>chooseVendor(suppliers.find(s=>String(s.id)===e.target.value)?.id??"")}>
          <option value="">{suppliers.length?t.selectSupplier:t.noSuppliersYet}</option>
          {suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select><ChevronDown/>
      </label>}
      <label className="lookup"><Search/><input type="search" aria-label={searchLabel} placeholder={searchLabel} value={query} onChange={e=>search(e.target.value)}/></label>
      <div className="assign-tabs">
        {[
          ['all',rtl?'الكل':'All'],['free',rtl?'دون مورّد':'Unassigned'],['selected',rtl?'المحدّد':'Selected']
        ].map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>show(id)}>{label}</button>)}
      </div>
      <label className="assign-count">
        <Selection aria-label={scopeLabel} checked={!!marked&&marked===editable.length} partial={marked&&marked<editable.length}
          disabled={!editable.length||busy} onChange={e=>toggle(editable,e.target.checked)}/>
        {rtl?'تحديد النتائج':'Select results'} <b>{editable.length}</b>
      </label>
    </div>
    <div className="scroll-list assign-list" key={tab+':'+query}>
      {matches.map(o=><label key={o.id} className={locked(o)?'locked':''}>
        <input type="checkbox" aria-label={o.id} checked={ids.has(o.id)} disabled={busy||locked(o)} onChange={e=>toggle([o],e.target.checked)}/>
        <span><strong>{o.customer||o.phone}</strong><small dir="ltr">{o.id}</small></span>
        <Status t={t} id={o.status}/>
        <small>{o.supplier||t.unassigned}</small>
        <small>{nfmt(o.jackets)} {t.jackets}</small>
      </label>)}
      {!matches.length&&<div className="nothing">
        <Package/><p>{tab==='selected'&&!picked.length?(rtl?'ما حدّدت أي طلب':'No orders selected'):(rtl?'لا توجد طلبات مطابقة':'No matching orders')}</p>
        <button className="text-link" onClick={()=>{search('');show('all')}}>{rtl?'عرض الكل':'Show all'}</button>
      </div>}
    </div>
    {transfers>0&&<div className="transfer-warning" role="status"><CircleAlert/>{rtl?'طلبات ستُنقل من مورّد آخر':'Orders moving from another supplier'} · {transfers}</div>}
    {error&&<div role="alert">{error}</div>}
    <footer>
      <span aria-live="polite"><strong>{picked.length} {rtl?'محدد':'selected'}</strong><small>{nfmt(jackets)} {t.jackets}</small></span>
      <button className="btn solid" disabled={noChange} onClick={apply}><Check/>{editing?(rtl?'حفظ التعديلات':'Save changes'):t.confirmAssign}</button>
    </footer>
  </Sheet>
}

export function VendorSheet({o,t,rtl,suppliers,save,close,error}){
  const [name,choose]=useState(o.supplier||'')
  const [busy,setBusy]=useState(false)
  async function apply(){
    if(busy)return
    setBusy(true)
    try{await save(name)}finally{setBusy(false)}
  }
  return <Sheet kind="vendor-sheet" title={rtl?'تغيير المورد':'Change supplier'} rtl={rtl} close={()=>{if(!busy)close()}}>
    <OrderStamp o={o} t={t}/>
    <div className="matches">
      {suppliers.map(s=><button key={s.id} disabled={busy} aria-pressed={name===s.name} onClick={()=>choose(s.name)}>
        <Factory/><span>{s.name}<small>{s.spec}{s.unitPrice?' · '+nfmt(s.unitPrice)+' AED':''}</small></span>
        {name===s.name&&<Check/>}
      </button>)}
      {o.supplier&&<button disabled={busy} aria-pressed={!name} onClick={()=>choose('')}><UserRoundMinus/><span>{rtl?'إزالة المورد الحالي':'Remove current supplier'}</span>{!name&&<Check/>}</button>}
      {!suppliers.length&&<p>{t.noSuppliersYet}</p>}
    </div>
    {error&&<div role="alert">{error}</div>}
    <footer><button className="btn" disabled={busy} onClick={close}>{t.cancel}</button>
      <button className="btn solid" disabled={busy||name===(o.supplier||'')} onClick={apply}><Check/>{rtl?'حفظ التعديلات':'Save changes'}</button>
    </footer>
  </Sheet>
}
