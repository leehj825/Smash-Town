import * as THREE from 'three';
import { paletteMaterial } from './geo';

/**
 * Surface detail for the whole world, drawn in the shader from the world position (no image files, no UVs needed): grass patches and blades, sand
 * ripples, wood grain, brick courses on walls, paving slabs, and a fine grain on everything else. What a surface is (grass, sand, wood, wall,
 * pavement) is read from its vertex colour and its direction, so every part of the city, the outskirts and the shops gets it. The fine detail fades
 * out with distance (it would only shimmer), and the window texture of the buildings keeps its glass free of bricks.
 */
const COMMON = /* glsl */ `
varying vec3 vDW; varying vec3 vDN;
uniform sampler2D uDM; uniform vec4 uDR;
float dh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float dn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dh(i), dh(i + vec2(1.0, 0.0)), f.x), mix(dh(i + vec2(0.0, 1.0)), dh(i + vec2(1.0, 1.0)), f.x), f.y); }
// the kind of wall each district has: 0 beach stucco, 1 harbor corrugated metal, 2 old town brick, 3 downtown concrete panels, 4/5/9 clapboard siding, 6 plaza stone blocks, 8 forest planks
float wallStyle(vec2 s, float st, float near){
  if (st > 1.5 && st < 2.5) {                       // brick
    float row = floor(s.y / 0.36), bu = s.x / 0.78 + mod(row, 2.0) * 0.5;
    vec2 cell = vec2(fract(bu), fract(s.y / 0.36));
    float mortar = max(step(cell.x, 0.05), step(cell.y, 0.1));
    return mix(0.9 + 0.2 * dh(vec2(floor(bu), row)), 0.72, mortar);
  } else if (st > 2.5 && st < 3.5) {                // concrete panels with seams and a few darker panels
    vec2 p = vec2(s.x / 3.0, s.y / 1.6); vec2 f = fract(p);
    float seam = max(step(f.x, 0.02), step(f.y, 0.035));
    float tone = 0.95 + 0.07 * dh(floor(p)) + 0.03 * (dn(s * 3.0) - 0.5) * near;
    return mix(tone, 0.82, seam);
  } else if (st > 0.5 && st < 1.5) {                // corrugated metal
    float rib = 0.5 + 0.5 * sin(s.x * 34.0);
    float panel = step(fract(s.y / 2.4), 0.012);
    return (0.95 + 0.07 * mix(0.5, rib, near)) * mix(1.0, 0.85, panel) * (0.97 + 0.04 * dn(vec2(s.x * 0.7, s.y * 0.15)));
  } else if (st > 5.5 && st < 6.5) {                // stone blocks
    float row = floor(s.y / 0.6), bu = s.x / 1.4 + mod(row, 2.0) * 0.5;
    vec2 cell = vec2(fract(bu), fract(s.y / 0.6));
    float joint = max(step(cell.x, 0.025), step(cell.y, 0.045));
    return mix(0.88 + 0.2 * dh(vec2(floor(bu), row)) + 0.06 * (dn(s * 9.0) - 0.5) * near, 0.7, joint);
  } else if (st > 7.5 && st < 8.5) {                // vertical planks
    float bu = s.x / 0.32; float board = floor(bu);
    return mix((0.94 + 0.1 * dh(vec2(board, 7.0))) * (0.98 + 0.03 * dn(vec2(s.x * 30.0, s.y * 0.8))), 0.8, step(fract(bu), 0.05));
  } else if (st < 0.5) {                             // stucco
    return 0.95 + 0.1 * dn(s * 5.0) + (dn(s * 22.0) - 0.5) * 0.06 * near;
  }
  // clapboard siding (suburb, park, and everything outside the city)
  float pv = s.y / 0.24, b = fract(pv);
  return (0.92 + 0.1 * b) * mix(1.0, 0.82, step(b, 0.06)) * (0.97 + 0.05 * dn(vec2(s.x * 0.8, floor(pv))));
}
float surfaceDetail(vec3 c, vec3 wp, vec3 n, float wallness){
  float dist = length(wp - cameraPosition);
  float near = 1.0 - smoothstep(45.0, 170.0, dist);
  float mid = 1.0 - smoothstep(120.0, 380.0, dist);
  float up = smoothstep(0.5, 0.8, n.y);
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float sat = (mx - mn) / (mx + 0.001), lum = dot(c, vec3(0.3, 0.59, 0.11));
  float green = step(c.r * 1.02, c.g) * step(c.b * 1.1, c.g) * smoothstep(0.1, 0.25, sat);
  float sandy = step(c.b * 1.12, c.g) * step(c.g, c.r * 1.03) * smoothstep(0.1, 0.3, sat) * smoothstep(0.5, 0.72, lum);
  float brown = step(c.g, c.r) * step(c.b * 1.12, c.g) * smoothstep(0.25, 0.45, sat) * (1.0 - smoothstep(0.45, 0.65, lum));
  #ifdef FORCE_GRASS
  green = 1.0; sandy = 0.0; brown = 0.0;
  #endif
  #ifdef FORCE_SAND
  sandy = 1.0; green = 0.0; brown = 0.0;
  #endif
  float f = 1.0;
  // a fine grain on everything
  f *= 0.95 + 0.09 * dn(wp.xz * 2.1 + wp.y * 1.3) + 0.05 * (dn(wp.xz * 8.0 + wp.y * 5.0) - 0.5) * near;
  // grass: big patches of lighter and darker, blades up close
  float pch = dn(wp.xz * 0.08) * 0.55 + dn(wp.xz * 0.4) * 0.45;
  float blade = dn(vec2(wp.x * 17.0, wp.z * 13.0)) * dn(vec2(wp.z * 9.0 + 5.0, wp.x * 7.0));
  f *= mix(1.0, 0.72 + 0.5 * pch + (blade - 0.2) * 0.9 * near + (dn(wp.xz * 40.0) - 0.5) * 0.25 * near, green);
  // sand: ripples
  float rip = 0.5 + 0.5 * sin(wp.x * 1.7 + wp.z * 0.6 + dn(wp.xz * 0.35) * 9.0);
  f *= mix(1.0, 0.84 + 0.2 * dn(wp.xz * 0.12) + 0.1 * dn(wp.xz * 0.7) + 0.1 * rip * mid + (dn(wp.xz * 15.0) - 0.5) * 0.12 * near, sandy * up);
  // wood: boards and streaks
  vec2 side = abs(n.x) > abs(n.z) ? vec2(wp.z, wp.y) : vec2(wp.x, wp.y);
  vec2 wu = mix(side, wp.xz, up);
  float board = (0.94 + 0.1 * dh(vec2(floor(wu.x * 2.5), 3.0))) * (0.97 + 0.04 * dn(vec2(wu.x * 36.0, wu.y * 1.1)));
  f *= mix(1.0, board, brown);
  // walls: courses of bricks on the upright faces
  float vert = (1.0 - up) * smoothstep(0.0, 0.4, 1.0 - abs(n.y));
  float wallW = vert * (1.0 - green) * (1.0 - brown) * (1.0 - sandy) * wallness * step(0.35, wp.y);
  vec2 duv = (wp.xz - uDR.xy) / uDR.zw;
  float dst = (duv.x > 0.0 && duv.x < 1.0 && duv.y > 0.0 && duv.y < 1.0) ? floor(texture2D(uDM, duv).r * 255.0 + 0.5) : 255.0;
  float wall = wallStyle(side, dst > 8.5 ? 9.0 : dst, near);
  float stain = 0.94 + 0.08 * dn(vec2(side.x * 0.3, side.y * 0.3));
  float grime = 1.0 - 0.15 * (1.0 - smoothstep(0.0, 2.2, wp.y));
  f *= mix(1.0, mix(0.9, wall, near) * stain * grime, wallW * mid);
  // pavement: slabs on light grey flat ground
  float snow = smoothstep(0.78, 0.9, lum) * (1.0 - smoothstep(0.1, 0.22, sat));
  float pave = up * (1.0 - smoothstep(0.08, 0.2, sat)) * smoothstep(0.45, 0.7, lum) * (1.0 - green) * (1.0 - snow);
  f *= mix(1.0, 0.9 + 0.14 * dn(wp.xz * 0.35) + 0.08 * dn(wp.xz * 3.0) + (dn(wp.xz * 20.0) - 0.5) * 0.1 * near, snow * up);
  vec2 sp = wp.xz * 0.5; vec2 sf = fract(sp);
  float seam = max(step(sf.x, 0.025), step(sf.y, 0.025));
  f *= mix(1.0, mix(0.96, 0.74, seam) * (0.92 + 0.16 * dh(floor(sp))), pave * near);
  // roofs and other flat tops: gravel
  f *= mix(1.0, 0.86 + 0.22 * dn(wp.xz * 5.0) + (dn(wp.xz * 21.0) - 0.5) * 0.3 * near, up * (1.0 - green) * (1.0 - sandy) * (1.0 - pave) * (1.0 - brown) * (1.0 - snow));
  return f;
}
`;

