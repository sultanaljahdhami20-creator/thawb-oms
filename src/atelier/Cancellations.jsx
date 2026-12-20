import {useEffect,useRef,useState} from 'react'
import {Archive,ArrowLeft,ArrowRight,Printer,Search,Undo2} from 'lucide-react'
import {Forward,Money,Sheet} from './Core'
import {shortDate} from './format'
import {cancelOrder,cancellationIssue,cancellationTotals,findCancellations} from '../cancellations'
import {loadQuery} from '../orderFilters'
import {openFinancialReportPrint} from '../financialReportPrint'

const methods={transfer:['تحويل بنكي','Bank transfer'],cash:['نقدًا','Cash'],card:['بطاقة','Card'],other:['أخرى','Other']}
function message(code,rtl){
  const copy={
    missing_migration:['ميزة الإلغاء غير مفعّلة في قاعدة البيانات. لا تردّ المبلغ من هنا.','Order cancellation has not been enabled in the database.'],
    order_already_cancelled:['سبق إلغاء هذا الطلب. لا تردّ المبلغ مرة أخرى. حدّث الصفحة لعرض السجل.','Already cancelled. Do not refund again. Refresh to view the record.'],
    check_payments:['المدفوع لا يطابق سجل الدفعات أو يحتاج إلى تصحيح. راجع الدفعات قبل رد أي مبلغ.','Check the payment history and recorded amounts before refunding.'],
    check_compensation:['يوجد تعويض مفتوح أو مدفوع. راجع سجل التعويضات قبل أي استرداد لتجنب الدفع مرتين.','An open or paid compensation exists. Review it before issuing a refund to avoid paying twice.'],
    cancellation_pin:['تحقق من رمز الحماية في الإعدادات.','Check the security PIN in Settings.'],
    cancellation_denied:['ليست لديك صلاحية إلغاء الطلبات.','You do not have permission to cancel orders.'],
    unavailable:['تعذّر التحقق من آخر الدفعات. حدّث الصفحة قبل إرجاع أي مبلغ.','Could not verify the latest payments. Refresh before refunding.'],
    unconfirmed:['لم نتأكد من حفظ الإلغاء. حدّث الصفحة وراجع السجل قبل المحاولة. لا تردّ المبلغ مرتين.','Cancellation not confirmed. Refresh and check the register before retrying. Do not refund twice.']
  }
  return (copy[code]||copy.unconfirmed)[rtl?0:1]
}

function Amounts({total,paid,refunded,rtl,preview=false}){
  return <dl className="cancel-amounts">
    <div><dt>{rtl?'قيمة الطلب':'Order value'}</dt><dd><Money value={total}/></dd></div>
    <div><dt>{rtl?'المدفوع':'Paid'}</dt><dd><Money value={paid}/></dd></div>
    <div><dt>{preview?(rtl?'المطلوب ردّه':'To refund'):(rtl?'المُستردّ':'Refunded')}</dt><dd><Money value={refunded}/></dd></div>
  </dl>
}

