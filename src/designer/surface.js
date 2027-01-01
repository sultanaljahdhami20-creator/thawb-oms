// Maps centimetres on a flat pattern piece to points on the draped jacket, so a
// patch keeps its true size and follows the folds of the cloth it is sewn to.
export class Surface {
  constructor(geometry) {
    this.uv = geometry.attributes.uv.array; this.p = geometry.attributes.position.array
    this.n = geometry.attributes.normal.array; this.f = geometry.index.array
    const { uv, f } = this; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9
    for (let i = 0; i < uv.length; i += 2) { x0 = Math.min(x0, uv[i]); x1 = Math.max(x1, uv[i]); y0 = Math.min(y0, uv[i + 1]); y1 = Math.max(y1, uv[i + 1]) }
    Object.assign(this, { x0, y0, x1, y1 })
    this.w = Math.ceil(x1 - x0) + 1; this.h = Math.ceil(y1 - y0) + 1
    this.cells = Array.from({ length: this.w * this.h }, () => [])
    for (let t = 0; t < f.length; t += 3) {
      const X = [0, 1, 2].map(k => uv[2 * f[t + k]]), Y = [0, 1, 2].map(k => uv[2 * f[t + k] + 1])
      for (let a = Math.floor(Math.min(...X) - x0); a <= Math.floor(Math.max(...X) - x0); a++)
        for (let b = Math.floor(Math.min(...Y) - y0); b <= Math.floor(Math.max(...Y) - y0); b++) this.cells[b * this.w + a]?.push(t)
    }
  }

  // Weights of the triangle holding (u, v). Off the panel, the nearest triangle is extended.
  find(u, v) {
    const { uv, f } = this, a0 = Math.floor(u - this.x0), b0 = Math.floor(v - this.y0)
    let best = null, score = -1e9
    for (let r = 0; r < 14; r++) {
      for (let b = b0 - r; b <= b0 + r; b++) for (let a = a0 - r; a <= a0 + r; a++) {
        if (r && Math.abs(a - a0) !== r && Math.abs(b - b0) !== r) continue
        if (a < 0 || b < 0 || a >= this.w || b >= this.h) continue
        for (const t of this.cells[b * this.w + a]) {
          const i = f[t], j = f[t + 1], k = f[t + 2], ax = uv[2 * i], ay = uv[2 * i + 1]
          const bx = uv[2 * j] - ax, by = uv[2 * j + 1] - ay, cx = uv[2 * k] - ax, cy = uv[2 * k + 1] - ay, px = u - ax, py = v - ay
          const d = bx * cy - cx * by, s = (px * cy - cx * py) / d, q = (bx * py - px * by) / d, m = Math.min(s, q, 1 - s - q)
          if (m >= -1e-6) return [i, j, k, 1 - s - q, s, q]
          if (m > score) { score = m; best = [i, j, k, 1 - s - q, s, q] }
        }
      }
      if (best && r > 0) return best
    }
    return best
  }

  at(u, v, p, n) {
    const [i, j, k, a, b, c] = this.find(u, v)
    for (let d = 0; d < 3; d++) {
      p[d] = this.p[3 * i + d] * a + this.p[3 * j + d] * b + this.p[3 * k + d] * c
      n[d] = this.n[3 * i + d] * a + this.n[3 * j + d] * b + this.n[3 * k + d] * c
    }
    const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l
  }

  // A w × h cm sheet laid on the cloth. It is stiffer than the cloth, so it bridges the small folds.
  sheet(cx, cy, w, h, rot, out) {
    const step = .75, nx = Math.max(8, Math.min(44, Math.ceil(w / step))), ny = Math.max(8, Math.min(44, Math.ceil(h / step)))
    const C = nx + 1, R = ny + 1, N = C * R, P = new Float32Array(3 * N), M = new Float32Array(3 * N), UV = new Float32Array(2 * N)
    const cs = Math.cos(rot), sn = Math.sin(rot), p = [0, 0, 0], n = [0, 0, 0]
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const i = r * C + c, x = (c / nx - .5) * w, y = (.5 - r / ny) * h
      this.at(cx + x * cs - y * sn, cy + x * sn + y * cs, p, n)
      P.set(p, 3 * i); M.set(n, 3 * i); UV[2 * i] = c / nx; UV[2 * i + 1] = 1 - r / ny
    }
    const smooth = (A, k, times) => {
      let a = A
      for (let t = 0; t < times; t++) {
        const o = new Float32Array(a.length)
        for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (let d = 0; d < k; d++) {
          const i = k * (r * C + c) + d, edgeX = c === 0 || c === nx, edgeY = r === 0 || r === ny
          const sx = edgeX ? a[i] : (a[i - k] + a[i + k]) / 2, sy = edgeY ? a[i] : (a[i - k * C] + a[i + k * C]) / 2
          o[i] = a[i] * .4 + (sx + sy) * .3
        }
        a = o
      }
      return a
    }
    const S = smooth(P, 3, 7), V = smooth(M, 3, 7); let need = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const l = Math.hypot(V[3 * i], V[3 * i + 1], V[3 * i + 2]); for (let d = 0; d < 3; d++) V[3 * i + d] /= l
      need[i] = Math.max(0, (P[3 * i] - S[3 * i]) * V[3 * i] + (P[3 * i + 1] - S[3 * i + 1]) * V[3 * i + 1] + (P[3 * i + 2] - S[3 * i + 2]) * V[3 * i + 2])
    }
    const soft = smooth(need, 1, 3); need = need.map((q, i) => Math.max(q, soft[i]) + .0007)
    for (let i = 0; i < N; i++) for (let d = 0; d < 3; d++) S[3 * i + d] += V[3 * i + d] * need[i]
    const F = new Uint16Array(6 * nx * ny); let q = 0
    for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) { const a = r * C + c; F.set([a, a + C, a + 1, a + 1, a + C, a + C + 1], q); q += 6 }
    return Object.assign(out || {}, { position: S, normal: V, uv: UV, index: F })
  }
}
