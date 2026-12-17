import StoredPhoto from './StoredPhoto';
import { uploadPhoto, transformPhotos } from './photoStorage';
import { factoryDraft, openFactoryPrint } from './factoryReport';
import FactoryReportEditor from './FactoryReportEditor';
import { handleEnterSubmit } from "./keyboardSubmit";
import { useState, useRef, useEffect, useMemo } from 'react';
import UIIcon from './UIIcon';
import JacketQueue, { OrderPicker } from './JacketQueue';
import JacketDetails from './JacketDetails';
import { hasPermission } from './permissions';
import { TABS, TYPES, STAGES, array, reportRows, isClosed, moveStage, initialWorkflow, photos, persistReport, persistLegacyFollowUp, insertReport, reportArrays } from './jacketWorkflow';
import './jacketErrors.css';
import { openErrorPrint } from './jacketErrorPrint';
import {additionalContacts,validContactPhone,normalizePhone,matchingReports,submissionSignature,submissionRequest,mergeReports} from './jacketReportActions';

// Images are resized and verified in private Storage before saving references.
async function readImages(files, client) {
  if (files.length > 6) throw new Error('الحد الأقصى ٦ صور / Maximum 6 images');
  return Promise.all([...files].map(async file => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) throw new Error('اختر JPG / PNG / WebP أصغر من 12MB');
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const url = canvas.toDataURL('image/jpeg', 0.72);
    if (url.length > 700000) throw new Error('الصورة كبيرة، اختر صورة أصغر / Image too large');
    return {
      url: await uploadPhoto(client, url),
      caption: file.name
    };
  }));
}
function Dialog({
  title,
  body,
  close,
  action,
  busy,
  imageBusy,
  error,
  text
}) {
  const dialog = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const node = dialog.current;
    (node.querySelector('[data-initial]') || node.querySelector('button'))?.focus();
    return () => previous?.focus();
  }, []);
  function keyboard(event) {
    handleEnterSubmit(event);
    if (event.key === 'Escape' && !busy && !imageBusy) {
      event.stopPropagation();
      close();
    }
    if (event.key !== 'Tab') return;
    const controls = [...dialog.current.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length);
    const first = controls[0],
      last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
  return <div className="je-overlay">
    <section data-enter-scope="" ref={dialog} onKeyDown={keyboard} role="dialog" aria-modal="true" aria-label={title} className="je-modal">
      <header>
        <h2>{title}</h2>
        <button className="je-close je-icon" aria-label={text('إغلاق', 'Close')} disabled={busy || imageBusy} onClick={close}><UIIcon name="close"/></button>
      </header>
      <fieldset disabled={busy || imageBusy}>{body}</fieldset>
      {error && <p role="alert" className="je-error">{error}</p>}
      {action && <footer>
        <button disabled={busy || imageBusy} onClick={close}>{text('إلغاء', 'Cancel')}</button>
        <button data-enter-submit="" aria-keyshortcuts="Enter" className="je-primary" disabled={busy || imageBusy} onClick={action}>
          {busy ? text('جارٍ الحفظ…', 'Saving…') : text('حفظ', 'Save')}
        </button>
      </footer>}
    </section>
  </div>;
}
const empty = {
  kind: '',
  count: '1',
  description: '',
  owner: '',
  size: '',
  jacketType: '',
  photos: [],
  extraPhone: '',
  forceNew: false
};
export default function JacketErrors({
  orders,
  reports,
  setReports,
  client,
  user,
  rtl,
  dark,
  newOrderId,
  onCloseNew,
  onOpenOrder,
  notify,
  modalOnly,
  onEdit,
  onEditNote,
  onDismiss,
  onRegistered,
  onOrderSaved,
  loadError
}) {
  const lock = useRef(false);
  const pendingSubmission=useRef(null);
  const photoTrigger = useRef(null);
  const [picking, setPicking] = useState(false);
  const [now] = useState(() => Date.now());
  const [factoryRow, setFactoryRow] = useState(null);
  const [detail, setDetail] = useState(null),
    [editor, setEditor] = useState(null),
    [draft, setDraft] = useState({}),
    [form, setForm] = useState(empty),
    [busy, setBusy] = useState(false),
    [imageBusy, setImageBusy] = useState(false),
    [error, setError] = useState(''),
    [zoom, setZoom] = useState(null),
    [createOrder, setCreateOrder] = useState('');
  const text = (ar, en) => rtl ? ar : en;
  const label = (items, key) => {
    const item = items.find(i => i[0] === key);
    return item ? item[rtl ? 1 : 2] : key || text('غير محدد', 'Not set');
  };
  const date = v => v && Number.isFinite(Date.parse(v))
    ? new Date(v).toLocaleString(rtl ? 'ar-OM-u-nu-latn' : 'en-GB', { timeZone: 'Asia/Muscat', dateStyle: 'medium', timeStyle: 'short' })
    : text('غير متوفر', 'Unavailable');
  const rows = useMemo(() => reportRows(orders, reports, { includeMerged: true }), [orders, reports]);
  const current = rows.find(r => r.id === detail);
  const available = useMemo(() => rows.filter(r => !r.synthetic && !r.merged_into), [rows]);
  const orderId = newOrderId || createOrder;
  const order = orders.find(o => o.id === orderId);
  const similar = orderId ? matchingReports(available, orderId, form.description, form.count) : [];
  const mergeTargets = row => row && !row.synthetic
    ? matchingReports(available, row.order_id, row.error_description, row.affectedJackets).filter(r => Number(r.id) < Number(row.id))
    : [];
  function startReport(id) {
    const previous = rows.find(r => r.synthetic && r.order_id === id);
    setPicking(false);
    setDetail(null);
    setError('');
    setForm({ ...empty, kind: previous?.wf.kind || '' });
    setCreateOrder(id);
  }
  function closeDetail() {
    setDetail(null);
    if (modalOnly) onCloseNew();
  }
  function closeZoom() {
    setZoom(null);
    photoTrigger.current?.focus();
  }
  function printFactory(row) {
    if (!openFactoryPrint(row, factoryDraft(row), client, { autoPrint: true })) {
      window.alert(text('اسمح بالنوافذ المنبثقة ثم حاول مجدداً', 'Allow pop-ups and retry'));
    }
  }
  function age(row) {
    if (isClosed(row.wf) || !Number.isFinite(Date.parse(row.created_at))) return null;
    const days = Math.max(0, Math.floor((now - Date.parse(row.created_at)) / 86400000));
    if (!days) return text('مفتوح منذ أقل من يوم', 'Open less than a day');
    return text('مفتوح منذ ' + days + ' يوم', days + (days === 1 ? ' day open' : ' days open'));
  }
  const closeNew = () => {
    onCloseNew();
    setCreateOrder('');
    setForm(empty);
    pendingSubmission.current=null;
    setError('');
  };
  const replace = saved => setReports(prev => prev.map(r => r.id === saved.id ? saved : r));
  const fail = e => setError(e.message || text('تعذر الحفظ، حاول مرة أخرى', 'Save failed. Please retry'));
  function printReports(items) {
    if (!openErrorPrint(items, rtl, client)) notify(text('تعذر فتح الطباعة؛ اسمح بالنوافذ المنبثقة وحاول مجدداً', 'Could not open print preview; allow pop-ups and retry'));
  }
  async function saveFactoryReport(draft) {
    if (lock.current) throw new Error(text('جارٍ الحفظ', 'Saving in progress'));
    lock.current = true; setBusy(true);
    try {
      const at = new Date().toISOString();
      const savedDraft = await transformPhotos(draft, url => uploadPhoto(client, url));
      const entry = { ...savedDraft, type: 'factory_report', at, by: user?.name || 'Admin' };
      if (factoryRow.synthetic) {
        const saved = await persistLegacyFollowUp(client, factoryRow.order, entry);
        onOrderSaved(saved);
        setFactoryRow(prev => ({ ...prev, order: saved, notes: saved.errorNotes }));
      } else {
        const stored = reportArrays(factoryRow);
        const saved = await persistReport(client, factoryRow, { notes: JSON.stringify([...stored.notes.filter(n => n.type !== 'factory_report'), entry]), updated_at: at });
        replace(saved);
        setFactoryRow(prev => ({ ...prev, ...saved }));
      }
      notify(text('تم حفظ تقرير المصنع', 'Factory report saved'));
    } finally { lock.current = false; setBusy(false); }
  }
  async function attach(files, setter) {
    setImageBusy(true);
    setError('');
    try {
      const images = await readImages(files, client);
      setter(prev => {
        if ((prev.photos?.length || 0) + images.length > 6) {
          setError(text('الحد الأقصى ٦ صور', 'Maximum 6 images'));
          return prev;
        }
        return {
          ...prev,
          photos: [...(prev.photos || []), ...images]
        };
      });
    } catch (e) {
      fail(e);
    } finally {
      setImageBusy(false);
    }
  }
  async function create() {
    if (!order || !TYPES.some(t => t[0] === form.kind) || !Number.isInteger(Number(form.count)) || Number(form.count) < 1 || Number(form.count) > Number(order?.jackets)) {
      setError(text('اختر نوع الخطأ وعدداً صحيحاً ضمن إجمالي الطلب', 'Select an error type and a valid affected count'));
      return;
    }
    if(form.extraPhone&&!validContactPhone(form.extraPhone)){setError(text('رقم التواصل الإضافي غير صالح','Invalid additional phone number'));return;}
    if(similar.length&&!form.forceNew){setError(text('يوجد بلاغ مشابه. افتح البلاغ الموجود لإضافة ملاحظات أو صور، أو اختر إنشاء بلاغ مستقل.','A matching report exists. Open it to add notes or images, or choose a separate report.'));return;}
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const synthetic = rows.find(r => r.synthetic && r.order_id === orderId);
      const now = new Date().toISOString(),
        by = user?.name || 'Admin';
      const initial = initialWorkflow(synthetic?.wf, form.kind, by, now);
      const history = [{
        status: 1,
        type: 'created',
        by,
        at: now,
        note: text('تم تسجيل البلاغ', 'Report registered')
      }];
      // Completing an order-only report preserves its original notes and unknown date.
      const notes = [...array(synthetic?.notes), ...(synthetic ? [{
        type: 'original_date_unknown'
      }] : []), initial, ...(form.photos.length ? [{
        type: 'note',
        text: form.description,
        photos: form.photos,
        by,
        at: now
      }] : []),...(form.extraPhone?[{type:'contact',phone:normalizePhone(form.extraPhone),by,at:now}]:[])];
      const payload = {
        order_id: orderId,
        customer_name: order.customer || '',
        customer_phone: order.phone || '',
        jacket_owner: form.owner,
        jacket_size: form.size,
        jacket_type: form.jacketType,
        affected_jackets: Number(form.count),
        error_description: form.description,
        status: 1,
        notes: JSON.stringify(notes),
        status_history: JSON.stringify(history),
        created_at: now,
        updated_at: now
      };
      const signature=await submissionSignature(payload);
      if(!pendingSubmission.current||pendingSubmission.current.signature!==signature||pendingSubmission.current.forceNew!==form.forceNew)pendingSubmission.current=submissionRequest(signature,form.forceNew);
      const request=pendingSubmission.current;
      const data = await insertReport(client, payload,request);
      setReports(prev => [data, ...prev.filter(r=>r.id!==data.id)]);
      if(request.forceNew){try{sessionStorage.removeItem(request.cacheKey);}catch{/* Optional storage. */}}
      // Show the saved case even if the current list is filtered to a different queue.
      if (!modalOnly) setDetail(data.id);
      closeNew();
      notify(data.submissionExisting?text('تم العثور على البلاغ المحفوظ مسبقاً بدون تكرار','Recovered the saved report without duplication'):text('تم تسجيل البلاغ', 'Report registered'));
      if (onRegistered) await onRegistered(order);
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function edit(row, mode) {
    setEditor({
      id: row.id,
      snapshot: row,
      mode
    });
    setDraft({
      ...row.wf,
      text: '',
      photos: [],
      phone: '',
      contactLabel: '',
      targetId: ''
    });
    setError('');
  }
  async function save() {
    const row = editor.snapshot;
    if (!row || row.merged_into || row.dataWarning) return;
    if (editor.mode === 'state' && ['paused', 'rejected', 'cancelled'].includes(draft.state) && !draft.reason?.trim()) {
      setError(text('اكتب سبب التعليق أو الرفض أو الإلغاء', 'Enter a reason for this decision'));
      return;
    }
    if(editor.mode==='contact'&&!validContactPhone(draft.phone)){setError(text('أدخل رقم تواصل صحيحاً من ٧ إلى ١٥ رقماً','Enter a valid contact number of 7–15 digits'));return;}
    if(editor.mode==='contact'&&additionalContacts(row).some(c=>normalizePhone(c.phone).replace(/\D/g,'')===normalizePhone(draft.phone).replace(/\D/g,''))){setError(text('هذا الرقم مضاف مسبقاً','This number is already added'));return;}
    if(editor.mode==='merge'&&!draft.targetId){setError(text('اختر البلاغ الأساسي','Choose the main report'));return;}
    if (editor.mode === 'note' && !draft.text?.trim() && !draft.photos?.length) {
      setError(text('أضف ملاحظة أو صورة', 'Add a note or image'));
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const now = new Date().toISOString(),
        by = user?.name || 'Admin';
      if(editor.mode==='merge'){
        const target=reports.find(r=>String(r.id)===draft.targetId);
        const merged=await mergeReports(client,row,target,by);
        setReports(prev=>prev.map(r=>r.id===merged.source.id?merged.source:r.id===merged.target.id?merged.target:r));
        setEditor(null);setDetail(merged.target.id);notify(text('تم دمج المكرر مع حفظ السجل الأصلي','Merged duplicate; original record preserved'));return;
      }
      const entry = editor.mode === 'note' ? {
        type: 'note',
        text: draft.text.trim(),
        photos: draft.photos,
        by,
        at: now
      } : editor.mode==='contact'?{type:'contact',phone:normalizePhone(draft.phone),label:draft.contactLabel?.trim()||'',by,at:now}: {
        type: 'workflow',
        state: draft.state,
        stage: draft.stage,
        kind: draft.kind,
        reason: draft.reason || '',
        next: draft.next || '',
        refundDone: draft.state === 'refund' && !!draft.refundDone,
        by,
        at: now
      };
      if(row.synthetic){
        onOrderSaved(await persistLegacyFollowUp(client,row.order,entry));
        setEditor(null);
        notify(text('تم الحفظ','Saved'));
        return;
      }
      const stored = reportArrays(row);
      const notes = [...stored.notes, entry];
      const hist = [...stored.history, {
        type: editor.mode,
        by,
        at: now,
        note: editor.mode==='contact'?text('إضافة رقم تواصل: ','Additional contact: ')+entry.phone:editor.mode === 'note' ? entry.text : `${label(TABS, entry.state)} · ${label(STAGES, entry.stage)}`,
        workflow: editor.mode === 'state' ? entry : undefined
      }];
      replace(await persistReport(client, row, {
        notes: JSON.stringify(notes),
        status_history: JSON.stringify(hist),
        updated_at: now
      }));
      setEditor(null);
      notify(text('تم الحفظ', 'Saved'));
    } catch (e) {
      fail(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function imageFields(value, setter) {
    const add = e => {
      if (e.target.files?.length) attach(e.target.files, setter);
      e.target.value = '';
    };
    return <div>
      <div className="je-actions">
        <label className="je-upload"><UIIcon name="camera"/>{text('التقاط صورة', 'Take photo')}
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={add}/>
        </label>
        <label className="je-upload"><UIIcon name="upload"/>{text('إرفاق صور', 'Attach images')}
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={add}/>
        </label>
      </div>
      {imageBusy && <p role="status">{text('جارٍ تجهيز الصور…', 'Preparing images…')}</p>}
      {!!value.photos?.length && <div className="je-thumbs">{value.photos.map((p, i) => <div key={i}>
        <StoredPhoto src={p.url} alt={p.caption}/>
        <input aria-label={text('تعليق الصورة', 'Image caption')} value={p.caption} onChange={e => {
          const caption = e.target.value;
          setter(prev => ({ ...prev, photos: prev.photos.map((x, j) => j === i ? {...x, caption} : x) }));
        }}/>
        <button type="button" onClick={() => setter(prev => ({
          ...prev, photos: prev.photos.filter((_, j) => i !== j)
        }))}>{text('إزالة', 'Remove')}</button>
      </div>)}</div>}
    </div>;
  }
  if (loadError) return <div data-workflow-version="2026-12-17" className={`je ${dark ? 'je-dark' : ''}`} dir={rtl ? 'rtl' : 'ltr'}><p role="alert" className="je-error">{loadError}</p><button onClick={() => window.location.reload()}>{text('إعادة تحميل البيانات', 'Reload data')}</button>{newOrderId && <button onClick={onCloseNew}>{text('إغلاق', 'Close')}</button>}</div>;
  return <div data-workflow-version="2026-12-17" className={`je ${dark ? 'je-dark' : ''}`} dir={rtl ? 'rtl' : 'ltr'}>
    {!modalOnly && <JacketQueue {...{rows, rtl, text, label, printReports, printFactory, edit}}
      open={setDetail} register={() => setPicking(true)}/>}
    {picking && <Dialog title={text('اختر الطلب', 'Choose an order')} close={() => setPicking(false)} text={text}
      body={<OrderPicker orders={orders} text={text} rtl={rtl} choose={startReport}/>}/>}
    {orderId && !current && <Dialog title={rows.some(r => r.synthetic && r.order_id === orderId)
      ? text('استكمال البلاغ', 'Complete report') : text('تسجيل خطأ جاكيت', 'Register jacket error')} body={<div className="je-form">
      <div className="je-context"><bdi dir="ltr">{orderId}</bdi> · <bdi>{order?.customer}</bdi></div>
      <div className="je-pair">
        <label>{text('نوع الخطأ *', 'Error type *')}
          <select value={form.kind} onChange={e => setForm({...form, kind: e.target.value})}>
            <option value="">{text('اختر', 'Select')}</option>
            {TYPES.map(([key, ar, en]) => <option key={key} value={key}>{text(ar, en)}</option>)}
          </select>
        </label>
        <label>{text('العدد المتضرر من', 'Affected out of')} {order?.jackets} *
          <input type="number" min="1" step="1" max={order?.jackets} value={form.count} onChange={e => setForm({...form, count: e.target.value})}/>
        </label>
      </div>
      <label>{text('وصف الخطأ', 'Issue description')}
        <textarea value={form.description} onChange={e => setForm({...form, description:e.target.value})}/>
      </label>
      {similar.length > 0 && <div className="je-match">
        <p>{text('يوجد بلاغ مشابه لهذا الطلب. تقدر تضيف الملاحظات والصور عليه.', 'There is a similar report. You can add notes and photos to it.')}</p>
        <button type="button" onClick={() => {
          if (!modalOnly) closeNew();
          setError('');
          setDetail(similar[0].id);
        }}>{text('فتح البلاغ الموجود', 'Open existing report')}</button>
        <label className="je-check"><input type="checkbox" checked={form.forceNew} onChange={e => {
          setForm({...form, forceNew:e.target.checked});
          pendingSubmission.current = null;
        }}/>{text('هذه مشكلة مستقلة وأريد تسجيل بلاغ جديد', 'Create a separate report for a different issue')}</label>
      </div>}
      {imageFields(form, setForm)}
      <label>{text('رقم تواصل إضافي (اختياري)', 'Additional phone (optional)')}
        <input type="tel" dir="ltr" value={form.extraPhone} onChange={e => setForm({...form, extraPhone:e.target.value})}/>
      </label>
      <details><summary>{text('صاحب الجاكيت والمقاس والنوع', 'Jacket owner, size and type')}</summary>
        {[['owner', 'اسم صاحب الجاكيت', 'Jacket owner'], ['size', 'المقاس', 'Size'], ['jacketType', 'نوع الجاكيت', 'Jacket type']].map(([key, ar, en]) =>
          <label key={key}>{text(ar, en)}<input value={form[key]} onChange={e => setForm({...form, [key]:e.target.value})}/></label>)}
      </details>
    </div>} close={closeNew} action={create} {...{busy, imageBusy, error, text}}/>}
    {editor && <Dialog title={{
      contact: text('إضافة رقم تواصل', 'Add contact number'),
      merge: text('دمج بلاغ مكرر', 'Merge duplicate'),
      note: text('إضافة ملاحظة وصور', 'Add note and images'),
      state: text('تحديث المتابعة', 'Update follow-up')
    }[editor.mode]} body={<div className="je-form">
      <div className="je-context">
        <bdi dir="ltr">{editor.snapshot.order_id}</bdi> · <bdi>{editor.snapshot.order.customer || editor.snapshot.customer_name}</bdi>
        {editor.snapshot.error_description && <p dir="auto">{editor.snapshot.error_description}</p>}
      </div>
      {editor.mode === 'contact' && <>
        <label>{text('رقم التواصل الإضافي *', 'Additional phone *')}
          <input data-initial type="tel" dir="ltr" value={draft.phone} onChange={e => setDraft({...draft, phone:e.target.value})}/>
        </label>
        <label>{text('اسم المتواصل (اختياري)', 'Contact name (optional)')}
          <input value={draft.contactLabel} onChange={e => setDraft({...draft, contactLabel:e.target.value})}/>
        </label>
      </>}
      {editor.mode === 'merge' && <>
        <p>{text('ستظهر الملاحظات والصور والأرقام في البلاغ الأساسي. ستبقى النسخة الأصلية محفوظة من دون جمع عدد الجاكيتات.',
          'Notes, photos and contacts will appear under the main report. The original is preserved and quantities stay separate.')}</p>
        <label>{text('البلاغ الأساسي', 'Main report')}
          <select value={draft.targetId} onChange={e => setDraft({...draft, targetId:e.target.value})}>
            <option value="">{text('اختر', 'Choose')}</option>
            {mergeTargets(editor.snapshot).map(r => <option key={r.id} value={r.id}>#{r.id} · {date(r.created_at)} · {text('الصور', 'Photos')} {photos(r).length}</option>)}
          </select>
        </label>
      </>}
      {editor.mode === 'note' && <>
        <label>{text('الملاحظة', 'Note')}<textarea data-initial value={draft.text} onChange={e => setDraft({...draft, text:e.target.value})}/></label>
        {imageFields(draft, setDraft)}
      </>}
      {editor.mode === 'state' && <>
        <label>{text('مكان الجاكيت أو المرحلة الحالية', 'Jacket location or stage')}
          <select data-initial value={draft.stage} onChange={e => setDraft(moveStage(draft, e.target.value))}>
            {STAGES.map(([key, ar, en]) => <option key={key} value={key}>{text(ar, en)}</option>)}
          </select>
        </label>
        <div className="je-pair">
          <label>{text('حالة البلاغ', 'Report state')}
            <select value={draft.state} onChange={e => setDraft({...draft, state:e.target.value})}>
              {TABS.filter(t => t[0] !== 'all').map(([key, ar, en]) => <option key={key} value={key}>{text(ar, en)}</option>)}
            </select>
          </label>
          <label>{text('نوع الخطأ', 'Error type')}
            <select value={draft.kind || ''} onChange={e => setDraft({...draft, kind:e.target.value})}>
              <option value="">{text('غير محدد', 'Not set')}</option>
              {TYPES.map(([key, ar, en]) => <option key={key} value={key}>{text(ar, en)}</option>)}
            </select>
          </label>
        </div>
        {draft.state === 'refund' && <label className="je-check">
          <input type="checkbox" checked={!!draft.refundDone} onChange={e => setDraft({...draft, refundDone:e.target.checked})}/>
          {text('اكتمل استرجاع المبلغ', 'Refund completed')}
        </label>}
        {draft.state === 'resolved' && <p className="je-warning">{text('احفظ بعد اكتمال الحل والتسليم للعميل', 'Save once the issue is resolved and delivery is complete')}</p>}
        <label>{text('الخطوة القادمة', 'Next step')}
          <input value={draft.next || ''} onChange={e => setDraft({...draft, next:e.target.value})}/>
        </label>
        <label>{text('السبب', 'Reason')}{['paused', 'rejected', 'cancelled'].includes(draft.state) ? ' *' : ''}
          <textarea value={draft.reason || ''} onChange={e => setDraft({...draft, reason:e.target.value})}/>
        </label>
      </>}
    </div>} close={() => {
      setEditor(null);
      setError('');
    }} action={save} {...{busy, imageBusy, error, text}}/>}
    {factoryRow && <Dialog title={text('تقرير أخطاء للمصنع', 'Factory correction report')}
      body={<FactoryReportEditor key={factoryRow.id} row={factoryRow} text={text} client={client}
        readImages={files => readImages(files, client)} onSave={saveFactoryReport} busy={busy} onImageBusy={setImageBusy}/>}
      close={() => setFactoryRow(null)} {...{busy, imageBusy, text}}/>}
    {current && !editor && !factoryRow && <Dialog key={current.id} title={`${text('تفاصيل البلاغ', 'Report details')} · ${current.order_id}`}
      body={<JacketDetails row={current} {...{text, label, date, edit, printFactory}} admin={user?.role === 'admin'}
        age={age(current)} zoom={(photo, button) => {
          photoTrigger.current = button;
          setZoom(photo);
        }} open={setDetail} showFactory={setFactoryRow}
        printCustomer={() => printReports([current])} canMerge={mergeTargets(current).length > 0}
        editReport={() => { closeDetail(); onEdit(current); }}
        editNote={(...args) => { closeDetail(); onEditNote(...args); }}
        openOrder={hasPermission(user,'orders') && orders.includes(current.order) ? () => { closeDetail(); onOpenOrder(current.order); } : null}
        dismiss={orders.includes(current.order) ? () => { closeDetail(); onDismiss(current.order); } : null}
        complete={() => startReport(current.order_id)}/>}
      close={closeDetail} {...{busy, imageBusy, text}}/>}
    {zoom && <div className="je-zoom" onKeyDown={event => {
      if (event.key === 'Escape') closeZoom();
      if (event.key === 'Tab') event.preventDefault();
    }} role="dialog" aria-modal="true" aria-label={text('عرض الصورة', 'Image preview')}>
      <button autoFocus onClick={closeZoom}>{text('إغلاق', 'Close')} <UIIcon name="close"/></button>
      <StoredPhoto src={zoom.url} alt={zoom.caption || ''}/><p>{zoom.caption}</p>
    </div>}
  </div>;
}
