// Step 2 of the props: reduces each prop of tools/_props_work (see pack_props.py) with meshoptimizer, keeping its uvs, and writes public/models/props/<key>.prp
//   node tools/simplify_props.mjs
// .prp: 'PRP1', uint32 vertex count, uint32 index count, float32 positions (3 per vertex), float32 uvs (2 per vertex), uint16 indices
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';

const here = path.dirname(fileURLToPath(import.meta.url));
const work = path.join(here, '_props_work');
await MeshoptSimplifier.ready;
fs.mkdirSync(path.join(here, '..', 'public', 'models', 'props'), { recursive: true });
for (const f of fs.readdirSync(work).filter((n) => n.endsWith('.bin'))) {
  const key = f.replace('.bin', '');
  const b = fs.readFileSync(path.join(work, f));
  const nv = b.readUInt32LE(0), ni = b.readUInt32LE(4), target = b.readUInt32LE(8);
  const pos = new Float32Array(b.buffer.slice(b.byteOffset + 12, b.byteOffset + 12 + nv * 12));
  const uv = new Float32Array(b.buffer.slice(b.byteOffset + 12 + nv * 12, b.byteOffset + 12 + nv * 20));
  const idx = new Uint32Array(b.buffer.slice(b.byteOffset + 12 + nv * 20, b.byteOffset + 12 + nv * 20 + ni * 4));
  const write = (suffix, tgt) => {
    const want = Math.min(ni, Math.max(3, Math.floor(tgt / 3) * 3));
    // the uvs count as much as the positions do (a unit of uv is the whole texture: the weight makes a seam cost about as much as moving a vertex by 3% of the size)
    const [out] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, uv, 2, [2.0, 2.0], null, want, 0.5, []);
    const remap = new Map(); const np = [], nu = [], ni2 = [];
    for (const i of out) {
      let j = remap.get(i);
      if (j === undefined) { j = remap.size; remap.set(i, j); np.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nu.push(uv[i * 2], uv[i * 2 + 1]); }
      ni2.push(j);
    }
    const n = remap.size;
    const head = Buffer.alloc(12); head.write('PRP1', 0, 'ascii'); head.writeUInt32LE(n, 4); head.writeUInt32LE(ni2.length, 8);
    const pb = Buffer.from(new Float32Array(np).buffer), ub = Buffer.from(new Float32Array(nu).buffer);
    const ib = Buffer.from((n < 65536 ? new Uint16Array(ni2) : new Uint32Array(ni2)).buffer);
    const flag = Buffer.alloc(1); flag[0] = n < 65536 ? 2 : 4;
    fs.writeFileSync(path.join(here, '..', 'public', 'models', 'props', key + suffix + '.prp'), Buffer.concat([head, flag, Buffer.alloc(3), pb, ub, ib]));
    return [out.length / 3, n];
  };
  const [tris, n] = write('', target);
  const [ltris] = write('.lod', Math.max(90, Math.round(target * 0.1)));   // (the far version: a tenth of the triangles)
  console.log(key.padEnd(10), String(ni / 3).padStart(6), '->', String(tris).padStart(5), 'triangles', n, 'vertices; far version', ltris);
}
