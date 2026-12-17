import { useMemo, useRef, useState } from 'react';
import UIIcon from './UIIcon';
import ResultPagination from './ResultPagination';
import { resultPage } from './orderFilters';
import { TABS, TYPES, STAGES, array, isClosed, originalNotes, photos, reportQueue, reportSearch } from './jacketWorkflow';
import { factoryReport } from './factoryReport';

const defaults = { tab: 'all', stage: '', kind: '', search: '', from: '', to: '', sort: 'oldest', merged: false };
const queues = [['open', 'مفتوحة', 'Open'], ['closed', 'مغلقة', 'Closed'], ['all', 'الكل', 'All']];
const sorts = [['oldest', 'الأقدم أولاً', 'Oldest first'], ['newest', 'الأحدث أولاً', 'Newest first'], ['updated', 'آخر متابعة', 'Last follow-up']];

function Search({ value, change, placeholder, text, initial }) {
  return <div className="je-search">
    <UIIcon name="search"/>
    <input type="search" data-initial={initial || undefined} aria-label={placeholder} placeholder={placeholder}
      value={value} onChange={e => change(e.target.value)}/>
    {value && <button type="button" aria-label={text('مسح البحث', 'Clear search')} onClick={() => change('')}><UIIcon name="close"/></button>}
  </div>;
}

export function OrderPicker({ orders, text, choose, rtl }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const results = useMemo(() => {
    const matches = reportSearch(query);
    return orders.filter(order => matches(order));
  }, [orders, query]);
  const paging = resultPage(results, page, 20);
  const picker = useRef(null);
  return <div className="je-picker" ref={picker}>
    <Search value={query} change={value => {
      setQuery(value);
      setPage(1);
      picker.current?.scrollIntoView({ block: 'start' });
    }} text={text} initial placeholder={text('رقم الطلب أو اسم العميل أو الهاتف', 'Order number, customer or phone')}/>
    <div className="je-options">
      {paging.rows.map(o => <button key={o.id} onClick={() => choose(o.id)}>
        <span><strong><bdi>{o.customer || '—'}</bdi></strong><small dir="ltr">{o.id} · {o.phone || '—'}</small></span>
        <span className="je-quantity"><UIIcon name="jacket"/>{o.jackets ?? '—'}</span>
        <span className="je-forward"><UIIcon name="chevron"/></span>
      </button>)}
      {!results.length && <p role="status">{text('لا توجد طلبات مطابقة', 'No matching orders')}</p>}
    </div>
    <ResultPagination page={paging.page} pages={paging.pages} rtl={rtl}
      onChange={value => {
        setPage(value);
        picker.current?.scrollIntoView({ block: 'start' });
      }}/>
  </div>;
}

export function ReportState({ row, label, text }) {
  const { wf } = row;
  const state = wf.state === 'refund'
    ? wf.refundDone ? text('تم الاسترجاع', 'Refunded') : text('بانتظار الاسترجاع', 'Refund pending')
    : label(TABS, wf.state);
  return <span className="je-state" data-state={wf.refundDone && wf.state === 'refund' ? 'resolved' : wf.state}>{state}</span>;
}

