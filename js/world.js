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
for (const [l, cs] of [[L.wood, [0x9a5f3c, 0x74442d, 0xb9794c, 0x7a4a30, 0x8d6246, 0xc98d5c, 0x9a6238, 0xa9713f, 0x8a4f33, 0xc4483a, 0x6e5136, 0x5b432d, 0x716251, 0x5a4e41, 0x3fa7d6, 0xf7b733, 0xe8503a, 0x8a5c3a]], [L.bark, [0x4d463e, 0x6b4a3a, 0x4a3b30]], [L.mud, [0x7a6347, 0x6b563d]], [L.sandbag, [0xa3957a, 0x948770, 0x9b8c6c, 0xb39b70, 0xa08a62, 0x8f7b56, 0x9a9068]], [L.brick, [0x8f6655, 0x7d5a4b, 0x977464, 0x9a5a42, 0x86503c, 0xa8694c]], [L.rock, [0x857d70]], [L.concrete, [0x7d8697, 0xf0ead8, 0x5c6b84, 0x8f8b80, 0x7a766c]], [L.ice, [0x7fd4f5, 0xa7b9ff, 0x9fe0f7, 0x6fd6ff]], [L.grass, [0x5f6b38, 0x525e30]], [L.fabric, [0x2f6fa8, 0xf7f3e6, 0x8a8560, 0x6f6c4a, 0xd8cfb4, 0xb3261e]], [L.plain, [0xffe59a, 0x8fb6d8, 0x7da5c9, 0x6c93b8]]]) for (const c of cs) SURF.set(c, l);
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

