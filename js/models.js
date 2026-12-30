// Models: the monkey (sculpted from smooth blended shapes), guns and pickups.
import * as THREE from './three.module.min.js';
import { Builder, M, V, clamp, lerp, smooth } from './world.js';
import { L, surfaceMaterial } from './surface.js';

/* ---------- sculpting ---------- */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ell = (x, y, z, cx, cy, cz, a, b, c) => { x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c; const k = Math.hypot(x, y, z), g = Math.hypot(x / a, y / b, z / c); return g < 1e-5 ? -Math.min(a, b, c) : k * (k - 1) / g; };
const cap = (x, y, z, a, b, r0, r1 = r0) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - lerp(r0, r1, t);
};
// Surface nets: turns a distance function into a smooth mesh. paint(x,y,z) -> [skin colour, how much skin 0..1, shade]; the rest is fur
let Q = 1; // mesh cell scale: bigger = fewer triangles
function sculpt(f, lo, hi, s, paint, layer = L.body) {
  s *= Q; lo = lo.map(v => v - s * 1.6); hi = hi.map(v => v + s * 1.6); // spare room, or the skin gets holes at the edges
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), at = (i, j, k) => (k * n[1] + j) * n[0] + i, F = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const id = new Int32Array(F.length).fill(-1), b = new Builder(), col = new THREE.Color();
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let x = 0, y = 0, z = 0, c = 0; const g = (a, b_, d) => F[at(i + a, j + b_, k + d)];
    const edge = (a, b_, d, e, h, l) => { const p = g(a, b_, d), q = g(e, h, l); if ((p < 0) !== (q < 0)) { const t = p / (p - q); x += lerp(a, e, t); y += lerp(b_, h, t); z += lerp(d, l, t); c++; } };
    for (const u of [0, 1]) for (const v of [0, 1]) { edge(0, u, v, 1, u, v); edge(u, 0, v, u, 1, v); edge(u, v, 0, u, v, 1); }
    if (!c) continue;
    const px = lo[0] + (i + x / c) * s, py = lo[1] + (j + y / c) * s, pz = lo[2] + (k + z / c) * s, e = s * 0.5;
    const nn = V(f(px + e, py, pz) - f(px - e, py, pz), f(px, py + e, pz) - f(px, py - e, pz), f(px, py, pz + e) - f(px, py, pz - e)).normalize();
    id[at(i, j, k)] = b.p.length / 3; const [hex, skin, sh = 1] = paint(px, py, pz); col.set(hex).lerp(WHITE, 1 - skin);
    b.p.push(px, py, pz); b.n.push(nn.x, nn.y, nn.z); b.c.push(col.r * sh, col.g * sh, col.b * sh); b.t.push(1 - skin); b.x.push(0, 0, layer);
  }
  const quad = (a, b_, c, d, flip) => { if (Math.min(a, b_, c, d) < 0) return; flip ? b.i.push(a, c, b_, a, d, c) : b.i.push(a, b_, c, a, c, d); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const p = F[at(i, j, k)] < 0;
    if (p !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !p);
    if (p !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !p);
    if (p !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !p);
  }
  return b;
}
const WHITE = new THREE.Color(1, 1, 1), SKIN = 0xf0b48a, fluff = (x, y, z) => 0.0018 * Math.sin(x * 55 + y * 20) * Math.sin(y * 60 + z * 25) * Math.sin(z * 50);
const ball = new THREE.SphereGeometry(1, 16, 12), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), box = new THREE.BoxGeometry(1, 1, 1);

