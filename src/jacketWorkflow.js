// Workflow events live alongside legacy notes so installations with the original
// schema keep working. Each event is an immutable snapshot; the latest explicit
// snapshot wins over legacy order/report statuses. Images belong to note events.
// original_date_unknown distinguishes completing an old order-only case from
// registering a genuinely new report (created_at itself is NOT NULL in legacy DBs).
export const TABS = [['new', 'جديدة', 'New'], ['active', 'قيد المتابعة', 'Following up'], ['paused', 'معلّقة', 'On hold'], ['resolved', 'تم الحل', 'Resolved'], ['rejected', 'مرفوضة', 'Rejected'], ['cancelled', 'ملغاة', 'Cancelled'], ['refund', 'استرجاع المبلغ', 'Refund'], ['all', 'الكل', 'All']];
export const TYPES = [['size', 'مقاس', 'Size'], ['embroidery', 'تطريز / اسم', 'Embroidery / name'], ['color', 'لون', 'Color'], ['wrong', 'جاكيت مختلف', 'Wrong jacket'], ['defect', 'عيب تصنيع', 'Manufacturing defect'], ['other', 'أخرى', 'Other']];
export const STAGES = [['review', 'مراجعة البلاغ', 'Reviewing report'], ['waiting', 'بانتظار استلامه من العميل', 'Waiting for customer'], ['received', 'تم استلامه من العميل', 'Received from customer'], ['warehouse', 'في المخزن', 'In warehouse'], ['courier', 'عند شركة التوصيل', 'With delivery company'], ['factory', 'تم إرساله للمصنع', 'Sent to factory'], ['modifying', 'عند المصنع — قيد التعديل', 'At factory — being modified'], ['modified', 'انتهى التعديل', 'Modification finished'], ['returned', 'تم استلامه من المصنع', 'Received from factory'], ['ready', 'جاهز للتسليم', 'Ready for delivery'], ['sent', 'أُرسل للعميل', 'Sent to customer'], ['replacement', 'يحتاج استبدال', 'Needs replacement']];
export function array(value) {
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed.filter(item => item && typeof item === 'object' && !Array.isArray(item)) : [];
  } catch {
    return [];
  }
}
export function reportArrays(report) {
  const read = value => {
    if (value === undefined) return [];
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    if (!Array.isArray(parsed) || parsed.some(item => !item || typeof item !== 'object' || Array.isArray(item))) throw new Error('Unrecognized stored report data');
    return parsed;
  };
  try {
    return {
      notes: read(Object.hasOwn(report, 'storedNotes') ? report.storedNotes : report.notes),
      history: read(Object.hasOwn(report, 'storedHistory') ? report.storedHistory : report.status_history ?? report.statusHistory)
    };
  } catch {
    throw new Error('تعذر قراءة سجل البلاغ بأمان؛ لم يتم تعديل البيانات. تواصل مع المسؤول / Report data could not be read safely; nothing was changed');
  }
}
export function normalizeReport(data) {
  const result = {
    ...data,
    storedNotes: data.notes,
    storedHistory: data.status_history,
    notes: array(data.notes),
    statusHistory: array(data.status_history)
  };
  try {
    reportArrays(result);
  } catch {
    result.dataWarning = true;
  }
  return result;
}
export function workflow(report, order = {}) {
  const notes = array(report.notes),
    saved = [...notes].reverse().find(n => n.type === 'workflow');
  if (saved) return {
    ...saved,
    conflict: false
  };
  const status = Number(report.status),
    sub = Number(order.errorSubStatus);
  const reportState = [9, 10].includes(status) ? 'resolved' : status > 1 ? 'active' : 'new';
  const orderState = sub === 9 ? 'rejected' : sub === 10 ? 'refund' : sub > 0 ? 'active' : 'new';
  const conflict = reportState !== 'new' && orderState !== 'new' && reportState !== orderState;
  const map = {
    2: 'waiting',
    3: 'received',
    4: 'factory',
    5: 'modifying',
    6: 'modified',
    7: 'returned',
    8: 'ready',
    9: 'sent',
    11: 'replacement'
  };
  const subMap = {
    1: 'received',
    2: 'received',
    3: 'factory',
    4: 'modifying',
    5: 'modified',
    6: 'ready',
    7: 'returned',
    8: 'sent'
  };
  return {
    state: conflict ? 'active' : reportState === 'new' ? orderState : reportState,
    stage: map[status] || subMap[sub] || 'review',
    conflict,
    kind: '',
    reason: '',
    next: '',
    refundDone: false
  };
}
export function mergedTarget(report) {
  const link=[...array(report.notes)].reverse().find(n=>n.type==='duplicate_link');
  const target=Number(link?.target_id);
  return Number.isInteger(target)&&target>0&&target<Number(report.id)?target:null;
}
export function isClosed(wf) {
  return ['resolved', 'rejected', 'cancelled'].includes(wf.state) ||
    (wf.state === 'refund' && !!wf.refundDone);
}

