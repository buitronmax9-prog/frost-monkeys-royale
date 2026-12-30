// Models: the monkey (sculpted from smooth blended shapes), guns and pickups.
import * as THREE from './three.module.min.js';
import { Builder, M, V, clamp, lerp, smooth } from './world.js';

/* ---------- sculpting ---------- */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ell = (x, y, z, cx, cy, cz, a, b, c) => { x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c; const k = Math.hypot(x, y, z), g = Math.hypot(x / a, y / b, z / c); return g < 1e-5 ? -Math.min(a, b, c) : k * (k - 1) / g; };
const cap = (x, y, z, a, b, r0, r1 = r0) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - lerp(r0, r1, t);
};
// Surface nets: turns a distance function into a smooth mesh. paint(x,y,z) -> [skin colour, how much skin 0..1, shade]; the rest is fur
let Q = 1; // mesh cell scale: bigger = fewer triangles
function sculpt(f, lo, hi, s, paint) {
  s *= Q;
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
    b.p.push(px, py, pz); b.n.push(nn.x, nn.y, nn.z); b.c.push(col.r * sh, col.g * sh, col.b * sh); b.t.push(1 - skin);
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
    d = smin(d, ears(x, y, z), 0.02);
    return d + (z > -0.08 ? fluff(x, y, z) : 0);
  };
  const paint = (x, y, z) => {
    const a = Math.abs(x), ear = a > 0.15 && z < 0.03 ? smooth(0.006, -0.008, ell(a, y, z, 0.21, 0.02, -0.006, 0.058, 0.063, 0.04)) : 0;
    const mask = smin(ell(a, y, 0, 0.055, 0.02, 0, 0.066, 0.068, 1), ell(x, y, 0, 0, -0.08, 0, 0.116, 0.088, 1), 0.03);
    const face = z < 0 ? smooth(0.009, -0.009, mask) * smooth(-0.03, -0.065, z) : 0;
    return [ear > face ? 0xf2a08c : SKIN, Math.max(ear, face), lerp(lerp(0.72, 1.06, smooth(-0.14, 0.2, y)), 1, face)];
  };
  const b = sculpt(f, [-0.31, -0.2, -0.25], [0.31, 0.29, 0.24], 0.0155, paint);
  const lip = []; for (let i = -6; i <= 6; i++) { const x = i * 0.0115, y = -0.104 + x * x * 5.2; let z = -0.3; for (let k = 0; k < 40; k++) z += Math.max(f(x, y, z), 0) * 0.8; lip.push(V(x, y, z)); }
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 16, 0.0052, 6), M(), 0x7a3a36);
  for (const s of [-1, 1]) {
    b.add(ball, M(s * 0.055, 0.018, -0.125, 0.037, 0.042, 0.03), 0xffffff);
    b.add(ball, M(s * 0.05, 0.016, -0.147, 0.021, 0.026, 0.012), 0x2a1a16);
    b.add(ball, M(s * 0.05 + 0.008, 0.027, -0.157, 0.006, 0.007, 0.004), 0xffffff);
    b.add(ball, M(s * 0.021, -0.042, -0.196, 0.011, 0.007, 0.008), 0x6b3d3a);
  }
  return b.build();
}
const TAIL = [[0, -0.5, 0.1], [0, -0.55, 0.24], [0, -0.44, 0.38], [0, -0.26, 0.42], [0, -0.13, 0.36], [0, -0.13, 0.27]];
function torsoModel() {
  const f = (x, y, z) => {
    const a = Math.abs(x);
    let d = ell(x, y, z, 0, -0.17, 0.02, 0.2, 0.17, 0.155);
    d = smin(d, cap(a, y, z, [0, -0.1, 0.03], [0.185, -0.12, 0.02], 0.115, 0.1), 0.07);
    d = smin(d, ell(a, y, z, 0.075, -0.17, -0.075, 0.09, 0.075, 0.07), 0.05);
    d = smin(d, ell(x, y, z, 0, -0.35, 0, 0.168, 0.15, 0.155), 0.09);
    d = smin(d, ell(x, y, z, 0, -0.47, 0.02, 0.15, 0.1, 0.135), 0.06);
    d = smin(d, cap(x, y, z, [0, 0.03, 0.01], [0, -0.1, 0.02], 0.085, 0.12), 0.06);
    for (let i = 0; i < 5; i++) d = smin(d, cap(x, y, z, TAIL[i], TAIL[i + 1], 0.034 - i * 0.002), 0.035);
    return d + fluff(x, y, z) * 1.4;
  };
  return sculpt(f, [-0.34, -0.66, -0.2], [0.34, 0.14, 0.5], 0.022, (x, y, z) => {
    const m = smin(ell(x, y, 0, 0, -0.35, 0, 0.115, 0.14, 1), ell(Math.abs(x), y, 0, 0.05, -0.18, 0, 0.085, 0.07, 1), 0.04), k = smooth(0.02, -0.02, m) * smooth(-0.02, -0.07, z);
    return [SKIN, k * 0.92, lerp(lerp(0.66, 1.05, smooth(-0.55, 0, y)), 0.96, k)];
  }).build();
}
export const UP = 0.33, LOW = 0.34;
const limb = (len, r0, rm, r1) => sculpt((x, y, z) => smin(cap(x, y, z, [0, 0, 0], [0, -len * 0.45, 0], r0, rm), cap(x, y, z, [0, -len * 0.45, 0], [0, -len, 0], rm, r1), 0.04) + fluff(x, y, z) * 1.3,
  [-0.13, -len - 0.13, -0.13], [0.13, 0.13, 0.13], 0.024, (x, y) => [SKIN, 0, lerp(0.74, 1, smooth(-len, 0, y))]).build();
