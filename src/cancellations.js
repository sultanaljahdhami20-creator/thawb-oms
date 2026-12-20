import {hasPermission} from './permissions.js'

export function splitOrders(rows) {
  const active=[],cancelled=[]
  for(const row of rows)(row.cancellation ? cancelled : active).push(row)
  cancelled.sort((a,b)=>Date.parse(b.cancellation.at)-Date.parse(a.cancellation.at))
  return {active,cancelled,archivedIds:new Set(cancelled.map(o=>o.id))}
}

export function canDiscard(order) {
  return !order.cancellation && order.paid===0 && !order.payments.length
}

function baisa(amount) {
  if(amount==null||amount==='')return NaN
  const value=Math.round(Number(amount)*1000)
  return Number.isSafeInteger(value)&&value>=0&&value/1000===Number(amount)?value:NaN
}

export function cancellationIssue(order,refunds) {
  if(order.cancellation)return 'order_already_cancelled'
  if(!Object.hasOwn(order,'cancellation'))return 'missing_migration'
  if(!Number.isFinite(baisa(order.total))||baisa(order.paid)!==order.payments.reduce((n,p)=>n+baisa(p.amount),0))return 'check_payments'
  if(refunds.some(r=>r.order_id===order.id&&['pending_review','approved','paid'].includes(r.status)))return 'check_compensation'
  return null
}

export function cancellationTotals(rows){
  const sum=field=>rows.reduce((n,o)=>n+baisa(o.cancellation[field]),0)/1000
  return {count:rows.length,total:sum('total'),paid:sum('paid'),refunded:sum('refunded')}
}

export function findCancellations(rows,search,from,to) {
  const query=search.trim().toLowerCase()
  return rows.filter(o=>{
    const c=o.cancellation
    const day=new Date(Date.parse(c.at)+4*3600000).toISOString().slice(0,10) // Oman, UTC+4
    return (!from||day>=from)&&(!to||day<=to)&&[o.id,o.customer,o.phone,c.reason,c.reference,c.by]
      .some(value=>String(value??'').toLowerCase().includes(query))
  })
}

export async function cancelOrder(client,user,order,refunds,form){
  if(!hasPermission(user,'cancelOrders'))throw new Error('cancellation_denied')
  const issue=cancellationIssue(order,refunds)
  if(issue)throw new Error(issue)
  const {id,paid,total,status}=order
  const request={actor_id:user.id,paid,total,reason:form.reason.trim(),method:paid?form.method:null,
    reference:paid?form.reference.trim():'',confirmed:form.confirmed,pin:form.pin}
  if(!request.confirmed||!request.reason||paid>0&&(!request.method||request.method!=='cash'&&!request.reference))
    throw new Error('invalid_cancellation')
  const {data,error}=await client.from('orders').update({cancellation:request})
    .eq('id',id).eq('paid',paid).eq('total',total).eq('status',status).is('cancellation',null)
    .select('*, payments(*)').single()
  if(error)throw error
  const c=data?.cancellation
  if(data?.id!==id||!c?.at||c.refunded!==paid||c.paid!==paid||c.total!==total||c.actor_id!==user.id)
    throw new Error('unconfirmed')
  return data
}
