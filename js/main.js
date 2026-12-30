// Frost Monkeys Royale: game loop, movement (VR arms + flat screen), weapons, bots, storm, UI.
import * as THREE from './three.module.min.js';
import { V, clamp, lerp, smooth, buildWorld, mapImage, heightAt, inSea, icy, sdf, normal, pushOut, sweep, SHIP, SITES, FURS, buckets, BUTTON, SHOP, HUB, chestSpots } from './world.js';
import { Troop, torsoMatrix, VEST, GUNS, WEAR, wearModels, BOMB, SHIELD, BANANA, CHEST_K, LID, CHEST, BOOM, SHIELD_HP, SHIELD_BOX, itemModels, chuteModel } from './models.js';
import { surfaceMaterial, loadSurfaces } from './surface.js';
import { Shop } from './shop.js';
import { Modes } from './modes.js';
import { Helis } from './heli.js';

const $ = id => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const UPV = V(0, 1, 0), BOTS = 15, TOTAL = BOTS + 1;
const nameOf = k => k < 3 ? GUNS[k].name : k === BOMB ? 'Frost Bomb' : 'Riot Shield', hold = k => k <= SHIELD;
await loadSurfaces();

/* ---------- renderer ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
$('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(78, 1, 0.05, 2000), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
const resize = () => { if (renderer.xr.isPresenting) return; renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
const world = buildWorld(scene), near4 = new Troop(scene, 6), far12 = new Troop(scene, TOTAL, 2.05), MIRROR = new THREE.Matrix4().makeScale(1, 1, -1).setPosition(0, 0, 2 * (SHIP.z + 10));

const inst = (geo, mat, n, dyn = true) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; if (dyn) m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; scene.add(m); return m; };
const matI = surfaceMaterial(), itemMesh = itemModels().map(g => inst(g, matI, 90)), wearMesh = wearModels().map(g => inst(g, matI, TOTAL + 3)); for (const m of [...itemMesh, ...wearMesh]) for (let i = 0; i < m.instanceMatrix.count; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
const chuteMesh = inst(chuteModel(), surfaceMaterial({ side: THREE.DoubleSide }), TOTAL); for (let i = 0; i < TOTAL; i++) chuteMesh.setColorAt(i, new THREE.Color(1, 1, 1));
const ringGeo = new THREE.RingGeometry(0.36, 0.5, 24); ringGeo.rotateX(-Math.PI / 2);
const ringMesh = inst(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }), 160);
const shadeGeo = new THREE.CircleGeometry(1, 20); shadeGeo.rotateX(-Math.PI / 2); const shadeMesh = inst(shadeGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float a=1.-length(u);gl_FragColor=vec4(.05,.08,.18,.5*a*a*(3.-2.*a));}' }), TOTAL + 1);
const RINGC = [...GUNS.map(g => g.color), BOOM.color, '#9fc4e8', '#ffd23c'].map(c => new THREE.Color(c)); for (let i = 0; i < 160; i++) ringMesh.setColorAt(i, RINGC[0]);
const ballMesh = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x7fb8e8, emissiveIntensity: 0.6 }), 240);
const bitMesh = inst(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ emissive: 0x334455 }), 320); for (let i = 0; i < 320; i++) bitMesh.setColorAt(i, RINGC[0]);
const iceGeo = new THREE.BoxGeometry(1.05, 1.45, 1.05); iceGeo.translate(0, -0.35, 0);
const iceMesh = inst(iceGeo, new THREE.MeshLambertMaterial({ color: 0x9fe3ff, emissive: 0x2a6f9a, transparent: true, opacity: 0.45 }), TOTAL);

const NOISE = 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
const storm = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 150, 96, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, r: { value: 200 } },
  vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: NOISE + `varying vec3 p;uniform float t,r;void main(){vec2 a=p.xz*max(r,8.)*.05;float y=p.y*.045;float n=ns(a+vec2(y+t*.8,t*.3-y))*.6+ns(a*3.1+vec2(t*1.5-y*2.,y*2.+t))*.4;
    float f=smoothstep(75.,-20.,p.y);gl_FragColor=vec4(mix(vec3(.42,.62,.90),vec3(.95,.98,1.),n),(.22+.5*n)*f);}` }));
storm.position.y = 60; storm.renderOrder = 3; storm.frustumCulled = false; scene.add(storm);
const SN = 1100, sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: SN * 3 }, () => Math.random() * 36), 3));
const snow = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { o: { value: V() }, w: { value: V() }, s: { value: 1 } },
  vertexShader: 'uniform vec3 o,w;uniform float s;varying float a;void main(){vec3 q=mod(position+w-o,36.)-18.+o;vec4 m=viewMatrix*vec4(q,1.);a=smoothstep(18.,9.,length(q-o));gl_Position=projectionMatrix*m;gl_PointSize=clamp(s*34./max(.6,-m.z),1.,14.);}',
  fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,a*smoothstep(.5,.15,d)*.85);}' })); snow.frustumCulled = false; scene.add(snow);

/* ---------- sound (all synthesised) ---------- */
let ac, noiseBuf, windGain;
function audioOn() {
  if (ac) { ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A();
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6; windGain = ac.createGain(); windGain.gain.value = 0; s.connect(f).connect(windGain).connect(ac.destination); s.start();
}
function snd(kind, pos, vol = 1) {
  if (!ac) return; const d = pos ? pos.distanceTo(P.head) : 0; vol *= clamp(1 - d / 85, 0, 1) ** 2 * 0.5; if (vol < 0.01) return;
  const t = ac.currentTime, g = ac.createGain(); let out = g;
  if (pos && ac.createStereoPanner) { const p = ac.createStereoPanner(), r = V(1, 0, 0).applyQuaternion(P.hq); p.pan.value = clamp(r.dot(V().subVectors(pos, P.head).normalize()) * Math.min(1, d / 3), -0.8, 0.8); g.connect(p); out = p; } out.connect(ac.destination);
  const env = (v, l) => { g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + l); };
  const nz = (f, l, type = 'lowpass') => { const s = ac.createBufferSource(); s.buffer = noiseBuf; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; s.connect(b).connect(g); s.start(t, Math.random() * 0.5, l); };
  const tn = (a, b, l, type = 'sine', at = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, t + at); o.frequency.exponentialRampToValueAtTime(b, t + at + l); o.connect(g); o.start(t + at); o.stop(t + at + l); };
  ({ gun0: () => { env(0.9, 0.12); nz(2300, 0.12); tn(330, 80, 0.08, 'triangle'); }, gunX: () => {}, gun1: () => { env(1.3, 0.34); nz(1300, 0.34); tn(210, 50, 0.2); }, gun2: () => { env(1.2, 0.5); nz(4200, 0.2); tn(1300, 90, 0.35, 'sawtooth'); },
    deny: () => { env(0.8, 0.45); tn(220, 200, 0.16, 'square'); tn(165, 150, 0.22, 'square', 0.18); }, clang: () => { env(0.8, 0.25); nz(3800, 0.05); tn(920, 860, 0.22, 'triangle'); }, chop: () => { env(0.55, 0.09); nz(240, 0.09); tn(75, 45, 0.07); }, chest: () => { env(0.7, 0.45); nz(500, 0.3); tn(180, 420, 0.3, 'triangle'); }, tap: () => { env(0.5, 0.07); nz(800, 0.07); tn(150, 70, 0.06); }, splat: () => { env(0.5, 0.12); nz(1700, 0.12); }, hit: () => { env(0.7, 0.12); tn(1250, 1500, 0.1); }, ow: () => { env(0.8, 0.2); nz(900, 0.12); tn(300, 120, 0.2, 'square'); },
    boom: () => { env(1.6, 0.6); nz(700, 0.6); tn(110, 35, 0.5); }, get: () => { env(0.5, 0.3); tn(520, 540, 0.09); tn(790, 800, 0.18, 'sine', 0.09); }, freeze: () => { env(0.9, 0.7); nz(5200, 0.3, 'highpass'); for (let i = 0; i < 4; i++) tn(1900 - i * 230, 900, 0.12, 'triangle', i * 0.08); },
    beep: () => { env(0.6, 0.2); tn(660, 660, 0.2); }, go: () => { env(0.8, 0.7); tn(523, 523, 0.2, 'triangle'); tn(784, 784, 0.5, 'triangle', 0.18); }, chute: () => { env(0.8, 0.35); nz(1100, 0.35); }, shut: () => { env(0.4, 0.15); nz(700, 0.15); }, dry: () => { env(0.3, 0.05); nz(3000, 0.05); }, load: () => { env(0.5, 0.18); tn(300, 420, 0.06, 'square'); tn(500, 640, 0.06, 'square', 0.1); },
    win: () => { env(0.9, 1.6); [523, 659, 784, 1047].forEach((f, i) => tn(f, f, 0.35, 'triangle', i * 0.17)); } })[kind]?.();
}

/* ---------- characters ---------- */
const NAMES = ['Bongo', 'Mango', 'Chimpy', 'Sir Fuzz', 'Noodle', 'Tango', 'Peanut', 'Biscuit', 'Waffles', 'Coco', 'Turbo', 'Pickle', 'Jungle Jim', 'Snoozy', 'Pogo'];
const CLOTH = [0xe8503a, 0xf7b733, 0x3fa7d6, 0x37c978, 0xa46bff, 0xff7fb0];
const newHand = () => ({ p: V(), q: new THREE.Quaternion() });
function makeChar(i, name) { return { i, name, bot: i > 0, p: V(), v: V(), head: V(), hq: new THREE.Quaternion(), yaw: 0, pitch: 0, lean: 0.2, leg: 0, hp: 100, wearing: [0, -1], alive: true, chute: false, air: false, grounded: false, hands: [newHand(), newHand()], cloth: CLOTH[i % CLOTH.length], frozen: 0, kills: 0 }; }
const P = makeChar(0, 'You'); Object.assign(P, { color: FURS[0], guns: [null, null], vest: VEST.map(() => null), T: new THREE.Matrix4(), heli: null, act: 1, cd: [0, 0], load: [0, 0], recoil: [0, 0], airT: 0, place: 0, grip: false, shake: 0, hurt: 0, hitT: 0 });
const bots = NAMES.slice(0, BOTS).map((n, i) => Object.assign(makeChar(i + 1, n), { gun: -1, goal: V(), shield: null, bombs: 0, think: 0, target: null, cd: 0, see: 0, stuck: 0, last: V(), strafe: 1, ammo: 0, ph: Math.random() * 6 }));
const chars = [P, ...bots]; bots.forEach((b, i) => { b.color = FURS[(i + 1) % FURS.length]; });
function paintMe(c) { P.color = c; try { localStorage.setItem('fm-fur', c); } catch { /* storage unavailable */ } }
{ let c = FURS[0]; try { c = +localStorage.getItem('fm-fur') || c; } catch { /* storage unavailable */ } paintMe(c); }

const shop = new Shop({ scene, renderer, meshes: wearMesh, snd, buzz: (...a) => buzz(...a) });
bots.forEach((b, i) => { b.wearing = [i % 3 ? i % 7 : 0, i % 5 === 2 ? 7 : i % 5 === 4 ? 8 : -1]; });
const chests = chestSpots.map(c => ({ ...c, open: false, lid: 0, btn: CHEST.button.clone().applyAxisAngle(UPV, c.a).add(c.p) }));
let state = 'title', stateT = 0, time = 0, items = [], shots = [], bits = [], zone = {}, msg = { text: '', sub: '', t: 0 }, feed = [], place = 0, doorT = 0;
const say = (text, sub = '', t = 3) => { msg = { text, sub, t }; drawMsg(); };
const alive = () => chars.reduce((n, c) => n + c.alive, 0), wq = new THREE.Quaternion(), eu = new THREE.Euler(), t1 = V(), t2 = V(), t3 = V(), nv = V();
const inHub = p => p.y > HUB.y - 5.3 && p.y < HUB.y + 14 && Math.abs(p.x - SHIP.x) < 10 && Math.abs(p.z - SHIP.z) < 25, indoors = p => inHub(p) || inCabin(p), arcade = () => state === 'tag' || state === 'up' || state === 'parkour';
const inCabin = p => Math.abs(p.x - SHIP.x) < 5 && Math.abs(p.z - SHIP.z) < 10.1 && p.y > SHIP.y - 1 && p.y < SHIP.y + 5;

