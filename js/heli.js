// Flyable helicopters for the battle royale.
import * as THREE from './three.module.min.js';
import { Builder, M, V, clamp, heightAt, sdf, pushOut } from './world.js';
import { L, surfaceMaterial } from './surface.js';
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 10), ball = new THREE.SphereGeometry(1, 16, 10), RED = 0xb23327, WHITE = 0xe9ebee, DARK = 0x2b323d;
const SEAT = V(0, 0.95, -0.35), HP = 260, R = 1.15; // SEAT = pilot's body centre above the skids
const OG = 0x4a4f36, OG2 = 0x3c412c, BK = 0x1f211c, GR = 0x33372b; // olive drab, darker olive, black, grey-green
function hull() { // a war-worn gunship: same size and seat as before, military skin
  const b = new Builder(L.metal), bx = (x, y, z, a, c, d, col, r = [0, 0, 0], l) => b.add(box, M(x, y, z, a, c, d, ...r), col, 0, 0, l), rod = (x, y, z, r, len, col, rot = [Math.PI / 2, 0, 0], l) => b.add(cyl, M(x, y, z, r, len, r, ...rot), col, 0, 0, l);
  bx(0, 0.42, -0.1, 1.5, 0.1, 2.5, BK); bx(0, 0.33, -0.1, 1.36, 0.14, 2.4, OG2); bx(0, 2.18, 0.15, 1.5, 0.12, 2.0, OG); bx(0, 1.3, 1.1, 1.5, 1.7, 0.12, OG); bx(0, 0.75, 1.0, 1.52, 0.6, 0.35, OG2); // floor, roof, back wall
  for (const s of [-1, 1]) {
    bx(s * 0.73, 1.3, 0.85, 0.07, 1.7, 0.5, OG); bx(s * 0.73, 1.3, -0.95, 0.06, 1.75, 0.07, OG2, [-0.22, 0, 0]); bx(s * 0.73, 0.62, -0.7, 0.06, 0.36, 1.1, OG); bx(s * 0.765, 0.62, -0.7, 0.02, 0.26, 0.9, GR);
    rod(s * 0.85, 0.05, 0, 0.045, 2.9, BK); bx(s * 0.85, 0.1, -1.5, 0.08, 0.05, 0.3, BK, [0.5, 0, 0]); for (const z of [-0.8, 0.8]) bx(s * 0.75, 0.2, z, 0.05, 0.42, 0.06, BK, [0, 0, s * 0.35]);
    bx(s * 1.06, 0.62, 0.55, 0.62, 0.07, 0.5, OG2); bx(s * 0.98, 0.5, 0.55, 0.08, 0.2, 0.36, BK); // stub wing and pylon
    rod(s * 1.22, 0.44, 0.45, 0.165, 1.15, OG); rod(s * 1.22, 0.44, -0.14, 0.172, 0.05, BK); for (let i = 0; i < 7; i++) { const a = i * 1.047, k = i ? 0.1 : 0; rod(s * 1.22 + Math.cos(a) * k, 0.44 + Math.sin(a) * k, -0.17, 0.036, 0.02, 0x0c0d0b, undefined, L.plain); } // rocket pods
    rod(s * 0.9, 0.36, -0.55, 0.075, 0.42, BK); for (let i = 0; i < 6; i++) { const a = i * 1.047; rod(s * 0.9 + Math.cos(a) * 0.036, 0.36 + Math.sin(a) * 0.036, -1.0, 0.013, 0.62, 0x2b2d30); } rod(s * 0.9, 0.36, -1.24, 0.055, 0.03, BK); // miniguns
    bx(s * 0.772, 1.62, 0.85, 0.01, 0.2, 0.2, 0xd8cfb4, [0, 0, 0], L.plain); bx(s * 0.777, 1.62, 0.85, 0.01, 0.13, 0.13, OG2, [Math.PI / 4, 0, 0], L.plain); // faded marking
    rod(s * 0.3, 2.42, 1.95, 0.13, 0.7, BK); rod(s * 0.33, 2.42, 2.32, 0.1, 0.12, 0x5a4434); for (let i = 0; i < 4; i++) bx(s * 0.5, 2.28, 1.1 + i * 0.13, 0.03, 0.2, 0.05, BK); // exhausts, intake grilles
    for (let i = 0; i < 7; i++) b.add(ball, M(s * 0.77, 2.02, 0.65 + i * 0.07, 0.012), GR); bx(s * 0.8, 1.05, 0.7, 0.03, 0.05, 0.3, BK);
  }
  b.add(ball, M(0, 0.62, -1.3, 0.72, 0.36, 0.62), OG); bx(0, 0.88, -1.2, 1.1, 0.16, 0.3, BK); for (let i = 0; i < 5; i++) { rod(-0.36 + i * 0.18, 0.93, -1.045, 0.066, 0.02, GR); rod(-0.36 + i * 0.18, 0.93, -1.036, 0.054, 0.02, 0x10130f, undefined, L.plain); bx(-0.36 + i * 0.18, 0.945, -1.024, 0.006, 0.05, 0.002, 0xe8c46a, [0, 0, 0.5 - i * 0.4], L.plain); } // nose, gauges
  b.add(ball, M(0, 0.3, -1.62, 0.15), BK); rod(0, 0.28, -1.95, 0.028, 0.5, 0x2b2d30); b.add(ball, M(0.24, 0.42, -1.72, 0.09), 0x38506e, 0, 0, L.ice); // chin gun, sensor
  bx(0, 0.56, 0.15, 0.5, 0.16, 0.5, 0x4f5539, [0, 0, 0], L.fabric); bx(0, 0.95, 0.42, 0.5, 0.7, 0.1, 0x4f5539, [0.12, 0, 0], L.fabric); for (const s of [-1, 1]) bx(s * 0.13, 0.98, 0.36, 0.05, 0.62, 0.02, 0x7a6b48, [0.12, 0, 0], L.fabric); // seat, harness
  b.add(ball, M(0, 2.2, 1.6, 0.5, 0.36, 1.0), OG); b.add(new THREE.CylinderGeometry(0.42, 1, 1, 16), M(0, 1.75, 2.9, 0.34, 3.4, 0.34, Math.PI / 2), OG); b.add(new THREE.CylinderGeometry(0.9, 1, 1, 16), M(0, 1.75, 3.6, 0.262, 0.35, 0.262, Math.PI / 2), 0xb08d3f, 0, 0, L.plain);
  bx(0, 2.25, 4.5, 0.08, 1.2, 0.6, OG2, [0.35, 0, 0]); bx(0, 1.8, 4.2, 1.3, 0.06, 0.36, OG2); rod(0, 2.55, 0.2, 0.07, 0.6, BK, [0, 0, 0]); rod(0.2, 2.6, 1.2, 0.008, 0.9, BK, [0.3, 0, 0]); return b.build();
}
const rotor = () => { const b = new Builder(L.metal); for (let i = 0; i < 4; i++) { const t = new THREE.Matrix4().makeRotationY(i * Math.PI / 2); b.add(box, M(0, 0, 1.65, 0.2, 0.03, 3.1).premultiply(t), 0x26282a); b.add(box, M(0, 0.001, 3.08, 0.202, 0.031, 0.18).premultiply(t), 0xb08d3f, 0, 0, L.plain); } b.add(cyl, M(0, 0, 0, 0.16, 0.14, 0.16), BK); b.add(cyl, M(0, -0.14, 0, 0.22, 0.03, 0.22), GR); return b.build(); };
const smallRotor = () => { const b = new Builder(L.metal); for (let i = 0; i < 3; i++) b.add(box, M(0, 0, 0, 0.03, 0.08, 1.1, i * 1.047), 0x26282a); return b.build(); };
export class Helis {
  constructor(c) { // c: { scene, P, snd, burst, say, hurt, explode, keys, joy, look }
    Object.assign(this, c); const mat = surfaceMaterial({ flatShading: false }), glass = new THREE.MeshBasicMaterial({ color: 0xb8c4a8, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }), H = hull(), Rm = rotor(), Rs = smallRotor(), blur = new THREE.MeshBasicMaterial({ color: 0x26282a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), dome = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI, 0, Math.PI);
    this.list = [[-96, -96], [112, -92], [112, 88], [-104, 92]].map(([x0, z0]) => {
      let x = x0, z = z0; for (let k = 0; k < 160; k++) { const a = k * 2.4, d = Math.sqrt(k) * 1.6; x = x0 + Math.cos(a) * d; z = z0 + Math.sin(a) * d; const h = heightAt(x, z); if ( sdf(x, h + 2.4, z) > 2.15 && Math.abs(heightAt(x + 2, z) - heightAt(x - 2, z)) + Math.abs(heightAt(x, z + 2) - heightAt(x, z - 2)) < 1.1) break; }
      const g = new THREE.Group(), top = new THREE.Mesh(Rm, mat), tail = new THREE.Mesh(Rs, mat), disc = new THREE.Mesh(new THREE.CircleGeometry(3.3, 32), blur.clone()), win = new THREE.Mesh(dome, glass); top.position.set(0, 2.82, 0.2); disc.position.copy(top.position); disc.rotation.x = -Math.PI / 2; tail.position.set(0.12, 2.35, 4.6); win.scale.set(0.74, 0.8, 0.75); win.position.set(0, 1.35, -1); win.rotation.y = Math.PI; g.add(new THREE.Mesh(H, mat), top, tail, disc, win); this.scene.add(g);
      return { g, top, tail, disc, home: V(x, heightAt(x, z), z), p: V(), v: V(), yaw: 0, hp: HP, spin: 0, dead: 0, pilot: false, tx: 0, tz: 0 };
    }); this.reset();
  }
  reset() { this.P.heli = null; for (const h of this.list) { h.p.copy(h.home); h.v.set(0, 0, 0); h.net = h.by = null; h.yaw = h.home.x > 0 ? 1.2 : -1.2; h.hp = HP; h.spin = h.dead = h.tx = h.tz = 0; h.pilot = false; } }
  show(on) { for (const h of this.list) h.g.visible = on && !h.dead; }
  door(h, out = V()) { return out.copy(h.p).add(t.set(0, 1.1, -0.2)); }
  near(p, r = 2.3) { return this.list.find(h => !h.dead && !h.pilot && this.door(h, t2).distanceTo(p) < r); }
  seat(h, out) { return out.copy(SEAT).applyAxisAngle(UP, h.yaw).add(h.p); }
  enter(h) { const P = this.P; if (P.heli || h.dead || h.pilot) return; P.heli = h; h.pilot = true; P.v.set(0, 0, 0); P.chute = false; this.seat(h, P.p); this.look.yaw = h.yaw; this.look.pitch = 0; this.snd('load'); this.say('HELICOPTER', this.help(), 5); this.moved = true; }
  exit() { const P = this.P, h = P.heli; if (!h) return; h.pilot = false; P.heli = null; const s = V(1.75, 1.05, -0.2).applyAxisAngle(UP, h.yaw).add(h.p); if (sdf(s.x, s.y, s.z) < 0.4) s.copy(h.p).add(V(-1.75, 1.2, -0.2).applyAxisAngle(UP, h.yaw)); P.p.copy(s); P.v.copy(h.v); P.airT = 0; this.moved = true; this.snd('shut'); }
  // stick: x right, z forward, lift up/down, turn = yaw change this frame
  fly(h, dt, stick) {
    h.yaw += stick.turn; const s = Math.sin(h.yaw), c = Math.cos(h.yaw), on = h.spin > 0.75 ? 1 : 0, sp = 21; const wx = (stick.x * c - stick.z * s) * sp * on, wz = (-stick.x * s - stick.z * c) * sp * on, k = Math.min(1, dt * 1.3), high = h.p.y > 105 ? Math.min(0, stick.lift) : stick.lift;
    h.v.x += (wx - h.v.x) * k; h.v.z += (wz - h.v.z) * k; h.v.y += ((on ? high * 9 : -4) - h.v.y) * Math.min(1, dt * 2.2); h.tz += (-stick.z * 0.24 * on - h.tz) * k * 1.6; h.tx += (-stick.x * 0.26 * on - h.tx) * k * 1.6;
  }
  hit(from, to, dmg, by, own = true) { // shots against the hull; returns true if one landed
    for (const h of this.list) { if (h.dead || by.heli === h || (h.pilot && by === this.P)) continue; const c = t.copy(h.p); c.y += 1.2; t2.subVectors(to, from); const u = clamp(t3.subVectors(c, from).dot(t2) / (t2.lengthSq() || 1), 0, 1); if (t3.copy(from).addScaledVector(t2, u).distanceTo(c) < 1.35) { if (own) this.damage(h, dmg, by, t3); return true; } } return false;
  }
  damage(h, dmg, by, at) { this.snd('clang', at); this.burst(at, 4, 0xffd9a0, 3, 0.05); if (!this.harm(h, dmg, by, at)) return; h.hp -= dmg; if (h.hp > 0) return; h.by = by; this.lost(h); }
  wreck(h, by) { if (h.dead) return; const wasMine = h === this.P.heli; if (wasMine) this.exit(); h.pilot = false; h.net = null; h.dead = 30; h.g.visible = false; const c = h.p.clone(); c.y += 1.2; this.explode(c, by); if (wasMine) { this.say('SHOT DOWN!', 'Hold grip for your parachute', 3); this.P.v.y = 8; } }
  step(dt) {
    for (const h of this.list) {
      if (h.dead) { h.dead -= dt; if (h.dead <= 0) { h.dead = 0; h.p.copy(h.home); h.v.set(0, 0, 0); h.hp = HP; h.spin = 0; h.g.visible = true; } continue; }
      h.spin = clamp(h.spin + (h.pilot ? dt * 0.7 : -dt * 0.35), 0, 1); if (!h.pilot) { h.v.x *= Math.exp(-dt); h.v.z *= Math.exp(-dt); h.v.y = Math.max(h.v.y - 6 * dt, -7); h.tx *= Math.exp(-2 * dt); h.tz *= Math.exp(-2 * dt); }
      if (h.net) { const T = h.net, k = 1 - Math.exp(-15 * dt); h.p.lerp(T.p, k); h.yaw += Math.atan2(Math.sin(T.yaw - h.yaw), Math.cos(T.yaw - h.yaw)) * k; h.tx += (T.tx - h.tx) * k; h.tz += (T.tz - h.tz) * k; h.v.set(0, 0, 0); }
      const n = h.net ? 0 : Math.ceil(h.v.length() * dt / 0.5) || 1; for (let i = 0; i < n; i++) { h.p.addScaledVector(h.v, dt / n); const c = t.copy(h.p); c.y += R; const y0 = c.y, x0 = c.x, z0 = c.z, hit = pushOut(c, R, t2); if (hit) { h.p.x += c.x - x0; h.p.y += c.y - y0; h.p.z += c.z - z0; const into = h.v.dot(hit); if (into < 0) h.v.addScaledVector(hit, -into); if (into < -11) { this.damage(h, -into * 4, null, c.clone()); if (h.dead) break; } if (hit.y > 0.7) { h.v.x *= Math.exp(-3 * dt); h.v.z *= Math.exp(-3 * dt); } } }
      if (Math.hypot(h.p.x, h.p.z) > 190) { const k = 190 / Math.hypot(h.p.x, h.p.z); h.p.x *= k; h.p.z *= k; }
      h.g.position.copy(h.p); h.g.rotation.set(h.tz, h.yaw, h.tx, 'YXZ'); h.top.rotation.y += dt * h.spin * 34; h.tail.rotation.x += dt * h.spin * 50; h.disc.material.opacity = h.spin * 0.16;
      if (h.spin > 0.15) { h.beat = (h.beat || 0) - dt; if (h.beat <= 0) { h.beat = 0.1 / h.spin; this.snd('chop', h.pilot ? null : h.p, h.pilot ? 0.5 : 1); } }
    }
  }
}
const UP = V(0, 1, 0), t = V(), t2 = V(), t3 = V();
