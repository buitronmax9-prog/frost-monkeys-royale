// Everything reached from the lobby besides the battle royale: Tag, Only Up and the Weekly Parkour.
import * as THREE from './three.module.min.js';
import { Builder, M, V, clamp, HUB, B, C, rock, pine, igloo, crystal, buildArena, addPrim, boxDist } from './world.js';
import { itemModels, wearModels, CHEST, BOMB, SHIELD, CHEST_K, LID, MAG0, ACT0 } from './models.js';
import { surfaceMaterial, L } from './surface.js';
const FONT = '"Lilita One", "Arial Black", sans-serif', UP = V(0, 1, 0), DAY = 864e5, qy = a => new THREE.Quaternion().setFromAxisAngle(UP, a);
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Weeks start on Monday, in the player's own time zone.
export const weekOf = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY + 3) / 7), daysLeft = (d = new Date()) => 7 - (d.getDay() + 6) % 7;
export function weekly(week = weekOf()) { const r = mulberry(week * 7919 + 13), stars = 1 + Math.floor(r() * 5), pick = a => a[Math.floor(r() * a.length)]; return { week, stars, name: pick(['Muddy', 'Wobbly', 'Banana', 'Rusty', 'Sneaky', 'Thunder', 'Cloudy', 'Slippery', 'Golden']) + ' ' + pick(['Scramble', 'Leap', 'Ladder', 'Dash', 'Ridge', 'Hop', 'Gauntlet', 'Trail']), r }; }
const WORDS = ['', 'Easy', 'Not too bad', 'Tricky', 'Hard', 'Brutal'];

