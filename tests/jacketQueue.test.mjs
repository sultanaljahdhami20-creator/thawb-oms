import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  reportRows, reportQueue, reportSearch, isClosed, initialWorkflow, moveStage,
  originalNotes, photos
} from '../src/jacketWorkflow.js';

const order = { id: 'TWB2026012', customer: 'أَحمد العلوي', phone: '9123 4567', jackets: 6 };
function report(id, state, fields = {}, extra = {}) {
  return {
    id, order_id: order.id, status: 1, affected_jackets: 2,
    notes: [{ type: 'workflow', state, stage: 'review', kind: 'size', ...fields }], ...extra
  };
}

test('queues split pending and completed refunds and distinguish reports from orders', () => {
  const rows = reportRows([order], [
    report(1, 'new'), report(2, 'active'), report(3, 'paused'), report(4, 'rejected'),
    report(5, 'cancelled'), report(6, 'resolved'), report(7, 'refund'),
    report(8, 'refund', { refundDone: true })
  ]);
  const open = reportQueue(rows, {});
  assert.deepEqual(open.counts, { open: 4, closed: 4, all: 8 });
  assert.deepEqual(open.shown.map(r => r.id), [1, 2, 3, 7]);
  assert.equal(open.orderCount, 1);
  assert.deepEqual(reportQueue(rows, {}, 'closed').shown.map(r => r.id), [4, 5, 6, 8]);
  const refunds = reportQueue(rows, { tab: 'refund' }, 'all');
  assert.deepEqual(refunds.counts, { open: 1, closed: 1, all: 2 });
  assert.deepEqual(refunds.shown.map(r => r.id), [7, 8]);
});

test('location changes preserve decisions and only start new cases that actually move', () => {
  for (const state of ['new', 'active', 'paused', 'refund', 'rejected', 'cancelled', 'resolved']) {
    const before = Object.freeze({ state, stage: 'review', reason: 'Keep', next: 'Call', refundDone: state === 'refund' });
    assert.deepEqual(moveStage(before, 'review'), before);
    assert.deepEqual(moveStage(before, 'factory'), { ...before, state: state === 'new' ? 'active' : state, stage: 'factory' });
  }
});

test('legacy orders render without a report ID, preserve a hold or refund and never invent a date', () => {
  for (const state of ['paused', 'refund']) {
    const wf = { type: 'workflow', state, stage: 'warehouse', next: 'Confirm', reason: 'Waiting', refundDone: state === 'refund' };
    const prior = [{ text: 'Original', at: '2026-12-11' }, wf];
    const legacy = { ...order, status: 13, errorNotes: prior };
    const [row] = reportRows([legacy], []);
    assert.equal(row.synthetic, true);
    assert.deepEqual(row.relatedReports, []);
    assert.deepEqual(originalNotes(row), []);
    assert.equal(row.lastFollowUp, '2026-12-11');
    const snapshot = initialWorkflow(row.wf, 'color', 'Staff', '2026-12-12');
    assert.deepEqual(snapshot, { ...wf, kind: 'color', by: 'Staff', at: '2026-12-12' });
    const [completed] = reportRows([legacy], [{ id: 98, order_id: order.id, created_at: '2026-12-12',
      notes: [...prior, { type: 'original_date_unknown' }, snapshot] }]);
    assert.equal(completed.created_at, null);
    assert.equal(isClosed(completed.wf), state === 'refund');
    assert.deepEqual(originalNotes(completed), []);
    assert.equal(completed.notes.filter(n => n.text === 'Original').length, 1);
  }
});

test('picker and list normalize Arabic names, both digit sets, international and domestic phones', () => {
  for (const q of ['احمد', 'أحمد', 'twb٢٠٢٦٠١٢', '۱۲', '+٩٦٨ ٩١٢٣-٤٥٦٧', '0096891234567', '91234567']) {
    assert.equal(reportSearch(q)(order), true, q);
  }
  assert.equal(reportSearch('no such name')(order), false);
  assert.equal(reportSearch('٩١٢٣٤٥٦٧')({ ...order, phone: '+968 (9123) 4567' }), true);
  const rows = reportRows([order], [
    report('report-A', 'paused', { kind: 'embroidery', next: 'اتصل بالمصنع', reason: 'Sample' },
      { jacket_owner: 'مالك', error_description: 'Wrong lettering' }),
    report('report-B', 'resolved')
  ]);
  for (const q of ['تطريز','EMBROIDERY','المصنع','sample','مالك','lettering','#report-A']) {
    const result = reportQueue(rows, { search: q }, 'all');
    assert.deepEqual(result.shown.map(r => r.id), ['report-A'], q);
    assert.deepEqual(result.counts, { open: 1, closed: 0, all: 1 });
  }
});