/* ---------- match flow ---------- */
const PHASES = [[55, 35, 118, 2], [35, 30, 68, 3], [28, 25, 34, 5], [22, 20, 14, 8], [18, 20, 0.5, 12]]; // wait, shrink, radius, damage/s
function nextZone() { const [, , r] = PHASES[zone.ph], a = Math.random() * 6.283, d = Math.random() * Math.max(0, Math.min(zone.r - r, 75)); zone.nx = zone.x + Math.cos(a) * d; zone.nz = zone.z + Math.sin(a) * d; const k = Math.hypot(zone.nx, zone.nz); if (k > 105) { zone.nx *= 105 / k; zone.nz *= 105 / k; } zone.nr = r; }
function toLobby() {
  modes.leave(); helis.reset(); P.vest = VEST.map(() => null); P.alive = true;
  state = 'lobby'; stateT = 0; shots = []; items = []; feed = [];
  zone = { x: 0, z: 0, r: 215, ph: 0, t: PHASES[0][0], shrink: false, ox: 0, oz: 0, or: 215 }; nextZone();
  for (const c of chests) { c.open = false; c.lid = 0; } shop.reset();
  world.floorPrim.on = world.doorPrim.on = world.floor.visible = world.door.visible = true;
  for (const c of chars) Object.assign(c, { hp: 100, alive: true, chute: false, air: false, frozen: 0, kills: 0, grounded: false, shut: 0 });
  bots.forEach((b, i) => { b.up = i % 5 < 2; if (b.up) b.p.set(SHIP.x + (i % 2 ? 1 : -1) * rnd(2.6, 5.5), HUB.y + 0.6, SHIP.z - 8 + i * 1.2); else inCabinSpot(b); b.v.set(0, 0, 0); b.gun = -1; b.shield = null; b.bombs = 0; b.want = null; b.target = null; b.yaw = rnd(-3, 3); b.jump = 0; b.goal.copy(b.p); b.think = rnd(0, 3); });
  P.guns = [null, null]; P.load = [0, 0]; P.v.set(0, 0, 0); P.grip = false; place = 0; spawnP();
  say('WELCOME TO THE LOBBY', renderer.xr.isPresenting ? 'Walk into a portal, or drop down the tunnel. Left stick up or down sets arm length' : 'Walk into a portal, or drop down the tunnel for Battle Royale', 6);
}
const inCabinSpot = b => b.p.set(SHIP.x + (b.i % 2 ? 1 : -1) * rnd(0.6, 2.5), SHIP.y + 0.6, SHIP.z - 7.5 + b.i * 0.8);
function teleport(p, yaw = 0) { P.p.copy(p); P.v.set(0, 0, 0); P.airT = 0; look.yaw = yaw; look.pitch = 0; xr.fresh = true; xr.face = yaw; for (const h of P.hands) h.touch = false; }
function spawnP() { teleport(HUB.spawn); }
function pressStart() { if (state !== 'lobby') return; shop.reset(); for (const b of bots) if (b.up || b.p.y > SHIP.y + 4) { b.up = false; inCabinSpot(b); b.v.set(0, 0, 0); } state = 'count'; stateT = 0; doorT = 5; snd('beep'); }
function openDoor() { state = 'play'; stateT = 0; world.door.visible = world.doorPrim.on = false; snd('go'); say('JUMP!', renderer.xr.isPresenting ? 'Leap out the back door. Hold GRIP to open your parachute, let go to close it' : touch ? 'Run out the door. Hold CHUTE to open your parachute' : 'Run out the door. Hold SHIFT to open your parachute, let go to close it', 6); bots.forEach(b => { b.jump = rnd(0.4, 11); const s = pick(SITES), a = Math.random() * 6.28, d = rnd(3, 22); b.drop = V(s.x + Math.cos(a) * d, 0, s.z + Math.sin(a) * d); }); }
function hurt(c, dmg, by, storm_) {
  if (!c.alive || state !== 'play') return; c.hp -= dmg;
  if (c === P) { P.hurt = 1; if (!storm_) { snd('ow'); buzz(0, 0.7, 90); buzz(1, 0.7, 90); } } else if (by === P) { P.hitT = 0.18; snd('hit'); }
  if (c.hp <= 0) freeze(c, by, storm_);
}
function freeze(c, by, storm_) {
  const n = alive(); c.alive = false; c.hp = 0; c.frozen = 14; c.chute = false; snd('freeze', c.p); burst(c.p, 22, 0x9fe3ff, 5); if (by && by !== c) { by.kills++; if (by === P) shop.earn(50); }
  feed.unshift({ s: storm_ ? c.name + ' was lost in the blizzard' : (by && by !== c ? by.name + ' froze ' + c.name : c.name + ' froze'), t: 6 }); feed.length = Math.min(feed.length, 4);
  const drop = k => items.push({ k, p: c.p.clone(), v: V(rnd(-2, 2), 3, rnd(-2, 2)), a: 0 });
  if (c.bot) { if (c.gun >= 0) drop(c.gun); if (c.shield) drop(SHIELD); if (c.bombs) drop(BOMB); drop(BANANA); if (by === P) say('FROZE ' + c.name.toUpperCase(), '+50 coins. ' + (n - 1) + ' monkeys left', 2); }
  if (c === P) { if (P.heli) helis.exit(); P.vest.forEach((g, i) => { if (g) { drop(g.k); P.vest[i] = null; } }); place = n; state = 'end'; stateT = 0; const c_ = (TOTAL - n) * 10; shop.earn(c_); say('YOU FROZE!  #' + n + ' of ' + TOTAL, '+' + c_ + ' coins. Heading back to the airship...', 7); }
  else if (n === 2 && P.alive) { place = 1; state = 'end'; stateT = -3; snd('win'); shop.earn(300); say('#1  TOP BANANA!', 'Last monkey standing! +300 coins', 9); }
}

/* ---------- vest: guns on the hips, bombs across the front, shield on the back ---------- */
const vestAt = (i, out) => out.copy(VEST[i].at).applyMatrix4(P.T), kindOf = k => k < 3 ? 'gun' : k === BOMB ? 'bomb' : 'shield', freeSlot = k => VEST.findIndex((v, i) => v.takes === kindOf(k) && !P.vest[i]);
function slotNear(p, ok) { let b = -1, bd = 1; VEST.forEach((v, i) => { if (!ok(v, P.vest[i])) return; const d = vestAt(i, t1).distanceTo(p) / (v.takes === 'shield' ? 0.42 : v.takes === 'gun' ? 0.27 : 0.17); if (d < bd) { bd = d; b = i; } }); return b; }
function stow(s, i) { P.vest[i] = P.guns[s]; P.guns[s] = null; P.load[s] = 0; snd('load', null, 0.7); buzz(s, 0.6, 50); }
function draw_(s, i) { P.guns[s] = P.vest[i]; P.vest[i] = null; P.cd[s] = 0.15; snd('load'); buzz(s, 0.6, 50); say(nameOf(P.guns[s].k).toUpperCase(), '', 1); }
function vestKey(i) { const g = P.guns[P.act], v = P.vest[i]; if (g && !v && VEST[i].takes === kindOf(g.k)) return stow(P.act, i); if (!v) return; const f = g ? kindOf(g.k) === VEST[i].takes ? i : freeSlot(g.k) : -1; if (g && f < 0) return say('NO ROOM ON YOUR VEST', '', 1.2); P.vest[i] = null; if (g) P.vest[f] = g; P.guns[P.act] = v; P.load[P.act] = 0; snd('load'); }

/* ---------- effects ---------- */
function burst(p, n, color, sp = 3, size = 0.07) { for (let i = 0; i < n; i++) { if (bits.length >= 320) bits.shift(); bits.push({ p: p.clone(), v: V(rnd(-1, 1), rnd(-0.3, 1.4), rnd(-1, 1)).multiplyScalar(sp * rnd(0.4, 1)), t: rnd(0.35, 0.9), s: size * rnd(0.5, 1.3), c: color }); } }
const buzz = (s, a, ms) => { const g = xr.pads[s]; try { g?.hapticActuators?.[0]?.pulse(a, ms); } catch { /* no haptics */ } };

/* ---------- shooting ---------- */
function shoot(o, k, from, dir, spread) {
  const g = GUNS[k];
  for (let i = 0; i < g.n; i++) { if (shots.length >= 240) shots.shift(); const d = dir.clone().add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(spread)).normalize(); shots.push({ p: from.clone(), v: d.multiplyScalar(g.speed), by: o, k, t: 3, r: g.size }); }
  snd('gun' + k, o === P ? null : from, o === P ? 0.7 : 1); burst(from, 3, 0xffffff, 1.5, 0.03);
}
function gunPoint(h, k, out) { const m = GUNS[k].muzzle; return out.set(0, m[0], m[1]).applyQuaternion(h.q).add(h.p); }
function trigger(s, down, fresh) {
  const g = P.guns[s]; if (!g || g.k > 2 || !P.alive || P.load[s] > 0 || P.cd[s] > 0 || !(down && (fresh || GUNS[g.k].auto))) return;
  if (g.ammo <= 0) { reload(s); return; }
  const h = P.hands[s], G = GUNS[g.k], from = gunPoint(h, g.k, V()); if (sweep(P.head, from, 0.01, t1)) from.copy(t1).lerp(P.head, 0.1);
  const dir = V(0, 0, -1).applyQuaternion(h.q); if (!renderer.xr.isPresenting) dir.copy(aimPoint()).sub(from).normalize();
  shoot(P, g.k, from, dir, G.spread * (look.zoom ? 0.4 : 1)); g.ammo--; P.cd[s] = G.gap; P.recoil[s] = G.kick; buzz(s, Math.min(1, 0.4 + G.kick * 0.4), 40 + G.kick * 40); if (!g.ammo) reload(s);
}
function reload(s) { const g = P.guns[s]; if (g && g.k < 3 && !P.load[s] && g.ammo < GUNS[g.k].mag) { P.load[s] = GUNS[g.k].reload; snd('dry'); } }
function throwBomb(o, from, vel) { shots.push({ p: from.clone(), v: vel.clone(), by: o, k: BOMB, t: BOOM.fuse, r: 0.075 }); snd('chute', from, 0.4); }
function throwSnow(from, vel) { shots.push({ p: from.clone(), v: vel.clone(), by: P, k: -1, t: 5, r: 0.07 }); snd('chute', null, 0.3); }
function aimPoint() { // first thing under the crosshair
  const d = V(0, 0, -1).applyQuaternion(P.hq), o = P.head.clone().addScaledVector(d, 0.4), e = o.clone().addScaledVector(d, 160), hit = V(); if (!sweep(o, e, 0.01, hit)) hit.copy(e);
  let best = hit.distanceTo(o); for (const b of bots) if (b.alive) { const t = t1.subVectors(b.head, o).dot(d); if (t > 1 && t < best && t2.copy(o).addScaledVector(d, t).distanceTo(t3.copy(b.p).setY(clamp(t2.y, b.p.y - 0.3, b.head.y + 0.1))) < 0.42) best = t; }
  return o.addScaledVector(d, best);
}
const segDist = (a, b, c) => { t1.subVectors(b, a); const t = clamp(t2.subVectors(c, a).dot(t1) / (t1.lengthSq() || 1), 0, 1); return t3.copy(a).addScaledVector(t1, t).distanceTo(c); };
function stepShots(dt) {
  const to = V(), hit = V();
  shots = shots.filter(s => {
    if (s.k === BOMB) { // bounces, then goes off when the fuse runs out
      s.v.y -= 9.8 * dt; s.t -= dt; to.copy(s.p).addScaledVector(s.v, dt); if (sweep(s.p, to, 0.075, hit)) { normal(hit, nv); const i = s.v.dot(nv); if (i < 0) { s.v.addScaledVector(nv, -1.42 * i).multiplyScalar(0.72); if (i < -1.5) snd('clang', hit, 0.6); } s.p.copy(hit); } else s.p.copy(to);
      return s.t > 0 || boom(s, s.p);
    }
    const g = GUNS[s.k]; s.v.y -= (g ? g.grav ?? 1.5 : 9) * dt; to.copy(s.p).addScaledVector(s.v, dt); s.t -= dt;
    if (state === 'play' && helis.hit(s.p, to, g ? g.dmg * (s.by.bot ? 0.6 : 1) : 4, s.by)) return false;
    for (const c of chars) if (c.alive && c !== s.by && shieldStops(c, s.p, to, hit)) { hurtShield(c, g ? g.dmg : 10, hit); return false; }
    for (const c of chars) {
      if (!c.alive || c === s.by) continue; const hd = segDist(s.p, to, c.head) < 0.23 + s.r; if (!hd && segDist(s.p, to, c.p) > 0.37 + s.r) continue;
      hurt(c, (g ? g.dmg : 25) * (hd ? 1.5 : 1) * botDmg(s.by, c), s.by); c.v.addScaledVector(s.v, g ? 0.012 : 0.1); burst(hd ? c.head : c.p, 6, 0xffffff); snd('splat', c.p); if (c.bot && !c.target) { c.target = s.by; c.see = 0; } return false;
    }
    if (sweep(s.p, to, 0.02, hit)) { burst(hit, 4, 0xffffff, 2, 0.05); snd('splat', hit, 0.5); return false; }
    s.p.copy(to); return s.t > 0;
  });
}
const botDmg = (by, c) => by.bot ? c === P ? 0.6 : 0.3 : 1; // bots hit softly, softest against each other, so matches last
function boom(s, at) {
  at = at.clone(); snd('boom', at); burst(at, 46, 0xe8f6ff, 10, 0.17); burst(at, 14, 0x6fd6ff, 6, 0.24);
  for (const c of chars) { const d = c.p.distanceTo(at); if (!c.alive || d > BOOM.splash || sweep(t3.copy(at).setY(at.y + 0.15), c.head, 0.02, V())) continue; let dmg = BOOM.dmg * (1 - d / BOOM.splash * 0.75) * (c === s.by ? 0.5 : botDmg(s.by || c, c)); if (shieldStops(c, at, c.p, V())) { hurtShield(c, dmg, c.p); dmg *= 0.25; } c.v.add(t1.subVectors(c.p, at).setY(1).normalize().multiplyScalar(8 * (1 - d / BOOM.splash))); hurt(c, dmg, s.by); }
  if (state === 'play' && s.k === BOMB) for (const h of helis.list) if (!h.dead && h.p.distanceTo(at) < BOOM.splash) helis.damage(h, 110, s.by, at);
  return false;
}
/* riot shields: a real plate in front of the hand that stops shots coming at its face */
const inv = new THREE.Quaternion(), la = V(), lb = V();
function shieldHands(c) { if (c.bot) return c.shield && !c.air ? [[c.shield, c.hands[0]]] : []; if (P.chute) return []; const r = []; if (renderer.xr.isPresenting) for (const i of [0, 1]) { if (P.guns[i]?.k === SHIELD) r.push([P.guns[i], P.hands[i], i]); } else { const a = P.act; if (P.guns[a]?.k === SHIELD) r.push([P.guns[a], P.hands[1], a]); else if (P.guns[a ^ 1]?.k === SHIELD) r.push([P.guns[a ^ 1], P.hands[0], a ^ 1]); } return r; }
function shieldStops(c, from, to, out) {
  for (const [, h] of shieldHands(c)) { inv.copy(h.q).invert(); la.subVectors(from, h.p).applyQuaternion(inv); lb.subVectors(to, h.p).applyQuaternion(inv); const z = SHIELD_BOX.z; if (la.z > z || lb.z < z) continue; const t = (z - la.z) / (lb.z - la.z || 1), x = lerp(la.x, lb.x, t), y = lerp(la.y, lb.y, t) - SHIELD_BOX.y; if (Math.abs(x) < SHIELD_BOX.w + 0.03 && Math.abs(y) < SHIELD_BOX.h + 0.03) { out.lerpVectors(from, to, t); return true; } }
  return false;
}
function hurtShield(c, dmg, at) { const [sh, , slot] = shieldHands(c)[0]; sh.ammo -= dmg * (c === P ? 0.7 : 1); snd('clang', at); burst(at, 5, 0xcfefff, 2.5, 0.05); if (c === P) buzz(slot, 0.5, 40); if (sh.ammo <= 0) { snd('freeze', at); burst(at, 24, 0x9fe3ff, 5, 0.1); if (c.bot) c.shield = null; else { P.guns[slot] = null; say('SHIELD BROKE', '', 1.5); } } }

