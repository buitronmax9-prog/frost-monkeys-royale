// World: terrain, props, airship and all collision (one signed-distance function).
import * as THREE from './three.module.min.js';
import { L, surfaceMaterial } from './surface.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 7;
export const srand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rr = (a, b) => a + srand() * (b - a);

/* ---------- geometry builder: merges many shapes into one mesh ---------- */
const SURF = new Map(); // which surface each paint colour is made of
for (const [l, cs] of [[L.wood, [0x9a5f3c, 0x74442d, 0xb9794c, 0x7a4a30, 0x8d6246, 0xc98d5c, 0x9a6238, 0xa9713f, 0x8a4f33, 0xc4483a, 0x3fa7d6, 0xf7b733, 0xe8503a, 0x8a5c3a]], [L.bark, [0x6b4a3a]], [L.snow, [0xf3f8ff, 0xe4f1fd, 0xd3e7f9, 0xc4def4, 0xa9cdea, 0x9ac3e3, 0xe3f2fc, 0xc9e4f7]], [L.rock, [0x7887a0]], [L.concrete, [0x7d8697, 0xf0ead8, 0x5c6b84]], [L.ice, [0x7fd4f5, 0xa7b9ff, 0x9fe0f7, 0x6fd6ff]], [L.needles, [0x4a9a78, 0x3f8a6c]], [L.fabric, [0x2f6fa8, 0xf7f3e6]], [L.plain, [0xffe59a, 0x8fb6d8, 0x7da5c9, 0x6c93b8]]]) for (const c of cs) SURF.set(c, l);
export class Builder {
  constructor(layer) { this.p = []; this.n = []; this.c = []; this.t = []; this.i = []; this.x = []; this.layer = layer; }
  // texture coordinates in metres, with u along the longest side so wood grain runs the right way
  texture(geo, m, color, layer) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, e = m.elements, s = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])], T = geo.type, ou = Math.random() * 8, ov = Math.floor(Math.random() * 4) / 4;
    const v = V(), a = V(), b = V(), c = V(); let ax = 0;
    for (let k = 0; k < pos.count; k++) {
      const l = layer ?? this.layer ?? SURF.get(typeof color === 'function' ? color(pos.getX(k), pos.getY(k), pos.getZ(k)) : color) ?? L.metal; v.fromBufferAttribute(pos, k); const q = [v.x * s[0], v.y * s[1], v.z * s[2]]; let u, w;
      const round = uv && geo.index && /Cylinder|Cone/.test(T), n = [nor.getX(k), nor.getY(k), nor.getZ(k)];
      if (round && Math.abs(n[1]) < 0.95) { u = q[1]; w = uv.getX(k) * Math.max(0.25, Math.round(6.283 * s[0] * 4) / 4); }
      else if (uv && geo.index && /Sphere|Torus|Tube/.test(T)) { u = uv.getX(k) * 6.283 * s[0]; w = uv.getY(k) * 3.14 * (T[0] === 'S' ? s[1] : s[0] * 0.5); }
      else {
        if (geo.index || T === 'BoxGeometry') ax = n.map(Math.abs).reduce((p, z, i, r) => z > r[p] ? i : p, 0);
        else if (k % 3 === 0) { a.fromBufferAttribute(pos, k); b.fromBufferAttribute(pos, k + 1).sub(a); c.fromBufferAttribute(pos, k + 2).sub(a); b.cross(c); const r = [b.x / s[0], b.y / s[1], b.z / s[2]].map(Math.abs); ax = r[0] > r[1] && r[0] > r[2] ? 0 : r[1] > r[2] ? 1 : 2; }
        let [i, j] = ax === 0 ? [1, 2] : ax === 1 ? [0, 2] : [0, 1]; if (T === 'BoxGeometry' ? s[j] > s[i] : ax === 1) [i, j] = [j, i]; u = q[i]; w = q[j] + (T === 'BoxGeometry' ? s[j] / 2 : 0);
      }
      this.x.push(u + ou, w + ov, l);
    }
  }
  // color: hex, or function(x,y,z in local space) returning hex. tint 1 = takes the per-instance color.
  add(geo, m, color, tint = 0, jitter = 0, layer) {
    this.texture(geo, m, color, layer);
    const pos = geo.attributes.position, nor = geo.attributes.normal, base = this.p.length / 3;
    const v = V(), n = V(), nm = new THREE.Matrix3().getNormalMatrix(m), col = new THREE.Color();
    const j = 1 + (srand() - 0.5) * jitter;
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      col.set(typeof color === 'function' ? color(v.x, v.y, v.z) : color);
      v.applyMatrix4(m); n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z);
      this.c.push(col.r * j, col.g * j, col.b * j); this.t.push(tint);
    }
    if (geo.index) for (const k of geo.index.array) this.i.push(base + k);
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    return this;
  }
  addRaw(g) { // a geometry that already has color and aTint
    const base = this.p.length / 3, a = g.attributes;
    for (const [k, key] of [['aTex', 'x'], ['position', 'p'], ['normal', 'n'], ['color', 'c'], ['aTint', 't']]) for (const x of a[k].array) this[key].push(x);
    for (const k of g.index.array) this.i.push(base + k);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.t, 1));
    g.setAttribute('aTex', new THREE.Float32BufferAttribute(this.x, 3));
    g.setIndex(this.i); return g;
  }
}
export const M = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));