/* ---------- giant game items to jump on ---------- */
let IT, WR;
function giant(b, geos, S, pos, q, boxes) { // boxes in model units: [centre, half size]
  const m = new THREE.Matrix4().compose(pos, q, V(S, S, S));
  for (const [g, off] of geos) { const c = g.clone(), x = c.attributes.aTex; for (let i = 0; i < x.count; i++) if (x.getZ(i) >= 0) x.setXY(i, x.getX(i) * S, x.getY(i) * S); c.applyMatrix4(off ? m.clone().multiply(new THREE.Matrix4().makeTranslation(off.x, off.y, off.z)) : m); b.addRaw(c); }
  for (const [c, h] of boxes) { const p = V(...c).multiplyScalar(S).applyQuaternion(q).add(pos), R = Math.hypot(...h) * S; addPrim(boxDist(p.x, p.y, p.z, h[0] * S, h[1] * S, h[2] * S, q), p.x - R, p.y - R, p.z - R, p.x + R, p.y + R, p.z + R); }
}
const cylPrim = (x, y, z, r, h) => addPrim((a, b, c) => { const d = Math.hypot(a - x, c - z) - r, e = Math.abs(b - y - h / 2) - h / 2, m = Math.max(d, e); return m <= 0 ? m : Math.hypot(Math.max(d, 0), Math.max(e, 0)); }, x - r, y, z - r, x + r, y + h, z + r);
const COLS = [0x3fa7d6, 0xf7b733, 0xe8503a, 0x9a5f3c];
// Each piece: half length along the path, and a builder that puts its walkable top at height t. a = heading.
const PIECES = {
  ice: k => ({ r: 1.75 * k, go: (b, x, t, z) => { crystal(x, t - 3.4, z, 1.9 * k, 3.4, 0x8f8b80); C(x, t - 0.05, z, 1.6 * k, 0.05, 0x7a6347, { seg: 6 }); } }),
  crate: k => ({ r: 1.1 * k, go: (b, x, t, z, a, r) => { const s = 2.3 * k; B(x, t - s / 2, z, s, s, s, COLS[Math.floor(r() * 4)], { ry: a }); for (const y of [0.04, s - 0.04]) B(x, t - y - 0.001, z, s + 0.06, 0.1, s + 0.06, 0x74442d, { ry: a, col: false }); } }),
  log: k => ({ r: 2.6, go: (b, x, t, z, a) => { B(x, t - 0.45, z, 0.95 * Math.max(0.6, k), 0.9, 5.2, 0x6b4a3a, { ry: a }); } }),
  beam: k => ({ r: 2.8, go: (b, x, t, z, a) => { B(x, t - 0.12, z, 0.62 * Math.max(0.62, k), 0.24, 5.6, 0x9a5f3c, { ry: a }); } }),
  rifle: () => ({ r: 4, front: 2.7, go: (b, x, t, z, a) => giant(b, [[IT[0]], [IT[MAG0], V(0, 0, -0.085)], [IT[ACT0]]], 9, V(-0, -0.108, 0.11).multiplyScalar(9).applyQuaternion(qy(a)).add(V(x, t, z)), qy(a), [[[0, 0.071, -0.12], [0.03, 0.037, 0.3]], [[0, 0.055, 0.25], [0.02, 0.045, 0.12]], [[0, 0.074, -0.5], [0.02, 0.02, 0.085]], [[0, 0.14, -0.03], [0.024, 0.036, 0.032]], [[0, -0.045, -0.125], [0.016, 0.085, 0.04]]]) }),
  shotgun: () => ({ r: 3.6, go: (b, x, t, z, a) => giant(b, [[IT[1]], [IT[ACT0 + 1]]], 9, V(0, -0.115, 0.08).multiplyScalar(9).applyQuaternion(qy(a)).add(V(x, t, z)), qy(a), [[[0, 0.074, -0.05], [0.038, 0.041, 0.16]], [[0, 0.09, -0.34], [0.05, 0.025, 0.15]], [[0, 0.02, 0.22], [0.024, 0.07, 0.12]], [[0, 0.13, -0.05], [0.034, 0.036, 0.08]]]) }),
  shield: () => ({ r: 2.5, go: (b, x, t, z, a) => { const S = 5.6, q = qy(a).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2)); giant(b, [[IT[SHIELD]]], S, V(0, -0.12, 0.128).multiplyScalar(S).applyQuaternion(q).add(V(x, t, z)), q, [[[0, 0.12, -0.112], [0.33, 0.47, 0.014]]]); } }),
  chest: () => ({ r: 1.05, go: (b, x, t, z, a) => giant(b, [[IT[CHEST_K]], [IT[LID], CHEST.hinge]], 3.4, V(x, t - 0.665 * 3.4, z), qy(a), [[[0, 0.24, 0], [0.46, 0.25, 0.3]], [[0, 0.56, 0], [0.45, 0.1, 0.24]]]) }),
  hat: () => ({ r: 1.5, go: (b, x, t, z, a) => { const S = 9.5; giant(b, [[WR[2]]], S, V(x, t - 0.415 * S, z).add(V(0, 0, -0.045 * S).applyQuaternion(qy(a))), qy(a), []); cylPrim(x, t - 0.28 * S, z, 1.52, 0.28 * S); cylPrim(x, t - 0.28 * S, z, 2.42, 0.13); } }),
  bomb: () => ({ r: 0.8, go: (b, x, t, z, a) => { const S = 17; giant(b, [[IT[BOMB]]], S, V(x, t - 0.09 * S, z), qy(a), []); const y = t - 0.09 * S, R = 0.079 * S; addPrim((p, q, s) => Math.hypot(p - x, q - y, s - z) - R, x - R, y - R, z - R, x + R, y + R, z + R); cylPrim(x, y + R * 0.8, z, 0.45, t - y - R * 0.8); } }),
  helmet: () => ({ r: 1.25, go: (b, x, t, z, a) => { const S = 9; giant(b, [[WR[4]]], S, V(x, t - 0.305 * S, z).add(V(0, 0, -0.045 * S).applyQuaternion(qy(a))), qy(a), []); const y = t - 0.19 * S, R = 0.185 * S; addPrim((p, q, s) => Math.hypot(p - x, q - y, s - z) - R, x - R, y - R, z - R, x + R, y + R, z + R); } }),
};
// Lay pieces nose to tail. next(i) -> { kind, size, gap, rise, turn }
function lay(b, start, count, next, r) {
  const nodes = [start]; let { x, y, z, a } = start, ex = x - Math.sin(a) * start.r, ez = z - Math.cos(a) * start.r;
  for (let i = 1; i <= count; i++) { const n = next(i), p = PIECES[n.kind](n.size ?? 1); a += n.turn; const s = -Math.sin(a), c = -Math.cos(a); y += n.rise; x = ex + s * (n.gap + p.r); z = ez + c * (n.gap + p.r); p.go(b, x, y, z, a, r); nodes.push({ x, y, z, a, r: p.r, kind: n.kind, cp: n.cp, sx: x - s * p.r, sz: z - c * p.r }); const f = p.front ?? p.r; nodes.at(-1).f = f; ex = x + s * f; ez = z + c * f; }
  return nodes;
}
const gate = (b, n, col) => { const s = Math.cos(n.a), c = -Math.sin(n.a); for (const k of [-1, 1]) C(n.x + s * 1.55 * k, n.y, n.z + c * 1.55 * k, 0.09, 2.7, 0x74442d, { seg: 8 }); B(n.x, n.y + 2.6, n.z, 3.4, 0.5, 0.1, col, { ry: n.a, col: false }); };