/* ---------- pickups ---------- */
function openChest(c) { // press the button: the lid swings up and the loot hops out the front
  if (c.open) return; c.open = true; snd('chest', c.btn); burst(c.btn, 10, 0xffd23c, 2.5, 0.04); const drop = [pick([0, 0, 1, 2]), BOMB]; if (Math.random() < 0.65) drop.push(SHIELD); if (Math.random() < 0.4) drop.push(BOMB);
  drop.forEach((k, i) => { const a = c.a + (i - (drop.length - 1) / 2) * 0.62; items.push({ k, p: V(c.p.x, c.p.y + 0.75, c.p.z), v: V(Math.sin(a) * 2.1, 3.2, Math.cos(a) * 2.1), a: i, wait: 0.55 }); });
}
function stepItems(dt) { // loot falls until it finds the ground
  for (const it of items) { if (it.wait) it.wait = Math.max(0, it.wait - dt); if (!it.v) continue; it.v.y -= 9.8 * dt; t1.copy(it.p).addScaledVector(it.v, dt); if (sweep(it.p, t1, 0.2, t2)) { normal(t2, nv); it.p.copy(t2); if (nv.y > 0.6) it.v = null; else { it.v.addScaledVector(nv, -1.2 * Math.min(0, it.v.dot(nv))); it.p.addScaledVector(nv, 0.01); } } else it.p.copy(t1); if (it.p.y < -1) { it.p.y = 0; it.v = null; } }
  for (const c of chests) if (c.open && c.lid < 1) c.lid = Math.min(1, c.lid + dt * 2.6);
}
function useItem(c, it) { if (c.hp >= 100) return false; c.hp = Math.min(100, c.hp + 40); items.splice(items.indexOf(it), 1); if (c === P) { snd('get'); say('+40 WARMTH', '', 1.2); } return true; }
function dropGun(s, vel) { const g = P.guns[s]; if (!g) return; P.guns[s] = null; P.load[s] = 0; items.push({ k: g.k, ammo: g.ammo, p: P.hands[renderer.xr.isPresenting ? s : 1].p.clone(), v: vel || V(0, 0.5, 0).addScaledVector(V(0, 0, -1).applyQuaternion(P.hq), 1.8), a: 0, wait: 1.2 }); }
function takeGun(s, it) { const f = P.guns[s] ? freeSlot(P.guns[s].k) : -1; if (f >= 0) stow(s, f); else dropGun(s); items.splice(items.indexOf(it), 1); P.guns[s] = { k: it.k, ammo: it.ammo ?? (it.k < 3 ? GUNS[it.k].mag : it.k === SHIELD ? SHIELD_HP : 1) }; P.load[s] = 0; P.cd[s] = 0.15; snd('load'); say(nameOf(it.k).toUpperCase(), it.k === BOMB ? renderer.xr.isPresenting ? 'Let go of grip to throw it' : 'Click to throw it' : it.k === SHIELD ? 'Hold it up to block shots' : '', 1.6); buzz(s, 0.5, 60); }
const near = (p, r, f) => { let b = null, bd = r; for (const it of items) if (!it.wait && f(it)) { const d = it.p.distanceTo(p); if (d < bd) { bd = d; b = it; } } return b; };
function touchThings(p, r) { const u = near(p, r, i => i.k === BANANA); if (u) useItem(P, u); }

/* ---------- player: shared body physics ---------- */
const look = { yaw: 0, pitch: 0, zoom: false, lock: false }, keys = {}, joy = { x: 0, y: 0 };
const chuteWanted = () => P.grip && state === 'play' && P.airT > 0.35 && P.alive && P.p.y - heightAt(P.p.x, P.p.z) > 1.6 && !indoors(P.p);
function airPhysics(dt, dirX, dirZ) {
  const want = chuteWanted(); if (want !== P.chute) { P.chute = want; snd(want ? 'chute' : 'shut', null, 0.8); if (want) { buzz(0, 0.8, 120); buzz(1, 0.8, 120); } }
  P.v.y -= 9.8 * dt;
  if (P.chute) { P.v.y += (Math.max(P.v.y, -4.2) - P.v.y) * Math.min(1, dt * 6); const k = Math.min(1, dt * 1.6); P.v.x += (dirX * 10 - P.v.x) * k; P.v.z += (dirZ * 10 - P.v.z) * k; }
  else if (state !== 'play') P.v.y = Math.max(P.v.y, -27);
  else if (P.airT > 0.9 && P.v.y < -9) { P.v.y = Math.max(P.v.y, -27); const k = Math.min(1, dt * 0.9); P.v.x += (dirX * 13 - P.v.x) * k; P.v.z += (dirZ * 13 - P.v.z) * k; }
}
function contact(n, dt) { // slide along what we touched, with friction
  const into = P.v.dot(n); if (into < -9) snd('tap', null, 1.4); if (into < 0) P.v.addScaledVector(n, -into);
  if (n.y > 0.5) { P.grounded = true; P.airT = 0; const slick = icy(P.p.x, P.p.z) && P.p.y < 40, f = slick ? 0.25 : n.y < 0.86 ? 1.2 : renderer.xr.isPresenting ? Math.hypot(P.v.x, P.v.z) > 0.9 ? 1.1 : 7 : 0; const k = Math.exp(-f * dt); P.v.x *= k; P.v.z *= k; if (n.y < 0.97 && slick) { P.v.x += n.x * 9.8 * dt; P.v.z += n.z * 9.8 * dt; } }
}

/* ---------- flat-screen player ---------- */
const EYE = 0.56; // eyes above body centre
const flat = { bob: 0, was: {} };
function updateFlat(dt) {
  P.hq.setFromEuler(eu.set(look.pitch, look.yaw, 0, 'YXZ')); P.yaw = look.yaw;
  const s = Math.sin(look.yaw), c = Math.cos(look.yaw); let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.x, mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0) + joy.y; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const wx = mx * c + mz * s, wz = -mx * s + mz * c, moving = ml > 0.1; P.grip = !!(keys.ShiftLeft || keys.ShiftRight || keys.chute);
  if (P.heli) return flatPilot(dt, mx, mz);
  P.airT += dt; const falling = state === 'play' && P.airT > 0.9 && P.v.y < -9 || P.chute; airPhysics(dt, moving ? wx : -s * 0.5, moving ? wz : -c * 0.5);
  if (!falling) { const slick = P.grounded && icy(P.p.x, P.p.z), k = Math.min(1, dt * (P.grounded ? slick ? 1.2 : 11 : 3)), sp = 7; if (P.grounded || moving) { P.v.x += (wx * sp - P.v.x) * k; P.v.z += (wz * sp - P.v.z) * k; } }
  if (keys.Space && P.grounded && !flat.was.Space) { P.v.y = 6.6; P.grounded = false; snd('tap'); }
  const was = P.grounded; P.grounded = false; const steps = Math.ceil(P.v.length() * dt / 0.25) || 1; flat.climb = false;
  for (let i = 0; i < steps; i++) { P.p.addScaledVector(P.v, dt / steps); const n = pushOut(P.p, 0.36, nv); if (n) { contact(n, dt / steps); if (n.y < 0.6 && n.y > -0.5 && keys.Space && moving && wx * n.x + wz * n.z < -0.2) { P.v.y = 4.6; flat.climb = true; } } }
  if (!P.grounded && was && P.v.y <= 0.1) { t1.copy(P.p).y -= 0.25; if (sweep(P.p, t1, 0.35, t2)) { P.p.copy(t2); P.grounded = true; P.airT = 0; } }
  P.head.copy(P.p); P.head.y += EYE;
  // animated hands: knuckle-run, climb, skydive spread, or gun in the right hand
  const sp = Math.hypot(P.v.x, P.v.z); if (P.grounded || flat.climb) { const o = flat.bob; flat.bob += (flat.climb ? 7 : sp * 1.25) * dt; if (Math.floor(o / Math.PI) !== Math.floor(flat.bob / Math.PI)) snd('tap', null, 0.4); }
  for (const i of [0, 1]) {
    const h = P.hands[i], sg = i ? 1 : -1, ph = flat.bob + (i ? 0 : Math.PI), run = clamp(sp / 6, 0, 1), off = i === 0 && P.guns[P.act]?.k !== SHIELD && P.guns[P.act ^ 1]?.k === SHIELD, held = off || i === 1 && (P.guns[P.act] || shop.heldBy(1)); h.fist = !!held && !P.chute; let x = sg * 0.3, y = -0.36, z = -0.5, rx = 0, rz = sg * -0.25;
    if (P.chute) { x = sg * 0.24; y = 0.28; z = -0.16; rx = 1.4; } else if (falling && !held) { x = sg * 0.6; y = -0.05; z = -0.38; rx = 0.2; }
    else if (flat.climb && !held) { y = -0.05 + Math.sin(ph) * 0.32; z = -0.46; rx = 1.2; } else if (!held) { y = lerp(-0.38, -0.56 + Math.max(0, Math.sin(ph)) * 0.32, run); z = lerp(-0.48, -0.42 - Math.cos(ph) * 0.24, run); }
    if (held) { const r = off ? 0 : P.recoil[1] || 0; x = off ? -0.36 : look.zoom ? 0 : P.guns[P.act]?.k === SHIELD ? 0.12 : 0.27; y = (look.zoom ? -0.175 : -0.25) + Math.sin(flat.bob) * 0.012 * run; z = -0.56 + r * 0.07; rx = r * 0.18 + (!off && P.load[P.act] > 0 ? -0.5 : 0); rz = 0; if (off) { y = -0.5; z = -0.52; } }
    t1.set(x, y, z).applyQuaternion(wq.setFromEuler(eu.set(held || falling || P.chute || flat.climb ? look.pitch : look.pitch * 0.55, look.yaw, 0, 'YXZ'))).add(P.head); h.p.lerp(t1, held || P.airT > 0.1 ? 1 : Math.min(1, dt * 22)); if (h.p.distanceTo(P.head) > 1.2) h.p.copy(t1); h.q.copy(wq).multiply(t4.setFromEuler(eu.set(rx, 0, rz, 'YXZ')));
  }
  // use things
  for (const i of items.filter(i => hold(i.k) && !i.wait && i.p.distanceTo(P.p) < 1.3)) { const e = P.guns.indexOf(null); if (!P.alive) break; if (e < 0) { const f = freeSlot(i.k); if (f < 0) continue; items.splice(items.indexOf(i), 1); P.vest[f] = { k: i.k, ammo: i.ammo ?? (i.k < 3 ? GUNS[i.k].mag : i.k === SHIELD ? SHIELD_HP : 1) }; snd('load'); say(nameOf(i.k).toUpperCase(), 'Clipped to your vest', 1.4); break; } takeGun(e, i); if (i.k !== SHIELD) P.act = e; break; }
  if (P.alive) touchThings(P.p, 1.1);
  if (hit('KeyE') || hit('KeyF')) use(); if (hit('KeyQ') || hit('swap')) P.act ^= 1; if (hit('Digit1')) P.act = 0; if (hit('Digit2')) P.act = 1; if (hit('KeyR')) reload(P.act); vestKeys(); if (hit('KeyH') && state !== 'lobby') return toLobby();
  const g = P.guns[P.act], toss = keys.fire && !flat.was.fire && P.cd[1] <= 0 && P.alive && !P.chute, dir = V(0, 0.2, -1).applyQuaternion(P.hq); if (g?.k < 3) flatTrigger(); else if (toss && g?.k === BOMB) { P.guns[P.act] = null; throwBomb(P, P.hands[1].p, dir.multiplyScalar(17)); P.cd[1] = 0.5; if (P.guns[P.act ^ 1]?.k < 3) P.act ^= 1; } else if (toss && !g && !shop.heldBy(1)) { throwSnow(P.hands[1].p, dir.multiplyScalar(24)); P.cd[1] = 0.45; }
  flat.was = { ...keys };
}
const t4 = new THREE.Quaternion(), hit = k => keys[k] && !flat.was[k];
function flatPilot(dt, mx, mz) { // WASD tilt, Space up, Shift down; the nose follows the mouse
  const h = P.heli; let d = look.yaw - h.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); helis.fly(h, dt, { x: mx, z: -mz, lift: (keys.Space ? 1 : 0) - (P.grip ? 1 : 0), turn: clamp(d, -1.6 * dt, 1.6 * dt) }); helis.seat(h, P.p); P.v.copy(h.v); P.grounded = false; P.airT = 0; P.head.copy(P.p).y += EYE;
  const g = P.guns[P.act]; for (const i of [0, 1]) { const H = P.hands[i], held = i === 1 && g; H.fist = true; H.q.setFromEuler(eu.set(held ? look.pitch : -0.4, held ? look.yaw : h.yaw, 0, 'YXZ')); t1.set(i ? 0.25 : -0.22, held ? -0.26 : -0.42, held ? -0.55 : -0.42).applyQuaternion(held ? H.q : wq.setFromAxisAngle(UPV, h.yaw)); H.p.copy(P.head).add(t1); }
  if (hit('KeyE') || hit('KeyF')) helis.exit(); else { if (hit('KeyQ') || hit('swap')) P.act ^= 1; if (hit('KeyR')) reload(P.act); vestKeys(); if (g?.k < 3) flatTrigger(); else if (g?.k === BOMB && keys.fire && !flat.was.fire) { P.guns[P.act] = null; throwBomb(P, P.hands[1].p, V(0, 0, -1).applyQuaternion(P.hq).multiplyScalar(14).add(h.v)); } } flat.was = { ...keys };
}
const vestKeys = () => { for (let i = 0; i < VEST.length; i++) if (hit('Digit' + (i + 3))) vestKey(i); };
function flatTrigger() { // the held gun always sits in the right hand on a flat screen
  const s = P.act, L = P.hands[0]; if (s === 0) P.hands[0] = P.hands[1]; trigger(s, keys.fire, !flat.was.fire); P.hands[0] = L; if (P.recoil[0]) { P.recoil[1] = P.recoil[0]; P.recoil[0] = 0; }
}
// Everything you can press on a flat screen; the one nearest the crosshair wins.
function aimed() {
  const list = [], held = shop.heldBy(1), add = (p, label, go, reach = 2.6) => { const d = t1.subVectors(p, P.head), l = d.length(); if (l > reach) return; const a = Math.acos(clamp(d.dot(t2.set(0, 0, -1).applyQuaternion(P.hq)) / l, -1, 1)); if (a < 0.24 + 0.2 / l) list.push([a, label, go]); };
  if (state === 'lobby') { add(BUTTON, 'Start the drop', pressStart); for (const b of buckets) add(b.p, 'Dip in the paint', () => { paintMe(b.c); burst(b.p, 14, b.c, 2.5); snd('splat'); }); add(SHOP.buy, shop.boxed ? shop.owns(shop.boxed.k) ? 'Wear or take off' : 'Buy ' + WEAR[shop.boxed.k].name + ' for ' + WEAR[shop.boxed.k].price : 'Buy button', () => shop.buy()); if (held) add(SHOP.box, 'Put it in the taped square', () => { const o = shop.boxed; if (o) shop.goHome(o); shop.place(held); }); else for (const i of shop.items) add(shop.centre(i), 'Pick up ' + WEAR[i.k].name, () => { shop.grab(1, shop.centre(i)); }); }
  else if (P.alive && !arcade()) { for (const c of chests) if (!c.open) add(c.btn, 'Open the chest', () => openChest(c)); if (state === 'play') for (const h of helis.list) if (!h.dead) add(helis.door(h), 'Fly the helicopter', () => helis.enter(h), 3.4); for (const i of items) if (hold(i.k) && !i.wait) add(i.p, (P.guns[P.act] && freeSlot(P.guns[P.act].k) < 0 ? 'Swap for ' : 'Take ') + nameOf(i.k), () => takeGun(P.act, i)); }
  return list.sort((a, b) => a[0] - b[0])[0];
}
function use() { const a = aimed(); if (a) a[2](); else shop.release(1); }

