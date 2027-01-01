"""Drape the sewn pattern over a mannequin (XPBD cloth). Metres, y up, +z front."""
import sys, time
import numpy as np
import numba as nb
from scipy.ndimage import gaussian_filter
from scipy.interpolate import PchipInterpolator
from pattern import build, W, SHY, SHX, ARM_Y, BODY, SLEEVE_LEN

FLIP = {'back', 'sleeve-', 'cuff-', 'collar'}


# --- mannequin -------------------------------------------------------------
def arm_points(s, deg, fwd):
    a, f = np.radians(deg), np.radians(fwd)
    sh = np.array([s*.178, 1.418, -.012])
    el = sh+.285*np.array([s*np.sin(a), -np.cos(a), -.03])
    lower = np.array([s*np.sin(a*.72), -np.cos(a*.72)*np.cos(f), np.sin(f)])
    return sh, el, el+.255*lower, el+.335*lower


def sdf_grid(deg, fwd, h=.008):
    lo = np.array([-.62, .70, -.24]); hi = np.array([.62, 1.72, .28])
    ax = [np.arange(l, u+h, h) for l, u in zip(lo, hi)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(np.float32)
    def cone(a, b, ra, rb, sq=None):
        a, b = np.array(a, np.float32), np.array(b, np.float32); d = b-a
        t = np.clip(((P-a)@d)/(d@d), 0, 1)
        return np.linalg.norm(P-a-t[..., None]*d, axis=-1)-(ra+(rb-ra)*t)
    def smin(a, b, k):
        q = np.clip(.5+.5*(b-a)/k, 0, 1); return b+(a-b)*q-k*q*(1-q)
    # torso as stacked ellipses
    ys = np.array([.70, .84, .93, 1.05, 1.17, 1.30, 1.38, 1.44, 1.49])
    yy = np.clip(P[..., 1], .70, 1.49)   # smooth profiles: a kink here would print through the cloth
    A = PchipInterpolator(ys, [.150, .168, .170, .150, .160, .178, .172, .120, .060])(yy)
    B = PchipInterpolator(ys, [.105, .118, .118, .104, .112, .124, .108, .072, .050])(yy)
    cz = PchipInterpolator(ys, [0, 0, 0, .008, .012, .008, -.006, -.012, -.012])(yy)
    x, z = P[..., 0], P[..., 2]-cz
    k = np.sqrt((x/A)**2+(z/B)**2)+1e-6
    d = (k-1)*np.minimum(A, B)*np.clip(.9+.1*k, 0, 1.2)
    d = np.maximum(d, P[..., 1]-1.50)
    d = smin(d, cone((0, 1.44, -.012), (0, 1.64, .012), .054, .050), .03)
    for s in (-1, 1):
        d = smin(d, cone((s*.035, 1.50, -.014), (s*.165, 1.430, -.012), .034, .050), .03)
        sh, el, wr, hd = arm_points(s, deg, fwd)
        d = smin(d, cone(sh, el, .054, .044), .025); d = smin(d, cone(el, wr, .044, .029), .045)
        d = smin(d, cone(wr, hd, .031, .034), .01)
    return gaussian_filter(d, 1.6).astype(np.float32), lo, h


# --- solver kernels --------------------------------------------------------
@nb.njit(parallel=True, fastmath=True, cache=True)
def solve(x, w, E, L, C, starts, dt2):
    for c in range(len(starts)-1):
        for k in nb.prange(starts[c], starts[c+1]):
            i, j = E[k, 0], E[k, 1]
            dx, dy, dz = x[i, 0]-x[j, 0], x[i, 1]-x[j, 1], x[i, 2]-x[j, 2]
            l = np.sqrt(dx*dx+dy*dy+dz*dz)+1e-9; ws = w[i]+w[j]
            s = (L[k]-l)/(ws+C[k]/dt2)/l
            x[i, 0] += w[i]*s*dx; x[i, 1] += w[i]*s*dy; x[i, 2] += w[i]*s*dz
            x[j, 0] -= w[j]*s*dx; x[j, 1] -= w[j]*s*dy; x[j, 2] -= w[j]*s*dz


@nb.njit(parallel=True, fastmath=True, cache=True)
def collide(x, p, G, lo, h, gap, mu):
    nx, ny, nz = G.shape
    for i in nb.prange(len(x)):
        u = (x[i, 0]-lo[0])/h; v = (x[i, 1]-lo[1])/h; t = (x[i, 2]-lo[2])/h
        a, b, c = int(u), int(v), int(t)
        if a < 0 or b < 0 or c < 0 or a >= nx-1 or b >= ny-1 or c >= nz-1: continue
        u -= a; v -= b; t -= c
        g000, g100, g010, g110 = G[a, b, c], G[a+1, b, c], G[a, b+1, c], G[a+1, b+1, c]
        g001, g101, g011, g111 = G[a, b, c+1], G[a+1, b, c+1], G[a, b+1, c+1], G[a+1, b+1, c+1]
        c00 = g000+(g100-g000)*u; c10 = g010+(g110-g010)*u; c01 = g001+(g101-g001)*u; c11 = g011+(g111-g011)*u
        c0 = c00+(c10-c00)*v; c1 = c01+(c11-c01)*v; d = c0+(c1-c0)*t
        if d >= gap: continue
        n2 = c1-c0; n1 = (c10-c00)*(1-t)+(c11-c01)*t
        n0 = ((g100-g000)*(1-v)+(g110-g010)*v)*(1-t)+((g101-g001)*(1-v)+(g111-g011)*v)*t
        l = np.sqrt(n0*n0+n1*n1+n2*n2)+1e-9; n0 /= l; n1 /= l; n2 /= l
        q = gap-d; x[i, 0] += q*n0; x[i, 1] += q*n1; x[i, 2] += q*n2
        m0, m1, m2 = x[i, 0]-p[i, 0], x[i, 1]-p[i, 1], x[i, 2]-p[i, 2]
        k = m0*n0+m1*n1+m2*n2; m0 -= k*n0; m1 -= k*n1; m2 -= k*n2
        ml = np.sqrt(m0*m0+m1*m1+m2*m2)+1e-9; f = min(1., mu*q/ml)
        x[i, 0] -= f*m0; x[i, 1] -= f*m1; x[i, 2] -= f*m2


@nb.njit(fastmath=True, cache=True)
def pairs(x, rest, th, cap):
    """Close vertices that are not neighbours on the garment (sleeve on body, fold on fold)."""
    inv = 1/th; n = len(x); M = 1 << 17
    key = np.empty(n, np.int64); cnt = np.zeros(M+1, np.int64)
    cx = np.floor(x*inv).astype(np.int64)
    for i in range(n):
        key[i] = ((cx[i, 0]*73856093) ^ (cx[i, 1]*19349663) ^ (cx[i, 2]*83492791)) & (M-1); cnt[key[i]+1] += 1
    for i in range(M): cnt[i+1] += cnt[i]
    fill = cnt.copy(); order = np.empty(n, np.int64)
    for i in range(n): order[fill[key[i]]] = i; fill[key[i]] += 1
    out = np.empty((cap, 2), np.int64); m = 0
    for i in range(n):
        for a in range(-1, 2):
            for b in range(-1, 2):
                for c in range(-1, 2):
                    k = (((cx[i, 0]+a)*73856093) ^ ((cx[i, 1]+b)*19349663) ^ ((cx[i, 2]+c)*83492791)) & (M-1)
                    for q in range(cnt[k], cnt[k+1]):
                        j = order[q]
                        if j <= i: continue
                        d = (x[i, 0]-x[j, 0])**2+(x[i, 1]-x[j, 1])**2+(x[i, 2]-x[j, 2])**2
                        if d < th*th:
                            r = (rest[i, 0]-rest[j, 0])**2+(rest[i, 1]-rest[j, 1])**2+(rest[i, 2]-rest[j, 2])**2
                            if r > 4*th*th and m < cap: out[m, 0] = i; out[m, 1] = j; m += 1
    return out[:m]


@nb.njit(fastmath=True, cache=True)
def repel(x, P, th):
    for k in range(len(P)):
        i, j = P[k, 0], P[k, 1]
        d0, d1, d2 = x[i, 0]-x[j, 0], x[i, 1]-x[j, 1], x[i, 2]-x[j, 2]
        l = np.sqrt(d0*d0+d1*d1+d2*d2)+1e-9
        if l < th:
            s = .25*(th-l)/l
            x[i, 0] += s*d0; x[i, 1] += s*d1; x[i, 2] += s*d2; x[j, 0] -= s*d0; x[j, 1] -= s*d1; x[j, 2] -= s*d2


def colour(E, n):
    """Greedy colouring so every batch touches each vertex once."""
    used = np.zeros(n, np.uint64); col = np.empty(len(E), np.int64)
    @nb.njit
    def run(E, used, col):
        one = np.uint64(1)
        for k in range(len(E)):
            m = used[E[k, 0]] | used[E[k, 1]]; c = 0
            while (m >> np.uint64(c)) & one: c += 1
            col[k] = c; used[E[k, 0]] |= one << np.uint64(c); used[E[k, 1]] |= one << np.uint64(c)
    run(E, used, col); o = np.argsort(col, kind='stable')
    return o, np.r_[0, np.cumsum(np.bincount(col))]


# --- initial placement -----------------------------------------------------
def place(m, deg, fwd):
    X = np.zeros((m['n'], 3)); ct = np.zeros(m['n']); H = m['c']['H']
    for name, p in m['panels'].items():
        x, y = p['P'][:, 0], p['P'][:, 1]; w = m['weld'][m['off'][name]+np.arange(len(x))]
        if name in ('front', 'back'):
            s = 1 if name == 'front' else -1
            k = np.clip((y-ARM_Y)/(0-ARM_Y), 0, 1); th = x/W*np.pi/2
            a = .205; b = .155
            px = np.sin(th)*a*(1-k)+x*.0088*k; pz = np.cos(th)*b*(1-k)+k*(.105*(1-k)+.012)*np.clip(1.25-abs(x)/SHX*.9, 0, 1)
            if name == 'back': pz = pz*.95
            q = np.c_[px, 1.515+y/100, s*pz-.006]; pr = 3
        elif name.startswith('sleeve') or name.startswith('cuff'):
            s = 1 if name.endswith('-') else -1
            sh, el, wr, hd = arm_points(s, deg, fwd); pr = 1
            if name.startswith('cuff'): half = np.full(len(x), np.ptp(x)/2); d = (SLEEVE_LEN-y)/100*.93
            else: half = np.interp(y, [H-SLEEVE_LEN, 0, H], [14, 22.5, 22.5]); d = (H-y)/100*.93
            ph = x/half*np.pi
            if name.startswith('cuff'): pr = .01
            t1 = (el-sh)/np.linalg.norm(el-sh); t2 = (wr-el)/np.linalg.norm(wr-el); up = .285-.06
            c = np.where((d < up)[:, None], sh+t1*(d+.06)[:, None], el+t2*(d-up)[:, None])
            tt = np.where((d < up)[:, None], t1, t2)
            fz = np.array([0, 0, 1.])-tt*tt[:, 2:3]; fz /= np.linalg.norm(fz, axis=1)[:, None]
            out = np.cross(tt, fz)*(-s); out *= np.sign(out[:, :1])*s
            r = half/np.pi/100
            q = c+r[:, None]*(np.cos(ph)[:, None]*out+np.sin(ph)[:, None]*fz)
        elif name == 'hem':
            th = (x-x.min())/np.ptp(x)*2*np.pi
            q = np.c_[np.sin(th)*.19, 1.515+(BODY+y)/100, np.cos(th)*.145]; pr = .01
        else:
            u = (x-x.min())/np.ptp(x); th = u*2*np.pi; r = .085
            base = np.interp(np.cos(th), [-1, 1], [1.50, 1.43])
            q = np.c_[np.sin(th)*r, base-y/100*1.0, np.cos(th)*(r+.004)-.005+.02*(np.cos(th) > .0)*np.cos(th)]; pr = .01
        for a in range(3): np.add.at(X[:, a], w, q[:, a]*pr)
        np.add.at(ct, w, pr)
    return X/ct[:, None]


def constraints(m):
    """Stretch springs from the pattern, plus bending springs across neighbouring triangles."""
    st = {}; tris = []; own = []
    for name, p in m['panels'].items():
        o = m['off'][name]; T = p['T']; P = p['P']/100
        rib = name in ('hem', 'collar') or name.startswith('cuff')
        for t in T:
            for a, b in ((0, 1), (1, 2), (2, 0)):
                i, j = t[a], t[b]; l = np.linalg.norm(P[i]-P[j]); d = abs(P[i]-P[j])
                c = (2e-5 if d[0] > d[1]*2 else 2e-7) if rib else 1e-7   # ribs give sideways
                k = tuple(sorted((m['weld'][o+i], m['weld'][o+j])))
                st.setdefault(k, []).append((l, c))
        if name in FLIP: T = T[:, ::-1]   # mirrored panels: keep every normal facing out
        loc = P[T]; tris.append(m['weld'][T+o]); own += [(name, tuple(map(tuple, q))) for q in loc]
    tris = np.vstack(tris); edge = {}
    for f, t in enumerate(tris):
        for a in range(3): edge.setdefault(tuple(sorted((t[a], t[(a+1) % 3]))), []).append((f, a))
    E, L, C = [], [], []
    for k, v in st.items(): E.append(k); L.append(np.mean([q[0] for q in v])); C.append(min(q[1] for q in v))
    for k, v in edge.items():
        if len(v) < 2: continue
        # unfold the two triangles flat about their shared edge
        h = []
        for f, a in v[:2]:
            q = np.array(own[f][1]); p0, p1, p2 = q[a], q[(a+1) % 3], q[(a+2) % 3]
            if tris[f][a] != k[0]: p0, p1 = p1, p0
            d = p1-p0; l = np.linalg.norm(d); d /= l; r = p2-p0; h.append((r@d, abs(r[0]*d[1]-r[1]*d[0])))
        (u0, v0), (u1, v1) = h; i = tris[v[0][0]][(v[0][1]+2) % 3]; j = tris[v[1][0]][(v[1][1]+2) % 3]
        if i == j: continue
        n = {own[v[0][0]][0], own[v[1][0]][0]}
        c = BEND
        if n == {'collar'}: c = BEND/12
        elif any(q.startswith('cuff') or q == 'hem' for q in n): c = BEND/3 if len(n) == 1 else BEND*2
        elif 'collar' in n: c = BEND/4
        E.append((i, j)); L.append(np.hypot(u0-u1, v0+v1)); C.append(c)
    return np.array(E), np.array(L), np.array(C), tris


BEND = 3e-5   # bending compliance: smaller is a stiffer, thicker cloth
PRESS = 1.9    # a little air inside, as on a stuffed mannequin


def run(h=1.0, frames=420, sub=14, deg=(34, 20), fwd=(4, 15), out='drape.npz', seed=1):
    m = build(h); t0 = time.time()
    x = place(m, deg[0], fwd[0]); E, L, C, T = constraints(m)
    n = len(x); o, st = colour(E, n); E, L, C = E[o].astype(np.int64), L[o], C[o]
    w = np.ones(n)
    rest = x.copy()
    rng = np.random.default_rng(seed); x += rng.normal(0, 4e-4, x.shape)
    v = np.zeros_like(x); dt = 1/60/sub; G = None; last = None
    for f in range(frames):
        k = min(1, max(0, (f-60)/(frames*.35))); k = k*k*(3-2*k)
        pose = (round(deg[0]+(deg[1]-deg[0])*k, 1), round(fwd[0]+(fwd[1]-fwd[0])*k, 1))
        if pose != last and (f % 4 == 0 or last is None): G, lo, gh = sdf_grid(*pose); last = pose
        P = pairs(x, rest, .0085, 400000)
        damp = .985 if f < frames*.7 else .95
        g = 9.8*min(1, f/40)
        nf = np.cross(x[T[:, 1]]-x[T[:, 0]], x[T[:, 2]]-x[T[:, 0]]); nv = np.zeros_like(x)
        for a in range(3): np.add.at(nv, T[:, a], nf)
        nv *= PRESS/(np.linalg.norm(nv, axis=1)[:, None]+1e-12)
        for s in range(sub):
            p = x.copy(); v *= damp; v[:, 1] -= g*dt; v += nv*dt
            sp = np.linalg.norm(v, axis=1); lim = 2.0; v *= np.minimum(1, lim/(sp+1e-9))[:, None]
            x = x+v*dt
            solve(x, w, E, L, C, st, dt*dt)
            if s % 2 == 0: repel(x, P, .0085)
            collide(x, p, G, lo, gh, .006, .45)
            v = (x-p)/dt
        if f % 60 == 59: print(f+1, f'{time.time()-t0:.0f}s  speed {np.linalg.norm(v,axis=1).mean():.4f} pairs {len(P)}', flush=True)
    l = np.linalg.norm(x[E[:, 0]]-x[E[:, 1]], axis=1); q = C < 1.5e-7
    print('stretch', np.percentile(l[q]/L[q], [1, 50, 99]))
    np.savez(out, x=x, T=T); return m, x, T


if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(); a.add_argument('--h', type=float, default=1.0); a.add_argument('--frames', type=int, default=420)
    a.add_argument('--bend', type=float, default=BEND); a.add_argument('--press', type=float, default=PRESS); a.add_argument('--out', default='drape.npz'); a.add_argument('--deg', type=float, default=20)
    o = a.parse_args(); BEND, PRESS = o.bend, o.press
    run(o.h, o.frames, out=o.out, deg=(34, o.deg))
