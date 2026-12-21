// Comic book finish: the world is drawn into an offscreen image, then one full screen pass adds
// black ink outlines (where depth jumps), halftone dots in the shadows, and a little extra color punch.
// Lines and dots are drawn in screen space at a fixed size, so they stay crisp and never shimmer.
import * as THREE from 'three';

const vert = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const frag = /* glsl */`
#include <packing>
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform vec2 uRes; uniform float uNear; uniform float uFar; uniform float uLine; uniform float uDot; uniform float uHalftone;
varying vec2 vUv;
float viewZ(vec2 uv) { float d = texture2D(tDepth, uv).x; return -perspectiveDepthToViewZ(d, uNear, uFar); }
void main() {
  vec4 c = texture2D(tColor, vUv);
  vec3 col = c.rgb;
  // ink outlines: compare each pixel's distance with its neighbours
  vec2 px = uLine / uRes;
  float z = viewZ(vUv);
  float zl = viewZ(vUv - vec2(px.x, 0.0)), zr = viewZ(vUv + vec2(px.x, 0.0));
  float zd = viewZ(vUv - vec2(0.0, px.y)), zu = viewZ(vUv + vec2(0.0, px.y));
  // 1/distance changes perfectly evenly across any flat surface, even ground seen at a shallow angle,
  // so a bend in it (checked across and down) means a silhouette or a fold: that is where ink goes
  float w = 1.0 / max(z, 0.001);
  float wl = 1.0 / max(zl, 0.001), wr = 1.0 / max(zr, 0.001), wd = 1.0 / max(zd, 0.001), wu = 1.0 / max(zu, 0.001);
  float bend = max(abs(wl + wr - 2.0 * w), abs(wd + wu - 2.0 * w)) / w;
  float edge = smoothstep(0.035, 0.1, bend);
  edge *= 1.0 - smoothstep(55.0, 140.0, z); // fade lines out far away, where they would only clutter
  if (z > uFar * 0.9) edge = 0.0;
  // halftone: round dots in the shadows, on a 45 degree screen grid, the way comics are printed.
  // Each dot gets one shade, averaged around the middle of its cell, so every dot is a clean circle
  // (no blotches from grass texture) and dots stay apart (no checkerboard on black objects).
  const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
  float lum = dot(col, LUM);
  vec2 g = mat2(0.7071, -0.7071, 0.7071, 0.7071) * (gl_FragCoord.xy / uDot);
  vec2 cell = fract(g) - 0.5; float dist = length(cell);
  float aa = fwidth(dist) * 0.9 + 0.001;
  if (lum < 0.14 && uHalftone > 0.0) { // bright pixels (most of the screen) skip the extra lookups
    vec2 cpx = mat2(0.7071, 0.7071, -0.7071, 0.7071) * (floor(g) + 0.5) * uDot; // the cell's middle, in pixels
    vec2 o = vec2(uDot * 0.3) / uRes, cuv = cpx / uRes;
    float lc = 0.25 * (dot(textureLod(tColor, cuv + o, 0.0).rgb, LUM) + dot(textureLod(tColor, cuv - o, 0.0).rgb, LUM)
                     + dot(textureLod(tColor, cuv + vec2(o.x, -o.y), 0.0).rgb, LUM) + dot(textureLod(tColor, cuv - vec2(o.x, -o.y), 0.0).rgb, LUM));
    float dark = smoothstep(0.075, 0.018, lc) * uHalftone * (1.0 - smoothstep(40.0, 100.0, z));
    dark = floor(dark * 4.0 + 0.5) / 4.0; // a few even sizes, so neighbouring dots match
    float r = sqrt(dark) * 0.36; // never wide enough to touch the next dot
    float dotm = (1.0 - smoothstep(r - aa, r + aa, dist)) * step(0.3, dark); // no lone specks where the shade is borderline
    col *= 1.0 - 0.38 * dotm;
  }
  // ink: a very dark blue-black reads richer than pure black
  col = mix(col, vec3(0.006, 0.008, 0.014), clamp(edge, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
  gl_FragDepth = texture2D(tDepth, vUv).x; // hand the world's depth to the screen, for the name tags drawn after this pass
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // a touch more saturation for that printed look
  float l2 = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  gl_FragColor.rgb = clamp(mix(vec3(l2), gl_FragColor.rgb, 1.12), 0.0, 1.0);
}`;

export class Comic {
  constructor(renderer, quality) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality === 'high' ? 4 : quality === 'medium' ? 2 : 0 });
    this.rt.depthTexture = new THREE.DepthTexture(1, 1); this.rt.depthTexture.type = THREE.UnsignedIntType;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, depthTest: true, depthFunc: THREE.AlwaysDepth, depthWrite: true,
      uniforms: { tColor: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: 0.05 }, uFar: { value: 2500 }, uLine: { value: 1.5 }, uDot: { value: 5 }, uHalftone: { value: 1 } },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false;
    this.qScene = new THREE.Scene(); this.qScene.add(this.quad); this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  setSize(w, h, pr) {
    const W = Math.max(1, Math.round(w * pr)), H = Math.max(1, Math.round(h * pr));
    this.rt.setSize(W, H); this.mat.uniforms.uRes.value.set(W, H);
    this.mat.uniforms.uLine.value = Math.max(1, pr * 0.95); this.mat.uniforms.uDot.value = Math.max(6.5, 5.5 * pr); // dots about 6 screen points apart: big enough to read as print, not grain
  }
  render(scene, camera) {
    const r = this.renderer;
    this.mat.uniforms.uNear.value = camera.near; this.mat.uniforms.uFar.value = camera.far;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    r.setRenderTarget(null); r.clear(); r.render(this.qScene, this.qCam);
  }
}