/* ---------- terrain ---------- */
export const N = 160, CELL = 2.5, HALF = N * CELL / 2;
export const SITES = [
  { name: 'Igloo Village', x: -85, z: 70, r: 30, h: 4 },
  { name: 'Snowdrift Lodge', x: -95, z: -60, r: 25, h: 6 },
  { name: 'Shipwreck Lake', x: 95, z: -65, r: 34, h: 1.2 },
  { name: 'Crystal Steps', x: 15, z: 108, r: 25, h: 4 },
  { name: 'Whispering Pines', x: 88, z: 62, r: 0, h: 0 },
  { name: 'Fishing Docks', x: 146, z: 2, r: 15, h: 1.8 },
  { name: 'Old Lighthouse', x: -146, z: 6, r: 11, h: 6 },
  { name: 'Frostpeak', x: 5, z: -15, r: 7, h: 34 },
  { name: 'The Halfpipe', x: -30, z: -108, r: 0, h: 0 },
];
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => {
  const i = Math.floor(x), k = Math.floor(z), a = smooth(0, 1, x - i), b = smooth(0, 1, z - k);
  return lerp(lerp(hash(i, k), hash(i + 1, k), a), lerp(hash(i, k + 1), hash(i + 1, k + 1), a), b);
};
const PIPE = { x0: -14, z0: -66, x1: -44, z1: -146 };
function pipe(x, z) { // distance across, progress along
  const dx = PIPE.x1 - PIPE.x0, dz = PIPE.z1 - PIPE.z0, L = Math.hypot(dx, dz);
  const t = ((x - PIPE.x0) * dx + (z - PIPE.z0) * dz) / (L * L);
  return { t, u: ((x - PIPE.x0) * -dz + (z - PIPE.z0) * dx) / L };
}
function rawHeight(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  const R = 172 + 11 * Math.sin(3 * a + 1) + 7 * Math.sin(5 * a) + 4 * Math.sin(9 * a + 2);
  const land = smooth(R, R - 24, r);
  let h = -4 + land * 7 + land * (noise(x / 26, z / 26) * 7 + noise(x / 9, z / 9) * 1.6 - 3);
  const s = SITES[7], m = Math.max(0, 1 - Math.hypot(x - s.x, z - s.z) / 66);
  h += 34 * Math.pow(m, 1.55) + m * (1 - m) * 26 * (noise(x / 13 + 9, z / 13) - 0.4);
  for (const q of SITES) if (q.r) h = lerp(h, q.h, smooth(q.r + (q.h > 20 ? 8 : 16), q.r, Math.hypot(x - q.x, z - q.z)));
  const p = pipe(x, z);
  if (p.t > -0.1 && p.t < 1.1 && Math.abs(p.u) < 18) {
    const w = smooth(18, 11, Math.abs(p.u)) * smooth(-0.1, 0.03, p.t) * smooth(1.1, 0.97, p.t);
    h = lerp(h, lerp(13, 2.2, clamp(p.t, 0, 1)) + Math.min(1.3, (p.u / 9) ** 2) * 5.5, w);
  }
  return h;
}
const H = new Float32Array((N + 1) * (N + 1));
for (let k = 0; k <= N; k++) for (let i = 0; i <= N; i++) H[k * (N + 1) + i] = rawHeight(i * CELL - HALF, k * CELL - HALF);
const SEA = -0.35;
export const inSea = (x, z) => heightAt(x, z) <= SEA + 0.02;
export function heightAt(x, z) {
  const fx = (x + HALF) / CELL, fz = (z + HALF) / CELL, i = Math.floor(fx), k = Math.floor(fz);
  if (i < 0 || k < 0 || i >= N || k >= N) return SEA;
  const u = fx - i, v = fz - k, o = k * (N + 1) + i, a = H[o], b = H[o + 1], c = H[o + N + 1], d = H[o + N + 2];
  const h = u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  return h > SEA ? h : SEA;
}
export function iciness(x, z) { // 0..1, soft edge for painting
  const p = pipe(x, z); return Math.max(smooth(38, 31, Math.hypot(x - 95, z + 65)), smooth(-0.03, 0.04, p.t) * smooth(1.03, 0.96, p.t) * smooth(12, 8, Math.abs(p.u)));
}
export function icy(x, z) {
  return iciness(x, z) > 0.5;
}

