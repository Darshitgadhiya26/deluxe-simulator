import * as THREE from 'three';

interface Key { h: number; top: string; hor: string; sun: string; si: number; el: number; az: number; hemi: number; night: number }
const K: Key[] = [
  { h: 7, top: '#6f9fce', hor: '#ffd9a8', sun: '#ffc27d', si: 3.0, el: 20, az: -62, hemi: 0.5, night: 0.35 },
  { h: 9, top: '#4b8dcb', hor: '#f0e3cc', sun: '#ffe6bf', si: 4.0, el: 40, az: -52, hemi: 0.55, night: 0 },
  { h: 13, top: '#3b82c8', hor: '#dfe6e6', sun: '#fff4df', si: 4.6, el: 62, az: -34, hemi: 0.6, night: 0 },
  { h: 17, top: '#4d86bd', hor: '#f6d8a6', sun: '#ffcf8c', si: 3.8, el: 30, az: 48, hemi: 0.5, night: 0.1 },
  { h: 18.7, top: '#4a5f94', hor: '#ff9f5c', sun: '#ff8d45', si: 2.6, el: 11, az: 58, hemi: 0.35, night: 0.55 },
  { h: 19.8, top: '#1c2850', hor: '#8f5a63', sun: '#8a7ab0', si: 0.9, el: 26, az: 50, hemi: 0.42, night: 1 },
  { h: 22, top: '#0b1230', hor: '#2c3350', sun: '#8fa4d8', si: 1.0, el: 42, az: 40, hemi: 0.34, night: 1 },
];

const vert = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }';
const frag = `varying vec3 vD; uniform vec3 top, hor, sunC, sunD, gnd; uniform float cloud, night;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(hor, top, pow(smoothstep(0.,.75,y),.6));
  float s=max(dot(d,sunD),0.); c+=sunC*(pow(s,6.)*.18+pow(s,60.)*.35)*(1.-night*.8);
  if(d.y>.015){ vec2 u=d.xz/(d.y+.12); float q=smoothstep(.48,.78,fbm(u*1.15+3.)); vec3 cc=mix(hor*1.02, vec3(1.), .45)*(1.-night*.86)+sunC*pow(s,3.)*.25; c=mix(c,cc,q*cloud*smoothstep(.015,.2,d.y)); 
    if(night>.8){ vec2 g=floor(d.xz/(d.y+.3)*130.); float st=step(.9975,h(g)); c+=vec3(st*.6*(1.-q)); } }
  c=mix(c,gnd,smoothstep(.0,-.02,d.y)); gl_FragColor=vec4(c,1.);
#ifdef TONED
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
}`;

/** Painted sky dome. The same shader also lights the scene through a reflection probe. */
export class Sky {
  u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, gnd: { value: new THREE.Color('#8b7354') }, cloud: { value: 0.75 }, night: { value: 0 } };
  mesh: THREE.Mesh;
  private probe = new THREE.Scene();
  constructor() {
    const mk = (toned: boolean) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false, defines: toned ? { TONED: 1 } : {} });
    const g = new THREE.SphereGeometry(1, 32, 24);
    this.mesh = new THREE.Mesh(g, mk(true)); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
    const p = new THREE.Mesh(g, mk(false)); p.frustumCulled = false; this.probe.add(p);
  }
  probeScene() { return this.probe; }
  setTime(h: number) {
    let i = 0; while (i < K.length - 2 && K[i + 1]!.h <= h) i++;
    const a = K[i]!, b = K[i + 1]!, t = THREE.MathUtils.clamp((h - a.h) / (b.h - a.h), 0, 1), L = THREE.MathUtils.lerp;
    const col = (x: string, y: string) => new THREE.Color(x).lerp(new THREE.Color(y), t);
    const top = col(a.top, b.top), horizon = col(a.hor, b.hor), sunColor = col(a.sun, b.sun), night = L(a.night, b.night, t);
    const el = THREE.MathUtils.degToRad(L(a.el, b.el, t)), az = THREE.MathUtils.degToRad(L(a.az, b.az, t));
    const sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * 0.62).normalize();
    this.u.top.value.copy(top); this.u.hor.value.copy(horizon); this.u.sunC.value.copy(sunColor); this.u.sunD.value.copy(sunDir); this.u.night.value = night;
    this.u.gnd.value.set('#8b7354').multiplyScalar(L(1, 0.12, night));
    return { top, horizon, sunColor, sunDir, night, sunInt: L(a.si, b.si, t), hemi: L(a.hemi, b.hemi, t) };
  }
}
