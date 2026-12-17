import UIIcon from './UIIcon';
import StoredPhoto from './StoredPhoto';
import { array, originalNotes, photos, STAGES, TYPES } from './jacketWorkflow';
import { additionalContacts, normalizePhone, validContactPhone } from './jacketReportActions';
import { factoryReport } from './factoryReport';
import { Quantity, ReportFlags, ReportState } from './JacketQueue';

const legacyStages = [null, 'review', 'waiting', 'received', 'factory', 'modifying', 'modified', 'returned', 'ready', 'sent', 'sent', 'replacement'];

function Phone({ value, text }) {
  if (!value) return <span>{text('لا يوجد رقم مسجّل', 'No phone recorded')}</span>;
  const number = <bdi dir="ltr">{value}</bdi>;
  return validContactPhone(value)
    ? <a href={'tel:' + normalizePhone(value).replace(/[^+\d]/g, '')}>{number}</a> : number;
}

function History({ row, text, label, date, editNote }) {
  // Keep the index from the source array even though the timeline is sorted.
  // Order-only cases already expose the order's notes as their own notes.
  const notes = array(row.notes);
  const events = [];
  function addNotes(items, source, linkedId) {
    items.forEach((n, index) => {
      if (['affected_jackets', 'original_date_unknown'].includes(n.type)) return;
      const attached = array(n.photos).length;
      let body = n.text;
      if (n.type === 'workflow') body = <>
        <ReportState row={{wf:n}} text={text} label={label}/> {label(STAGES, n.stage)}
        {n.reason && <div>{text('السبب', 'Reason')} · <bdi>{n.reason}</bdi></div>}
        {n.next && <div>{text('الخطوة القادمة', 'Next step')} · <bdi>{n.next}</bdi></div>}
      </>;
      if (n.type === 'contact') body = <>{n.label || text('رقم إضافي', 'Additional phone')} · <bdi dir="ltr">{n.phone}</bdi></>;
      if (n.type === 'factory_report') body = text('حفظ تقرير المصنع', 'Factory report saved');
      if (n.type === 'duplicate_link') body = <>{text('دُمج مع البلاغ', 'Merged into report')} <bdi>#{n.target_id}</bdi></>;
      if (!body && !attached) return;
      const editable = source && editNote && n.text && !['workflow','contact','merge','duplicate_link','factory_report'].includes(n.type);
      events.push({ ...n, body, attached, linkedId,
        orderNote: source === 'order' && !row.synthetic,
        edit: editable ? () => editNote(source === 'order' ? row.order : row, index, source === 'report') : null });
    });
  }
  addNotes(originalNotes(row), 'order');
  addNotes(notes, row.synthetic ? 'order' : 'report');
  row.relatedReports.forEach(related => addNotes(array(related.notes), null, related.id));
  for (const h of array(row.statusHistory ?? row.status_history)) {
    // Saves often add a matching history entry as well as a note snapshot.
    const type = { state: 'workflow', created: 'workflow', note: 'note', contact: 'contact', duplicate_link: 'duplicate_link' }[h.type];
    if (type && notes.some(n => n.type === type && n.at === h.at)) continue;
    const body = h.note || (legacyStages[h.status] && label(STAGES, legacyStages[h.status]));
    if (body) events.push({ ...h, body });
  }
  events.sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
  return <details className="je-history">
    <summary>{text('سجل المتابعة والملاحظات', 'History and notes')} ({events.length})</summary>
    {events.map((event, i) => <div key={i} className="je-event">
      <div>{event.body}</div>
      <small>
        {event.orderNote && <span>{text('الطلب الأصلي', 'Original order')}</span>}
        {event.linkedId && <span>{text('بلاغ مرتبط', 'Linked report')} <bdi>#{event.linkedId}</bdi></span>}
        {!!event.attached && <span><UIIcon name="camera"/> {event.attached}</span>}
        <bdi>{event.by || '—'}</bdi><bdi>{date(event.at)}</bdi>
        {event.edit && <button className="je-link" onClick={event.edit}>{text('تعديل', 'Edit')}</button>}
      </small>
    </div>)}
    {!events.length && <p>{text('لا توجد متابعات سابقة', 'No previous updates')}</p>}
  </details>;
}

export default function JacketDetails({
  row, text, label, date, age, admin, edit, open, zoom, showFactory, printFactory, printCustomer,
  editNote, editReport, openOrder, dismiss, complete, canMerge
}) {
  const images = photos(row);
  const contacts = additionalContacts(row);
  const { wf, order } = row;
  const locked = !!row.merged_into || row.dataWarning;
  const info = [row.jacket_owner, row.jacket_size, row.jacket_type].filter(Boolean).join(' · ');
  return <div className="je-details">
    <div className="je-customer">
      <div><strong><bdi>{order.customer || row.customer_name || '—'}</bdi></strong>
        <Phone value={order.phone || row.customer_phone} text={text}/></div>
      {openOrder && <button className="je-link" onClick={openOrder}>{text('فتح الطلب الأصلي', 'Open original order')} <span className="je-forward"><UIIcon name="chevron"/></span></button>}
    </div>
    <section className="je-summary">
      <div className="je-rowhead">
        <strong>{label(TYPES, wf.kind)} <Quantity row={row} text={text}/></strong>
        {!row.synthetic && <small>{text('بلاغ', 'Report')} <bdi>#{row.id}</bdi></small>}
      </div>
      {info && <small><bdi>{info}</bdi></small>}
      {row.error_description && <p dir="auto">{row.error_description}</p>}
      <div className="je-place"><ReportState {...{row, label, text}}/> {label(STAGES, wf.stage)}</div>
      <ReportFlags row={row} text={text}/>
      {wf.reason && <div><b>{text('السبب', 'Reason')}</b> · <bdi>{wf.reason}</bdi></div>}
      {wf.next && <div><b>{text('الخطوة القادمة', 'Next step')}</b> · <bdi>{wf.next}</bdi></div>}
      <div className="je-times">
        <span>{text('تاريخ التسجيل', 'Registered')} · <bdi>{date(row.created_at)}</bdi></span>
        {age && <span>{age}</span>}
        <span>{text('آخر متابعة', 'Last follow-up')} · <bdi>{date(row.lastFollowUp || row.updated_at)}</bdi></span>
      </div>
    </section>
    {!locked && <div className="je-actions">
      <button className="je-primary" onClick={() => edit(row, 'state')}>{text('تحديث المتابعة', 'Update follow-up')}</button>
      <button onClick={() => edit(row, 'note')}><UIIcon name="camera"/>{text('إضافة ملاحظة أو صور', 'Add note or photos')}</button>
      {row.synthetic && <button onClick={complete}>{text('استكمال البلاغ', 'Complete report')}</button>}
    </div>}
    {row.merged_into && <button onClick={() => open(row.merged_into)}>{text('فتح البلاغ الأساسي', 'Open main report')}</button>}
    {images.length > 0 && <section>
      <h3>{text('صور البلاغ', 'Report photos')} ({images.length})</h3>
      <div className="je-gallery">{images.map((p, i) => <button key={i} onClick={event => zoom(p, event.currentTarget)}>
        <StoredPhoto src={p.url} alt={p.caption || text('صورة البلاغ', 'Report image')}/><span>{p.caption}</span>
      </button>)}</div>
    </section>}
    <History {...{row, text, label, date}} editNote={admin && !locked ? editNote : null}/>
    {(contacts.length > 0 || (!locked && !row.synthetic)) && <div className="je-contacts">
      {contacts.map((contact, i) => <div key={i}>{contact.label || text('رقم إضافي', 'Additional phone')} · <Phone value={contact.phone} text={text}/></div>)}
      {!row.synthetic && !locked && <button className="je-link" onClick={() => edit(row, 'contact')}><UIIcon name="plus"/>{text('إضافة رقم تواصل', 'Add contact number')}</button>}
    </div>}
    <div className="je-actions je-docs">
      {!locked && <button onClick={() => showFactory(row)}><UIIcon name="suppliers"/>{text('تقرير المصنع', 'Factory report')}</button>}
      {factoryReport(row) && <button onClick={() => printFactory(row)}><UIIcon name="printer"/>{text('طباعة تقرير المصنع', 'Print factory report')}</button>}
      <button onClick={printCustomer}><UIIcon name="printer"/>{text('طباعة نسخة العميل', 'Print customer copy')}</button>
    </div>
    {!locked && (dismiss || (!row.synthetic && admin) || canMerge) && <details>
      <summary>{text('إدارة البلاغ', 'Manage report')}</summary>
      <div className="je-actions">
        {!row.synthetic && admin && <button onClick={editReport}>{text('تعديل بيانات البلاغ', 'Edit report data')}</button>}
        {canMerge && <button onClick={() => edit(row, 'merge')}>{text('دمج المكرر', 'Merge duplicate')}</button>}
        {dismiss && <button className="je-danger" onClick={dismiss}>{text('إزالة الطلب من قائمة الأخطاء', 'Remove order from errors')}</button>}
      </div>
    </details>}
  </div>;
}