/** Which district is where (one texel per 4 m, R = district id; 255 = outside the city), so every district can have its own kind of wall. */
const DM = { map: { value: new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat) }, rect: { value: new THREE.Vector4(0, 0, 1, 1) } };
DM.map.value.needsUpdate = true;
const DISTRICT_IDS = ['beach', 'harbor', 'oldtown', 'downtown', 'suburb', 'park', 'plaza', 'water', 'forest'];
export function setDistrictMap(lots: { x0: number; x1: number; z0: number; z1: number; district: string }[], x0: number, z0: number, x1: number, z1: number): void {
  const T = 4, w = Math.ceil((x1 - x0) / T), h = Math.ceil((z1 - z0) / T), data = new Uint8Array(w * h).fill(255);
  for (const l of lots) {
    const id = DISTRICT_IDS.indexOf(l.district); if (id < 0) continue;
    for (let j = Math.max(0, Math.floor((l.z0 - z0) / T)); j < Math.min(h, Math.ceil((l.z1 - z0) / T)); j++) for (let i = Math.max(0, Math.floor((l.x0 - x0) / T)); i < Math.min(w, Math.ceil((l.x1 - x0) / T)); i++) data[j * w + i] = id;
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  DM.map.value = t; DM.rect.value.set(x0, z0, x1 - x0, z1 - z0);
}

export interface SurfaceOptions { grass?: boolean; sand?: boolean }

/** Add the surface detail to a vertex-coloured (or plainly coloured) standard material. */
export function patchSurface<T extends THREE.MeshStandardMaterial>(mat: T, opts: SurfaceOptions = {}): T {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uDM = DM.map; sh.uniforms.uDR = DM.rect;
    if (opts.grass || opts.sand) sh.defines = { ...(sh.defines ?? {}), [opts.grass ? 'FORCE_GRASS' : 'FORCE_SAND']: '' };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDW; varying vec3 vDN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 dwp = vec4(transformed, 1.0); vec3 dn0 = objectNormal;
        #ifdef USE_INSTANCING
        dwp = instanceMatrix * dwp; dn0 = mat3(instanceMatrix) * dn0;
        #endif
        vDW = (modelMatrix * dwp).xyz; vDN = normalize(mat3(modelMatrix) * dn0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + COMMON)
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef USE_MAP
        float dWall = smoothstep(0.55, 0.9, min(sampledDiffuseColor.r, min(sampledDiffuseColor.g, sampledDiffuseColor.b)));
        #else
        float dWall = 1.0;
        #endif
        float dF = surfaceDetail(diffuseColor.rgb, vDW, normalize(vDN), dWall);
        diffuseColor.rgb = diffuseColor.rgb * dF + (dF - 1.0) * 0.05;`);
  };
  mat.customProgramCacheKey = () => 'surface' + (opts.grass ? 'g' : opts.sand ? 's' : '');
  return mat;
}

/** The shared palette material of the world, with surface detail. */
export function worldMaterial(extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return patchSurface(paletteMaterial(extra));
}