/* ---------- arenas ---------- */
const UPA = V(178, 300, 40), PKA = V(-190, 330, 170), TAGA = V(0, 420, -120);
function buildUp() {
  const r = mulberry(99); let nodes; const a = buildArena(UPA.y, b => {
    C(UPA.x, UPA.y - 2, UPA.z, 25, 2, 0x7a6347, { seg: 28 }); for (let i = 0; i < 9; i++) { const t = i * 0.7 + 0.2; if (i % 3) pine(UPA.x + Math.cos(t) * 21, UPA.z + Math.sin(t) * 21, 7 + r() * 4); else rock(UPA.x + Math.cos(t) * 20, UPA.y + 0.3, UPA.z + Math.sin(t) * 20, 1.6); } igloo(UPA.x + 7, UPA.z + 15, 3.4, 2.2);
    const kinds = ['crate', 'log', 'chest', 'ice', 'rifle', 'hat', 'shield', 'bomb', 'beam', 'helmet', 'shotgun'];
    nodes = lay(b, { x: UPA.x + 12.5, y: UPA.y, z: UPA.z + 3, a: 0, r: 0.5 }, 42, i => { const kind = kinds[(i - 1) % kinds.length], len = PIECES[kind](1).r; return { kind, gap: i < 3 ? 0.8 : 1.1 + r() * 1.1, rise: i === 1 ? 1.6 : 1.25 + r() * 0.6, turn: (len * 2 + 1.6) / 13.5 }; }, r);
    const e = nodes.at(-1), S = 17, a2 = e.a + 0.35, x = e.x - Math.sin(a2) * (e.r + 1 + 2.4), z = e.z - Math.cos(a2) * (e.r + 1 + 2.4), y = e.y + 1.4; giant(b, [[WR[1]]], S, V(x, y - 0.27 * S, z - 0.045 * S), qy(0), []); cylPrim(x, y - 0.12 * S, z, 2.35, 0.12 * S); nodes.push({ x, y, z, a: a2, r: 2, kind: 'crown' });
    C(UPA.x, UPA.y, UPA.z, 1.6, y - UPA.y + 4, 0x6b4a3a, { rt: 0.7, seg: 12 }); // the great trunk in the middle
  }); return { ...a, nodes, spawn: V(UPA.x + 3, UPA.y + 0.7, UPA.z + 12), base: UPA.y };
}
function buildParkour(w) {
  const { r, stars: s } = w; let nodes; const a = buildArena(PKA.y, b => {
    C(PKA.x, PKA.y - 1, PKA.z, 4, 1, 0x7a6347, { seg: 18 }); const kinds = ['ice', 'crate', 'log', 'chest', 'shield', ...(s > 1 ? ['beam', 'hat', 'rifle'] : []), ...(s > 2 ? ['bomb', 'helmet', 'beam'] : [])]; let bend = 0, last = '';
    nodes = lay(b, { x: PKA.x, y: PKA.y, z: PKA.z, a: 0, r: 3.8, cp: true }, 12 + s * 4, i => {
      const cp = i % 6 === 0; let kind = 'ice'; if (!cp) do kind = kinds[Math.floor(r() * kinds.length)]; while (kind === last); last = kind; let turn = (r() - 0.5) * 0.9; if (Math.abs(bend + turn) > 0.8) turn = -turn; bend += turn; const wall = s >= 3 && !cp && r() < 0.16 * (s - 2) && (kind = 'crate');
      return { kind, cp, size: cp ? 1.35 : 1.12 - s * 0.09, gap: 0.8 + s * 0.42 + r() * 0.5, rise: wall ? 2.6 : r() < 0.25 ? -0.8 : 0.3 + r() * (0.5 + s * 0.16), turn };
    }, r);
    for (const n of nodes) if (n.cp && n !== nodes[0]) gate(b, n, 0x3fa7d6); const e = nodes.at(-1), x = e.x - Math.sin(e.a) * (e.r + 4.4), z = e.z - Math.cos(e.a) * (e.r + 4.4); C(x, e.y - 1, z, 3.2, 1, 0x7a6347, { seg: 18 }); nodes.push({ x, y: e.y, z, a: e.a, r: 3, kind: 'finish' }); gate(b, nodes.at(-1), 0xf7b733);
  }); return { ...a, nodes, spawn: V(PKA.x, PKA.y + 0.7, PKA.z + 1.5) };
}
function buildTag() {
  const { x: X, y: Y, z: Z } = TAGA, S = 24, wd = 0x9a5f3c; const a = buildArena(Y, () => {
    B(X, Y - 0.75, Z, S * 2 + 2, 1.5, S * 2 + 2, 0x7a6347); for (const s of [-1, 1]) for (const [w, d, x, z] of [[1, S * 2 + 2, s * (S + 0.5), 0], [S * 2 + 2, 1, 0, s * (S + 0.5)]]) { B(X + x, Y + 3.5, Z + z, w, 7, d, 0x9a5f3c); B(X + x, Y + 17, Z + z, w, 21, d, 0, { vis: false }); }
    const trees = [[-12, -11], [11, -13], [13, 10], [-13, 12], [0, 0]]; for (const [x, z] of trees) { C(X + x, Y - 0.3, Z + z, 0.95, 11, 0x6b4a3a, { rt: 0.7, seg: 10 }); for (const [y, r] of [[3.4, 2.6], [7.2, 2.1]]) C(X + x, Y + y, Z + z, r, 0.28, wd, { seg: 12 }); C(X + x, Y + 10, Z + z, 3.2, 3.6, 0x5f6b38, { rt: 0.4, seg: 9 }); C(X + x, Y + 12.2, Z + z, 2.2, 3, 0x525e30, { rt: 0.2, seg: 9 }); }
    const bridge = (p, q, y) => { const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); B(X + (p[0] + q[0]) / 2, Y + y, Z + (p[1] + q[1]) / 2, 1.3, 0.18, l - 3.6, 0x8d6246, { ry: Math.atan2(dx, dz) }); }; for (let i = 0; i < 4; i++) bridge(trees[i], trees[4], 3.55); bridge(trees[0], trees[1], 7.35); bridge(trees[2], trees[3], 7.35);
    igloo(X - 18, Z, 3.6, 0); igloo(X + 18, Z - 1, 3.6, Math.PI); for (const [x, z, s] of [[0, -18, 2.4], [2.1, -18.4, 1.6], [1, 18, 2.4], [-1.2, 18.2, 1.6], [6, 3, 1.5], [-6, -4, 1.5], [-20, 19, 2], [20, -20, 2]]) B(X + x, Y + s / 2, Z + z, s, s, s, COLS[Math.abs(x | 0) % 4], { ry: x });
    for (const [x, z, r] of [[-6, 17, 1.8], [19, 17, 2.2], [-19, -18, 2.4], [7, -7, 1.4], [-7, 7, 1.3]]) rock(X + x, Y + 0.2, Z + z, r); B(X + 6.5, Y + 1.7, Z + 14, 2.6, 0.2, 8, 0x8d6246, { rx: -0.44 }); for (const [x, z] of [[-4, 12], [15, -5], [-16, -8]]) crystal(X + x, Y - 0.2, Z + z, 1, 3.4);
  }); return { ...a, spawn: V(X + 3, Y + 0.7, Z + 7), c: TAGA, size: S - 2 };
}

