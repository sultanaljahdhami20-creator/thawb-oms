export const types=['Cotton Full','Full Leather','Cotton & Leather','Hoodie','Mix']
export const typeName=(name,rtl)=>rtl?['قطن كامل','جلد كامل','قطن وجلد','هودي','مكس'][types.indexOf(name)]||name||'غير محدد':name||'Not set'
export const nfmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:3})
// Display OMR at baisa precision, including the running balance while typing.
export function balance(order,amount=0){
  return (Math.round(1000*order.total)-Math.round(1000*order.paid)-Math.round(1000*amount))/1000
}
export const phases=[
  ['استلام وتأكيد','Intake',[1,2,3],'#496899'],
  ['التصميم','Design',[4,5,6],'#98afcb'],
  ['الإنتاج','Production',[7,8,9],'#e05e5c'],
  ['المخزن والشحن','Dispatch',[10,11],'#e5ab59'],
  ['تم التسليم','Delivered',[12],'#219983'],
  ['توجد مشكلة','Has issue',[13],'#a24b67']
]
export function shortDate(date,rtl,year=false){
  if(!date)return '—'
  const d=new Date(date)
  return Number.isNaN(+d)?date:d.toLocaleDateString(rtl?'ar-OM-u-nu-latn':'en-GB',{day:'numeric',month:'short',year:year?'numeric':undefined,timeZone:'Asia/Muscat'})
}
