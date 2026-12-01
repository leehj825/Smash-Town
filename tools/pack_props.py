#!/usr/bin/env python3
"""Packs the three prop packs (urban, street and nature: one glb each, many props on one texture) into small flat-coloured files for the game:
public/models/props/<key>.wpn (the same 'WPN1' layout as the weapons: unwelded triangles in metres, one colour per triangle).

usage:  python3 tools/pack_props.py <urban.glb> <street.glb> <nature.glb>

Each prop is cut out of its pack (a connected piece of the mesh), simplified by clustering its vertices on a grid until it has about its target number of
triangles (the game draws hundreds of each), coloured from the pack's texture, scaled to the height of the prop it replaces, put on the ground at the
origin, and turned to face the way the game's prop faces. A prop that is not given here keeps its boxy stand-in.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image

# key: (pack, piece number by x order among the pieces over 300 triangles, height in metres, target triangles, yaw in degrees, how the width is chosen)
SPEC = {
    # urban pack
    'crane': ('urban', 0, 17.5, 700, 90, None),
    'newsstand': ('urban', 1, 1.4, 400, 180, (1.7, 0.9)),
    'barrier': ('urban', 2, 1.07, 160, 180, (1.8, 0.6)),
    'trash': ('urban', 3, 0.94, 180, 0, (0.66, 0.66)),
    'cone': ('urban', 4, 0.64, 80, 0, (0.46, 0.46)),
    'dumpster': ('urban', 5, 1.2, 400, 180, (2.3, 1.3)),
    # street pack
    'hydrant': ('street', 0, 0.92, 140, 0, (0.6, 0.6)),
    'lamp': ('street', 1, 7.15, 220, 0, (2.1, 0.5)),
    'mailbox': ('street', 2, 1.41, 160, 180, (0.56, 0.5)),
    'bollard': ('street', 5, 0.92, 60, 0, (0.28, 0.28)),
    'sign': ('street', 6, 3.2, 200, 180, (0.62, 0.3)),
    'busstop': ('street', 8, 3.25, 900, 180, (3.75, 1.6)),
    'bikerack': ('street', 9, 0.82, 260, 90, (2.1, 0.45)),
    # nature pack
    'flower': ('nature', 0, 0.4, 120, 0, (0.55, 0.5)),
    'palm': ('nature', 1, 7.96, 250, 0, (7.0, 7.0)),
    'tree': ('nature', 3, 5.56, 280, 0, (3.6, 3.6)),
    'grass': ('nature', 4, 0.59, 100, 0, (0.7, 0.6)),
    'planter': ('nature', 6, 1.29, 200, 180, (1.2, 1.2)),
    'pine': ('nature', 7, 6.3, 200, 0, (3.0, 3.0)),
    'bush': ('nature', 8, 1.0, 180, 0, (1.7, 1.5)),
    'bench': ('nature', 9, 0.99, 260, 180, (1.84, 0.62)),
}


def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); blob = b[20 + n + 8:]
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
        ct = {5126: 'f4', 5123: 'u2', 5125: 'u4'}[a['componentType']]; nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(blob, ct, a['count'] * nc, bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, nc)
    p = j['meshes'][0]['primitives'][0]
    pos = acc(p['attributes']['POSITION']).astype(np.float64); uv = acc(p['attributes']['TEXCOORD_0']); idx = acc(p['indices']).reshape(-1, 3).astype(np.int64)
    bc = j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
    im = j['images'][j['textures'][bc]['source']]; bv = j['bufferViews'][im['bufferView']]
    tex = Image.open(io.BytesIO(blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB')
    return pos, uv, idx, np.asarray(tex)


def pieces(pos, idx):
    par = list(range(len(pos)))
    def find(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    key = {}
    for i, v in enumerate(map(tuple, np.round(pos, 4))):
        key.setdefault(v, i)
        if key[v] != i: par[find(i)] = find(key[v])
    for t in idx: par[find(t[1])] = find(t[0]); par[find(t[2])] = find(t[0])
    comp = {}
    for k, t in enumerate(idx): comp.setdefault(find(t[0]), []).append(k)
    out = [np.array(v) for v in comp.values() if len(v) > 300]
    out.sort(key=lambda ks: pos[np.unique(idx[ks].ravel())][:, 0].min())
    return out


def simplify(P, T, target):
    """Cluster the vertices on a grid; returns (new vertex positions, triangles as vertex triples, original triangle -> new triangle or -1)."""
    lo = P.min(0); size = (P.max(0) - lo).max()
    best = None
    lo_s, hi_s = size / 400, size / 2.5
    for _ in range(22):
        cell = (lo_s * hi_s) ** 0.5
        q = np.floor((P - lo) / cell).astype(np.int64)
        key = (q[:, 0] * 100003 + q[:, 1]) * 100003 + q[:, 2]
        uk, inv = np.unique(key, return_inverse=True)
        c = inv[T]
        ok = (c[:, 0] != c[:, 1]) & (c[:, 1] != c[:, 2]) & (c[:, 0] != c[:, 2])
        tri = np.sort(c[ok], axis=1)
        n = len(np.unique(tri, axis=0))
        best = (cell, inv, uk, c, ok)
        if n > target: lo_s = cell
        else: hi_s = cell
    cell, inv, uk, c, ok = best
    cnt = np.bincount(inv, minlength=len(uk)).astype(np.float64)
    NP = np.zeros((len(uk), 3))
    for k in range(3): NP[:, k] = np.bincount(inv, weights=P[:, k], minlength=len(uk)) / cnt
    return NP, c, ok


def main():
    packs = {}
    for name, path in zip(('urban', 'street', 'nature'), sys.argv[1:4]):
        pos, uv, idx, tex = load(path)
        packs[name] = (pos, uv, idx, tex, pieces(pos, idx))
    import os
    os.makedirs('public/models/props', exist_ok=True)
    for key, (pack, n, height, target, yaw, fit) in SPEC.items():
        pos, uv, idx, tex, ps = packs[pack]
        ks = ps[n]; T = idx[ks]
        vs = np.unique(T.ravel()); remap = np.zeros(len(pos), np.int64); remap[vs] = np.arange(len(vs))
        P = pos[vs]; T = remap[T]
        # colour of every original triangle from the texture at its uv centroid
        th, tw = tex.shape[:2]
        u = uv[idx[ks]].mean(1)
        col = tex[np.clip((u[:, 1] * th).astype(int), 0, th - 1), np.clip((u[:, 0] * tw).astype(int), 0, tw - 1)].astype(np.float64)
        NP, c, ok = simplify(P, T, target)
        tri = np.sort(c[ok], axis=1)
        ut, inv = np.unique(tri, axis=0, return_inverse=True)
        cols = np.zeros((len(ut), 3)); cn = np.bincount(inv, minlength=len(ut)).astype(np.float64)
        for k in range(3): cols[:, k] = np.bincount(inv, weights=col[ok][:, k], minlength=len(ut)) / cn
        # keep the winding of the original triangles: take it from the first member of each group
        first = np.zeros(len(ut), np.int64); first[inv[::-1]] = np.arange(len(inv))[::-1]
        oc = c[ok][first]
        a = NP[oc[:, 1]] - NP[oc[:, 0]]; b = NP[oc[:, 2]] - NP[oc[:, 0]]
        # the original triangle's winding: compare the new face normal with the old one
        old = T[ok][first]
        oa = P[old[:, 1]] - P[old[:, 0]]; ob = P[old[:, 2]] - P[old[:, 0]]
        flip = np.einsum('ij,ij->i', np.cross(a, b), np.cross(oa, ob)) < 0
        oc[flip] = oc[flip][:, [0, 2, 1]]
        V = NP[oc]                                          # (n, 3, 3)
        # turned, then to metres: the height as asked and, when `fit` is given, the width and depth too; the foot of the prop (not the middle of its box) at the origin
        t = np.radians(yaw); R = np.array([[np.cos(t), 0, np.sin(t)], [0, 1, 0], [-np.sin(t), 0, np.cos(t)]])
        V = V @ R.T
        flat = V.reshape(-1, 3)
        lo = flat.min(0); hi = flat.max(0)
        sy = height / (hi[1] - lo[1])
        sx, sz = (fit[0] / (hi[0] - lo[0]), fit[1] / (hi[2] - lo[2])) if fit else (sy, sy)
        foot = flat[flat[:, 1] < lo[1] + 0.04 * (hi[1] - lo[1])]
        origin = np.array([(foot[:, 0].min() + foot[:, 0].max()) / 2, lo[1], (foot[:, 2].min() + foot[:, 2].max()) / 2])
        V = (V - origin) * np.array([sx, sy, sz])
        out = 'public/models/props/%s.wpn' % key
        with open(out, 'wb') as f:
            f.write(b'WPN1' + struct.pack('<I', len(V)) + V.astype('<f4').tobytes() + np.clip(cols, 0, 255).astype(np.uint8).tobytes())
        ext = V.reshape(-1, 3).max(0) - V.reshape(-1, 3).min(0)
        print('%-10s %5d triangles (of %6d)  %5d KB  size %s' % (key, len(V), len(ks), (8 + V.nbytes // 2 + len(V) * 3) // 1024, np.round(ext, 2)))


if __name__ == '__main__':
    main()
