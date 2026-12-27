import { useEffect, useRef, useState } from 'react';
import UIIcon from './UIIcon';
import CopyNumber from './CopyNumber';
import StoredPhoto from './StoredPhoto';
import { array, originalNotes, isReportPhoto, STAGES, TYPES } from './jacketWorkflow';
import { additionalContacts, normalizePhone, validContactPhone } from './jacketReportActions';
import { factoryReport } from './factoryReport';
import { Quantity, ReportFlags, ReportState } from './JacketQueue';

const legacyStages = [null, 'review', 'waiting', 'received', 'factory', 'modifying', 'modified', 'returned', 'ready', 'sent', 'sent', 'replacement'];

function Phone({ value, text }) {
  if (!value) return <span>{text('لا يوجد رقم مسجّل', 'No phone recorded')}</span>;
  return <span className="je-phone">
    <CopyNumber value={value} label={text('نسخ رقم الهاتف', 'Copy phone number')} text={text}/>
    {validContactPhone(value) && <a href={'tel:' + normalizePhone(value).replace(/[^+\d]/g, '')}
      aria-label={text('اتصال على ', 'Call ') + value}>{text('اتصال', 'Call')}</a>}
  </span>;
}

function PhotoViewer({ images, initial, close, text }) {
  const dialog = useRef(null);
  const [index, setIndex] = useState(initial);
  const photo = images[index];
  const move = step => setIndex(i => (i + step + images.length) % images.length);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  function keyboard(event) {
    // Keep the report's own keyboard handler inactive while previewing.
    event.stopPropagation();
    if (event.key === 'Tab') {
      const buttons = [...dialog.current.querySelectorAll('button')];
      const first = buttons[0], last = buttons.at(-1);
      if (event.target === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      const rtl = getComputedStyle(dialog.current).direction === 'rtl';
      move((event.key === 'ArrowLeft') === rtl ? 1 : -1);
    }
  }
  return <dialog className="je-zoom" ref={dialog} onClose={close} onKeyDown={keyboard}
    aria-label={text('عرض الصورة', 'Image preview')}>
    <button className="je-zoom-close" onClick={() => dialog.current.close()}>{text('إغلاق', 'Close')} <UIIcon name="close"/></button>
    <StoredPhoto key={index} src={photo.url} alt={photo.caption || text('صورة البلاغ', 'Report photo')}/>
    {photo.caption && <p dir="auto">{photo.caption}</p>}
    <div className="je-zoom-controls">
      {images.length > 1 && <button onClick={() => move(-1)}>{text('السابق', 'Previous')}</button>}
      <bdi dir="ltr" aria-live="polite">{index + 1} / {images.length}</bdi>
      {images.length > 1 && <button onClick={() => move(1)}>{text('التالي', 'Next')}</button>}
    </div>
  </dialog>;
}

// Keep factory references with their own jacket and correction, separate from customer prints.
function factoryGroups(note, text) {
  const counts = new Map();
  const groups = array(note.issues).map(issue => {
    const number = issue.jacketNumber || 1;
    const issueNumber = (counts.get(number) || 0) + 1;
    counts.set(number, issueNumber);
    const name = note.jacketLabels?.[number];
    return {
      body: <>
        <strong>{text('جاكيت', 'Jacket')} {number}{name && <> · <bdi>{name}</bdi></>} · {text('الخطأ', 'Issue')} {issueNumber}</strong>
        {issue.problem && <div>{text('المشكلة', 'Problem')} · <bdi>{issue.problem}</bdi></div>}
        {issue.correction && <div>{text('التعديل المطلوب', 'Correction')} · <bdi>{issue.correction}</bdi></div>}
      </>,
      images: [['received', text('عند الاستلام', 'As received')], ['expected', text('المطلوب', 'Expected')],
        ['extra', text('مرجع إضافي', 'Reference')]].filter(([key]) => isReportPhoto(issue[key]))
        .map(([key, caption]) => ({url: issue[key].url, caption}))
    };
  });
  if (isReportPhoto(note.formPhoto)) groups.push({images: [{url: note.formPhoto.url, caption: text('صورة النموذج', 'Order form')}]});
  return groups;
}

function historyEvents({ row, text, label, editNote }) {
  // Keep the original note index for edits even when sorting the timeline.
  const events = [];
  function addNotes(items, source, linkedId) {
    items.forEach((n, index) => {
      if (['affected_jackets', 'original_date_unknown'].includes(n.type)) return;
      const images = array(n.photos).filter(isReportPhoto);
      let body = n.text;
      if (n.type === 'workflow') body = <>
        <div className="je-place"><ReportState row={{wf:n}} text={text} label={label}/> {label(STAGES, n.stage)}
          {n.kind && <span>· {label(TYPES, n.kind)}</span>}</div>
        {n.reason && <div>{text('السبب', 'Reason')} · <bdi>{n.reason}</bdi></div>}
        {n.next && <div>{text('الخطوة القادمة', 'Next step')} · <bdi>{n.next}</bdi></div>}
      </>;
      if (n.type === 'contact') body = <>{n.label || text('رقم إضافي', 'Additional phone')} · <Phone value={n.phone} text={text}/></>;
      if (n.type === 'factory_report') body = <strong>{text('تقرير المصنع', 'Factory report')} {n.jacketType && <bdi>· {n.jacketType}</bdi>}</strong>;
      if (n.type === 'duplicate_link') body = <>{text('دُمج مع البلاغ', 'Merged into report')} <bdi>#{n.target_id}</bdi></>;
      if (!body && !images.length) return;
      const editable = source && editNote && n.text && !['workflow','contact','merge','duplicate_link','factory_report'].includes(n.type);
      const groups = [{body, images}];
      if (n.type === 'factory_report') groups.push(...factoryGroups(n, text));
      events.push({ at:n.at, by:n.by, groups, linkedId,
        orderNote: source === 'order' && !row.synthetic,
        edit: editable ? () => editNote(source === 'order' ? row.order : row, index, source === 'report') : null });
    });
  }
  addNotes(originalNotes(row), 'order');
  for (const report of [row, ...row.relatedReports]) {
    const linkedId = report === row ? null : report.id;
    const notes = array(report.notes);
    addNotes(notes, linkedId ? null : row.synthetic ? 'order' : 'report', linkedId);
    const image = {url:report.error_image_url, caption:text('صورة الخطأ', 'Issue photo')};
    if (isReportPhoto(image) && !notes.some(n => array(n.photos).some(p => p.url === image.url))) {
      events.push({at:report.created_at, linkedId, groups:[{images:[image]}]});
    }
    for (const h of array(report.statusHistory ?? report.status_history)) {
      // Saves often add a matching history entry as well as a note snapshot.
      const type = { state: 'workflow', created: 'workflow', note: 'note', contact: 'contact', duplicate_link: 'duplicate_link' }[h.type];
      if (type && notes.some(n => n.type === type && n.at === h.at)) continue;
      const body = h.note || (legacyStages[h.status] && label(STAGES, legacyStages[h.status]));
      if (body) events.push({ at:h.at, by:h.by, linkedId, groups:[{body, images:[]}] });
    }
  }
  return events.sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
}

function History({ row, text, label, date, editNote }) {
  const [preview, setPreview] = useState(null);
  const events = historyEvents({row, text, label, editNote});
  const images = events.flatMap(event => event.groups.flatMap(group => group.images));
  function show(photo) {
    setPreview({images, initial:images.indexOf(photo)});
  }
  return <section className="je-history">
    <div className="je-rowhead">
      <h3>{text('سجل المتابعة والملاحظات', 'History and notes')} ({events.length})</h3>
      {images.length > 0 && <button className="je-link" onClick={() => show(images[0])}>
        <UIIcon name="camera"/>{text('عرض كل الصور', 'View all photos')} ({images.length})
      </button>}
    </div>
    {events.map((event, i) => <article key={i} className="je-event">
      <small>
        {event.by && <bdi>{event.by}</bdi>}<bdi>{date(event.at)}</bdi>
        {event.orderNote && <span>{text('الطلب الأصلي', 'Original order')}</span>}
        {event.linkedId && <span>{text('بلاغ مرتبط', 'Linked report')} <bdi>#{event.linkedId}</bdi></span>}
        {event.edit && <button className="je-link" onClick={event.edit}>{text('تعديل', 'Edit')}</button>}
      </small>
      {event.groups.map(({body, images:attached}, j) => <div key={j} className="je-entry">
        {body && <div className="je-note" dir={typeof body === 'string' ? 'auto' : undefined}>{body}</div>}
        {attached.length > 0 && <div className="je-gallery">{attached.map((photo, k) =>
          <button key={k} onClick={() => show(photo)}>
            <StoredPhoto src={photo.url} loading="lazy" alt={text('عرض الصورة', 'View photo') + ' ' + (k + 1)}/>
            {photo.caption && <span dir="auto" title={photo.caption}>{photo.caption}</span>}
          </button>)}</div>}
      </div>)}
    </article>)}
    {!events.length && <p>{text('لا توجد متابعات سابقة', 'No previous updates')}</p>}
    {preview && <PhotoViewer {...preview} text={text} close={() => setPreview(null)}/>}
  </section>;
}

export default function JacketDetails({
  row, text, label, date, age, admin, edit, open, showFactory, printFactory, printCustomer,
  editNote, editReport, openOrder, dismiss, complete, canMerge
}) {
  const contacts = additionalContacts(row);
  const { wf, order } = row;
  const locked = !!row.merged_into || row.dataWarning;
  const info = [
    [text('صاحب الجاكيت', 'Jacket owner'), row.jacket_owner],
    [text('المقاس', 'Size'), row.jacket_size],
    [text('نوع الجاكيت', 'Jacket type'), row.jacket_type]
  ].filter(([, value]) => value);
  return <div className="je-details">
    <div className="je-customer">
      <div className="je-contacts">
        <div><strong><bdi>{order.customer || row.customer_name || '—'}</bdi></strong>
          <Phone value={order.phone || row.customer_phone} text={text}/></div>
        {contacts.map((contact, i) => <div key={i}>
          <bdi>{contact.label || text('رقم إضافي', 'Additional phone')}</bdi>
          <Phone value={contact.phone} text={text}/>
        </div>)}
      </div>
      {openOrder && <button className="je-link" onClick={openOrder}>{text('فتح الطلب الأصلي', 'Open original order')} <span className="je-forward"><UIIcon name="chevron"/></span></button>}
    </div>
    <section className="je-summary">
      <div className="je-rowhead">
        <strong>{wf.kind ? label(TYPES, wf.kind) : text('نوع الخطأ غير محدد', 'Unclassified issue')} <Quantity row={row} text={text}/></strong>
        {!row.synthetic && <small>{text('بلاغ', 'Report')} <bdi>#{row.id}</bdi></small>}
      </div>
      <div className="je-place"><ReportState {...{row, label, text}}/> {label(STAGES, wf.stage)}</div>
      <ReportFlags row={row} text={text}/>
      {info.length > 0 && <dl>{info.map(([name, value]) => <div key={name}>
        <dt>{name}</dt><dd><bdi>{value}</bdi></dd>
      </div>)}</dl>}
      {row.error_description && <div className="je-note"><b>{text('وصف الخطأ', 'Issue')}</b> · <bdi>{row.error_description}</bdi></div>}
      {wf.reason && <div className="je-note"><b>{text('السبب', 'Reason')}</b> · <bdi>{wf.reason}</bdi></div>}
      {wf.next && <div className="je-note"><b>{text('الخطوة القادمة', 'Next step')}</b> · <bdi>{wf.next}</bdi></div>}
      <div className="je-times">
        <span>{text('تاريخ التسجيل', 'Registered')} · <bdi>{date(row.created_at)}</bdi></span>
        {age && <span>{age}</span>}
        <span>{text('آخر متابعة', 'Last follow-up')} · <bdi>{date(row.lastFollowUp || row.updated_at)}</bdi></span>
      </div>
    </section>
    {!locked && <div className="je-actions">
      <button className="je-primary" onClick={() => edit(row, 'state')}>{text('تحديث المتابعة', 'Update follow-up')}</button>
      <button onClick={() => edit(row, 'note')}><UIIcon name="camera"/>{text('إضافة ملاحظة أو صور', 'Add note or photos')}</button>
      {!row.synthetic && <button className="je-link" onClick={() => edit(row, 'contact')}><UIIcon name="plus"/>{text('إضافة رقم تواصل', 'Add contact number')}</button>}
      {row.synthetic && <button onClick={complete}>{text('استكمال البلاغ', 'Complete report')}</button>}
    </div>}
    {row.merged_into && <button onClick={() => open(row.merged_into)}>{text('فتح البلاغ الأساسي', 'Open main report')}</button>}
    <History {...{row, text, label, date}} editNote={admin && !locked ? editNote : null}/>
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
