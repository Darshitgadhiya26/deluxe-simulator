import * as THREE from 'three';
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), t = new THREE.Vector3();
const ab = new THREE.Vector3(), ac = new THREE.Vector3(), at = new THREE.Vector3(), ax0 = new THREE.Vector3(), ax1 = new THREE.Vector3();
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), r0 = new THREE.Quaternion(), r1 = new THREE.Quaternion(), r2 = new THREE.Quaternion();
const la = new THREE.Quaternion(), lb = new THREE.Quaternion();
const ang = (x: THREE.Vector3, y: THREE.Vector3) => Math.acos(THREE.MathUtils.clamp(x.dot(y) / (x.length() * y.length() || 1), -1, 1));

/** Two-bone IK: bends shoulder and elbow so the wrist reaches `target` (world space). weight 0..1 blends with the animation. */
export function reach(upper: THREE.Object3D, fore: THREE.Object3D, hand: THREE.Object3D, target: THREE.Vector3, hint: THREE.Vector3, weight: number) {
  if (weight <= 0.001) return;
  la.copy(upper.quaternion); lb.copy(fore.quaternion);
  upper.updateWorldMatrix(true, true);
  upper.getWorldPosition(a); fore.getWorldPosition(b); hand.getWorldPosition(c); t.copy(target);
  const lab = a.distanceTo(b), lcb = b.distanceTo(c), lat = THREE.MathUtils.clamp(a.distanceTo(t), 0.05, (lab + lcb) * 0.995);
  ab.subVectors(b, a); ac.subVectors(c, a); at.subVectors(t, a);
  const bend0 = ang(ac, ab), elbow0 = ang(ab.clone().negate(), c.clone().sub(b)), swing = ang(ac, at);
  const bend1 = Math.acos(THREE.MathUtils.clamp((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat), -1, 1));
  const elbow1 = Math.acos(THREE.MathUtils.clamp((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb), -1, 1));
  ax0.crossVectors(ac, ab);
  if (ax0.lengthSq() < 1e-5) ax0.crossVectors(ac, hint);
  ax0.normalize(); ax1.crossVectors(ac, at).normalize();
  upper.getWorldQuaternion(qa).invert(); fore.getWorldQuaternion(qb).invert();
  r0.setFromAxisAngle(ax0.clone().applyQuaternion(qa), bend1 - bend0);
  r1.setFromAxisAngle(ax0.clone().applyQuaternion(qb), elbow1 - elbow0);
  r2.setFromAxisAngle(ax1.clone().applyQuaternion(qa), swing);
  upper.quaternion.multiply(r2.multiply(r0)); fore.quaternion.multiply(r1);
  if (weight < 1) { upper.quaternion.slerpQuaternions(la, upper.quaternion.clone(), weight); fore.quaternion.slerpQuaternions(lb, fore.quaternion.clone(), weight); }
}
