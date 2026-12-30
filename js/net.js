// Private rooms: one player hosts, friends join with a six-letter code. Devices talk straight to each other (WebRTC);
// the free PeerJS service is only used to introduce them. Nothing is listed publicly: without the code nobody can find a room.
import './peerjs.min.js'; // MIT licence, see peerjs.LICENSE.txt
const { Peer } = window;
const LETTERS = 'BCDFGHJKMNPQRSTVWXYZ23456789', PRE = 'frostmonkeys-r3-', VER = 3; // no vowels, so codes never spell anything
export const CODE = { letters: LETTERS, len: 6, clean: s => [...String(s).toUpperCase()].filter(c => LETTERS.includes(c)).join('').slice(0, 6) }, ROOM = 8;
// Names are picked from these lists and sent as numbers, so nobody can type a real name or anything nasty.
const FIRST = ['Turbo', 'Sneaky', 'Muddy', 'Lucky', 'Captain', 'Rusty', 'Dizzy', 'Mighty', 'Sleepy', 'Rocket', 'Major', 'Fuzzy', 'Brave', 'Jumpy', 'Sergeant', 'Wild'], LAST = ['Mango', 'Coconut', 'Banana', 'Peanut', 'Pretzel', 'Waffle', 'Pickle', 'Noodle', 'Biscuit', 'Papaya', 'Muffin', 'Taco', 'Walnut', 'Pancake', 'Kiwi', 'Nugget'];
export const nameOfPair = n => FIRST[(n?.[0] | 0) & 15] + ' ' + LAST[(n?.[1] | 0) & 15];
const newCode = () => [...crypto.getRandomValues(new Uint32Array(6))].map(v => LETTERS[v % LETTERS.length]).join('');
const WHY = { full: 'That room is full (' + ROOM + ' players)', old: 'You and your friend have different versions of the game. Reload the page on both' };