/* ---------- terrain: a trench battlefield. North line at z -48, south line at z 48, no man's land between ---------- */
export const N = 256, CELL = 1.25, HALF = N * CELL / 2;
export const SITES = [
  { name: 'North Trench', x: 5, z: -50 }, { name: 'South Trench', x: -5, z: 50 }, { name: "No Man's Land", x: -12, z: 2 }, { name: 'Ruined Village', x: -104, z: 0 }, { name: 'Bunker Hill', x: 96, z: 0 },
  { name: 'Artillery', x: -70, z: -116 }, { name: 'Field Hospital', x: 84, z: 116 }, { name: 'Supply Depot', x: -72, z: 116 }, { name: 'Tank Graveyard', x: 78, z: -112 },
];
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => {
  const i = Math.floor(x), k = Math.floor(z), a = smooth(0, 1, x - i), b = smooth(0, 1, z - k);
  return lerp(lerp(hash(i, k), hash(i + 1, k), a), lerp(hash(i, k + 1), hash(i + 1, k + 1), a), b);
};
// Trench centre lines. Zigzags stop anyone shooting the whole length of a trench.
const TR = []; // { ax, az, bx, bz, front } front: which side faces the enemy (+1 = left of travel)
{
  const line = (pts, front) => { for (let i = 0; i + 1 < pts.length; i++) TR.push({ ax: pts[i][0], az: pts[i][1], bx: pts[i + 1][0], bz: pts[i + 1][1], front }); };
  for (const s of [-1, 1]) { // -1 north, 1 south
    const f = [], b = []; for (let i = 0; i <= 12; i++) f.push([-108 + i * 18, s * (44 + (i % 2) * 9)]); for (let i = 0; i <= 6; i++) b.push([-84 + i * 28, s * (82 + (i % 2) * 7)]); line(f, s); line(b, 0);
    for (const [i, j] of [[2, 1], [5, 2], [7, 4], [10, 5]]) { const p = f[i], q = b[j], m = [(p[0] + q[0]) / 2 + s * 5, (p[1] + q[1]) / 2]; line([p, m, q], 0); }
    line([f[s < 0 ? 4 : 8], [f[s < 0 ? 4 : 8][0] + 4, s * 26]], 0); // sap running out into no man's land
  }
}
const segD = (t, x, z) => { const dx = t.bx - t.ax, dz = t.bz - t.az, k = clamp(((x - t.ax) * dx + (z - t.az) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - t.ax - dx * k, z - t.az - dz * k); };
const trenchD = (x, z, skip) => { let d = 99; for (const t of TR) if (t !== skip) d = Math.min(d, segD(t, x, z)); return d; };
// Shell holes, thickest in the middle
const HOLES = [{ x: -10, z: 4, r: 13, d: 4.2 }, { x: 34, z: -9, r: 8, d: 2.6 }, { x: -46, z: -8, r: 9, d: 2.9 }, { x: 58, z: 14, r: 7, d: 2.3 }];
for (let i = 0; i < 1500 && HOLES.length < 120; i++) {
  const mid = i % 3, x = rr(-138, 138), z = mid ? rr(-36, 36) : rr(-138, 138), R = rr(2.2, mid ? 6 : 4.5); if (trenchD(x, z) < R + 4.5 || HOLES.some(h => Math.hypot(h.x - x, h.z - z) < (h.r + R) * 0.8) || Math.hypot(x - 96, z) < 26 || x < -78 && Math.abs(z) < 30 && R > 3) continue; HOLES.push({ x, z, r: R, d: R * 0.34 });
}
const FLAT = [[-104, 0, 22, 2.4], [96, 0, 13, 9.5], [-70, -116, 20, 3], [84, 116, 20, 3.2], [-72, 116, 20, 3], [78, -112, 16, 3]]; // x, z, radius, height
function groundAt(x, z) { // before anyone started digging
  let h = 1.4 + noise(x / 44 + 3, z / 44) * 3.4 + noise(x / 15, z / 15) * 0.9 + noise(x / 5, z / 5) * 0.18; h += 7.5 * smooth(40, 12, Math.hypot(x - 96, z));
  for (const [a, b, R, y] of FLAT) h = lerp(h, y, smooth(R + 12, R, Math.hypot(x - a, z - b))); return lerp(h, 2.5, smooth(146, 157, Math.max(Math.abs(x), Math.abs(z))));
}
const DEEP = 2.25;
function rawHeight(x, z) {
  let h = groundAt(x, z); for (const c of HOLES) { const q = Math.hypot(x - c.x, z - c.z) / c.r; if (q < 1.6) h += q < 1 ? -c.d * (1 - q * q) + c.d * 0.24 * q * q : c.d * 0.24 * smooth(1.6, 1, q); }
  const d = trenchD(x, z); return d < 3.8 ? lerp(h, h - DEEP, smooth(3.6, 2.4, d)) : h;
}
const H = new Float32Array((N + 1) * (N + 1));
for (let k = 0; k <= N; k++) for (let i = 0; i <= N; i++) H[k * (N + 1) + i] = rawHeight(i * CELL - HALF, k * CELL - HALF);
export const inSea = () => false, icy = () => false;
export function heightAt(x, z) {
  const fx = (x + HALF) / CELL, fz = (z + HALF) / CELL, i = Math.floor(fx), k = Math.floor(fz);
  if (i < 0 || k < 0 || i >= N || k >= N) return 2.5;
  const u = fx - i, v = fz - k, o = k * (N + 1) + i, a = H[o], b = H[o + 1], c = H[o + N + 1], d = H[o + N + 2];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
const wetness = (x, z) => { let w = 0; for (const c of HOLES) if (c.r > 3.4) w = Math.max(w, smooth(0.62, 0.3, Math.hypot(x - c.x, z - c.z) / c.r)); return Math.max(w, trenchD(x, z) < 1.6 ? smooth(0.56, 0.72, noise(x / 3.2, z / 3.2)) : 0); };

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
  if (o.col === false) return null;
  const R = Math.hypot(sx, sy, sz) / 2;
  const bx = q.x || q.y || q.z ? [R, R, R] : [sx / 2, sy / 2, sz / 2];
  return addPrim(boxDist(x, y, z, sx / 2, sy / 2, sz / 2, q), x - bx[0], y - bx[1], z - bx[2], x + bx[0], y + bx[1], z + bx[2]);
}
// Upright cylinder or cone frustum standing on y.
export function C(x, y, z, r, h, color, o = {}) {
  const rt = o.rt ?? r, to = o.to || chunkAt(x, z);
  to.add(cylGeo(rt / r, o.seg || 9), M(x, y + h / 2, z, r, h, r, 0, srand() * 3), color, 0, 0.12);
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
export function rock(x, y, z, r, color = 0x857d70) {
  const to = chunkAt(x, z);
  to.add(G.ico, M(x, y, z, r, r * 0.95, r, srand() * 3, srand() * 3), color, 0, 0.2);
  addPrim((a, b, c) => Math.hypot(a - x, b - y, c - z) - r * 0.97, x - r, y - r, z - r, x + r, y + r, z + r);
}
const yOf = (x, z) => arena ? arena.y : heightAt(x, z);
export function pine(x, z, h) {
  const y = yOf(x, z) - 0.3, r = h * 0.045 + 0.1;
  C(x, y, z, r, h * 0.8, 0x6b4a3a, { seg: 7 });
  const L = 3, y0 = y + h * 0.28;
  for (let k = 0; k < L; k++) {
    const R = h * (0.27 - k * 0.06), hh = h * 0.3, yy = y0 + k * h * 0.19;
    C(x, yy, z, R, hh, k % 2 ? 0x5f6b38 : 0x525e30, { rt: R * 0.12, seg: 8 });
  }
}
export function igloo(x, z, R, yaw) {
  const y = yOf(x, z) - 0.1, to = chunkAt(x, z), dome = new THREE.SphereGeometry(1, 18, 8, 0, 6.2832, 0, Math.PI / 2);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // the door faces local +x; cut those triangles out of the shell
  for (const [rad, col, flip] of [[R, 0xb39b70, 1], [R - 0.35, 0x8f7b56, -1]]) {
    const g = dome.toNonIndexed(), p = g.attributes.position, keep = [];
    for (let i = 0; i < p.count; i += 3) {
      const mx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, my = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, mz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      if (mx > 0 && Math.abs(mz * R) < 1.05 && my * R < 2) continue;
      const o = flip > 0 ? [0, 1, 2] : [0, 2, 1]; for (const k of o) keep.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
    }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); g2.computeVertexNormals();
    let f = 0; to.add(g2, M(x, y, z, rad, rad, rad, 0, yaw), () => { const q = (f++ / 3 | 0) / 2 | 0; return hash(q, rad) > 0.5 ? col : 0xa08a62; });
  }
  addPrim((a, b, e) => {
    a -= x; b -= y; e -= z; const lx = a * c - e * s, lz = a * s + e * c;
    const shell = Math.max(Math.abs(Math.hypot(a, b, e) - (R - 0.175)) - 0.175, -b);
    return Math.max(shell, -Math.max(-lx, Math.abs(lz) - 1.05, b - 2.0));
  }, x - R, y, z - R, x + R, y + R, z + R);
  const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  for (const side of [-1, 1]) { const [px, pz] = P(R + 0.3, side * 1.25); B(px, y + 0.95, pz, 1.5, 2.1, 0.4, 0x5b432d, { ry: yaw }); }
  const [px, pz] = P(R + 0.3, 0); B(px, y + 2.15, pz, 1.6, 0.35, 2.9, 0x6e5136, { ry: yaw });
}
export const crystal = (x, y, z, r, h, col = 0x8f8b80) => C(x, y, z, r, h, col, { seg: 6, rt: r * 0.82 });

/* ---------- build the battlefield ---------- */
export const lootSpots = [], crateSpots = [], PLANS = [], SMOKE = [[-30, -20, 1.6, 34], [66, -118, 2.2, 46], [-112, 14, 1.8, 40], [30, 24, 1.4, 30], [122, 70, 1.6, 36]];
const loot = (x, y, z) => lootSpots.push(V(x, y, z)), crate = (x, z, y) => crateSpots.push(V(x, y ?? yOf(x, z), z));
const OAK = 0x716251, PLK = 0x5a4e41, BAGS = [0xa3957a, 0x948770, 0x9b8c6c], STEEL = 0x4d5147, OLIVE = 0x5d6142, RUST = 0x7a4a32;
const spin = (ry, x, z) => { const c = Math.cos(ry), s = Math.sin(ry); return (a, b) => [x + a * c + b * s, z - a * s + b * c]; }; // local to world for a prop turned by ry
const bagWall = (x, z, w, h, d, ry, y = yOf(x, z)) => B(x, y + h / 2 - 0.12, z, w, h, d, BAGS[Math.abs(x + z | 0) % 3], { ry });
const barrel = (x, z, c = 0x5d6142, y = yOf(x, z)) => { C(x, y, z, 0.32, 0.95, c, { seg: 12 }); for (const k of [0.3, 0.62]) C(x, y + k, z, 0.335, 0.05, 0x3a3d30, { seg: 12, col: false }); };
const ammo = (x, z, ry = 0, y = yOf(x, z), k = 1) => { B(x, y + 0.24 * k, z, 1.1 * k, 0.46 * k, 0.6 * k, 0x6a6a45, { ry }); B(x, y + 0.42 * k, z, 1.14 * k, 0.06, 0.64 * k, 0x3a3d30, { ry, col: false }); };

// Which bits of a trench side are solid wall: whole, or just the half that misses a junction
const trenchFree = (t, cx, cz, ux, uz, s, len) => { const ok = o => trenchD(cx + ux * o - uz * s * 1.5, cz + uz * o + ux * s * 1.5, t) > 1.42, a = [-0.45, -0.32, -0.18, -0.05, 0.05, 0.18, 0.32, 0.45].map(k => ok(k * len)); if (a.every(Boolean)) return [[0, len]]; const out = []; for (let k = 0; k < 4; k++) if (a[k * 2] && a[k * 2 + 1]) out.push([(k - 1.5) / 4 * len, len / 4 + 0.05]); return out; };
// Trenches: plank walls, duckboard floors, sandbag parapets and a fire step toward the enemy
for (const t of TR) {
  const L = Math.hypot(t.bx - t.ax, t.bz - t.az), ux = (t.bx - t.ax) / L, uz = (t.bz - t.az) / L, ry = Math.atan2(ux, uz), n = Math.max(1, Math.round(L / 2.4)), len = L / n;
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * len, cx = t.ax + ux * c, cz = t.az + uz * c, fl = heightAt(cx, cz);
    if (i % 2 === 0 || trenchD(cx, cz, t) > 2) { B(cx, fl + 0.05, cz, 1.25, 0.07, len * 0.97, OAK, { ry, rx: 0, col: false }); for (let k = 0; k < 4; k++) B(cx + ux * (k - 1.5) * len / 4, fl + 0.1, cz + uz * (k - 1.5) * len / 4, 1.35, 0.04, 0.2, PLK, { ry, col: false }); }
    for (const s of [-1, 1]) for (const part of trenchFree(t, cx, cz, ux, uz, s, len)) {
      const [off, len_] = part, cx_ = cx + ux * off, cz_ = cz + uz * off, wx = cx_ - uz * s * 1.5, wz = cz_ + ux * s * 1.5;
      const gx = cx_ - uz * s * 3.7, gz = cz_ + ux * s * 3.7, top = Math.max(fl + 1.7, Math.min(heightAt(gx, gz), fl + DEEP + 0.3)), h = top - fl + 0.2;
      B(wx, fl + h / 2 - 0.1, wz, 0.1, h, len_ + 0.04, i % 3 ? OAK : PLK, { ry }); B(wx + uz * s * 0.09, fl + h / 2, wz - ux * s * 0.09, 0.12, h + 0.2, 0.14, 0x4d463e, { ry, col: false });
      const px = cx_ - uz * s * 2.5, pz = cz_ + ux * s * 2.5, up = hash(cx_, cz_ + s) > 0.86 ? 0.1 : 0.62; B(px, top + up / 2 - 0.28, pz, 2.1, up + 0.42, len_ + 0.06, BAGS[(i + (s > 0 ? 1 : 0)) % 3], { ry, rz: s * 0.03 }); if (up > 0.3 && hash(cz_, cx_) > 0.35) B(px + uz * s * 0.3, top + up - 0.04, pz - ux * s * 0.3, 1.05, 0.26, len_ * 0.82, BAGS[(i + 2) % 3], { ry, rz: s * 0.05 });
      if (t.front && s === (ux * 1 > 0 ? -t.front : t.front)) B(cx_ - uz * s * 1.2, fl + 0.24, cz_ + ux * s * 1.2, 0.5, 0.5, len_, OAK, { ry });
    }
  }
}
// Covered dugouts: planks and sandbags roof over a stretch of trench
for (const i of [1, 4, 8, 11, 13, 17, 27, 31, 35, 38, 42, 47]) { const t = TR[i % TR.length], k = 0.5, x = lerp(t.ax, t.bx, k), z = lerp(t.az, t.bz, k), ry = Math.atan2(t.bx - t.ax, t.bz - t.az), y = heightAt(x, z) + DEEP + 0.28; B(x, y, z, 4, 0.16, 5, OAK, { ry }); B(x, y + 0.36, z, 3.8, 0.56, 4.7, BAGS[i % 3], { ry }); const [a, b] = spin(ry, x, z)(0.5, 0.4); crate(a, b); for (const s of [-1, 1]) { const [c, d] = spin(ry, x, z)(s * 1.32, -2.2); B(c, y - 1.2, d, 0.18, 2.4, 0.18, 0x4d463e, { ry }); } }
TR.forEach((t, i) => { if (i % 3 === 0) crate(t.ax, t.az); else if (i % 3 === 1) loot(lerp(t.ax, t.bx, 0.3), heightAt(lerp(t.ax, t.bx, 0.3), lerp(t.az, t.bz, 0.3)) + 0.7, lerp(t.az, t.bz, 0.3)); });
for (let i = 0; i < 26; i++) { const t = TR[(i * 7) % TR.length], k = 0.2 + srand() * 0.6, x = lerp(t.ax, t.bx, k), z = lerp(t.az, t.bz, k), L = Math.hypot(t.bx - t.ax, t.bz - t.az), s = i % 2 ? 1 : -1; if (trenchD(x, z, t) > 3) ammo(x - (t.bz - t.az) / L * s * 1.05, z + (t.bx - t.ax) / L * s * 1.05, Math.atan2(t.bx - t.ax, t.bz - t.az) + 1.57, undefined, 0.7); }