/* ---------- collision ---------- */
const GC = 8, GN = 64, MARGIN = 2.2, grid = Array.from({ length: GN * GN }, () => []);
const gi = v => clamp(Math.floor(v / GC) + GN / 2, 0, GN - 1);
let arena = null; // while set, props are built into a separate arena at a fixed height
export function buildArena(y, fn) { arena = { y, prims: [], b: new Builder() }; fn(arena.b); const a = arena; arena = null; for (const p of a.prims) p.on = false; return a; }
export function addPrim(d, x0, y0, z0, x1, y1, z1) {
  const p = { d, y0: y0 - MARGIN, y1: y1 + MARGIN, x0: x0 - MARGIN, x1: x1 + MARGIN, z0: z0 - MARGIN, z1: z1 + MARGIN, on: true };
  for (let k = gi(p.z0); k <= gi(p.z1); k++) for (let i = gi(p.x0); i <= gi(p.x1); i++) grid[k * GN + i].push(p);
  if (arena) arena.prims.push(p); return p;
}
export function sdf(x, y, z) {
  const h = heightAt(x, z);
  let d = MARGIN;
  const dy = y - h;
  if (dy < 4) {
    const sx = heightAt(x + 0.4, z) - h, sz = heightAt(x, z + 0.4) - h;
    d = Math.min(d, dy / Math.sqrt(1 + (sx * sx + sz * sz) / 0.16));
  }
  const cell = grid[gi(z) * GN + gi(x)];
  for (let i = 0; i < cell.length; i++) {
    const p = cell[i];
    if (!p.on || y < p.y0 || y > p.y1 || x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
    const e = p.d(x, y, z); if (e < d) d = e;
  }
  return d;
}
export function normal(p, out) {
  const e = 0.012;
  out.set(sdf(p.x + e, p.y, p.z) - sdf(p.x - e, p.y, p.z), sdf(p.x, p.y + e, p.z) - sdf(p.x, p.y - e, p.z), sdf(p.x, p.y, p.z + e) - sdf(p.x, p.y, p.z - e));
  const l = out.length(); return l > 1e-6 ? out.divideScalar(l) : out.set(0, 1, 0);
}
const _n = V(), _q = V();
// Push a sphere out of the world. Returns the last contact normal, or null.
export function pushOut(p, r, nOut) {
  let hit = null;
  for (let k = 0; k < 4; k++) {
    const d = sdf(p.x, p.y, p.z); if (d >= r - 1e-4) break;
    normal(p, _n); p.addScaledVector(_n, r - d); hit = nOut.copy(_n);
  }
  return hit;
}
// March a sphere of radius r from a toward b. Returns true on contact; out = last free position.
export function sweep(a, b, r, out) {
  _q.subVectors(b, a); const L = _q.length(); out.copy(a);
  if (L < 1e-6) return sdf(a.x, a.y, a.z) < r;
  _q.divideScalar(L); let t = 0;
  for (let k = 0; k < 200; k++) {
    const x = a.x + _q.x * t, y = a.y + _q.y * t, z = a.z + _q.z * t, d = sdf(x, y, z) - r;
    if (d < 0.002) { // touching; only counts if we are heading in
      const t2 = Math.min(L, t + 0.02);
      if (sdf(a.x + _q.x * t2, a.y + _q.y * t2, a.z + _q.z * t2) - r <= d) { out.set(x, y, z); return true; }
      t += 0.02;
    } else t += Math.max(d, 0.004);
    if (t >= L) { out.copy(b); return false; }
  }
  out.copy(b); return false;
}

/* ---------- prop helpers (picture + collider together) ---------- */
const chunks = new Map(), CH = 60;
const chunkAt = (x, z) => { if (arena) return arena.b; const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); if (!chunks.has(k)) chunks.set(k, new Builder()); return chunks.get(k); };
const G = {
  box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 14, 10), ico: new THREE.IcosahedronGeometry(1, 1),
  cyl: {}, cone: new THREE.ConeGeometry(1, 1, 9),
};
const cylGeo = (rt, seg) => (G.cyl[rt.toFixed(2) + seg] ||= new THREE.CylinderGeometry(rt, 1, 1, seg));
const SNOW = 0xf3f8ff;
export function boxDist(cx, cy, cz, hx, hy, hz, q) {
  const e = new THREE.Matrix4().makeRotationFromQuaternion(q).elements;
  return (x, y, z) => {
    x -= cx; y -= cy; z -= cz;
    const a = Math.abs(x * e[0] + y * e[1] + z * e[2]) - hx, b = Math.abs(x * e[4] + y * e[5] + z * e[6]) - hy, c = Math.abs(x * e[8] + y * e[9] + z * e[10]) - hz;
    const m = Math.max(a, b, c); if (m <= 0) return m;
    return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0));
  };
}
// Box centred at x,y,z with full sizes.
export function B(x, y, z, sx, sy, sz, color, o = {}) {
  const e = new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'), q = new THREE.Quaternion().setFromEuler(e);
  const to = o.to || chunkAt(x, z);
  if (o.vis !== false) to.add(G.box, new THREE.Matrix4().compose(V(x, y, z), q, V(sx, sy, sz)), color, 0, 0.12);
  if (o.snow) { const c = V(0, sy / 2 + 0.07, 0).applyQuaternion(q); to.add(G.box, new THREE.Matrix4().compose(V(x + c.x, y + c.y, z + c.z), q, V(sx + 0.16, 0.16, sz + 0.16)), SNOW); }
  if (o.col === false) return null;
  const R = Math.hypot(sx, sy, sz) / 2;
  const bx = q.x || q.y || q.z ? [R, R, R] : [sx / 2, sy / 2, sz / 2];
  return addPrim(boxDist(x, y, z, sx / 2, sy / 2, sz / 2, q), x - bx[0], y - bx[1], z - bx[2], x + bx[0], y + bx[1], z + bx[2]);
}
// Upright cylinder or cone frustum standing on y.
export function C(x, y, z, r, h, color, o = {}) {
  const rt = o.rt ?? r, to = o.to || chunkAt(x, z);
  to.add(cylGeo(rt / r, o.seg || 9), M(x, y + h / 2, z, r, h, r, 0, srand() * 3), color, 0, 0.12);
  if (o.snow) to.add(cylGeo(0.8, o.seg || 9), M(x, y + h + 0.08, z, rt * 1.08, 0.25, rt * 1.08), SNOW);
  if (o.col === false) return null;
  const R = Math.max(r, rt), hh = h / 2, cy = y + hh;
  const k2x = rt - r, k2y = 2 * hh, k2 = k2x * k2x + k2y * k2y;
  const d = r === rt ? (px, py, pz) => {
    const a = Math.hypot(px - x, pz - z) - r, b = Math.abs(py - cy) - hh, m = Math.max(a, b);
    return m <= 0 ? m : Math.hypot(Math.max(a, 0), Math.max(b, 0));
  } : (px, py, pz) => { // exact capped cone
    const qx = Math.hypot(px - x, pz - z), qy = py - cy;
    const cax = qx - Math.min(qx, qy < 0 ? r : rt), cay = Math.abs(qy) - hh;
    const t = clamp(((rt - qx) * k2x + (hh - qy) * k2y) / k2, 0, 1), cbx = qx - rt + k2x * t, cby = qy - hh + k2y * t;
    return (cbx < 0 && cay < 0 ? -1 : 1) * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby));
  };
  return addPrim(d, x - R, y, z - R, x + R, y + h, z + R);
}
export function rock(x, y, z, r, color = 0x7887a0) {
  const to = chunkAt(x, z);
  to.add(G.ico, M(x, y, z, r, r * 0.95, r, srand() * 3, srand() * 3), color, 0, 0.2);
  to.add(G.ico, M(x, y + r * 0.42, z, r * 0.8, r * 0.62, r * 0.8, 0, srand() * 3), SNOW);
  addPrim((a, b, c) => Math.hypot(a - x, b - y, c - z) - r * 0.97, x - r, y - r, z - r, x + r, y + r, z + r);
}
const yOf = (x, z) => arena ? arena.y : heightAt(x, z);
export function pine(x, z, h) {
  const y = yOf(x, z) - 0.3, r = h * 0.045 + 0.1;
  C(x, y, z, r, h * 0.8, 0x6b4a3a, { seg: 7 });
  const L = 3, y0 = y + h * 0.28;
  for (let k = 0; k < L; k++) {
    const R = h * (0.27 - k * 0.06), hh = h * 0.3, yy = y0 + k * h * 0.19;
    C(x, yy, z, R, hh, k % 2 ? 0x4a9a78 : 0x3f8a6c, { rt: R * 0.12, seg: 8 });
    chunkAt(x, z).add(cylGeo(0.12, 8), M(x, yy + hh * 0.68, z, R * 0.66, hh * 0.72, R * 0.66, 0, srand() * 3), SNOW);
  }
}
export function igloo(x, z, R, yaw) {
  const y = yOf(x, z) - 0.1, to = chunkAt(x, z), dome = new THREE.SphereGeometry(1, 18, 8, 0, 6.2832, 0, Math.PI / 2);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // the door faces local +x; cut those triangles out of the shell
  for (const [rad, col, flip] of [[R, 0xe4f1fd, 1], [R - 0.35, 0xa9cdea, -1]]) {
    const g = dome.toNonIndexed(), p = g.attributes.position, keep = [];
    for (let i = 0; i < p.count; i += 3) {
      const mx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, my = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, mz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      if (mx > 0 && Math.abs(mz * R) < 1.05 && my * R < 2) continue;
      const o = flip > 0 ? [0, 1, 2] : [0, 2, 1]; for (const k of o) keep.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
    }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); g2.computeVertexNormals();
    let f = 0; to.add(g2, M(x, y, z, rad, rad, rad, 0, yaw), () => { const q = (f++ / 3 | 0) / 2 | 0; return hash(q, rad) > 0.5 ? col : (flip > 0 ? 0xd3e7f9 : 0x9ac3e3); });
  }
  addPrim((a, b, e) => {
    a -= x; b -= y; e -= z; const lx = a * c - e * s, lz = a * s + e * c;
    const shell = Math.max(Math.abs(Math.hypot(a, b, e) - (R - 0.175)) - 0.175, -b);
    return Math.max(shell, -Math.max(-lx, Math.abs(lz) - 1.05, b - 2.0));
  }, x - R, y, z - R, x + R, y + R, z + R);
  const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  for (const side of [-1, 1]) { const [px, pz] = P(R + 0.3, side * 1.25); B(px, y + 0.95, pz, 1.5, 2.1, 0.4, 0xc4def4, { ry: yaw }); }
  const [px, pz] = P(R + 0.3, 0); B(px, y + 2.15, pz, 1.6, 0.35, 2.9, 0xe4f1fd, { ry: yaw });
}
export const crystal = (x, y, z, r, h, col = 0x7fd4f5) => C(x, y, z, r, h, col, { seg: 6, rt: r * 0.82 });

/* ---------- build the island ---------- */
export const lootSpots = [], crateSpots = [];
const loot = (x, y, z) => lootSpots.push(V(x, y, z)), crate = (x, z, y) => crateSpots.push(V(x, y ?? yOf(x, z), z));

// Igloo Village
for (let i = 0; i < 7; i++) {
  const a = i / 7 * 6.283 + 0.3, x = -85 + Math.cos(a) * 20, z = 70 + Math.sin(a) * 20, R = i % 3 ? 3.4 : 4.4;
  igloo(x, z, R, Math.PI - a); loot(x, yOf(x, z) + 0.7, z); if (i % 3 === 0) crate(x - Math.cos(a) * -1.6, z + Math.sin(a) * 1.6);
}
C(-85, 3.8, 70, 1.3, 0.9, 0x5c6b84); C(-85, 4.6, 70, 0.32, 9, 0x6b4a3a, { seg: 7 });
for (let i = 0; i < 5; i++) B(-85, 6 + i * 1.7, 70, 3.2 - i * 0.3, 0.28, 0.5, [0xe8503a, 0xf7b733, 0x3fa7d6][i % 3], { ry: i * 0.9, snow: true });
crate(-82, 74);