export function CancelSheet({id,client,rtl,t,user,settings,close,saved}){
  const [review,setReview]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [form,setForm]=useState({reason:'',method:'',reference:'',confirmed:false,pin:''})
  const tr=(ar,en)=>rtl?ar:en
  const update=patch=>setForm(previous=>({...previous,confirmed:false,...patch}))
  // Re-read the payment ledger before displaying a refund instruction. The
  // database checks it again under the order lock when the operator confirms.
  useEffect(()=>{
    let stopped=false
    Promise.all([
      loadQuery(client.from('orders').select('*, payments(*)').eq('id',id)).then(result=>result.data?.[0]),
      loadQuery(client.from('compensation_requests').select('order_id,status').eq('order_id',id))
    ]).then(([order,requests])=>{
      if(stopped)return
      if(!order||!Array.isArray(order.payments)||!requests.data||requests.error){setError('unavailable');return}
      const issue=cancellationIssue(order,requests.data)
      if(issue)setError(issue)
      else setReview({order,refunds:requests.data})
    }).catch(()=>{if(!stopped)setError('unavailable')})
    return ()=>{stopped=true}
  },[client,id])
  const o=review?.order
  const paid=o?.paid>0
  const pin=settings.requirePinForDelete||(paid&&settings.requirePinForPayment)
  const ready=review&&form.reason.trim()&&form.confirmed&&(!pin||form.pin)&&
    (!paid||(form.method&&(form.method==='cash'||form.reference.trim())))
  async function save(){
    if(!ready||busy)return
    setError('')
    setBusy(true)
    try{
      const row=await cancelOrder(client,user,o,review.refunds,form)
      saved(row)
    }catch(e){
      setBusy(false)
      setError(e?.message||'unconfirmed')
      if(e?.message!=='cancellation_pin')setReview(null)
      update({pin:''})
    }
  }
  return <Sheet kind="cancel-sheet" rtl={rtl} close={()=>{if(!busy)close()}} title={<>{tr('إلغاء الطلب','Cancel order')} · <bdi dir="ltr">{id}</bdi></>}>
    <div className="sheet-content">
      {!review&&!error&&<p role="status">{tr('نتحقق من الدفعات…','Checking payments…')}</p>}
      {o&&<>
        <h3>{o.customer||o.phone} · {t.statuses[o.status-1]}</h3>
        {o.customer&&<bdi dir="ltr">{o.phone}</bdi>}
        <Amounts {...{rtl,total:o.total,paid:o.paid,refunded:o.paid}} preview/>
        <p>{tr('سيُحفظ الطلب ورقمه ودفعاته في سجل الإلغاءات، ويخرج من المبيعات والتحصيل والطلبات الجارية. الإلغاء نهائي.','The order number and payments stay in the register. Cancellation permanently removes this order from sales, collections and active work.')}</p>
        {(o.supplier||[11,12].includes(o.status))&&<p className="cancel-warning">{tr('راجع أي تكلفة فعلية للمورد أو التوصيل. تُستبعد التكاليف التقديرية للطلب وتبقى الدفعات المسجّلة للمورد.','Check actual supplier or delivery costs. Estimates are removed while recorded supplier payments remain.')} <bdi>{o.supplier}</bdi></p>}
        <label>{tr('سبب الإلغاء','Cancellation reason')}<textarea name="reason" rows={2} maxLength={400} value={form.reason} onChange={e=>update({reason:e.target.value})}/></label>
        {paid&&<>
          <label>{tr('طريقة ردّ المبلغ','Refund method')}<select name="method" value={form.method} onChange={e=>update({method:e.target.value,reference:''})}>
            <option value="">{tr('اختر الطريقة','Choose method')}</option>
            {Object.entries(methods).map(([key,label])=><option key={key} value={key}>{label[rtl?0:1]}</option>)}
          </select></label>
          <label>{tr('مرجع الاسترداد','Refund reference')} {form.method==='cash'&&tr('(اختياري)','(optional)')}<input name="reference" value={form.reference} maxLength={100} onChange={e=>update({reference:e.target.value})}/></label>
        </>}
        {pin&&<label>{tr('رمز الحماية','Security PIN')}<input type="password" autoComplete="off" value={form.pin} onChange={e=>update({pin:e.target.value})}/></label>}
        <p className="cancel-warning">{paid?tr('الاسترداد يتم خارج البوابة. هذا الإجراء يسجّل الردّ فقط ولا يحوّل الأموال.','Refund outside the portal. This action records the refund and does not transfer money.'):tr('لا توجد دفعات لردّها.','No payment to refund.')}</p>
        <label className="cancel-check"><input type="checkbox" checked={form.confirmed} onChange={e=>update({confirmed:e.target.checked})}/>
          <span>{paid?<>{tr('أؤكد أنني أرجعت للعميل كامل المدفوع','I returned the full payment of')} <Money value={o.paid}/></>:tr('أؤكد إلغاء الطلب بدون استرداد','Confirm cancellation without a refund')}</span>
        </label>
      </>}
    </div>
    {error&&<div role="alert">{message(error,rtl)}</div>}
    <footer><button className="btn" disabled={busy} onClick={close}>{tr('رجوع','Back')}</button>
      {o&&<button className="btn cancel-submit" onClick={save} disabled={busy||!ready}><Undo2/>{busy?tr('جارٍ الحفظ…','Saving…'):tr('تأكيد الإلغاء','Confirm cancellation')}</button>}
    </footer>
  </Sheet>
}