export class Net {
  constructor(h) { // h: { me(), joined(entry), left(slot), message(slot, msg), closed(why), changed(), audio() }
    Object.assign(this, h); this.clear(); this.stream = null; this.mic = false; this.muted = new Set();
  }
  clear() { this.state = 'off'; this.host = false; this.slot = 0; this.code = ''; this.error = ''; this.roster = []; this.links = new Map(); this.up = null; this.out = new Map(); this.voices = new Map(); this.waiting = []; }
  get on() { return this.state === 'on'; }
  fail(why) { const was = this.on; this.close(); this.error = why; this.changed(); if (was) this.closed(why); }
  peer(id) {
    const p = this.p = new Peer(id, { debug: 0, ...window.PEER_OPTIONS }); clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.p === p && !this.on) this.fail('Could not connect. Check your internet and try again'); }, 20000);
    p.on('error', e => { if (this.p !== p) return; const k = e.type; if (k === 'unavailable-id' && this.host) { p.destroy(); this.make(); } else if (k === 'peer-unavailable') { if (!this.on) this.fail('No room with that code. Check it with your friend'); } else if (k === 'browser-incompatible') this.fail('This browser cannot connect to friends'); else if (!this.on) this.fail('Could not reach the connection service. Try again in a minute'); });
    p.on('disconnected', () => { if (this.p === p && !p.destroyed && this.on) setTimeout(() => { if (this.p === p && !p.destroyed && p.disconnected) p.reconnect(); }, 3000); }); // friends already here stay connected
    p.on('call', c => this.ring(c)); return p;
  }
  make() { // host a new room
    this.close(); this.state = 'busy'; this.host = true; this.code = newCode(); this.changed(); const p = this.peer(PRE + this.code);
    p.on('open', id => { if (this.p !== p || this.on) return; clearTimeout(this.timer); this.state = 'on'; this.roster = [{ s: 0, id, ...this.me() }]; this.changed(); this.joined(null); this.callAll(); });
    p.on('connection', c => {
      let slot = -1; c.on('data', d => { const m = parse(d); if (!m || this.p !== p) return;
        if (slot < 0) {
          if (m.t !== 'hi') return; const no = why => { c.send(JSON.stringify({ t: 'no', why })); setTimeout(() => c.close(), 800); }; if (m.v !== VER) return no('old'); if (this.roster.length >= ROOM) return no('full');
          for (slot = 15; this.links.has(slot);) slot--; this.links.set(slot, c); const e = { s: slot, id: c.peer, ...tidy(m.me) }; this.roster.push(e); c.send(JSON.stringify({ t: 'ok', slot, who: this.roster })); this.tellWho(); this.joined(e); this.callAll(); this.changed();
        } else if (m.t === 'me') { const e = this.roster.find(r => r.s === slot); Object.assign(e, tidy(m.me)); this.tellWho(); this.joined(e); this.changed(); } else this.message(slot, m); });
      const gone = () => { if (slot < 0 || this.links.get(slot) !== c) return; this.links.delete(slot); this.roster = this.roster.filter(r => r.s !== slot); this.hush(c.peer); this.tellWho(); this.left(slot); this.changed(); }; c.on('close', gone); c.on('error', gone); this.watch(c, gone);
    });
  }
  join(code) {
    code = CODE.clean(code); if (code.length < CODE.len) { this.error = 'A room code has ' + CODE.len + ' letters and numbers'; return this.changed(); }
    this.close(); this.state = 'busy'; this.code = code; this.changed(); const p = this.peer();
    p.on('open', () => {
      if (this.p !== p || this.up) return; const c = this.up = p.connect(PRE + code, { reliable: true, serialization: 'raw' }); c.on('open', () => c.send(JSON.stringify({ t: 'hi', v: VER, me: this.me() })));
      c.on('data', d => { const m = parse(d); if (!m || this.p !== p) return; this.heard = performance.now(); if (m.t === 'no') return this.fail(WHY[m.why] || 'You could not join that room'); if (m.t === 'ok') { clearTimeout(this.timer); this.state = 'on'; this.slot = clampSlot(m.slot); this.who(m.who); this.joined(null); } else if (m.t === 'who') this.who(m.who); else if (this.on) this.message(0, m); });
      const gone = () => { if (this.p === p && this.up === c) this.fail(this.on ? 'The host left, so the room closed' : 'Could not connect to that room. Try again'); }; c.on('close', gone); c.on('error', gone); this.watch(c, gone);
    });
  }
  watch(c, gone) { c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') gone(); }); }
  who(list) { // friends: the host says who is here
    const old = this.roster; this.roster = (Array.isArray(list) ? list : []).slice(0, ROOM).map(e => ({ s: clampSlot(e.s), id: String(e.id), ...tidy(e) })); for (const e of old) if (!this.roster.some(r => r.id === e.id)) { this.hush(e.id); this.left(e.s); }
    for (const e of this.roster) if (e.s !== this.slot) this.joined(e); this.waiting = this.waiting.filter(c => !this.answer(c)); this.callAll(); this.changed();
  }
  tellWho() { this.all({ t: 'who', who: this.roster }); }
  refresh() { if (!this.on) return; const me = this.me(), e = this.roster.find(r => r.s === this.slot); if (!e || JSON.stringify(tidy(me)) === JSON.stringify(tidy(e))) return; Object.assign(e, tidy(me)); if (this.host) this.tellWho(); else this.send({ t: 'me', me }); }
  send(m) { if (this.up?.open) this.up.send(JSON.stringify(m)); }                                   // friend to host
  to(slot, m) { const c = this.links.get(slot); if (c?.open) c.send(JSON.stringify(m)); }           // host to one friend
  all(m, except) { if (!this.links.size) return; const s = JSON.stringify(m), live = m.t === 's'; for (const [k, c] of this.links) if (k !== except && c.open && !(live && c.dataChannel?.bufferedAmount > 60000)) c.send(s); } // host to everybody; skips snapshots on a clogged line
  close() { clearTimeout(this.timer); for (const id of [...this.voices.keys()]) this.hush(id); const p = this.p; this.p = null; p?.destroy(); const m = this.mic; this.clear(); this.mic = m; }
  leave() { this.close(); this.micOff(); this.changed(); this.closed(''); }

  /* voice: whoever turns their microphone on calls everybody else; the others just listen */
  async setMic(on) {
    this.micError = ''; if (on && !this.stream) { try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { this.micError = e.name === 'NotFoundError' ? 'No microphone found' : 'The microphone is blocked. Allow it in your browser, then try again'; this.mic = false; this.changed(); return; } }
    this.mic = on; for (const t of this.stream?.getAudioTracks() || []) t.enabled = on; this.callAll(); this.changed();
  }
  micOff() { this.mic = false; for (const t of this.stream?.getTracks() || []) t.stop(); this.stream = null; }
  callAll() { if (!this.on || !this.stream) return; for (const e of this.roster) if (e.s !== this.slot && !this.out.has(e.id)) { const c = this.p.call(e.id, this.stream); if (!c) continue; this.out.set(e.id, c); c.on('close', () => { if (this.out.get(e.id) === c) this.out.delete(e.id); }); } }
  ring(c) { if (!this.answer(c)) { this.waiting.push(c); setTimeout(() => { if (this.waiting.includes(c)) { this.waiting = this.waiting.filter(x => x !== c); c.close(); } }, 8000); } } // only people in this room get through
  answer(c) { if (!this.on || !this.roster.some(r => r.id === c.peer)) return false; c.on('stream', s => this.hear(c.peer, s)); c.answer(); return true; }
  hear(id, stream) {
    const ac = this.audio(); if (!ac || this.voices.get(id)?.stream === stream) return; this.voices.get(id)?.src.disconnect(); const el = new Audio(); el.srcObject = stream; el.muted = true; el.play().catch(() => {}); // some browsers need an element to pull the sound through
    const src = ac.createMediaStreamSource(stream), gain = ac.createGain(), pan = ac.createStereoPanner ? ac.createStereoPanner() : null; gain.gain.value = 0; src.connect(gain); if (pan) gain.connect(pan).connect(ac.destination); else gain.connect(ac.destination); this.voices.set(id, { stream, el, src, gain, pan });
  }
  hush(id) { this.out.get(id)?.close(); this.out.delete(id); const v = this.voices.get(id); if (v) { v.src.disconnect(); v.gain.disconnect(); v.el.srcObject = null; this.voices.delete(id); } }
  place(id, vol, pan) { const v = this.voices.get(id); if (!v) return; v.gain.gain.value = this.muted.has(id) ? 0 : vol; if (v.pan) v.pan.pan.value = pan; }
  toggleMute(id) { this.muted.has(id) ? this.muted.delete(id) : this.muted.add(id); this.changed(); }
}
const clampSlot = s => Math.max(0, Math.min(15, s | 0)), parse = d => { try { const m = JSON.parse(typeof d === 'string' ? d : new TextDecoder().decode(d)); return m && typeof m === 'object' ? m : null; } catch { return null; } };
const tidy = e => ({ n: [(e?.n?.[0] | 0) & 15, (e?.n?.[1] | 0) & 15], fur: (e?.fur | 0) & 0xffffff, wear: [0, 1].map(i => Math.max(-1, Math.min(40, e?.wear?.[i] | 0))) });
