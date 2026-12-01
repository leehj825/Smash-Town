#!/usr/bin/env python3
"""Packs model_check's weapon .cmf files (data/weapons/*.cmf, from the weapons pack) into small files for the game: public/models/weapons/<name>.wpn.

usage:  python3 tools/pack_weapons.py ../model_check/data/weapons

A .wpn is 'WPN1', the triangle count n (uint32), n*9 float32 positions (unwelded: the game draws them flat-shaded, so there are no normals)
and n*3 uint8 colours (sRGB, one per triangle: the weapon's texture is flat patches, so each triangle takes the colour of its patch).
The positions are in metres, in the model's own axes (barrel along +x for guns, the stick along +y for the bat and the nightstick, top of a gun +y),
with the origin at the point the game holds it by: the grip for a one-handed weapon, the middle of the two grips for a two-handed one.
The numbers are the ones the model_check viewer settled on (viewer.js, GUNS); keep the two in step.
"""
import sys, io, json, struct
import numpy as np
from PIL import Image

# name: (length in metres, grip (x, y) in the normalised model, second grip or None)
SPEC = {'pistol': (0.20, (-0.30, 0.32), None), 'smg': (0.38, (-0.07, 0.42), (0.26, 0.55)), 'shotgun': (0.95, (-0.25, 0.13), (0.22, 0.12)),
        'paintball_gun': (0.70, (-0.20, 0.30), (0.12, 0.43)), 'rocket_launcher': (0.90, (-0.04, 0.16), (0.12, 0.16)),
        'grenade': (0.10, (0.0, 0.5), None), 'bat': (0.85, (0.0, 0.15), None), 'baton': (0.60, (-0.10, 0.17), None)}
STICKS = ('bat', 'baton')


def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[8:12])[0]; h = json.loads(b[12:12 + n]); d = b[12 + n:]
    def st(name, dt):
        s = h['streams'][name]; return np.frombuffer(d, dt, s['count'] * s['per'], s['offset']).reshape(-1, s['per'])
    t = h['textures']['base']; tex = np.asarray(Image.open(io.BytesIO(d[t['offset']:t['offset'] + t['length']])).convert('RGB'))
    return st('position', '<f4'), st('uv', '<f4'), st('index', '<u4').reshape(-1, 3), tex, h.get('weapon', {})


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else '../model_check/data/weapons'
    for name, (length, g1, g2) in SPEC.items():
        P, UV, I, tex, wh = load('%s/%s.cmf' % (src, name))
        if wh.get('grip') and name not in STICKS:   # the model's own header says how it is held (the guns were turned straight by model_check's tools/weapons_to_cmf.py)
            length, g1, g2 = wh['len'], tuple(wh['grip']), (tuple(wh['two']) if wh.get('two') else None)
        if name in STICKS:                                   # the stick's own axis at the grip height, so the hand closes round the handle
            sel = np.abs(P[:, 1] - g1[1]) < 0.03
            ox = float(P[sel, 0].mean()) if sel.any() else 0.0
            origin = np.array([ox, g1[1], 0.0], np.float32)
        else:
            gx, gy = ((g1[0] + g2[0]) / 2, (g1[1] + g2[1]) / 2) if g2 else g1
            origin = np.array([gx, gy, 0.0], np.float32)
        tri = P[I]                                            # (n, 3, 3)
        pos = ((tri - origin) * length).astype('<f4')
        col = np.zeros((len(I), 3), np.uint8)
        for k, t in enumerate(I):
            u = UV[t].mean(0); col[k] = tex[min(tex.shape[0] - 1, int(u[1] * tex.shape[0])), min(tex.shape[1] - 1, int(u[0] * tex.shape[1]))]
        out = 'public/models/weapons/%s.wpn' % name
        with open(out, 'wb') as f:
            f.write(b'WPN1' + struct.pack('<I', len(I)) + pos.tobytes() + col.tobytes())
        print(out, len(I), 'triangles', (8 + pos.nbytes + col.nbytes) // 1024, 'KB')


if __name__ == '__main__':
    main()