// Snowdrift Lodge: two floors, balcony, big climbable roof
{
  const x = -95, z = -60, y = 6, W = 16, D = 12, wood = 0x9a5f3c, dark = 0x74442d;
  B(x, y + 0.1, z, W + 1, 0.4, D + 1, dark);
  const wall = (cx, cz, sx, sz, y0, h) => B(cx, y + y0 + h / 2, cz, sx, h, sz, wood);
  for (const f of [0, 3.6]) {
    // front (+z) with door/window gaps, back, sides with windows
    wall(x - 5.25, z + D / 2, 5.5, 0.4, f, 3.6); wall(x + 5.25, z + D / 2, 5.5, 0.4, f, 3.6); wall(x, z + D / 2, 5, 0.4, f + 2.6, 1);
    wall(x, z - D / 2, W, 0.4, f, 1.1); wall(x, z - D / 2, W, 0.4, f + 2.6, 1); for (const k of [-1, 0, 1]) wall(x + k * 7, z - D / 2, 2, 0.4, f + 1.1, 1.5);
    for (const s of [-1, 1]) { wall(x + s * W / 2, z, 0.4, D, f, 1.1); wall(x + s * W / 2, z, 0.4, D, f + 2.6, 1); for (const k of [-1, 1]) wall(x + s * W / 2, z + k * 4.6, 0.4, 2.8, f + 1.1, 1.5); }
  }
  B(x + 2, y + 3.6, z, 12, 0.25, D, dark); B(x - 6, y + 3.6, z + 4, 4, 0.25, 4, dark); // floor with stairwell gap
  B(x - 6, y + 1.9, z - 1.5, 3, 0.25, 6.5, dark, { rx: -0.55 });
  B(x, y + 3.6, z + 8, W, 0.25, 4, dark); for (const s of [-1, 1]) C(x + s * 7.4, y, z + 9.4, 0.25, 4.6, dark, { seg: 7 }); B(x, y + 4.5, z + 9.8, W, 0.25, 0.25, dark);
  for (const s of [-1, 1]) B(x + s * 4.6, y + 9.1, z, 10.6, 0.4, D + 2.4, 0xc4483a, { rz: -s * 0.52, snow: true });
  for (const s of [-1, 1]) { B(x, y + 8.4, z + s * D / 2, 9, 2.4, 0.35, wood); B(x, y + 10.1, z + s * D / 2, 4, 1.6, 0.35, wood); }
  B(x + 5, y + 7, z - 4, 1.6, 12.5, 1.6, 0x7d8697, { snow: true });
  B(x + 3, y + 0.75, z, 3, 0.9, 1.4, dark); B(x - 2, y + 4.2, z - 3, 2, 0.9, 2, dark);
  loot(x + 3, y + 1.6, z); loot(x + 4, y + 4.4, z + 2); loot(x, y + 4.4, z + 8); loot(x + 1, y + 0.9, z - 4); crate(x + 5.5, z + 3, y + 0.3); crate(x + 6, z - 3, y + 3.75); crate(x - 12, z + 9);
}

// Shipwreck Lake: a tilted trawler frozen in the ice
{
  const x = 95, z = -65, y = 1.2, red = 0xb63b35, rz = 0.14, o = { rz };
  B(x, y + 1.6, z, 6, 3.6, 18, red, o); B(x, y + 2, z - 10.6, 4, 3.2, 4.5, red, o); B(x, y + 2.4, z - 13.4, 2, 2.8, 3, 0xa33530, o);
  for (const s of [-1, 1]) B(x + s * 2.9 - 0.5, y + 4 + s * 0.4, z, 0.25, 1, 18, 0xf0ead8, o);
  B(x - 0.6, y + 5, z + 4, 4, 3.4, 5, 0xf0ead8, { ...o, snow: true }); B(x - 0.9, y + 7.4, z + 4, 2.8, 1.8, 3, 0x35506e, { ...o, snow: true });
  B(x - 0.6, y + 8, z - 4, 0.45, 9, 0.45, 0x74442d, o); B(x - 0.9, y + 9.6, z - 4, 0.3, 0.3, 7, 0x74442d, o);
  loot(x - 0.4, y + 4.4, z - 2); loot(x - 0.4, y + 4.5, z - 8); crate(x + 5, z + 2); crate(x - 6, z - 8);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, d = rr(17, 32); crystal(x + Math.cos(a) * d, y - 0.4, z + Math.sin(a) * d, rr(0.7, 1.5), rr(1.4, 4.5)); }
  for (let i = 0; i < 4; i++) loot(x + Math.cos(i * 1.6 + 1) * 22, y + 0.7, z + Math.sin(i * 1.6 + 1) * 22);
}

