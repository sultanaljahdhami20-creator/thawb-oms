import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { hasTransparency, removeBackground } from '../src/designer/background.js'
import { limit, zone } from '../src/designer/catalog.js'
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