// Barbed wire in front of both lines
const coil = new THREE.TorusGeometry(1, 0.022, 3, 11);
for (const s of [-1, 1]) for (let i = 0; i < 44; i++) { const x = -106 + i * 4.8, z = s * (33 + Math.sin(i * 0.9) * 3); if (hash(i, s) > 0.8 || trenchD(x, z) < 5) continue; const y = heightAt(x, z), to = chunkAt(x, z); for (const k of [-1, 1]) to.add(G.box, M(x + 2.1 * k, y + 0.55, z + k * 0.3, 0.09, 1.3, 0.09, 0.2 * k, 0, 0.12), 0x4d463e); for (let k = 0; k < 6; k++) to.add(coil, M(x - 2 + k * 0.8, y + 0.42, z + Math.sin(k) * 0.12, 0.5, 0.5, 0.5, 0.2, 1.1 + (k % 2) * 0.8), 0x4b423a, 0, 0, L.metal); }
// Tank traps
for (const [x, z] of [[14, 20], [19, 17], [24, 21], [-62, 16], [-57, 19], [-34, 22], [44, -24], [49, -21], [-20, -24], [70, -20]]) { const y = heightAt(x, z) + 0.55; for (const [a, b, c] of [[0.8, 0.4, 0], [-0.8, 1.4, 0.3], [0.2, 2.3, 0.9]]) B(x, y, z, 0.2, 2.6, 0.2, 0x55473a, { rx: a, ry: b, rz: c }); }

