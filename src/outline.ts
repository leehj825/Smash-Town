import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * A thin cartoon line around everything, drawn from the depth of the scene (one extra full-screen pass, nothing is drawn twice): a line where the depth jumps (the
 * outline of a person, a car, a building against the street) and where the surface bends (the corners of a wall, the edge of a box). Planes are straight in
 * 1/depth across the screen, so the second difference of 1/depth is zero on a flat wall at any angle and large only at an edge. Lines fade out with distance.
 */
export class OutlinePass extends Pass {
  private quad: FullScreenQuad;
  private mat: THREE.ShaderMaterial;
  /** The width of the line in pixels (at 1 device pixel per pixel). */
  thickness = 1.0;
  /** The strength set by the player (1 = the default). */
  static readonly DAY = new THREE.Color(0x14182a); static readonly DUSK = new THREE.Color(0x3a2018); static readonly NIGHT = new THREE.Color(0x1a2a5e);
  /** The ink follows the time of day: navy by day, warm brown at dawn and dusk, a deep blue at night (so the lines never look like black stickers on a dark scene). */
  setHour(hour: number): void {
    const h = ((hour % 24) + 24) % 24;
    const bump = (c: number, w: number) => Math.max(0, 1 - Math.abs(h - c) / w);
    const dusk = Math.max(bump(6, 1.3), bump(18.5, 1.5));
    const night = h >= 20 || h < 4.5 ? 1 : h >= 19 ? h - 19 : h < 5.5 ? 5.5 - h : 0;
    const c = this.mat.uniforms.ink.value as THREE.Color;
    c.copy(OutlinePass.DAY).lerp(OutlinePass.DUSK, Math.min(1, dusk)).lerp(OutlinePass.NIGHT, Math.min(1, night));
  }
  set scale(k: number) { this.mat.uniforms.strength.value = 0.42 * k; }

  constructor(private camera: THREE.PerspectiveCamera) {
    super();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: null }, tDepth: { value: null }, texel: { value: new THREE.Vector2(1, 1) },
        near: { value: camera.near }, far: { value: camera.far }, strength: { value: 0.42 }, fadeA: { value: 60 }, fadeB: { value: 220 }, thick: { value: 1 },
        ink: { value: new THREE.Color(0x14182a) },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tColor, tDepth; uniform vec2 texel; uniform float near, far, strength, fadeA, fadeB, thick; uniform vec3 ink;
        varying vec2 vUv;
        float viewZ(vec2 uv) { float d = texture2D(tDepth, uv).x; return (near * far) / (far - d * (far - near)); }
        void main() {
          vec4 c = texture2D(tColor, vUv);
          // a stray NaN or infinite pixel would spread through the bloom and blank the whole screen: it is replaced by black here
          if (!(c.r >= 0.0 && c.r < 1e4 && c.g >= 0.0 && c.g < 1e4 && c.b >= 0.0 && c.b < 1e4)) c = vec4(0.0, 0.0, 0.0, 1.0);
          vec2 o = texel * thick;
          float zc = viewZ(vUv);
          float zl = viewZ(vUv - vec2(o.x, 0.0)), zr = viewZ(vUv + vec2(o.x, 0.0)), zu = viewZ(vUv + vec2(0.0, o.y)), zd = viewZ(vUv - vec2(0.0, o.y));
          float ic = 1.0 / zc;
          // second difference of 1/z along x and along y: zero on a flat surface, big at a silhouette or a crease
          float lx = abs(1.0 / zl + 1.0 / zr - 2.0 * ic), ly = abs(1.0 / zu + 1.0 / zd - 2.0 * ic);
          float e = max(lx, ly) / ic;
          // the sky (the far plane) has no lines, and a line fades with distance
          float edge = smoothstep(0.02, 0.06, e) * (1.0 - smoothstep(fadeA, fadeB, zc)) * step(zc, far * 0.9);
          // painted details (window frames, panels, signs, faces): a jump in brightness between neighbours, only near and only where it is strong
          float lc = dot(c.rgb, vec3(0.299, 0.587, 0.114));
          float ll = dot(texture2D(tColor, vUv - vec2(o.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114)), lr = dot(texture2D(tColor, vUv + vec2(o.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
          float lu = dot(texture2D(tColor, vUv + vec2(0.0, o.y)).rgb, vec3(0.299, 0.587, 0.114)), ld = dot(texture2D(tColor, vUv - vec2(0.0, o.y)).rgb, vec3(0.299, 0.587, 0.114));
          float g = max(abs(lr - ll), abs(lu - ld)) / (lc + 0.12);
          float paint = smoothstep(0.38, 0.8, g) * (1.0 - smoothstep(18.0, 55.0, zc)) * step(zc, far * 0.9) * (1.0 - edge);
          c.rgb = mix(c.rgb, c.rgb * ink * 2.2, edge * strength + paint * strength * 0.7);
          gl_FragColor = c;
        }`,
      depthTest: false, depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.mat);
  }

  setSize(w: number, h: number): void { this.mat.uniforms.texel.value.set(1 / w, 1 / h); }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    const u = this.mat.uniforms;
    u.tColor.value = readBuffer.texture; u.tDepth.value = readBuffer.depthTexture;
    u.near.value = this.camera.near; u.far.value = this.camera.far;
    u.thick.value = this.thickness * (readBuffer.width / Math.max(1, window.innerWidth)) ;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}