// A change of location starts follow-up on a new case. All other decisions
// (particularly a hold or a refund) require an explicit change of state.
export function moveStage(wf, stage) {
  return { ...wf, stage, state: wf.state === 'new' && stage !== wf.stage ? 'active' : wf.state };
}

// Completing an order-only case must not reopen a refund or erase a hold.
export function initialWorkflow(previous, kind, by, at) {
  return {
    type: 'workflow', state: previous?.state || 'new', stage: previous?.stage || 'review',
    reason: previous?.reason || '', next: previous?.next || '',
    refundDone: previous?.state === 'refund' && !!previous.refundDone,
    kind, by, at
  };
}

// Completed legacy reports already contain a snapshot of the order notes.
// Keep the original arrays intact so note edits use the correct source index.
export function originalNotes(row) {
  return row.synthetic || array(row.notes).some(n => n.type === 'original_date_unknown')
    ? [] : array(row.order?.errorNotes);
}

function latestTime(values) {
  return values.reduce((latest, value) =>
    Number.isFinite(Date.parse(value)) && (!latest || Date.parse(value) > Date.parse(latest)) ? value : latest, null);
}

export function reportRows(orders, reports, { includeMerged = false } = {}) {
  const ordersById = new Map(orders.map(o => [o.id, o]));
  const visible = reports.filter(r => {
    const dismissed = ordersById.get(r.order_id)?.error_dismissed_at;
    return !dismissed || Date.parse(r.created_at) > Date.parse(dismissed);
  });
  const withReports = new Set(visible.map(r => r.order_id));
  const byId = new Map(visible.map(r => [String(r.id), r]));
  const roots = new Map();
  const linked = new Map();
  for (const report of visible) {
    let root = report;
    // Only numeric, strictly older targets can be merge links. Independent
    // reports can also have string IDs and must not disappear from the list.
    for (let id = mergedTarget(root); id && byId.has(String(id)); id = mergedTarget(root)) {
      const target = byId.get(String(id));
      if (target.order_id !== report.order_id) break;
      root = target;
    }
    if (root !== report) {
      roots.set(report.id, root.id);
      if (!linked.has(root.id)) linked.set(root.id, []);
      linked.get(root.id).push(report);
    }
  }

  const rows = [];
  for (const r of visible) {
    const order = ordersById.get(r.order_id) || {
      id: r.order_id, customer: r.customer_name, phone: r.customer_phone
    };
    if (!includeMerged && roots.has(r.id)) continue;
    const notes = array(r.notes);
    const related = linked.get(r.id) || [];
    rows.push({
      ...r,
      lastFollowUp: latestTime([r.updated_at, ...notes.map(n => n.at),
        ...related.flatMap(other => [other.updated_at, ...array(other.notes).map(n => n.at)])]),
      dataWarning: !!r.dataWarning || (!!mergedTarget(r) && !roots.has(r.id)),
      merged_into: roots.get(r.id) ?? null,
      relatedReports: related,
      created_at: notes.some(n => n.type === 'original_date_unknown') ? null : r.created_at,
      affectedJackets: Number(notes.find(n => n.type === 'affected_jackets')?.value) || Number(r.affected_jackets) || r.affectedJackets || 1,
      order,
      wf: workflow(r, order)
    });
  }
  for (const o of orders) {
    if (withReports.has(o.id) || !(Number(o.status) === 13 || Number(o.errorSubStatus) > 0)) continue;
    const notes = array(o.errorNotes);
    const r = {
      id: `order:${o.id}`,
      order_id: o.id,
      synthetic: true,
      relatedReports: [],
      merged_into: null,
      notes,
      status: 1,
      created_at: null,
      lastFollowUp: latestTime(notes.map(n => n.at))
    };
    rows.push({ ...r, order: o, wf: workflow(r, o) });
  }
  return rows;
}

