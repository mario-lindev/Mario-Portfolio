// Every sound is made here from sine waves and noise: no recordings. The air of the city stays silent until the visitor turns sound on; the things they touch may sound before that.
import {uniforms} from './palette.js';
const RATE = 32000, LOW = 29, STEP = 4, KEYS = 18, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// One piano note, both ears, worked out in a worker so that the picture never stops. Three strings a key, a little out of tune with each other: that is where the slow swell and the long second half of the note come from.
function strings(rate, low, step, keys){
  const TAU = Math.PI * 2, make = midi => {
    const f = 440 * 2 ** ((midi - 69) / 12), secs = Math.min(7.5, 3 + 330 / f), n = Math.floor(secs * rate), out = [new Float32Array(n), new Float32Array(n)], stiff = 9e-5 * 2 ** ((midi - 40) / 13), most = Math.min(34, Math.floor(rate * .43 / f));
    let seed = midi * 7919 + 1; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let k = 1; k <= most; k++) {
      const fk = f * k * Math.sqrt(1 + stiff * k * k); if (fk > rate * .44) break;
      // The hammer strikes an eighth of the way along the string, and its felt swallows the high overtones.
      const a = (Math.abs(Math.sin(k * Math.PI / 7.9)) + .06) * Math.exp(-k * (.04 + midi * .0031)) / k ** .6, fast = (.75 + midi * .0165) * (1 + k * .22), slow = fast * .19;
      for (const [cents, share] of [[-.55, .36], [.1, .38], [.7, .26]]) {
        const w = TAU * fk * 2 ** (cents / 1200) / rate, c = 2 * Math.cos(w), kf = Math.exp(-fast / rate), ks = Math.exp(-slow / rate);
        for (let ear = 0; ear < 2; ear++) { const d = out[ear], ph = r() * .9 + ear * .5 * r(), lean = 1 + (ear ? 1 : -1) * (.5 - (midi - 29) / 68) * .22; let s1 = Math.sin(ph - w), s2 = Math.sin(ph - 2 * w), ef = a * share * .7 * lean, es = a * share * .3 * lean; for (let i = 0; i < n; i++) { const s = c * s1 - s2; s2 = s1; s1 = s; d[i] += s * (ef + es); ef *= kf; es *= ks; } }
      }
    }
    // The knock of the key and the wood behind it.
    for (const d of out) { let lp = 0, l2 = 0; for (let i = 0; i < 2600; i++) { lp += (r() * 2 - 1 - lp) * .12; l2 += (lp - l2) * .2; d[i] += l2 * .5 * Math.exp(-i / 420); } }
    let top = 0; for (const d of out) for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i])); const rise = Math.round(rate * .0022), fall = rate * .5;
    for (const d of out) for (let i = 0; i < n; i++) d[i] *= .8 / top * Math.min(1, i / rise) * Math.min(1, (n - i) / fall);
    return out;
  };
  return {make, midi: i => low + i * step, keys};
}