test('chains of duplicates stay searchable without double-counting contacts, originals or photos', () => {
  const records = [report(1, 'paused', { stage: 'warehouse' }), report(2, 'active'), report('3', 'new')];
  records[1].notes.push({ type: 'duplicate_link', target_id: 1 });
  records[2].notes.push({ type: 'contact', phone: '+968 9999 0044', label: 'المنسق' },
    { type: 'note', text: 'Important', at: '2026-12-11', photos: [{ url: 'https://example.test/file' }] },
    { type: 'duplicate_link', target_id: 2 });
  const rows = reportRows([order], records);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].lastFollowUp, '2026-12-11');
  assert.equal(rows[0].affectedJackets, 2);
  assert.equal(photos(rows[0]).length, 1);
  for (const q of ['٩٩٩٩٠٠٤٤', 'المنسق', 'important', '#٣']) {
    assert.deepEqual(reportQueue(rows, { search: q, stage: 'warehouse', kind: 'size' }).shown.map(r => r.id), [1]);
  }
  assert.deepEqual(reportRows([order], records, {includeMerged:true}).map(r => r.merged_into), [null, 1, 1]);
});

test('dismissed records and invalid links cannot move notes or photos to another order', () => {
  const dismissed = { ...order, status: 10, error_dismissed_at: '2026-12-02' };
  const old = report(1, 'new', {}, { created_at: '2026-12-01' });
  const recent = report(2, 'new', {}, { created_at: '2026-12-03' });
  recent.notes.push({ type: 'duplicate_link', target_id: 1 });
  assert.equal(reportRows([dismissed], [old]).length, 0);
  assert.equal(reportRows([{ ...dismissed, status: 13 }], [old])[0].synthetic, true);
  const [orphan] = reportRows([dismissed], [old, recent]);
  assert.equal(orphan.id, 2);
  assert.equal(orphan.dataWarning, true);
  const independent = reportRows([order], [old, { ...recent, order_id: 'B', error_image_url: 'https://example.test/photo' }]);
  assert.equal(independent.length, 2);
  assert.equal(photos(independent[0]).length, 0);
  assert.equal(independent[1].dataWarning, true);
});

test('registration dates use Muscat midnight regardless of the device timezone', () => {
  const timestamps = ['2026-12-14T19:59:59Z', '2026-12-14T20:00:00Z', '2026-12-15T19:59:59.999Z', '2026-12-15T20:00:00Z', null];
  const rows = reportRows([order], timestamps.map((created_at, i) => report(i+1, 'active', {}, {created_at})));
  const result = reportQueue(rows, { from:'2026-12-15', to:'2026-12-15' });
  assert.deepEqual(result.shown.map(r => r.id), [2, 3]);
  assert.deepEqual(reportQueue(rows, {sort:'newest'}).shown.map(r => r.id), [4,3,2,1,5]);
});

// Render real components with the database module disabled. This catches shape
// mismatches between normal, legacy and linked records before the app ships.
async function offlineComponent(path, name = 'default') {
  const require = createRequire(import.meta.url);
  const input = fileURLToPath(new URL(path, import.meta.url));
  const mock = {
    name: 'offline-reports', enforce: 'pre',
    resolveId(source) { if (/^\.\/supabase(?:\.js)?$/.test(source)) return '\0no-backend'; },
    load(id) { if (id === '\0no-backend') return 'export const supabase = null'; }
  };
  const { output } = await build({ configFile:false, logLevel:'error', publicDir:false, plugins:[mock,react()],
    build:{ write:false, ssr:input, rolldownOptions:{ output:{format:'cjs',codeSplitting:false} } } });
  const bundle = output.find(f => f.type === 'chunk');
  assert(!Object.keys(bundle.modules).some(file => file.endsWith('/src/supabase.js')));
  const mod = {exports:{}};
  new Function('exports','module','require',bundle.code)(mod.exports,mod,require);
  return mod.exports[name] ?? mod.exports;
}