/* ---------- VR player: move by pushing off with your hands ---------- */
const xr = { pads: [null, null], fresh: true, yaw: 0, turned: false, hist: [], prev: V(), h: [0, 1].map(() => ({ last: V(), stuck: V(), vel: V(), fast: V(), prevW: V(), seen: false, grip: false, trig: false, btnA: false, btnB: false, ball: false, tmp: V() })) };
const HR = 0.055, ARM = 1.7, headL = V(), loc = V();
// Monkey arms are longer than yours: hand movement is stretched away from the shoulders.
const handWorld = (v, out) => { toWorld(v, out); t2.copy(P.head).y -= 0.1; return out.sub(t2).multiplyScalar(shop.save.arm).add(t2); };
const toWorld = (v, out) => out.copy(v).applyAxisAngle(UPV, xr.yaw).add(rig.position);
function updateXR(frame, dt) {
  const ref = renderer.xr.getReferenceSpace(), vp = frame.getViewerPose(ref); if (!vp) return; const T = vp.transform;
  headL.copy(T.position); const yq = wq.setFromAxisAngle(UPV, xr.yaw).clone();
  if (xr.fresh) { xr.yaw = (xr.face || 0) - eu.setFromQuaternion(t4.copy(T.orientation), 'YXZ').y; yq.setFromAxisAngle(UPV, xr.yaw); t1.copy(headL).applyAxisAngle(UPV, xr.yaw); rig.position.set(P.p.x - t1.x, P.p.y + EYE - t1.y, P.p.z - t1.z); xr.prev.copy(rig.position); xr.hist = []; P.v.set(0, 0, 0); for (const h of xr.h) h.seen = false; xr.fresh = false; }
  // read controllers
  const src = [null, null]; for (const s of frame.session.inputSources) { const i = s.handedness === 'left' ? 0 : s.handedness === 'right' ? 1 : -1; if (i < 0 || !s.gripSpace) continue; const g = frame.getPose(s.gripSpace, ref), a = frame.getPose(s.targetRaySpace, ref); if (g) src[i] = { p: V().copy(g.transform.position), q: new THREE.Quaternion().copy((a || g).transform.orientation), pad: s.gamepad }; }
  // snap turn on the right stick, pivoting around your head
  const rx = P.heli ? 0 : src[1]?.pad?.axes[2] || 0; if (Math.abs(rx) > 0.7 && !xr.turned) { xr.turned = true; toWorld(headL, t1); xr.yaw -= Math.sign(rx) * Math.PI / 6; toWorld(headL, t2); rig.position.add(t1.sub(t2)); yq.setFromAxisAngle(UPV, xr.yaw); for (const h of xr.h) h.seen = false; } else if (Math.abs(rx) < 0.3) xr.turned = false;
  const ly = src[0]?.pad?.axes[3] || 0; if (state === 'lobby' && Math.abs(ly) > 0.6) { shop.save.arm = clamp(shop.save.arm - ly * dt * 0.5, 1, 2.3); xr.armT = 0.5; for (const h of xr.h) h.seen = false; say('ARM LENGTH ' + shop.save.arm.toFixed(2), 'Left stick up: longer. Down: shorter', 1.5); } else if (xr.armT > 0 && (xr.armT -= dt) <= 0) shop.store();
  P.hq.copy(yq).multiply(t4.copy(T.orientation));
  const fwd = V(0, 0, -1).applyQuaternion(P.hq); { // the body turns lazily and never spins when you look straight down
    const up = V(0, 1, 0).applyQuaternion(P.hq), k = clamp((Math.abs(fwd.y) - 0.5) * 2.5, 0, 1), bx = lerp(fwd.x, -Math.sign(fwd.y) * up.x, k), bz = lerp(fwd.z, -Math.sign(fwd.y) * up.z, k); let d = Math.atan2(-bx, -bz) - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.hypot(bx, bz) > 0.2) P.yaw += Math.abs(d) > 1.2 ? d : d * Math.min(1, dt * 6); }
  const fl = Math.hypot(fwd.x, fwd.z) || 1;
  if (P.heli) return xrPilot(src, yq, dt);
  P.airT += dt; P.grip = xr.h.some(h => h.grip); if (P.alive) { airPhysics(dt, fwd.x / fl, fwd.z / fl); rig.position.addScaledVector(P.v, dt); }
  // hands
  toWorld(headL, P.head); const corr = V(); let n = 0;
  for (const i of [0, 1]) {
    const h = xr.h[i], s = src[i]; xr.pads[i] = s?.pad || null; if (!s) { h.touch = false; h.seen = false; continue; }
    handWorld(s.p, h.tmp); t1.subVectors(h.tmp, P.head); if (t1.length() > ARM) h.tmp.copy(P.head).addScaledVector(t1.normalize(), ARM); P.hands[i].q.copy(yq).multiply(s.q);
    if (!h.seen) { h.last.copy(h.tmp); h.prevW.copy(s.p); h.seen = true; if (sdf(h.last.x, h.last.y, h.last.z) < HR) pushOut(h.last, HR, nv); }
    h.vel.lerp(t1.subVectors(s.p, h.prevW).multiplyScalar(shop.save.arm / dt).applyAxisAngle(UPV, xr.yaw), 0.5); h.prevW.copy(s.p); if (h.vel.length() > h.fast.length()) h.fast.copy(h.vel); else h.fast.multiplyScalar(Math.exp(-6 * dt)); if (!P.alive) continue;
    if (h.touch) { const gone = sdf(h.tmp.x, h.tmp.y, h.tmp.z) > HR + 0.012 && !sweep(h.stuck, h.tmp, HR * 0.8, t2) || h.tmp.distanceTo(h.stuck) > 0.9; if (gone) h.touch = false; }
    else if (sweep(h.last, h.tmp, HR, t2)) { h.touch = true; h.stuck.copy(t2); const f = Math.min(1, h.vel.length() / 3); snd('tap', null, 0.25 + f); buzz(i, 0.15 + f * 0.5, 25); }
    if (h.touch) { corr.add(h.stuck).sub(h.tmp); n++; }
  }
  if (n) rig.position.addScaledVector(corr, 1 / n);
  // keep head and body out of walls
  P.grounded = false; toWorld(headL, P.head); t3.copy(P.head); let c = pushOut(P.head, 0.17, nv); if (c && !n && P.v.dot(c) < 0) P.v.addScaledVector(c, -P.v.dot(c)); rig.position.add(P.head).sub(t3);
  P.p.copy(P.head).y -= EYE; t3.copy(P.p); c = pushOut(P.p, 0.31, nv); rig.position.add(P.p).sub(t3); if (c) contact(c, dt);
  toWorld(headL, P.head); P.p.copy(P.head).y -= EYE; P.torso();
  // launch velocity: recent true motion, a touch amplified
  xr.hist.push(t1.subVectors(rig.position, xr.prev).divideScalar(dt).clone()); if (xr.hist.length > 7) xr.hist.shift(); xr.prev.copy(rig.position);
  if (n) { P.airT = 0; const a = V(); for (const v of xr.hist) a.add(v); a.divideScalar(xr.hist.length); const l = a.length(); P.v.copy(a).multiplyScalar(l > 0.5 ? Math.min(1.25, 8.5 / l) : 0); }
  for (const i of [0, 1]) {
    const h = xr.h[i], s = src[i], H = P.hands[i]; if (!s) { H.p.set(i ? 0.25 : -0.25, -0.5, -0.1).applyAxisAngle(UPV, P.yaw).add(P.head); H.q.copy(yq); continue; }
    if (h.touch) H.p.copy(h.stuck); else { handWorld(s.p, H.p); t1.subVectors(H.p, P.head); if (t1.length() > ARM) H.p.copy(P.head).addScaledVector(t1.normalize(), ARM); pushOut(H.p, HR, nv); } h.last.copy(H.p);
    const b = k => !!s.pad?.buttons[k]?.pressed, trig = (s.pad?.buttons[0]?.value || 0) > 0.55 || b(0), grip = (s.pad?.buttons[1]?.value || 0) > 0.5 || b(1);
    if (P.alive) {
      if (grip && !h.grip && vestGrip(i, H.p)) { /* clipped to or pulled from the vest */ }
      else if (grip && !h.grip && !(state === 'play' && P.airT > 0.35 && !indoors(P.p) && P.p.y - heightAt(P.p.x, P.p.z) > 1.6)) { const hh = state === 'play' && helis.near(H.p, 1.7); const it = near(H.p, 0.55, i => hold(i.k)); if (it) takeGun(i, it); else if (hh) { helis.enter(hh); return; } else if (state === 'lobby' && shop.grab(i, H.p)) { /* holding a shop item */ } else if (!P.guns[i] && state !== 'title' && sdf(H.p.x, H.p.y, H.p.z) < 0.2) { h.ball = true; snd('splat', null, 0.6); } }
      if (!grip && h.grip && h.ball) { h.ball = false; throwSnow(H.p, h.fast.clone().multiplyScalar(1.5).add(P.v)); }
      if (!grip && h.grip) { shop.release(i, h.vel); if (P.guns[i]?.k === BOMB) { const f = h.fast.length() < 2.5 ? slotNear(H.p, (v, x) => !x && v.takes === 'bomb') : -1; if (f >= 0) { stow(i, f); } else { const v = h.fast.clone().multiplyScalar(1.35).add(P.v); if (h.fast.length() < 1.6) dropGun(i, v); else { P.guns[i] = null; throwBomb(P, H.p, v); } } } }
      trigger(i, trig, !h.trig); if (b(4) && !h.btnA) reload(i); if (b(5) && !h.btnB) dropGun(i); touchThings(H.p, 0.35); if (!i && b(3) && !h.home && state !== 'lobby') { h.home = true; return toLobby(); } h.home = b(3);
      const sl = P.guns[i] ? slotNear(H.p, (v, x) => !x && v.takes === kindOf(P.guns[i].k)) : slotNear(H.p, (v, x) => !!x); if (sl >= 0 && sl !== h.slot) buzz(i, 0.25, 25); h.slot = sl;
      for (const c of chests) if (!c.open && c.btn.distanceTo(H.p) < 0.17) { openChest(c); buzz(i, 0.9, 90); }
      if (state === 'lobby') { if (H.p.distanceTo(BUTTON) < 0.42) pressStart(); if (Math.hypot(H.p.x - SHOP.buy.x, H.p.z - SHOP.buy.z) < 0.13 && H.p.y - SHOP.buy.y < 0.16 && !shop.heldBy(i)) { if (!h.onBuy) { shop.buy(); buzz(i, 0.8, 80); } h.onBuy = true; } else h.onBuy = false; for (const k of buckets) if (k.p.distanceTo(H.p) < 0.24 && P.color !== k.c) { paintMe(k.c); burst(k.p, 14, k.c, 2.5); snd('splat'); buzz(i, 0.6, 60); } }
    }
    h.trig = trig; h.grip = grip; h.btnA = b(4); h.btnB = b(5); H.fist = !P.chute && !!(P.guns[i] || shop.heldBy(i)) || h.ball || P.chute && h.grip; H.q.multiply(t4.setFromEuler(eu.set((P.recoil[i] || 0) * 0.2, 0, H.fist ? 0 : (i ? -1 : 1) * 0.9)));
  }
  rig.rotation.y = xr.yaw;
}

