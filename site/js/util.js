import * as THREE from 'three';

export const LAT0 = 52.2350, LON0 = 21.0150;
export const KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 111260;
export const BOX = { x0: -4400, z0: -4300, x1: 4500, z1: 4900 }; // mapped area, metres
export const ll = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function pip(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  }
  return c;
}

const col = new THREE.Color();

// Accumulates triangles, then emits one BufferGeometry.
export class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, u, v, r, g, b) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(r, g, b);
    return this.count - 1;
  }
  // a,b,c,d counter-clockwise seen from the front; uv = [u0,v0,u1,v1]
  quad(a, b, c, d, uv = [0, 0, 1, 1], color = 0xffffff) {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = d[0] - a[0], e2y = d[1] - a[1], e2z = d[2] - a[2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    col.set(color); const { r, g, b: bl } = col;
    const s = this.count;
    this.v(...a, nx, ny, nz, uv[0], uv[1], r, g, bl); this.v(...b, nx, ny, nz, uv[2], uv[1], r, g, bl);
    this.v(...c, nx, ny, nz, uv[2], uv[3], r, g, bl); this.v(...d, nx, ny, nz, uv[0], uv[3], r, g, bl);
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  tri(a, b, c, color = 0xffffff, uva = [0, 0], uvb = [1, 0], uvc = [.5, 1]) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    col.set(color); const s = this.count;
    this.v(...a, nx, ny, nz, ...uva, col.r, col.g, col.b); this.v(...b, nx, ny, nz, ...uvb, col.r, col.g, col.b); this.v(...c, nx, ny, nz, ...uvc, col.r, col.g, col.b);
    this.i.push(s, s + 1, s + 2);
  }
  // flat polygon facing up; pts = flat [x,z,...] in metres; uv in metres / scale
  poly(pts, y, scale = 1, color = 0xffffff) {
    const c = []; for (let i = 0; i < pts.length; i += 2) c.push(new THREE.Vector2(pts[i], pts[i + 1]));
    if (THREE.ShapeUtils.isClockWise(c)) c.reverse();
    col.set(color); const s = this.count;
    for (const q of c) this.v(q.x, y, q.y, 0, 1, 0, q.x / scale, q.y / scale, col.r, col.g, col.b);
    for (const t of THREE.ShapeUtils.triangulateShape(c, [])) this.i.push(s + t[0], s + t[2], s + t[1]);
  }
  // the same with its own height at every corner; pts keeps its order
  slab(pts, ys, scale = 1, color = 0xffffff) {
    let c = []; for (let i = 0; i < pts.length; i += 2) c.push(Object.assign(new THREE.Vector2(pts[i], pts[i + 1]), { h: ys[i / 2] }));
    if (THREE.ShapeUtils.isClockWise(c)) c = c.reverse(); const tr = THREE.ShapeUtils.triangulateShape(c, []); if (!tr.length) return;
    col.set(color); const s = this.count, [a, b, d] = tr[0].map(i => c[i]), ux = b.x - a.x, uy = b.h - a.h, uz = b.y - a.y, vx = d.x - a.x, vy = d.h - a.h, vz = d.y - a.y; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = (Math.hypot(nx, ny, nz) || 1) * (ny < 0 ? -1 : 1); nx /= l; ny /= l; nz /= l;
    for (const q of c) this.v(q.x, q.h, q.y, nx, ny, nz, q.x / scale, q.y / scale, col.r, col.g, col.b); for (const t of tr) this.i.push(s + t[0], s + t[2], s + t[1]);
  }
  // merge a transformed BufferGeometry with a flat colour
  geo(g, m, color, keepUv = false) {
    const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, s = this.count;
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), n = new THREE.Vector3();
    col.set(color);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); n.fromBufferAttribute(na, i).applyMatrix3(nm).normalize();
      this.v(v.x, v.y, v.z, n.x, n.y, n.z, keepUv && ua ? ua.getX(i) : 0, keepUv && ua ? ua.getY(i) : 0, col.r, col.g, col.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(s + g.index.getX(i));
    else for (let i = 0; i < pa.count; i++) this.i.push(s + i);
  }
  box(cx, cy, cz, sx, sy, sz, color, ry = 0) {
    const m = new THREE.Matrix4().makeRotationY(ry); m.setPosition(cx, cy, cz);
    this.geo(boxGeo(sx, sy, sz), m, color);
  }
  cyl(cx, cy, cz, r0, r1, h, color, seg = 10, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)); m.setPosition(cx, cy, cz);
    this.geo(new THREE.CylinderGeometry(r1, r0, h, seg), m, color);
  }
  // compact: 8-bit normals and colours, for the big building meshes
  build(compact = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    if (compact) { const n = this.count, a = new Int8Array(n * 4), c = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { a[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127); c[i * 4 + k] = Math.round(clamp(this.c[i * 3 + k], 0, 1) * 255); } c[i * 4 + 3] = 255; } g.setAttribute('normal', new THREE.BufferAttribute(a, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); }
    else { g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}
const boxCache = new Map();
function boxGeo(x, y, z) {
  const k = x + ',' + y + ',' + z;
  if (!boxCache.has(k)) boxCache.set(k, new THREE.BoxGeometry(x, y, z));
  return boxCache.get(k);
}

// Flat ribbon along a polyline with mitred joins. pts flat [x,z...]; returns via builder.
export function ribbon(b, pts, w, y, { uScale = null, vScale = 8, color = 0xffffff, off = 0 } = {}) {
  const n = pts.length / 2; if (n < 2) return;
  col.set(color); const s = b.count; let acc = 0;
  for (let i = 0; i < n; i++) {
    const x = pts[i * 2], z = pts[i * 2 + 1];
    const px = pts[Math.max(0, i - 1) * 2], pz = pts[Math.max(0, i - 1) * 2 + 1], qx = pts[Math.min(n - 1, i + 1) * 2], qz = pts[Math.min(n - 1, i + 1) * 2 + 1];
    let ax = x - px, az = z - pz, bx = qx - x, bz = qz - z;
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la) { ax /= la; az /= la; } if (lb) { bx /= lb; bz /= lb; }
    if (!la) { ax = bx; az = bz; } if (!lb) { bx = ax; bz = az; }
    let tx = ax + bx, tz = az + bz; const lt = Math.hypot(tx, tz) || 1; tx /= lt; tz /= lt;
    const k = 1 / Math.max(.5, tx * ax + tz * az);
    acc += la;
    const nx = -tz * k, nz = tx * k; // right-hand side (x east, z south)
    const l = off - w / 2, r = off + w / 2;
    const yy = typeof y === 'number' ? y : y[i]; b.v(x + nx * l, yy, z + nz * l, 0, 1, 0, uScale === null ? (x + nx * l) / vScale : 0, uScale === null ? (z + nz * l) / vScale : acc / vScale, col.r, col.g, col.b);
    b.v(x + nx * r, yy, z + nz * r, 0, 1, 0, uScale === null ? (x + nx * r) / vScale : uScale, uScale === null ? (z + nz * r) / vScale : acc / vScale, col.r, col.g, col.b);
    if (i) { const q = s + i * 2; b.i.push(q - 2, q - 1, q, q - 1, q + 1, q); }
  }
}