function headModel() {
  const ears = (x, y, z) => { const a = Math.abs(x); return Math.max(ell(a, y, z, 0.2, 0.02, 0.03, 0.078, 0.085, 0.035), -ell(a, y, z, 0.208, 0.02, -0.012, 0.05, 0.056, 0.03)); };
  const f = (x, y, z) => {
    const a = Math.abs(x);
    let d = ell(x, y, z, 0, 0.055, 0.03, 0.165, 0.165, 0.17);
    d = smin(d, ell(x, y, z, 0, 0.2, 0.05, 0.055, 0.05, 0.09), 0.09);            // crest
    d = smin(d, ell(a, y, z, 0.085, -0.055, -0.03, 0.085, 0.085, 0.1), 0.06);     // cheeks
    d = smin(d, cap(a, y, z, [0, 0.072, -0.137], [0.09, 0.062, -0.112], 0.031, 0.024), 0.035); // brow
    d = smin(d, ell(x, y, z, 0, -0.07, -0.12, 0.105, 0.072, 0.085), 0.045);       // muzzle
    d = smin(d, ell(x, y, z, 0, -0.125, -0.09, 0.075, 0.04, 0.075), 0.04);        // jaw
    d = smin(d, Math.min(cap(a, y, z, [0.13, -0.045, 0.01], [0.176, -0.105, 0.0], 0.04, 0.012), cap(a, y, z, [0.115, -0.08, 0.01], [0.145, -0.15, -0.005], 0.038, 0.012)), 0.03); // cheek tufts
    d = smin(d, ears(x, y, z), 0.02);
    return d + (z > -0.08 ? fluff(x, y, z) : 0);
  };
  const paint = (x, y, z) => {
    const a = Math.abs(x), ear = a > 0.15 && z < 0.03 ? smooth(0.006, -0.008, ell(a, y, z, 0.21, 0.02, -0.006, 0.058, 0.063, 0.04)) : 0;
    const mask = smin(ell(a, y, 0, 0.055, 0.02, 0, 0.066, 0.068, 1), ell(x, y, 0, 0, -0.08, 0, 0.116, 0.088, 1), 0.03);
    const face = z < 0 ? smooth(0.009, -0.009, mask) * smooth(-0.03, -0.065, z) : 0;
    return [ear > face ? 0xf2a08c : SKIN, Math.max(ear, face), lerp(lerp(0.72, 1.06, smooth(-0.14, 0.2, y)), 1, face)];
  };
  const b = sculpt(f, [-0.31, -0.22, -0.25], [0.31, 0.29, 0.24], 0.0155, paint);
  const lip = []; for (let i = -6; i <= 6; i++) { const x = i * 0.0115, y = -0.104 + x * x * 5.2; let z = -0.3; for (let k = 0; k < 40; k++) z += Math.max(f(x, y, z), 0) * 0.8; lip.push(V(x, y, z)); }
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 16, 0.0052, 6), M(), 0x7a3a36);
  for (const s of [-1, 1]) {
    const eye = (x, y, z, r, c) => b.add(ball, M(s * x, y, z, ...r), c, 0, 0, L.plain);
    eye(0.055, 0.018, -0.125, [0.036, 0.038, 0.03], 0xf6f1e8); eye(0.051, 0.016, -0.1485, [0.0195, 0.0205, 0.009], 0x7a4318); eye(0.05, 0.016, -0.1545, [0.0115, 0.0125, 0.0055], 0x0c0808); eye(0.043, 0.024, -0.1595, [0.0042, 0.0045, 0.002], 0xffffff);
    b.add(new THREE.SphereGeometry(1, 16, 8, 0, 6.2832, 0, 1.12), M(s * 0.055, 0.0205, -0.123, 0.0395, 0.042, 0.034, -0.1, 0, s * -0.1), SKIN, 0, 0, L.skin); // eyelid
    b.add(ball, M(s * 0.022, -0.043, -0.1945, 0.0115, 0.0075, 0.008), 0x4a2420, 0, 0, L.skin);
  }
  return b.build();
}
const TAIL = [[0, -0.49, 0.08], [0, -0.55, 0.22], [0, -0.44, 0.38], [0, -0.26, 0.42], [0, -0.13, 0.36], [0, -0.13, 0.27]];
// Lean, V-shaped body: broad shoulders, flat chest, narrow waist. No legs.
const body = (x, y, z) => {
  const a = Math.abs(x);
  let d = ell(x, y, z, 0, -0.18, 0.03, 0.175, 0.16, 0.118);
  d = smin(d, cap(a, y, z, [0, -0.095, 0.035], [0.185, -0.115, 0.028], 0.092, 0.1), 0.07);   // shoulders
  d = smin(d, ell(a, y, z, 0.075, -0.17, -0.052, 0.08, 0.062, 0.042), 0.035);                 // chest
  d = smin(d, ell(a, y, z, 0.1, -0.2, 0.07, 0.075, 0.12, 0.06), 0.06);                        // back
  d = smin(d, ell(x, y, z, 0, -0.35, 0.02, 0.138, 0.14, 0.112), 0.08);
  d = smin(d, ell(x, y, z, 0, -0.48, 0.025, 0.13, 0.1, 0.12), 0.07);
  return smin(d, cap(x, y, z, [0, 0.04, 0.02], [0, -0.1, 0.03], 0.076, 0.105), 0.05);
};
function torsoModel() {
  const f = (x, y, z) => { let d = body(x, y, z); for (let i = 0; i < 5; i++) d = smin(d, cap(x, y, z, TAIL[i], TAIL[i + 1], 0.034 - i * 0.002), 0.04); return d + fluff(x, y, z) * 1.4; };
  return sculpt(f, [-0.32, -0.62, -0.18], [0.32, 0.14, 0.5], 0.022, (x, y, z) => {
    const m = smin(ell(x, y, 0, 0, -0.36, 0, 0.1, 0.15, 1), ell(Math.abs(x), y, 0, 0.058, -0.17, 0, 0.082, 0.06, 1), 0.04), k = smooth(0.02, -0.02, m) * smooth(-0.01, -0.06, z);
    return [SKIN, k * 0.95, lerp(lerp(0.6, 1.04, smooth(-0.6, 0, y)), 0.92, k)];
  }).build();
}
// Tan army vest. Everything you carry clips onto these spots (torso space; fwd = which way the item points).
export const VEST = [
  { takes: 'gun', at: V(-0.205, -0.36, 0.0), rot: [-1.5, 0.12, 0], size: 0.62 }, { takes: 'gun', at: V(0.205, -0.36, 0.0), rot: [-1.5, -0.12, 0], size: 0.62 },
  { takes: 'bomb', at: V(-0.105, -0.3, -0.142), rot: [0, 0, 0], size: 0.72 }, { takes: 'bomb', at: V(0, -0.3, -0.158), rot: [0, 0, 0], size: 0.72 }, { takes: 'bomb', at: V(0.105, -0.3, -0.142), rot: [0, 0, 0], size: 0.72 },
  { takes: 'shield', at: V(0, -0.24, 0.12), rot: [0, Math.PI, 0], size: 0.62 },
];
function vestModel() {
  const TAN = 0xb7986a, DK = 0x8f7449, BU = 0x3b3a34, arm = (x, y, z) => cap(Math.abs(x), y, z, [0.235, -0.09, 0.03], [0.36, -0.2, 0.03], 0.115), P = (x, y, z) => { const n = Math.abs(((y + 0.02) / 0.05) % 1); return [n < 0.36 && Math.abs(x) < 0.15 && y < -0.13 ? DK : TAN, 1, lerp(0.8, 1.05, smooth(-0.45, 0, y))]; };
  const b = sculpt((x, y, z) => { const c = (a, b) => -smin(-a, -b, 0.03); return c(c(c(body(x, y, z) - 0.027, -arm(x, y, z)), Math.max(-0.455 - y, y + 0.052 - Math.abs(x) * 0.16)), -ell(x, y, z, 0, 0.03, -0.07, 0.088, 0.13, 0.12)); }, [-0.27, -0.48, -0.16], [0.27, 0.02, 0.2], 0.0125, P, L.cloth);
  const bx = (x, y, z, a, c, d, col, r = [0, 0, 0], l = L.fabric) => b.add(box, M(x, y, z, a, c, d, ...r), col, 0, 0, l);
  for (const [x, z] of [[-0.105, -0.122], [0, -0.138], [0.105, -0.122]]) { bx(x, -0.358, z, 0.084, 0.07, 0.05, TAN, [0, x * 1.4, 0]); bx(x, -0.322, z - 0.004, 0.09, 0.012, 0.058, DK, [0, x * 1.4, 0]); } // open bomb pouches
  for (const s of [-1, 1]) {
    bx(s * 0.168, -0.36, 0.01, 0.03, 0.14, 0.09, DK, [0, s * 0.1, 0]); // holster pads
    bx(s * 0.1, -0.215, -0.106, 0.075, 0.07, 0.03, TAN, [0.05, s * 0.32, 0]); bx(s * 0.1, -0.187, -0.111, 0.079, 0.026, 0.034, DK, [0.05, s * 0.32, 0]); bx(s * 0.103, -0.2, -0.13, 0.014, 0.016, 0.006, BU, [0, s * 0.32, 0], L.metal); // chest pouches
    bx(s * 0.105, -0.075, -0.06, 0.036, 0.034, 0.014, BU, [0.75, s * 0.2, 0], L.metal);
  }
  bx(0, -0.215, -0.118, 0.012, 0.13, 0.008, BU, [0.06, 0, 0], L.metal); bx(0, -0.25, 0.155, 0.17, 0.2, 0.025, DK); for (const s of [-1, 1]) bx(s * 0.055, -0.17, 0.172, 0.02, 0.03, 0.02, BU, [0, 0, 0], L.metal);
  return b.build();
}
export const UP = 0.37, LOW = 0.38;
// Both halves end in the same ball at the elbow, so the joint stays closed at any bend.
const limb = (len, r0, bulge, r1, s0, s1) => sculpt((x, y, z) => smin(cap(x, y, z, [0, 0, 0], [0, -len, 0], r0, r1), ell(x, y, z, 0, -len * 0.42, 0, bulge, len * 0.36, bulge), 0.05) + fluff(x, y, z) * 1.3,
  [-0.13, -len - 0.1, -0.13], [0.13, 0.14, 0.13], 0.022, (x, y) => [SKIN, 0, lerp(s1, s0, smooth(-len, 0, y))]).build();
