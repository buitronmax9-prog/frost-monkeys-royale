// The war computer: a rugged field terminal. The big one in the lobby makes and joins private rooms; the shop uses a small one.
import * as THREE from './three.module.min.js';
import { Builder, M, V, sdf, addPrim, boxDist } from './world.js';
import { surfaceMaterial, L } from './surface.js';
import { CODE, nameOfPair } from './net.js';
export const MONO = '"Courier New", ui-monospace, Menlo, monospace', AMBER = '#ffb52e', GREEN = '#7dff8a', DIM = '#2f7a3b', RED = '#ff6a4a';
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), OD = 0x4a4f36, OD2 = 0x3c412c, BK = 0x1c1e1a, ST = 0x6b6f63, BRASS = 0xb08d3f;
// Green phosphor: dark glass, scan lines, a soft vignette
export function crt(g, w, h) { g.fillStyle = '#06140b'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(90,255,130,.045)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2); }
export function glass(g, w, h) { const v = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.68); v.addColorStop(0, 'rgba(120,255,150,.05)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h); }
export const print = (g, s, x, y, px, c = GREEN, align = 'left', max = 9999) => { g.textAlign = align; g.fillStyle = c; do g.font = '700 ' + px-- + 'px ' + MONO; while (g.measureText(s).width > max && px > 10); g.shadowColor = c; g.shadowBlur = 9; g.fillText(s, x, y); g.shadowBlur = 0; };
// Case around a w x h screen, screen face at z = 0 looking along +z
export function rugged(b, w, h, deep = 0.12) {
  const p = (x, y, z, a, c, d, col, rx = 0, l) => b.add(box, M(x, y, z, a, c, d, rx), col, 0, 0, l), rod = (x, y, z, r, len, col, rx = Math.PI / 2, rz = 0) => b.add(cyl, M(x, y, z, r, len, r, rx, 0, rz), col), k = h / 0.52, e = 0.045 * k;
  p(0, 0, -deep / 2 - 0.006, w + e * 2.6, h + e * 2.6, deep, OD); for (const s of [-1, 1]) { p(s * (w / 2 + e * 0.6), 0, 0.006, e * 1.2, h + e * 2.4, 0.03, OD2); p(0, s * (h / 2 + e * 0.6), 0.006, w + e * 2.4, e * 1.2, 0.03, OD2); p(s * (w / 2 + e * 1.5), 0, -deep * 0.5, 0.02 * k, h * 0.5, deep * 0.5, BK); for (const t of [-1, 1]) { p(s * (w / 2 + e * 0.95), t * (h / 2 + e * 0.95), -deep / 2, e * 1.5, e * 1.5, deep + 0.05, BK); rod(s * (w / 2 + e * 0.6), t * h * 0.28, 0.023, 0.008 * k, 0.008, BRASS); } } // body, bezel, rubber corners, bolts
  for (let i = 0; i < 4; i++) rod(-w * 0.36 + i * 0.05 * k, -h / 2 - e * 0.62, 0.026, 0.012 * k, 0.014, i === 0 ? 0xb3261e : ST); for (let i = 0; i < 2; i++) { rod(w * 0.26 + i * 0.07 * k, -h / 2 - e * 0.62, 0.028, 0.017 * k, 0.02, BK); p(w * 0.26 + i * 0.07 * k, -h / 2 - e * 0.62 + 0.008 * k, 0.04, 0.004, 0.014 * k, 0.004, 0xd8d4c4, 0, L.plain); }
}
export function makePanel(scene, w, h, pw, ph) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: t, fog: false, toneMapped: false })); scene.add(m); return { g: c.getContext('2d'), t, m, w, h, pw, ph }; }