// Machines of war
function tank(x, z, ry, y = heightAt(x, z), rz = 0) { // rhomboid heavy tank
  const at = spin(ry, x, z), to = chunkAt(x, z), sh = new THREE.Shape([[-3.9, 0.9], [-3.3, 0.15], [2.4, 0.05], [4.1, 1.5], [3.9, 2.1], [2.7, 2.45], [-3.1, 2.2]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }); g.translate(0, 0, -0.3); g.rotateY(Math.PI / 2);
  const base = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')), V(1, 1, 1)), put = (geo, m, c) => to.add(geo, m.premultiply(base), c, 0, 0.1, L.metal);
  for (const s of [-1, 1]) { put(g, M(s * 1.45, 0, 0), 0x55503c); for (let k = 0; k < 13; k++) put(G.box, M(s * 1.45, k < 8 ? 2.42 - k * 0.012 : 0.05, k < 8 ? -2.4 + k * 0.75 : -2.2 + (k - 8) * 1.1, 0.72, 0.09, 0.3), 0x3b382c); put(G.box, M(s * 2.05, 1.15, 0.3, 0.7, 1.1, 1.7), 0x5f5a42); put(cylGeo(1, 10), M(s * 2.2, 1.2, -1.1, 0.09, 1.5, 0.09, Math.PI / 2), 0x2f2f28); }
  put(G.box, M(0, 1.3, 0.2, 2.4, 1.7, 5.4), 0x625d45); put(G.box, M(0, 2.45, -1.6, 1.5, 0.7, 1.4), 0x5a5540); put(G.box, M(0, 2.5, -2.32, 1.1, 0.12, 0.05), 0x15140f); put(cylGeo(1, 10), M(0, 2.7, 1.2, 0.12, 0.5, 0.12), 0x3b382c);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')); for (const [a, b, c, u, v, w] of [[0, 1.25, 0, 1.78, 1.05, 3.3], [0, 2.45, -1.6, 0.75, 0.36, 0.7], [0, 1.15, 0.3, 2.4, 0.55, 0.85], [0, 1.65, -3.4, 1.78, 0.6, 0.6]]) { const p = V(a, b, c).applyMatrix4(base), R = Math.hypot(u, v, w); addPrim(boxDist(p.x, p.y, p.z, u, v, w, q), p.x - R, p.y - R, p.z - R, p.x + R, p.y + R, p.z + R); }
  crate(...at(3.6, 2)); return at;
}
tank(-34, 15, 0.7, heightAt(-34, 15) - 0.3, 0.1); tank(48, -6, -0.5); tank(70, -106, 0.4); tank(86, -118, 1.9, heightAt(86, -118) - 0.25, -0.12); tank(78, -98, 2.7); tank(12, 112, 0.2);
{ // crashed biplane, nose down in no man's land
  const x = 14, z = -20, y = heightAt(x, z) + 1.5, o = { ry: 0.6, rx: -0.35 }; B(x, y, z, 0.9, 1, 6.2, 0x8a8560, o); B(x, y - 0.35, z - 1.4, 9.5, 0.12, 1.5, 0x6f6c4a, { ry: 0.6, rx: -0.35, rz: 0.12 }); B(x, y + 1.35, z - 1.5, 9.5, 0.12, 1.5, 0x6f6c4a, { ry: 0.6, rx: -0.35, rz: 0.12 }); for (const k of [-3.4, -1.2, 1.2, 3.4]) { const [a, b] = spin(0.6, x, z - 1.4)(k, 0); B(a, y + 0.5 + k * 0.1, b, 0.08, 1.8, 0.08, PLK, { col: false }); } const [a, b] = spin(0.6, x, z)(0, 2.9); B(a, y + 1.6, b, 2.8, 0.1, 0.9, 0x6f6c4a, o); B(a, y + 2, b, 0.1, 1.1, 0.9, 0xb3261e, o); const [c, d] = spin(0.6, x, z)(0, -3.2); C(c, y - 1.6, d, 0.5, 0.9, 0x3a3d30, { seg: 12 }); B(c, y - 1.1, d - 0.5, 0.2, 2.6, 0.08, PLK, { rz: 0.7, col: false }); loot(x + 3, heightAt(x + 3, z + 3) + 0.7, z + 3);
}
function gun(x, z, ry) { // field gun behind a splinter shield
  const y = yOf(x, z), at = spin(ry, x, z), P = (a, b) => at(a, b); for (const s of [-1, 1]) { const [a, b] = P(s * 0.85, 0); const w = new THREE.TorusGeometry(1, 0.1, 6, 18); chunkAt(x, z).add(w, M(a, y + 0.62, b, 0.6, 0.6, 0.6, 0, ry + Math.PI / 2), 0x5b432d, 0, 0, L.wood); for (let k = 0; k < 4; k++) chunkAt(x, z).add(G.box, M(a, y + 0.62, b, 0.05, 1.15, 0.07, k * 0.785, ry), 0x5b432d); const [c, d] = P(s * 0.62, -0.35); B(c, y + 1.05, d, 0.75, 1.15, 0.06, STEEL, { ry, rx: 0.12 }); }
  const [a, b] = P(0, -1.1); B(a, y + 1.2, b, 0.24, 0.24, 2.9, 0x3f4238, { ry, rx: 0.2 }); const [c, d] = P(0, 1.3); B(c, y + 0.4, d, 0.35, 0.25, 2.8, OLIVE, { ry, rx: 0.2 }); B(x, y + 0.7, z, 1.7, 0.16, 0.16, 0x3a3d30, { ry }); for (let k = 0; k < 5; k++) { const [e, f] = P(-1.7 + k * 0.13, 1.5 + (k % 2) * 0.16); C(e, y, f, 0.06, 0.5, 0xb08d3f, { rt: 0.05, seg: 8, col: false }); C(e, y + 0.5, f, 0.05, 0.16, 0x4d5147, { rt: 0.008, seg: 8, col: false }); }
}
for (let i = 0; i < 4; i++) { const x = -91 + i * 14, z = -116 + (i % 2) * 5; gun(x, z, Math.PI); for (const [a, b, w, r] of [[-3, 0.6, 3, 1.57], [3, 0.6, 3, 1.57], [-1.9, 2.7, 2.4, 0.5], [1.9, 2.7, 2.4, -0.5]]) bagWall(x + a, z + b, w, 1.1, 0.7, r); ammo(x + 1.9, z - 1.2, 0.3); ammo(x + 1.9, z - 1.2, 0.5, yOf(x, z) + 0.46); crate(x - 1.8, z - 2.2); }

