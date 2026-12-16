import {nfmt} from './format'
import {useState,useRef,useLayoutEffect} from 'react'
import {Factory,Trash2,Pencil,Users,Check,Plus,UserPlus,Wallet,Box,Layers,Scissors,ShoppingBag,FileCheck,ChartPie,ClipboardList,Search} from 'lucide-react'
import {Status,IconButton,Money} from './Core'
import {orderAgeDays} from '../orderDates'
import {PERMISSIONS,hasPermission,canManageUser} from '../permissions'

export function Suppliers({orders,suppliers,rtl,can,t,assign,edit,remove,editList,view}){
  const [search,query]=useState('')
  const shown=suppliers.filter(s=>[s.name,s.spec,s.phone].join(' ').toLowerCase().includes(search.toLowerCase()))
  return <div className="vendors">
    <header className="page-head">
      <h1>{t.suppliers}<span className="number">{suppliers.length}</span></h1>
      <div className="buttons"><button className="btn" onClick={assign}><ClipboardList/>{t.assignOrders}</button>
        {can('manageSuppliers')&&<button className="btn solid" onClick={()=>edit(null)}><Plus/>{t.addSupplier.replace('+','')}</button>}</div>
    </header>
    <label className="lookup"><Search/><input placeholder={rtl?'بحث بالاسم أو التخصص أو الهاتف':'Name, speciality or phone'} type="search" value={search} onChange={e=>query(e.target.value)}/></label>
    <div className="paired">{shown.map(s=>{
      const all=orders.filter(o=>o.supplier===s.name),active=all.filter(o=>o.status!==12)
      const late=all.filter(o=>o.status<9&&orderAgeDays(o.date)>30)
      const Icon=[Factory,Scissors,Layers,ShoppingBag][suppliers.indexOf(s)%4]
      return <section className="tile vendor" key={s.id}>
        <header><span className="mill"><Icon/></span>
          <div><h2>{s.name}</h2><p>{s.spec} · <bdi>{s.phone}</bdi></p></div>
          {can('manageSuppliers')&&<><IconButton label={t.editSupplier} onClick={()=>edit(s)}><Pencil/></IconButton>
            <IconButton className="danger" label={rtl?'حذف المورد':'Delete supplier'} onClick={()=>remove(s.id)}><Trash2/></IconButton></>}
        </header>
        <div className="vendor-summary">{[[t.active,active.length],[t.deliv,all.length-active.length],[t.delayed,late.length]].map(([label,v])=><div key={label}><small>{label}</small><b>{v}</b></div>)}</div>
        <header><h3>{t.activeOrdersLabel}</h3><button className="text-link" onClick={()=>editList(s,all)}>{rtl?'تعديل الطلبات':'Edit orders'}<Pencil/></button></header>
        <div className="vendor-list">
          {active.map(o=><button key={o.id} onClick={()=>view(o)}><span>{o.customer||o.phone}<small>{o.id}</small></span><Status id={o.status} t={t}/></button>)}
          {!active.length&&<p>{t.noActiveOrders}</p>}
        </div>
      </section>
    })}</div>
    {!shown.length&&<p>{suppliers.length?(rtl?'لا توجد نتائج':'No matches'):t.noSuppliersYet}</p>}
  </div>
}
export function Team({users,rtl,t,user,edit,remove}){
  return <div>
    <header className="page-head"><h1>{t.userManagement}</h1><button className="btn solid" onClick={()=>edit(null)}><UserPlus/>{t.addUser.replace('+','')}</button></header>
    <div className="paired">{users.map(u=><section className="tile person" key={u.id}>
      <header><span className="mill">{u.name?.[0]||u.email?.[0]}</span><div><h2>{u.name}</h2><p dir="ltr">{u.email}</p></div>
        <IconButton label={rtl?'تعديل':'Edit'} disabled={!canManageUser(user,u)} onClick={()=>edit(u)}><Pencil/></IconButton>
        {u.id!==user.id&&canManageUser(user,u)&&<IconButton label={rtl?'حذف':'Delete'} className="danger" onClick={()=>remove(u.id)}><Trash2/></IconButton>}
      </header>
      <h3><Users/>{u.role==='admin'?t.adminRole:u.role==='cs'?t.csRole:t.viewerRole}</h3>
      <div className="access">{u.role==='admin'?<span><Check/>{rtl?'جميع الصلاحيات':'All permissions'}</span>:
        PERMISSIONS.filter(p=>hasPermission(u,p.key)).map(p=><span key={p.key}>{rtl?p.ar:p.en}</span>)}</div>
    </section>)}</div>
  </div>
}

