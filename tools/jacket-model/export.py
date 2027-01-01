"""Turn the draped cloth into the web model: panels with pattern UVs, ribs with
thickness, placket, pocket welts, snap positions, seam data and ambient occlusion."""
import json, sys
import numpy as np, trimesh
from matplotlib.tri import Triangulation
from scipy.ndimage import gaussian_filter1d
from trimesh.ray.ray_pyembree import RayMeshIntersector
from pattern import build, NECK_F, BODY, W, WRIST, HEM_H, COL_H, CUFF_H
from drape import FLIP


def main(src, dst, h):
    m = build(h); X = np.load(src)['x'] if src.endswith('npz') else None; T = np.load(src)['T']
    assert len(X) == m['n'], 'drape and pattern use a different --h'
    # light Taubin smoothing removes solver noise, keeps the folds
    e = np.unique(np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1), axis=0)
    deg = np.bincount(e.ravel(), minlength=len(X))[:, None]
    be, ct = np.unique(np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1), axis=0, return_counts=True)
    rim = np.unique(be[ct == 1])
    for k in range(6):
        s = np.zeros_like(X)
        for a in range(3): np.add.at(s[:, a], e[:, 0], X[e[:, 1], a]); np.add.at(s[:, a], e[:, 1], X[e[:, 0], a])
        d = s/deg-X; d[rim] = 0; X = X+d*(.5 if k % 2 == 0 else -.51)
    N = np.array(trimesh.Trimesh(X, T, process=False).vertex_normals)

    out = {}; S = {}
    for name, p in m['panels'].items():
        w = m['weld'][m['off'][name]+np.arange(len(p['P']))]; uv = p['P'].copy(); F = p['T']
        if name in FLIP: uv[:, 0] *= -1; F = F[:, ::-1]
        S[name] = dict(x=X[w], n=N[w], uv=uv, tri=Triangulation(uv[:, 0], uv[:, 1], F), w=w)
        if name in ('hem', 'collar') or name.startswith('cuff'): continue
        # distance to the nearest sewn edge, and position along it, drive the stitching in the shader
        b = uv[:p['nb']]; a0, a1 = b, np.roll(b, -1, 0); L = np.linalg.norm(a1-a0, axis=1); arc = np.r_[0, np.cumsum(L)[:-1]]
        q = uv[:, None]-a0; t = np.clip((q*(a1-a0)).sum(-1)/L**2, 0, 1)
        d = np.linalg.norm(q-t[..., None]*(a1-a0), axis=-1); k = d.argmin(1); r = np.arange(len(uv))
        seam = np.c_[d[r, k], arc[k]+t[r, k]*L[k]]
        out[name] = dict(x=X[w], n=N[w], uv=uv, seam=seam, f=F)

    def at(name, uv):
        uv = np.asarray(uv, float); s = S[name]; f = s['tri'].get_trifinder()(uv[:, 0], uv[:, 1])
        bad = f < 0
        if bad.any():   # nudge points that fall a hair outside onto the panel
            c = s['uv'][np.argmin(((uv[bad, None]-s['uv'])**2).sum(-1), axis=1)]; uv[bad] = c*.9999
            f = s['tri'].get_trifinder()(uv[:, 0], uv[:, 1])
        V = s['tri'].triangles[f]; A, B, C = (s['uv'][V[:, i]] for i in range(3))
        d = (B[:, 0]-A[:, 0])*(C[:, 1]-A[:, 1])-(C[:, 0]-A[:, 0])*(B[:, 1]-A[:, 1])
        u = ((uv[:, 0]-A[:, 0])*(C[:, 1]-A[:, 1])-(C[:, 0]-A[:, 0])*(uv[:, 1]-A[:, 1]))/d
        v = ((B[:, 0]-A[:, 0])*(uv[:, 1]-A[:, 1])-(uv[:, 0]-A[:, 0])*(B[:, 1]-A[:, 1]))/d
        b = np.c_[1-u-v, u, v][..., None]
        n = (s['n'][V]*b).sum(1); return (s['x'][V]*b).sum(1), n/np.linalg.norm(n, axis=1)[:, None]

    def grid(P, UV, seam=None, close=False, flip=False):
        r, c = P.shape[:2]; k = np.arange(r*c).reshape(r, c); a, b, d, e_ = k[:-1, :-1].ravel(), k[:-1, 1:].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel()
        F = np.r_[np.c_[a, d, b], np.c_[b, d, e_]]
        if flip: F = F[:, ::-1]
        n = np.array(trimesh.Trimesh(P.reshape(-1, 3), F, process=False).vertex_normals).reshape(r, c, 3)
        if close: s = n[:, 0]+n[:, -1]; s /= np.linalg.norm(s, axis=1)[:, None]; n[:, 0] = n[:, -1] = s
        return dict(x=P.reshape(-1, 3), n=n.reshape(-1, 3), uv=UV.reshape(-1, 2), seam=(np.full(UV.shape, 9.) if seam is None else seam).reshape(-1, 2), f=F)

    # ribs: puffed outside, rounded edge, inside face
    for name, H, inner in (('hem', HEM_H, 1.), ('cuff+', CUFF_H, .8), ('cuff-', CUFF_H, .8), ('collar', COL_H, 1.)):
        p = m['panels'][name]; R, C = p['rows']+1, p['cols']+1; s = S[name]
        P = s['x'].reshape(R, C, 3); n = s['n'].reshape(R, C, 3); uv = s['uv'].reshape(R, C, 2)
        v = np.linspace(0, 1, R); up = 2
        from scipy.interpolate import CubicSpline
        vv = np.linspace(0, 1, (R-1)*up+1); P, n, uv = (CubicSpline(v, q, axis=0)(vv) for q in (P, n, uv)); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        th = .0017; bulge = th+.0022*np.sin(np.pi*np.clip(vv, 0, 1))**.6
        bulge[0] = 0   # meet the fabric edge exactly
        rows = [P+n*bulge[:, None, None]]; uvr = [uv]
        dn = P[-1]-P[-2]; dn /= np.linalg.norm(dn, axis=-1, keepdims=True); hh = np.ptp(uv[:, C//2, 1])
        for a in (30, 60, 90, 120, 150):
            a = np.radians(a); rows.append((P[-1]+th*(n[-1]*np.cos(a)+dn*np.sin(a)))[None]); uvr.append((uv[-1]+[0, np.sign(uv[-1, C//2, 1])*.002])[None])
        k = int(len(vv)*(1-inner)); rows.append((P-n*th)[k:][::-1]); uvr.append(uv[k:][::-1])
        UV = np.vstack(uvr); v01 = abs(UV[..., 1])/abs(uv[-1, :, 1]).max()
        g = grid(np.vstack(rows), np.dstack([UV[..., 0], v01*H]), close=name != 'collar', flip=name in FLIP)
        out[name] = g

    # front placket, sewn over the centre front and running through the hem rib
    HP = 1.95; ys = np.arange(-NECK_F-.05, BODY-HEM_H, -.45); xs = np.array([-1, -1, -.95, -.5, 0, .5, .95, 1, 1])*HP; lift = np.array([-.3, .24, .36, .38, .38, .38, .36, .24, -.3])
    wh = m['panels']['hem']['P'][:, 0]; w2 = wh.max(); ratio = w2/(2*W)
    P = np.zeros((len(ys), len(xs), 3)); Nn = P.copy()
    for j, y in enumerate(ys):
        if y > BODY: P[j], Nn[j] = at('front', np.c_[xs, np.full(len(xs), y)])
        else: P[j], Nn[j] = at('hem', np.c_[np.where(xs < 0, w2+xs*ratio, -w2+xs*ratio+1e-6), np.full(len(xs), max(BODY*0+(y-BODY), -HEM_H+.02))])
    raw = P.copy(); k = np.arange(8, 0, -1)[:, None, None]
    ext = np.vstack([P[0]+(P[0]-P[3])/3*k, P, P[-1]+(P[-1]-P[-4])/3*k[::-1]])   # keep the ends from shrinking
    P = gaussian_filter1d(ext, 3.2, axis=0, mode='nearest')[8:-8]
    mid = P[:, 4:5]; across = gaussian_filter1d(P[:, -1]-P[:, 0], 6, axis=0, mode='nearest'); across /= np.linalg.norm(across, axis=1)[:, None]
    nn = gaussian_filter1d(Nn.mean(1), 6, axis=0, mode='nearest'); nn -= (nn*across).sum(1)[:, None]*across; nn /= np.linalg.norm(nn, axis=1)[:, None]
    flat = mid+across[:, None]*xs[None, :, None]/100; P = .5*P+.5*flat
    out_by = ((raw-P)*nn[:, None]).sum(-1).max(1); lift_need = gaussian_filter1d(np.maximum(out_by, 0), 3, mode='nearest')
    P = P+nn[:, None]*(lift/100)[None, :, None]+nn[:, None]*np.where(lift > 0, 1, 0)[None, :, None]*lift_need[:, None, None]
    P[0, :] -= nn[0]*.002; d = HP-abs(xs); d[[0, -1]] = -.3
    seam = np.dstack([np.minimum(np.tile(d, (len(ys), 1)), (ys[0]-ys)[:, None]), np.tile(ys[:, None], (1, len(xs)))])
    end = P[-1:]-nn[-1]*.0045; P = np.vstack([P, end]); ys2 = np.r_[ys, ys[-1]-.02]; seam = np.vstack([seam, seam[-1:]])
    out['placket'] = grid(P, np.dstack(np.meshgrid(xs, ys2)), seam)
    snaps = []
    for y in np.linspace(-NECK_F-2.0, BODY-HEM_H/2, 7):
        j = np.argmin(abs(ys-y)); up = P[j-2, 4]-P[j+2, 4]; snaps.append(dict(p=(P[j, 4]+nn[j]*.0002).round(5).tolist(), n=nn[j].round(4).tolist(), u=(up/np.linalg.norm(up)).round(4).tolist()))

    # slanted welt pockets
    for s in (-1, 1):
        t = np.linspace(-1, 1, 41); u = np.array([-1, -1, -.9, 0, .9, 1, 1]); lf = np.array([-.3, .2, .3, .34, .3, .2, -.3])
        a = np.radians(17); ax = np.array([-s*np.sin(a), np.cos(a)]); pr = np.array([np.cos(a), s*np.sin(a)]); c = np.array([s*18.2, -42.5])
        L, B = 8.0, 1.25; G = c+t[::-1, None, None]*L*ax+u[None, :, None]*B*pr
        P, n = at('front', G.reshape(-1, 2)); P = P.reshape(41, 7, 3); n = n.reshape(41, 7, 3); raw = P.copy()
        P = gaussian_filter1d(P, 3, axis=0, mode='nearest'); nn = gaussian_filter1d(n, 4, axis=0, mode='nearest')
        need = gaussian_filter1d(np.maximum(((raw-P)*nn).sum(-1).max(1), 0), 2, mode='nearest')[:, None, None]
        P = P+nn*(lf/100)[None, :, None]+nn*np.where(lf > 0, 1, 0)[None, :, None]*need
        P[0] -= nn[0]*.003; P[-1] -= nn[-1]*.003
        d = np.minimum(B-abs(u)*B, 9)[None]; d = np.minimum(np.tile(d, (41, 1)), (L-abs(t)*L)[:, None]); d[:, [0, -1]] = -.3
        out['pocket'+'+-'[s > 0]] = grid(P, G, np.dstack([d, np.tile(t[:, None]*L, (1, 7))]))

    # woven label inside the back neck
    gx, gy = np.meshgrid(np.linspace(-3, 3, 9), np.linspace(-4.2, -7.4, 6)); P, n = at('back', np.c_[gx.ravel(), gy.ravel()]); P -= n*.0035
    out['label'] = grid(P.reshape(6, 9, 3), np.dstack([(3+gx)/6, (gy+7.4)/3.2]), flip=True)
    out['label']['uv'][:, 0] = 1-out['label']['uv'][:, 0]

    # ambient occlusion
    V = np.vstack([o['x'] for o in out.values()]); off = np.r_[0, np.cumsum([len(o['x']) for o in out.values()])]
    F = np.vstack([o['f']+k for o, k in zip(out.values(), off)]); M = trimesh.Trimesh(V, F, process=False); R = RayMeshIntersector(M)
    Na = np.vstack([o['n'] for o in out.values()]); rng = np.random.default_rng(0); ao = np.zeros(len(V)); K = 96
    for _ in range(K):
        d = rng.normal(size=V.shape); d /= np.linalg.norm(d, axis=1)[:, None]; d += Na*1.001; d /= np.linalg.norm(d, axis=1)[:, None]
        i, r, loc = (lambda q: (q[2], q[1], q[0]))(R.intersects_location(V+Na*.0012, d, multiple_hits=False))
        dist = np.linalg.norm(loc-V[r], axis=1); ao[r] += np.clip(1-dist/.35, 0, 1)
    ao = 1-ao/K
    scene = trimesh.Scene()
    for (name, o), k in zip(out.items(), off):
        g = trimesh.Trimesh(o['x'], o['f'], vertex_normals=o['n'], process=False)
        g.vertex_attributes['_seam'] = o['seam'].astype(np.float32); g.vertex_attributes['_ao'] = ao[k:k+len(o['x'])].astype(np.float32)[:, None]
        g.vertex_attributes['_cm'] = o['uv'].astype(np.float32)
        scene.add_geometry(g, node_name=name, geom_name=name)
    open(dst, 'wb').write(trimesh.exchange.gltf.export_glb(scene, include_normals=True))
    json.dump(dict(snaps=snaps), open(dst.replace('.glb', '.json'), 'w'))
    print('vertices', len(V), 'triangles', len(F), 'AO', np.percentile(ao, [1, 20, 50, 99]).round(2))
    return V, F


if __name__ == '__main__':
    V, F = main(sys.argv[1], sys.argv[2], float(sys.argv[3]))
    if len(sys.argv) > 4: np.savez(sys.argv[4], x=V, T=F)