// Ruined village: brick houses with the tops blown off
function ruin(x, z, w, d, sd, tall = 5.5, col = 0x8f6655) {
  const y = yOf(x, z), T = 0.45; PLANS.push([x, z, w, d]); let q = sd; const R = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; B(x, y + 0.02, z, w, 0.2, d, 0x7a766c);
  const wall = (ax, az, bx, bz, door) => { const Ln = Math.hypot(bx - ax, bz - az), n = Math.round(Ln / 1.35), ry = Math.atan2(bx - ax, bz - az); let h = tall * (0.45 + R() * 0.55); for (let i = 0; i < n; i++) { h = clamp(h + (R() - 0.5) * 2.6, 0.7, tall); const t = (i + 0.5) / n, cx = lerp(ax, bx, t), cz = lerp(az, bz, t), l = Ln / n + 0.02, gap = door && Math.abs(i - (n >> 1)) < 1, win = !gap && i % 3 === 1; if (gap) { if (h > 2.9) B(cx, y + 2.5 + (h - 2.5) / 2, cz, T, h - 2.5, l, col, { ry }); continue; } if (win && h > 1.2) { B(cx, y + 0.5, cz, T, 1, l, col, { ry }); B(cx, y + 1.04, cz, T + 0.16, 0.1, l, 0x8f8b80, { ry, col: false }); if (h > 2.6) B(cx, y + 2.2 + (h - 2.2) / 2, cz, T, h - 2.2, l, col, { ry }); } else B(cx, y + h / 2, cz, T, h, l, col, { ry }); } };
  wall(x - w / 2, z - d / 2, x + w / 2, z - d / 2, sd % 2); wall(x + w / 2, z - d / 2, x + w / 2, z + d / 2, !(sd % 2)); wall(x + w / 2, z + d / 2, x - w / 2, z + d / 2, true); wall(x - w / 2, z + d / 2, x - w / 2, z - d / 2);
  B(x - w * 0.22, y + 2.75, z - d * 0.2, w * 0.5, 0.18, d * 0.55, PLK); for (const [a, b] of [[-0.02, 0.06], [-0.44, 0.06]]) B(x + a * w, y + 1.4, z + b * d, 0.2, 2.7, 0.2, 0x4d463e); for (let i = 0; i < 3; i++) B(x + w * 0.2 + i * 0.7, y + 1.4, z + (i - 1) * 1.1, 0.18, 4.4, 0.2, 0x4d463e, { rx: 0.9 + i * 0.2, ry: i });
  for (let i = 0; i < 6; i++) rock(x + (R() - 0.5) * w * 1.2, y + 0.05, z + (R() - 0.5) * d * 1.2, 0.3 + R() * 0.6, i % 2 ? 0x7d5a4b : 0x8f8b80); loot(x - w * 0.22, y + 3.4, z - d * 0.2); crate(x + w * 0.2, z - d * 0.22, y + 0.12);
}
ruin(-118, -10, 9, 7.5, 11); ruin(-100, -12, 8, 9, 24, 6.5, 0x977464); ruin(-120, 12, 8, 8, 37, 4.8, 0x7d5a4b); ruin(-92, 6, 7, 7, 52, 5); ruin(-86, -14, 6.5, 7, 73, 4.4, 0x7d5a4b); ruin(-28, 104, 8, 7, 91, 4.5); ruin(34, -98, 8, 7.5, 113, 5, 0x977464);
{ // church with a broken tower you can climb
  const x = -104, z = 14, y = yOf(x, z), S = 0x8f8b80; PLANS.push([x, z, 7, 13]); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const h = [6, 6.4, 5.2, 3.6, 2.4, 3.2][i] * (s > 0 ? 1 : 0.86), cz = z - 5 + i * 2.05; if (i % 2) { B(x + s * 3.4, y + 0.7, cz, 0.6, 1.4, 2.06, S); if (h > 3.6) B(x + s * 3.4, y + 3.4 + (h - 3.4) / 2, cz, 0.6, h - 3.4, 2.06, S); } else B(x + s * 3.4, y + h / 2, cz, 0.6, h, 2.06, S); }
  for (const s of [-1, 1]) for (const k of [-1, 1]) B(x + s * 1.75, y + 6, z - 8 + k * 1.75, 1.1, 12, 1.1, S); for (const yy of [4.2, 8.2]) { B(x, y + yy, z - 8, 4.6, 0.25, 4.6, PLK); for (const [a, b, r] of [[0, -2, 0], [2, 0, 1.57], [-2, 0, 1.57]]) B(x + a, y + yy + 0.7, z - 8 + b, 2.6, 1.1, 0.4, S, { ry: r }); } B(x, y + 12.1, z - 8, 4.8, 0.4, 4.8, S); C(x, y + 12.3, z - 8, 3, 3.4, 0x4d5147, { rt: 0.9, seg: 4 }); B(x - 2.4, y + 6.4, z - 5.8, 0.5, 12.5, 0.12, OAK); for (let i = 0; i < 20; i++) B(x - 2.4, y + 0.5 + i * 0.6, z - 5.68, 0.6, 0.07, 0.1, PLK, { col: false });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B(x + s * 1.3, y + 0.35, z - 3 + i * 1.7, 1.7, 0.5, 0.4, PLK); loot(x, y + 4.9, z - 8); loot(x + 0.6, y + 8.9, z - 7.6); crate(x, z + 4.5, y);
}
// Bunker Hill: concrete strongpoint with firing slits
{
  const x = 96, z = 0, y = 9.4, K = 0x8f8b80, K2 = 0x7a766c, slit = (cx, cz, w, ry) => { B(cx, y + 0.65, cz, w, 1.3, 0.8, K, { ry }); B(cx, y + 2.35, cz, w, 1.1, 0.8, K, { ry }); for (const k of [-1, 0, 1]) { const [a, b] = spin(ry, cx, cz)(k * (w / 2 - 0.3), 0); B(a, y + 1.5, b, 0.6, 0.7, 0.8, K, { ry }); } }; PLANS.push([x, z, 12, 9]);
  B(x, y - 0.1, z, 12, 0.3, 9, K2); slit(x, z - 4.3, 12, 0); slit(x - 5.7, z, 8.6, 1.5708); slit(x, z + 4.3, 12, 0); B(x + 5.7, y + 1.45, z - 2.8, 0.8, 2.9, 3, K); B(x + 5.7, y + 1.45, z + 2.8, 0.8, 2.9, 3, K); B(x, y + 3.15, z, 12.6, 0.6, 9.6, K2); B(x + 1, y + 1.45, z - 1.2, 0.5, 2.9, 4.6, K);
  for (const [a, b, w, r] of [[-4, -3.6, 4, 0], [4, 3.6, 4, 0], [-5, 2, 3.4, 1.57]]) bagWall(x + a, z + b, w, 0.95, 0.7, r, y + 3.5); B(x + 7.4, y + 1.6, z, 0.5, 4.6, 1, OAK, { rz: 0.5 }); C(x + 3, y + 3.4, z - 2, 0.05, 5, 0x3a3d30, { seg: 6 }); B(x + 4, y + 7.6, z - 2, 1.9, 1.1, 0.05, 0xb3261e, { col: false }); loot(x - 3, y + 4.1, z); crate(x - 3.4, z + 1.5, y + 0.1); crate(x + 3.4, z - 2.4, y + 0.1); loot(x + 3.4, y + 0.9, z + 2.4);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.35, R = 11.5; if (i % 4 !== 3) bagWall(x + Math.cos(a) * R, z + Math.sin(a) * R, 3.4, 1.15, 0.8, -a + 1.57); } crate(x - 13, z + 7); crate(x + 12, z - 9);
}
// Field hospital: canvas tents
for (const [i, [x, z, ry]] of [[74, 110, 0], [86, 108, 0.1], [98, 113, -0.2], [82, 124, 1.5]].entries()) {
  const y = yOf(x, z), at = spin(ry, x, z), W = 0xd8cfb4; for (const s of [-1, 1]) { const [a, b] = at(s * 1.75, 0); B(a, y + 2.35, b, 4.1, 0.08, 8, W, { ry, rz: -s * 0.62 }); const [c, d] = at(s * 3.3, 0); B(c, y + 0.6, d, 0.08, 1.2, 8, W, { ry }); } for (const k of [-3.9, 3.9]) { const [a, b] = at(0, k); C(a, y, b, 0.07, 3.6, PLK, { seg: 6 }); }
  const [a, b] = at(1.05, 0); for (const [u, v] of [[1.5, 0.45], [0.45, 1.5]]) B(...(p => [p[0], y + 2.98, p[1]])(at(1.05, 0)), u, 0.05, v, 0x3f6b3c, { ry, rz: -0.62, col: false }); void a; void b; for (let k = -1; k <= 1; k++) { const [c, d] = at(-2, k * 2.4); B(c, y + 0.42, d, 0.85, 0.12, 1.9, 0x8a8560, { ry }); B(c, y + 0.2, d, 0.7, 0.35, 1.6, PLK, { ry }); } crate(...at(1.6, -1.6)); if (i % 2) loot(...(p => [p[0], y + 0.7, p[1]])(at(1.5, 2.2)));
}
// Supply depot: trucks, crates, fuel
function truck(x, z, ry) { const y = yOf(x, z), at = spin(ry, x, z), b = (a, c, h, sx, sy, sz, col, o) => { const [p, q] = at(a, c); return B(p, y + h, q, sx, sy, sz, col, { ry, ...o }); }; b(0, 0.6, 0.85, 1.9, 0.25, 5.8, 0x3a3d30); b(0, -2.5, 1.35, 1.3, 0.85, 1.4, OLIVE); b(0, -1.2, 1.55, 1.9, 1.3, 1.2, OLIVE); b(0, -1.55, 2.5, 1.9, 0.7, 0.08, 0x3a3d30, { col: false }); b(0, -1, 2.9, 2, 0.1, 1.4, OLIVE); b(0, 1.7, 1.15, 2.1, 0.2, 3.7, PLK); for (const s of [-1, 1]) { b(s * 1.05, 1.7, 1.6, 0.1, 0.8, 3.7, OLIVE); b(s * 0.62, 1.7, 3, 1.35, 0.07, 3.7, 0x6f6c4a, { rz: -s * 0.4 }); b(s * 1.08, 1.7, 2.4, 0.06, 1, 3.7, 0x6f6c4a); for (const c of [-2.4, 0.9, 2.2]) { const [p, q] = at(s * 0.98, c); chunkAt(x, z).add(cylGeo(1, 14), M(p, y + 0.48, q, 0.48, 0.3, 0.48, 0, ry, Math.PI / 2), 0x23231f, 0, 0, L.plain); chunkAt(x, z).add(cylGeo(1, 10), M(p, y + 0.48, q, 0.2, 0.33, 0.2, 0, ry, Math.PI / 2), OLIVE, 0, 0, L.metal); } } loot(...(p => [p[0], y + 1.7, p[1]])(at(0, 1.7))); }
truck(-80, 112, 0.4); truck(-62, 120, -1.2); truck(26, 104, 2);
for (let i = 0; i < 15; i++) { const x = -86 + (i * 5.3) % 27, z = 105 + (i * 7.7) % 24; if (Math.hypot(x + 80, z - 112) < 4.5 || Math.hypot(x + 62, z - 120) < 4.5) continue; if (i % 3 === 0) { barrel(x, z); barrel(x + 0.75, z + 0.2, RUST); barrel(x + 0.35, z - 0.65); } else { const s = 1.1 + (i % 2) * 0.4; B(x, yOf(x, z) + s / 2, z, s, s, s, [0x9a5f3c, 0x8d6246][i % 2], { ry: i }); if (i % 2) ammo(x + 0.1, z, i, yOf(x, z) + s); } if (i % 4 === 1) crate(x + 2.4, z + 1); }
for (const [x, z] of [[-10, 12], [36, -8], [-46, -6], [58, 16], [-70, -4], [22, 8], [-24, -4], [70, 12], [-4, -22], [40, 24], [108, 44], [-128, -60], [120, -70], [-126, 84], [128, 100], [40, 128], [-30, -128], [20, -122], [-20, 126]]) crate(x, z);

