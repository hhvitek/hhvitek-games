#!/usr/bin/env node
'use strict';
// node tools/kocka-input-test.js [--file X]: Kočka's Input block in Node: how a long press starts and ends (fake pointer
// events and timers), the computed effects of I.sound.fx (length, peak, spectrum, the same from the same seed), the
// offline render, stopping them, and the swell of the kneading purr. By default tools/kocka-dev/src/input.js; an .html
// is searched for its "Input" block.
const fs = require('fs'), path = require('path'), vm = require('vm');
const fileArg = process.argv.indexOf('--file');
const file = fileArg > 0 ? path.resolve(process.argv[fileArg + 1]) : path.join(__dirname, 'kocka-dev', 'src', 'input.js');
let passed = 0, failed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
let src = fs.readFileSync(file, 'utf8');
if (/\.html?$/i.test(file)) {
  const m = src.match(/\/\* -{10} Input -{10} \*\/([\s\S]*?)\/\* -{10} Input end -{10} \*\//);
  if (!m) { console.log('no Input block in ' + file); process.exit(1); }
  src = m[1];
}

/* ---------- A small fake of the browser ---------- */
const timers = new Map();
let timerId = 0;
const fire = () => { const [id, f] = [...timers].pop() || []; if (f) { timers.delete(id); f(); } return !!f; };   // the newest timer
// Web Audio with only what the computed effects and the purr use; an offline context mixes its buffer sources
const param = v => ({ value: v, log: [], setValueAtTime(x, t) { this.log.push(['set', x, t]); }, linearRampToValueAtTime(x, t) { this.log.push(['ramp', x, t]); this.value = x; },
  exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
const node = (extra = {}) => Object.assign({ to: [], connect(n) { this.to.push(n); return n; }, disconnect() {} }, extra);
class FakeCtx {
  constructor() { this.currentTime = 0; this.sampleRate = 44100; this.state = 'running'; this.destination = node(); this.made = []; }
  add(n) { this.made.push(n); return n; }
  createGain() { return this.add(node({ type: 'gain', gain: param(1) })); }
  createOscillator() { return this.add(node({ type: 'osc', frequency: param(440), detune: param(0), start(t) { this.t0 = t; }, stop(t) { this.t1 = t; } })); }
  createDynamicsCompressor() { return node({ threshold: param(0), knee: param(0), ratio: param(0), attack: param(0), release: param(0) }); }
  createBiquadFilter() { return node({ frequency: param(0), Q: param(0), gain: param(0) }); }
  createBuffer(ch, n, rate) { const d = new Float32Array(n); return { length: n, sampleRate: rate, getChannelData: () => d }; }
  createBufferSource() { return this.add(node({ type: 'buf', buffer: null, start(t) { this.t0 = t; }, stop(t) { this.t1 = t; } })); }
  resume() { return Promise.resolve(); }
  suspend() { return Promise.resolve(); }
}
class FakeOffline extends FakeCtx {
  constructor(ch, n, rate) { super(); this.n = n; this.sampleRate = rate; }
  startRendering() {
    const out = new Float32Array(this.n);
    for (const s of this.made) {
      if (s.type !== 'buf') continue;
      const d = s.buffer.getChannelData(0), g = s.to[0].gain.value, i0 = Math.round(s.t0 * this.sampleRate);
      for (let i = 0; i < d.length && i0 + i < out.length; i++) out[i0 + i] += d[i] * g;
    }
    return Promise.resolve({ getChannelData: () => out });
  }
}
let live = null;                                              // the page's AudioContext
const doc = { hidden: false, addEventListener() {} };
const nav = { userActivation: { hasBeenActive: true }, vibrate: p => { nav.last = p; return true; } };
const box = { document: doc, navigator: nav, performance: { now: () => 0 }, console, Math,
  setTimeout: f => { timers.set(++timerId, f); return timerId; }, clearTimeout: id => { timers.delete(id); }, setInterval: () => 0, clearInterval() {},
  window: { AudioContext: class extends FakeCtx { constructor() { super(); live = this; } }, OfflineAudioContext: FakeOffline } };
vm.createContext(box);
vm.runInContext(src + '\n;globalThis.KockaInput = KockaInput;', box);
const I = box.KockaInput();

/* ---------- Gestures ---------- */
// Koxa lies at x 0…200, y 0…200 (paws from y 150), a toy from x 700; the rest is an empty place
const hitRegion = (x, y) => (x < 200 && y < 200 ? { id: y < 150 ? 'back' : 'paws', fur: [1, 0] } : null);
function setup(mode = 'care', onEv = null) {
  const L = {}, evs = [];
  const el = { addEventListener(t, f) { L[t] = f; }, removeEventListener(t) { delete L[t]; }, getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture() {}, releasePointerCapture() {}, contains: () => true };
  const g = I.attach(el, { mode, hitRegion, hitItem: x => (x >= 700 ? 'toy' : null), time: e => e.t, on: ev => { evs.push(ev); if (onEv) onEv(ev, g); } });
  const P = (type, id, x, y, t) => L[type] && L[type]({ pointerId: id, clientX: x, clientY: y, t, pointerType: 'touch', button: 0, target: null });
  timers.clear();
  return { g, evs, P, types: () => evs.map(e => e.type) };
}
// a finger held at x, y until the long press comes
const hold = (S, x = 400, y = 300, id = 1) => { S.P('pointerdown', id, x, y, 0); ok(fire(), 'a timer waits for the long press'); };
const ends = S => S.evs.filter(e => e.type === 'longpressEnd' || (e.type === 'cancel' && e.what === 'hold')).length;
{
  let S = setup(); hold(S); S.P('pointerup', 1, 402, 301, 900);
  eq(S.evs, [{ type: 'longpress', x: 400, y: 300, id: 1 }, { type: 'longpressEnd', id: 1, x: 402, y: 301, moved: false }], 'hold, then up');
  S.P('pointerup', 1, 402, 301, 950); S.g.cancel(); eq(ends(S), 1, 'nothing more after the end');

  S = setup(); hold(S); S.P('pointermove', 1, 412, 300, 600); S.P('pointermove', 1, 424, 300, 650);
  eq(S.types(), ['longpress'], 'a drift of 24 px is still a hold');
  S.P('pointermove', 1, 430, 300, 700);
  eq(S.evs[1], { type: 'longpressEnd', id: 1, x: 430, y: 300, moved: true }, 'a drift of 30 px ends it');
  S.P('pointermove', 1, 500, 300, 750); S.P('pointermove', 1, 400, 300, 800); S.P('pointerup', 1, 400, 300, 850);
  eq(S.types(), ['longpress', 'longpressEnd'], 'after the drift that finger does nothing');

  S = setup(); hold(S); S.P('pointerup', 1, 450, 300, 900);
  eq(S.evs[1], { type: 'longpressEnd', id: 1, x: 450, y: 300, moved: true }, 'lifted far away without a move event: moved');

  for (const [name, f] of [['cancel()', s => s.g.cancel()], ['setMode()', s => s.g.setMode('drag')], ['detach()', s => s.g.detach()],
    ['pointercancel', s => s.P('pointercancel', 1, 400, 300, 700)], ['a lost capture', s => s.P('lostpointercapture', 1, 400, 300, 700)]]) {
    S = setup(); hold(S); f(S);
    eq(S.evs.slice(1), [{ type: 'cancel', what: 'hold', id: 1 }], `hold, then ${name}`);
    S.P('pointerup', 1, 400, 300, 900); eq(ends(S), 1, `${name}: the later up adds nothing`);
  }
  // the page may cancel from inside its handler
  S = setup('care', (ev, g) => { if (ev.type === 'longpress') g.cancel(); }); hold(S); S.P('pointerup', 1, 400, 300, 900);
  eq(S.types(), ['longpress', 'cancel'], 'cancel() inside longpress: one end');
  S = setup('care', (ev, g) => { if (ev.type === 'longpressEnd') g.cancel(); }); hold(S); S.P('pointermove', 1, 440, 300, 700); S.P('pointerup', 1, 440, 300, 900);
  eq(ends(S), 1, 'cancel() inside longpressEnd: one end');
  S = setup('care', (ev, g) => { if (ev.type === 'cancel') g.cancel(); }); hold(S); S.g.cancel();
  eq(ends(S), 1, 'cancel() inside cancel: one end');

  // the held finger rests while another one strokes her: both keep their own events
  S = setup(); hold(S);
  S.P('pointerdown', 2, 20, 50, 1000); S.P('pointermove', 2, 60, 50, 1060); S.P('pointermove', 2, 110, 50, 1120); S.P('pointerup', 2, 110, 50, 1140);
  ok(S.types().includes('stroke') && ends(S) === 0, 'a stroke beside the held finger: the hold goes on');
  S.P('pointerup', 1, 400, 300, 1300); eq(ends(S), 1, 'then the held finger lifts');

  S = setup(); hold(S, 100, 170); S.P('pointermove', 1, 180, 260, 700); S.P('pointerup', 1, 180, 260, 900);
  eq(S.types(), ['pickup', 'carry', 'drop'], 'a hold on Koxa: pickup, carry, drop, no longpressEnd');
  eq(S.evs[0], { type: 'pickup', x: 100, y: 170, region: { id: 'paws', fur: [1, 0] } }, 'pickup has the region under the finger');
  S = setup(); hold(S, 100, 170); S.g.cancel(); eq(S.evs[1], { type: 'cancel', what: 'carry', item: 'cat' }, 'a cancelled carry is as before');

  S = setup(); S.P('pointerdown', 1, 400, 300, 0); S.P('pointerup', 1, 401, 300, 80);
  eq(S.types(), ['tap'], 'a tap stays a tap'); ok(!fire(), 'and no long press comes later');
  S = setup(); S.P('pointerdown', 1, 400, 300, 0); S.P('pointermove', 1, 440, 300, 60); S.P('pointermove', 1, 480, 300, 120); S.P('pointerup', 1, 480, 300, 140);
  ok(!S.types().includes('longpress') && ends(S) === 0, 'a swipe is no hold');
  S = setup('train'); S.P('pointerdown', 1, 400, 300, 0); ok(!fire(), 'training has no long press');
}
eq(I.T.HOLD_DRIFT, 24, 'HOLD_DRIFT');
eq(I.BUZZ.knead, [8, 340, 8, 340, 8], 'BUZZ.knead'); ok(I.vibrate('knead') === true && nav.last === I.BUZZ.knead, "vibrate('knead')");

/* ---------- Computed effects ---------- */
const R = 22050;
const seeded = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const peakOf = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
// from the first to the last sample over 1 % of the peak
function span(x) { const th = peakOf(x) * 0.01; let a = 0, b = x.length - 1; while (a < b && Math.abs(x[a]) < th) a++; while (b > a && Math.abs(x[b]) < th) b--; return [a, b + 1]; }
// the mean frequency (by energy) of x[a…b), from the differences: E|x'|² / E|x|² = ω²
function meanHz(x, a, b) { let d = 0, e = 0; for (let i = a + 1; i < b; i++) { d += (x[i] - x[i - 1]) ** 2; e += x[i] * x[i]; } return Math.asin(Math.min(1, Math.sqrt(d / e) / 2)) * R / Math.PI; }
const rms = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };
// name, options, seconds, mean frequency from … to (Hz)
const FX = [['scratch', {}, 2.25, 2000, 5000], ['scratch', { n: 2 }, 1.05, 2000, 5000], ['thump', {}, 0.95, 60, 700], ['thump', { n: 8, far: 1 }, 1.3, 60, 350],
  ['swish', {}, 0.35, 1500, 5000], ['knock', {}, 0.12, 350, 1200], ['yawn', {}, 0.9, 900, 3500], ['sniff', {}, 0.23, 1800, 5000], ['tweet', {}, 0.24, 3000, 5000]];
eq([...I.sound.FX], ['sneeze', 'splash', 'shake', 'clink', 'scratch', 'thump', 'swish', 'knock', 'yawn', 'sniff', 'tweet'], 'I.sound.FX');
for (const [name, o, secs, lo, hi] of FX) {
  const label = name + (Object.keys(o).length ? ' ' + JSON.stringify(o) : '');
  let top = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const x = I.synthFx(name, R, seeded(seed), o), [a, b] = span(x), pk = peakOf(x), hz = meanHz(x, a, b);
    top = Math.max(top, pk);
    ok(x.every(Number.isFinite), `${label} #${seed}: finite`);
    ok((b - a) / R > secs * 0.7 && (b - a) / R < secs * 1.3, `${label} #${seed}: ${((b - a) / R).toFixed(2)} s, want about ${secs}`);
    ok(rms(x, a, b) > pk * 0.04, `${label} #${seed}: not silent`);
    ok(hz > lo && hz < hi, `${label} #${seed}: mean frequency ${Math.round(hz)} Hz, want ${lo}–${hi}`);
    ok(Math.abs(x[x.length - 1]) < pk * 0.02 && Math.abs(x[0]) < pk * 0.1, `${label} #${seed}: no click at the ends`);
  }
  // the quietest clink peaks at about 0.13 before the master gain (sound-check.js measures it)
  ok(top > 0.02 && top < 0.13, `${label}: peak ${top.toFixed(3)} is under the clink's`);
  ok(String(I.synthFx(name, R, seeded(7), o)) === String(I.synthFx(name, R, seeded(7), o)), `${label}: the same from the same seed`);
  ok(String(I.synthFx(name, R, seeded(7), o)) !== String(I.synthFx(name, R, seeded(8), o)), `${label}: a little different every time`);
}
{
  const beats = x => { const w = Math.round(0.02 * R), e = []; for (let i = 0; i + w <= x.length; i += w) e.push(rms(x, i, i + w)); const m = Math.max(...e); return e.filter((v, i) => v > m * 0.4 && v >= (e[i - 1] || 0) && v > (e[i + 1] || 0)).length; };
  for (const n of [1, 4, 6, 8]) eq(beats(I.synthFx('thump', R, seeded(3), { n })), n, `thump { n: ${n} }: its beats`);
  const near = I.synthFx('thump', R, seeded(3), {}), far = I.synthFx('thump', R, seeded(3), { far: 1 });
  const db = 20 * Math.log10(peakOf(far) / peakOf(near));
  ok(Math.abs(db + 12) < 0.1, `a far gallop is 12 dB quieter: ${db.toFixed(1)}`);
  ok(meanHz(far, ...span(far)) < meanHz(near, ...span(near)) * 0.8, 'and duller');
  for (const bad of [{ n: -3 }, { n: 0 }, { n: 1e9 }, { n: 'x', far: 'x' }, { far: 9 }, null]) { const x = I.synthFx('thump', R, seeded(1), bad); ok(x.length < 3 * R && peakOf(x) > 0.01, `thump ${JSON.stringify(bad)}: clamped`); }
  const mid = (x, u, v) => meanHz(x, Math.round(x.length * u), Math.round(x.length * v));
  for (const k of ['swish', 'yawn']) { const x = I.synthFx(k, R, seeded(5)); ok(mid(x, 0.7, 0.9) < mid(x, 0.15, 0.35), `${k} falls`); }
  const s = I.synthFx('scratch', R, seeded(5)); ok(meanHz(s, Math.round(0.32 * R), Math.round(0.42 * R)) < meanHz(s, 0, Math.round(0.1 * R)), 'a claw stroke falls');
  ok([0.52, 1.12, 1.72].every(t => rms(s, Math.round(t * R), Math.round((t + 0.05) * R)) < peakOf(s) * 0.005), 'silence between the strokes');
  ok(I.synthFx('nope') === null && I.synthFx('constructor') === null && I.synthFx('clink') === null, 'synthFx: an unknown name gives null');
}

/* ---------- Playing, stopping, the kneading purr ---------- */
(async () => {
  for (const [name, o, secs] of FX) {
    const x = await I.sound.render(name, R, Object.assign({ raw: true }, o)), [a, b] = span(x.data), pk = peakOf(x.data);
    ok(x.rate === R && pk > 0.02 && pk < 1, `render('${name}'): peak ${pk.toFixed(3)}`);
    ok((b - a) / R > secs * 0.7 && (b - a) / R < secs * 1.3 && b < x.data.length, `render('${name}'): whole, ${((b - a) / R).toFixed(2)} s`);
  }
  doc.hidden = true; ok(I.sound.fx('knock') === null, 'a hidden page: null'); doc.hidden = false;
  for (const [name, o] of FX) ok(I.sound.fx(name, o) === name, `fx('${name}') plays`);
  ok(I.sound.fx('constructor') === null, 'an unknown name: null');
  const playing = () => live.made.filter(n => n.type === 'buf' && n.buffer);
  const all = playing(); ok(all.length === FX.length && all.every(s => s.t1 == null), 'each one plays its own buffer');
  all[0].onended();                                           // this one is over
  I.sound.fxStop();
  ok(all[0].t1 == null && all.slice(1).every(s => s.t1 > 0 && s.t1 < 0.1), 'fxStop() cuts those still playing');
  I.sound.fx('scratch'); const s = playing().pop(); I.sound.setEnabled(false);
  ok(s.t1 > 0 && I.sound.fx('scratch') === null, 'sound off stops it too'); I.sound.setEnabled(true);

  const oscs = () => live.made.filter(n => n.type === 'osc'), n0 = oscs().length;
  I.sound.purr(true, 0.6); eq(oscs().length, n0, 'a steady purr has no swell'); I.sound.purr(true, 0.8); eq(oscs().length, n0, 'nor after a change of intensity');
  I.sound.purr(true, 0.7, { pulse: 0.7 }); const lfo = oscs()[n0], depth = lfo && lfo.to[0];
  ok(lfo && Math.abs(lfo.frequency.value - 1 / 0.7) < 1e-9 && depth.gain.value > 0.2, 'purr with a pulse swells every 0.7 s');
  I.sound.purr(true, 0.5, { pulse: 0.7 }); eq(oscs().length, n0 + 1, 'the same pulse again changes nothing');
  I.sound.purr(true, 0.5); eq(depth.gain.value, 0, 'without the pulse it is steady again');
  I.sound.purr(false); ok(lfo.t1 > 0 && !I.sound.purring(), 'the swell stops with the purr');
  I.sound.purr(true, 0.7, { pulse: 0.7 }); ok(oscs().length === n0 + 2 && I.sound.purring(), 'a purr may start with a pulse');
  I.sound.purr(false); I.sound.purr(true, 0.5, { pulse: 'x' }); eq(oscs().length, n0 + 2, 'a wrong pulse: steady'); I.sound.hush();

  console.log(`Kočka input: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
