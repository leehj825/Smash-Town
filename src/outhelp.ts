import * as THREE from 'three';

export type P = { x: number; z: number };

/** A flat strip along a polyline (the road surface, a verge, a dashed line): triangles facing up. */
export function ribbon(pts: P[], hw: number, y: number, closed: boolean, off = 0, keep?: (i: number) => boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const n = pts.length;
  const L = (i: number): [number, number, number, number] => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    let tx = b.x - a.x, tz = b.z - a.z;
    const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const nx = -tz, nz = tx;
    const p = pts[i];
    return [p.x + nx * (off - hw), p.z + nz * (off - hw), p.x + nx * (off + hw), p.z + nz * (off + hw)];
  };
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    if (keep && !keep(i)) continue;
    const a = L(i), b = L((i + 1) % n);
    const tri = (x0: number, z0: number, x1: number, z1: number, x2: number, z2: number) => {
      const cy = (x1 - x0) * (z2 - z0) - (z1 - z0) * (x2 - x0);   // sign of the up component of the normal
      if (cy > 0) pos.push(x0, y, z0, x2, y, z2, x1, y, z1); else pos.push(x0, y, z0, x1, y, z1, x2, y, z2);
    };
    tri(a[0], a[1], a[2], a[3], b[0], b[1]);
    tri(a[2], a[3], b[2], b[3], b[0], b[1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}

export function disc(x: number, z: number, r: number, y: number): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(r, 18); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return g;
}

/** Evenly spaced points along a smooth curve through the given control points. */
export function sampleCurve(ctrl: P[], closed: boolean, step: number): P[] {
  const c = new THREE.CatmullRomCurve3(ctrl.map((p) => new THREE.Vector3(p.x, 0, p.z)), closed, 'centripetal');
  const n = Math.max(2, Math.round(c.getLength() / step));
  const pts = c.getSpacedPoints(n).map((v) => ({ x: v.x, z: v.z }));
  if (closed) pts.pop();
  return pts;
}

export function signTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, 256, 64);
  g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(4, 4, 248, 56);
  g.fillStyle = fg; g.font = '800 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 34, 232);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.35, 'rgba(255,214,140,0.55)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

