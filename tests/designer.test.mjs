import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { hasTransparency, isPlainBackground, removeBackground } from '../src/designer/background.js'
import { BACKS, PATCHES, initials } from '../src/designer/backs.js'
import { FREE_ZONES, LIBRARY, PRESETS, limit, partAt, zone } from '../src/designer/catalog.js'
import { LOOKS, artItem, blank, choose, colours, contrast, finish, hideSample, newText, palette, placeText, restyle, setName } from '../src/designer/dress.js'
import { memberDesign, membersTable, parseRoute, sizeTotals } from '../src/designer/group.js'
import { documentStore, memoryDocs } from '../src/designer/store.js'
import { presetPicture } from '../src/designer/pictures.js'
import { Surface } from '../src/designer/surface.js'

// A red ring on a noisy white page, like a JPEG logo.
function ring(size = 80) {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x - size / 2, y - size / 2), red = r < 30 && r > 15, n = (x * 7 + y * 13) % 5
    data.set(red ? [200, 30, 40, 255] : [250 - n, 250 - n, 248 - n, 255], 4 * (y * size + x))
  }
  return { width: size, height: size, data }
}
const alpha = (d, x, y, size = 80) => d[4 * (y * size + x) + 3]

test('uploaded logos lose their background and keep the artwork', () => {
  const image = ring(), out = removeBackground(image, 16, true)
  assert.equal(hasTransparency(image.data), false); assert.equal(hasTransparency(out), true)
  assert.equal(alpha(out, 2, 2), 0); assert.equal(alpha(out, 40, 40), 0); assert.equal(alpha(out, 40, 18), 255)
  assert.equal(image.data[3], 255, 'the original pixels are untouched')
})

test('enclosed areas are kept when asked', () => {
  const out = removeBackground(ring(), 16, false)
  assert.equal(alpha(out, 2, 2), 0); assert.equal(alpha(out, 40, 40), 255)
})

test('patches cannot be dragged off their part of the jacket', () => {
  const z = zone('chestL'), far = limit(z, 500, -500)
  assert.ok(z.at[0] + far.dx <= 22 && z.at[1] + far.dy >= -46)
  assert.deepEqual(limit(z, 1, 2), { dx: 1, dy: 2 })
  for (const q of ['chestL', 'chestR']) for (const [dx, dy, w, h] of [[0, -20, 8, 5], [-8, -25, 8, 5], [3, -14, 15, 6], [6, -25, 4, 4]]) { const c = zone(q), m = limit(c, dx, dy, w, h), x = Math.abs(c.at[0] + m.dx), y = c.at[1] + m.dy; assert.ok(x + w / 2 <= 11.6 || y - h / 2 >= -33.1, 'clear of the pocket') }
})

test('the 3D model gives patches their true size on the cloth', () => {
  const b = readFileSync(new URL('../src/designer/assets/jacket.glb', import.meta.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n)
  const read = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], k = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], T = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : Uint16Array, at = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + a.count * k * T.BYTES_PER_ELEMENT)) }
  for (const [panel, out] of [['front', [2, 1]], ['back', [2, -1]], ['sleeve-', [0, 1]], ['sleeve+', [0, -1]]]) {
    const p = j.meshes.find(m => m.name === panel).primitives[0], A = p.attributes
    const s = new Surface({ attributes: { uv: { array: read(A._cm) }, position: { array: read(A.POSITION) }, normal: { array: read(A.NORMAL) } }, index: { array: read(p.indices) } })
    const at = panel === 'front' ? [14, -21] : [0, -18], sheet = s.sheet(...at, 10, 10, 0), C = 15, q = sheet.position
    let w = 0; for (let c = 0; c < C - 1; c++) w += Math.hypot(...[0, 1, 2].map(d => q[3 * (7 * C + c) + d] - q[3 * (7 * C + c + 1) + d]))
    assert.ok(w > .088 && w < .106, `${panel}: 10 cm patch measures ${(w * 100).toFixed(1)} cm`)
    assert.ok(sheet.normal[3 * (7 * C + 7) + out[0]] * out[1] > .5, panel + ' faces outwards')
  }
})

test('only plain backgrounds are removed without asking', () => {
  const photo = ring(); for (let i = 0; i < photo.data.length; i += 4) photo.data.set([(i * 37) % 256, (i * 91) % 256, (i * 53) % 256], i)
  assert.equal(isPlainBackground(ring()), true); assert.equal(isPlainBackground(photo), false)
})