const handPaint = (x, y, z) => { const k = smooth(0.062, 0.034, z); return [SKIN, k, lerp(0.76, lerp(0.8, 1, smooth(-0.02, 0.01, y)), k)]; };
function handModel(side) { // open hand: fingers point to -z, palm down, thumb toward the body
  const f = (x, y, z) => {
    x *= side; let d = ell(x, y, z, 0, 0, -0.01, 0.056, 0.032, 0.06);
    d = smin(d, cap(x, y, z, [0, 0.004, 0.02], [0, 0.01, 0.075], 0.04, 0.05), 0.025);
    for (let i = 0; i < 4; i++) { const fx = -0.039 + i * 0.026, l = [0.05, 0.062, 0.06, 0.046][i]; d = smin(d, Math.min(cap(x, y, z, [fx, 0, -0.05], [fx * 1.12, 0.004, -0.05 - l * 0.6], 0.0175, 0.0165), cap(x, y, z, [fx * 1.12, 0.004, -0.05 - l * 0.6], [fx * 1.15, -0.018, -0.05 - l * 1.15], 0.0165, 0.015)), 0.01); }
    return smin(d, Math.min(cap(x, y, z, [-0.042, -0.004, -0.005], [-0.08, -0.012, -0.035], 0.02), cap(x, y, z, [-0.08, -0.012, -0.035], [-0.086, -0.018, -0.068], 0.018, 0.0155)), 0.014);
  };
  return sculpt(f, [-0.12, -0.06, -0.15], [0.12, 0.08, 0.14], 0.0105, handPaint).build();
}
function fistModel(side) { // wrapped around an upright grip at the origin
  const f = (x, y, z) => {
    x *= side; let d = ell(x, y, z, 0.026, -0.022, 0.026, 0.03, 0.05, 0.046);
    d = smin(d, cap(x, y, z, [0.02, -0.014, 0.045], [0.01, 0.004, 0.09], 0.036, 0.05), 0.03);
    for (let i = 0; i < 4; i++) { const h = 0.018 - i * 0.026, r = 0.0158 - i * 0.0006; d = smin(d, Math.min(cap(x, y, z, [0.04, h, 0.005], [0.03, h, -0.04], r), cap(x, y, z, [0.03, h, -0.04], [-0.022, h, -0.046], r), cap(x, y, z, [-0.022, h, -0.046], [-0.037, h, -0.008], r * 0.95)), 0.007); }
    return smin(d, Math.min(cap(x, y, z, [0.012, 0.026, 0.045], [-0.03, 0.034, 0.018], 0.018), cap(x, y, z, [-0.03, 0.034, 0.018], [-0.038, 0.034, -0.022], 0.0165, 0.0145)), 0.012);
  };
  return sculpt(f, [-0.09, -0.1, -0.09], [0.09, 0.08, 0.15], 0.0105, (x, y, z) => { const k = smooth(0.075, 0.045, z); return [SKIN, k, lerp(0.76, 0.96, k)]; }).build();
}
/* ---------- things to wear, modelled around the head ---------- */
const GOLD = 0xe0a92e, LEATHER = 0x7b4a2b, tor = (r = 0.1) => new THREE.TorusGeometry(1, r, 8, 24), dome = (a = 1.5) => new THREE.SphereGeometry(1, 22, 8, 0, 6.2832, 0, a), flat = Math.PI / 2;
const wear = fn => { const b = new Builder(L.fabric); fn(b); return b.build(); };
export const WEAR = [ // y = bottom of the item, for standing it on a shelf
  { name: 'Knit Beanie', slot: 'hat', price: 0, y: 0.09 }, { name: 'Royal Crown', slot: 'hat', price: 900, y: 0.15 }, { name: 'Top Hat', slot: 'hat', price: 450, y: 0.13 }, { name: 'Cowboy Hat', slot: 'hat', price: 350, y: 0.12 }, { name: 'Viking Helmet', slot: 'hat', price: 600, y: 0.1 },
  { name: 'Party Hat', slot: 'hat', price: 100, y: 0.16 }, { name: 'Headphones', slot: 'hat', price: 250, y: -0.05 }, { name: 'Ski Goggles', slot: 'face', price: 200, y: -0.04 }, { name: 'Cool Shades', slot: 'face', price: 150, y: -0.03 },
];
export const wearModels = () => [
  wear(b => { b.add(dome(), M(0, 0.115, 0.04, 0.18, 0.178, 0.19), 0xffffff, 1); b.add(tor(0.17), M(0, 0.118, 0.04, 0.168, 0.178, 0.17, flat), 0xf1ebdf); b.add(new THREE.IcosahedronGeometry(1, 2), M(0, 0.31, 0.05, 0.05), 0xf1ebdf, 0, 0, L.fur); }),
  wear(b => { b.add(new THREE.CylinderGeometry(1.06, 1, 1, 24, 1, true), M(0, 0.2, 0.045, 0.142, 0.07, 0.148), GOLD, 0, 0, L.metal); b.add(new THREE.CylinderGeometry(1, 0.94, 1, 24, 1, true).scale(-1, 1, 1), M(0, 0.2, 0.045, 0.142, 0.07, 0.148), 0xa97a1c, 0, 0, L.metal); for (const y of [0.167, 0.232]) b.add(tor(0.05), M(0, y, 0.045, 0.148, 0.154, 0.15, flat), GOLD, 0, 0, L.metal); for (let i = 0; i < 8; i++) { const a = i * 0.785, x = Math.sin(a) * 0.15, z = 0.045 - Math.cos(a) * 0.156; b.add(new THREE.ConeGeometry(1, 1, 5), M(x, 0.265, z, 0.03, 0.08, 0.014, 0, -a), GOLD, 0, 0, L.metal); b.add(ball, M(x, 0.31, z, 0.011), 0xf5d67a, 0, 0, L.plain); b.add(ball, M(x * 1.02, 0.2, 0.045 + (z - 0.045) * 1.02, 0.014, 0.018, 0.014), i % 2 ? 0xc02338 : 0x2456c4, 0, 0, L.plain); } b.add(dome(), M(0, 0.17, 0.045, 0.135, 0.1, 0.14), 0x8a1f33); }),
  wear(b => { b.add(cyl, M(0, 0.142, 0.045, 0.255, 0.014, 0.265), 0x1d1c22); b.add(new THREE.CylinderGeometry(1.06, 0.95, 1, 28), M(0, 0.28, 0.045, 0.158, 0.27, 0.162), 0x1d1c22); b.add(new THREE.CylinderGeometry(1.01, 1, 1, 28), M(0, 0.18, 0.045, 0.156, 0.05, 0.16), 0x9e1f2c); }),
  wear(b => { b.add(new THREE.SphereGeometry(1, 28, 6, 0, 6.2832, 1.2, 0.75), M(0, 0.12, 0.045, 0.3, 0.07, 0.27), LEATHER); b.add(cyl, M(0, 0.137, 0.045, 0.27, 0.012, 0.24), LEATHER); for (const x of [-1, 1]) b.add(ball, M(x * 0.045, 0.19, 0.045, 0.115, 0.115, 0.155), LEATHER); b.add(tor(0.1), M(0, 0.165, 0.045, 0.152, 0.158, 0.13, flat), 0x3a2318); b.add(ball, M(0, 0.17, -0.12, 0.022, 0.018, 0.01), GOLD, 0, 0, L.metal); }),
  wear(b => { b.add(dome(), M(0, 0.115, 0.045, 0.18, 0.185, 0.19), 0x8d949c, 0, 0, L.metal); b.add(tor(0.12), M(0, 0.12, 0.045, 0.172, 0.182, 0.17, flat), GOLD, 0, 0, L.metal); b.add(box, M(0, 0.215, 0.045, 0.028, 0.18, 0.375), GOLD, 0, 0, L.metal); for (const s of [-1, 1]) { b.add(cyl, M(s * 0.18, 0.18, 0.045, 0.04, 0.05, 0.04, 0, 0, flat), GOLD, 0, 0, L.metal); const c = new THREE.CatmullRomCurve3([V(s * 0.19, 0.18, 0.045), V(s * 0.27, 0.2, 0.04), V(s * 0.315, 0.28, 0.03), V(s * 0.3, 0.37, 0.02)]); for (let i = 0; i < 9; i++) { const p = c.getPoint(i / 9), q = c.getPoint((i + 1) / 9), d = q.clone().sub(p), r = 0.034 * (1 - i / 9.6); b.add(new THREE.CylinderGeometry(0.88, 1, 1, 10), new THREE.Matrix4().compose(p.add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(r, d.length() * 1.15, r)), 0xe9dcc0, 0, 0, L.skin); } } }),
  wear(b => { b.add(new THREE.ConeGeometry(1, 1, 24), M(0, 0.32, 0.05, 0.105, 0.32, 0.105), (x, y, z) => ['#d8344a', '#f3c02f', '#2f86d0'].map(c => +('0x' + c.slice(1)))[Math.abs(Math.floor(y * 5 + Math.atan2(z, x) * 0.8)) % 3]); b.add(new THREE.IcosahedronGeometry(1, 1), M(0, 0.485, 0.05, 0.032), 0xf3c02f, 0, 0, L.fur); }),
  wear(b => { b.add(new THREE.TorusGeometry(1, 0.075, 8, 24, Math.PI), M(0, 0.03, 0.045, 0.215, 0.225, 0.2), 0x23252b, 0, 0, L.metal); for (const s of [-1, 1]) { b.add(cyl, M(s * 0.225, 0.02, 0.03, 0.075, 0.05, 0.075, 0, 0, flat), 0x23252b, 0, 0, L.metal); b.add(cyl, M(s * 0.252, 0.02, 0.03, 0.05, 0.012, 0.05, 0, 0, flat), 0xffffff, 1, 0, L.metal); b.add(tor(0.3), M(s * 0.2, 0.02, 0.03, 0.055, 0.055, 0.05, 0, flat), 0x3a3d45, 0, 0, L.skin); } }),
  wear(b => { b.add(ball, M(0, 0.02, -0.125, 0.125, 0.062, 0.062), 0x24262c, 0, 0, L.skin); b.add(ball, M(0, 0.021, -0.136, 0.112, 0.048, 0.06), 0xe07a24, 0, 0, L.plain); b.add(ball, M(0.03, 0.04, -0.172, 0.05, 0.012, 0.02, 0, 0, -0.15), 0xffd9a0, 0, 0, L.plain); b.add(tor(0.09), M(0, 0.022, 0.03, 0.168, 0.176, 0.2, flat), 0xffffff, 1); }),
  wear(b => { for (const s of [-1, 1]) { b.add(ball, M(s * 0.056, 0.017, -0.158, 0.05, 0.037, 0.017, 0, s * -0.25), 0x0e0f14, 0, 0, L.plain); b.add(box, M(s * 0.142, 0.032, -0.06, 0.012, 0.016, 0.18, 0, s * -0.28), 0x17181d, 0, 0, L.plain); } b.add(box, M(0, 0.038, -0.166, 0.08, 0.012, 0.014), 0x17181d, 0, 0, L.plain); }),
];
function scarfModel() {
  const b = new Builder(L.fabric); b.add(new THREE.TorusGeometry(1, 0.28, 10, 24), M(0, -0.014, 0.012, 0.135, 0.137, 0.12, Math.PI / 2 - 0.16), 0xffffff, 1); b.add(ball, M(0.07, -0.05, -0.158, 0.04, 0.036, 0.034), 0xe8e8e8, 1);
  const tail = new THREE.BoxGeometry(1, 1, 1, 2, 4, 1); for (const [x, l, r] of [[0.055, 0.2, -0.1], [0.095, 0.15, 0.16]]) { b.add(tail, M(x, -0.06 - l / 2, -0.178, 0.062, l, 0.018, 0.1, 0, r), 0xf2f2f2, 1); }
  return b.build();
}

