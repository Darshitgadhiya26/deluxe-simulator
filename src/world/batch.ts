import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Joins fixed meshes that share a material into one draw call. Anything under userData.dyn is left alone. */
export function batch(root: THREE.Object3D) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  const bins = new Map<string, { m: THREE.Material; g: THREE.BufferGeometry[]; cast: boolean; recv: boolean; order: number }>(), gone: THREE.Mesh[] = [];
  const put = (o: THREE.Mesh, m: THREE.Material, g: THREE.BufferGeometry) => { const k = [m.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join(); let b = bins.get(k); if (!b) bins.set(k, (b = { m, g: [], cast: o.castShadow, recv: o.receiveShadow, order: o.renderOrder })); b.g.push(g); };
  const visit = (o: THREE.Object3D) => {
    if (o !== root && o.userData.dyn) return;
    const x = o as THREE.Mesh;
    if (x.isMesh && !(x as THREE.InstancedMesh).isInstancedMesh && !(x as THREE.SkinnedMesh).isSkinnedMesh && x.geometry.attributes.uv) {
      const base = x.geometry.index ? x.geometry.toNonIndexed() : x.geometry.clone(); for (const a of Object.keys(base.attributes)) if (!['position', 'normal', 'uv'].includes(a)) base.deleteAttribute(a);
      base.applyMatrix4(m4.multiplyMatrices(inv, x.matrixWorld)); const flip = x.matrixWorld.determinant() < 0; if (flip) return;
      if (Array.isArray(x.material)) for (const q of x.geometry.groups) { const s = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) { const src = base.attributes[a]!, n = src.itemSize; s.setAttribute(a, new THREE.BufferAttribute((src.array as Float32Array).slice(q.start * n, (q.start + q.count) * n), n)); } put(x, x.material[q.materialIndex!]!, s); }
      else { base.clearGroups(); put(x, x.material, base); }
      gone.push(x);
    }
    for (const c of [...o.children]) visit(c);
  };
  visit(root);
  for (const x of gone) { const p = x.parent!; for (const c of [...x.children]) p.attach(c); p.remove(x); }
  for (const b of bins.values()) { const g = mergeGeometries(b.g, false); if (!g) continue; const o = new THREE.Mesh(g, b.m); o.castShadow = b.cast; o.receiveShadow = b.recv; o.renderOrder = b.order; root.add(o); b.g.forEach(q => q.dispose()); }
}