function handModel(side) { // fingers point to -z, palm down, thumb toward the body
  const f = (x, y, z) => {
    x *= side; let d = ell(x, y, z, 0, 0, -0.01, 0.052, 0.03, 0.058);
    d = smin(d, cap(x, y, z, [0, 0.004, 0.02], [0, 0.01, 0.075], 0.036, 0.044), 0.025);
    for (let i = 0; i < 4; i++) { const fx = -0.036 + i * 0.024, l = [0.05, 0.062, 0.06, 0.046][i]; d = smin(d, Math.min(cap(x, y, z, [fx, 0, -0.05], [fx * 1.12, 0.002, -0.05 - l * 0.6], 0.0155), cap(x, y, z, [fx * 1.12, 0.002, -0.05 - l * 0.6], [fx * 1.15, -0.018, -0.05 - l * 1.15], 0.015, 0.0135)), 0.01); }
    return smin(d, Math.min(cap(x, y, z, [-0.04, -0.004, -0.005], [-0.075, -0.012, -0.035], 0.018), cap(x, y, z, [-0.075, -0.012, -0.035], [-0.08, -0.018, -0.068], 0.016, 0.014)), 0.014);
  };
  return sculpt(f, [-0.11, -0.06, -0.15], [0.11, 0.07, 0.14], 0.0095, (x, y, z) => { const k = smooth(0.058, 0.036, z); return [SKIN, k, lerp(0.76, lerp(0.84, 1, smooth(-0.02, 0.01, y)), k)]; }).build();
}
const legModel = () => sculpt((x, y, z) => { // origin at the hip
  let d = cap(x, y, z, [0, 0, 0], [0.02, -0.1, -0.11], 0.085, 0.066); d = smin(d, cap(x, y, z, [0.02, -0.1, -0.11], [0.02, -0.24, -0.02], 0.062, 0.045), 0.04);
  return smin(d, ell(x, y, z, 0.02, -0.265, -0.07, 0.05, 0.032, 0.095), 0.03);
}, [-0.13, -0.33, -0.22], [0.15, 0.12, 0.13], 0.021, (x, y) => [SKIN, smooth(-0.215, -0.245, y), lerp(0.62, 0.95, smooth(-0.25, 0.05, y))]).build();
function hatModel() { // beanie: tinted knit with a pale brim and pompom
  const b = new Builder(), dome = new THREE.SphereGeometry(1, 20, 8, 0, 6.2832, 0, 1.5);
  b.add(dome, M(0, 0.115, 0.04, 0.176, 0.175, 0.186), (x) => Math.floor((x + 1) * 7) % 2 ? 0xffffff : 0xd8d8d8, 1);
  b.add(new THREE.TorusGeometry(1, 0.17, 8, 22), M(0, 0.118, 0.04, 0.165, 0.175, 0.17, Math.PI / 2), 0xf7f3ea); b.add(new THREE.IcosahedronGeometry(1, 1), M(0, 0.31, 0.05, 0.052), 0xf7f3ea);
  return b.build();
}
function scarfModel() {
  const b = new Builder(); b.add(new THREE.TorusGeometry(1, 0.3, 8, 20), M(0, -0.012, 0.012, 0.128, 0.13, 0.13, Math.PI / 2 - 0.16), 0xffffff, 1);
  b.add(box, M(0.075, -0.13, -0.165, 0.07, 0.2, 0.026, 0.16, 0, 0.1), 0xf0f0f0, 1); b.add(box, M(0.085, -0.205, -0.176, 0.072, 0.035, 0.028, 0.16, 0, 0.1), 0xf7f3ea, 0);
  return b.build();
}

