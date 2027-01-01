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
// Movement shared by the cloth, the patches on it, the snaps and the shadow, so they never come apart.
// Everything is a function of the resting position: shoulders hold still, hem and cuffs move most.
export const motion = { uTime: { value: 0 }, uWind: { value: 1 }, uTwist: { value: 0 }, uFlare: { value: 0 }, uJolt: { value: 0 }, uJoltAt: { value: new THREE.Vector3() } }
const SWAY = /* glsl */`
uniform float uTime, uWind, uTwist, uFlare, uJolt; uniform vec3 uJoltAt;
float hang(vec3 p) { return 1. - smoothstep(.8, 1.42, p.y); }
float arm(vec3 p) { return smoothstep(.17, .33, abs(p.x)); }
vec3 turn(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
float twist(vec3 p) { float h = hang(p); return uTwist * h * (.55 + .75 * arm(p)); }
vec3 sway(vec3 p) {
  float h = hang(p), a = arm(p) * h, side = sign(p.x), t = uTime; vec3 q = p;
  q.z += uWind * (a * .017 * sin(t * 1.5 + side * .8) + (1. - arm(p)) * h * .005 * sin(t * 1.1));
  q.x += uWind * (a * .008 * sin(t * 1.15 + side) + h * .004 * sin(t * .8)) + side * a * uFlare;
  q.y += a * uFlare * .45;
  q.z *= 1. + uWind * .018 * sin(t * 1.3) * (1. - arm(p));
  vec3 d = p - uJoltAt; q -= normalize(vec3(p.x, .02, p.z + .0001)) * uJolt * .02 * exp(-dot(d, d) / .014);
  return turn(q, twist(p));
}`
const move = (s, before = '') => {
  Object.assign(s.uniforms, motion)
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SWAY)
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = turn(objectNormal, twist(position));')
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n ${before}\n transformed = sway(transformed);`)
}
export function shadowMaterial() { const m = new THREE.MeshDepthMaterial(); m.customProgramCacheKey = () => 'sway-depth'; m.onBeforeCompile = s => move(s); return m }
// Instances are placed first, then moved with the cloth under them.
export function riding(m) {
  m.customProgramCacheKey = () => 'riding'
  m.onBeforeCompile = s => { Object.assign(s.uniforms, motion); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SWAY).replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(sway((instanceMatrix * vec4(transformed, 1.)).xyz), 1.); gl_Position = projectionMatrix * mvPosition;') }
  return m
}

const patch = (shader, where, code) => { shader.fragmentShader = shader.fragmentShader.replace(where, code) }

// kind: 'cloth' (pattern pieces) or 'rib' (knitted bands with optional stripes)
export function jacketMaterial(kind, shared, { height = 6, ribs = 1 } = {}) {
  const u = { uCotton: { value: tiles.cotton }, uLining: shared.lining, uStripe: shared.stripe, uBands: shared.bands, uHeight: { value: height }, uRibs: { value: ribs }, uOld: { value: new THREE.Color() }, uStripeOld: shared.stripeOld, uFront: shared.front, uFrom: shared.from }
  const m = new THREE.MeshPhysicalMaterial({ roughness: .93, metalness: 0, sheen: kind === 'cloth' ? .55 : .3, sheenRoughness: .55, side: THREE.DoubleSide, envMapIntensity: .9 }); m.userData.u = u
  m.customProgramCacheKey = () => 'jacket-' + kind
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 _seam; attribute float _ao; varying vec2 vCm, vSeam; varying float vAo; varying vec3 vRest;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vCm = uv; vSeam = _seam; vAo = _ao; vRest = position;')
    move(s)
    patch(s, '#include <common>', `#include <common>
      varying vec2 vCm, vSeam; varying float vAo; varying vec3 vRest; uniform vec3 uOld, uStripeOld, uFrom; uniform float uFront; uniform sampler2D uCotton; uniform vec3 uLining, uStripe; uniform vec2 uBands[3]; uniform float uHeight, uRibs;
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
      float ahead = uFront - distance(vRest, uFrom), sw = smoothstep(-.012, .012, ahead);
      diffuseColor.rgb = mix(mix(uOld, diffuseColor.rgb, sw), mix(uStripeOld, uStripe, sw), band) * mix(.5, 1.06, groove) + .5 * exp(-ahead * ahead / .0009);` : `#include <color_fragment>
      float w = length(fwidth(vCm)), fiber = .6 * texture2D(uCotton, vCm / 8.).r + .4 * texture2D(uCotton, vCm.yx / 3.1).r - .5;
      float ahead = uFront - distance(vRest, uFrom) + .05 * fiber;
      diffuseColor.rgb = mix(uOld, diffuseColor.rgb, smoothstep(-.012, .012, ahead)) + .5 * exp(-ahead * ahead / .0009);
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
// How far a patch is from being sewn on: it drops in along its normal, spinning and shrinking to size.
export const newPose = () => ({ uCentre: { value: new THREE.Vector3() }, uAxis: { value: new THREE.Vector3(0, 0, 1) }, uLift: { value: 0 }, uScale: { value: 1 }, uTurn: { value: 0 } })
const POSE = 'uniform vec3 uCentre, uAxis; uniform float uLift, uScale, uTurn;'
const PLACE = 'vec3 rel = (transformed - uCentre) * uScale; rel = rel * cos(uTurn) + cross(uAxis, rel) * sin(uTurn) + uAxis * dot(uAxis, rel) * (1. - cos(uTurn)); transformed = uCentre + rel + uAxis * uLift;'
export function patchMaterial(pose) {
  const u = { uColor: { value: null }, uRelief: { value: null }, uPile: { value: null }, uCm: { value: new THREE.Vector2(1, 1) }, uThick: { value: .004 }, uChenille: { value: 1 }, uVary: { value: 1 }, uGlow: { value: 0 }, ...pose }
  const m = new THREE.MeshPhysicalMaterial({ roughness: .8, sheen: .35, sheenRoughness: .5, envMapIntensity: .95 }); m.userData.u = u
  m.customProgramCacheKey = () => 'patch'
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float layer; varying vec2 vU; varying float vLayer; uniform float uThick; ' + POSE)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vU = uv; vLayer = layer; transformed += normal * layer * uThick;')
    move(s, PLACE)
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

export function contactMaterial(pose) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, uniforms: { uRelief: { value: null }, ...pose, ...motion },
    vertexShader: `${SWAY} ${POSE} varying vec2 vU; void main() { vU = uv; vec3 transformed = position; ${PLACE.replace('+ uAxis * uLift', '')} gl_Position = projectionMatrix * modelViewMatrix * vec4(sway(transformed), 1.); }`,
    fragmentShader: 'varying vec2 vU; uniform sampler2D uRelief; uniform float uLift; void main() { float a = texture2D(uRelief, vU).g; gl_FragColor = vec4(0., 0., 0., a * a * .5 * max(0., 1. - uLift * 6.)); }',
  })
}