test('the jacket queue and order picker show all matches beyond the former 20-row limit', async () => {
  const Reports = await offlineComponent('../src/JacketErrors.jsx');
  const Picker = await offlineComponent('../src/JacketQueue.jsx', 'OrderPicker');
  const orders = Array.from({length: 45}, (_, i) => ({...order, id: 'ORDER-' + (i + 1)}));
  const reports = orders.map((o, i) => report(i + 1, 'active', {}, {order_id: o.id}));
  for (const rtl of [true, false]) {
    const text = (ar, en) => rtl ? ar : en;
    const list = renderToStaticMarkup(createElement(Reports, {orders, reports, rtl}));
    const picker = renderToStaticMarkup(createElement(Picker, {orders, text}));
    assert.equal((list.match(/<article/g) || []).length, 45);
    assert.equal((picker.match(/<button/g) || []).length, 45);
    for (const html of [list, picker]) {
      assert.match(html, /ORDER-45/);
      assert.doesNotMatch(html, /<nav|صفحات النتائج|Result pages/);
    }
  }
});

test('Arabic and English lists render both legacy and normal cases, with closed cases hidden initially', async () => {
  const Component = await offlineComponent('../src/JacketErrors.jsx');
  const orders = [order, {id:'legacy', status:13, errorNotes:[{text:'Original note'}]}];
  const reports = [report('r-1','new'),report(2,'resolved',{}, {error_description:'Closed issue'}),report(3,'paused')];
  for (const rtl of [true,false]) {
    const html = renderToStaticMarkup(createElement(Component,{orders,reports,rtl,dark:!rtl,user:{role:'admin'}}));
    assert.equal((html.match(/<article/g)||[]).length, 3);
    assert.ok(html.includes('Original note'));
    assert.ok(html.includes('r-1'));
    assert.ok(html.includes(rtl?'متابعة البلاغات':'Jacket reports'));
    assert.ok(!html.includes('Closed issue'));
    assert.ok(!html.includes('undefined'));
  }
});

test('report details show the complete timeline and keep photos and phone actions with their sources', async () => {
  const Details = await offlineComponent('../src/JacketDetails.jsx');
  const photo = name => ({url:'https://example.test/' + name, caption:name});
  const original = {...order, errorNotes:[{at:'2026-11-01', text:'First note', photos:[photo('original.jpg')]}]};
  const main = report(1, 'active', {}, {error_image_url:photo('main.jpg').url});
  main.notes.push(
    {type:'note', at:'2026-11-05', text:'Last note', photos:[photo('main.jpg'), {url:'javascript:alert(1)'}]},
    {type:'contact', phone:'+968 9000 0001'},
    {type:'factory_report', at:'2026-11-03', issues:[
      {jacketNumber:2, problem:'Wrong logo', correction:'Replace logo', received:photo('received.jpg'), expected:photo('expected.jpg')}
    ], formPhoto:photo('form.jpg')}
  );
  const linked = report(2, 'active');
  linked.notes.push({type:'note', at:'2026-11-04', photos:[photo('linked.jpg')]}, {type:'duplicate_link', target_id:1});
  const [row] = reportRows([original], [main, linked]);
  for (const rtl of [true, false]) {
    const text = (ar, en) => rtl ? ar : en;
    const html = renderToStaticMarkup(createElement(Details, {row, text, label:(_,key)=>key, date:v=>v}));
    assert.match(html, /<section class="je-history">/);
    assert.ok(html.includes(text('نسخ رقم الهاتف', 'Copy phone number') + ' ' + order.phone));
    assert.ok(html.includes(text('نسخ رقم الهاتف', 'Copy phone number') + ' +968 9000 0001'));
    assert.ok(html.includes('href="tel:91234567"'));
    assert.ok(html.includes(text('عرض كل الصور', 'View all photos') + ' (6)'));
    assert.doesNotMatch(html, /javascript:/);
    assert.equal((html.match(/<img /g) || []).length, 6);
    const entries = html.split('<article class="je-event">');
    assert.match(entries[1], /Last note.*main\.jpg/);
    assert.match(entries[2], /#2.*linked\.jpg/);
    assert.match(entries[3], /Wrong logo.*Replace logo.*received\.jpg.*expected\.jpg.*form\.jpg/);
    assert.match(entries[4], /First note.*original\.jpg/);
  }
});
