import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedRecord, writeSelectedOrders} from '../src/confirmedWrites.js';

function request(reply) {
  return {in(field, ids) {
    assert.equal(field, 'id');
    return {select(columns) {
      assert.equal(columns, 'id');
      return reply(ids);
    }};
  }};
}

test('confirm a single mutation only when a row was returned', async () => {
  const query = result => ({select: () => ({single: async () => result})});
  assert.equal((await confirmedRecord(query({data:{id:7}}))).id, 7);
  await assert.rejects(confirmedRecord(query({data:null})));
  await assert.rejects(confirmedRecord(query({error:new Error('denied')})), /denied/);
});

test('deduplicate selections and apply only explicitly confirmed IDs', async () => {
  const saved = [];
  const mutation = () => request(ids => {
    assert.deepEqual(ids, ['A','B']);
    return {data:[{id:'B'},{id:'A'},{id:'outside'}]};
  });
  await writeSelectedOrders(['A','B','A'], mutation, ids => saved.push(...ids));
  assert.deepEqual(saved, ['A','B']);
});

test('empty selections, denied writes, missing rows and network errors never confirm success', async () => {
  const saved = [];
  const apply = ids => saved.push(...ids);
  await assert.rejects(writeSelectedOrders([], () => assert.fail(), apply), /selection/);
  await assert.rejects(writeSelectedOrders(['A'], () => request(() => ({error:new Error('denied')})), apply), /denied/);
  await assert.rejects(writeSelectedOrders(['A'], () => request(() => ({data:[]})), apply), /not updated/);
  await assert.rejects(writeSelectedOrders(['A'], () => request(() => Promise.reject(new Error('offline'))), apply), /offline/);
  assert.deepEqual(saved, []);
});

test('reconcile partial writes without marking the whole selection saved', async () => {
  const saved = [];
  const mutation = () => request(() => ({data:[{id:'A'}]}));
  await assert.rejects(writeSelectedOrders(['A','B'], mutation, ids => saved.push(...ids)), /not updated/);
  assert.deepEqual(saved, ['A']);
});

test('a failed later batch leaves only earlier confirmed changes visible', async () => {
  const rows = Array.from({length:205}, (_,i) => 'TEST-'+i);
  const saved = [];
  const mutation = () => request(ids => {
    assert.ok(ids.length <= 100);
    if (saved.length) throw new Error('offline');
    return {data:ids.map(id => ({id}))};
  });
  await assert.rejects(writeSelectedOrders(rows, mutation, ids => saved.push(...ids)), /offline/);
  assert.deepEqual(saved, rows.slice(0,100));
});