export function createSound(E){
  let ac = null, out, wet, dry, air, noise, wanted = null, beds = null, voices = 0, clock = 0; const piano = [], next = {gull: 4, horn: 7, wave: 0, night: 0}, queue = [];
  // The notes are prepared before the first click, one at a time.
  const text = `const S=(${strings})(${RATE},${LOW},${STEP},${KEYS});const order=[...Array(${KEYS}).keys()].sort((a,b)=>Math.abs(a-7)-Math.abs(b-7));for(const i of order){const o=S.make(S.midi(i));postMessage([i,o],o.map(d=>d.buffer))}close()`;
  try { const url = URL.createObjectURL(new Blob([text], {type: 'text/javascript'})), w = new Worker(url); w.onmessage = m => { queue[m.data[0]] = m.data[1]; }; w.onerror = () => slow(); } catch { slow(); }
  function slow(){ const S = strings(RATE, LOW, STEP, KEYS); let i = 0; const go = () => { if (i < KEYS) { queue[i] ??= S.make(S.midi(i)); i++; setTimeout(go, 120); } }; go(); }
  const key = i => { if (!piano[i] && queue[i]) { const [l, r] = queue[i], b = ac.createBuffer(2, l.length, RATE); b.copyToChannel(l, 0); b.copyToChannel(r, 1); piano[i] = b; queue[i] = null; } return piano[i]; };
  function start(){
    if (ac) return true; ac = E.audio?.(); if (!ac) return false;
    out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.knee.value = 12; out.ratio.value = 6; out.attack.value = .004; out.release.value = .3; const last = ac.createGain(); last.gain.value = .8; out.connect(last).connect(ac.destination);
    dry = ac.createGain(); dry.gain.value = .85; dry.connect(out);
    // A wide, soft room: the drowned cathedral.
    const n = Math.floor(ac.sampleRate * 3.8), ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += (Math.random() * 2 - 1 - l) * (.46 - .4 * t); d[i] = l * Math.exp(-t * 5) * Math.min(1, i / 700); } }
    wet = ac.createConvolver(); wet.buffer = ir; const g = ac.createGain(); g.gain.value = .7; wet.connect(g).connect(out);
    noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    air = ac.createGain(); air.gain.value = 0; air.connect(out); if (wanted) setSound(true); return true;
  }
  const can = () => wanted !== false && start();
  const env = (peak, attack, decay, to = dry, at = ac.currentTime) => { const g = ac.createGain(); g.gain.setValueAtTime(1e-4, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(1e-4, at + attack + decay); g.connect(to); return g; };
  const hiss = (type, f, q, peak, attack, decay, to = dry, at = ac.currentTime) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(peak, attack, decay, to, at)); s.start(at, Math.random() * 3); s.stop(at + attack + decay + .05); return b; };
  const tone = (type, f0, f1, peak, attack, decay, to = dry, at = ac.currentTime) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + attack + decay); o.connect(env(peak, attack, decay, to, at)); o.start(at); o.stop(at + attack + decay + .05); };
  // The bed of the city: wind, water, the bridge's cables humming in the wind, crickets at night.
  function build(){
    const loop = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = rnd(.8, 1.1); b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(air); s.start(0, Math.random() * 3); return {b, g}; };
    const wind = loop('lowpass', 420, .4), high = loop('bandpass', 1500, .7), sea = loop('lowpass', 700, .3), wire = ac.createGain(); wire.gain.value = 0; wire.connect(air); wire.connect(wet);
    for (const [f, a, v] of [[73.4, .5, .11], [110.2, .34, .17], [146.6, .16, .07], [220.5, .05, .23]]) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.frequency.value = f; g.gain.value = a; l.frequency.value = v; lg.gain.value = a * .6; l.connect(lg).connect(g.gain); o.connect(g).connect(wire); o.start(); l.start(); }
    beds = {wind, high, sea, wire};
  }
  function setSound(on){ wanted = !!on; if (!start()) return; if (on && !beds) build(); const t = ac.currentTime; air.gain.cancelScheduledValues(t); air.gain.setTargetAtTime(on ? .5 : 0, t, on ? 1.2 : .2); dry.gain.setTargetAtTime(on ? .85 : 0, t, .1); }
  function gull(){
    const t = ac.currentTime, p = ac.createStereoPanner(), far = rnd(.25, .9); p.pan.value = rnd(-.9, .9); p.connect(air); const w = ac.createGain(); w.gain.value = .5; p.connect(w).connect(wet); const base = rnd(880, 1120), n = 2 + Math.random() * 5 | 0;
    for (let i = 0; i < n; i++) { const at = t + i * rnd(.27, .36) + (i ? .12 : 0), long = i ? .2 : .42; for (const [m, a] of [[1, .045], [2.01, .024], [3.02, .01]]) { const o = ac.createOscillator(); o.type = 'triangle'; const f = o.frequency; f.setValueAtTime(base * m * .82, at); f.linearRampToValueAtTime(base * m * 1.38, at + long * .3); f.exponentialRampToValueAtTime(base * m * .86, at + long); o.connect(env(a * far, long * .18, long * .8, p, at)); o.start(at); o.stop(at + long + .1); } }
  }
  function horn(){ const t = ac.currentTime; for (const [f, at, len] of Math.random() < .5 ? [[82.4, 0, 2.6]] : [[123.5, 0, 1.3], [98, 1.5, 2.2]]) { const lp = ac.createBiquadFilter(), g = ac.createGain(), d = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 420; g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(.022, t + at + .35); g.gain.setValueAtTime(.022, t + at + len); g.gain.linearRampToValueAtTime(0, t + at + len + .6); d.gain.value = .2; lp.connect(g); g.connect(d).connect(air); g.connect(wet); for (const c of [-3, 0, 4]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; o.connect(lp); o.start(t + at); o.stop(t + at + len + .7); } } }
  function cricket(){ const t = ac.currentTime, f = rnd(4100, 4700), p = ac.createStereoPanner(); p.pan.value = rnd(-.8, .8); p.connect(air); for (let i = 0; i < 9; i++) tone('sine', f, f * .99, .0065, .008, .03, p, t + i * .055); }
  return {
    setSound, horn, gull, cricket, get on(){ return !!wanted; }, get ready(){ return piano.filter(Boolean).length + queue.filter(Boolean).length; },
    // near: 0..1 how close the visitor is to the bridge; shore: how close to the water.
    update(dt, near = 0, shore = .5){
      clock += dt; if (!ac) { if (wanted) setSound(true); return; } if (!wanted || !beds) return;
      const now = ac.currentTime, night = uniforms.uFlip.value, fog = uniforms.uFogAmt.value, gust = .5 + .5 * Math.sin(clock * .23) * Math.sin(clock * .071 + 2);
      if ((next.wave -= dt) < 0) { next.wave = .3; const set = (p, v) => p.setTargetAtTime(v, now, .6), up = clamp(E.camera.position.y / 6); set(beds.wind.g.gain, .035 + .05 * gust + .06 * up); set(beds.wind.b.frequency, 240 + 380 * gust); set(beds.high.g.gain, (.004 + .015 * gust * gust) * (1 - .6 * night)); set(beds.sea.g.gain, (.02 + .13 * shore) * (.4 + .6 * Math.sin(clock * .55) ** 2)); set(beds.wire.gain, .03 * near * (.4 + .6 * gust)); }
      if ((next.gull -= dt) < 0) { next.gull = rnd(9, 26); if (night < .3 && shore > .1) gull(); }
      if ((next.horn -= dt) < 0) { next.horn = rnd(28, 55); if (fog > .45 || night > .5) horn(); }
      if ((next.night -= dt) < 0) { next.night = rnd(.7, 2.4); if (night > .6) cricket(); }
    },
    piano(midi, loud = .5, pan = 0, at = 0){ if (!can() || voices > 44) return false; const k = clamp(Math.round((midi - LOW) / STEP), 0, KEYS - 1) | 0, b = key(k); if (!b) return false; const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), p = ac.createStereoPanner(); s.buffer = b; s.playbackRate.value = 2 ** ((midi - LOW - k * STEP) / 12); f.type = 'lowpass'; f.Q.value = .4; f.frequency.value = 900 + 6400 * loud; g.gain.value = .5 * loud; p.pan.value = clamp(pan, -1, 1); s.connect(f).connect(g).connect(p); p.connect(dry); p.connect(wet); s.start(ac.currentTime + at); voices++; s.onended = () => voices--; return true; },
    bounce(v, near = 1){ if (near < .03 || !can()) return; const a = Math.min(1, v / 8) * near; tone('sine', 128 + v * 4, 62, .5 * a, .002, .13); tone('triangle', 410, 330, .16 * a, .001, .06); hiss('lowpass', 900, .5, .25 * a, .001, .05); },
    lid(open){ if (can()) { hiss('bandpass', open ? 1300 : 700, 2.5, .3, .002, .06); tone('triangle', open ? 420 : 260, 190, .16, .001, .07); if (open) hiss('bandpass', 2300, .5, .045, .25, 1.6); } },
    // Paper creaks while the stone is pressed, then the thud of it.
    press(){ if (can()) hiss('bandpass', 700, 1.2, .14, .5, .5); },
    stamp(v = 1){ if (can()) { tone('sine', 120, 46, .7 * v, .002, .3); tone('sine', 245, 150, .5 * v, .001, .12); tone('triangle', 520, 390, .16 * v, .001, .05); hiss('lowpass', 1100, .6, .7 * v, .001, .09); hiss('bandpass', 1900, .8, .08, .01, .3); tone('sine', 70, 36, .3 * v, .003, .6, wet); } },
    carve(){ if (can()) hiss('bandpass', rnd(2000, 3000), 2.4, .4, .004, .09); },
    drop(){ if (can()) { tone('sine', 520, 980, .1, .002, .07); hiss('bandpass', 1500, .8, .05, .004, .12); } }, nip(){ if (can()) tone('triangle', 1500, 700, .07, .001, .035); },
    splash(near = 1){ if (can()) { hiss('bandpass', 900, .6, .4 * near, .01, .35); hiss('bandpass', 2100, .6, .16 * near, .03, .6); } },
    drop(){ if (can()) { tone('sine', 520, 1300, .05, .004, .09); tone('sine', 520, 1300, .04, .004, .1, wet); } },
    // A string of firecrackers.
    crackle(){ if (can()) for (let i = 0; i < 34; i++) setTimeout(() => { if (can()) hiss('bandpass', 1400 + Math.random() * 2600, .8, (.05 + .09 * Math.random()) * (1 - i / 44), .001, .035); }, 120 + i * 62 + Math.random() * 45); },
    // A drum and small cymbals for the dragon.
    drum(v = 1){ if (can()) { tone('sine', 150, 62, .4 * v, .002, .22); tone('sine', 290, 180, .16 * v, .001, .09); tone('sine', 150, 62, .2 * v, .002, .3, wet); hiss('lowpass', 1500, .5, .14 * v, .001, .06); } },
    cymbal(v = 1){ if (can()) { hiss('highpass', 5200, .6, .05 * v, .002, .22); hiss('bandpass', 3300, 5, .04 * v, .002, .3, wet); } },
    beam(){ if (can()) { hiss('bandpass', 900, .8, .05, .5, 1.6, wet); this.piano(43, .4); this.piano(55, .26, 0, .05); } },
    honk(loud = 1){ if (!can()) return; const t = ac.currentTime, n = 1 + Math.random() * 2 | 0; for (let i = 0; i <= n; i++) { const at = t + i * rnd(.24, .4), f = i % 2 ? 640 : 420, b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1150; b.Q.value = 1.3; const g = env(.18 * loud, .02, .22, wanted ? air : dry, at); b.connect(g); g.connect(wet); const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .8, at); o.frequency.linearRampToValueAtTime(f, at + .05); o.frequency.exponentialRampToValueAtTime(f * .78, at + .24); o.connect(b); o.start(at); o.stop(at + .3); } }
  };
}