// Crystal Steps: climbing pillars joined by bridges
{
  const x = 15, z = 108, pts = [];
  for (let i = 0; i < 13; i++) {
    const a = i * 0.72, d = 21 - i * 1.35, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = 2 + i * 1.35;
    crystal(px, 3.6, pz, 2.1 - i * 0.03, h, i % 2 ? 0x7fd4f5 : 0xa7b9ff); C(px, 3.6 + h, pz, 1.9, 0.18, SNOW, { seg: 6 }); pts.push([px, 3.8 + h, pz]);
  }
  for (let i = 3; i < 12; i += 3) {
    const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    B((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 1.1, 0.2, Math.hypot(L, by - ay), 0x9a5f3c, { ry: Math.atan2(bx - ax, bz - az), rx: -Math.atan2(by - ay, L) });
  }
  for (const i of [1, 4, 7, 9, 12]) loot(pts[i][0], pts[i][1] + 0.7, pts[i][2]);
  crate(pts[11][0], pts[11][2], pts[11][1]); crate(x + 10, z + 12); crate(x - 12, z - 10);
}

// Fishing Docks
{
  const wood = 0x8d6246;
  for (const [x, z, L] of [[158, -8, 26], [160, 9, 30]]) {
    B(x, 1.5, z, L, 0.3, 3, wood); for (let i = -2; i <= 2; i++) for (const s of [-1.6, 1.6]) C(x + i * L / 5, -3, z + s, 0.22, 5.6, 0x74442d, { seg: 7, snow: true });
    loot(x + L / 2 - 2, 2.4, z);
  }
  for (const [x, z, c] of [[143, -9, 0x3fa7d6], [141, 11, 0xf7b733], [150, 1, 0xe8503a]]) {
    const y = 1.7, s = 5; // hut, open toward the sea
    B(x - s / 2, y + 1.5, z, 0.3, 3, s, c); for (const k of [-1, 1]) B(x, y + 1.5, z + k * s / 2, s, 3, 0.3, c);
    for (const k of [-1, 1]) B(x, y + 3.7, z + k * 1.45, s + 0.8, 0.25, 3.5, 0x5c6b84, { rx: k * 0.5, snow: true });
    loot(x, y + 0.8, z);
  }
  crate(147, -4); crate(150, 14);
}

// Old Lighthouse
{
  const x = -146, z = 6, y = 5.8;
  for (let i = 0; i < 5; i++) C(x, y + i * 3.4, z, 3 - i * 0.26, 3.4, i % 2 ? 0xf0ead8 : 0xe8503a, { rt: 2.74 - i * 0.26, seg: 12 });
  C(x, y + 17, z, 2.9, 0.35, 0x3d4a63, { seg: 12 }); C(x, y + 17.3, z, 1.1, 2.4, 0xffe59a, { seg: 8 }); C(x, y + 19.7, z, 1.7, 1.4, 0xe8503a, { rt: 0.2, seg: 10 });
  for (let i = 0; i < 9; i++) { const a = i * 0.8; B(x + Math.cos(a) * (3.4 - i * 0.12), y + 1.5 + i * 1.7, z + Math.sin(a) * (3.4 - i * 0.12), 1.3, 0.25, 1.3, 0x74442d, { ry: -a }); }
  loot(x + 2.1, y + 18, z); loot(x - 2.1, y + 18, z); crate(x + 7, z + 4); loot(x, y + 0.9, z + 7);
}

// Frostpeak summit
crate(5, -15); loot(8, 34.8, -12); loot(2, 34.8, -18); C(9, 33.8, -18, 0.18, 7, 0x74442d, { seg: 6 }); B(10.4, 40, -18, 2.8, 1.4, 0.08, 0xf7b733, { col: false });
for (let i = 0; i < 10; i++) { const a = i * 0.628, d = rr(20, 40), x = 5 + Math.cos(a) * d, z = -15 + Math.sin(a) * d; if (pipeClear(x, z)) crystal(x, yOf(x, z) - 1, z, rr(0.8, 1.7), rr(3, 7), 0x9fe0f7); if (i % 3 === 0) loot(x + 3, yOf(x + 3, z) + 0.7, z); }
// Halfpipe ramps and rails
for (const t of [0.35, 0.7]) { const x = lerp(PIPE.x0, PIPE.x1, t), z = lerp(PIPE.z0, PIPE.z1, t); B(x, yOf(x, z) + 0.4, z, 5, 0.4, 4, 0x3fa7d6, { ry: 0.36, rx: 0.3 }); loot(x, yOf(x, z) + 3.2, z); }
crate(-46, -150); crate(-14, -62);
function pipeClear(x, z) { const p = pipe(x, z); return p.t < -0.12 || p.t > 1.12 || Math.abs(p.u) > 17; }

// Whispering Pines, plus scattered trees and rocks everywhere else
const clear = (x, z) => heightAt(x, z) > 0.6 && pipeClear(x, z) && SITES.every(s => !s.r || Math.hypot(x - s.x, z - s.z) > s.r + 3);
const treeAt = [];
for (let i = 0, n = 0; i < 900 && n < 135; i++) {
  const wood = n < 62, a = srand() * 6.283, d = Math.sqrt(srand()) * (wood ? 36 : 165), x = (wood ? 88 : 0) + Math.cos(a) * d, z = (wood ? 62 : 0) + Math.sin(a) * d;
  if (!clear(x, z) || treeAt.some(t => Math.hypot(t[0] - x, t[1] - z) < 5.4)) continue;
  treeAt.push([x, z]); pine(x, z, rr(8, wood ? 16 : 12)); n++;
}
for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5, x = 88 + Math.cos(a) * 17, z = 62 + Math.sin(a) * 17; crate(x, z); loot(x + 3, yOf(x + 3, z) + 0.7, z); }
for (let i = 0; i < 70; i++) { const a = srand() * 6.283, d = Math.sqrt(srand()) * 165, x = Math.cos(a) * d, z = Math.sin(a) * d; if (clear(x, z) && !treeAt.some(t => Math.hypot(t[0] - x, t[1] - z) < 3.5)) rock(x, yOf(x, z) + 0.2, z, rr(0.8, 2.6)); }
for (let i = 0; i < 40; i++) { const a = srand() * 6.283, d = 40 + srand() * 110, x = Math.cos(a) * d, z = Math.sin(a) * d; if (clear(x, z)) loot(x, yOf(x, z) + 0.7, z); }

