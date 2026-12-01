#!/usr/bin/env python3
"""Cuts the props out of the three prop packs (urban, street and nature: one glb each, many props on one 8192 texture) for the game.

usage:  python3 tools/pack_props.py <urban.glb> <street.glb> <nature.glb>
then:   node tools/simplify_props.mjs

Step 1 (this script): every prop is a connected piece of its pack's mesh. It is turned (long side along x, the facing the game's prop has), scaled to the
size of the prop it replaces (ONE scale for the three axes) and put on the ground at the origin; its vertices, uvs and triangles go to a work folder
(tools/_props_work/<key>.bin). Each pack's texture is shrunk to 2048 and saved as public/models/props/<pack>.jpg (the props keep their own uvs, so they look
as they do in the pack: the three packs use the whole texture for all their props, which is why one texture per pack is shared by its props).
Step 2 (simplify_props.mjs): meshoptimizer reduces each prop to its target number of triangles while keeping the uvs, and writes
public/models/props/<key>.prp ('PRP1', vertex count, index count, float32 positions, float32 uvs, uint16 indices).
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image

# key: (pack, piece number by x order among the pieces of over 300 triangles, height in metres, target triangles, yaw in degrees, long side in metres or None)
SPEC = {
    # urban pack
    'crane': ('urban', 0, 17.5, 5000, 90, None),
    'newsstand': ('urban', 1, 1.4, 2400, 180, 1.7),
    'barrier': ('urban', 2, 1.07, 1200, 180, 1.8),
    'trash': ('urban', 3, 0.94, 700, 0, None),
    'cone': ('urban', 4, 0.64, 500, 0, None),
    'dumpster': ('urban', 5, 1.2, 1600, 180, 2.3),
    # street pack
    'hydrant': ('street', 0, 0.92, 900, 0, None),
    'lamp': ('street', 1, 7.15, 1000, 0, None),
    'mailbox': ('street', 2, 1.41, 1000, 180, None),
    'bollard': ('street', 5, 0.92, 450, 0, None),
    'sign': ('street', 6, 3.2, 1500, 180, None),
    'busstop': ('street', 8, 3.25, 4500, 180, 3.75),
    'bikerack': ('street', 9, 0.82, 2400, 0, 2.1),
    # nature pack
    'flower': ('nature', 0, 0.4, 900, 0, 0.6),
    'palm': ('nature', 1, 7.96, 1300, 0, None),
    'tree': ('nature', 3, 5.56, 1300, 0, None),
    'grass': ('nature', 4, 0.59, 700, 0, 0.8),
    'planter': ('nature', 6, 1.29, 1200, 180, 1.4),
    'pine': ('nature', 7, 6.3, 1000, 0, None),
    'bush': ('nature', 8, 1.0, 1200, 0, 1.5),
    'bench': ('nature', 9, 0.99, 1500, 180, 1.84),
}
TEX = 2048


def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); blob = b[20 + n + 8:]
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
        ct = {5126: 'f4', 5123: 'u2', 5125: 'u4'}[a['componentType']]; nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(blob, ct, a['count'] * nc, bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, nc)
    p = j['meshes'][0]['primitives'][0]
    pos = acc(p['attributes']['POSITION']).astype(np.float64); uv = acc(p['attributes']['TEXCOORD_0']).astype(np.float64); idx = acc(p['indices']).reshape(-1, 3).astype(np.int64)
    bc = j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']
    im = j['images'][j['textures'][bc]['source']]; bv = j['bufferViews'][im['bufferView']]
    tex = Image.open(io.BytesIO(blob[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB')
    return pos, uv, idx, tex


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


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    work = os.path.join(here, '_props_work'); os.makedirs(work, exist_ok=True)
    os.makedirs('public/models/props', exist_ok=True)
    packs = {}
    for name, path in zip(('urban', 'street', 'nature'), sys.argv[1:4]):
        pos, uv, idx, tex = load(path)
        packs[name] = (pos, uv, idx, pieces(pos, idx))
        tex.resize((TEX, TEX), Image.LANCZOS).save('public/models/props/%s.jpg' % name, quality=86, optimize=True)
    meta = {}
    for key, (pack, n, height, target, yaw, fit) in SPEC.items():
        pos, uv, idx, ps = packs[pack]
        ks = ps[n]; T = idx[ks]
        vs = np.unique(T.ravel()); remap = np.zeros(len(pos), np.int64); remap[vs] = np.arange(len(vs))
        P = pos[vs].copy(); U = uv[vs].copy(); T = remap[T]
        if fit:
            # the pack lays some props at an angle: turn the long side of the footprint onto x (principal axis of the outline), then the spec's 0/180
            xz = P[:, [0, 2]] - P[:, [0, 2]].mean(0); w_, v_ = np.linalg.eigh(np.cov(xz.T)); major = v_[:, 1]
            yaw = yaw + np.degrees(np.arctan2(major[1], major[0]))
        t = np.radians(yaw); R = np.array([[np.cos(t), 0, np.sin(t)], [0, 1, 0], [-np.sin(t), 0, np.cos(t)]])
        P = P @ R.T
        if key == 'bench':                                   # the back of the bench (where the upper part sits) is at -z, the seat faces +z
            up = P[P[:, 1] > P[:, 1].min() + 0.6 * np.ptp(P[:, 1])]; low = P[P[:, 1] < P[:, 1].min() + 0.3 * np.ptp(P[:, 1])]
            if up[:, 2].mean() > low[:, 2].mean(): P = P @ np.array([[-1, 0, 0], [0, 1, 0], [0, 0, -1]]).T
        lo = P.min(0); hi = P.max(0)
        sc = fit / max(hi[0] - lo[0], hi[2] - lo[2]) if fit else height / (hi[1] - lo[1])
        foot = P[P[:, 1] < lo[1] + 0.04 * (hi[1] - lo[1])]
        origin = np.array([(foot[:, 0].min() + foot[:, 0].max()) / 2, lo[1], (foot[:, 2].min() + foot[:, 2].max()) / 2])
        P = (P - origin) * sc
        # glTF uvs have v = 0 at the top of the image, as three's flipY = false expects: kept as they are
        with open(os.path.join(work, key + '.bin'), 'wb') as f:
            f.write(struct.pack('<III', len(P), len(T) * 3, target * 3))
            f.write(P.astype('<f4').tobytes()); f.write(U.astype('<f4').tobytes()); f.write(T.astype('<u4').ravel().tobytes())
        meta[key] = pack
        print('%-10s %6d triangles  size %s' % (key, len(T), [round(float(v), 2) for v in (P.max(0) - P.min(0))]))
    json.dump(meta, open(os.path.join(work, 'packs.json'), 'w'))


if __name__ == '__main__':
    main()