export function CancelRecord({o,rtl,t,close}){
  const c=o.cancellation,receipt=useRef(null)
  const [blocked,setBlocked]=useState(false)
  const tr=(ar,en)=>rtl?ar:en
  const title=tr('إيصال إلغاء الطلب','Order cancellation receipt')
  return <Sheet rtl={rtl} title={title} close={close}>
    <div className="sheet-content cancel-record">
      <div ref={receipt}>
        <h2 dir="ltr">THAWB · {o.id}</h2>
        <p>{title} · {shortDate(c.at,rtl,true)}</p>
        <h3>{o.customer||o.phone}</h3>
        <Amounts {...c} rtl={rtl}/>
        <p>{c.refunded>0?tr('تم ردّ كامل المبلغ المدفوع','Full payment refunded'):tr('أُلغي الطلب دون دفعات','Cancelled without payments')} {methods[c.method]?.[rtl?0:1]} <bdi>{c.reference}</bdi></p>
        <p>{tr('لا يوجد مبلغ متبقٍ على العميل.','No balance due.')}</p>
      </div>
      <h3>{tr('السجل الداخلي','Internal record')}</h3>
      <p>{tr('سبب الإلغاء','Reason')} · {c.reason}</p>
      <p>{c.by} · {new Date(c.at).toLocaleString(rtl?'ar-OM-u-nu-latn':'en-GB',{timeZone:'Asia/Muscat'})}</p>
      <p><bdi>{o.phone}</bdi> · {shortDate(o.date,rtl,true)} · {t.statuses[c.status-1]} · {o.jackets} {t.jackets} {o.supplier}</p>
      {!!o.payments.length&&<><h3>{tr('الدفعات الأصلية','Original payments')}</h3>
        {o.payments.map(p=><p key={p.id}>{shortDate(p.date,rtl,true)} · <Money value={p.amount}/> · {p.by} <bdi>{p.ref}</bdi> {p.note}</p>)}</>}
    </div>
    {blocked&&<p role="alert">{tr('اسمح بفتح نافذة الطباعة.','Allow pop-ups to print.')}</p>}
    <footer><button className="btn solid" onClick={()=>setBlocked(!openFinancialReportPrint(receipt.current,rtl,title))}><Printer/>{tr('طباعة نسخة العميل','Print customer copy')}</button></footer>
  </Sheet>
}

export function CancellationRegister({rows,rtl,view,back}){
  const [search,setSearch]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('')
  const list=findCancellations(rows,search,from,to)
  const tr=(ar,en)=>rtl?ar:en
  return <section className="cancel-register">
    {back&&<button className="text-link back" onClick={back}>{rtl?<ArrowRight/>:<ArrowLeft/>}{tr('الطلبات','Orders')}</button>}
    <header className="page-head"><h2><Archive/> {tr('سجل الإلغاءات','Cancellation register')} <span className="number">{list.length}</span></h2></header>
    <div className="tile">
      <div className="cancel-filters">
        <label className="lookup"><Search/><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={tr('رقم الطلب، العميل، الهاتف أو المرجع','Order, customer, phone or reference')} aria-label={tr('بحث في الإلغاءات','Search cancellations')}/></label>
        <label>{tr('من','From')}<input type="date" value={from} max={to} onChange={e=>setFrom(e.target.value)}/></label>
        <label>{tr('إلى','To')}<input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></label>
        {(search||from||to)&&<button className="text-link" onClick={()=>{setSearch('');setFrom('');setTo('')}}>{tr('مسح','Clear')}</button>}
      </div>
      <Amounts {...cancellationTotals(list)} rtl={rtl}/>
      {list.map(o=><button className="cancel-line" key={o.id} onClick={()=>view(o)}>
        <span><strong>{o.customer||o.phone}</strong><small dir="ltr">{o.id}</small></span>
        <span>{shortDate(o.cancellation.at,rtl,true)}<small>{o.cancellation.reason}</small></span>
        <span>{tr('القيمة','Value')} <Money value={o.cancellation.total}/></span>
        <span>{tr('المُستردّ','Refunded')} <Money value={o.cancellation.refunded}/></span><Forward rtl={rtl}/>
      </button>)}
      {!list.length&&<p className="nothing">{tr('لا توجد إلغاءات مطابقة','No matching cancellations')}</p>}
    </div>
  </section>
}
