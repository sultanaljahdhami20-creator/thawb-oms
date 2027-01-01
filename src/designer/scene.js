import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import modelUrl from './assets/jacket.glb?url'
import model from './assets/jacket.json'
import markUrl from './assets/mark.png'
import { ALL_ZONES, RIBS, ZONES, color, limit, partAt, zone } from './catalog'
import { isFilled } from './order'
import { Surface } from './surface'
import { buildPatch, loadImage } from './patchArt'
import { contactMaterial, jacketMaterial, LAYERS, motion, newPose, patchMaterial, riding, shadowMaterial, tiles } from './materials'

const VIEWS = { // azimuth°, height, look-at, how much of the scene to fit (m)
  front: [0, .04, [0, 1.135, 0], 1], back: [180, .05, [0, 1.135, 0], 1], right: [-78, .04, [-.06, 1.13, .02], .96], left: [78, .04, [.06, 1.13, .02], .96], hero: [-24, .1, [0, 1.135, 0], 1.02],
  heroRight: [26, .08, [0, 1.135, 0], 1], heroBack: [205, .08, [0, 1.135, 0], 1],
}
const linear = hex => new THREE.Color(hex)
const artKey = i => JSON.stringify([i.kind, i.src?.length, i.src?.slice(-60), i.text, i.font, i.lib, i.main, i.detail, i.backing, i.finish, i.arch, i.cut, i.tolerance, i.inside, i.art, i.year])
const lookKey = i => [i.kind, i.art, i.src?.length, i.lib, i.kind === 'letter' ? i.text : ''].join()
const PARTS = { hem: 'rib', collar: 'rib', 'cuff+': 'rib', 'cuff-': 'rib', 'sleeve+': 'sleeves', 'sleeve-': 'sleeves' }

function studio() {
  const s = new THREE.Scene(); s.background = new THREE.Color(.62, .62, .64)
  const box = (x, y, z, w, h, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v * .98), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  box(-5, 4, 5, 4, 5, 5); box(6, 2, 2, 2, 6, 3); box(0, 7, 0, 7, 5, 3.4); box(-4, 2, -6, 4, 5, 3.4); box(5, 3, -5, 3, 5, 2.6); box(0, -5, 0, 12, 12, .3)
  return s
}

