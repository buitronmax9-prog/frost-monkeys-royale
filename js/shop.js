// The airship shop: take an item out of its slot, put it in the taped square, read the screen, press buy.
import * as THREE from './three.module.min.js';
import { V, SHOP, SHIP, sdf } from './world.js';
import { WEAR } from './models.js';
const FONT = '"Lilita One", "Arial Black", sans-serif', KEY = 'fm-save', CENTRE = 0.13;
function camo() { // woodland camouflage tape: layered blobs of tileable noise
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), cols = [[143, 154, 98], [183, 186, 138], [122, 104, 72], [74, 91, 46]];
  const field = (cells, sd) => { const r = (i, j) => { const v = Math.sin(((i + cells) % cells) * 127.1 + ((j + cells) % cells) * 311.7 + sd * 74.7) * 43758.5; return v - Math.floor(v); }, e = t => t * t * (3 - 2 * t); return (x, y) => { x *= cells / n; y *= cells / n; const i = Math.floor(x), j = Math.floor(y), u = e(x - i), v = e(y - j); return (r(i, j) * (1 - u) + r(i + 1, j) * u) * (1 - v) + (r(i, j + 1) * (1 - u) + r(i + 1, j + 1) * u) * v; }; };
  const F = [1, 2, 3].map(k => [field(5, k), field(11, k + 9), field(26, k + 20)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let q = 0; F.forEach((f, k) => { if (f[0](x, y) * 0.55 + f[1](x, y) * 0.32 + f[2](x, y) * 0.13 > [0.55, 0.57, 0.55][k]) q = k + 1; }); const w = 0.9 + 0.1 * ((x + y) % 4 < 2); im.data.set([cols[q][0] * w, cols[q][1] * w, cols[q][2] * w, 255], (y * n + x) * 4); }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
export class Shop {
  constructor({ scene, renderer, meshes, snd, buzz }) {
    Object.assign(this, { scene, snd, buzz, status: '', statusT: 0, sig: '', press: 0 });
    this.save = { coins: 300, owned: [0], hat: 0, face: -1, arm: 1.6 }; try { Object.assign(this.save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* storage unavailable */ }
    this.items = WEAR.slice(1).map((w, i) => { const home = SHOP.slots[i].clone(); return { k: i + 1, home, p: home.clone(), q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2), hand: -1, box: false, v: null, t: 0 }; });
    this.icons = this.takePictures(renderer, meshes);
    const panel = (w, h, pw, ph) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: t, fog: false, toneMapped: false })); m.rotation.y = -Math.PI / 2; scene.add(m); return { g: c.getContext('2d'), t, m }; };
    this.screen = panel(720, 520, 0.72, 0.52); this.screen.m.position.copy(SHOP.screen).x -= 0.03; this.screen.m.rotation.set(0, -Math.PI / 2 - 0.12, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.58, 0.035), new THREE.MeshLambertMaterial({ color: 0x23282f })); back.position.copy(SHOP.screen).x -= 0.008; back.rotation.copy(this.screen.m.rotation); scene.add(back);
    this.labels = SHOP.rows.map(p => { const l = panel(1536, 64, 3.84, 0.16); l.m.position.copy(p); return l; }); this.sign = panel(1024, 180, 2.4, 0.42); this.sign.m.position.set(SHIP.x + 3.86, SHIP.y + 1.88, SHIP.z - 3.42);
    const tape = new THREE.MeshLambertMaterial({ map: camo() }); // the taped square on the desk
    for (const [x, z, a, b, r] of [[0, -0.27, 0.64, 0.085, 0.02], [0, 0.27, 0.62, 0.085, -0.015], [-0.27, 0, 0.085, 0.63, 0.02], [0.27, 0, 0.085, 0.64, -0.02]]) { const g = new THREE.BoxGeometry(a, 0.006, b), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, (p.getX(i) + x) * 2.6, (p.getZ(i) + z) * 2.6); const m = new THREE.Mesh(g, tape); m.position.set(SHOP.box.x + x, SHOP.box.y + (a < b ? 0.003 : 0), SHOP.box.z + z); m.rotation.y = r; scene.add(m); }
    this.button = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.05, 24), new THREE.MeshLambertMaterial({ color: 0x1fa04c, emissive: 0x0a3a1a })); this.button.position.copy(SHOP.buy).y += 0.02; scene.add(this.button); this.redraw();
  }
  takePictures(renderer, meshes) { // photograph each item once, for the screen
    const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 10), size = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(); s.background = new THREE.Color(0x24344d); s.add(new THREE.HemisphereLight(0xffffff, 0x8090a8, 2.6)); const d = new THREE.DirectionalLight(0xfff0dd, 3); d.position.set(-1, 2, -2); s.add(d);
    renderer.setPixelRatio(1); renderer.setSize(256, 256, false);
    const out = meshes.map(src => { const m = new THREE.InstancedMesh(src.geometry, src.material, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(0xe8503a)); s.add(m); src.geometry.computeBoundingSphere(); const b = src.geometry.boundingSphere; cam.position.copy(b.center).add(V(-0.45, 0.42, -1).normalize().multiplyScalar(b.radius * 4.1)); cam.lookAt(b.center); renderer.render(s, cam); const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(renderer.domElement, 0, 0, 256, 256); s.remove(m); return c; });
    renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y); return out;
  }
  store() { try { localStorage.setItem(KEY, JSON.stringify(this.save)); } catch { /* storage unavailable */ } }
  earn(n) { this.save.coins += n; this.store(); this.redraw(); }
  owns(k) { return this.save.owned.includes(k); }
  get boxed() { return this.items.find(i => i.box); }
  heldBy(h) { return this.items.find(i => i.hand === h); }
  centre(i) { return V(i.p.x, i.p.y + CENTRE, i.p.z); }
  goHome(i) { i.hand = -1; i.box = false; i.v = null; i.p.copy(i.home); i.q.setFromAxisAngle(V(0, 1, 0), Math.PI / 2); }
  reset() { this.items.forEach(i => this.goHome(i)); this.redraw(); }
  grab(h, at, reach = 0.45) { let b = null, d = reach; for (const i of this.items) if (i.hand < 0) { const e = this.centre(i).distanceTo(at); if (e < d) { d = e; b = i; } } if (!b) return false; b.hand = h; b.box = false; b.v = null; this.status = ''; this.snd('tap', null, 1.4); this.buzz(h, 0.5, 50); this.redraw(); return true; }
  release(h, vel) {
    const i = this.heldBy(h); if (!i) return; i.hand = -1; const b = SHOP.box;
    if (Math.abs(i.p.x - b.x) < 0.36 && Math.abs(i.p.z - b.z) < 0.36 && i.p.y > b.y - 0.25 && i.p.y < b.y + 0.55) { const old = this.boxed; if (old) this.goHome(old); this.place(i); } else { i.v = vel ? vel.clone().clampLength(0, 5) : V(); i.t = 0; }
  }
  place(i) { i.hand = -1; i.box = true; i.v = null; i.p.copy(SHOP.box); i.q.setFromAxisAngle(V(0, 1, 0), Math.PI / 2); this.status = ''; this.snd('get'); this.redraw(); }
  buy() { // the only place coins are spent
    if (this.press > 0) return; this.press = 0.5; const i = this.boxed, s = this.save; const say = (t, c, k) => { this.status = t; this.color = c; this.statusT = 3; this.snd(k); this.redraw(); };
    if (!i) return say('Put an item in the taped square first', '#ffd23c', 'dry'); const w = WEAR[i.k];
    if (this.owns(i.k)) { const on = s[w.slot] === i.k; s[w.slot] = on ? w.slot === 'hat' ? 0 : -1 : i.k; this.store(); return say(on ? 'Taken off' : 'You are wearing it', '#7ef0a0', 'load'); }
    if (s.coins < w.price) return say('Not enough coins! You need ' + (w.price - s.coins) + ' more', '#ff7a66', 'deny');
    s.coins -= w.price; s.owned.push(i.k); s[w.slot] = i.k; this.store(); say('Sold! You are wearing it', '#7ef0a0', 'win'); this.bought = i;
  }
  step(dt, hands) {
    this.press -= dt; this.button.position.y = SHOP.buy.y + (this.press > 0.3 ? 0.002 : 0.02); if (this.statusT > 0 && (this.statusT -= dt) <= 0) { this.status = ''; this.redraw(); }
    for (const i of this.items) {
      if (i.hand >= 0) { const h = hands[i.hand]; i.q.copy(h.q); i.p.set(0, -CENTRE, -0.1).applyQuaternion(h.q).add(h.p); }
      else if (i.v) { i.t += dt; i.v.y -= 9.8 * dt; const n = i.p.clone().addScaledVector(i.v, dt); if (sdf(n.x, n.y + 0.08, n.z) < 0.08) i.v.set(i.v.x * 0.3, Math.max(0, -i.v.y * 0.25), i.v.z * 0.3); else i.p.copy(n); if (i.t > 2.5) this.goHome(i); } // dropped things go back on the shelf
    }
  }
  redraw() {
    const s = this.save, { g, t } = this.screen, i = this.boxed; g.fillStyle = '#111c2e'; g.fillRect(0, 0, 720, 520); g.fillStyle = '#24344d'; g.fillRect(0, 0, 720, 84); g.textAlign = 'left'; g.font = '44px ' + FONT; g.fillStyle = '#fff'; g.fillText('Checkout', 28, 58); g.textAlign = 'right'; g.fillStyle = '#ffd23c'; g.fillText(s.coins + ' coins', 692, 58);
    if (i) { const w = WEAR[i.k], own = this.owns(i.k); g.drawImage(this.icons[i.k], 28, 108, 280, 280); g.textAlign = 'left'; g.fillStyle = '#fff'; let px = 52; do g.font = px-- + 'px ' + FONT; while (g.measureText(w.name).width > 360); g.fillText(w.name, 334, 176); g.fillStyle = own ? '#7ef0a0' : s.coins >= w.price ? '#ffd23c' : '#ff7a66'; g.font = '62px ' + FONT; g.fillText(own ? 'Owned' : w.price + ' coins', 334, 262); g.fillStyle = '#c4d2e6'; g.font = '32px ' + FONT; g.fillText(own ? s[w.slot] === i.k ? 'Button: take off' : 'Button: wear it' : 'Green button: buy', 334, 330); }
    else { g.textAlign = 'center'; g.fillStyle = '#c4d2e6'; g.font = '42px ' + FONT; g.fillText('Grab something from a slot', 360, 230); g.fillText('and set it in the taped square', 360, 290); }
    if (this.status) { g.fillStyle = this.color; g.fillRect(0, 416, 720, 104); g.fillStyle = '#111c2e'; g.textAlign = 'center'; let px = 42; do g.font = px-- + 'px ' + FONT; while (g.measureText(this.status).width > 680); g.fillText(this.status, 360, 482); } t.needsUpdate = true;
    this.labels.forEach((l, r) => { const c = l.g; c.fillStyle = '#efe3c4'; c.fillRect(0, 0, 1536, 64); for (let j = 0; j < 4; j++) { const k = r * 4 + j + 1, w = WEAR[k], x = j * 384 + 192; c.textAlign = 'center'; c.fillStyle = '#2a2018'; c.font = '33px ' + FONT; c.fillText(w.name + (this.owns(k) ? '  Owned' : '  ' + w.price), x, 43, 360); } l.t.needsUpdate = true; });
    const n = this.sign.g; n.fillStyle = '#24344d'; n.fillRect(0, 0, 1024, 180); n.fillStyle = '#ffd23c'; n.textAlign = 'center'; n.font = '110px ' + FONT; n.fillText('Monkey Shop', 512, 128); this.sign.t.needsUpdate = true;
  }
}