/* ---------- a troop of monkeys drawn with instancing ---------- */
const PARTS = ['head', 'torso', 'up', 'low', 'handL', 'handR', 'fistL', 'fistR', 'scarf', 'vest'], DOUBLE = { up: 1, low: 1 };
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), DOWN = V(0, -1, 0), ONE = V(1, 1, 1), flipX = new THREE.Matrix4().makeScale(-1, 1, 1);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), m1 = new THREE.Matrix4(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V();
const tc = new THREE.Color();
// Where the chest sits for a pose. In first person it hangs further back and lower, so looking down shows a vest, not the inside of a body.
export function torsoMatrix(o, out = new THREE.Matrix4()) {
  const fp = o.noHead; q1.setFromEuler(e1.set(-(o.lean || 0), o.yaw, 0, 'YXZ')); a1.set(0, fp ? -0.2 : -0.15, fp ? 0.15 : 0.045).applyQuaternion(q2.setFromEuler(e1.set(0, o.yaw, 0))).add(o.head); return out.compose(a1, q1, ONE);
}
export class Troop {
  constructor(scene, count, detail = 1) { // detail: cell scale, 1 = close-up, 2 = far away
    this.count = count; Q = detail; const mat = surfaceMaterial(), geo = { head: headModel(), torso: torsoModel(), up: limb(UP, 0.096, 0.092, 0.07, 0.98, 0.86), low: limb(LOW, 0.07, 0.084, 0.048, 0.86, 0.76), vest: vestModel(), scarf: scarfModel() }; Q = Math.min(detail, 1.4); geo.handL = handModel(-1); geo.handR = handModel(1); geo.fistL = fistModel(-1); geo.fistR = fistModel(1); Q = 1;
    this.mesh = {}; this.tris = 0;
    for (const k of PARTS) { const m = new THREE.InstancedMesh(geo[k], mat, count * (DOUBLE[k] ? 2 : 1)); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < m.count; i++) { m.setMatrixAt(i, ZERO); m.setColorAt(i, new THREE.Color(1, 1, 1)); } scene.add(m); this.mesh[k] = m; this.tris += geo[k].index.count / 3 * (DOUBLE[k] ? 2 : 1); }
  }
  // Slots are refilled every frame, so only monkeys that are actually drawn cost anything.
  begin() { this.n = 0; }
  paint(slot, fur, cloth) { for (const k of PARTS) { const m = this.mesh[k]; tc.set(k === 'scarf' ? cloth : fur); if (DOUBLE[k]) { m.setColorAt(slot * 2, tc); m.setColorAt(slot * 2 + 1, tc); } else m.setColorAt(slot, tc); } }
  put(k, i, side, m) { this.mesh[k].setMatrixAt(DOUBLE[k] ? i * 2 + side : i, m); }
  // pose: { head:V, hq:Quat, yaw, lean, hands:[{p,q,fist},{p,q,fist}], noHead, fur, cloth }  mirror: a reflection matrix, to also draw a mirror image
  set(o, mirror) {
    const i = this.n++, mi = mirror ? this.n++ : -1; this.paint(i, o.fur, o.cloth); if (mirror) this.paint(mi, o.fur, o.cloth);
    const put = (k, side, m, show = true) => {
      this.put(k, i, side, show ? m : ZERO);
      if (mirror) { const r = m.clone().premultiply(mirror).multiply(flipX); const kk = k.endsWith('L') ? k.slice(0, -1) + 'R' : /[a-z]R$/.test(k) ? k.slice(0, -1) + 'L' : k; this.put(kk, mi, DOUBLE[k] ? 1 - side : 0, r); }
    };
    m1.compose(o.head, o.hq, ONE); put('head', 0, m1, !o.noHead);
    const T = torsoMatrix(o);
    put('torso', 0, T); put('vest', 0, T); put('scarf', 0, T, !o.noHead);
    for (const s of [0, 1]) {
      const sg = s ? 1 : -1, sh = a2.set(sg * 0.205, -0.115, 0.03).applyMatrix4(T), h = o.hands[s], wrist = a3.set(0, 0.008, 0.07).applyQuaternion(h.q).add(h.p);
      const d = a4.subVectors(wrist, sh); let L = d.length(); const k = Math.max(1, L / ((UP + LOW) * 0.985)); d.divideScalar(L || 1);
      const u = UP * k, l = LOW * k, A = clamp((L * L + u * u - l * l) / (2 * L * u), -1, 1), hgt = Math.sqrt(1 - A * A) * u;
      const pole = a5.set(sg * 0.8, -0.35, 0.75).applyQuaternion(q2.setFromEuler(e1.set(0, o.yaw, 0))); pole.addScaledVector(d, -pole.dot(d)).normalize();
      const el = sh.clone().addScaledVector(d, A * u).addScaledVector(pole, hgt);
      m1.compose(sh, q2.setFromUnitVectors(DOWN, a5.subVectors(el, sh).normalize()), V(1, k, 1)); put('up', s, m1);
      m1.compose(el, q2.setFromUnitVectors(DOWN, a5.subVectors(wrist, el).normalize()), V(1, k, 1)); put('low', s, m1);
      m1.compose(h.p, h.q, ONE); put(s ? 'handR' : 'handL', 0, m1, !h.fist); put(s ? 'fistR' : 'fistL', 0, m1, !!h.fist);
    }
  }
  flush() { for (const k of PARTS) { const m = this.mesh[k]; m.count = this.n * (DOUBLE[k] ? 2 : 1); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } }
}