export class Comms {
  constructor({ scene, net, snd, buzz, at, ry }) { // at: floor position, ry: which way the screen faces
    Object.assign(this, { net, snd, buzz }); const W = 1.5, H = 1.05, q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), tilt = -0.16, b = new Builder(L.metal), p = (x, y, z, a, c, d, col, rx = 0, l) => b.add(box, M(x, y, z, a, c, d, rx), col, 0, 0, l), rod = (x, y, z, r, len, col, rx = 0, rz = 0) => b.add(cyl, M(x, y, z, r, len, r, rx, 0, rz), col);
    const s = new Builder(L.metal); rugged(s, W, H, 0.2); const sg = s.build(); sg.applyMatrix4(M(0, 1.16, 0, 1, 1, 1, tilt));
    p(0, 0.27, -0.12, 1.7, 0.54, 0.62, OD); for (const k of [-1, 1]) { p(k * 0.83, 0.27, -0.12, 0.07, 0.58, 0.68, BK); p(k * 0.42, 0.3, 0.196, 0.7, 0.36, 0.02, OD2); p(k * 0.42, 0.3, 0.215, 0.22, 0.03, 0.03, BK); for (const y of [0.16, 0.44]) for (const j of [-0.31, 0.31]) rod(k * 0.42 + j, y, 0.21, 0.012, 0.012, BRASS, Math.PI / 2); } // ammo-crate desk
    p(-0.42, 0.42, 0.208, 0.4, 0.05, 0.004, 0xd8d4c4, 0, L.plain); p(0, 0.56, 0.3, 1.2, 0.05, 0.34, BK, 0.14); for (let r = 0; r < 4; r++) for (let i = 0; i < 14; i++) p(-0.52 + i * 0.08, 0.602 - r * 0.011, 0.19 + r * 0.075, 0.066, 0.024, 0.06, r === 3 && i > 3 && i < 10 ? ST : i === 13 ? 0xb3261e : 0x55594b, 0.14); // keyboard
    p(1.12, 0.36, -0.1, 0.44, 0.72, 0.5, OD2); p(1.12, 0.52, 0.16, 0.36, 0.26, 0.02, BK); for (let i = 0; i < 3; i++) { rod(1.02 + i * 0.1, 0.56, 0.175, 0.032, 0.02, ST, Math.PI / 2); rod(1.02 + i * 0.1, 0.45, 0.175, 0.012, 0.02, i ? 0x37c978 : 0xb3261e, Math.PI / 2); } for (let i = 0; i < 7; i++) p(1.12, 0.12 + i * 0.03, 0.155, 0.3, 0.012, 0.012, BK); // field radio
    rod(1.28, 1.5, -0.22, 0.009, 1.7, BK); rod(1.28, 2.36, -0.22, 0.018, 0.03, BRASS); p(1.12, 0.76, 0.02, 0.3, 0.05, 0.08, BK); for (const k of [-1, 1]) rod(1.12 + k * 0.12, 0.79, 0.02, 0.045, 0.06, BK); for (let i = 0; i < 9; i++) rod(0.86 - i * 0.008, 0.3 - i * 0.03 + (i * i) * 0.004, 0.26, 0.011, 0.05, BK, Math.PI / 2 + 0.4); // aerial, handset, cable
    this.group = new THREE.Group(); this.group.position.copy(at); this.group.quaternion.copy(q); this.group.add(new THREE.Mesh(b.build(), surfaceMaterial()), new THREE.Mesh(sg, surfaceMaterial())); scene.add(this.group);
    this.screen = makePanel(this.group, 1000, 700, W, H); this.screen.m.position.set(0, 1.16, 0.004); this.screen.m.rotation.x = tilt; this.screen.m.position.z += 0.004;
    for (const [x, y, z, a, c, d] of [[0, 0.3, -0.05, 0.86, 0.3, 0.36], [0, 1.16, -0.12, 0.8, 0.58, 0.1], [1.12, 0.36, -0.1, 0.22, 0.36, 0.25]]) { const v = V(x, y, z).applyQuaternion(q).add(at), R = Math.hypot(a, c, d); addPrim(boxDist(v.x, v.y, v.z, a, c, d, q), v.x - R, v.y - R, v.z - R, v.x + R, v.y + R, v.z + R); }
    this.group.updateMatrixWorld(true); this.inv = this.screen.m.matrixWorld.clone().invert(); this.centre = V(0, 0, 0).applyMatrix4(this.screen.m.matrixWorld); this.typed = ''; this.page = 'home'; this.down = [null, null]; this.draw();
  }
  // Poke a key with a hand: pressing means the fist reaches the glass
  poke(i, p) { const v = V().copy(p).applyMatrix4(this.inv), S = this.screen, on = Math.abs(v.x) < S.pw / 2 && Math.abs(v.y) < S.ph / 2 && v.z < 0.11 && v.z > -0.15, x = (v.x / S.pw + 0.5) * S.w, y = (0.5 - v.y / S.ph) * S.h; if (!on) { if (v.z > 0.15 || v.z < -0.2 || Math.abs(v.x) > S.pw) this.down[i] = null; return; } if (this.down[i]) return; const k = this.keys.find(k => x > k.x && x < k.x + k.w && y > k.y && y < k.y + k.h); this.down[i] = k || true; if (k) { this.snd('key'); this.buzz(i, 0.6, 40); this.lit = k.id; setTimeout(() => { this.lit = null; this.draw(); }, 140); k.go(); this.draw(); } }
  key(id, label, x, y, w, h, go, c = GREEN, px = 40) { this.keys.push({ id, x, y, w, h, go }); const g = this.screen.g, lit = this.lit === id; g.fillStyle = lit ? c : '#0c2a16'; g.fillRect(x, y, w, h); g.strokeStyle = c; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); print(g, label, x + w / 2, y + h / 2 + px * 0.33, px, lit ? '#06140b' : c, 'center', w - 16); }
  draw() {
    const { g, t, w, h } = this.screen, N = this.net; this.keys = []; crt(g, w, h); g.fillStyle = '#0f3a1d'; g.fillRect(0, 0, w, 74); print(g, 'FIELD COMMS', 28, 52, 44, AMBER); print(g, N.on ? N.roster.length + ' ON THE LINE' : N.state === 'busy' ? 'CONNECTING...' : 'OFFLINE', w - 28, 50, 32, N.on ? GREEN : AMBER, 'right');
    const mic = (x, y, W) => this.key('mic', N.mic ? 'MIC IS ON' : 'MIC IS OFF', x, y, W, 100, () => N.setMic(!N.mic), N.mic ? RED : GREEN);
    if (N.on) {
      print(g, N.host ? 'YOUR ROOM CODE' : 'ROOM CODE', 28, 122, 28, DIM); print(g, [...N.code].join(' '), 28, 192, 76, AMBER); print(g, 'Only give it to friends', 28, 232, 24, GREEN); const me = N.slot; N.roster.forEach((e, i) => { const x = 28 + (i >> 2) * 484, y = 254 + (i % 4) * 78; print(g, (e.s === 0 ? '* ' : '  ') + nameOfPair(e.n) + (e.s === me ? ' (you)' : ''), x, y + 46, 27, e.s === me ? AMBER : GREEN, 'left', 330); if (e.s !== me) this.key('m' + e.id, N.muted.has(e.id) ? 'MUTED' : 'MUTE', x + 340, y + 6, 118, 62, () => N.toggleMute(e.id), N.muted.has(e.id) ? RED : GREEN, 26); });
      mic(28, 580, 460); this.key('leave', 'LEAVE ROOM', 512, 580, 460, 100, () => N.leave(), RED);
    } else if (this.page === 'type' && N.state !== 'busy') {
      print(g, 'TYPE YOUR FRIEND\'S CODE', 28, 118, 28, DIM); for (let i = 0; i < CODE.len; i++) { g.strokeStyle = AMBER; g.lineWidth = 3; g.strokeRect(28 + i * 104, 134, 92, 92); if (this.typed[i]) print(g, this.typed[i], 74 + i * 104, 204, 68, AMBER, 'center'); } this.key('del', 'DELETE', 676, 134, 296, 92, () => { this.typed = this.typed.slice(0, -1); }, AMBER, 34);
      [...CODE.letters].forEach((c, i) => this.key('k' + c, c, 28 + (i % 7) * 136, 244 + Math.floor(i / 7) * 82, 126, 74, () => { if (this.typed.length < CODE.len) this.typed += c; }, GREEN, 46)); this.key('back', 'BACK', 28, 580, 300, 100, () => { this.page = 'home'; N.error = ''; }); this.key('join', 'JOIN', 352, 580, 620, 100, () => { const c = this.typed; N.join(c); if (N.state === 'busy') { this.page = 'home'; this.typed = ''; } }, AMBER, 52);
    } else {
      print(g, 'PLAY WITH FRIENDS', w / 2, 146, 46, GREEN, 'center'); if (N.state === 'busy') { print(g, N.host ? 'Opening a private room...' : 'Calling room ' + N.code + '...', w / 2, 330, 40, AMBER, 'center'); this.key('stop', 'CANCEL', 300, 420, 400, 100, () => N.leave(), RED); }
      else { this.key('make', 'MAKE A PRIVATE ROOM', 60, 184, 880, 130, () => N.make(), AMBER, 52); this.key('type', 'JOIN WITH A CODE', 60, 336, 880, 130, () => { this.page = 'type'; this.typed = ''; N.error = ''; }, GREEN, 52); mic(60, 580, 880); }
    }
    const e = N.micError || N.error; if (e) { g.fillStyle = '#3a120b'; g.fillRect(0, 496, w, 66); print(g, e, w / 2, 540, 30, RED, 'center', w - 40); } glass(g, w, h); t.needsUpdate = true;
  }
}