test('group links are read strictly', () => {
  assert.deepEqual(parseRoute('#g-abcdefgh23'), { screen: 'join', code: 'abcdefgh23' })
  assert.deepEqual(parseRoute('#m-abcdefgh23-' + 'k'.repeat(28)), { screen: 'manage', code: 'abcdefgh23', key: 'k'.repeat(28) })
  for (const h of ['', '#g-a', '#g-abcdefgh23/x', '#m-abcdefgh23-short']) assert.equal(parseRoute(h).screen, 'home')
})

test('a member changes only what the organiser allows', () => {
  const d = { body: 'navy', items: { name: { kind: 'text', text: 'NAME', font: 'block' }, back: { kind: 'letter', text: 'A' } } }, m = { name: 'Sara', patch: { kind: 'image', src: 'x' } }
  const out = memberDesign(d, { name: true, patch: 'sleeveR1' }, m)
  assert.equal(out.items.name.text, 'Sara'); assert.equal(out.items.name.font, 'block'); assert.equal(out.items.sleeveR1.src, 'x'); assert.equal(d.items.name.text, 'NAME')
  assert.deepEqual(memberDesign(d, { name: false, patch: null }, m).items, d.items)
})

test('the members list is counted by size and safe to open in Excel', () => {
  const list = [{ person: '=1+1', name: 'A', size: 'L', phone: '+96890000000' }, { person: 'B "b"', size: 'S' }, { person: 'C', size: 'L' }]
  assert.deepEqual(sizeTotals(list), [['S', 1], ['L', 2]])
  const csv = membersTable(list, false, ','); assert.ok(csv.includes('"\'=1+1"')); assert.ok(csv.includes('"B ""b"""'))
})

test('a preview group keeps entries apart and private', async () => {
  const s = documentStore(memoryDocs()), key = 'k'.repeat(28), a = 'a'.repeat(28), pic = 'data:image/png;base64,AAAA'
  await s.create('group12345', key, { kind: 'group', title: 'Class', info: { organizer: 'O', phone: '90000000', allow: { name: true } }, design: { items: { back: { src: pic } } } })
  await s.join('group12345', 'member0001', a, { person: 'One', size: 'M', phone: '91111111' })
  const open = await s.open('group12345')
  assert.equal(open.count, 1); assert.equal(open.design.items.back.src, pic); assert.ok(!/9[01]{2}/.test(JSON.stringify(open).replace(pic, '')))
  await assert.rejects(s.join('group12345', 'member0001', 'b'.repeat(28), { person: 'X', size: 'L' }), { code: 'denied' }); await assert.rejects(s.manage('group12345', a), { code: 'not_found' })
  await s.update('group12345', key, { closed: true }); await assert.rejects(s.join('group12345', 'member0002', a, { person: 'Late', size: 'L' }), { code: 'closed' })
  const all = await s.manage('group12345', key); assert.equal(all.members[0].person, 'One'); assert.ok(!('key' in all) && !('key' in all.members[0]))
})

test('ready-made patches are valid pictures and every look uses real ones', () => {
  for (const l of LIBRARY) for (const [tag] of l.svg('#111111', '#222222').matchAll(/<\w[^>]*>/g)) { const names = [...tag.matchAll(/\s([\w:-]+)=/g)].map(m => m[1]); assert.equal(new Set(names).size, names.length, l.id + ' ' + tag) }
  for (const look of LOOKS) for (const [id, i] of Object.entries(look.items)) { assert.ok(zone(id)); if (i.kind === 'back' && i.art !== 'mono') assert.ok([...BACKS, ...PATCHES].some(b => b.id === i.art), i.art); if (i.kind === 'library') assert.ok(LIBRARY.some(l => l.id === i.lib), i.lib) }
})

test('the shop designs exist once each and keep their own colours on every jacket', () => {
  const all = [...BACKS, ...PATCHES]; assert.equal(new Set(all.map(b => b.id)).size, all.length)
  for (const b of all) assert.ok(readFileSync(new URL(b.src)).subarray(8, 12).equals(Buffer.from('WEBP')), b.id)
  for (const p of PRESETS) { const back = restyle({ ...LOOKS[0], ...colours(p) }).items.back; assert.equal(back.art, LOOKS[0].items.back.art); assert.ok(!('main' in back) && !('detail' in back)) }
})