/* ---------- airship (the spawn room) ---------- */
export const SHIP = V(0, 150, 78), CAB = { w: 9, l: 20, h: 4.2 };
const shipB = new Builder(), sx = SHIP.x, sy = SHIP.y, sz = SHIP.z, T = { to: shipB };
const wood = 0xb9794c, dk = 0x7a4a30, brass = 0xbf9440, cloth = 0x3a5f86;
const sb = (x, y, z, a, b, c, col, o) => B(sx + x, sy + y, sz + z, a, b, c, col, { to: shipB, ...o });
for (const s of [-1, 1]) {
  sb(s * 4.65, 0.45, 0, 0.3, 1.3, 20.4, wood); sb(s * 4.65, 3.75, 0, 0.3, 1.1, 20.4, wood);
  sb(s * 4.7, 1.15, 0, 0.42, 0.14, 20.4, brass);
  for (let i = -2; i <= 2; i++) sb(s * 4.65, 2.1, i * 4.9, 0.36, 2.3, 0.5, dk);
  addPrim(boxDist(sx + s * 4.65, sy + 2.2, sz, 0.05, 1.2, 10, new THREE.Quaternion()), sx + s * 4.7 - 0.1, sy + 1, sz - 10, sx + s * 4.7 + 0.1, sy + 3.4, sz + 10); // window glass
}
sb(-2.65, 4.35, 0, 4.3, 0.3, 20.6, dk); sb(3.25, 4.35, 0, 3.1, 0.3, 20.6, dk); sb(0.6, 4.35, -2.5, 2.2, 0.3, 15.6, dk); sb(0.6, 4.35, 8.9, 2.2, 0.3, 2.8, dk);                                             // ceiling
sb(-3.6, 1.95, 10, 2.4, 4.6, 0.3, wood); sb(3.6, 1.95, 10, 2.4, 4.6, 0.3, wood); sb(0, 3.9, 10, 5, 0.8, 0.3, wood); // front wall around the mirror
for (const s of [-1, 1]) sb(s * 2.45, 1.75, 9.9, 0.16, 3.7, 0.3, brass); sb(0, 3.5, 9.9, 5, 0.16, 0.3, brass);
sb(0, 1.8, 14.3, 5.6, 4.6, 0.2, 0x8fb6d8); sb(0, -0.12, 12.2, 5, 0.22, 4.2, 0xa9713f, { col: false }); for (const s of [-1, 1]) sb(s * 2.7, 1.8, 12.2, 0.2, 4.6, 4.2, 0x7da5c9); sb(0, 4.1, 12.2, 5.6, 0.2, 4.2, 0x6c93b8);
addPrim(boxDist(sx, sy + 1.8, sz + 10, 2.5, 2, 0.06, new THREE.Quaternion()), sx - 2.5, sy, sz + 9.9, sx + 2.5, sy + 3.8, sz + 10.1); // mirror glass
sb(-3.3, 1.95, -10, 3, 4.6, 0.3, wood); sb(3.3, 1.95, -10, 3, 4.6, 0.3, wood); sb(0, 3.75, -10, 3.8, 1.1, 0.3, wood); // door wall
sb(0, -0.2, -12, 4.2, 0.3, 4, dk); for (const s of [-1, 1]) sb(s * 2.05, 0.02, -12, 0.14, 0.2, 4, brass);               // jump deck
C(sx - 2.6, sy, sz + 4.6, 0.34, 4.2, dk, T); C(sx + 2.9, sy, sz + 7.8, 0.34, 4.2, dk, T);                            // climbing logs
sb(-3, 2.3, 7, 3, 0.2, 5, dk); sb(3.4, 0.45, 5.4, 1.5, 1.1, 1.5, 0x3fa7d6); sb(3.5, 1.4, 5.5, 1, 0.8, 1, 0xf7b733); sb(3.5, 0.3, -6.8, 1.3, 0.8, 1.3, 0xe8503a);
for (const z of [-4.5, -2.5, 1.2, 3]) { shipB.add(cylGeo(1, 8), M(sx, sy + 3.1, sz + z, 0.07, 8.8, 0.07, 0, 0, Math.PI / 2), brass); addPrim(boxDist(sx, sy + 3.1, sz + z, 4.4, 0.07, 0.07, new THREE.Quaternion()), sx - 4.4, sy + 3, sz + z - 0.1, sx + 4.4, sy + 3.2, sz + z + 0.1); }
// envelope with painted panels, fins, engines
const env = new THREE.SphereGeometry(1, 32, 20); env.rotateX(Math.PI / 2);
{ // cut the tunnel hole, then add the balloon's inside
  const p = env.attributes.position, keep = []; for (let i = 0; i < env.index.count; i += 3) { const t = [0, 1, 2].map(k => env.index.getX(i + k)), av = f => (f(t[0]) + f(t[1]) + f(t[2])) / 3; if (av(k => p.getY(k)) < -0.85 && Math.abs(av(k => p.getX(k)) * 10.5 - 0.6) < 2.4 && Math.abs(av(k => p.getZ(k)) * 27 - 6.4) < 3) continue; keep.push(...t); }
  env.setIndex(keep); const stripe = (x, y, z) => { const a = Math.floor((Math.atan2(y, x) + Math.PI) / 6.2832 * 16 + 0.01) % 2; return Math.abs(z) > 0.93 ? brass : Math.abs(z) < 0.2 ? 0xf7f3e6 : a ? 0xc9452f : 0xf7f3e6; };
  shipB.add(env, M(sx, sy + 14.4, sz, 10.5, 10, 27), stripe, 0, 0, L.fabric); const inner = env.clone(), n = inner.attributes.normal; inner.setIndex(keep.map((_, i) => keep[i - i % 3 + [0, 2, 1][i % 3]])); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  inner.type = 'SphereGeometry'; shipB.add(inner, M(sx, sy + 14.4, sz, 10.3, 9.8, 26.6), (x, y, z) => stripe(x, y, z) === 0xc9452f ? 0xd98a4e : 0xf7f3e6, 0, 0, L.fabric);
}
const HOLE = boxDist(sx + 0.6, sy + 6.6, sz + 6.4, 1.1, 3.4, 1.1, new THREE.Quaternion());
addPrim((X, Y, Z) => { const x = (X - sx) / 10.4, y = (Y - sy - 14.4) / 9.9, z = (Z - sz) / 26.8, k = Math.hypot(x, y, z), g = Math.hypot(x / 10.4, y / 9.9, z / 26.8), e = g < 1e-6 ? -10 : k * (k - 1) / g; return Math.max(Math.abs(e) - 0.12, -HOLE(X, Y, Z)); }, sx - 10.5, sy + 4.4, sz - 27, sx + 10.5, sy + 24.4, sz + 27);
/* the lobby, inside the balloon. HUB.y is its floor; the tunnel drops into the cabin */
export const HUB = { y: sy + 9.5, spawn: V(sx, sy + 10.1, sz + 14), tag: V(sx - 7.6, sy + 9.5, sz - 2.5), up: V(sx + 7.6, sy + 9.5, sz - 2.5), parkour: V(sx + 1.6, sy + 9.5, sz - 17.2), board: V(sx - 2.9, sy + 11.35, sz - 16.4) };
{
  const oak = 0x8d6246, hw = z => 10.35 * Math.sqrt(Math.max(0.02, 0.76 - (z / 26.8) ** 2)), slab = (x0, x1, z0, z1) => sb((x0 + x1) / 2, 9.4, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, oak);
  for (let z = -22; z < 22; z += 1) { const w = hw(z + 0.5) + 0.12; for (const [a, b] of z + 1 > 5.3 && z < 7.5 ? [[-w, -0.5], [1.7, w]] : [[-w, w]]) slab(a, b, z, z + 1); } slab(-0.5, 1.7, 5, 5.3); slab(-0.5, 1.7, 7.5, 8);
  for (const s of [-1, 1]) { sb(0.6 + s * 1.17, 6.9, 6.4, 0.14, 4.9, 2.48, wood); sb(0.6, 6.9, 6.4 + s * 1.17, 2.2, 4.9, 0.14, wood); }                                       // tunnel walls
  sb(0.6, 2.25, 7.46, 1.5, 4.5, 0.08, wood); for (let y = 0.5; y < 9.6; y += 0.62) { sb(0.6, y, 7.34, 1.5, 0.08, 0.08, brass); if (y > 4.4) sb(0.6, y + 0.3, 5.46, 1.5, 0.08, 0.08, brass); }                              // rungs both sides
  for (const s of [-1, 1]) { sb(0.6 + s * 1.2, 9.75, 6.4, 0.16, 0.5, 2.56, brass); sb(0.6, 9.75, 6.4 + s * 1.2, 2.5, 0.5, 0.16, brass); }                                        // low rail
  for (const z of [-19, -10, 0, 10, 19]) { const R = Math.sqrt(1 - (z / 26.6) ** 2); shipB.add(new THREE.TorusGeometry(1, 0.012, 6, 48), M(sx, sy + 14.4, sz + z, 10.28 * R, 9.78 * R, 12), dk); } // hoops
  for (const s of [-1, 1]) { sb(s * 5.6, 12.4, -10, 7.4, 6, 0.3, oak); } sb(0, 14.4, -10, 3.8, 2, 0.3, oak); for (const s of [-1, 1]) sb(s * 1.98, 11.4, -9.9, 0.2, 4, 0.35, brass); sb(0, 13.45, -9.9, 4.1, 0.2, 0.35, brass); // wall into the parkour room
  C(sx - 4.4, sy + 9.5, sz + 9, 0.4, 8, dk, T); C(sx + 5, sy + 9.5, sz + 3.2, 0.4, 8, dk, T); for (const [x, z] of [[-4.4, 9], [5, 3.2]]) C(sx + x, sy + 12.6, sz + z, 1.7, 0.25, oak, { to: shipB, seg: 14 });
  sb(0.2, 15.2, 6, 10.4, 0.22, 0.9, oak, { ry: 0.55 }); for (const z of [0.5, 2, 3.5]) sb(0, 12.6, z - 5, 11, 0.12, 0.12, brass);                                                   // high beam, swing bars
  for (const [x, z, s, c] of [[-6.6, 12.5, 1.5, 0x3fa7d6], [-6.4, 12.7, 1, 0xf7b733], [6.6, 11, 1.4, 0xe8503a], [-7, 4, 1.2, 0xf7b733], [4.6, 15.6, 1.1, 0x3fa7d6]]) sb(x, 9.5 + s / 2 + (s === 1 ? 1.5 : 0), z, s, s, s, c, { ry: x + z });
}
for (const [x, y, a] of [[0, 9, 0], [0, -9, 0], [9, 0, 1], [-9, 0, 1]]) shipB.add(G.box, M(sx + x, sy + 14.4 + y, sz + 22, a ? 8 : 0.4, a ? 0.4 : 8, 7), cloth);
for (const s of [-1, 1]) { shipB.add(G.ball, M(sx + s * 7.2, sy + 1, sz + 3, 0.9, 0.9, 2), brass); sb(s * 5.9, 1, 3, 2, 0.25, 0.5, dk, { col: false }); for (const z of [-7, 0, 7]) shipB.add(cylGeo(1, 6), M(sx + s * 4.3, sy + 5.2, sz + z, 0.08, 2.2, 0.08), dk); }
// paint buckets (touch to change fur colour) and the jump button
export const FURS = [0x8a5a3b, 0x5b6472, 0xe0862f, 0xd9443f, 0x3f7fd0, 0x3f9e62, 0x8c5bc4, 0xe87fae, 0xf1ede2, 0x35d0c5];
export const buckets = FURS.map((c, i) => {
  const p = V(sx - 4, sy + 1.15, sz + 2.4 - i * 0.95);
  C(p.x, p.y - 0.3, p.z, 0.25, 0.42, 0x9fb2c9, { to: shipB, rt: 0.3, seg: 10, col: false }); C(p.x, p.y + 0.1, p.z, 0.27, 0.05, c, { to: shipB, seg: 10, col: false }); return { p, c };
});
sb(-4.05, 0.72, -1.9, 0.9, 0.2, 9.7, dk);
// the shop: a wall of slots, and a desk with a taped square, a screen stand and a buy button
export const SHOP = { slots: [], box: V(sx + 3.72, sy + 0.665, sz + 0.35), buy: V(sx + 3.6, sy + 0.7, sz + 1.12), screen: V(sx + 4.02, sy + 1.12, sz + 1.32), rows: [] };
for (const y of [0.5, 1.05]) { sb(4.15, y - 0.025, -3.42, 0.55, 0.05, 3.9, wood); SHOP.rows.push(V(sx + 3.865, sy + y - 0.035, sz - 3.42)); for (let i = 0; i < 4; i++) SHOP.slots.push(V(sx + 4.04, sy + y, sz - 4.85 + i * 0.95)); }
sb(4.15, 1.62, -3.42, 0.55, 0.05, 3.9, wood); sb(4.15, 0.24, -3.42, 0.5, 0.48, 3.9, dk); sb(4.4, 1.05, -3.42, 0.04, 1.15, 3.9, dk);
for (let i = 0; i <= 4; i++) sb(4.15, 1.05, -5.35 + i * 0.965, 0.52, 1.15, 0.045, wood);
sb(3.9, 0.625, 0.85, 1.1, 0.07, 2.1, 0x8a5c3a); for (const [x, z] of [[3.45, -0.1], [3.45, 1.8], [4.35, -0.1], [4.35, 1.8]]) sb(x, 0.3, z, 0.09, 0.6, 0.09, dk); sb(4.05, 0.72, 1.32, 0.1, 0.2, 0.1, 0x3d4a63); sb(3.6, 0.675, 1.12, 0.2, 0.05, 0.2, 0x3d4a63);
export const BUTTON = V(sx + 2.6, sy + 1.12, sz - 8.2);
C(BUTTON.x, sy, BUTTON.z, 0.42, 0.95, 0x3d4a63, { to: shipB, seg: 10 });

