import test from 'node:test'
import assert from 'node:assert/strict'
import {canDiscard,cancelOrder,cancellationIssue,cancellationTotals,findCancellations,splitOrders} from '../src/cancellations.js'
import {deliverySummary,expectedNetProfit} from '../src/deliveryAccounting.js'
import {filterOrders} from '../src/orderFilters.js'
import {hasPermission,setPermission} from '../src/permissions.js'

const order={id:'T-1',customer:'Maha',phone:'00012',status:8,total:20,paid:4.375,payments:[{amount:1.125},{amount:3.25}],cancellation:null}
const user={role:'admin',id:'owner'}
const form={confirmed:true,method:'transfer',reference:' ref-77 ',reason:' Changed plans '}
const receipt={...order,cancellation:{...form,actor_id:user.id,at:'2026-12-19T20:30:00Z',total:20,paid:4.375,refunded:4.375}}
const open={...order,id:'T-2',total:42,paid:10}

test('full return of the deposit removes sales, collections, dues, production and delivery only once',()=>{
  const {active,cancelled,archivedIds}=splitOrders([open,receipt])
  assert.deepEqual(active,[open])
  assert.ok(archivedIds.has(order.id))
  assert.deepEqual(filterOrders(active,{type:'outstanding'}),[open])
  assert.equal(deliverySummary(active).total,2)
  assert.equal(active.reduce((s,o)=>s+o.paid,0),10)
  assert.equal(active.reduce((s,o)=>s+o.total-o.paid,0),32)
  assert.equal(expectedNetProfit({sales:active[0].total,deliveryCost:2,supplierCost:10,expenses:1,refunds:0}),29)
  assert.deepEqual(cancellationTotals(cancelled),{count:1,total:20,paid:4.375,refunded:4.375})
  assert.equal(canDiscard(order),false)
  assert.equal(canDiscard(receipt),false)
  assert.equal(canDiscard({...order,paid:0,payments:[]}),true)
})

test('lookup uses Oman cancellation date and supports phone, reference, reason and number',()=>{
  for(const q of ['00012','REF-77','plans','T-1','maha'])
    assert.deepEqual(findCancellations([receipt],q,'2026-12-20','2026-12-20'),[receipt])
  assert.deepEqual(findCancellations([receipt],'','','2026-12-19'),[])
})

test('invalid payment histories, double refunds and overlapping compensation are blocked',()=>{
  assert.equal(cancellationIssue(receipt,[]),'order_already_cancelled')
  for(const paid of [0,-1,4.376,4.3751,NaN])assert.equal(cancellationIssue({...order,paid},[]),'check_payments')
  for(const status of ['approved','paid','pending_review'])assert.equal(cancellationIssue(order,[{order_id:order.id,status}]),'check_compensation')
  assert.equal(cancellationIssue(order,[{order_id:order.id,status:'rejected'}]),null)
  assert.equal(cancellationIssue({...order,paid:0,payments:[]},[]),null)
  assert.equal(cancellationIssue({...order,paid:0.3,payments:[{amount:0.1},{amount:0.2}]},[]),null)
})

test('cancelling is a separate opt-in permission and requires confirmation and evidence',async()=>{
  const staff={role:'cs',perms:{orders:true,deleteOrders:true,payments:true}}
  await assert.rejects(cancelOrder(null,staff,order,[],form),/denied/)
  assert.equal(hasPermission({...staff,perms:setPermission(staff,'cancelOrders',true)},'cancelOrders'),true)
  for(const patch of [{confirmed:false},{reference:' '},{reason:' '},{method:''}])
    await assert.rejects(cancelOrder(null,user,order,[],{...form,...patch}),/invalid/)
})

test('the write compares original values and requires a matching server receipt',async()=>{
  const where={}
  let response={data:receipt}
  const query={from:()=>query,update:patch=>{assert.deepEqual(Object.keys(patch),['cancellation']);assert.equal(patch.cancellation.reference,'ref-77');return query},
    eq:(k,v)=>{where[k]=v;return query},is:(k,v)=>query.eq(k,v),select:()=>query,single:()=>response}
  const save=()=>cancelOrder(query,user,order,[],form)
  assert.deepEqual(await save(),receipt)
  assert.deepEqual(where,{id:order.id,paid:4.375,total:20,status:8,cancellation:null})
  for(const data of [null,order,{...receipt,cancellation:{...receipt.cancellation,refunded:20}}]){
    response={data};await assert.rejects(save(),/unconfirmed/)
  }
  response={error:new Error('offline')};await assert.rejects(save(),/offline/)
})