/* ---------- freeze guns: chunky white shells, ice tanks, bright trim ---------- */
const extrude = (pts, w, bevel = 0.008) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); g.translate(0, 0, -w / 2 + bevel); g.rotateY(Math.PI / 2); return g; }; // profile x = forward
const W = 0xf4f8fc, K = 0x2c3a52, ICE = 0x6fd6ff, I = M();
const barrel = (b, y, z, r, len, c) => b.add(cyl, M(0, y, -z - len / 2, r, len, r, Math.PI / 2), c);
const grip = (b, c) => b.add(extrude([[-0.035, 0.035], [0.03, 0.035], [0.02, -0.085], [-0.055, -0.085]], 0.036), I, c);
function gunModels() {
  const g = [], mk = fn => { const b = new Builder(); fn(b); g.push(b.build()); };
  mk(b => { // assault rifle
    grip(b, K); b.add(extrude([[-0.14, 0.034], [-0.14, 0.1], [0.15, 0.108], [0.17, 0.09], [0.17, 0.034]], 0.056), I, W); b.add(extrude([[0.17, 0.04], [0.17, 0.1], [0.42, 0.096], [0.42, 0.048]], 0.05), I, 0x39465c);
    for (let i = 0; i < 5; i++) for (const x of [-1, 1]) b.add(box, M(x * 0.026, 0.074, -0.205 - i * 0.043, 0.004, 0.022, 0.026), 0x121923); // vents
    b.add(extrude([[0.06, 0.036], [0.125, 0.036], [0.15, -0.06], [0.185, -0.13], [0.125, -0.145], [0.085, -0.065]], 0.03), I, ICE); barrel(b, 0.074, 0.42, 0.013, 0.13, 0x39465c); barrel(b, 0.074, 0.53, 0.02, 0.055, 0x1b2432); b.add(box, M(0, 0.112, -0.46, 0.01, 0.04, 0.014), 0x1b2432);
    b.add(cyl, M(0, 0.08, 0.19, 0.016, 0.14, 0.016, Math.PI / 2), 0x39465c); b.add(extrude([[-0.36, -0.045], [-0.36, 0.1], [-0.21, 0.1], [-0.19, 0.06], [-0.3, 0.02], [-0.33, -0.045]], 0.036), I, K); b.add(box, M(0, 0.116, -0.05, 0.022, 0.014, 0.26), 0x1b2432); // rail
    b.add(box, M(0, 0.136, -0.03, 0.036, 0.034, 0.06), K); b.add(cyl, M(0, 0.16, -0.03, 0.022, 0.05, 0.022, Math.PI / 2), 0x1b2432); b.add(cyl, M(0, 0.16, -0.056, 0.018, 0.002, 0.018, Math.PI / 2), ICE, 0, 0, L.plain); for (const x of [-1, 1]) b.add(box, M(x * 0.029, 0.072, 0.02, 0.004, 0.016, 0.13), 0xd9622b); });
  mk(b => { grip(b, 0x8a4f33); b.add(extrude([[-0.1, 0.03], [-0.1, 0.11], [0.2, 0.115], [0.2, 0.035]], 0.075), I, W); for (const x of [-1, 1]) b.add(cyl, M(x * 0.026, 0.09, -0.34, 0.025, 0.3, 0.025, Math.PI / 2), 0x4fb0e8); barrel(b, 0.09, 0.45, 0.056, 0.045, 0xe8503a); b.add(box, M(0, 0.042, -0.32, 0.055, 0.045, 0.13), 0x8a4f33); b.add(cyl, M(0, 0.13, -0.05, 0.036, 0.16, 0.036, Math.PI / 2), ICE); b.add(extrude([[-0.34, -0.05], [-0.34, 0.08], [-0.1, 0.1], [-0.1, 0.04]], 0.044), I, 0x8a4f33); });
  mk(b => { grip(b, K); b.add(extrude([[-0.12, 0.03], [-0.12, 0.09], [0.24, 0.1], [0.32, 0.075], [0.32, 0.045], [0.08, 0.03]], 0.054), I, W); barrel(b, 0.068, 0.3, 0.014, 0.5, 0x4fb0e8); for (let i = 0; i < 4; i++) b.add(new THREE.ConeGeometry(1, 1, 6), M(0, 0.068, -0.42 - i * 0.1, 0.03, 0.05, 0.03, -Math.PI / 2), ICE); barrel(b, 0.068, 0.79, 0.024, 0.04, 0xa46bff); b.add(cyl, M(0, 0.142, -0.06, 0.027, 0.2, 0.027, Math.PI / 2), K); b.add(cyl, M(0, 0.142, -0.162, 0.033, 0.03, 0.033, Math.PI / 2), 0xa46bff); b.add(cyl, M(0, 0.142, 0.042, 0.022, 0.006, 0.022, Math.PI / 2), ICE); b.add(extrude([[-0.4, -0.06], [-0.4, 0.08], [-0.3, 0.09], [-0.12, 0.08], [-0.12, 0.035], [-0.26, 0.01]], 0.044), I, W); });
  return g;
}
function bombModel() { // frost bomb: steel ball, ice core, fuse cap
  const b = new Builder(); b.add(ball, M(0, 0, 0, 0.075), 0x39465c); b.add(new THREE.TorusGeometry(1, 0.16, 8, 24), M(0, 0, 0, 0.076, 0.076, 0.09, Math.PI / 2), ICE, 0, 0, L.ice); b.add(new THREE.TorusGeometry(1, 0.1, 8, 24), M(0, 0, 0, 0.077), 0xd9622b); b.add(cyl, M(0, 0.082, 0, 0.026, 0.03, 0.026), 0x8d949c); b.add(new THREE.TorusGeometry(1, 0.16, 6, 14), M(0.02, 0.11, 0, 0.02), 0xc9a13b); b.add(ball, M(0, 0.1, 0, 0.012), 0xff4a2a, 0, 0, L.plain); return b.build(); }