/* ---------- chests: the only place weapons come from ---------- */
export const chestSpots = [];
for (const s of [...crateSpots.map(c => V(c.x, c.y + 0.9, c.z)), ...lootSpots.filter((_, i) => i % 5 < 3)]) {
  let y = s.y + 0.2; for (let k = 0; k < 60 && sdf(s.x, y, s.z) > 0.03; k++) y -= Math.max(0.02, sdf(s.x, y, s.z) * 0.8);
  if (chestSpots.some(c => c.p.distanceTo(V(s.x, y, s.z)) < 6) || sdf(s.x, y + 0.62, s.z) < 0.42) continue;
  let a = 0, best = -9; for (let k = 0; k < 8; k++) { const t = k * 0.785, d = sdf(s.x + Math.sin(t) * 1.3, y + 0.7, s.z + Math.cos(t) * 1.3) + sdf(s.x + Math.sin(t) * 0.8, y + 0.7, s.z + Math.cos(t) * 0.8); if (d > best + 0.05) { best = d; a = t; } } // face the open side
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a), p = V(s.x, y - 0.04, s.z); chestSpots.push({ p, a }); addPrim(boxDist(p.x, p.y + 0.3, p.z, 0.46, 0.33, 0.3, q), p.x - 0.6, p.y, p.z - 0.6, p.x + 0.6, p.y + 0.65, p.z + 0.6);
}