export async function createScene(host, { onPick, onPart, onMove, onProgress, onView }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.LinearToneMapping; renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const canvas = renderer.domElement; host.append(canvas)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, .1, 20)
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(studio(), .03).texture; scene.environmentIntensity = .5; pmrem.dispose()
  const lights = new THREE.Group() // follows the camera so every side is lit like a product photo
  const key = new THREE.DirectionalLight('#fff6ea', 2.35); key.position.set(-2.3, 2.1, 1.35); key.castShadow = true
  Object.assign(key.shadow.camera, { left: -.75, right: .75, top: .75, bottom: -.75, near: .5, far: 6 }); key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006; key.shadow.normalBias = .006; key.shadow.radius = 5
  const rim = new THREE.DirectionalLight('#dfe9ff', 1.5); rim.position.set(2.4, 1.4, -1.6)
  lights.add(key, rim, key.target, rim.target); lights.position.y = 1.12; scene.add(lights)

  const shared = { lining: { value: linear('#3a4560') }, stripe: { value: linear('#fff') }, bands: { value: [0, 0, 0].map(() => new THREE.Vector2()) }, stripeOld: { value: new THREE.Color() }, front: { value: 9 }, from: { value: new THREE.Vector3(0, 1.3, .12) } }
  const loader = new GLTFLoader()
  // A single-file build (--assetsInlineLimit) carries the model as a data URL, which strict pages refuse to fetch.
  const gltf = modelUrl.startsWith('data:') ? await loader.parseAsync(Uint8Array.from(atob(modelUrl.slice(modelUrl.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer, '') : await loader.loadAsync(modelUrl, e => onProgress?.(e.loaded, e.total))
  const mats = { body: jacketMaterial('cloth', shared), sleeves: jacketMaterial('cloth', shared), hem: jacketMaterial('rib', shared, { height: 6.5 }), cuff: jacketMaterial('rib', shared, { height: 7 }), collar: jacketMaterial('rib', shared, { height: 4.9 }) }
  const shade = shadowMaterial()
  const jacket = new THREE.Group(), surfaces = {}, panels = {}
  const meshes = []; gltf.scene.traverse(o => o.isMesh && meshes.push(o))
  // Names survive in the glTF mesh order written by tools/jacket-model/export.py
  const names = gltf.parser.json.meshes.map(m => m.name)
  for (const o of meshes) {
    const name = names[gltf.parser.associations.get(o)?.meshes ?? meshes.indexOf(o)], g = o.geometry
    const attr = n => g.attributes[n] || g.attributes[n.toUpperCase()]
    g.setAttribute('uv', attr('_cm')); g.setAttribute('_seam', attr('_seam')); g.setAttribute('_ao', attr('_ao'))
    const mat = name === 'hem' ? mats.hem : name.startsWith('cuff') ? mats.cuff : name === 'collar' ? mats.collar : name.startsWith('sleeve') ? mats.sleeves : mats.body
    const mesh = new THREE.Mesh(g, mat); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = shade; mesh.frustumCulled = false; jacket.add(mesh); panels[name] = mesh
    if (['front', 'back', 'sleeve+', 'sleeve-'].includes(name)) surfaces[name] = new Surface(g)
  }
  scene.add(jacket)

  // woven neck label
  const tag = Object.assign(document.createElement('canvas'), { width: 384, height: 205 }), tg = tag.getContext('2d')
  tg.fillStyle = '#e05e5c'; tg.fillRect(0, 0, 384, 205); const mk = await loadImage(markUrl); const tint = Object.assign(document.createElement('canvas'), { width: mk.width, height: mk.height }), ti = tint.getContext('2d')
  ti.drawImage(mk, 0, 0); ti.globalCompositeOperation = 'source-in'; ti.fillStyle = '#fff'; ti.fillRect(0, 0, 999, 999); tg.drawImage(tint, 28, 50, 102, 105)
  tg.fillStyle = '#fff'; tg.font = '900 52px "Alexandria Variable", Arial'; tg.fillText('THAWB', 148, 108); tg.font = '600 27px "Alexandria Variable", Arial'; tg.fillText('SENIORS', 150, 144)
  const tagMap = new THREE.CanvasTexture(tag); tagMap.colorSpace = THREE.SRGBColorSpace; tagMap.anisotropy = 8
  panels.label.material = new THREE.MeshStandardMaterial({ map: tagMap, roughness: .7, side: THREE.DoubleSide, envMapIntensity: .7 }); panels.label.castShadow = false

  // snaps: a coloured cap in a metal ring
  const cap = new THREE.LatheGeometry([[0, .0032], [.0028, .0031], [.0048, .0026], [.0058, .0018], [.0061, .001]].map(p => new THREE.Vector2(...p)), 36)
  const ring = new THREE.LatheGeometry([[.0058, .0012], [.0062, .0021], [.0068, .0022], [.0074, .0015], [.0076, 0]].map(p => new THREE.Vector2(...p)), 36)
  const capMat = riding(new THREE.MeshPhysicalMaterial({ roughness: .28, clearcoat: .8, clearcoatRoughness: .2, side: THREE.DoubleSide })), ringMat = riding(new THREE.MeshStandardMaterial({ color: '#d5d6d8', metalness: 1, roughness: .24, side: THREE.DoubleSide, envMapIntensity: 1.5 }))
  const caps = new THREE.InstancedMesh(cap, capMat, model.snaps.length), rings = new THREE.InstancedMesh(ring, ringMat, model.snaps.length)
  model.snaps.forEach((s, i) => {
    const n = new THREE.Vector3(...s.n), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), m = new THREE.Matrix4().compose(new THREE.Vector3(...s.p), q, new THREE.Vector3(1, 1, 1))
    caps.setMatrixAt(i, m); rings.setMatrixAt(i, m)
  })
  caps.frustumCulled = rings.frustumCulled = false; scene.add(caps, rings)

  const fc = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), fg = fc.getContext('2d'), gr = fg.createRadialGradient(128, 128, 0, 128, 128, 128)
  gr.addColorStop(0, 'rgba(40,36,30,.34)'); gr.addColorStop(.45, 'rgba(40,36,30,.15)'); gr.addColorStop(1, 'rgba(40,36,30,0)'); fg.fillStyle = gr; fg.fillRect(0, 0, 256, 256)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.35, .8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fc), transparent: true, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = .66; scene.add(floor)

  // --- camera -------------------------------------------------------------
  const controls = new OrbitControls(camera, canvas); Object.assign(controls, { enableDamping: true, dampingFactor: .07, enablePan: false, minPolarAngle: .75, maxPolarAngle: 1.85, rotateSpeed: .8 })
  let fly = null, until = 0, frame = 0, width = 1, height = 1
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const wake = (ms = 400) => { until = Math.max(until, performance.now() + ms) }
  const distance = fit => { const t = Math.tan(camera.fov * Math.PI / 360); const clear = height > 200 ? height / (height - 66) : 1 // room for the view buttons under the jacket
    return Math.max(.94 * fit * clear / (2 * t), 1.07 * fit / (2 * t * camera.aspect)) + .12 }
  const placeAt = ([az, up, look, fit]) => { const a = az * Math.PI / 180, d = distance(fit); return { a, p: Math.PI / 2 - up, d, t: new THREE.Vector3(...look) } }
  const spot = new THREE.Spherical()
  const put = ({ a, p, d, t }) => { controls.target.copy(t); camera.position.setFromSpherical(spot.set(d, p, a)).add(t); camera.lookAt(t); controls.maxDistance = distance(1.02) * 1.15; controls.minDistance = .55 }
  const now = () => { spot.setFromVector3(camera.position.clone().sub(controls.target)); return { a: spot.theta, p: spot.phi, d: spot.radius, t: controls.target.clone() } }
  const go = (to, ms = 900) => {
    const from = now(); to.a = from.a + Math.atan2(Math.sin(to.a - from.a), Math.cos(to.a - from.a))
    if (calm) { put(to); wake(); return }
    fly = { from, to, start: performance.now(), ms }; wake(ms + 300)
  }
  let current = ['hero']
  function view(name, zoneId, item) { current = [name, zoneId, item]; showing = false; seen = performance.now(); onView?.(name); go(aimAt(name, zoneId, item)) }
  function aimAt(name, zoneId, item) {
    const to = placeAt(VIEWS[name])
    if (zoneId) { const s = spotOf(zoneId, item); to.t.lerp(s.p, .62); to.d = distance(zone(zoneId).panel === 'back' ? .78 : .56); to.a = zone(zoneId).panel === 'front' ? Math.atan2(s.n.x, s.n.z) * .7 : to.a }
    return to
  }
  const spots = {}
  function spotOf(id, item) {
    const z = zone(id), k = item ? null : spots[id]; if (k) return k
    const p = [], n = []; surfaces[z.panel].at(z.at[0] + (item?.dx || 0), z.at[1] + (item?.dy || 0), p, n); const r = { p: new THREE.Vector3(...p), n: new THREE.Vector3(...n) }
    return item ? r : (spots[id] = r)
  }

  // --- patches ------------------------------------------------------------
  const patches = new Map(), leaving = [], layer = new THREE.InstancedBufferAttribute(Float32Array.from({ length: LAYERS }, (_, i) => i / LAYERS), 1)
  let selected = null, disposed = false
  function shape(entry) {
    const { item, art, id } = entry, z = zone(id); if (!art) return
    const s = surfaces[z.panel].sheet(z.at[0] + item.dx, z.at[1] + item.dy, art.w * item.size / entry.built, art.h * item.size / entry.built, item.rot * Math.PI / 180)
    const g = new THREE.InstancedBufferGeometry(); g.instanceCount = LAYERS
    for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(s[k], n))
    g.setIndex(new THREE.BufferAttribute(s.index, 1)); g.setAttribute('layer', layer); g.computeBoundingSphere()
    const flat = new THREE.BufferGeometry(); flat.attributes = { position: g.attributes.position, normal: g.attributes.normal, uv: g.attributes.uv }; flat.index = g.index; flat.boundingSphere = g.boundingSphere
    entry.mesh.geometry.dispose(); entry.under.geometry.dispose(); entry.mesh.geometry = g; entry.under.geometry = flat
    const at = spotOf(id, item); entry.pose.uCentre.value.copy(at.p); entry.pose.uAxis.value.copy(at.n); wake()
  }
  function bin(e) { scene.remove(e.mesh, e.under); e.mesh.geometry.dispose(); e.under.geometry.dispose(); e.mesh.material.dispose(); e.under.material.dispose(); e.maps?.forEach(t => t.dispose()); wake() }
  function drop(id) {
    const e = patches.get(id); if (!e) return; e.token++; patches.delete(id)
    if (calm || disposed || !e.art || !e.mesh.visible) { bin(e); return }
    e.out = performance.now(); leaving.push(e); wake(600)
  }
  const enter = (e, delay = 0) => { if (!calm) { e.start = performance.now() + delay; e.landed = false; wake(delay + 1400) } }
  const ease = k => 1 - (1 - k) ** 3
  // Where each patch is on its way to the cloth. Returns true while anything is still moving.
  function pose(t) {
    let busy = false
    for (const e of patches.values()) {
      if (!e.start || !e.art) continue
      const k = (t - e.start) / 430, u = e.pose; busy = true; e.mesh.visible = e.under.visible = k >= 0; if (k < 0) continue
      if (k < 1) { u.uLift.value = .3 * (1 - k * k); u.uScale.value = 1 + .7 * (1 - k); u.uTurn.value = .7 * (1 - k); continue }
      if (!e.landed) { e.landed = true; poke(e.pose.uCentre.value, 1); burst(e) }
      const s = (k - 1) * .43; u.uLift.value = u.uTurn.value = 0; u.uScale.value = 1 - .16 * Math.exp(-8 * s) * Math.cos(26 * s); if (s > .6) { u.uScale.value = 1; e.start = 0 }
    }
    for (let i = leaving.length; i--;) { const e = leaving[i], k = (t - e.out) / 380; busy = true; if (k >= 1) { leaving.splice(i, 1); bin(e); continue } e.pose.uLift.value = .25 * k * k; e.pose.uScale.value = 1 - k; e.pose.uTurn.value = -k }
    return busy
  }
  async function paint(entry) {
    const token = ++entry.token, item = entry.item, art = await buildPatch(item).catch(() => null)
    if (disposed || token !== entry.token) return
    entry.built = item.size
    if (!art) { entry.mesh.visible = entry.under.visible = false; entry.art = null; wake(); return }
    const c = new THREE.CanvasTexture(art.color), r = new THREE.CanvasTexture(art.relief); c.colorSpace = THREE.SRGBColorSpace; c.anisotropy = r.anisotropy = 8
    const u = entry.mesh.material.userData.u; u.uColor.value = c; u.uRelief.value = entry.under.material.uniforms.uRelief.value = r
    const soft = item.finish === 'chenille'; u.uChenille.value = soft ? 1 : 0; u.uPile.value = soft ? tiles.chenille : tiles.thread; u.uCm.value.set(art.w, art.h); u.uVary.value = item.kind === 'image' || item.kind === 'back' ? 0 : 1
    u.uThick.value = (soft ? .0052 : .0026) * (item.backing ? 1.15 : 1) * (item.size > 15 ? 1.15 : 1); const photo = item.kind === 'image' || (item.kind === 'back' && item.art !== 'mono') // pictures keep their own colours: less shine over them
    entry.mesh.material.sheen = photo ? 0 : soft ? .4 : .15; entry.mesh.material.roughness = photo ? .95 : soft ? .9 : .5; entry.mesh.material.specularIntensity = photo ? .15 : 1; entry.mesh.material.envMapIntensity = photo ? .72 : .95
    entry.maps?.forEach(t => t.dispose()); entry.maps = [c, r]; entry.art = { w: art.w, h: art.h, real: art.real }; entry.mesh.visible = entry.under.visible = !(entry.start > performance.now()); shape(entry)
  }
  // opts.show: replace the whole look with the patches landing one after another. opts.from: where the new colour starts.
  let dressed = false
  function paintCloth(next, from) {
    const was = {}, to = { body: color(next.body).hex, sleeves: color(next.sleeves).hex, hem: color(next.rib).hex, cuff: color(next.rib).hex, collar: color(next.rib).hex }
    const stripe = color(next.stripe).hex; let fresh = '#' + shared.stripe.value.getHexString() !== stripe
    for (const k in to) { was[k] = '#' + mats[k].color.getHexString(); if (was[k] !== to[k]) fresh = true }
    capMat.color.set(color(next.snaps).hex)
    const bands = (RIBS.find(r => r.id === next.ribStyle) || RIBS[0]).bands; shared.bands.value.forEach((v, i) => v.set(...(bands[i] || [0, 0])))
    if (!fresh) return
    for (const k in to) { const m = mats[k]; m.userData.u.uOld.value.copy(m.color); m.color.set(to[k]); m.sheenColor.copy(m.color).lerp(new THREE.Color('#fff'), .16) }
    shared.stripeOld.value.copy(shared.stripe.value); shared.stripe.value.set(stripe)
    if (calm || !dressed) { shared.front.value = 9; return }
    if (from) shared.from.value.copy(from); else shared.from.value.set(0, 1.3, .12)
    shared.front.value = .02; sweep = performance.now(); wake(1300)
  }
  let sweep = 0
  function update(next, { show = false, from } = {}) {
    paintCloth(next, from); const jobs = []; let order = 0
    for (const z of ALL_ZONES) {
      const item = next.items[z.id], empty = !isFilled(item)
      if (empty || (show && patches.has(z.id))) drop(z.id)
      if (empty) continue
      let e = patches.get(z.id); const fresh = !e
      if (!e) {
        const p = newPose()
        e = { id: z.id, token: 0, pose: p, mesh: new THREE.Mesh(new THREE.BufferGeometry(), patchMaterial(p)), under: new THREE.Mesh(new THREE.BufferGeometry(), contactMaterial(p)) }
        e.mesh.receiveShadow = true; e.mesh.frustumCulled = e.under.frustumCulled = false; e.mesh.userData.zone = z.id; e.under.renderOrder = 1; e.mesh.visible = e.under.visible = false; scene.add(e.under, e.mesh); patches.set(z.id, e)
      }
      const old = e.item, moved = !old || old.dx !== item.dx || old.dy !== item.dy || old.rot !== item.rot || old.size !== item.size, k = artKey(item), resized = old && old.size !== item.size; e.item = item
      const arrive = dressed && (fresh || lookKey(old) !== lookKey(item))
      if (k !== e.key) { e.key = k; const wait = show ? 650 + 130 * order++ : 0; jobs.push(paint(e).then(() => { if (arrive) enter(e, wait) })); if (arrive && wait) e.start = performance.now() + 1e6 }
      else if (moved) { shape(e); if (resized) { clearTimeout(e.redo); jobs.push(new Promise(ok => { e.redo = setTimeout(() => paint(e).then(ok), 260) })) } }
    }
    dressed = true; wake(); return Promise.all(jobs)
  }
  function select(id) { // a short flash shows which patch is now being edited
    const glow = (i, v) => { const e = patches.get(i); if (e) { e.mesh.material.userData.u.uGlow.value = v; wake() } }
    if (selected && selected !== id) glow(selected, 0)
    selected = id; if (id) { glow(id, 1); setTimeout(() => glow(id, 0), 450) }
  }

  // --- life: cloth that lags behind a turn, ripples when touched, and thread that flies off a new patch ---
  const spring = { twist: 0, tv: 0, flare: 0, fv: 0, jolt: 0, jv: 0, az: null }
  function poke(at, force = .8) { if (calm) return; motion.uJoltAt.value.copy(at); spring.jv += 16 * force; wake(1200) }
  const BITS = 220, bitGeo = new THREE.CapsuleGeometry(.0011, .012, 2, 5), bits = new THREE.InstancedMesh(bitGeo, new THREE.MeshStandardMaterial({ roughness: .6 }), BITS), pool = [], dummy = new THREE.Object3D()
  bits.frustumCulled = false; bits.visible = false; bits.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BITS * 3), 3); scene.add(bits)
  const rand = (a = 1) => (Math.random() - .5) * 2 * a
  function toss(p, v, hex, life, scale = 1) { if (pool.length < BITS) pool.push({ p, v, c: new THREE.Color(hex), r: [rand(3), rand(3), rand(3)], w: [rand(14), rand(14), rand(14)], life, age: 0, scale }) }
  const inks = i => [color(i.main || 'coral').hex, color(i.backing || i.detail || 'cream').hex, '#e05e5c', '#ffffff']
  function burst({ pose: q, item }) {
    const c = q.uCentre.value, n = q.uAxis.value, ink = inks(item)
    for (let i = 0; i < 9; i++) toss(c.clone().add(new THREE.Vector3(rand(.03), rand(.03), rand(.03))), n.clone().multiplyScalar(.35 + Math.random() * .4).add(new THREE.Vector3(rand(.4), .25 + Math.random() * .45, rand(.4))), ink[i % ink.length], .9)
  }
  function celebrate() {
    if (calm) return; const ink = ['#e05e5c', '#ffffff', '#202f4d', '#d39a2c', '#8fb6da']
    for (let i = 0; i < BITS; i++) toss(new THREE.Vector3(rand(.55), 1.75 + Math.random() * .7, rand(.4)), new THREE.Vector3(rand(.15), -.1, rand(.15)), ink[i % ink.length], 3.4, 1.7); wake(3600)
  }
  function animateBits(dt) {
    bits.visible = pool.length > 0; if (!pool.length) return false
    for (let i = pool.length; i--;) { const b = pool[i]; b.age += dt; if (b.age > b.life) { pool.splice(i, 1); continue } b.v.y -= (b.scale > 1 ? .55 : 1.5) * dt; b.v.multiplyScalar(1 - 1.1 * dt); b.p.addScaledVector(b.v, dt); for (let k = 0; k < 3; k++) b.r[k] += b.w[k] * dt }
    pool.forEach((b, i) => { dummy.position.copy(b.p); dummy.rotation.set(...b.r); dummy.scale.setScalar(b.scale * Math.min(1, (b.life - b.age) * 4)); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix); bits.setColorAt(i, b.c) })
    bits.count = pool.length; bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = true; return true
  }
  function live(t, dt) {
    const S = spring, az = spot.setFromVector3(camera.position.clone().sub(controls.target)).theta, turn = S.az === null ? 0 : Math.atan2(Math.sin(az - S.az), Math.cos(az - S.az)) / dt; S.az = az
    for (let i = 0; i < 2; i++) { const h = dt / 2 // two small steps keep the springs stable on slow phones
      S.tv += ((Math.max(-.42, Math.min(.42, turn * .075)) - S.twist) * 120 - S.tv * 9) * h; S.twist += S.tv * h
      S.fv += ((Math.min(.045, Math.abs(turn) * .008) - S.flare) * 90 - S.fv * 10) * h; S.flare += S.fv * h
      S.jv += (-S.jolt * 420 - S.jv * 11) * h; S.jolt += S.jv * h }
    motion.uTime.value = calm ? 0 : t / 1000; motion.uTwist.value = calm ? 0 : S.twist; motion.uFlare.value = calm ? 0 : S.flare; motion.uJolt.value = S.jolt
    const still = selected || drag ? .25 : 1; motion.uWind.value += ((calm || weak ? 0 : still) - motion.uWind.value) * Math.min(1, dt * 3)
    if (sweep) { const k = (t - sweep) / 950; shared.front.value = k >= 1 ? 9 : .02 + .8 * k; if (k >= 1) sweep = 0 }
    return Math.abs(S.tv) + Math.abs(S.fv) + Math.abs(S.jv) > .02 || sweep > 0
  }

  // --- pointer: tap a patch to choose it, drag it to move it -----------------
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(); let drag = null, press = null
  const aim = e => { const r = canvas.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(pt, camera) }
  const hitPatch = () => { const all = [...patches.values()].filter(e => e.mesh.visible).map(e => e.under), h = ray.intersectObjects(all, false)[0]; if (!h) return null
    const j = ray.intersectObject(jacket, true)[0]; if (j && j.distance < h.distance - .02) return null; return [...patches.values()].find(e => e.under === h.object) }
  const onDown = e => {
    seen = performance.now(); touches.set(e.pointerId, [e.clientX, e.clientY])
    if (!e.isPrimary) { // a second finger on the chosen patch resizes and turns it
      if (drag && touches.size === 2) { const [a, b] = [...touches.values()]; drag.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), size: drag.e.item.size, rot: drag.e.item.rot } }
      return
    }
    fly = null; showing = false; aim(e); const p = hitPatch(); press = { x: e.clientX, y: e.clientY, id: p?.id }
    if (p && p.id === selected) { // only the chosen patch moves; anything else turns the jacket
      const z = zone(p.id), h = ray.intersectObject(panels[z.panel], false)[0]; if (!h) return
      drag = { e: p, from: p.id, u: h.uv.x - z.at[0] - p.item.dx, v: h.uv.y - z.at[1] - p.item.dy }; controls.enabled = false; canvas.setPointerCapture(e.pointerId)
    }
  }
  const fit = (id, size, rot) => { rot = Math.round(((rot + 540) % 360) - 180); return { size: Math.round(Math.min(zone(id).max, Math.max(zone(id).text ? 12 : 4, size)) * 2) / 2, rot: Math.abs(rot) < 5 ? 0 : rot } }
  const span = e => { const k = e.item.size / e.built, a = e.item.rot * Math.PI / 180, [w, h] = (e.art?.real || [0, 0]).map(v => v * k), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [w * c + h * s, w * s + h * c] }
  const tell = (e, from = e.id) => { e.item = { ...e.item, ...limit(zone(e.id), e.item.dx, e.item.dy, ...span(e)) }; shape(e); report(e, from) }
  const report = (e, from) => onMove?.(e.id, { dx: e.item.dx, dy: e.item.dy, size: e.item.size, rot: e.item.rot }, from)
  // A text follows the finger onto any part of the jacket; other patches stay on theirs.
  function carry(e, z) { const was = zone(e.id); patches.delete(e.id); e.id = selected = z.id; patches.set(z.id, e); e.mesh.userData.zone = z.id; if (was.panel !== z.panel) { drag.u = drag.v = 0; e.item = { ...e.item, size: Math.min(z.max, e.item.size * z.size / was.size) } } }
  const onDrag = e => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY])
    if (drag?.pinch) {
      if (touches.size < 2) return
      const [a, b] = [...touches.values()], p = drag.pinch; drag.e.item = { ...drag.e.item, ...fit(drag.e.id, p.size * Math.hypot(a[0] - b[0], a[1] - b[1]) / p.d, p.rot - (Math.atan2(b[1] - a[1], b[0] - a[0]) - p.a) * 180 / Math.PI) }; shape(drag.e); return
    }
    if (!drag) { if (e.pointerType === 'mouse' && !e.buttons) { aim(e); const p = hitPatch(); canvas.style.cursor = p ? (p.id === selected ? 'move' : 'pointer') : 'grab' } return }
    aim(e); let z = zone(drag.e.id); const h = z.free ? ray.intersectObjects(Object.keys(surfaces).map(n => panels[n]), false)[0] : ray.intersectObject(panels[z.panel], false)[0]; if (!h) return
    if (z.free) { const to = partAt(z.free, h.object.name, h.uv.x - (h.object.name === z.panel ? drag.u : 0)); if (to && to !== z) { carry(drag.e, to); z = to } }
    drag.e.item = { ...drag.e.item, ...limit(z, h.uv.x - drag.u - z.at[0], h.uv.y - drag.v - z.at[1], ...span(drag.e)) }; shape(drag.e)
  }
  const onUp = e => {
    touches.delete(e.pointerId); if (!e.isPrimary && !drag?.pinch) return
    controls.enabled = true
    const still = press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 7
    if (drag) { const d = drag; drag = null; if (!still || d.pinch) tell(d.e, d.from) }
    else if (still) {
      aim(e); const h = ray.intersectObject(jacket, true)[0]; if (h) poke(h.point)
      if (press.id) onPick?.(press.id); else if (h) onPart?.(PARTS[h.object.name] || 'body', h.point.clone())
    }
    press = null
  }
  const touches = new Map()
  canvas.addEventListener('pointerdown', onDown, true); canvas.addEventListener('pointermove', onDrag); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); drag = press = null; controls.enabled = true })
  // A sticker let go over the jacket lands right there: the nearest position, shifted to the finger.
  function target(x, y, taken = []) {
    const r = canvas.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null
    aim({ clientX: x, clientY: y }); const h = ray.intersectObjects(['front', 'back', 'sleeve+', 'sleeve-', 'placket'].map(n => panels[n]), false)[0]; if (!h || h.object.name === 'placket') return null
    const near = ZONES.filter(z => z.panel === h.object.name).map(z => ({ id: z.id, d: Math.hypot(z.at[0] - h.uv.x, z.at[1] - h.uv.y), z })).sort((a, b) => taken.includes(a.id) - taken.includes(b.id) || a.d - b.d)[0]
    return { id: near.id, ...limit(near.z, h.uv.x - near.z.at[0], h.uv.y - near.z.at[1]) }
  }
  // The ring around the chosen patch: its corner handle resizes and turns.
  let ringEl = null
  function grip(e) {
    const p = patches.get(selected); if (!p?.art) return; e.preventDefault(); seen = performance.now()
    const r = canvas.getBoundingClientRect(), c = screen(p.pose.uCentre.value), cx = r.left + c[0], cy = r.top + c[1], at = q => [Math.hypot(q.clientX - cx, q.clientY - cy), Math.atan2(q.clientY - cy, q.clientX - cx)], [d0, a0] = at(e), { size, rot } = p.item
    const moving = q => { const [d, a] = at(q); p.item = { ...p.item, ...fit(p.id, size * d / d0, rot - (a - a0) * 180 / Math.PI) }; shape(p); wake() }
    const end = () => { removeEventListener('pointermove', moving); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); tell(p) }
    addEventListener('pointermove', moving); addEventListener('pointerup', end); addEventListener('pointercancel', end)
  }
  canvas.style.touchAction = 'none'; canvas.style.cursor = 'grab'

  // --- empty-position markers, drawn by React and placed here ------------------
  let dots = []; const v = new THREE.Vector3(), eye = new THREE.Vector3()
  const screen = q => { const o = q.clone().project(camera); return [(o.x + 1) / 2 * width, (1 - o.y) / 2 * height] }
  function pin() {
    if (ringEl) {
      const p = patches.get(selected), on = p?.art && !p.start && eye.copy(camera.position).sub(p.pose.uCentre.value).normalize().dot(p.pose.uAxis.value) > .25; ringEl.style.visibility = on ? '' : 'hidden'
      if (on) { const k = p.item.size / p.built, c = screen(p.pose.uCentre.value), px = height / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(p.pose.uCentre.value)) / 100
        ringEl.style.width = Math.max(74, p.art.real[0] * k * px + 24) + 'px'; ringEl.style.height = Math.max(56, p.art.real[1] * k * px + 24) + 'px'; ringEl.style.transform = `translate(${c[0].toFixed(1)}px,${c[1].toFixed(1)}px) translate(-50%,-50%) rotate(${-p.item.rot}deg)` }
    }
    for (const { id, el } of dots) {
      const s = spotOf(id); v.copy(s.p).addScaledVector(s.n, .006); eye.copy(camera.position).sub(v).normalize(); const facing = eye.dot(s.n); v.project(camera)
      el.style.transform = `translate(${((v.x + 1) / 2 * width).toFixed(1)}px,${((1 - v.y) / 2 * height).toFixed(1)}px) translate(-50%,-50%)`; const on = facing > .35; el.style.opacity = on ? 1 : 0; el.style.pointerEvents = on ? '' : 'none'; el.tabIndex = on ? 0 : -1
    }
  }

  function draw() { lights.rotation.y = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z); renderer.render(scene, camera) }
  // Phones that cannot keep up get a smaller picture first, then a still jacket.
  let last = 0, slow = 0, count = 0, weak = false, held = false, seen = performance.now(), showing = false
  function pace(ms) {
    if (ms > 400) return; slow += ms; if (++count < 40) return
    const mean = slow / count, ratio = renderer.getPixelRatio(); slow = count = 0
    if (mean > 27 && ratio > 1) { renderer.setPixelRatio(Math.max(1, ratio * .75)); renderer.setSize(width, height) } else if (mean > 70) weak = true
  }
  function tick(t) {
    frame = requestAnimationFrame(tick); const ms = t - last, dt = Math.min(.05, Math.max(.001, ms / 1000)); last = t; if (held) return
    const swing = k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2
    if (fly) { const k = Math.min(1, (t - fly.start) / fly.ms), e = fly.whirl ? swing(k) : ease(k), { from, to } = fly; put({ a: from.a + (to.a - from.a) * e, p: from.p + (to.p - from.p) * e, d: from.d + (to.d - from.d) * e, t: from.t.clone().lerp(to.t, e) }); if (k >= 1) fly = null }
    else if (showing && !press && !calm) { const n = now(); n.a += Math.sin(t / 2600) * .0016; put(n) }
    else if (controls.update()) wake(250)
    const posing = pose(t), moving = live(t, dt), flying = animateBits(dt), idle = !calm && !weak && !document.hidden && (showing || t - seen < 20000)
    if (!posing && !moving && !flying && !idle && t > until && !fly && !drag) return
    pace(ms); draw(); pin()
  }
  controls.addEventListener('start', () => { fly = null; showing = false; seen = performance.now(); wake(1200) }); controls.addEventListener('change', () => wake(250))
  function resize() { width = host.clientWidth; height = host.clientHeight; if (!width || !height) return; const d = camera.aspect; camera.aspect = width / height; camera.setViewOffset(width, height, 0, 24, width, height); renderer.setSize(width, height); if (Math.abs(d - camera.aspect) > .01) { const to = aimAt(...current); if (fly) fly.from.d = fly.to.d = to.d; else put(to) } draw(); pin(); wake() }
  const ro = new ResizeObserver(resize); ro.observe(host); resize(); put(placeAt(VIEWS.hero)); frame = requestAnimationFrame(tick)

  // One full turn that ends on the given side; the new look goes on while the jacket is turning.
  function whirl(name = 'hero', stay = false) {
    current = [name]; seen = performance.now(); onView?.(name); const to = placeAt(VIEWS[name]); showing = stay
    if (calm) { put(to); wake(); return }
    const from = now(), turn = Math.atan2(Math.sin(to.a - from.a), Math.cos(to.a - from.a)); to.a = from.a + turn + (turn > 0 ? 1 : -1) * Math.PI * (Math.abs(turn) > 2.4 ? 0 : 2)
    fly = { from, to, start: performance.now(), ms: 1700, whirl: true }; wake(2200)
  }
  // Still pictures for files and sharing, always with the jacket hanging straight.
  function snapshots(names, w = 900, h = 1000, background = null, type = 'image/jpeg') {
    const keep = { ...now(), ratio: renderer.getPixelRatio() }, m = { wind: motion.uWind.value, front: shared.front.value }; fly = null
    motion.uWind.value = motion.uTwist.value = motion.uFlare.value = motion.uJolt.value = 0; shared.front.value = 9; floor.visible = false; bits.visible = false
    for (const e of patches.values()) if (e.art) { e.start = 0; e.pose.uLift.value = e.pose.uTurn.value = 0; e.pose.uScale.value = 1; e.mesh.visible = e.under.visible = true }
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.clearViewOffset(); camera.aspect = w / h; camera.updateProjectionMatrix(); if (background) scene.background = new THREE.Color(background)
    const t = Math.tan(camera.fov * Math.PI / 360), shots = names.map(n => { const v = placeAt(VIEWS[n]); v.d = Math.max(.86 / (2 * t), 1 / (2 * t * camera.aspect)) + .12; controls.maxDistance = 9; controls.target.copy(v.t); camera.position.setFromSpherical(spot.set(v.d, v.p, v.a)).add(v.t); camera.lookAt(v.t); camera.updateMatrixWorld(); draw(); return canvas.toDataURL(type, .92) })
    scene.background = null; floor.visible = true; motion.uWind.value = m.wind; shared.front.value = m.front; renderer.setPixelRatio(keep.ratio); renderer.setSize(width, height); camera.aspect = width / height; camera.setViewOffset(width, height, 0, 24, width, height); put(keep); draw(); pin(); return shots
  }
  return {
    update, view, select, whirl, celebrate, poke, hold: on => { held = on; seen = performance.now() }, target, grip, snapshots, ring: el => { ringEl = el; wake() },
    sizes: () => Object.fromEntries([...patches].filter(([, e]) => e.art).map(([id, e]) => [id, e.art.real])), setDots: d => { dots = d; pin(); wake() },
    dispose() { disposed = true; cancelAnimationFrame(frame); ro.disconnect(); controls.dispose(); [...patches.values(), ...leaving].forEach(bin); patches.clear(); bitGeo.dispose(); shade.dispose(); renderer.dispose(); canvas.remove() },
  }
}