export const SHIELD_BOX = { w: 0.33, h: 0.47, y: 0.12, z: -0.13 };
function shieldModel() { // riot shield held by a handle behind it
  const b = new Builder(), { w, h, y, z } = SHIELD_BOX, F = 0x39465c, n = 6;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1, bend = t * t * 0.07; const pw = 2 * w / n * 1.04, ry = -t * 0.38; const part = (cy, ph, c, l) => b.add(box, M(t * w, y + cy, z + bend, pw, ph, c === F ? 0.034 : 0.018, 0, ry), c, 0, 0, l); part(-0.29, 0.36, 0x6f8193, L.metal); part(0.06, 0.34, 0xbfe9fb, L.ice); part(0.35, 0.24, 0x6f8193, L.metal); part(-0.47, 0.04, F, L.metal); part(0.47, 0.04, F, L.metal); part(-0.115, 0.025, F, L.metal); part(0.232, 0.025, F, L.metal); }
  for (const s of [-1, 1]) b.add(box, M(s * w, y, z + 0.07, 0.03, h * 2 + 0.02, 0.035), F); b.add(box, M(0, y - 0.3, z - 0.014, 0.3, 0.09, 0.012), 0xd9622b);
  b.add(cyl, M(0, 0, 0, 0.017, 0.16, 0.017), 0x1b2432); for (const s of [-1, 1]) b.add(box, M(0, s * 0.08, z / 2, 0.03, 0.024, -z), F); return b.build(); }
