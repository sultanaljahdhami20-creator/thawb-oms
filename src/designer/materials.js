import * as THREE from 'three'

// Small seamless height tiles drawn once at start-up.
function tile(size, draw) {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = c.getContext('2d')
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  draw(g, size, rnd, (x, y, r, f) => { for (const a of [-size, 0, size]) for (const b of [-size, 0, size]) if (x + a > -r && x + a < size + r && y + b > -r && y + b < size + r) f(x + a, y + b) })
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t
}
export const tiles = {
  // brushed cotton: a twill under short loose fibres
  cotton: tile(512, (g, s, rnd, wrap) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 420; i++) { const r = 20 + rnd() * 50, v = rnd() < .5 ? '0,0,0' : '255,255,255'; wrap(rnd() * s, rnd() * s, r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${v},.07)`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r) }) }
    g.lineWidth = 1.3
    for (let i = 0; i < 9000; i++) { const a = rnd() * 6.3, l = 7 + rnd() * 16, v = rnd() < .5 ? 20 : 240; g.strokeStyle = `rgba(${v},${v},${v},${.18 + rnd() * .3})`; wrap(rnd() * s, rnd() * s, 26, (x, y) => { const bx = (rnd() - .5) * 8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + bx, y + Math.sin(a) * l * .5 - bx, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke() }) }
  }),
  // chenille: packed yarn loops
  chenille: tile(256, (g, s, rnd, wrap) => {
    g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 620; i++) { const r = 9 + rnd() * 7, top = 130 + rnd() * 125; wrap(rnd() * s, rnd() * s, r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${top},${top},${top},.95)`); q.addColorStop(.55, `rgba(${top * .8},${top * .8},${top * .8},.75)`); q.addColorStop(1, 'rgba(25,25,25,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r) }) }
  }),
  // embroidery: parallel threads with staggered ends
  thread: tile(256, (g, s, rnd) => {
    g.fillStyle = '#303030'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 16; i++) { const y = i * 16 + 8, off = (i * 37) % 64, v = 205 + rnd() * 50; for (let x = -128; x < s + 64; x += 64) { const q = g.createLinearGradient(0, y - 8, 0, y + 8); q.addColorStop(0, '#333'); q.addColorStop(.5, `rgb(${v},${v},${v})`); q.addColorStop(1, '#333'); g.fillStyle = q; g.beginPath(); g.roundRect(x + off, y - 7.5, 62, 15, 7); g.fill() } }
  }),
}

const BUMP = /* glsl */`
vec3 bumpNormal(vec3 pos, vec3 n, float h, float hx, float hy) {
  vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  return normalize(abs(det) * n - sign(det) * ((hx - h) * r1 + (hy - h) * r2));
}`
const patch = (shader, where, code) => { shader.fragmentShader = shader.fragmentShader.replace(where, code) }

// kind: 'cloth' (pattern pieces) or 'rib' (knitted bands with optional stripes)
export function jacketMaterial(kind, shared, { height = 6, ribs = 1 } = {}) {
  const u = { uCotton: { value: tiles.cotton }, uLining: shared.lining, uStripe: shared.stripe, uBands: shared.bands, uHeight: { value: height }, uRibs: { value: ribs } }
  const m = new THREE.MeshPhysicalMaterial({ roughness: .93, metalness: 0, sheen: kind === 'cloth' ? .55 : .3, sheenRoughness: .55, side: THREE.DoubleSide, envMapIntensity: .9 })
  m.customProgramCacheKey = () => 'jacket-' + kind
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 _seam; attribute float _ao; varying vec2 vCm, vSeam; varying float vAo;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vCm = uv; vSeam = _seam; vAo = _ao;')
    patch(s, '#include <common>', `#include <common>
      varying vec2 vCm, vSeam; varying float vAo; uniform sampler2D uCotton; uniform vec3 uLining, uStripe; uniform vec2 uBands[3]; uniform float uHeight, uRibs;
      ${BUMP}
      float aa(float w, float pitch) { return 1. - smoothstep(.25, .7, w / pitch); }
      ${kind === 'rib' ? `
      float cord(vec2 c) { return cos(c.x * 6.2832 / .46); }
      float relief(vec2 c, float a, float b) { return .00052 * a * sqrt(max(0., .5 + .5 * cord(c))) + .00007 * b * sin(c.y * 6.2832 / .17 + 1.6 * cord(c)); }` : `
      float stitch(vec2 s) { return smoothstep(.5, .36, abs(fract(s.y / .36) - .5)) * smoothstep(.055, .02, abs(s.x - .62)); }
      float relief(vec2 c, vec2 s, float k) {
        float seam = -.0011 * exp(-s.x * s.x / .012) + .00035 * exp(-pow(s.x - .33, 2.) / .03) - .0003 * exp(-pow(s.x - .62, 2.) / .012);
        return seam * step(-.2, s.x) + k * (.0005 * texture2D(uCotton, c / 8.).r + .0003 * texture2D(uCotton, c.yx / 3.1).r) + .0003 * stitch(s) * k;
      }`}`)
    patch(s, '#include <color_fragment>', kind === 'rib' ? `#include <color_fragment>
      float w = length(fwidth(vCm)); float groove = mix(.72, smoothstep(-1., .35, cord(vCm)), aa(w, .46));
      float band = 0., yy = vCm.y / uHeight + .004 * cord(vCm) * aa(w, .46);
      for (int i = 0; i < 3; i++) band = max(band, smoothstep(uBands[i].y * .5 + .008, uBands[i].y * .5 - .008, abs(yy - uBands[i].x)) * step(.001, uBands[i].y));
      diffuseColor.rgb = mix(diffuseColor.rgb, uStripe, band) * mix(.5, 1.06, groove);` : `#include <color_fragment>
      float w = length(fwidth(vCm)), fiber = .6 * texture2D(uCotton, vCm / 8.).r + .4 * texture2D(uCotton, vCm.yx / 3.1).r - .5;
      vec3 base = diffuseColor.rgb;
      diffuseColor.rgb *= 1. + .62 * fiber;
      diffuseColor.rgb *= 1. - .45 * exp(-vSeam.x * vSeam.x / .01) * step(-.2, vSeam.x);
      float lum = dot(base, vec3(.3, .6, .1));
      diffuseColor.rgb = mix(diffuseColor.rgb, lum > .25 ? base * .7 : base * 1.5 + .05, stitch(vSeam) * .75 * aa(w, .5));
      if (!gl_FrontFacing) diffuseColor.rgb = uLining * (1. + .25 * fiber);`)
    patch(s, '#include <normal_fragment_maps>', kind === 'rib' ? `#include <normal_fragment_maps>
      { float a = aa(w, .46), b = aa(w, .17); vec3 p = -vViewPosition; normal = bumpNormal(p, normal, relief(vCm, a, b), relief(vCm + dFdx(vCm), a, b), relief(vCm + dFdy(vCm), a, b)); }` : `#include <normal_fragment_maps>
      if (gl_FrontFacing) { float k = aa(w, .3); vec3 p = -vViewPosition; normal = bumpNormal(p, normal, relief(vCm, vSeam, k), relief(vCm + dFdx(vCm), vSeam + dFdx(vSeam), k), relief(vCm + dFdy(vCm), vSeam + dFdy(vSeam), k)); }`)
    patch(s, '#include <aomap_fragment>', `#include <aomap_fragment>
      float occ = ${kind === 'rib' ? 'vAo' : 'gl_FrontFacing ? vAo : .75'};
      reflectedLight.indirectDiffuse *= mix(.12, 1., occ * occ * (1.5 - .5 * occ)); reflectedLight.directDiffuse *= mix(.62, 1., occ); reflectedLight.indirectSpecular *= occ;`)
  }
  return m
}