// Uniform hash grid of segments for nearest-road queries
export class SegGrid {
  constructor(cell = 60) { this.cell = cell; this.m = new Map(); }
  key(i, j) { return i * 73856 + j; }
  add(ax, az, bx, bz, data) {
    const c = this.cell, s = { ax, az, bx, bz, data };
    const i0 = Math.floor(Math.min(ax, bx) / c), i1 = Math.floor(Math.max(ax, bx) / c), j0 = Math.floor(Math.min(az, bz) / c), j1 = Math.floor(Math.max(az, bz) / c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = this.key(i, j); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(s); }
  }
  near(x, z, r, filter) {
    const c = this.cell; let best = null, bd = r;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
      const a = this.m.get(this.key(i, j)); if (!a) continue;
      for (const s of a) {
        if (filter && !filter(s)) continue;
        const dx = s.bx - s.ax, dz = s.bz - s.az, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const px = s.ax + dx * t, pz = s.az + dz * t, d = Math.hypot(x - px, z - pz);
        if (d < bd) { bd = d; best = { d, x: px, z: pz, dx, dz, t, s, data: s.data }; }
      }
    }
    return best;
  }
}

// Point lookup along a polyline (flat array) by arc length
export class Path {
  constructor(pts, hs = null) { // hs: height at each vertex, metres
    this.p = pts; this.hs = hs; this.s = [0];
    for (let i = 2; i < pts.length; i += 2) this.s.push(this.s.at(-1) + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
    this.len = this.s.at(-1);
  }
  y(d) {
    if (!this.hs) return 0; d = clamp(d, 0, this.len); let lo = 0, hi = this.s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.s[m] <= d) lo = m; else hi = m; }
    return this.hs[lo] + (this.hs[hi] - this.hs[lo]) * (d - this.s[lo]) / (this.s[hi] - this.s[lo] || 1);
  }
  at(d, out = {}) {
    d = clamp(d, 0, this.len); let lo = 0, hi = this.s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.s[m] <= d) lo = m; else hi = m; }
    const p = this.p, L = this.s[hi] - this.s[lo] || 1, t = (d - this.s[lo]) / L;
    const ax = p[lo * 2], az = p[lo * 2 + 1], bx = p[hi * 2], bz = p[hi * 2 + 1];
    out.x = ax + (bx - ax) * t; out.z = az + (bz - az) * t; out.dx = (bx - ax) / L; out.dz = (bz - az) / L;
    return out;
  }
}
export const undelta = (a, k = 0) => { const o = []; let x = 0, z = 0; for (let i = k; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push(x / 10, z / 10); } return o; };