function xrPilot(src, yq, dt) { // left stick tilts, right stick turns and climbs; your hands stay free to shoot
  const h = P.heli, L_ = src[0]?.pad?.axes || [], R_ = src[1]?.pad?.axes || [], dz = v => Math.abs(v || 0) < 0.15 ? 0 : v, turn = -dz(R_[2]) * 1.4 * dt; helis.fly(h, dt, { x: dz(L_[2]), z: -dz(L_[3]), lift: -dz(R_[3]), turn }); if (P.heli !== h) return;
  if (helis.moved) { xr.yaw += h.yaw - Math.atan2(V(0, 0, 1).applyQuaternion(P.hq).x, V(0, 0, 1).applyQuaternion(P.hq).z); helis.seat(h, P.p); P.p.y += EYE; xr.lean = headL.clone(); helis.moved = false; } else xr.yaw += turn;
  helis.seat(h, t1).y += EYE; t2.copy(xr.lean).applyAxisAngle(UPV, xr.yaw); rig.position.copy(t1).sub(t2); rig.rotation.y = xr.yaw; toWorld(headL, P.head); P.p.copy(P.head).y -= EYE; P.v.copy(h.v); P.grounded = false; P.airT = 0; P.torso(); xr.prev.copy(rig.position); xr.hist = []; yq.setFromAxisAngle(UPV, xr.yaw);
  for (const i of [0, 1]) { const H = P.hands[i], q = xr.h[i], s = src[i]; q.touch = false; q.seen = false; xr.pads[i] = s?.pad || null; if (!s) continue; handWorld(s.p, H.p); H.q.copy(yq).multiply(s.q); const b = k => !!s.pad?.buttons[k]?.pressed, trig = (s.pad?.buttons[0]?.value || 0) > 0.55, grip = (s.pad?.buttons[1]?.value || 0) > 0.5; H.fist = grip || !!P.guns[i]; if (grip && !q.grip) vestGrip(i, H.p); if (!grip && q.grip && P.guns[i]?.k === BOMB) { P.guns[i] = null; throwBomb(P, H.p, h.v.clone().add(V(0, -1, -5).applyQuaternion(H.q))); } trigger(i, trig, !q.trig); if (b(4) && !q.btnA) reload(i); const out = b(5) && !q.btnB; q.trig = trig; q.grip = grip; q.btnA = b(4); q.btnB = b(5); if (out) { helis.exit(); xr.fresh = true; xr.face = P.yaw; helis.moved = false; return; } }
}
function vestGrip(i, p) { const g = P.guns[i]; if (g) { const f = slotNear(p, (v, x) => !x && v.takes === kindOf(g.k)); if (f >= 0 && g.k !== BOMB) { stow(i, f); return true; } return false; } const f = slotNear(p, (v, x) => !!x); if (f >= 0) { draw_(i, f); return true; } return false; }

/* ---------- bots ---------- */
const sees = (a, b) => !sweep(t3.copy(a.head), t1.copy(b.head), 0.02, V());
function botThink(b) {
  b.think = rnd(0.35, 0.7); const out = Math.hypot(b.p.x - zone.nx, b.p.z - zone.nz) > zone.nr * 0.85 && (zone.shrink || zone.t < 22);
  if (b.gun >= 0) { const R = GUNS[b.gun].range; let best = null, bd = R; for (const c of chars) if (c.alive && c !== b && !c.air) { const d = c.p.distanceTo(b.p) * (c === b.target ? 0.7 : 1); if (d < bd && sees(b, c)) { bd = d; best = c; } } if (best !== b.target) { b.target = best; b.see = 0; } } else b.target = null;
  if (b.p.distanceTo(b.last) < 0.5) b.stuck++; else b.stuck = 0; b.last.copy(b.p);
  const go = (x, z) => { b.goal.set(x, 0, z); }; if (b.stuck > 4) { b.stuck = 0; go(b.p.x + rnd(-15, 15), b.p.z + rnd(-15, 15)); b.free = 2; return; } if (b.free > 0) { b.free -= 0.5; return; }
  if (out) { if (Math.hypot(b.goal.x - zone.nx, b.goal.z - zone.nz) > zone.nr * 0.8) { const a = Math.random() * 6.28, d = Math.random() * zone.nr * 0.7; go(zone.nx + Math.cos(a) * d, zone.nz + Math.sin(a) * d); } return; }
  const near_ = f => { let r = null, bd = 60; for (const i of items) if (f(i) && !i.wait && i !== b.skip) { const d = i.p.distanceTo(b.p) + Math.abs(i.p.y - b.p.y) * 3; if (d < bd) { bd = d; r = i; } } return r; };
  let it = b.gun < 0 ? near_(i => i.k < 3) : b.hp < 65 ? near_(i => i.k === BANANA) : null; if (!it && !b.shield) it = near_(i => i.k === SHIELD && i.p.distanceTo(b.p) < 14); if (!it && (b.gun < 0 || !b.shield && !b.target)) { let bd = b.gun < 0 ? 140 : 30; for (const c of chests) if (!c.open && c !== b.skip) { const d = c.p.distanceTo(b.p) + Math.abs(c.p.y - b.p.y) * 4; if (d < bd) { bd = d; it = c; } } }
  if (it) { if (b.want === it) { if (++b.wantN > 30) { b.skip = it; b.wantN = 0; } } else { b.want = it; b.wantN = 0; } it.btn ? go(it.p.x + Math.sin(it.a) * 0.8, it.p.z + Math.cos(it.a) * 0.8) : go(it.p.x, it.p.z); return; }
  if (Math.hypot(b.goal.x - b.p.x, b.goal.z - b.p.z) < 4 || Math.random() < 0.03) { const foe = pick(chars.filter(c => c.alive && c !== b)); if (foe) go(foe.p.x + rnd(-12, 12), foe.p.z + rnd(-12, 12)); const l = Math.hypot(b.goal.x, b.goal.z); if (l > 150) b.goal.multiplyScalar(150 / l); }
}
function moveBot(b, wx, wz, sp, ty, dt, climb) { // shared running, falling and wall climbing
  let dy = ty - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw += dy * Math.min(1, dt * 8);
  const k = Math.min(1, dt * (b.grounded ? 9 : 2.5)); b.v.x += (wx * sp - b.v.x) * k; b.v.z += (wz * sp - b.v.z) * k; b.v.y = Math.max(b.v.y - 14 * dt, -25); b.p.addScaledVector(b.v, dt); const was = b.grounded; b.grounded = false;
  const n = pushOut(b.p, 0.38, nv); if (n) { const i = b.v.dot(n); if (i < 0) b.v.addScaledVector(n, -i); if (n.y > 0.45) b.grounded = true; else if (climb && n.y > -0.4 && wx * n.x + wz * n.z < -0.25) b.v.y = 4.4; }
  if (!b.grounded && was && b.v.y < 0) b.p.y -= 0.05;
}
function updateBot(b, dt) {
  if (!b.alive) return; let wx = 0, wz = 0, sp = 6.3; b.leg += dt; const lobby = state === 'lobby' || state === 'count' || state === 'title';
  if (lobby || b.jump > 0) { // hanging out in the cabin
    b.think -= dt; if (b.think < 0) { b.think = rnd(1.5, 5); if (b.up && b.p.y < HUB.y - 1) b.up = false; if (Math.random() < 0.6) b.up ? b.goal.set(SHIP.x + (b.p.x > SHIP.x ? 1 : -1) * rnd(2.8, 6), 0, SHIP.z + rnd(-8, 12)) : b.goal.set(SHIP.x + rnd(-2.2, 2.4), 0, SHIP.z + rnd(-7, 8)); if (Math.random() < 0.35 && b.grounded) b.v.y = 4; b.lookP = Math.random() < 0.6; }
    sp = 2; if (!lobby) { b.jump -= dt; if (b.jump < 3) { b.goal.set(SHIP.x + (b.p.z > SHIP.z - 8.6 ? 0 : b.i % 3 - 1) * 0.8, 0, b.p.z > SHIP.z - 8.6 && Math.abs(b.p.x) > 1.3 ? SHIP.z - 8 : SHIP.z - 18); sp = 6; } if (b.jump <= 0 && inCabin(b.p)) b.jump = 0.5; if (b.jump < -0 || b.p.z < SHIP.z - 13) b.jump = 0; if (b.jump === 0 || !inCabin(b.p) && b.p.y < SHIP.y - 1) { b.jump = 0; b.air = true; b.chute = false; } if (stateT > 15 && inCabin(b.p)) { b.p.set(SHIP.x, SHIP.y + 0.6, SHIP.z - 13); b.jump = 0; b.air = true; } }
  }
  if (!lobby && b.p.y > SHIP.y - 0.5 && (stateT > 15 || inHub(b.p))) { b.p.set(SHIP.x + rnd(-1, 1), SHIP.y + 0.4, SHIP.z - 14.5); b.v.set(0, 0, -4); b.jump = 0; b.air = true; b.chute = false; }
  const lobbyish = lobby || b.jump > 0;
  if (b.air && b.p.y < SHIP.y - 0.5 || b.air && !lobbyish && b.p.z < SHIP.z - 14) {
    const dx = b.drop.x - b.p.x, dz = b.drop.z - b.p.z, d = Math.hypot(dx, dz), alt = b.p.y - heightAt(b.p.x, b.p.z); b.chute = alt < 30 + b.i * 2 && alt > 2; const v = Math.min(b.chute ? 10 : 17, d); b.v.x = lerp(b.v.x, dx / (d || 1) * v, Math.min(1, dt * 1.5)); b.v.z = lerp(b.v.z, dz / (d || 1) * v, Math.min(1, dt * 1.5)); b.v.y = b.chute ? lerp(b.v.y, -4.5, Math.min(1, dt * 4)) : Math.max(b.v.y - 9.8 * dt, -24); if (d > 1) b.yaw = Math.atan2(-dx, -dz);
    b.p.addScaledVector(b.v, dt); if (pushOut(b.p, 0.38, nv) && nv.y > 0.3) { b.air = b.chute = false; b.goal.copy(b.p); burst(b.p, 8, 0xffffff); }
    if (b.p.y < heightAt(b.p.x, b.p.z) + 0.6) { b.air = b.chute = false; }
  } else {
    const T = b.gun >= 0 && b.target?.alive ? b.target : null; let ty = b.yaw; if (!lobbyish) { b.think -= dt; if (b.think < 0) botThink(b); }
    const dx = b.goal.x - b.p.x, dz = b.goal.z - b.p.z, d = Math.hypot(dx, dz); if (d > 0.8) { wx = dx / d; wz = dz / d; ty = Math.atan2(-wx, -wz); } b.pitch = 0;
    if (lobbyish && b.lookP && d <= 0.8) ty = Math.atan2(-(P.p.x - b.p.x), -(P.p.z - b.p.z));
    if (T && !lobbyish) {
      t1.subVectors(T.p, b.head); const D = t1.length(); ty = Math.atan2(-t1.x, -t1.z); b.pitch = Math.asin(clamp(t1.y / D, -1, 1)); b.see += dt; const best = GUNS[b.gun].best, nx = t1.x / D, nz = t1.z / D, f = D > best + 5 ? 0.8 : D < best - 6 ? -0.7 : 0; if (Math.random() < dt * 0.7) b.strafe *= -1;
      const out = Math.hypot(b.p.x - zone.x, b.p.z - zone.z) > zone.r - 3; if (!out) { wx = nx * f - nz * b.strafe * 0.75; wz = nz * f + nx * b.strafe * 0.75; } if (b.grounded && Math.random() < dt * 0.5) b.v.y = 5.5;
      if (b.bombs && D > 7 && D < 20 && b.see > 1 && Math.random() < dt * 0.35) { b.bombs--; const k = Math.sqrt(D * 9.8) * 0.93; throwBomb(b, V(b.head.x + nx * 0.5, b.head.y + 0.25, b.head.z + nz * 0.5), V(nx * k * 0.75 + rnd(-1, 1), k * 0.66, nz * k * 0.75 + rnd(-1, 1))); }
      b.cd -= dt; if (b.see > 0.65 && b.cd <= 0) { const G = GUNS[b.gun]; if (b.ammo <= 0) { b.ammo = G.mag; b.cd = G.reload + 0.4; } else { b.ammo--; b.cd = G.gap * (G.auto ? 1.5 : 1.7) + (G.auto ? Math.random() < 0.12 ? 0.6 : 0 : rnd(0.05, 0.35)); const from = gunPoint(b.hands[1], b.gun, V()), lead = t2.copy(T.p).addScaledVector(T.v, D / G.speed * 0.6); lead.y += 0.2 + 1.5 * 0.5 * (D / G.speed) ** 2; const dir = lead.sub(from).normalize(), e = 0.022 + 0.05 * Math.random(); dir.x += rnd(-e, e); dir.y += rnd(-e, e); dir.z += rnd(-e, e); shoot(b, b.gun, from, dir.normalize(), G.spread); } }
    }
    moveBot(b, wx, wz, sp, ty, dt, !lobbyish && !b.air);
    if (!lobbyish && b.p.y > heightAt(b.p.x, b.p.z) + 25 && !b.grounded) { b.air = true; b.drop = b.goal.clone(); }
    if (!lobbyish) for (const i of items) if (!i.wait && i.p.distanceTo(b.p) < 1.35) { const take = () => items.splice(items.indexOf(i), 1); if (i.k === BANANA) useItem(b, i); else if (i.k < 3) { if (b.gun >= 0) continue; take(); b.gun = i.k; b.ammo = GUNS[i.k].mag; } else if (i.k === SHIELD) { if (b.shield) continue; take(); b.shield = { ammo: (i.ammo ?? SHIELD_HP) * 0.6 }; } else { if (b.bombs > 1) continue; take(); b.bombs++; } break; }
    if (!lobbyish && b.want?.btn && !b.want.open && b.want.btn.distanceTo(b.p) < 1.25) openChest(b.want);
  }
  poseBot(b, dt);
}
function poseBot(b, dt) {
  const sp = Math.hypot(b.v.x, b.v.z), run = b.air ? 0 : clamp(sp / 5, 0, 1); b.ph += (b.grounded ? sp * 1.35 : b.air ? 0 : 6) * dt; const dive = b.air && !b.chute;
  b.lean = lerp(b.lean, dive ? 1.15 : b.chute ? 0 : 0.22 + run * 0.5, Math.min(1, dt * 7)); const c = Math.cos(b.yaw), s = Math.sin(b.yaw), hb = 0.46 - run * 0.08 + Math.abs(Math.sin(b.ph)) * 0.05 * run, f = b.lean * 0.12;
  b.head.set(b.p.x - s * f, b.p.y + hb, b.p.z - c * f); b.hq.setFromEuler(eu.set(dive ? -0.4 : b.pitch + Math.sin(time * 1.3 + b.i) * 0.05, b.yaw + (sp < 0.5 ? Math.sin(time * 0.7 + b.i * 2) * 0.3 : 0), 0, 'YXZ'));
  for (const i of [0, 1]) {
    const h = b.hands[i], sg = i ? 1 : -1, ph = b.ph + (i ? 0 : Math.PI), gun = !b.air && (i ? b.gun >= 0 : !!b.shield); h.fist = gun || b.chute; let x = sg * 0.33, y = -0.82, z = -0.2, rx = 0, rz = 0;
    if (b.chute) { x = sg * 0.24; y = 0.3; z = -0.05; rx = 1.4; } else if (dive) { x = sg * 0.72; y = 0.02; z = -0.12; rx = 0.2; } else if (gun) { x = i ? 0.27 : -0.2; y = i ? -0.28 : -0.42; z = -0.46; rx = b.pitch; } else if (!b.grounded) { y = -0.15 + Math.sin(ph) * 0.3; z = -0.42; rx = 1; } else { y = -hb - 0.34 + Math.max(0, Math.sin(ph)) * 0.32 * run; z = -0.22 - Math.cos(ph) * 0.34 * run; rz = sg * -0.15; if (b.lookP && sp < 0.4 && i && (state === 'lobby' || state === 'count' || state === 'title')) { y = 0.12; x = 0.42 + Math.sin(time * 9) * 0.1; z = -0.2; rx = 1.4; } }
    t1.set(b.head.x + x * c + z * s, b.head.y + y, b.head.z - x * s + z * c); if (h.p.distanceTo(t1) > 1.2 || gun || b.air) h.p.copy(t1); else h.p.lerp(t1, Math.min(1, dt * 20)); h.q.setFromEuler(eu.set(rx, b.yaw, rz, 'YXZ'));
  }
}