// Search the same way in the report list and the order picker, including
// Arabic numerals and phone numbers with a country code or separators.
function normalized(value) {
  return String(value ?? '').toLowerCase()
    .replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) & 15))
    .replace(/[أإآ]/g, 'ا').replace(/[\u064b-\u065f\u0640]/g, '').trim();
}

export function reportSearch(search) {
  const query = normalized(search);
  const digits = /^[+\d\s()-]+$/.test(query) && query.replace(/\D/g, '');
  const matches = value => normalized(value).includes(query);
  const phone = value => {
    if (matches(value)) return true;
    if (!digits) return false;
    const number = normalized(value).replace(/\D/g, '');
    return number.includes(digits) || digits.replace(/^(?:00)?968(?=\d{8}$)/, '') === number;
  };
  return (order, row) => {
    if (!query || matches(order.id) || matches(order.customer) || phone(order.phone)) return true;
    if (!row) return false;
    if (query.startsWith('#') && [row, ...array(row.relatedReports)].some(r => '#' + normalized(r.id) === query)) return true;
    if (phone(row.customer_phone) || [row.order_id, row.customer_name, row.error_description, row.jacket_owner,
      row.wf.next, row.wf.reason, ...(TYPES.find(t => t[0] === row.wf.kind) || [])].some(matches)) return true;
    return [row, ...array(row.relatedReports)].some(report =>
      array(report.notes).some(n => matches(n.text) || phone(n.phone) || matches(n.label))) ||
      originalNotes(row).some(n => matches(n.text));
  };
}

export function filterRows(rows, {
  tab = 'active',
  search = '',
  stage = '',
  kind = '',
  from = '',
  to = '',
  sort = 'oldest'
}) {
  const time = v => Number.isFinite(Date.parse(v)) ? Date.parse(v) : null;
  const matches = reportSearch(search);
  // Use the same calendar days as the Muscat timestamps shown in the UI.
  const start = from && time(from + 'T00:00:00+04:00');
  const end = to && time(to + 'T23:59:59.999+04:00');
  return rows.filter(r => {
    if (tab !== 'all' && r.wf.state !== tab) return false;
    if (stage && r.wf.stage !== stage) return false;
    if (kind && r.wf.kind !== kind) return false;
    if (from || to) {
      const created = time(r.created_at);
      if (created === null || (from && created < start) || (to && created > end)) return false;
    }
    return matches(r.order, r);
  }).sort((a, b) => {
    const av = time(sort === 'updated' ? a.lastFollowUp || a.updated_at : a.created_at),
      bv = time(sort === 'updated' ? b.lastFollowUp || b.updated_at : b.created_at);
    if (av === null) return bv === null ? String(a.id).localeCompare(String(b.id)) : 1;
    if (bv === null) return -1;
    return (sort === 'oldest' ? av - bv : bv - av) || String(a.id).localeCompare(String(b.id));
  });
}

// Counts reflect the current search and filters. Closed refunds belong with
// closed cases, while pending refunds still need action. No status is rewritten.
export function reportQueue(rows, filters, queue) {
  const matches = filterRows(rows, { tab: 'all', ...filters });
  const open = matches.filter(r => !isClosed(r.wf));
  const closed = matches.filter(r => isClosed(r.wf));
  const shown = queue === 'all' ? matches : queue === 'closed' ? closed : open;
  return { shown, orderCount: new Set(shown.map(r => r.order_id)).size,
    counts: { open: open.length, closed: closed.length, all: matches.length } };
}

