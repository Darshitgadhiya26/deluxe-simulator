import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** Soft contact shadows in corners and under objects, worked out from the depth buffer. */
const AO = `varying vec2 vUv; uniform sampler2D tD; uniform mat4 iP, P; uniform vec2 res; uniform float far;
vec3 pos(vec2 u){ float d = texture2D(tD, u).x; vec4 c = iP * vec4(vec3(u, d) * 2. - 1., 1.); return c.xyz / c.w; }
float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){ vec3 p = pos(vUv); if (-p.z > far) { gl_FragColor = vec4(1., 1., 1., 1.); return; }
  vec2 e = 1. / res; vec3 r = pos(vUv + vec2(e.x, 0.)) - p, l = p - pos(vUv - vec2(e.x, 0.)), t = pos(vUv + vec2(0., e.y)) - p, b = p - pos(vUv - vec2(0., e.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
  float R = .22, a = h(gl_FragCoord.xy) * 6.2832, s = 0.; float px = R * P[1][1] * .5 / -p.z; px = min(px, .16);
  for (int i = 0; i < 14; i++) { float f = (float(i) + .5) / 14., q = a + float(i) * 2.39996; vec2 u = vUv + vec2(cos(q) * res.y / res.x, sin(q)) * px * sqrt(f); vec3 v = pos(u) - p; float d = length(v); s += max(0., dot(n, v) / (d + 1e-4) - .12) * smoothstep(R * 1.5, R * .3, d); }
  gl_FragColor = vec4(vec3(clamp(1. - s / 14. * 2.1, 0., 1.)), 1.); }`;
const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 e; uniform float cut; void main(){ vec3 c = vec3(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) c += texture2D(t, vUv + (vec2(x, y) - .5) * 2. * e).rgb; c *= .25; float l = max(c.r, max(c.g, c.b)); if (cut > 0.) c *= max(0., l - cut) / max(l, 1e-4); gl_FragColor = vec4(min(c, vec3(20.)), 1.); }`;
const BLUR = `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`;
const MIX = `varying vec2 vUv; uniform sampler2D t, ao, b0, b1; uniform vec2 e; uniform float time;
void main(){ vec3 c = texture2D(t, vUv).rgb; float a = 0.; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) a += texture2D(ao, vUv + (vec2(x, y) - 1.5) * e).r; a /= 16.;
  float lum = dot(c, vec3(.3, .6, .1)); c *= mix(vec3(a) * vec3(1.02, 1., .98), vec3(1.), smoothstep(1.2, 4., lum)); c += texture2D(b0, vUv).rgb * .20 + texture2D(b1, vUv).rgb * .16;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float g = fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5; gl_FragColor.rgb += g * .016; }`;

/** Contact shadows, glow round lamps and a touch of film grain. Used on strong devices only and dropped if it slows the game. */
export class Post {
  private rt: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private b: THREE.WebGLRenderTarget[] = []; private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private sc = new THREE.Scene();
  private mAO: THREE.ShaderMaterial; private mD: THREE.ShaderMaterial; private mB: THREE.ShaderMaterial; private mX: THREE.ShaderMaterial; private w = 0; private h = 0; private n = 0;
  constructor(private r: THREE.WebGLRenderer) {
    const H = { type: THREE.HalfFloatType, depthBuffer: false }, S = (f: string, u: Record<string, unknown>) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false });
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); for (let i = 0; i < 5; i++) this.b.push(new THREE.WebGLRenderTarget(4, 4, H));
    this.mAO = S(AO, { tD: this.rt.depthTexture, iP: new THREE.Matrix4(), P: new THREE.Matrix4(), res: new THREE.Vector2(), far: 32 }); this.mD = S(DOWN, { t: null, e: new THREE.Vector2(), cut: 0 }); this.mB = S(BLUR, { t: null, d: new THREE.Vector2() }); this.mX = S(MIX, { t: this.rt.texture, ao: this.ao.texture, b0: null, b1: null, e: new THREE.Vector2(), time: 0 }); this.sc.add(this.quad); this.quad.frustumCulled = false;
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()), au = this.r.shadowMap.autoUpdate; if (s.x !== this.w || s.y !== this.h) { this.w = s.x; this.h = s.y; this.rt.setSize(s.x, s.y); this.ao.setSize(Math.ceil(s.x / 2), Math.ceil(s.y / 2)); this.b[0]!.setSize(s.x >> 2, s.y >> 2); this.b[1]!.setSize(s.x >> 2, s.y >> 2); for (let i = 2; i < 5; i++) this.b[i]!.setSize(s.x >> 4, s.y >> 4); }
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam); const calls = { ...this.r.info.render }; const u = this.mAO.uniforms; (u.iP!.value as THREE.Matrix4).copy(cam.projectionMatrixInverse); (u.P!.value as THREE.Matrix4).copy(cam.projectionMatrix); (u.res!.value as THREE.Vector2).set(this.ao.width, this.ao.height); this.pass(this.mAO, this.ao);
    const down = (from: THREE.Texture, w: number, h: number, to: THREE.WebGLRenderTarget, cut: number) => { const q = this.mD.uniforms; q.t!.value = from; (q.e!.value as THREE.Vector2).set(1 / w, 1 / h); q.cut!.value = cut; this.pass(this.mD, to); }, blur = (a: THREE.WebGLRenderTarget, t: THREE.WebGLRenderTarget) => { const q = this.mB.uniforms, d = q.d!.value as THREE.Vector2; q.t!.value = a.texture; d.set(1.4 / a.width, 0); this.pass(this.mB, t); q.t!.value = t.texture; d.set(0, 1.4 / a.height); this.pass(this.mB, a); };
    const [b0, b1, b2, b3] = this.b as [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget, THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]; down(this.rt.texture, this.w, this.h, b0, 1.15); blur(b0, b1); down(b0.texture, b0.width, b0.height, b2, 0); blur(b2, b3); blur(b2, b3);
    const x = this.mX.uniforms; x.b0!.value = b0.texture; x.b1!.value = b2.texture; (x.e!.value as THREE.Vector2).set(1 / this.ao.width, 1 / this.ao.height); x.time!.value = this.n = (this.n + 1.37) % 61; this.pass(this.mX, null); this.r.shadowMap.autoUpdate = au; Object.assign(this.r.info.render, { calls: calls.calls, triangles: calls.triangles });
  }
  dispose() { this.rt.depthTexture?.dispose(); this.rt.dispose(); this.ao.dispose(); this.b.forEach(b => b.dispose()); }
}