/* ---------- draw everybody and everything ---------- */
const mw = new THREE.Matrix4(), m2 = new THREE.Matrix4(), m3 = new THREE.Matrix4(), FLIP = new THREE.Matrix4().makeScale(-1, 1, 1), mx = new THREE.Matrix4(), one = V(1, 1, 1), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), colr = new THREE.Color();
const inFist = h => t3.set(0, 0.02, -0.03).applyQuaternion(h.q).add(h.p);
const poseMe = () => ({ head: P.head, hq: P.hq, yaw: P.yaw, noHead: !(state === 'title' || flat.third && !renderer.xr.isPresenting), lean: P.leanT ?? (!renderer.xr.isPresenting && flat.third && !P.chute ? P.airT > 0.9 && !P.grounded ? 1 : 0.35 : 0) }); P.torso = () => torsoMatrix(poseMe(), P.T);
function draw() {
  const cnt = itemMesh.map(() => 0), put = (k, p, q, s = 1) => { const m = itemMesh[k]; if (cnt[k] < m.instanceMatrix.count) m.setMatrixAt(cnt[k]++, mx.compose(p, q, t2.set(s, s, s))); };
  near4.begin(); far12.begin(); let ch = 0, ic = 0, rg = 0, sh = 0; const wn = WEAR.map(() => 0), dress = (k, m, col) => { const w = wearMesh[k]; if (wn[k] < w.instanceMatrix.count) { w.setMatrixAt(wn[k], m); w.setColorAt(wn[k]++, colr.set(col)); } }; const third = state === 'title' || flat.third && !renderer.xr.isPresenting;
  const rank = bots.filter(b => b.alive || b.frozen > 0).sort((a, b) => a.p.distanceToSquared(camPos) - b.p.distanceToSquared(camPos)), hi = new Set([P, ...rank.slice(0, 3).filter(b => b.p.distanceTo(camPos) < 14)]);
  for (const c of chars) {
    const vis = c.alive || c.frozen > 0; if (!vis) continue;
    (hi.has(c) ? near4 : far12).set({ fur: c.it ? Math.sin(time * 9 + c.i) > 0 ? 0xff5a14 : 0xff8a2a : c.color, cloth: c.cloth, head: c.head, hq: c.hq, yaw: c.yaw, lean: c.lean, hands: c.hands, ...(c === P ? poseMe() : {}) }, c === P && inCabin(P.p) ? MIRROR : null);
    const on = c === P ? [shop.save.hat, shop.save.face] : c.wearing; mw.compose(c.head, c.hq, one); for (const k of on) if (k >= 0) { if (c !== P || third) dress(k, mw, c.cloth); if (c === P && inCabin(P.p)) dress(k, m2.copy(mw).premultiply(MIRROR).multiply(FLIP), c.cloth); }
    if (!c.air && sh < TOTAL) { t1.copy(c.p).y -= 3; if (c.alive && sweep(c.p, t1, 0.03, t3)) { const f = 0.62 * clamp(1.5 - (c.p.y - t3.y) * 0.45, 0, 1); shadeMesh.setMatrixAt(sh++, mx.compose(t3.setY(t3.y - 0.015), qa.setFromUnitVectors(UPV, normal(t3, nv)), t2.set(f, f, f))); } }
    if (c.chute) { chuteMesh.setMatrixAt(ch, mx.compose(c.head, qa.setFromEuler(eu.set(c.bot ? 0.1 : 0, c.yaw, Math.sin(time * 2 + c.i) * 0.06, 'YXZ')), one)); chuteMesh.setColorAt(ch++, colr.set(c.cloth)); }
    if (c.frozen > 0 && !c.alive && c !== P) iceMesh.setMatrixAt(ic++, mx.compose(c.head, qa.setFromAxisAngle(UPV, c.yaw), one));
    if (c.bot && c.gun >= 0 && !c.air) put(c.gun, c.hands[1].p, c.hands[1].q); if (c.bot && c.shield && !c.air) put(SHIELD, c.hands[0].p, c.hands[0].q);
  }
  near4.flush(); far12.flush();
  const clip = (T, i, k) => { const v = VEST[i], m = itemMesh[k]; if (cnt[k] < m.instanceMatrix.count) m.setMatrixAt(cnt[k]++, mw.compose(v.at, qb.setFromEuler(eu.set(...v.rot)), t2.setScalar(v.size)).premultiply(T)); };
  if (P.alive) { P.torso(); P.vest.forEach((g, i) => { if (g) clip(P.T, i, g.k); }); } for (const b of bots) if (b.alive && b.bombs && b.p.distanceToSquared(camPos) < 900) { torsoMatrix(b, m3); clip(m3, 2, BOMB); if (b.bombs > 1) clip(m3, 4, BOMB); }
  if (P.alive && !P.chute) if (renderer.xr.isPresenting) for (const i of [0, 1]) { if (P.guns[i]) put(P.guns[i].k, P.guns[i].k === BOMB ? inFist(P.hands[i]) : P.hands[i].p, P.hands[i].q); } else { if (P.guns[P.act]) put(P.guns[P.act].k, P.guns[P.act].k === BOMB ? inFist(P.hands[1]) : P.hands[1].p, P.hands[1].q); if (P.guns[P.act]?.k !== SHIELD && P.guns[P.act ^ 1]?.k === SHIELD) put(SHIELD, P.hands[0].p, P.hands[0].q); }
  for (const it of items) { if (it.p.distanceToSquared(camPos) > 8100) continue; qa.setFromAxisAngle(UPV, it.a + time * 1.2); t1.copy(it.p); if (!it.v) { t1.y += 0.24 + Math.sin(time * 2 + it.a) * 0.05; if (rg < 160) { ringMesh.setMatrixAt(rg, mx.makeTranslation(it.p.x, it.p.y - 0.17, it.p.z)); ringMesh.setColorAt(rg++, RINGC[it.k]); } } put(it.k, t1, qa, it.k < 3 ? 1.15 : it.k === BANANA ? 1.3 : it.k === BOMB ? 1.3 : 0.85); }
  for (const c of chests) { if (c.p.distanceToSquared(camPos) > 14400) continue; qa.setFromAxisAngle(UPV, c.a); itemMesh[CHEST_K].setColorAt(cnt[CHEST_K], colr.set(c.open ? 0x2fd36a : Math.sin(time * 4) > 0 ? 0xff3b2a : 0xb81f12)); put(CHEST_K, c.p, qa); const e = 1 - (1 - c.lid) ** 3; put(LID, t1.copy(CHEST.hinge).applyAxisAngle(UPV, c.a).add(c.p), qb.setFromEuler(eu.set(-1.85 * e, c.a, 0, 'YXZ'))); }
  if (camPos.distanceToSquared(SHIP) < 1600) for (const i of shop.items) { mw.compose(i.p, i.q, one).multiply(m2.makeTranslation(0, -WEAR[i.k].y, -0.045)); dress(i.k, mw, 0xe8503a); }
  wearMesh.forEach((m, k) => { m.count = wn[k]; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
  const fin = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }; fin(chuteMesh, ch); fin(iceMesh, ic); fin(ringMesh, rg); fin(shadeMesh, sh);
  let n = 0; for (const s of shots) if (s.k === BOMB) put(BOMB, s.p, qa.setFromEuler(eu.set(time * 9, time * 6, 0))); else if (n < 238) { const l = s.v.length(); ballMesh.setMatrixAt(n++, mx.compose(s.p, qa.setFromUnitVectors(UPV, t1.copy(s.v).divideScalar(l || 1)), t2.set(s.r, s.r * (s.k < 0 ? 1 : 3 + l * 0.05), s.r))); }
  if (renderer.xr.isPresenting) for (const i of [0, 1]) if (xr.h[i].ball) ballMesh.setMatrixAt(n++, mx.compose(t1.set(0, -0.04, -0.06).applyQuaternion(P.hands[i].q).add(P.hands[i].p), qa.identity(), t2.set(0.07, 0.07, 0.07))); fin(ballMesh, n);
  itemMesh.forEach((m, k) => { m.count = cnt[k]; m.instanceMatrix.needsUpdate = true; if (k === CHEST_K) m.instanceColor.needsUpdate = true; });
  bits.forEach((b, i) => { const s = b.s * Math.min(1, b.t * 3); bitMesh.setMatrixAt(i, mx.compose(b.p, qa.identity(), t2.set(s, s, s))); bitMesh.setColorAt(i, colr.set(b.c)); }); fin(bitMesh, bits.length);
}

/* ---------- HUD: one canvas shared by the wrist panel (VR) and the corner map (flat) ---------- */
const FONT = '"Lilita One", "Arial Black", sans-serif', panel = (w, h, pw, ph) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, toneMapped: false })); scene.add(m); return { c, g: c.getContext('2d'), t, m }; };
const map = mapImage(512), wrist = panel(320, 400, 0.13, 0.1625), banner = panel(1024, 256, 1.5, 0.375), board = panel(512, 620, 2.5, 3.03), sign = panel(1024, 300, 3.3, 0.97), chart = panel(512, 620, 2.5, 3.03);
banner.m.material.depthTest = false; banner.m.renderOrder = 10; wrist.m.visible = banner.m.visible = false;
board.m.position.set(SHIP.x + 3.25, SHIP.y + 2.15, SHIP.z - 9.82); chart.m.position.set(SHIP.x - 3.25, SHIP.y + 2.15, SHIP.z - 9.82); sign.m.position.set(SHIP.x, SHIP.y + 3.76, SHIP.z - 9.78);
const mm = $('map').getContext('2d'); $('map').width = $('map').height = 320;
function drawMap(g, x, y, s) {
  g.save(); g.beginPath(); g.roundRect(x, y, s, s, s * 0.07); g.clip(); g.drawImage(map, x, y, s, s); const X = v => x + (v / 400 + 0.5) * s, Y = v => y + (v / 400 + 0.5) * s, R = v => v / 400 * s;
  g.fillStyle = 'rgba(86,70,190,.42)'; g.beginPath(); g.rect(x, y, s, s); g.arc(X(zone.x || 0), Y(zone.z || 0), R(zone.r || 215), 0, 7, true); g.fill('evenodd');
  g.lineWidth = s * 0.012; if (zone.nr) { g.strokeStyle = '#fff'; g.setLineDash([s * 0.03, s * 0.02]); g.beginPath(); g.arc(X(zone.nx), Y(zone.nz), R(zone.nr), 0, 7); g.stroke(); g.setLineDash([]); }
  g.translate(X(P.p.x), Y(P.p.z)); g.rotate(-P.yaw); g.fillStyle = '#ff5a36'; g.strokeStyle = '#fff'; g.lineWidth = s * 0.014; g.beginPath(); g.moveTo(0, -s * 0.05); g.lineTo(s * 0.035, s * 0.036); g.lineTo(0, s * 0.018); g.lineTo(-s * 0.035, s * 0.036); g.closePath(); g.stroke(); g.fill(); g.restore();
}
const clock = () => state !== 'play' ? '' : (zone.shrink ? 'Storm closing ' : zone.ph >= PHASES.length ? '' : 'Storm moves in ') + Math.max(0, Math.ceil(zone.t)) + 's';
const shieldLeft = () => Math.max(0, ...P.guns.map(g => g?.k === SHIELD ? g.ammo / SHIELD_HP : 0));
function drawWrist() {
  const g = wrist.g; g.clearRect(0, 0, 320, 400); g.fillStyle = '#10294a'; g.beginPath(); g.roundRect(0, 0, 320, 400, 26); g.fill(); const I = modes.info(); if (I) { g.fillStyle = '#ffd23c'; g.textAlign = 'center'; g.font = '66px ' + FONT; g.fillText(I[0], 160, 110, 290); g.fillStyle = '#fff'; g.font = '27px ' + FONT; g.fillText(I[1], 160, 170, 290); g.font = '44px ' + FONT; g.fillText(I[2], 160, 240, 290); g.font = '21px ' + FONT; g.fillStyle = '#c4d2e6'; g.fillText('Click left stick: lobby', 160, 345, 290); wrist.t.needsUpdate = true; return; } drawMap(g, 12, 12, 296);
  const bar = (y, v, c) => { g.fillStyle = '#ffffff30'; g.beginPath(); g.roundRect(12, y, 180, 18, 9); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(12, y, Math.max(1, 180 * clamp(v, 0, 1)), 18, 9); g.fill(); }; bar(320, P.hp / 100, '#ff8a3c'); bar(345, shieldLeft(), '#58b8ff');
  g.fillStyle = '#fff'; g.font = '34px ' + FONT; g.textAlign = 'right'; g.fillText(alive() + ' left', 308, 350); g.textAlign = 'left'; g.font = '19px ' + FONT; g.fillText(clock() || shop.save.coins + ' coins', 12, 388); g.textAlign = 'right'; g.fillText(P.guns.map(x => x ? x.k < 3 ? x.ammo : x.k === BOMB ? 'bomb' : 'shield' : '-').join(' | '), 308, 388); wrist.t.needsUpdate = true;
}
function drawMsg() { $('msg').textContent = msg.text; $('sub').textContent = msg.sub; $('banner').classList.toggle('on', msg.t > 0); const g = banner.g; g.clearRect(0, 0, 1024, 256); g.textAlign = 'center'; g.lineJoin = 'round'; const f = (s, y, px) => { g.font = px + 'px ' + FONT; const w = g.measureText(s).width; if (w > 990) g.font = px * 990 / w + 'px ' + FONT; g.strokeStyle = '#10294a'; g.lineWidth = px * 0.22; g.strokeText(s, 512, y); g.fillStyle = '#fff'; g.fillText(s, 512, y); }; f(msg.text, 110, 92); f(msg.sub, 190, 42); banner.t.needsUpdate = true; }
function drawBoards() {
  let g = board.g; g.fillStyle = '#f7f3e6'; g.fillRect(0, 0, 512, 620); g.fillStyle = '#c23c28'; g.fillRect(0, 0, 512, 92); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '50px ' + FONT; g.fillText('How to play', 28, 64);
  const L = [['Move and climb', 'Push and pull with your hands'], ['Arms too short or long?', 'Left stick up or down, in here only'], ['Hold grip in the air', 'Parachute opens. Let go: it closes'], ['Chests', 'Press the red button on the front'], ['Grip near loot, trigger', 'Pick it up, shoot'], ['Your vest', 'Grip at hip, chest or back: store, take'], ['A / X   and   B / Y', 'Reload   and   drop']]; L.forEach(([a, b], i) => { g.fillStyle = '#10294a'; g.font = '30px ' + FONT; g.fillText(a, 28, 138 + i * 70); g.fillStyle = '#44597a'; g.font = '600 24px Arial, sans-serif'; g.fillText(b, 28, 168 + i * 70); }); board.t.needsUpdate = true;
  g = chart.g; g.fillStyle = '#10294a'; g.fillRect(0, 0, 512, 620); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '46px ' + FONT; g.fillText('Pick a landing spot', 28, 62); g.drawImage(map, 16, 96, 480, 480); g.textAlign = 'center'; g.font = '21px ' + FONT; for (const s of SITES) { const x = clamp(16 + (s.x / 400 + 0.5) * 480, 80, 432), y = 96 + (s.z / 400 + 0.5) * 480; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#10294a'; g.strokeText(s.name, x, y); g.fillText(s.name, x, y); } chart.t.needsUpdate = true;
}
let signS = ''; function drawSign() { const s = state === 'count' ? 'Doors open in ' + Math.ceil(doorT) : state === 'play' ? 'JUMP!' : 'Hit the red button to drop'; if (s === signS) return; signS = s; const g = sign.g; g.fillStyle = state === 'play' ? '#1f8a4c' : '#10294a'; g.fillRect(0, 0, 1024, 300); g.fillStyle = '#ffd23c'; g.textAlign = 'center'; g.font = '84px ' + FONT; g.fillText(s, 512, 180); sign.t.needsUpdate = true; }
drawBoards(); document.fonts?.load('40px "Lilita One"').then(() => { signS = ''; drawBoards(); shop.redraw(); modes.draw(); }).catch(() => {});
let hudT = 0; const txt = (id, s) => { const e = $(id); if (e.textContent !== String(s)) e.textContent = s; };
function hud(dt) {
  if (msg.t > 0) { msg.t -= dt; if (msg.t <= 0) $('banner').classList.remove('on'); } for (const f of feed) f.t -= dt; feed = feed.filter(f => f.t > 0); drawSign();
  const X = renderer.xr.isPresenting; wrist.m.visible = X; banner.m.visible = X && msg.t > 0;
  if (X) { // wrist map on the left forearm, message floating ahead
    const h = P.hands[0]; wrist.m.position.set(0.005, 0.075, 0.13).applyQuaternion(qa.copy(h.q).multiply(t4.setFromEuler(eu.set(0, 0, P.guns[0] ? 0 : -0.9)))).add(h.p); wrist.m.lookAt(P.head);
    t1.set(0, 0.12, -1.7).applyQuaternion(P.hq).add(P.head); if (banner.m.position.distanceTo(t1) > 3) banner.m.position.copy(t1); banner.m.position.lerp(t1, Math.min(1, dt * 7)).add(t2.copy(P.v).multiplyScalar(dt)); banner.m.lookAt(P.head);
  }
  hudT -= dt; if (hudT > 0) return; hudT = X ? 0.25 : 0.08; if (X) { drawWrist(); return; }
  const I = modes.info(); $('map').style.visibility = I ? 'hidden' : ''; if (!I) drawMap(mm, 0, 0, 320); txt('left', I ? I[0] : alive() + ' left'); txt('kills', I ? I[1] : P.kills + ' frozen by you'); txt('coins', shop.save.coins); txt('clock', I ? I[2] : clock()); $('home').hidden = state === 'lobby'; for (let i = 0; i < VEST.length; i++) { const v = P.vest[i], e = $('v' + i); e.hidden = !v; if (v) txt('v' + i, i + 3 + ' ' + nameOf(v.k)); } $('hp').style.width = clamp(P.hp, 0, 100) + '%'; $('sh').style.width = clamp(shieldLeft(), 0, 1) * 100 + '%'; txt('hpn', Math.ceil(P.hp));
  const g = P.guns[P.act], o = P.guns[P.act ^ 1]; txt('gun', g ? nameOf(g.k) : 'Snowballs'); txt('ammo', g ? g.k > 2 ? '' : P.load[P.act] > 0 ? 'Reloading' : g.ammo + ' / ' + GUNS[g.k].mag : ''); txt('other', o ? 'Q: ' + nameOf(o.k) : ''); txt('feed', feed.map(f => f.s).join('\n'));
  let h = ''; const aim = aimed(); if (P.heli) h = touch ? 'JUMP up, CHUTE down, USE to get out' : 'Space up, Shift down, E to get out'; else if (state === 'play' && P.alive && !P.grounded && P.airT > 0.9) h = P.chute ? 'Parachute open. Let go to close it' : touch ? 'Hold CHUTE for parachute' : 'Hold SHIFT for parachute'; else if (aim) h = (touch ? 'USE  ' : 'E  ') + aim[1]; else if (state === 'play' && Math.hypot(P.p.x - zone.x, P.p.z - zone.z) > zone.r) h = 'You are in the blizzard. Get inside the circle!'; txt('hint', h);
  $('hitm').style.opacity = P.hitT > 0 ? 1 : 0; $('hurt').style.opacity = clamp(P.hurt * 0.8 + (P.hp < 30 && P.alive ? 0.35 : 0) + (state === 'end' && !P.alive ? 0.7 : 0), 0, 1);
}

/* ---------- storm ---------- */
function stepZone(dt) {
  if (state === 'play' && stateT > 12 && zone.ph < PHASES.length) { zone.t -= dt; const [, sh, r] = PHASES[zone.ph]; if (zone.shrink) { const k = clamp(1 - zone.t / sh, 0, 1); zone.r = lerp(zone.or, r, k); zone.x = lerp(zone.ox, zone.nx, k); zone.z = lerp(zone.oz, zone.nz, k); } if (zone.t <= 0) { if (!zone.shrink) { zone.shrink = true; zone.t = sh; zone.ox = zone.x; zone.oz = zone.z; zone.or = zone.r; if (P.alive) { say('THE BLIZZARD IS CLOSING IN', 'Get inside the white circle on your map', 3); snd('beep'); } } else { zone.shrink = false; zone.ph++; if (zone.ph < PHASES.length) { zone.t = PHASES[zone.ph][0]; nextZone(); } } } }
  if (state === 'play') for (const c of chars) if (c.alive && !(c.bot ? c.air || c.jump > 0 : P.p.y > 90)) { if (Math.hypot(c.p.x - zone.x, c.p.z - zone.z) > zone.r) hurt(c, PHASES[Math.min(zone.ph, 4)][3] * dt, null, true); else if (inSea(c.p.x, c.p.z) && c.p.y < 0.6) hurt(c, 6 * dt, null, true); }
}

/* ---------- main loop ---------- */
const camPos = V(), fogC = [new THREE.Color(0xcfdeee), new THREE.Color(0xb9cbe2)]; let inStorm = 0, lastT = 0;
function heroPose(dt) { // title screen: the troop skydiving over the island
  const c = V(48, 66, 112); P.p.copy(c).y += Math.sin(time * 1.1) * 0.12; P.head.copy(P.p); P.yaw = -2.5 + Math.sin(time * 0.6) * 0.1; P.hq.setFromEuler(eu.set(0.12 + Math.sin(time * 0.9) * 0.06, P.yaw + Math.sin(time * 0.5) * 0.18, Math.sin(time * 0.7) * 0.08, 'YXZ')); P.leanT = 0.75; P.airT = 5; P.grounded = false;
  for (const i of [0, 1]) { const g = i ? 1 : -1, h = P.hands[i]; h.p.set(g * 0.56, 0.16 + Math.sin(time * 5 + i) * 0.03, -0.12).applyAxisAngle(UPV, P.yaw).add(P.head); h.q.setFromEuler(eu.set(1.0, P.yaw, g * -0.3, 'YXZ')); }
  bots.forEach((b, i) => { b.air = true; b.chute = i % 3 === 0; b.p.set(c.x - 5 - (i * 2.7) % 13 - (i % 4), c.y - 3.5 + (i * 3.1) % 8 + Math.sin(time + i) * 0.3, c.z - 5 - (i * 4.3) % 17); b.yaw = P.yaw + Math.sin(i) * 0.5; b.v.set(0, 0, 0); b.alive = true; poseBot(b, dt); });
}
function tick(ms, frame) {
  const real = Math.min((ms - lastT) / 1000 || 0.016, 0.1); lastT = ms; const dt = Math.min(real, 0.05); step(dt, frame); renderer.render(scene, camera);
}
function step(dt, frame) {
  time += dt; stateT += dt; const X = renderer.xr.isPresenting;
  for (const i of [0, 1]) { P.cd[i] -= dt; P.recoil[i] *= Math.exp(-14 * dt); if (P.load[i] > 0) { P.load[i] -= dt; if (P.load[i] <= 0) { P.load[i] = 0; if (P.guns[i]) { P.guns[i].ammo = GUNS[P.guns[i].k].mag; snd('load'); buzz(i, 0.4, 40); } } } } P.hurt *= Math.exp(-4 * dt); P.hitT -= dt;
  stepItems(dt);
  if (state === 'title') heroPose(dt);
  else {
    if (X) updateXR(frame, dt); else if (P.alive) updateFlat(dt); modes.step(dt, { hub: state === 'lobby' && P.p.y > HUB.y }); if (!arcade()) for (const b of bots) updateBot(b, dt); if (state === 'play' || state === 'end') { const h = P.heli, c = h && h.p.clone(); helis.step(dt); if (h && P.heli === h) { c.subVectors(h.p, c); for (const v of [P.p, P.head, P.hands[0].p, P.hands[1].p]) v.add(c); if (X) { rig.position.add(c); xr.prev.add(c); } } } helis.show(!arcade()); shop.step(dt, P.hands); stepShots(dt); stepZone(dt);
    if (state === 'count') { const a = Math.ceil(doorT); doorT -= dt; if (Math.ceil(doorT) !== a) snd('beep'); if (doorT <= 0) openDoor(); }
    if (state === 'play' && stateT > 25 && world.floorPrim.on) { world.floorPrim.on = world.floor.visible = false; if (inCabin(P.p)) say('TIME TO GO!', X ? 'Hold GRIP to open your parachute' : 'Hold SHIFT to open your parachute', 4); }
    if (state === 'play' && stateT > 40 && P.alive && indoors(P.p)) { P.p.set(SHIP.x, SHIP.y - 4, SHIP.z - 16); P.v.set(0, 0, 0); if (X) xr.fresh = true; }
    if ((state === 'lobby' || state === 'count') && P.p.y < SHIP.y - 6) spawnP();
    if (state === 'end') { if (place === 1 && Math.random() < dt * 14) burst(t1.copy(P.head).add(V(rnd(-3, 3), 2, rnd(-3, 3))).clone(), 8, pick(CLOTH), 3); if (stateT > 7) toLobby(); }
  }
  for (const c of chars) if (c.frozen > 0) { c.frozen -= dt; if (c.frozen <= 0 && c.bot) burst(c.p, 16, 0x9fe3ff, 4, 0.12); }
  bits = bits.filter(b => { b.t -= dt; b.v.y -= 7 * dt; b.p.addScaledVector(b.v, dt); return b.t > 0; });
  // camera
  if (!X) { rig.rotation.y = 0; if (state === 'title') { const a = 0.18 + Math.sin(time * 0.25) * 0.12, wide = innerWidth > innerHeight; rig.position.set(P.p.x + Math.sin(a) * 2.1 + 0.35, 66.35, P.p.z + Math.cos(a) * 2.1); camera.position.set(0, 0, 0); camera.lookAt(P.p.x - (wide ? 0.75 : 0), wide ? 65.8 : 65.35, P.p.z); camera.fov = wide ? 52 : 74; } else { rig.position.copy(P.head); camera.position.set(0, 0, 0); camera.quaternion.copy(P.hq); if (flat.third) { t1.set(0.35, 0.25, 2.6).applyQuaternion(P.hq).add(P.head); sweep(P.head, t1, 0.2, rig.position); } camera.fov = lerp(camera.fov, look.zoom && P.guns[P.act]?.k < 3 ? P.guns[P.act].k === 2 ? 18 : 48 : 78, Math.min(1, dt * 14)); } camera.updateProjectionMatrix(); }
  else rig.updateMatrixWorld(true);
  if (state !== 'title') P.leanT = undefined;
  rig.updateMatrixWorld(true); X ? camPos.copy(P.head) : camera.getWorldPosition(camPos);
  // scenery
  for (const [i, p] of world.props.entries()) p.rotation.z += dt * 16 * (i ? 1 : -1); world.sky.position.copy(camPos).setY(0); world.sky.material.uniforms.uT.value = time;
  world.cloudAt.forEach((c, i) => { c.z += dt * 5; if (c.z > SHIP.z + 260) c.z -= 520; world.clouds.setMatrixAt(i, mx.compose(c, qa.setFromAxisAngle(UPV, i), t2.set(1, 1, 1).multiplyScalar(0.8 + (i % 4) * 0.3))); }); world.clouds.instanceMatrix.needsUpdate = true;
  storm.visible = zone.r > 0 && state !== 'title' && !arcade(); storm.position.set(zone.x || 0, 60, zone.z || 0); storm.scale.set(zone.r || 1, 1, zone.r || 1); storm.material.uniforms.t.value = time; storm.material.uniforms.r.value = zone.r || 1;
  const o = state !== 'title' && !arcade() && camPos.y < 95 && Math.hypot(camPos.x - zone.x, camPos.z - zone.z) > zone.r ? 1 : 0; inStorm += (o - inStorm) * Math.min(1, dt * 3); scene.fog.color.lerpColors(fogC[0], fogC[1], inStorm); scene.fog.near = lerp(130, 2, inStorm); scene.fog.far = lerp(720, 55, inStorm); world.sky.material.uniforms.uS.value = inStorm;
  const w = snow.material.uniforms; w.o.value.copy(camPos); w.w.value.x += dt * (1 + inStorm * 16); w.w.value.y -= dt * (2.2 + inStorm * 3); w.w.value.z += dt * (0.6 + inStorm * 7); w.s.value = 1 + inStorm; snow.visible = !indoors(camPos);
  if (windGain) windGain.gain.value = state === 'title' ? 0.05 : clamp(P.v.length() * 0.011 + inStorm * 0.3 + 0.015, 0, 0.4) * (indoors(P.p) ? 0.3 : 1);
  draw(); hud(dt);
}
const modes = new Modes({ scene, P, bots, shop, snd, say, burst, teleport, moveBot, poseBot, toLobby, isXR: () => renderer.xr.isPresenting, setState: s => { state = s; stateT = 0; shots = []; items = []; P.guns = [null, null]; for (const i of shop.items) if (i.hand >= 0) shop.goHome(i); } });
const helis = new Helis({ scene, P, snd, burst, say, hurt, look, explode: (at, by) => boom({ by: by || null, k: -1 }, at), help: () => renderer.xr.isPresenting ? 'Left stick: fly. Right stick: turn, up and down. B or Y: get out' : touch ? 'Left thumb: fly. JUMP up, CHUTE down, USE to get out' : 'WASD: fly. Space up, Shift down, E to get out' });
renderer.setAnimationLoop(tick);

/* ---------- input and menus ---------- */
const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches, cv = renderer.domElement; document.body.classList.toggle('touch', touch);
function begin() { audioOn(); document.body.className = 'playing' + (touch ? ' touch' : ''); toLobby(); }
$('play').onclick = () => { begin(); lock(); };
function lock() { if (touch) return; try { cv.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look instead */ } }
document.addEventListener('pointerlockchange', () => { look.lock = document.pointerLockElement === cv; if (!look.lock) { keys.fire = false; look.zoom = false; } });
addEventListener('keydown', e => { if (state === 'title') return; if (['Space', 'Tab', 'ShiftLeft'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyV' && !e.repeat) flat.third = !flat.third; keys[e.code] = true; }); addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const turn = (x, y) => { const k = camera.fov / 78; look.yaw -= x * k; look.pitch = clamp(look.pitch - y * k, -1.5, 1.5); }; let drag = null;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => { if (touch || state === 'title') return; if (!look.lock) lock(); if (e.button === 0) keys.fire = true; if (e.button === 2) look.zoom = true; drag = 1; }); addEventListener('mouseup', e => { if (e.button === 0) keys.fire = false; if (e.button === 2) look.zoom = false; drag = null; });
addEventListener('mousemove', e => { if (touch || state === 'title') return; if (look.lock || drag) turn(e.movementX * 0.0023, e.movementY * 0.0023); });
{ // phones and tablets: left thumb moves, right thumb looks
  const T = {}; cv.addEventListener('pointerdown', e => { if (!touch || state === 'title') return; cv.setPointerCapture(e.pointerId); T[e.pointerId] = { l: e.clientX < innerWidth * 0.42, x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointermove', e => { const t = T[e.pointerId]; if (!t) return; if (t.l) { joy.x = clamp((e.clientX - t.x) / 50, -1, 1); joy.y = clamp((e.clientY - t.y) / 50, -1, 1); } else { turn((e.clientX - t.x) * 0.006, (e.clientY - t.y) * 0.006); t.x = e.clientX; t.y = e.clientY; } });
  const up = e => { if (T[e.pointerId]?.l) joy.x = joy.y = 0; delete T[e.pointerId]; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  for (const b of document.querySelectorAll('[data-k]')) { const k = b.dataset.k; b.addEventListener('pointerdown', e => { e.preventDefault(); keys[k] = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { keys[k] = false; }); }
}
// VR
const vr = $('vr'), note = $('vrnote');
(async () => { let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { /* blocked by the page host */ } vr.hidden = !ok; note.hidden = ok; if (self !== top) note.textContent = 'VR cannot start inside this page. Put the game on its own web link and open that in your headset.'; $('play').classList.toggle('second', ok); })();
vr.onclick = async () => { audioOn(); try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }); s.addEventListener('end', () => { state = 'title'; document.body.className = touch ? 'touch' : ''; P.guns = [null, null]; resize(); }); await renderer.xr.setSession(s); s.updateTargetFrameRate?.(72)?.catch?.(() => {}); document.body.className = 'playing'; begin(); } catch (e) { note.hidden = false; note.textContent = 'VR could not start: ' + e.message; } };
window.game = { P, bots, shop, modes, helis, vestKey, slotNear, vestAt, teleport, chests, openChest, aimed, use, throwBomb, near4, far12, renderer, scene, keys, look, flat, xr, rig, step, heightAt, sdf, get state() { return state; }, get zone() { return zone; }, get items() { return items; }, get shots() { return shots; }, get stateT() { return stateT; }, pressStart, openDoor, toLobby, say };
$('load').remove();
