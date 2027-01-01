"""Flat sewing pattern for the senior jacket (cm, y up) and its welded mesh.

Every panel keeps its own 2D coordinates: they are the fabric's rest shape for
the drape, and the UVs the designer uses to place patches in real centimetres.
"""
import numpy as np
import triangle

W = 30.0          # half of the flat chest
NECK, NECK_F, NECK_B = 9.0, 9.5, 2.0
SHX, SHY = 24.5, -5.0
ARM_Y = -26.0
BODY = -55.0
SLEEVE_LEN = 54.0  # cap top to cuff
BICEP, WRIST = 22.5, 14.0   # half widths
CUFF_H, HEM_H, COL_H = 7.0, 6.5, 4.9


def bezier(p, n=400):
    p = np.array(p, float); t = np.linspace(0, 1, n)[:, None]
    return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]


def length(c): return np.linalg.norm(np.diff(c, axis=0), axis=1).sum()


def resample(c, n):
    c = np.array(c, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    t = np.linspace(0, s[-1], n+1)
    return np.c_[np.interp(t, s, c[:, 0]), np.interp(t, s, c[:, 1])]


def flip(c): return np.array(c)*[-1, 1]


def curves():
    c = {}
    c['neckF'] = bezier([(0, -NECK_F), (4.6, -NECK_F), (NECK, -5.2), (NECK, 0)])
    c['neckB'] = bezier([(0, -NECK_B), (4.5, -NECK_B), (7.2, -1.2), (NECK, 0)])
    c['sh'] = np.array([(NECK, 0), (SHX, SHY)], float)
    c['armF'] = bezier([(SHX, SHY), (20.6, -13), (19.8, -24.6), (W, ARM_Y)])
    c['armB'] = bezier([(SHX, SHY), (22.0, -13), (21.8, -24.0), (W, ARM_Y)])
    c['side'] = np.array([(W, ARM_Y), (W-.5, BODY)], float)
    target = (length(c['armF'])+length(c['armB']))*1.015
    lo, hi = 2., 24.
    def cap(H): return bezier([(0, H), (9.5, H), (11.5, 0), (BICEP, 0)])
    for _ in range(40):
        H = (lo+hi)/2
        lo, hi = (H, hi) if 2*length(cap(H)) < target else (lo, H)
    c['H'] = H; c['cap'] = cap(H)
    return c


def build(h=1.0):
    c = curves(); H = c['H']
    n = lambda curve: max(3, int(round(length(curve)/h)))
    N = dict(neckF=n(c['neckF']), neckB=n(c['neckB']), sh=n(c['sh']), arm=n(c['armF']), side=n(c['side']),
             hem=int(round(W/h)), under=int(round((SLEEVE_LEN-H)/h)), cuff=int(round(WRIST/h)))
    panels = {}; welds = []   # welds: ((panel, edge), (panel, edge)) point to point

    def panel(name, edges, closed=True):
        pts = []; idx = {}
        for key, e in edges:
            start = len(pts); pts.extend(e[:-1]); idx[key] = (start, len(e))
        P = np.array(pts); m = len(P)
        seg = np.c_[np.arange(m), (np.arange(m)+1) % m]
        # a light random interior would bias the folds, so use a quality mesh instead
        r = triangle.triangulate(dict(vertices=P, segments=seg), f'pYYq32a{h*h*.5:.4f}')
        ids = {k: [(s+i) % m for i in range(l)] for k, (s, l) in idx.items()}
        panels[name] = dict(P=r['vertices'], T=r['triangles'], e=ids, nb=m)

    def torso(neck, arm):
        # counter-clockwise, starting at centre neck and walking over the wearer's +x side last
        nk, sh, ar, sd = resample(c[neck], N[neck]), resample(c['sh'], N['sh']), resample(c[arm], N['arm']), resample(c['side'], N['side'])
        hem = resample([(W-.5, BODY), (0, BODY)], N['hem'])
        r = lambda e: e[::-1]
        return [('neck-', nk), ('sh-', sh), ('arm-', ar), ('side-', sd), ('hem-', hem),
                ('hem+', r(flip(hem))), ('side+', r(flip(sd))), ('arm+', r(flip(ar))), ('sh+', r(flip(sh))), ('neck+', r(flip(nk)))]
    # The walk above uses +x as side "-"; names are resolved by sign below.
    panel('front', torso('neckF', 'armF')); panel('back', torso('neckB', 'armB'))
    for s in '+-':
        welds += [(('front', 'sh'+s), ('back', 'sh'+s)), (('front', 'side'+s), ('back', 'side'+s))]

    cap = resample(c['cap'], N['arm'])
    und = resample([(BICEP, 0), (WRIST, H-SLEEVE_LEN)], N['under'])
    bot = resample([(WRIST, H-SLEEVE_LEN), (0, H-SLEEVE_LEN)], N['cuff'])
    r = lambda e: e[::-1]
    for s in '+-':
        nm = 'sleeve'+s
        # +x half of the sleeve always belongs to the front of the body
        panel(nm, [('capF', cap), ('underF', und), ('botF', bot), ('botB', r(flip(bot))), ('underB', r(flip(und))), ('capB', r(flip(cap)))])
        welds += [((nm, 'capF'), ('front', 'arm'+s)), ((nm, 'capB'), ('back', 'arm'+s)), ((nm, 'underF'), (nm, 'underB', 'rev'))]

    def strip(name, n_top, width, height, rows, shape=None):
        xs = np.linspace(-width/2, width/2, n_top+1); P = []; T = []
        for j in range(rows+1):
            for i, x in enumerate(xs):
                v = j/rows; hh = height*(shape(abs(x)/(width/2)) if shape else 1)
                P.append((x, -hh*v))
        k = lambda i, j: j*(n_top+1)+i
        for j in range(rows):
            for i in range(n_top):
                a, b, d, e = k(i, j), k(i+1, j), k(i, j+1), k(i+1, j+1)
                T += [(a, d, b), (b, d, e)] if (i+j) % 2 else [(a, d, e), (a, e, b)]
        panels[name] = dict(P=np.array(P), T=np.array(T), rows=rows, cols=n_top,
            e=dict(top=[k(i, 0) for i in range(n_top+1)], l=[k(0, j) for j in range(rows+1)], r=[k(n_top, j) for j in range(rows+1)]), rest=None)

    # ribs are knitted shorter than the edge they are sewn to, which gathers the fabric
    cols = 4*N['hem']
    strip('hem', cols, 4*W*.84, HEM_H, max(4, round(HEM_H/h)))
    for s in '+-': strip('cuff'+s, 2*N['cuff'], 2*WRIST*.76, CUFF_H, max(4, round(CUFF_H/h)))
    neck = 2*(length(c['neckF'])+length(c['neckB']))
    strip('collar', 2*(N['neckF']+N['neckB']), neck*1.0, COL_H, max(5, round(COL_H/h)),
          shape=lambda u: 1-.16*u**2-.5*max(0, (u-.93)/.07)**2.4)

    # --- weld everything into one vertex list
    off = {}; tot = 0
    for k, p in panels.items(): off[k] = tot; tot += len(p['P'])
    par = np.arange(tot)
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    def join(a, b):
        assert len(a) == len(b), (len(a), len(b))
        for x, y in zip(a, b): par[find(x)] = find(y)
    E = lambda p, e: [off[p]+i for i in panels[p]['e'][e]]
    for a, b in welds:
        ea, eb = E(*a[:2]), E(*b[:2])
        # orient by matching pattern position: edges were walked in opposite directions on mirrored sides
        pa = panels[a[0]]['P'][[i-off[a[0]] for i in ea]]; pb = panels[b[0]]['P'][[i-off[b[0]] for i in eb]]
        if (pa[0, 1] > pa[-1, 1]) != (pb[0, 1] > pb[-1, 1]): eb = eb[::-1]
        join(ea, eb)
    # body edge as seen walking from centre front, around the wearer's +x side, to centre front again
    def sortx(ids, p, rev=False):
        ids = sorted(ids, key=lambda i: panels[p]['P'][i-off[p], 0]); return ids[::-1] if rev else ids
    fh = sortx(set(E('front', 'hem-')+E('front', 'hem+')), 'front'); bh = sortx(set(E('back', 'hem-')+E('back', 'hem+')), 'back', True)
    m = len(fh)//2
    join(E('hem', 'top'), fh[m:]+bh[1:]+fh[1:m+1])
    join(E('hem', 'l'), E('hem', 'r'))
    fn = sortx(set(E('front', 'neck-')+E('front', 'neck+')), 'front'); bn = sortx(set(E('back', 'neck-')+E('back', 'neck+')), 'back', True)
    m = len(fn)//2
    join(E('collar', 'top'), fn[m:]+bn[1:]+fn[1:m+1])
    for s in '+-':
        nm = 'sleeve'+s; sb = sortx(set(E(nm, 'botF')+E(nm, 'botB')), nm)
        join(E('cuff'+s, 'top'), sb); join(E('cuff'+s, 'l'), E('cuff'+s, 'r'))
    root = np.array([find(i) for i in range(tot)]); uniq, weld = np.unique(root, return_inverse=True)
    return dict(panels=panels, off=off, weld=weld, n=len(uniq), c=c, N=N)


if __name__ == '__main__':
    m = build(); print(m['n'], {k: (len(p['P']), len(p['T'])) for k, p in m['panels'].items()}, 'cap', m['c']['H'])
    # closed garment: only collar, cuffs and hem edges may be open
    T = np.vstack([m['weld'][p['T']+m['off'][k]] for k, p in m['panels'].items()])
    e = np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), axis=1); u, ct = np.unique(e, axis=0, return_counts=True)
    print('tris', len(T), 'open edges', (ct == 1).sum(), 'nonmanifold', (ct > 2).sum(), 'degenerate', sum(len(set(t)) < 3 for t in T))
