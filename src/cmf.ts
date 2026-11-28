/**
 * Reader for the common model file (.cmf, version 1: see model_check/docs/CMF.md): one rigged, skinned character with its bones, rest joints,
 * mesh, skin weights and textures. Ported from model_check's src/cmf.js (decode only).
 */
export interface CmfModel {
  name: string;
  nv: number;
  nt: number;
  headTop: number;
  bones: string[];
  parents: Record<string, string | null>;
  joints: Record<string, [number, number, number]>;
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  skinIndex: Uint8Array;
  skinWeight: Float32Array;
  index: Uint32Array;
  /** Encoded image bytes by kind ('base', 'emissive'). */
  textures: Record<string, { mime: string; bytes: Uint8Array }>;
}

const ARRAY = { float32: Float32Array, uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array, int8: Int8Array, int16: Int16Array } as const;

export function decodeCmf(buffer: ArrayBuffer): CmfModel {
  if (buffer.byteLength < 12) throw new Error(`not a .cmf file: only ${buffer.byteLength} bytes`);
  const dv = new DataView(buffer);
  for (let i = 0; i < 4; i++) if (dv.getUint8(i) !== 'CMF1'.charCodeAt(i)) throw new Error('not a .cmf file');
  if (dv.getUint32(4, true) > 1) throw new Error('.cmf version is newer than this reader');
  const headerLen = dv.getUint32(8, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 12, headerLen)));
  const base = 12 + headerLen;
  const model: Record<string, unknown> = { name: header.name, nv: header.nv, nt: header.nt, headTop: header.headTop, bones: header.bones, parents: header.parents, joints: header.joints, textures: {} };
  for (const [name, s] of Object.entries(header.streams as Record<string, { type: keyof typeof ARRAY; offset: number; length: number }>)) {
    const Type = ARRAY[s.type];
    model[name] = Type.from(new Type(buffer.slice(base + s.offset, base + s.offset + s.length)));
  }
  for (const [kind, t] of Object.entries((header.textures ?? {}) as Record<string, { mime: string; offset: number; length: number }>)) {
    (model.textures as CmfModel['textures'])[kind] = { mime: t.mime, bytes: new Uint8Array(buffer, base + t.offset, t.length) };
  }
  return model as unknown as CmfModel;
}