/* ---------- materials ---------- */
export function tintMaterial(rim = 0, extra = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute float aTint;\n' + s.vertexShader.replace('#include <color_vertex>', 'vColor=color;\n#ifdef USE_INSTANCING_COLOR\nvColor*=mix(vec3(1.),instanceColor,aTint);\n#endif');
    if (rim) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rm=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.);outgoingLight+=vec3(.75,.88,1.)*rm*${rim.toFixed(2)};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'tint' + rim; return m;
}

/* ---------- a troop of monkeys drawn with instancing ---------- */
const PARTS = ['head', 'torso', 'up', 'low', 'handL', 'handR', 'leg', 'hat', 'scarf'], DOUBLE = { up: 1, low: 1, leg: 1 };
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), DOWN = V(0, -1, 0), ONE = V(1, 1, 1), flipX = new THREE.Matrix4().makeScale(-1, 1, 1);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), m1 = new THREE.Matrix4(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V();
const tc = new THREE.Color();
export class Troop {
  constructor(scene, count, detail = 1) { // detail: cell scale, 1 = close-up, 2 = far away
    this.count = count; Q = detail; const mat = tintMaterial(0.2), geo = { head: headModel(), torso: torsoModel(), up: limb(UP, 0.085, 0.08, 0.06), low: limb(LOW, 0.062, 0.072, 0.045), leg: legModel(), hat: hatModel(), scarf: scarfModel() }; Q = Math.min(detail, 1.45); geo.handL = handModel(-1); geo.handR = handModel(1); Q = 1;
    this.mesh = {}; this.tris = 0;
    for (const k of PARTS) { const m = new THREE.InstancedMesh(geo[k], mat, count * (DOUBLE[k] ? 2 : 1)); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < m.count; i++) { m.setMatrixAt(i, ZERO); m.setColorAt(i, new THREE.Color(1, 1, 1)); } scene.add(m); this.mesh[k] = m; this.tris += geo[k].index.count / 3 * (DOUBLE[k] ? 2 : 1); }
  }
  // Slots are refilled every frame, so only monkeys that are actually drawn cost anything.
  begin() { this.n = 0; }
  paint(slot, fur, cloth) { for (const k of PARTS) { const m = this.mesh[k]; tc.set(k === 'hat' || k === 'scarf' ? cloth : fur); if (DOUBLE[k]) { m.setColorAt(slot * 2, tc); m.setColorAt(slot * 2 + 1, tc); } else m.setColorAt(slot, tc); } }
  put(k, i, side, m) { this.mesh[k].setMatrixAt(DOUBLE[k] ? i * 2 + side : i, m); }
  // pose: { head:V, hq:Quat, yaw, lean, hands:[{p,q},{p,q}], leg:phase, noHead, fur, cloth }  mirror: a reflection matrix, to also draw a mirror image
  set(o, mirror) {
    const i = this.n++, mi = mirror ? this.n++ : -1; this.paint(i, o.fur, o.cloth); if (mirror) this.paint(mi, o.fur, o.cloth);
    const put = (k, side, m, show = true) => {
      this.put(k, i, side, show ? m : ZERO);
      if (mirror) { const r = m.clone().premultiply(mirror).multiply(flipX); const kk = k === 'handL' ? 'handR' : k === 'handR' ? 'handL' : k; this.put(kk, mi, DOUBLE[k] ? 1 - side : 0, r); }
    };
    m1.compose(o.head, o.hq, ONE); put('head', 0, m1, !o.noHead); put('hat', 0, m1, !o.noHead);
    q1.setFromEuler(e1.set(-(o.lean || 0), o.yaw, 0, 'YXZ'));
    const neck = a1.set(0, -0.15, 0.045).applyQuaternion(q2.setFromEuler(e1.set(0, o.yaw, 0))).add(o.head), T = new THREE.Matrix4().compose(neck, q1, ONE);
    put('torso', 0, T); put('scarf', 0, T, !o.noHead);
    for (const s of [0, 1]) {
      const sg = s ? 1 : -1, sh = a2.set(sg * 0.2, -0.11, 0.02).applyMatrix4(T), h = o.hands[s], wrist = a3.set(0, 0.008, 0.07).applyQuaternion(h.q).add(h.p);
      const d = a4.subVectors(wrist, sh); let L = d.length(); const k = Math.max(1, L / ((UP + LOW) * 0.985)); d.divideScalar(L || 1);
      const u = UP * k, l = LOW * k, A = clamp((L * L + u * u - l * l) / (2 * L * u), -1, 1), hgt = Math.sqrt(1 - A * A) * u;
      const pole = a5.set(sg * 0.8, -0.35, 0.75).applyQuaternion(q2.setFromEuler(e1.set(0, o.yaw, 0))); pole.addScaledVector(d, -pole.dot(d)).normalize();
      const el = sh.clone().addScaledVector(d, A * u).addScaledVector(pole, hgt);
      m1.compose(sh, q2.setFromUnitVectors(DOWN, a5.subVectors(el, sh).normalize()), V(1, k, 1)); put('up', s, m1);
      m1.compose(el, q2.setFromUnitVectors(DOWN, a5.subVectors(wrist, el).normalize()), V(1, k, 1)); put('low', s, m1);
      m1.compose(h.p, h.q, ONE); put(s ? 'handR' : 'handL', 0, m1);
      m1.compose(V(sg * 0.1, -0.47, 0), q2.setFromEuler(e1.set((o.lean || 0) * 0.8 + (o.tuck ?? 0) + Math.sin((o.leg || 0) + s * 2.6) * (o.swing || 0), sg * -0.25, 0, 'YXZ')), ONE).premultiply(T); put('leg', s, m1);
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
  mk(b => { grip(b, K); b.add(extrude([[-0.06, 0.03], [-0.07, 0.085], [-0.03, 0.105], [0.15, 0.1], [0.165, 0.045], [0.06, 0.03]], 0.056), I, W); b.add(ball, M(0, 0.115, 0.005, 0.03, 0.028, 0.045), ICE); barrel(b, 0.072, 0.15, 0.021, 0.05, 0xff8a3c); barrel(b, 0.072, 0.195, 0.014, 0.008, K); b.add(box, M(0, 0.062, -0.06, 0.062, 0.014, 0.12), 0xff8a3c); });
  mk(b => { grip(b, K); b.add(extrude([[-0.13, 0.035], [-0.13, 0.105], [0.18, 0.115], [0.23, 0.09], [0.23, 0.045], [0.1, 0.03]], 0.066), I, W); b.add(extrude([[0.09, 0.04], [0.14, 0.04], [0.16, -0.13], [0.105, -0.13]], 0.036), I, ICE); for (const x of [-1, 1]) b.add(box, M(x * 0.034, 0.075, -0.07, 0.008, 0.02, 0.2), 0xffc93c); barrel(b, 0.07, 0.22, 0.02, 0.1, K); barrel(b, 0.07, 0.3, 0.027, 0.03, 0xffc93c); b.add(extrude([[-0.27, 0.0], [-0.27, 0.095], [-0.24, 0.095], [-0.22, 0.07], [-0.12, 0.07], [-0.12, 0.05]], 0.034), I, K); b.add(box, M(0, 0.125, -0.02, 0.02, 0.022, 0.05), K); });
  mk(b => { grip(b, 0x8a4f33); b.add(extrude([[-0.1, 0.03], [-0.1, 0.11], [0.2, 0.115], [0.2, 0.035]], 0.075), I, W); for (const x of [-1, 1]) b.add(cyl, M(x * 0.026, 0.09, -0.34, 0.025, 0.3, 0.025, Math.PI / 2), 0x4fb0e8); barrel(b, 0.09, 0.45, 0.056, 0.045, 0xe8503a); b.add(box, M(0, 0.042, -0.32, 0.055, 0.045, 0.13), 0x8a4f33); b.add(cyl, M(0, 0.13, -0.05, 0.036, 0.16, 0.036, Math.PI / 2), ICE); b.add(extrude([[-0.34, -0.05], [-0.34, 0.08], [-0.1, 0.1], [-0.1, 0.04]], 0.044), I, 0x8a4f33); });
  mk(b => { grip(b, K); b.add(extrude([[-0.12, 0.03], [-0.12, 0.09], [0.24, 0.1], [0.32, 0.075], [0.32, 0.045], [0.08, 0.03]], 0.054), I, W); barrel(b, 0.068, 0.3, 0.014, 0.5, 0x4fb0e8); for (let i = 0; i < 4; i++) b.add(new THREE.ConeGeometry(1, 1, 6), M(0, 0.068, -0.42 - i * 0.1, 0.03, 0.05, 0.03, -Math.PI / 2), ICE); barrel(b, 0.068, 0.79, 0.024, 0.04, 0xa46bff); b.add(cyl, M(0, 0.142, -0.06, 0.027, 0.2, 0.027, Math.PI / 2), K); b.add(cyl, M(0, 0.142, -0.162, 0.033, 0.03, 0.033, Math.PI / 2), 0xa46bff); b.add(cyl, M(0, 0.142, 0.042, 0.022, 0.006, 0.022, Math.PI / 2), ICE); b.add(extrude([[-0.4, -0.06], [-0.4, 0.08], [-0.3, 0.09], [-0.12, 0.08], [-0.12, 0.035], [-0.26, 0.01]], 0.044), I, W); });
  mk(b => { grip(b, K); b.add(cyl, M(0, 0.1, -0.12, 0.066, 0.5, 0.066, Math.PI / 2), W); barrel(b, 0.1, 0.35, 0.084, 0.07, 0x37c978); barrel(b, 0.1, 0.418, 0.06, 0.006, K); b.add(ball, M(0, 0.2, 0, 0.085), ICE); for (const [x, y, z] of [[0.02, 0.2, 0.02], [-0.03, 0.18, -0.02], [0.02, 0.17, -0.04]]) b.add(ball, M(x, y + 0.02, z, 0.05), 0xffffff); b.add(cyl, M(0, 0.1, 0.15, 0.075, 0.04, 0.075, Math.PI / 2), 0x37c978); b.add(extrude([[0.13, 0.05], [0.18, 0.05], [0.175, -0.06], [0.135, -0.06]], 0.036), I, K); });
  return g;
}
function shieldModel() { const b = new Builder(); b.add(extrude([[-0.13, 0.13], [0, 0.17], [0.13, 0.13], [0.12, -0.03], [0, -0.17], [-0.12, -0.03]], 0.05), I, 0x3f9bf0); b.add(extrude([[-0.08, 0.08], [0, 0.11], [0.08, 0.08], [0.075, -0.02], [0, -0.11], [-0.075, -0.02]], 0.08), I, 0xd4f3ff); return b.build(); }
function bananaModel() { const b = new Builder(); for (let k = 0; k < 3; k++) { for (let i = 0; i < 8; i++) { const a = -0.9 + i * 0.24, r = [0.02, 0.032, 0.038, 0.04, 0.04, 0.036, 0.028, 0.014][i]; b.add(ball, M(Math.cos(a) * 0.17 - 0.12, Math.sin(a) * 0.17, 0, r, 0.036, r, 0, 0, a).premultiply(M(0, 0, 0, 1, 1, 1, 0, (k - 1) * 0.55, 0)), i === 0 || i === 7 ? 0x6b4a2a : 0xffd23c); } } return b.build(); }
function crateModel() { const b = new Builder(); b.add(box, M(0, 0.32, 0, 0.95, 0.62, 0.7), 0x3f9bf0); b.add(box, M(0, 0.68, 0, 1.02, 0.16, 0.77), 0xf4f8fc); b.add(box, M(0, 0.4, 0, 0.16, 0.73, 0.79), 0xffc93c); b.add(ball, M(0, 0.82, 0, 0.1, 0.09, 0.1), 0xffc93c); for (const s of [-1, 1]) b.add(ball, M(s * 0.15, 0.85, 0, 0.13, 0.07, 0.08, 0, 0, s * 0.4), 0xffc93c); return b.build(); }
export function chuteModel() { // striped canopy with cords, origin at the monkey's head
  const b = new Builder(), g = new THREE.SphereGeometry(1, 20, 6, 0, 6.2832, 0, 1.15), stripe = (x, y, z) => Math.floor((Math.atan2(z, x) + 3.1416) / 6.2832 * 10 + 0.01) % 2 ? 0xffffff : 0xf0f0f0;
  const p = g.toNonIndexed(); let i = 0, c = 0; const pa = p.attributes.position;
  for (const tint of [0, 1]) { const keep = []; for (let t = 0; t < pa.count; t += 3) { const x = (pa.getX(t) + pa.getX(t + 1) + pa.getX(t + 2)) / 3, z = (pa.getZ(t) + pa.getZ(t + 1) + pa.getZ(t + 2)) / 3; if (Math.floor((Math.atan2(z, x) + 3.1416) / 6.2832 * 10 + 0.001) % 2 === tint) for (let k = 0; k < 3; k++) keep.push(pa.getX(t + k), pa.getY(t + k), pa.getZ(t + k)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); q.computeVertexNormals(); b.add(q, M(0, 0.9, 0, 1.75, 1.35, 1.75), 0xffffff, tint); }
  for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.39, top = V(Math.cos(a) * 1.58, 1.46, Math.sin(a) * 1.58), bot = V(Math.cos(a) * 0.22, -0.1, Math.sin(a) * 0.22), d = top.clone().sub(bot); b.add(box, new THREE.Matrix4().compose(top.add(bot).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(0.007, d.length(), 0.007)), 0x3d4a63); }
  return b.build();
}
// 0-4 guns, 5 shield, 6 bananas, 7 crate
export const itemModels = () => [...gunModels(), shieldModel(), bananaModel(), crateModel()];
export const GUNS = [
  { name: 'Flake Pistol', dmg: 19, gap: 0.16, mag: 12, speed: 75, spread: 0.008, n: 1, reload: 1.1, auto: false, muzzle: [0.072, -0.21], color: '#ff8a3c', size: 0.05, kick: 0.5 },
  { name: 'Flurry SMG', dmg: 9, gap: 0.085, mag: 32, speed: 70, spread: 0.024, n: 1, reload: 1.5, auto: true, muzzle: [0.07, -0.34], color: '#ffc93c', size: 0.04, kick: 0.3 },
  { name: 'Slush Shotgun', dmg: 10, gap: 0.7, mag: 6, speed: 50, spread: 0.07, n: 8, reload: 1.9, auto: false, muzzle: [0.09, -0.52], color: '#e8503a', size: 0.045, kick: 1.2 },
  { name: 'Icicle Sniper', dmg: 78, gap: 1.2, mag: 4, speed: 190, spread: 0.001, n: 1, reload: 2.2, auto: false, muzzle: [0.068, -0.84], color: '#a46bff', size: 0.05, kick: 1.4 },
  { name: 'Avalanche Launcher', dmg: 58, gap: 1.0, mag: 3, speed: 32, spread: 0.01, n: 1, reload: 2.3, auto: false, muzzle: [0.1, -0.44], color: '#37c978', size: 0.15, kick: 1.3, splash: 4.2, grav: 11 },
];