function bananaModel() { const b = new Builder(); for (let k = 0; k < 3; k++) { for (let i = 0; i < 8; i++) { const a = -0.9 + i * 0.24, r = [0.02, 0.032, 0.038, 0.04, 0.04, 0.036, 0.028, 0.014][i]; b.add(ball, M(Math.cos(a) * 0.17 - 0.12, Math.sin(a) * 0.17, 0, r, 0.036, r, 0, 0, a).premultiply(M(0, 0, 0, 1, 1, 1, 0, (k - 1) * 0.55, 0)), i === 0 || i === 7 ? 0x6b4a2a : 0xffd23c); } } return b.build(); }
// Chest: body (origin on the floor, front faces +z, button takes the instance colour) and a lid hinged at its back edge
export const CHEST = { button: V(0, 0.33, 0.345), hinge: V(0, 0.47, -0.29) };
function chestModels() {
  const b = new Builder(), l = new Builder(), WD = 0x8a5c3a, IR = 0x4b5563; const plank = (B, x, y, z, a, c, d, col = WD) => B.add(box, M(x, y, z, a, c, d), col);
  plank(b, 0, 0.04, 0, 0.9, 0.06, 0.58); plank(b, 0, 0.26, 0.27, 0.9, 0.42, 0.05); plank(b, 0, 0.26, -0.27, 0.9, 0.42, 0.05); for (const s of [-1, 1]) plank(b, s * 0.43, 0.26, 0, 0.05, 0.42, 0.56); b.add(box, M(0, 0.08, 0, 0.8, 0.02, 0.48), 0x9fe0f7, 0, 0, L.plain);
  for (const x of [-0.3, 0.3]) { b.add(box, M(x, 0.25, 0.3, 0.07, 0.46, 0.014), IR); b.add(box, M(x, 0.25, -0.3, 0.07, 0.46, 0.014), IR); } for (const s of [-1, 1]) { b.add(box, M(s * 0.46, 0.25, 0, 0.012, 0.07, 0.6), IR); for (const z of [-1, 1]) b.add(box, M(s * 0.44, 0.25, z * 0.28, 0.05, 0.48, 0.06), IR); }
  b.add(box, M(0, 0.33, 0.306, 0.2, 0.2, 0.03), 0x2b323d); b.add(new THREE.TorusGeometry(1, 0.16, 8, 24), M(0, 0.33, 0.322, 0.066), 0xc9a13b); b.add(cyl, M(0, 0.33, 0.33, 0.054, 0.034, 0.054, Math.PI / 2), 0xffffff, 1, 0, L.plain);
  const arc = new THREE.CylinderGeometry(1, 1, 1, 18, 1, false, 0, Math.PI); arc.rotateZ(Math.PI / 2).rotateX(-Math.PI / 2); arc.computeBoundingBox(); const up = arc.boundingBox.min.y < -0.5 ? Math.PI : 0;
  l.add(arc, M(0, 0, 0.29, 0.9, 0.2, 0.3, up), WD, 0, 0, L.wood); for (const x of [-0.3, 0.3]) l.add(arc, M(x, 0, 0.29, 0.07, 0.212, 0.312, up), IR); l.add(box, M(0, 0.01, 0.29, 0.92, 0.035, 0.61), IR); l.add(box, M(0, 0.02, 0.6, 0.12, 0.09, 0.02), 0xc9a13b); return [b.build(), l.build()];
}
export function chuteModel() { // striped canopy with cords, origin at the monkey's head
  const b = new Builder(L.fabric), g = new THREE.SphereGeometry(1, 20, 6, 0, 6.2832, 0, 1.15);
  const p = g.toNonIndexed(), pa = p.attributes.position;
  for (const tint of [0, 1]) { const keep = []; for (let t = 0; t < pa.count; t += 3) { const x = (pa.getX(t) + pa.getX(t + 1) + pa.getX(t + 2)) / 3, z = (pa.getZ(t) + pa.getZ(t + 1) + pa.getZ(t + 2)) / 3; if (Math.floor((Math.atan2(z, x) + 3.1416) / 6.2832 * 10 + 0.001) % 2 === tint) for (let k = 0; k < 3; k++) keep.push(pa.getX(t + k), pa.getY(t + k), pa.getZ(t + k)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); q.computeVertexNormals(); b.add(q, M(0, 0.9, 0, 1.75, 1.35, 1.75), 0xffffff, tint); }
  for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.39, top = V(Math.cos(a) * 1.58, 1.46, Math.sin(a) * 1.58), bot = V(Math.cos(a) * 0.22, -0.1, Math.sin(a) * 0.22), d = top.clone().sub(bot); b.add(box, new THREE.Matrix4().compose(top.add(bot).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(0.007, d.length(), 0.007)), 0x3d4a63); }
  return b.build();
}
// Things you can hold: 0-2 guns, 3 bomb, 4 shield. Then 5 bananas, 6 chest, 7 chest lid.
export const BOMB = 3, SHIELD = 4, BANANA = 5, CHEST_K = 6, LID = 7;
export const itemModels = () => [...gunModels(), bombModel(), shieldModel(), bananaModel(), ...chestModels()];
export const GUNS = [
  { name: 'Frostbite AR', dmg: 12, gap: 0.1, mag: 30, speed: 95, spread: 0.013, n: 1, reload: 1.6, auto: true, muzzle: [0.074, -0.6], color: '#ff9a4a', size: 0.04, kick: 0.35, best: 20, range: 48 },
  { name: 'Slush Shotgun', dmg: 10, gap: 0.7, mag: 6, speed: 50, spread: 0.07, n: 8, reload: 1.9, auto: false, muzzle: [0.09, -0.52], color: '#e8503a', size: 0.045, kick: 1.2, best: 9, range: 30 },
  { name: 'Icicle Sniper', dmg: 78, gap: 1.2, mag: 4, speed: 190, spread: 0.001, n: 1, reload: 2.2, auto: false, muzzle: [0.068, -0.84], color: '#a46bff', size: 0.05, kick: 1.4, best: 45, range: 80 },
];
export const BOOM = { name: 'Frost Bomb', dmg: 85, splash: 5.5, fuse: 1.7, color: '#6fd6ff' }, SHIELD_HP = 160;