export function ReportFlags({ row, text }) {
  return <>
    {row.merged_into && <span className="je-warning">{text('مدمج مع البلاغ', 'Merged into')} <bdi>#{row.merged_into}</bdi></span>}
    {row.dataWarning && <span className="je-error">{text('البيانات تحتاج مراجعة. التعديل متوقف لحمايتها.', 'Report data needs review. Editing is disabled.')}</span>}
    {row.wf.conflict && <span className="je-warning">{text('حالة الطلب تختلف عن البلاغ. أكّد الحالة.', 'Order and report disagree. Confirm the state.')}</span>}
  </>;
}

export function Quantity({ row, text }) {
  return <span className="je-quantity" title={text('الجاكيتات المتضررة من إجمالي الطلب', 'Affected jackets out of order total')}>
    <UIIcon name="jacket"/><bdi dir="ltr">{row.synthetic ? '—' : row.affectedJackets} / {row.order.jackets ?? '—'}</bdi>
  </span>;
}

function FollowUp({ row, text, shortDate }) {
  const { wf } = row;
  const notes = [
    ...originalNotes(row),
    ...array(row.notes),
    ...row.relatedReports.flatMap(r => array(r.notes))
  ].filter(n => n.text && !['workflow', 'contact', 'merge', 'duplicate_link', 'factory_report', 'affected_jackets'].includes(n.type));
  const last = notes.sort((a, b) => (Date.parse(a.at) || 0) - (Date.parse(b.at) || 0)).at(-1);
  const next = !isClosed(wf) && String(wf.next || '').trim();
  const note = last?.text && last.text !== row.error_description && last.text;
  const summary = next || wf.reason || note;
  const title = next ? text('الخطوة القادمة', 'Next step') : wf.reason ? text('السبب', 'Reason') : text('آخر ملاحظة', 'Latest note');
  const at = row.lastFollowUp || row.updated_at;
  return <div className="je-follow">
    {summary && <span className="je-clamp" title={summary}>
      <b>{title}</b> <bdi>{summary}</bdi>
    </span>}
    <small>{at ? <>{text('آخر تحديث', 'Updated')} <bdi>{shortDate(at)}</bdi></> : text('لا يوجد تاريخ متابعة', 'Update date unavailable')}</small>
  </div>;
}

function ReportLine({ row, text, label, shortDate, open, edit, printFactory }) {
  const customer = row.order.customer || row.customer_name || '—';
  const phone = row.order.phone || row.customer_phone;
  const issue = row.error_description || row.jacket_owner;
  const photoCount = photos(row).length;
  const locked = row.dataWarning || !!row.merged_into;
  const ref = row.synthetic ? row.order_id : `${row.order_id} · #${row.id}`;
  return <article className="je-case je-columns">
    <div className="je-identity">
      <strong><bdi>{customer}</bdi></strong>
      <bdi className="je-code" dir="ltr">{ref}</bdi>
      {phone && <small><bdi dir="ltr">{phone}</bdi></small>}
    </div>
    <div className="je-issue">
      <div><strong>{row.wf.kind ? label(TYPES, row.wf.kind) : row.synthetic ? text('بلاغ غير مكتمل', 'Incomplete report') : text('النوع غير محدد', 'Unclassified')}</strong>
        {!row.synthetic && <Quantity row={row} text={text}/>}
        {photoCount > 0 && <span className="je-quantity" title={text('صور البلاغ', 'Report photos')}>
          <UIIcon name="camera"/>{photoCount}
        </span>}
      </div>
      {issue && <span className="je-clamp" title={issue}><bdi>{issue}</bdi></span>}
    </div>
    <div className="je-progress">
      <ReportState row={row} text={text} label={label}/>
      <span>{label(STAGES, row.wf.stage)}</span>
      <ReportFlags row={row} text={text}/>
    </div>
    <FollowUp row={row} text={text} shortDate={shortDate}/>
    <div className="je-tools">
      {factoryReport(row) && <button className="je-icon" onClick={() => printFactory(row)}
        title={text('طباعة تقرير المصنع', 'Print factory report')} aria-label={text('طباعة تقرير المصنع', 'Print factory report') + ' ' + ref}><UIIcon name="printer"/></button>}
      {!locked && <button className="je-update" aria-label={text('تحديث المتابعة', 'Update follow-up') + ' ' + ref} onClick={() => edit(row, 'state')}>
        {text('تحديث', 'Update')}
      </button>}
      <button className="je-view" aria-label={text('تفاصيل البلاغ', 'Report details') + ' ' + ref}
        title={text('تفاصيل البلاغ', 'Report details')} onClick={() => open(row.id)}>
        <span>{text('التفاصيل', 'Details')}</span><span className="je-forward"><UIIcon name="chevron"/></span>
      </button>
    </div>
  </article>;
}

export default function JacketQueue({ rows, text, label, rtl, register, open, edit, printReports, printFactory }) {
  const [queue, setQueue] = useState('open');
  const [filters, setFilters] = useState(defaults);
  const [expanded, setExpanded] = useState(false);
  const [page, setPage] = useState(1);
  const list = useRef(null);
  const { tab, stage, kind, search, from, to, sort, merged } = filters;
  const { shown, counts, orderCount } = useMemo(() =>
    reportQueue(merged ? rows : rows.filter(r => !r.merged_into), filters, queue), [rows, filters, merged, queue]);
  const paging = resultPage(shown, page, 20);
  const formatter = new Intl.DateTimeFormat(rtl ? 'ar-OM-u-nu-latn' : 'en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Muscat'
  });
  const shortDate = v => Number.isFinite(Date.parse(v)) ? formatter.format(new Date(v)) : '—';
  const extraCount = [tab !== 'all', kind, from, to, merged].filter(Boolean).length;
  const filtered = !!(extraCount || search || stage || sort !== 'oldest');
  const options = items => items.map(([id, ar, en]) => <option key={id} value={id}>{text(ar, en)}</option>);
  function change(patch) {
    setFilters({ ...filters, ...patch });
    setPage(1);
  }
  function changeState(state) {
    // An exact state must be reachable even when starting from the opposite queue.
    if (state === 'refund') setQueue('all');
    else if (state !== 'all' && queue !== 'all') setQueue(isClosed({ state }) ? 'closed' : 'open');
    change({ tab: state });
  }
  function switchQueue(id) {
    setQueue(id);
    setPage(1);
  }
  const clear = () => change(defaults);
  return <div className="je-desk">
    <header className="je-heading">
      <h1>{text('متابعة البلاغات', 'Jacket reports')}</h1>
      <div>
        <button className="je-print" disabled={!shown.length} onClick={() => printReports(shown)}
          aria-label={text('طباعة نسخ العملاء', 'Print customer copies') + ' (' + shown.length + ')'}
          title={text('طباعة نسخ العملاء للنتائج المصفّاة', 'Print customer copies for filtered results')}>
          <UIIcon name="printer"/><span>{text('طباعة نسخ العملاء', 'Print customer copies')} ({shown.length})</span>
        </button>
        <button className="je-primary" onClick={register}><UIIcon name="plus"/>{text('بلاغ جديد', 'New report')}</button>
      </div>
    </header>

    <section className="je-board" ref={list}>
      <div className="je-bar">
        <div className="je-queues" role="group" aria-label={text('عرض البلاغات', 'Show reports')}>
          {queues.map(([id, ar, en]) => <button key={id} aria-pressed={queue === id} onClick={() => switchQueue(id)}>
            {text(ar, en)} <b>{counts[id]}</b>
          </button>)}
        </div>
        <span role="status" className="je-totals">
          <span>{text('البلاغات', 'Reports')} <strong>{shown.length}</strong></span>
          <span>{text('الطلبات', 'Orders')} <strong>{orderCount}</strong></span>
        </span>
      </div>
      <div className="je-controls">
        <Search value={search} change={search => change({search})} text={text} placeholder={text('بحث بالطلب، الاسم، الهاتف أو المشكلة', 'Search order, name, phone or issue')}/>
        <select className="je-stage-filter" aria-label={text('مكان الجاكيت', 'Jacket location')} value={stage} onChange={e => change({stage:e.target.value})}>
          <option value="">{text('كل المواقع والمراحل', 'All locations and stages')}</option>
          {options(STAGES)}
        </select>
        <select className="je-sort" aria-label={text('ترتيب', 'Sort')} value={sort} onChange={e => change({sort:e.target.value})}>
          {options(sorts)}
        </select>
        <button className="je-refine" aria-expanded={expanded} aria-controls="je-advanced" onClick={() => setExpanded(!expanded)}>
          <UIIcon name="filter"/>{text('تصفية', 'Filters')}{extraCount > 0 && <b>{extraCount}</b>}
        </button>
      </div>
      <div className="je-advanced" id="je-advanced" hidden={!expanded}>
        <label>{text('حالة البلاغ', 'Report state')}<select value={tab} onChange={e => changeState(e.target.value)}>
          {options(TABS)}
        </select></label>
        <label>{text('نوع الخطأ', 'Error type')}<select value={kind} onChange={e => change({kind:e.target.value})}>
          <option value="">{text('كل الأنواع', 'All types')}</option>{options(TYPES)}
        </select></label>
        <label>{text('مسجّل من', 'Registered from')}<input type="date" value={from} max={to} onChange={e => change({from:e.target.value})}/></label>
        <label>{text('إلى', 'To')}<input type="date" value={to} min={from} onChange={e => change({to:e.target.value})}/></label>
        <label className="je-check"><input type="checkbox" checked={merged} onChange={e => change({merged:e.target.checked})}/>{text('إظهار النسخ المدمجة المحفوظة', 'Show preserved merged copies')}</label>
      </div>
      {filtered && <div className="je-applied">
        {from && to && from > to && <span role="alert" className="je-error">{text('تاريخ البداية بعد تاريخ النهاية', 'Start date is after end date')}</span>}
        {!expanded && extraCount > 0 && <span>{[tab !== 'all' && label(TABS, tab), kind && label(TYPES, kind),
          from && text('من ', 'From ') + from, to && text('إلى ', 'To ') + to, merged && text('مع المدمجة', 'With merged copies')].filter(Boolean).join(' · ')}</span>}
        <button className="je-link" onClick={clear}>{text('مسح الفلاتر', 'Clear filters')}</button>
      </div>}
      {paging.rows.length > 0 ? <>
        <div aria-hidden="true" className="je-columns je-headings">
          <span>{text('العميل والطلب', 'Customer & order')}</span>
          <span>{text('الخطأ والعدد المتضرر', 'Issue & affected jackets')}</span>
          <span>{text('الحالة ومكان الجاكيت', 'Status & location')}</span>
          <span>{text('المتابعة', 'Follow-up')}</span>
        </div>
        {paging.rows.map(row => <ReportLine key={row.id} {...{row, text, label, shortDate, open, edit, printFactory}}/>)}
        <ResultPagination page={paging.page} pages={paging.pages} rtl={rtl} onChange={value => {
          setPage(value);
          list.current?.scrollIntoView({ block: 'start' });
        }}/>
      </> : <div className="je-empty" role="status">
        <UIIcon name={filtered ? 'search' : 'check'}/>
        <strong>{filtered ? text('ما حصلنا بلاغات مطابقة', 'No matching reports')
          : queue === 'open' ? text('لا توجد بلاغات مفتوحة', 'No open reports') : text('لا توجد بلاغات في هذه القائمة', 'No reports in this list')}</strong>
        {queue !== 'all' && counts.all > 0 && <button onClick={() => switchQueue('all')}>{text('عرض الكل', 'Show all')} ({counts.all})</button>}
      </div>}
    </section>
  </div>;
}
