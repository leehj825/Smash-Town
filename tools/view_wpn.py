#!/usr/bin/env python3
"""A contact sheet of packed models (.wpn): each seen from a corner, flat shaded, both faces drawn. usage: python3 tools/view_wpn.py out.png a.wpn b.wpn ..."""
import struct, sys
import numpy as np
from PIL import Image, ImageDraw


def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]
    V = np.frombuffer(b, '<f4', n * 9, 8).reshape(n, 3, 3).astype(np.float64)
    C = np.frombuffer(b, np.uint8, n * 3, 8 + n * 36).reshape(n, 3).astype(np.float64)
    return V, C


def draw(V, C, S, yaw=0.6, pitch=0.35):
    cy, sy, cp, sp = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch)
    R = np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]])
    P = V.reshape(-1, 3) @ R.T
    Rp = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    P = (P @ Rp.T).reshape(-1, 3, 3)
    lo = P.reshape(-1, 3).min(0); hi = P.reshape(-1, 3).max(0)
    s = (S - 30) / max(hi[0] - lo[0], hi[1] - lo[1])
    img = Image.new('RGB', (S, S), (238, 240, 244)); d = ImageDraw.Draw(img)
    N = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    shade = 0.55 + 0.45 * np.abs(N[:, 2])
    order = np.argsort(P[:, :, 2].mean(1))                # far first (the camera looks down -z in this frame: larger z is nearer)
    for k in order:
        col = tuple(int(min(255, c * shade[k])) for c in C[k])
        d.polygon([(15 + (v[0] - lo[0]) * s, S - 15 - (v[1] - lo[1]) * s) for v in P[k]], fill=col)
    return img


if __name__ == '__main__':
    out, files = sys.argv[1], sys.argv[2:]
    S = 300; cols = 6; rows = (len(files) + cols - 1) // cols
    sheet = Image.new('RGB', (S * cols, S * rows), 'white'); d = ImageDraw.Draw(sheet)
    for i, f in enumerate(files):
        V, C = read(f)
        sheet.paste(draw(V, C, S), ((i % cols) * S, (i // cols) * S))
        d.text(((i % cols) * S + 6, (i // cols) * S + 4), '%s %d' % (f.split('/')[-1].replace('.wpn', ''), len(V)), fill='red')
    sheet.save(out)