/* ---------- turn it all into meshes ---------- */
export function buildWorld(scene) {
  const mat = surfaceMaterial({ flatShading: true }), out = {};
  for (const b of chunks.values()) { const m = new THREE.Mesh(b.build(), mat); m.matrixAutoUpdate = false; scene.add(m); }
  scene.add(new THREE.Mesh(shipB.build(), mat));
  const dyn = (sx_, sy_, sz_, x, y, z, c) => { const m = new THREE.Mesh(new Builder().add(G.box, M(0, 0, 0, sx_, sy_, sz_), c).build(), mat); m.position.set(sx + x, sy + y, sz + z); scene.add(m); return m; };
  out.floor = dyn(9.2, 0.25, 20, 0, -0.125, 0, 0xc98d5c); out.floorPrim = B(sx, sy - 0.125, sz, 9.2, 0.25, 20, 0, { vis: false });
  out.door = dyn(3.7, 3.3, 0.2, 0, 1.6, -10, 0xe8503a); out.doorPrim = B(sx, sy + 1.6, sz - 10, 3.7, 3.3, 0.2, 0, { vis: false });
  for (let i = -4; i <= 4; i++) { const s = new THREE.Mesh(new Builder().add(G.box, M(i, 0.131, 0, 0.04, 0.01, 20), 0x9a6238).build(), mat); out.floor.add(s); }
  out.button = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 8, 0, 6.3, 0, 1.57), new THREE.MeshLambertMaterial({ color: 0xff3b30, emissive: 0x7a0f08 })); out.button.position.copy(BUTTON).y -= 0.17; scene.add(out.button);
  const glass = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(20, 2.1), glass); g.rotation.y = Math.PI / 2; g.position.set(sx + s * 4.65, sy + 2.2, sz); scene.add(g); }
  const mg = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.5), glass); mg.position.set(sx, sy + 1.75, sz + 10); scene.add(mg);
  out.props = [-1, 1].map(s => { const b = new Builder(); for (let k = 0; k < 3; k++) b.add(G.box, M(0, 0, 0, 0.3, 3.4, 0.08, 0, 0.3, 0).premultiply(new THREE.Matrix4().makeRotationZ(k * 1.047)), 0x7a4a30); const m = new THREE.Mesh(b.build(), mat); m.position.set(sx + s * 7.2, sy + 1, sz + 5.1); scene.add(m); return m; });

  // terrain, with baked soft sun shadows and contact shading
  const sun = V(0.55, 0.62, 0.42).normalize(), snow = new THREE.Color(0xf6faff), rockC = new THREE.Color(0x71809b), ice = new THREE.Color(0x7cc7ea), beach = new THREE.Color(0xa9d3ea), shade = new THREE.Color(0x7f9fd6);
  const cols = new Float32Array(H.length * 3), mix = new Float32Array(H.length * 3), c = new THREE.Color();
  for (let k = 0; k <= N; k++) for (let i = 0; i <= N; i++) {
    const o = k * (N + 1) + i, x = i * CELL - HALF, z = k * CELL - HALF, h = H[o];
    if (h > -1) {
      const s = Math.hypot(heightAt(x + 1, z) - h, heightAt(x, z + 1) - h);
      mix[o * 3] = smooth(0.75, 1.3, s + noise(x / 4, z / 4) * 0.25); mix[o * 3 + 1] = iciness(x, z); c.copy(snow).lerp(rockC, smooth(0.85, 1.35, s + noise(x / 4, z / 4) * 0.25)); if (h < 1) c.lerp(beach, smooth(1, 0, h));
      c.lerp(ice, iciness(x, z) * (0.75 - noise(x / 5, z / 5) * 0.3));
      let l = 1; for (let t = 1; t < 26 && l > 0.02; t += 1.6) l = Math.min(l, clamp(4 * sdf(x + sun.x * t, h + 0.3 + sun.y * t, z + sun.z * t) / t + 0.1, 0, 1));
      const f = lerp(0.42, 1, l); c.multiply(new THREE.Color().copy(shade).lerp(new THREE.Color(1, 1, 1), f));
    } else c.set(0x5fa9cf);
    cols.set([c.r, c.g, c.b], o * 3);
  }
  const TS = 20, ground = surfaceMaterial({ ground: true });
  for (let kk = 0; kk < N; kk += TS) for (let ii = 0; ii < N; ii += TS) {
    const p = [], cc = [], tx = [], idx = []; let max = -9;
    for (let k = 0; k <= TS; k++) for (let i = 0; i <= TS; i++) { const o = (kk + k) * (N + 1) + ii + i; max = Math.max(max, H[o]); p.push((ii + i) * CELL - HALF, H[o], (kk + k) * CELL - HALF); cc.push(cols[o * 3], cols[o * 3 + 1], cols[o * 3 + 2]); tx.push(mix[o * 3], mix[o * 3 + 1], 0); }
    if (max < -1) continue;
    for (let k = 0; k < TS; k++) for (let i = 0; i < TS; i++) { const a = k * (TS + 1) + i, b = a + 1, d = a + TS + 1; idx.push(a, d, b, b, d, d + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setAttribute('aTex', new THREE.Float32BufferAttribute(tx, 3)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, ground));
  }
  // sea, floes, icebergs
  const sea = new THREE.Mesh(new THREE.CircleGeometry(1400, 48), new THREE.MeshLambertMaterial({ color: 0x2b7fae })); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.4; scene.add(sea);
  const fl = new Builder();
  for (let i = 0; i < 190; i++) { const a = srand() * 6.283, d = rr(185, 420), r = rr(1.5, 9); fl.add(cylGeo(0.92, 7), M(Math.cos(a) * d, -0.2, Math.sin(a) * d, r, 0.6, r * rr(0.6, 1), 0, srand() * 6), 0xe3f2fc, 0, 0.08); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + srand() * 0.2, d = rr(330, 520), r = rr(14, 40); fl.add(G.ico, M(Math.cos(a) * d, -2, Math.sin(a) * d, r, r * rr(0.7, 1.5), r, srand(), srand() * 6), 0xc9e4f7, 0, 0.1); }
  scene.add(new THREE.Mesh(fl.build(), mat));
  // sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1300, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uS: { value: 0 }, sun: { value: sun } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float uT,uS;uniform vec3 sun;void main(){vec3 n=normalize(d);float h=max(n.y,0.);
      vec3 c=mix(vec3(1.,.80,.70),vec3(.62,.80,.96),smoothstep(0.,.16,h));c=mix(c,vec3(.20,.45,.80),smoothstep(.1,.75,h));
      if(n.y<0.)c=vec3(.80,.86,.94);float s=max(dot(n,sun),0.);c+=vec3(1.,.75,.45)*(pow(s,24.)*.35+pow(s,900.)*2.);
      float a=sin(n.x*7.+sin(n.z*5.+uT*.15)*1.4+uT*.1)*.5+.5;c+=vec3(.12,.65,.5)*pow(a,3.)*smoothstep(.25,.4,h)*smoothstep(.75,.45,h)*.28;
      c=mix(c,vec3(.72,.80,.90),uS);gl_FragColor=vec4(c,1.);}` }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); out.sky = sky;
  // drifting clouds around the airship
  const cb = new Builder(); for (let i = 0; i < 5; i++) cb.add(G.ico, M((i - 2) * 5, Math.sin(i * 2) * 1.2, Math.cos(i * 3) * 2, 5 - Math.abs(i - 2), 2.6 - Math.abs(i - 2) * 0.5, 4), 0xffffff);
  out.clouds = new THREE.InstancedMesh(cb.build(), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8fa9c8, emissiveIntensity: 0.35 }), 22); out.clouds.frustumCulled = false; scene.add(out.clouds);
  out.cloudAt = Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, d = rr(45, 230); const x = Math.cos(a) * d; return V(sx + (Math.abs(x) < 38 ? (x < 0 ? -38 : 38) : x), rr(118, 190), sz + Math.sin(a) * d); });
  scene.add(new THREE.HemisphereLight(0xcfe2fb, 0x9aa3b8, 2.3)); const dl = new THREE.DirectionalLight(0xffdfb8, 3.4); dl.position.copy(sun); scene.add(dl);
  scene.fog = new THREE.Fog(0xcfdeee, 130, 720);
  return out;
}
// Top-down map picture for the wrist map
export function mapImage(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), im = g.createImageData(size, size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i / size - 0.5) * 400, z = (j / size - 0.5) * 400, h = heightAt(x, z), o = (j * size + i) * 4;
    let c = [43, 127, 174]; if (h > SEA + 0.02) { const s = clamp(1 + (heightAt(x - 2, z - 2) - heightAt(x + 2, z + 2)) * 0.09, 0.55, 1.1); c = icy(x, z) ? [130 * s, 205 * s, 238 * s] : [228 * s, 238 * s, 250 * s]; }
    im.data.set([...c, 255], o);
  }
  g.putImageData(im, 0, 0); g.fillStyle = '#2f7566'; for (const [x, z] of treeAt) { g.beginPath(); g.arc((x / 400 + 0.5) * size, (z / 400 + 0.5) * size, size / 130, 0, 7); g.fill(); }
  return cv;
}