// Ways back to the lobby: both ends of the Tag arena, and beside the start of the climb and the parkour
const LEAVE = [['tag', V(TAGA.x + 11, TAGA.y, TAGA.z + 22.6), Math.PI], ['tag', V(TAGA.x - 9, TAGA.y, TAGA.z - 22.6), 0], ['up', V(UPA.x - 5, UPA.y, UPA.z + 16), Math.PI], ['parkour', V(PKA.x + 1.6, PKA.y, PKA.z + 2.9), Math.PI]];

/* ---------- running them ---------- */
export class Modes {
  constructor(c) { // c: { scene, P, bots, shop, snd, say, burst, teleport, setState, moveBot, poseBot, isXR, toLobby }
    Object.assign(this, c); this.now = null; this.t = 0; IT = itemModels(); WR = wearModels(); this.week = weekly(); const mat = surfaceMaterial({ flatShading: true });
    this.arenas = { up: buildUp(), parkour: buildParkour(this.week), tag: buildTag() }; for (const a of Object.values(this.arenas)) { a.mesh = new THREE.Mesh(a.b.build(), mat); a.mesh.visible = false; a.mesh.matrixAutoUpdate = false; this.scene.add(a.mesh); }
    const S = this.shop.save; S.up ||= 0; if (S.pk?.week !== this.week.week) S.pk = { week: this.week.week, best: 0 };
    const pm = (c1, c2) => new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: new THREE.Color(c1) }, b: { value: new THREE.Color(c2) } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t;uniform vec3 a,b;void main(){float r=length(u),g=atan(u.y,u.x),s=sin(g*3.+r*9.-t*3.)*.5+.5;vec3 c=mix(a,b,s*smoothstep(1.,.1,r));c+=pow(max(0.,1.-abs(r-.93)*9.),2.)*.7;gl_FragColor=vec4(c,smoothstep(1.,.96,r)*.93);}' });
    this.portals = [['tag', HUB.tag, Math.PI / 2, 'Tag', "Don't get caught", 0xb8321c, 0xffb347], ['up', HUB.up, -Math.PI / 2, 'Only Up', 'One long climb', 0x1c5fb8, 0x8fe3ff], ['parkour', HUB.parkour, 0, 'Start', 'Race the clock', 0x1f8a4c, 0xc8ff8f], ...LEAVE.map(([where, p, ry]) => ['leave', p, ry, 'Leave', 'Back to the lobby', 0x6a5a1c, 0xfff2b0, where])].map(([name, p, ry, title, sub, c1, c2, where = null]) => {
      const g = new THREE.Group(), m = pm(c1, c2); g.position.copy(p); g.rotation.y = ry; const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 40), m), ring = new THREE.Mesh(new Builder(L.metal).add(new THREE.TorusGeometry(1, 0.09, 10, 40), M(0, 0, 0, 1.27), 0xbf9440).add(new THREE.BoxGeometry(1, 1, 1), M(0, -1.26, 0, 1.9, 0.22, 0.7), 0x74442d, 0, 0, L.wood).build(), mat); disc.position.y = ring.position.y = 1.4; g.add(disc, ring); const s = this.panel(768, 256, 2.4, 0.8); s.m.position.set(0, 3.2, 0.05); g.add(s.m); this.scene.add(g); g.visible = !where; return { name, p, m, title, sub, s, g, where };
    });
    this.board = this.panel(900, 1000, 2.7, 3); this.board.m.position.copy(HUB.board); this.board.m.rotation.y = 0.35; this.scene.add(this.board.m); this.over = this.panel(1024, 220, 3.7, 0.8); this.over.m.position.set(0, HUB.y + 5.2, HUB.parkour.z + 17.2 - 9.82); this.scene.add(this.over.m);
    this.down = this.panel(1024, 300, 3, 0.88); this.down.m.position.set(HUB.spawn.x + 0.6, HUB.y + 3.1, HUB.spawn.z - 14 + 5.1); this.scene.add(this.down.m); this.draw();
  }
  panel(w, h, pw, ph) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { g: c.getContext('2d'), t, m: new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: t, fog: false, toneMapped: false, side: THREE.DoubleSide })) }; }
  draw() {
    const card = (p, w, h, a, b, bg, k = 0.44) => { const g = p.g; g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.fillStyle = '#ffd23c'; g.font = h * k + 'px ' + FONT; g.fillText(a, w / 2, h * 0.5, w - 40); g.fillStyle = '#fff'; g.font = h * 0.22 + 'px ' + FONT; g.fillText(b, w / 2, h * 0.82, w - 40); p.t.needsUpdate = true; }; const S = this.shop.save;
    for (const p of this.portals) card(p.s, 768, 256, p.title, p.name === 'up' && S.up ? 'Best ' + Math.floor(S.up) + ' m' : p.sub, '#33382a'); card(this.over, 1024, 220, 'Weekly Parkour', 'Come in and see this week\'s course', '#33382a'); card(this.down, 1024, 300, 'Battle Royale', 'Jump down the tunnel. The shop is there too', '#8a2a1c');
    const g = this.board.g, w = this.week, n = this.arenas.parkour.nodes.length - 1, star = (x, y, r, on) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = on ? '#ffc21f' : '#d3c7a8'; g.fill(); g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = on ? '#a86f00' : '#b5a888'; g.stroke(); };
    g.fillStyle = '#74442d'; g.fillRect(0, 0, 900, 1000); g.fillStyle = '#f5ecd4'; g.fillRect(28, 28, 844, 944); g.fillStyle = '#33382a'; g.fillRect(28, 28, 844, 150); g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '84px ' + FONT; g.fillText('Weekly Parkour', 450, 132); g.fillStyle = '#8a2a1c'; g.font = '80px ' + FONT; g.fillText(w.name, 450, 288, 800);
    for (let i = 0; i < 5; i++) star(166 + i * 142, 402, 64, i < w.stars); g.fillStyle = '#2a2018'; g.font = '62px ' + FONT; g.fillText('Difficulty ' + w.stars + ' of 5: ' + WORDS[w.stars], 450, 552, 800); g.font = '46px ' + FONT; const row = (y, a, b) => { g.textAlign = 'left'; g.fillStyle = '#6b5d47'; g.fillText(a, 80, y); g.textAlign = 'right'; g.fillStyle = '#2a2018'; g.fillText(b, 820, y); };
    row(650, 'Jumps', n); row(728, 'Prize', w.stars * 50 + ' coins'); row(806, 'Your best', S.pk.best ? fmt(S.pk.best) : 'Not finished yet'); g.fillStyle = '#33382a'; g.fillRect(28, 862, 844, 110); g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '46px ' + FONT; const d = daysLeft(); g.fillText('New course in ' + d + (d === 1 ? ' day' : ' days'), 450, 934); this.board.t.needsUpdate = true;
  }
  arm() { for (const [k, a] of Object.entries(this.arenas)) for (const p of a.prims) p.on = k === this.now || k === 'tag' && !!this.tagOn && this.boss(); }
  show(name) { this.now = name; for (const [k, a] of Object.entries(this.arenas)) a.mesh.visible = k === name; for (const p of this.portals) p.g.visible = !p.where || p.where === name; this.arm(); }
  isTitle() { return this.net.on && document.body.className.indexOf('playing') < 0; }
  leave() { if (this.now) { this.show(null); this.P.it = false; if (!this.net.on) { this.stopTag(); for (const b of this.bots) b.it = false; } this.draw(); } }
  enter(name, go) {
    if (name === 'leave') { this.snd('go'); return this.toLobby(); }
    if (name === 'tag' && !go && !this.tagOn) { if (this.wait > 0) return; this.wait = 1.5; if (!this.idle()) return this.say('MATCH STILL GOING', 'Tag opens when it is over', 2); return this.boss() ? this.startTag() : this.net.send({ t: 'tag' }); }
    this.show(name); this.setState(name); this.t = 0; this.done = 0; const A = this.arenas[name], home = 'Walk into the Leave portal to go back'; this.teleport(A.spawn); this.snd('go');
    if (name === 'tag') { if (this.tagOn) this.say('TAG', 'Run from the glowing monkeys. Leave portals are at both ends', 4); } else if (name === 'up') { this.high = 0; this.say('ONLY UP', 'Climb to the giant crown. ' + home, 6); } else { this.cp = A.nodes[0]; this.going = false; this.say(this.week.name.toUpperCase(), this.week.stars + (this.week.stars > 1 ? ' stars. ' : ' star. ') + home, 6); }
  }
  step(dt, all) {
    this.wait = (this.wait || 0) - dt; if (this.tagOn && this.boss()) this.tag(dt);
    for (const p of this.portals) { p.m.uniforms.t.value += dt; if ((p.where ? p.where === this.now : !this.now && all.hub) && this.P.p.distanceTo(t1.copy(p.p).setY(p.p.y + 1)) < 1.15) return this.enter(p.name); }
    if (!this.now) return; this.t += dt; const P = this.P, A = this.arenas[this.now], at = n => Math.hypot(P.p.x - n.x, P.p.z - n.z) < n.r + 0.6 && P.p.y > n.y && P.p.y < n.y + 2.6 && P.grounded;
    if (this.now === 'tag') { if (!this.boss()) this.left -= dt; if (P.p.y < A.c.y - 6) this.teleport(A.spawn); return; }
    if (this.done > 0) { this.done -= dt; if (Math.random() < dt * 14) this.burst(t1.copy(P.head).add(t2.set(Math.random() * 4 - 2, 2, Math.random() * 4 - 2)).clone(), 8, COLS[Math.random() * 3 | 0], 3); if (this.done <= 0) this.toLobby(); return; }
    if (this.now === 'up') {
      const h = Math.max(0, P.p.y - 0.4 - A.base); if (P.grounded) { this.high = Math.max(this.high, h); if (h > this.shop.save.up + 0.5) { this.shop.save.up = h; this.shop.store(); } } if (P.p.y < A.base - 9) this.teleport(A.spawn);
      if (at(A.nodes.at(-1))) { this.done = 7; this.shop.earn(200); this.snd('win'); this.say('YOU MADE IT TO THE TOP!', fmt(this.t) + '   +200 coins', 7); }
    } else {
      const N = A.nodes; if (!this.going) { this.t = 0; if (Math.hypot(P.p.x - N[0].x, P.p.z - N[0].z) > 3.9) this.going = true; }
      for (const n of N) if (n.cp && N.indexOf(n) > N.indexOf(this.cp) && at(n)) { this.cp = n; this.snd('get'); this.say('CHECKPOINT', '', 1.4); }
      if (P.p.y < this.cp.y - 7) { this.teleport(t1.set(this.cp.x, this.cp.y + 0.7, this.cp.z), this.cp.a); this.snd('deny'); }
      if (at(N.at(-1))) { const pk = this.shop.save.pk, first = !pk.best, best = first || this.t < pk.best; if (best) pk.best = this.t; this.shop.store(); if (first) this.shop.earn(this.week.stars * 50); this.done = 7; this.snd('win'); this.say('COURSE CLEAR!  ' + fmt(this.t), first ? '+' + this.week.stars * 50 + ' coins' : best ? 'New best time!' : 'Best: ' + fmt(pk.best), 7); }
    }
  }
  /* tag: whoever is caught joins the catchers; last one free wins. The host's device runs it, everybody hears the news */
  startTag() { if (!this.idle()) return; if (!this.tagOn) { this.tagOn = true; this.players = []; this.arm(); this.tell({ t: 'tag' }); this.round(); } }
  stopTag() { this.tagOn = false; for (const b of this.bots) if (b.tagged) this.botHome(b); this.players = []; this.arm(); }
  humans() { return [...(this.now === 'tag' ? [this.P] : []), ...this.bots.filter(b => b.net && b.where === 'tag')]; }
  round() {
    const A = this.arenas.tag, H = [...(this.now === 'tag' ? [this.P] : []), ...this.bots.filter(b => b.net && (b.where === 'tag' || b.where === 'lobby' && !this.players.length))], crew = this.bots.filter(b => !b.net).slice(0, Math.max(0, 8 - H.length)), all = this.players = [...H, ...crew]; this.left = 150; this.over_ = 0;
    crew.forEach((b, i) => { const a = i * 0.9 + 1; Object.assign(b, { alive: true, hp: 100, air: false, chute: false, grounded: false, target: null, think: 0, lean: 0.3, tagged: true, gun: -1, shield: null, bombs: 0 }); b.p.set(A.c.x + Math.cos(a) * 16, A.c.y + 0.8, A.c.z + Math.sin(a) * 16); b.v.set(0, 0, 0); b.goal.copy(b.p); }); for (const c of all) { c.it = false; c.itT = 0; } if (!all.length) return; const it = all[Math.floor(Math.random() * all.length)]; it.it = true; it.itT = -3; this.free = all.length - 1; this.tell({ t: 'round', it: this.slotOf(it) });
  }
  heard(m) {
    const P = this.P; if (m.t === 'tag') { if (this.now === null && !this.isTitle()) this.enter('tag', true); return; } if (this.now !== 'tag') return; const A = this.arenas.tag;
    if (m.t === 'round') { const it = this.who(m.it); this.tags = 0; this.left = 150; P.it = it === P; this.teleport(t1.copy(A.spawn).setX(A.spawn.x - (this.net.on ? this.net.slot % 4 : 0) * 1.1).clone()); this.say(it === P ? "YOU'RE IT!" : it.name.toUpperCase() + ' IS IT!', it === P ? 'Touch the others with your hands' : 'Run! Glowing monkeys can catch you. Leave portals are at both ends', 4); }
    if (m.t === 'got') { const a = this.who(m.a), v = this.who(m.v); this.snd('hit', a === P || v === P ? null : v.p); this.burst(v.p, 14, 0xff7a2a, 4); if (a === P) { this.tags++; this.shop.earn(10); this.say('GOT ' + v.name.toUpperCase() + '!', '+10 coins', 1.4); } if (v === P) { P.it = true; this.snd('ow'); this.say("YOU'RE IT!", 'Help catch the rest', 2.5); } }
    if (m.t === 'tagend') { const won = m.won.includes(this.slotOf(P)); if (won) this.shop.earn(60); this.snd(won ? 'win' : 'go'); this.say(won ? 'YOU SURVIVED!  +60 coins' : m.n ? m.n + ' GOT AWAY' : 'EVERYONE WAS CAUGHT', 'Next round in a moment', 5); }
  }
  setIt(on) { if (this.now === 'tag') this.P.it = on; }
  tag(dt) {
    const A = this.arenas.tag, H = this.humans(); if (!H.length) { if ((this.empty = (this.empty || 0) + dt) > 2) this.stopTag(); return; } this.empty = 0;
    this.players = this.players.filter(c => c.tagged || H.includes(c)); for (const h of H) if (!this.players.includes(h)) { h.it = false; h.itT = 0; this.players.push(h); } const all = this.players;
    if (this.over_ > 0) { this.over_ -= dt; if (this.over_ <= 0) return this.round(); } else {
      this.left -= dt; for (const c of all) if (c.it) c.itT += dt; const free = all.filter(c => !c.it); if (free.length === all.length) { const c = all[Math.floor(Math.random() * all.length)]; c.it = true; c.itT = 0; this.tell({ t: 'got', a: -1, v: this.slotOf(c) }); }
      for (const a of all) if (a.it && a.itT > 0.8) for (const b of free) { if (b.it) continue; const near = a.bot ? a.p.distanceTo(b.p) < 0.95 : a.hands.some(h => h.p.distanceTo(b.p) < 0.52 || h.p.distanceTo(b.head) < 0.4) || a.p.distanceTo(b.p) < 1; if (!near) continue; b.it = true; b.itT = 0; this.tell({ t: 'got', a: this.slotOf(a), v: this.slotOf(b) }); }
      const rest = all.filter(c => !c.it); this.free = rest.length; if (!rest.length || this.left <= 0) { const won = rest.length ? rest : free.length === 1 ? free : []; this.tell({ t: 'tagend', won: won.map(c => this.slotOf(c)), n: rest.length }); this.over_ = 6; }
    }
    for (const b of this.bots.filter(b => b.tagged)) {
      b.think -= dt; const foes = all.filter(c => c.it !== b.it); if (b.think <= 0) { b.think = 0.35 + Math.random() * 0.3; if (b.last.distanceTo(b.p) < 0.5) b.stuck++; else b.stuck = 0; b.last.copy(b.p);
        const rand = () => t1.set(A.c.x + (Math.random() * 2 - 1) * A.size, 0, A.c.z + (Math.random() * 2 - 1) * A.size); if (b.stuck > 3) { b.goal.copy(rand()); b.stuck = 0; b.think = 1.4; } else if (b.it) { let d = 1e9; for (const f of foes) { const e = f.p.distanceTo(b.p) + Math.abs(f.p.y - b.p.y) * 2; if (e < d) { d = e; b.goal.copy(f.p); } } } else { let best = -1e9; for (let i = 0; i < 9; i++) { const g = rand().clone(); let d = 60; for (const f of foes) d = Math.min(d, Math.hypot(g.x - f.p.x, g.z - f.p.z), 1.6 * Math.hypot((g.x + b.p.x) / 2 - f.p.x, (g.z + b.p.z) / 2 - f.p.z)); d -= 0.25 * Math.hypot(g.x - b.p.x, g.z - b.p.z); if (d > best) { best = d; b.goal.copy(g); } } } }
      const dx = b.goal.x - b.p.x, dz = b.goal.z - b.p.z, d = Math.hypot(dx, dz) || 1, go = d > 0.5 && !(b.it && b.itT < 0) ? 1 : 0; if (b.grounded && Math.random() < dt * (b.it ? 0.35 : 0.5)) b.v.y = 5.6; b.pitch = 0; this.moveBot(b, dx / d * go, dz / d * go, b.it ? 6.4 : 5.9, go ? Math.atan2(-dx, -dz) : b.yaw, dt, true); this.poseBot(b, dt);
    }
  }
  info() { // three short lines for the wrist and corner display
    const P = this.P; if (this.now === 'tag') return [(this.free || 0) + ' free', P.it ? "You're it: catch them" : 'Run from the glowing ones', fmt(Math.max(0, this.left))]; if (this.now === 'up') return [Math.floor(Math.max(0, P.p.y - 0.4 - this.arenas.up.base)) + ' m', 'Best ' + Math.floor(this.shop.save.up) + ' m of ' + Math.floor(this.arenas.up.nodes.at(-1).y - this.arenas.up.base), fmt(this.t)];
    if (this.now === 'parkour') return [fmt(this.t), 'Best ' + (this.shop.save.pk.best ? fmt(this.shop.save.pk.best) : 'none yet'), 'Step ' + this.near() + ' of ' + (this.arenas.parkour.nodes.length - 1)]; return null;
  }
  near() { const P = this.P; let k = 0; this.arenas.parkour.nodes.forEach((n, i) => { if (Math.hypot(P.p.x - n.x, P.p.z - n.z) < n.r + 1) k = i; }); return k; }
}
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + '.' + Math.floor(s * 10 % 10), t1 = V(), t2 = V();