test('names and automatic patches stay readable on every colour set', () => {
  for (const p of PRESETS) { const c = palette(p); assert.ok(contrast(c.main, p.body) > 2.6, p.en); assert.ok(contrast(c.onSleeve, p.sleeves) > 2.6, p.en) }
  assert.equal(artItem('099', 'cream').backing, 'black'); assert.equal(artItem('099', 'black').backing, null); assert.equal(artItem('p-cap', 'black').backing, 'white')
})

test('choosing another design keeps what the customer placed or removed', () => {
  const own = { kind: 'image', src: 'x', size: 9, dx: 0, dy: 0, rot: 0 }, d = { ...LOOKS[0], items: { ...LOOKS[0].items, chestL: own }, off: ['sleeveL1'] }; delete d.items.sleeveL1
  const out = choose(d, { art: '077' }); assert.equal(out.items.back.art, '077'); assert.equal(out.items.chestL, own); assert.ok(!out.items.sleeveL1); assert.equal(out.items.name.text, d.items.name.text)
})

test('initials follow the name and a sample name is never shown or ordered', () => {
  assert.equal(initials('Sara Al-Rahbi'), 'SR'); assert.equal(initials('سارة أحمد'), 'سأ'); assert.equal(initials('  '), '')
  const sample = setName(LOOKS[0], '', 'NAME'); assert.equal(sample.items.name.text, 'NAME'); assert.equal(hideSample(sample).items.name.text, ''); assert.ok(!finish(sample).items.name)
  const group = finish(sample, true); assert.equal(group.items.name.text, ''); assert.ok(!group.items.name.sample)
  const member = memberDesign(group, { name: true }, { name: 'Noor' }); assert.equal(member.items.name.text, 'Noor'); assert.equal(member.items.chestL.text, 'N')
})

test('a customer starts with a plain jacket and a group still has a place for its names', () => {
  for (const l of LOOKS) { const d = blank(l); assert.equal(d.body, l.body); assert.deepEqual(d.items, {}); assert.deepEqual(finish(d).items, {}) }
  const g = finish(blank(LOOKS[0]), true); assert.equal(g.items.name.text, ''); assert.equal(memberDesign(g, { name: true }, { name: 'سارة' }).items.name.text, 'سارة')
})

test('texts are added clear of each other, move anywhere and stay readable', () => {
  let d = { ...blank(LOOKS[0]), items: { back: { kind: 'image', src: 'x', size: 27, dx: 0, dy: 3.6, rot: 0 } } }
  const a = newText(d); assert.equal(a.item.text, ''); d = { ...d, items: { ...d.items, [a.id]: a.item } }; assert.equal(newText(d).id, a.id, 'an empty text is used again'); assert.ok(!finish(d).items[a.id])
  d.items[a.id] = { ...a.item, text: 'SARA' }; const b = newText(d); assert.notEqual(b.id, a.id); assert.ok(Math.abs(b.item.dy - a.item.dy) > 6)
  d = restyle({ ...d, ...colours(PRESETS[3]) }); assert.ok(contrast(d.items[a.id].main, d.body) > 2.6)
  const to = partAt(zone(a.id).free, 'sleeve+', 0).id, moved = placeText(d, a.id, to); assert.ok(!moved.items[a.id]); assert.equal(moved.items[to].text, 'SARA'); assert.ok(moved.items[to].size <= zone(to).max); assert.ok(contrast(moved.items[to].main, d.sleeves) > 2.6)
  const g = finish(d, true); assert.ok(Math.abs(g.items.name.dy - g.items[a.id].dy) > 6, 'names do not land on a text')
  let full = blank(LOOKS[0]); for (let i = 0; i < 4; i++) { const n = newText(full); full = { ...full, items: { ...full.items, [n.id]: { ...n.item, text: 'A' } } } } assert.equal(newText(full), null)
  assert.equal(partAt(1, 'front', -3).part, 'R'); assert.equal(partAt(1, 'front', 3).part, 'L'); assert.equal(new Set(FREE_ZONES.map(z => z.id)).size, 20)
})

test('every colour set has its picture', () => { for (const p of PRESETS) assert.ok(readFileSync(new URL(presetPicture(p))).length > 2000, p.en) })