// Shattered trees everywhere, thicker behind the lines; some still alive at the edges
const treeAt = [], clear = (x, z, r = 4.6) => trenchD(x, z) > r && !HOLES.some(h => Math.hypot(h.x - x, h.z - z) < h.r) && !PLANS.some(p => Math.abs(p[0] - x) < p[2] / 2 + 2.5 && Math.abs(p[1] - z) < p[3] / 2 + 2.5) && sdf(x, heightAt(x, z) + 1.4, z) > 1.1;
for (let i = 0, n = 0; i < 1400 && n < 150; i++) {
  const x = rr(-146, 146), z = rr(-146, 146), edge = Math.max(Math.abs(x), Math.abs(z)) > 112; if (Math.abs(z) < 40 && n % 3 || !clear(x, z) || Math.hypot(x - 96, z) < 17 || treeAt.some(t => Math.hypot(t[0] - x, t[1] - z) < 5)) continue; treeAt.push([x, z]); n++;
  if (edge && srand() < 0.6) { pine(x, z, rr(7, 12)); continue; } const h = rr(2.2, 7.5), y = heightAt(x, z) - 0.3, r = 0.14 + h * 0.035, to = chunkAt(x, z); C(x, y, z, r, h, 0x4d463e, { seg: 7, rt: r * 0.55 }); to.add(new THREE.ConeGeometry(1, 1, 5), M(x + r * 0.2, y + h + 0.3, z, r * 0.42, 0.9, r * 0.42, 0.2, srand() * 6), 0x716251, 0, 0.1);
  for (let k = 0; k < 3 && h > 3.4; k++) { const a = srand() * 6.28, l = rr(0.7, 1.9), yy = y + h * rr(0.5, 0.9); to.add(cylGeo(0.35, 5), M(0, l / 2, 0, r * 0.4, l, r * 0.4).premultiply(new THREE.Matrix4().compose(V(x, yy, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.9, a, 0, 'YXZ')), V(1, 1, 1))), 0x4d463e); }
}
for (let i = 0; i < 60; i++) { const x = rr(-140, 140), z = rr(-140, 140); if (clear(x, z, 5)) rock(x, heightAt(x, z), z, rr(0.3, 1.1)); }
for (let i = 0; i < 26; i++) { const x = rr(-120, 120), z = rr(-34, 34); if (clear(x, z, 5.5)) bagWall(x, z, rr(2, 4), 1, 0.75, srand() * 3); }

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
  const sun = V(0.55, 0.5, 0.42).normalize(), dirt = new THREE.Color(0x776a57), pale = new THREE.Color(0x968970), dark = new THREE.Color(0x4a4136), shade = new THREE.Color(0x77747c);
  const cols = new Float32Array(H.length * 3), mix = new Float32Array(H.length * 3), c = new THREE.Color(), one = new THREE.Color(1, 1, 1);
  for (let k = 0; k <= N; k++) for (let i = 0; i <= N; i++) {
    const o = k * (N + 1) + i, x = i * CELL - HALF, z = k * CELL - HALF, h = H[o], s = Math.hypot(heightAt(x + 1, z) - h, heightAt(x, z + 1) - h), d = trenchD(x, z);
    let hole = 9; for (const q of HOLES) hole = Math.min(hole, Math.hypot(x - q.x, z - q.z) - q.r);
    const lush = smooth(14, 44, Math.abs(z)) * 0.75 + noise(x / 17 + 5, z / 17) * 0.75 - 0.42; mix[o * 3] = clamp(lush, 0, 1) * smooth(3.4, 6.5, d) * smooth(0, 2.2, hole) * smooth(0.9, 0.45, s); mix[o * 3 + 1] = wetness(x, z);
    c.copy(dirt).lerp(pale, clamp(noise(x / 21, z / 21) * 0.9 - 0.15, 0, 1)).lerp(dark, clamp(smooth(3, 1.6, d) * 0.55 + smooth(0, -2, hole) * 0.45, 0, 0.8));
    let l = 1; for (let t = 1; t < 22 && l > 0.02; t += 1.9) l = Math.min(l, clamp(4 * sdf(x + sun.x * t, h + 0.3 + sun.y * t, z + sun.z * t) / t + 0.1, 0, 1));
    c.multiply(new THREE.Color().copy(shade).lerp(one, lerp(0.35, 1, l))); cols.set([c.r, c.g, c.b], o * 3);
  }
  const TS = 32, ground = surfaceMaterial({ ground: true });
  for (let kk = 0; kk < N; kk += TS) for (let ii = 0; ii < N; ii += TS) {
    const p = [], cc = [], tx = [], idx = [];
    for (let k = 0; k <= TS; k++) for (let i = 0; i <= TS; i++) { const o = (kk + k) * (N + 1) + ii + i; p.push((ii + i) * CELL - HALF, H[o], (kk + k) * CELL - HALF); cc.push(cols[o * 3], cols[o * 3 + 1], cols[o * 3 + 2]); tx.push(mix[o * 3], mix[o * 3 + 1], 0); }
    for (let k = 0; k < TS; k++) for (let i = 0; i < TS; i++) { const a = k * (TS + 1) + i, b = a + 1, d = a + TS + 1; idx.push(a, d, b, b, d, d + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setAttribute('aTex', new THREE.Float32BufferAttribute(tx, 3)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, ground));
  }
  // fields running off into the haze, broken treelines, burning horizon
  { const sh = new THREE.Shape([[-1400, -1400], [1400, -1400], [1400, 1400], [-1400, 1400]].map(q => new THREE.Vector2(...q))); sh.holes.push(new THREE.Path([[-HALF, -HALF], [-HALF, HALF], [HALF, HALF], [HALF, -HALF]].map(q => new THREE.Vector2(...q)))); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x736a55 })); m.position.y = 2.5; scene.add(m); }
  const fl = new Builder(); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + srand() * 0.2, d = rr(330, 620), R = rr(40, 110); fl.add(G.ico, M(Math.cos(a) * d, -6, Math.sin(a) * d, R, rr(14, 34), R * 0.7, 0, srand() * 6), 0x6b563d, 0, 0.1); }
  for (let i = 0; i < 190; i++) { const a = srand() * 6.283, d = rr(168, 330), h = rr(5, 13); fl.add(cylGeo(0.3, 5), M(Math.cos(a) * d, 2.4 + h / 2, Math.sin(a) * d, h * 0.04, h, h * 0.04, srand() * 0.2, srand() * 6, srand() * 0.2), 0x4a3b30, 0, 0.1); } scene.add(new THREE.Mesh(fl.build(), mat));
  out.smoke = SMOKE.map(([x, z, R, hh]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(R * 3.4, R, hh, 14, 10, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: x } },
    vertexShader: 'varying vec2 u;varying float e;uniform float t,k;void main(){u=uv;vec3 q=position;float h=uv.y*uv.y;q.x+=h*22.+sin(uv.y*7.+t*.3+k)*2.*uv.y;q.z+=h*8.;vec4 m=modelViewMatrix*vec4(q,1.);vec3 n=normalize(normalMatrix*vec3(normal.x,0.,normal.z));e=abs(dot(n,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying vec2 u;varying float e;uniform float t,k;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}void main(){float x=abs(u.x-.5)*2.;float n=ns(vec2(x*7.+k,u.y*11.-t*.55))*.6+ns(vec2(x*17.,u.y*27.-t*1.1))*.4;float a=smoothstep(.25,.75,n)*smoothstep(.05,.7,e)*smoothstep(0.,.05,u.y)*smoothstep(1.,.45,u.y);vec3 c=mix(vec3(.13,.12,.11),vec3(.42,.39,.36),n*u.y+.15);c+=vec3(1.,.38,.08)*smoothstep(.09,0.,u.y)*n*1.6;gl_FragColor=vec4(c,a*.8);}' })); m.position.set(x, heightAt(x, z) + hh / 2 - 0.3, z); m.renderOrder = 2; scene.add(m); return m; });
  // a hazy, smoke-stained sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1300, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: 0 }, uS: { value: 0 }, sun: { value: sun } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float uT,uS;uniform vec3 sun;float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.80,.70,.57),vec3(.62,.62,.61),smoothstep(0.,.22,h));c=mix(c,vec3(.40,.47,.55),smoothstep(.15,.8,h));
      vec2 q=n.xz/(h+.16);float w=ns(q*1.3+uT*.006)*.5+ns(q*2.9-uT*.01)*.3+ns(q*6.3)*.2;float m=smoothstep(.36,.68,w);vec3 cl=mix(vec3(.45,.43,.42),vec3(.86,.80,.72),smoothstep(.42,.8,w));c=mix(c,cl,m*smoothstep(0.,.12,h)*.85);
      if(n.y<0.)c=vec3(.74,.66,.55);float s=max(dot(n,sun),0.);c+=vec3(1.,.72,.42)*(pow(s,10.)*.22+pow(s,500.)*1.1);c=mix(c,vec3(.62,.66,.34),uS*.9);gl_FragColor=vec4(c,1.);}` }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); out.sky = sky;
  // drifting clouds around the airship
  const cb = new Builder(); for (let i = 0; i < 5; i++) cb.add(G.ico, M((i - 2) * 5, Math.sin(i * 2) * 1.2, Math.cos(i * 3) * 2, 5 - Math.abs(i - 2), 2.6 - Math.abs(i - 2) * 0.5, 4), 0xffffff);
  out.clouds = new THREE.InstancedMesh(cb.build(), new THREE.MeshLambertMaterial({ color: 0xe6dfd4, emissive: 0x8f8a84, emissiveIntensity: 0.35 }), 22); out.clouds.frustumCulled = false; scene.add(out.clouds);
  out.cloudAt = Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, d = rr(45, 230); const x = Math.cos(a) * d; return V(sx + (Math.abs(x) < 38 ? (x < 0 ? -38 : 38) : x), rr(118, 190), sz + Math.sin(a) * d); });
  scene.add(new THREE.HemisphereLight(0xdcd9d2, 0x857a6a, 2.35)); const dl = new THREE.DirectionalLight(0xffdcae, 3.1); dl.position.copy(sun); scene.add(dl);
  scene.fog = new THREE.Fog(0xbdac92, 70, 520);
  return out;
}
// Top-down map picture for the wrist map
export function mapImage(size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), im = g.createImageData(size, size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i / size - 0.5) * 2 * HALF, z = (j / size - 0.5) * 2 * HALF, s = clamp(1 + (heightAt(x - 1.3, z - 1.3) - heightAt(x + 1.3, z + 1.3)) * 0.2, 0.5, 1.25), o = (j * size + i) * 4, t = trenchD(x, z), g = clamp(smooth(14, 44, Math.abs(z)) * 0.75 + noise(x / 17 + 5, z / 17) * 0.75 - 0.42, 0, 1);
    const c = t < 1.5 ? [66, 50, 36] : t < 3 ? [196 * s, 172 * s, 124 * s] : [lerp(146, 112, g) * s, lerp(120, 118, g) * s, lerp(88, 66, g) * s];
    im.data.set([...c, 255], o);
  }
  g.putImageData(im, 0, 0); const X = v => (v / 2 / HALF + 0.5) * size; g.fillStyle = '#3d3a24'; for (const [x, z] of treeAt) { g.beginPath(); g.arc(X(x), X(z), size / 190, 0, 7); g.fill(); } g.fillStyle = '#7a3f2c'; for (const [x, z, w, d] of PLANS) g.fillRect(X(x - w / 2), X(z - d / 2), w / 2 / HALF * size, d / 2 / HALF * size);
  return cv;
}
