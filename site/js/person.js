import * as THREE from 'three';
import { Builder } from './util.js';

// low-poly person; arms/legs separable for animation. part: 0 fixed colour, 1 shirt, 2 trousers
export function personParts(pose = 'walk') {
  const b = new Builder(), part = [], limb = [];
  const add = (fn, p, sw = 0, piv = 0) => { const s = b.count; fn(); for (let i = s; i < b.count; i++) { part.push(p); limb.push(sw, piv); } };
  const skin = 0xd9a27c, hair = 0x1c1816, sph = new THREE.SphereGeometry(1, 10, 8), m4 = (x, y, z, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  const limbCyl = (a, c, r0, r1, color, p, sw, piv) => add(() => { const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), d = C.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); b.geo(new THREE.CylinderGeometry(r1, r0, d.length(), 7), new THREE.Matrix4().compose(A.add(C).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)), color); }, p, sw, piv);
  const tor = (y0, y1, r0, r1, p) => add(() => b.geo(new THREE.CylinderGeometry(r1, r0, y1 - y0, 14), m4(0, (y0 + y1) / 2, 0, 1, 1, .62), 0xffffff), p);
  tor(.94, 1.2, .165, .185, 1); tor(1.2, 1.4, .185, .2, 1); add(() => b.geo(sph, m4(0, 1.4, 0, .2, .055, .124), 0xffffff), 1); for (const k of [-1, 1]) add(() => b.geo(sph, m4(k * .2, 1.375, 0, .068, .07, .072), 0xffffff), 1); tor(.82, .96, .155, .168, 2);
  add(() => b.geo(sph, m4(0, 1.61, .008, .088, .118, .1), skin), 0); add(() => b.geo(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, 1.62), new THREE.Matrix4().compose(new THREE.Vector3(0, 1.625, -.008), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.42, 0, 0)), new THREE.Vector3(.097, .116, .112)), hair), 0);
  add(() => { for (const k of [-1, 1]) { b.box(k * .034, 1.622, .1, .02, .011, .012, 0x1a1512); b.box(k * .034, 1.645, .1, .03, .006, .01, 0x2a211c); b.box(k * .09, 1.61, 0, .016, .045, .03, 0xcf9670); } b.box(0, 1.597, .11, .018, .034, .02, 0xcf9670); b.box(0, 1.562, .1, .036, .008, .01, 0xa85f4e); }, 0);
  limbCyl([0, 1.4, 0], [0, 1.52, 0], .05, .045, skin, 0, 0, 0);
  if (pose === 'taiji') { // single-whip style stance
    limbCyl([-.1, .9, 0], [-.4, .5, .12], .085, .07, 0xffffff, 2); limbCyl([-.4, .5, .12], [-.42, .05, .1], .07, .05, 0xffffff, 2); limbCyl([.1, .9, 0], [.48, .06, 0], .085, .05, 0xffffff, 2);
    limbCyl([-.2, 1.38, 0], [-.5, 1.36, .15], .055, .045, 0xffffff, 1); limbCyl([-.5, 1.36, .15], [-.72, 1.5, .3], .045, .035, skin, 0); limbCyl([.2, 1.38, 0], [.55, 1.42, -.05], .055, .045, 0xffffff, 1); limbCyl([.55, 1.42, -.05], [.82, 1.36, -.08], .045, .035, skin, 0);
  } else if (pose === 'ride') {
    for (const k of [-1, 1]) { limbCyl([k * .1, .92, -.02], [k * .13, .84, .36], .085, .07, 0xffffff, 2); limbCyl([k * .13, .84, .36], [k * .13, .44, .32], .065, .05, 0xffffff, 2); limbCyl([k * .2, 1.38, 0], [k * .26, 1.14, .24], .055, .045, 0xffffff, 1); limbCyl([k * .26, 1.14, .24], [k * .26, 1.1, .5], .045, .035, skin, 0); }
  } else for (const k of [-1, 1]) {
    limbCyl([k * .09, .9, 0], [k * .09, .47, .01], .088, .068, 0xffffff, 2, k, .9); limbCyl([k * .09, .47, .01], [k * .09, .06, 0], .064, .05, 0xffffff, 2, k, .9); add(() => b.box(k * .09, .04, .05, .09, .08, .25, 0x2a2624), 0, k, .9);
    limbCyl([k * .22, 1.39, 0], [k * .26, 1.12, .01], .055, .046, 0xffffff, 1, -k, 1.38); limbCyl([k * .26, 1.12, .01], [k * .26, .86, .05], .042, .034, skin, 0, -k, 1.38);
  }
  return { b, part, limb, add };
}
