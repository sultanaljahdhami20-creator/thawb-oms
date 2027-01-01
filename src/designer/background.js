// Background removal for uploaded logos. Works on plain pixel data so it can be tested without a browser.
const lab = (r, g, b) => {
  const f = v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92 }, t = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + .1379
  r = f(r); g = f(g); b = f(b)
  const x = t((r * .4124 + g * .3576 + b * .1805) / .9505), y = t(r * .2126 + g * .7152 + b * .0722), z = t((r * .0193 + g * .1192 + b * .9505) / 1.089)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

export function hasTransparency(data) {
  let clear = 0; for (let i = 3; i < data.length; i += 4) if (data[i] < 40) clear++
  return clear > data.length / 4 * .01
}

const toLab = (d, n) => { const L = new Float32Array(3 * n); for (let i = 0; i < n; i++) L.set(lab(d[4 * i], d[4 * i + 1], d[4 * i + 2]), 3 * i); return L }

// The colours along the picture's border, most common first. Several of them cover two-tone and fake-checkerboard backgrounds.
function borderColours(L, w, h) {
  const border = [], keys = []
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1)
  for (const i of border) {
    const c = [L[3 * i], L[3 * i + 1], L[3 * i + 2]], k = keys.find(k => Math.hypot(k.c[0] - c[0], k.c[1] - c[1], k.c[2] - c[2]) < 9)
    if (k) { k.n++; for (let a = 0; a < 3; a++) k.c[a] += (c[a] - k.c[a]) / k.n } else keys.push({ c, n: 1 })
  }
  return { border, keys: keys.sort((a, b) => b.n - a.n) }
}

// A logo on a plain ground can be cut out safely; a busy photo is better left whole.
export function isPlainBackground({ width: w, height: h, data }) {
  const { border, keys } = borderColours(toLab(data, w * h), w, h)
  return keys.slice(0, 2).reduce((n, k) => n + k.n, 0) > border.length * .7
}

// Finds the colours around the border, then clears everything connected to the border that matches them.
// `inside` also clears enclosed areas of the same colour, such as the middle of an "O".
export function removeBackground(image, tolerance = 16, inside = true) {
  const { width: w, height: h, data: d } = image, n = w * h
  const L = toLab(d, n)
  const { border, keys } = borderColours(L, w, h)
  const bg = keys.filter((k, i) => i < 3 && k.n > border.length * .08)
  if (!bg.length) bg.push(keys[0])
  const dist = new Float32Array(n).fill(1e9)
  for (let i = 0; i < n; i++) for (const k of bg) dist[i] = Math.min(dist[i], Math.hypot(L[3 * i] - k.c[0], L[3 * i + 1] - k.c[1], L[3 * i + 2] - k.c[2]))
  const out = new Uint8Array(n), stack = []
  const flood = (seed) => {
    const area = []; if (out[seed] || dist[seed] >= tolerance) return area
    stack.push(seed); out[seed] = 1
    while (stack.length) {
      const i = stack.pop(), x = i % w; area.push(i)
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !out[j] && dist[j] < tolerance) { out[j] = 1; stack.push(j) }
    }
    return area
  }
  for (const i of border) flood(i)
  if (inside) for (let i = 0; i < n; i++) if (!out[i] && dist[i] < tolerance * .6) { const a = flood(i); if (a.length < n * .0006) for (const j of a) out[j] = 0 }
  // soften the cut and take the background's tint out of edge pixels
  const r = new Uint8ClampedArray(d)
  for (let i = 0; i < n; i++) {
    if (out[i]) { r[4 * i + 3] = 0; continue }
    const x = i % w, near = (x && out[i - 1]) || (x < w - 1 && out[i + 1]) || out[i - w] || out[i + w]
    if (near) {
      const a = Math.min(1, Math.max(.15, (dist[i] - tolerance * .5) / 45)); r[4 * i + 3] = d[4 * i + 3] * a
      const q = [x > 1 ? i - 2 : i, x < w - 2 ? i + 2 : i, i >= 2 * w ? i - 2 * w : i, i < n - 2 * w ? i + 2 * w : i].filter(j => !out[j]).sort((a, b) => dist[b] - dist[a])[0]
      if (q !== undefined && dist[q] > dist[i]) for (let c = 0; c < 3; c++) r[4 * i + c] = d[4 * q + c]
    }
  }
  return r
}