export function Profit({rtl,sums,net,fmt,fmtAED,rate,debt,remaining,supplierPaid,customer,orders}){
  const items=[
    [rtl?'المبيعات':'Sales',sums.sales,'#fff'],
    [rtl?'تكلفة الموردين':'Supplier costs',sums.supplierCost,'#e05e5c'],
    [rtl?'المصاريف':'Expenses',sums.expenses,'#98b6fc'],
    [rtl?'التعويضات المعتمدة والمدفوعة':'Approved & paid refunds',sums.refunds,'#f0a357'],
    [rtl?'التوصيل':'Delivery',sums.deliveryCost,'#70cec3']
  ]
  const cards=[
    [Box,rtl?'إجمالي الجاكيتات':'Total jackets',nfmt(orders.reduce((s,o)=>s+o.jackets,0)),orders.length+(rtl?' طلب':' orders')],
    [Factory,rtl?'التكلفة المتوقعة للموردين':'Supplier cost',fmtAED(sums.supplierCost*rate),fmt(sums.supplierCost)],
    [FileCheck,rtl?'المدفوع للموردين':'Paid to suppliers',fmtAED(supplierPaid),fmt(supplierPaid/rate)],
    [Wallet,rtl?'المتبقي للموردين':'Supplier balance',fmtAED(remaining),fmt(remaining/rate)],
    [Users,rtl?'مستحقات العملاء':'Customer balances',fmt(customer),fmtAED(customer*rate)]
  ]
  const total=items.slice(1).reduce((s,[,v])=>s+Math.max(v,0),0)+Math.max(0,net)
  return <>
    <div className="profit">
      <section>
        <h2><ChartPie/>{rtl?'صافي الربح المتوقع':'Expected net profit'}</h2>
        <strong><Money value={net}/></strong>
        <div className="band">{[[null,net,'#fff'],...items.slice(1)].map(([label,v,c])=><i key={label||'net'} style={{width:Math.max(0,v)/(total||1)*100+'%',background:c}}/>)}</div>
        <p>{rtl?'يشمل المتبقي للموردين صافي الديون السابقة':'Supplier balance includes net opening debts'} · <bdi>{fmtAED(debt)}</bdi></p>
      </section>
      <div>{items.map(([label,v,c],i)=><div key={label}><i style={{background:c}}/>{label}<bdi dir="ltr">{i>0?'− ':''}{fmt(v)}</bdi></div>)}</div>
    </div>
    <div className="fin-cards">{cards.map(([Icon,label,v,alt])=><div className="tile" key={label}><Icon/><span>{label}</span><bdi>{v}</bdi><small>{alt}</small></div>)}</div>
  </>
}

export function Spend({sum,categories,rtl}){
  return <div className="spend"><div className="tile"><span>{rtl?'إجمالي المصاريف':'Total expenses'}</span>
    <strong><Money value={sum}/></strong>
    <div className="band">{categories.map(({cat,total},i)=><i key={cat} style={{width:total/(sum||1)*100+'%',background:['#42618e','#e05e5c','#219983','#f0a357','#89abc4','#625e85','#8f4160'][i]}}/>)}</div></div>
    <div className="tile">{categories.map(({cat,total},i)=><div key={cat}><i style={{background:['#42618e','#e05e5c','#219983','#f0a357','#89abc4','#625e85','#8f4160'][i]}}/>{cat}<Money value={total}/></div>)}</div>
  </div>
}
export function QuickPeriod({rtl,pick}){
  return <div className="quick-period">{[7,30,90].map(n=><button className="btn" key={n} onClick={()=>pick(n)}>{rtl?'آخر '+n+(n===7?' أيام':' يومًا'):'Last '+n+' days'}</button>)}<button className="btn" onClick={()=>pick(0)}>{rtl?'كل الفترات':'All dates'}</button></div>
}

// Preserve the existing action cells and inputs. Each card uses captions from
// its own column headers, including user-selected report columns.
export function Module({children,name}){
  const ref=useRef(null)
  useLayoutEffect(()=>{
    const element=ref.current
    function apply(){
      for(const table of element.querySelectorAll('table')){
        const labels=Array.from(table.tHead?.rows[0]?.cells||[],c=>c.textContent.trim())
        if(!labels.length)continue
        table.classList.add('adaptive')
        for(const body of table.tBodies)for(const row of body.rows){
          let index=0
          for(const cell of row.cells){
            cell.dataset.caption=cell.colSpan>1?'':labels[index]||''
            index+=cell.colSpan
          }
        }
      }
    }
    apply()
    const watch=new MutationObserver(apply)
    watch.observe(element,{childList:true,characterData:true,subtree:true})
    return ()=>watch.disconnect()
  },[])
  return <div className={'module '+name} ref={ref}>{children}</div>
}