// A patch is a stack of thin shells. Each shell keeps only the pixels whose pile is that tall,
// so the relief texture becomes a real raised shape with sides, seen from any angle.
export const LAYERS = 14
export function patchMaterial() {
  const u = { uColor: { value: null }, uRelief: { value: null }, uPile: { value: null }, uCm: { value: new THREE.Vector2(1, 1) }, uThick: { value: .004 }, uChenille: { value: 1 }, uVary: { value: 1 }, uGlow: { value: 0 } }
  const m = new THREE.MeshPhysicalMaterial({ roughness: .8, sheen: .35, sheenRoughness: .5, envMapIntensity: .95 }); m.userData.u = u
  m.customProgramCacheKey = () => 'patch'
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float layer; varying vec2 vU; varying float vLayer; uniform float uThick;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vLayer = layer; transformed += normal * layer * uThick;')
    patch(s, '#include <common>', `#include <common>
      varying vec2 vU; varying float vLayer; uniform sampler2D uColor, uRelief, uPile; uniform vec2 uCm; uniform float uThick, uChenille, uVary, uGlow;
      ${BUMP}
      vec2 pileUv(vec2 uv, float ang) { vec2 c = uv * uCm; return uChenille > .5 ? c / 1.9 : vec2(c.x * cos(ang) + c.y * sin(ang), c.y * cos(ang) - c.x * sin(ang)) / vec2(1.5, .95); }
      float tall(vec2 uv, float ang, out float pile) {
        vec3 r = texture2D(uRelief, uv).rgb; pile = mix(.6, texture2D(uPile, pileUv(uv, ang)).r, r.b);
        return r.r * mix(1., uChenille > .5 ? .62 + .5 * pile : .86 + .18 * pile, r.b);
      }`)
    patch(s, '#include <color_fragment>', `
      vec3 art = texture2D(uColor, vU).rgb; float kind = texture2D(uRelief, vU).b, pile, skip;
      float ang = uVary > .5 ? .5 + 1.57 * step(.5, fract(dot(floor(art * 5.), vec3(.37, .61, .83)))) : .6;
      float h = tall(vU, ang, pile);
      if (h < vLayer + .03) discard;
      float depth = clamp((h - vLayer) * 1.6, 0., 1.);
      diffuseColor.rgb = art * (kind > .5 ? (uChenille > .5 ? .5 + .72 * pile : .66 + .42 * pile) : .92) * (1. - .45 * depth);
      diffuseColor.rgb += uGlow * .12;`)
    patch(s, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 p = -vViewPosition; vec2 dx = dFdx(vU), dy = dFdy(vU);
        vec2 lim = vec2(.5) ; float hx = tall(vU + dx, ang, skip), hy = tall(vU + dy, ang, skip);
        normal = bumpNormal(p, normal, h * uThick, clamp(hx, h - .25, h + .25) * uThick, clamp(hy, h - .25, h + .25) * uThick); }`)
  }
  return m
}

export function contactMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, uniforms: { uRelief: { value: null } },
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vU; uniform sampler2D uRelief; void main() { float a = texture2D(uRelief, vU).g; gl_FragColor = vec4(0., 0., 0., a * a * .5); }',
  })
}