export function isReportPhoto(photo) {
  return /^(https?:\/\/|data:image\/(jpeg|png|webp);base64,)/i.test(photo?.url || '');
}
export function photos(report) {
  return [...array(report.relatedReports).flatMap(photos),...(report.error_image_url ? [{
    url: report.error_image_url,
    caption: ''
  }] : []), ...array(report.notes).flatMap(n => array(n.photos))].filter(isReportPhoto);
}
export async function persistReport(client, report, patch) {
  reportArrays(report);
  if(report.merged_into||mergedTarget(report))throw new Error('البلاغ مدمج؛ افتح البلاغ الأساسي / Report merged; open the main report');
  if (report.id === undefined || report.id === null) throw new Error('Report ID missing');
  let query = client.from('jacket_errors').update(patch).eq('id', report.id);
  if (report.updated_at) query = query.eq('updated_at', report.updated_at);
  // Keep filters bounded even when notes contain several megabytes of images.
  // The DB-generated fingerprint catches edits from older clients too.
  if (report.content_fingerprint) query = query.eq('content_fingerprint', report.content_fingerprint);else if (Object.hasOwn(report, 'storedNotes')) throw new Error('حدّث الصفحة بعد تحديث قاعدة البيانات / Reload after the database upgrade');
  const {
    data,
    error
  } = await query.select().single();
  if (error?.code === 'PGRST116') throw new Error('تغير البلاغ لدى مستخدم آخر. حدّث الصفحة ثم حاول مجدداً / Report changed. Refresh and retry');
  if (error) throw error;
  if (!data) throw new Error('لم يتم الحفظ / Changes were not saved');
  return normalizeReport(data);
}
export async function insertReport(client,payload,request) {
  if(!request?.key||!request?.signature)throw new Error('Submission identity missing');
  const entry={...payload,submission_key:request.key};
  let result=await client.from('jacket_errors').insert(entry).select().single();
  if(result.error&&['PGRST204','42703'].includes(result.error.code)&&String(result.error.message).includes('affected_jackets')){
    const legacy={...entry};delete legacy.affected_jackets;
    legacy.notes=JSON.stringify([...array(payload.notes),{type:'affected_jackets',value:payload.affected_jackets}]);
    result=await client.from('jacket_errors').insert(legacy).select().single();
  }
  if(result.error){
    // A failed HTTP response can follow a committed insert. Read by the same
    // unique request key; never upsert/overwrite the already-saved report.
    try{
      const recovered=await client.from('jacket_errors').select('*').eq('submission_key',request.key).single();
      if(!recovered.error&&recovered.data?.id)return {...normalizeReport(recovered.data),submissionExisting:true};
    }catch{/* Preserve the original error and the draft for retry. */}
    throw result.error;
  }
  if(!result.data?.id)throw new Error('No saved report');
  return {...normalizeReport(result.data),submissionExisting:false};
}

// Legacy cases remain order records: editing them must not register a second report.
export async function persistLegacyFollowUp(client, order, entry) {
  const raw=order.error_notes;
  let notes=raw==null?array(order.errorNotes):typeof raw==='string'?JSON.parse(raw):raw;
  if(!Array.isArray(notes)||notes.some(n=>!n||typeof n!=='object'||Array.isArray(n)))throw new Error('تعذر قراءة الملاحظات / Unrecognized order notes');
  notes=[...notes,entry];
  let query=client.from('orders').update({error_notes:notes}).eq('id',order.id);
  query=raw==null?query.is('error_notes',null):query.eq('error_notes',JSON.stringify(raw));
  const {data,error}=await query.select().single();
  if(error)throw error;
  if(!data)throw new Error('تغير الطلب؛ حدّث الصفحة / Order changed; refresh');
  return {...order,error_notes:data.error_notes,errorNotes:array(data.error_notes)};
}
