#!/usr/bin/env node
'use strict';
// node tools/kocka-input-test.js [--file X]: Kočka's Input block in Node: how a long press starts and ends (fake pointer
// events and timers), the pull that closes the player's eyes (lidZone) and that it changes no other gesture, the computed effects of I.sound.fx (length, peak, spectrum, the same from the same seed), the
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
function setup(mode = 'care', onEv = null, more = {}) {
  const L = {}, evs = [];
  const el = { addEventListener(t, f) { L[t] = f; }, removeEventListener(t) { delete L[t]; }, getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture() { evs.captured = true; }, releasePointerCapture() {}, contains: () => true };
  const g = I.attach(el, Object.assign({ mode, hitRegion, hitItem: x => (x >= 700 ? 'toy' : null), time: e => e.t, on: ev => { evs.push(ev); if (onEv) onEv(ev, g); } }, more));
  const P = (type, id, x, y, t, target = null) => L[type] && L[type]({ type, pointerId: id, clientX: x, clientY: y, t, pointerType: 'touch', button: 0, target });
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

/* ---------- The pull that closes the player's eyes ---------- */
{
  const zone = (x, y) => y < 160, lids = S => S.evs.filter(e => /^lid/.test(e.type) || e.what === 'lid');
  const open = (mode = 'care', onEv = null, lidZone = zone) => setup(mode, onEv, { lidZone });
  // one finger through the points, every step ms later; up: lifted at the end
  const go = (S, pts, { id = 1, t = 0, step = 30, up = true } = {}) => {
    S.P('pointerdown', id, pts[0][0], pts[0][1], t);
    for (const [x, y] of pts.slice(1)) S.P('pointermove', id, x, y, t += step);
    if (up) S.P('pointerup', id, ...pts[pts.length - 1], t + step);
  };
  const line = (x0, y0, x1, y1, n = 12) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);

  // what is no pull gives the same events as without the option; types = those events (null = only compared)
  const same = (name, types, play, mode = 'care') => {
    const S = open(mode), O = setup(mode); play(S); timers.clear(); play(O); timers.clear();
    eq(lids(S), [], `${name}: no lid event`); eq(S.evs, O.evs, `${name}: the same as without lidZone`);
    if (types) eq(S.types(), types, name);
  };
  same('a tap in the zone', ['tap'], S => go(S, [[400, 50]]));
  same('9 px down', ['tap'], S => go(S, line(400, 50, 400, 59, 3)));
  same('a pull below the zone', ['swipe'], S => go(S, line(400, 170, 400, 400)));
  same('a pull up', ['swipe'], S => go(S, line(400, 150, 400, 10)));
  same('45° down', ['swipe'], S => go(S, line(400, 50, 560, 210)));
  same('45° down to the left', null, S => go(S, line(600, 50, 440, 210)));
  same('sideways', ['swipe'], S => go(S, line(400, 50, 650, 60)));
  same('sideways first, then down', null, S => go(S, [...line(400, 50, 420, 52, 2), ...line(420, 60, 420, 300)]));
  same('down from the cat', null, S => { go(S, line(100, 20, 100, 190)); ok(S.types().includes('stroke'), 'a pull that starts on the cat strokes her'); });
  same('down from the cat and off her', null, S => go(S, line(190, 20, 190, 400)));
  same('down on an item', null, S => { go(S, line(720, 50, 720, 300)); ok(S.types()[0] === 'dragStart' && /flick|dragEnd/.test(S.types().pop()), 'an item is dragged'); });
  same('held, then down', ['longpress', 'longpressEnd'], S => { S.P('pointerdown', 1, 400, 50, 0); ok(fire(), 'a hold in the zone'); go2(S); });
  function go2(S) { for (let y = 60; y <= 300; y += 20) S.P('pointermove', 1, 400, y, 500 + y); S.P('pointerup', 1, 400, 300, 900); eq(S.evs[1].moved, true, 'the hold ends as moved'); }
  same('rubbed in place, then down', null, S => go(S, [[400, 50], [408, 50], [400, 50], [408, 50], [400, 50], [408, 50], [402, 80], [402, 200]]));
  for (const m of ['train', 'minigame', 'laser', 'drag']) same(`mode ${m}`, null, S => { go(S, line(400, 50, 400, 300)); ok(S.evs.length > 0 || m === 'drag', `${m}: its own events`); }, m);
  {
    const asked = [], S = open('care', null, (x, y) => { asked.push([x, y]); return false; });
    go(S, line(400, 50, 400, 300)); go(S, line(100, 50, 100, 90)); go(S, line(720, 50, 720, 90)); timers.clear();
    eq(asked, [[400, 50]], 'lidZone is asked once, where the finger went down, not on a cat or an item');
  }

  // the pull
  let S = open(); go(S, [[400, 50], [400, 56], [402, 70], [410, 150], [405, 40], [400, 210]]);
  eq(S.evs, [{ type: 'lidStart', id: 1, x: 400, y: 50 }, { type: 'lid', id: 1, x: 402, y: 70, dy: 20 }, { type: 'lid', id: 1, x: 410, y: 150, dy: 100 },
    { type: 'lid', id: 1, x: 405, y: 40, dy: -10 }, { type: 'lid', id: 1, x: 400, y: 210, dy: 160 }, { type: 'lidEnd', id: 1, x: 400, y: 210, dy: 160 }], 'a pull: every event');
  ok(!S.g.active(), 'nothing is down after it');
  S = open(); go(S, [[400, 50], [400, 62]], { up: false }); eq([S.types(), fire()], [['lidStart', 'lid'], false], 'no long press waits during a pull');
  S = open(); go(S, [[400, 50], [400, 130], [400, 300]]); eq(S.types(), ['lidStart', 'lid', 'lid', 'lidEnd'], 'a quick pull whose first move is long');
  S = open(); S.P('pointerdown', 1, 400, 50, 0); S.P('pointermove', 1, 400, 90, 30); S.P('pointerup', 1, 400, 140, 60);
  eq(S.evs.pop(), { type: 'lidEnd', id: 1, x: 400, y: 140, dy: 90 }, 'lidEnd is where the finger lifted');
  // LID_RATIO: 1.2 downwards for 1 sideways
  S = open(); go(S, [[400, 50], [420, 74], [420, 200]]); eq(S.types()[0], 'lidStart', 'dy = 1.2 |dx| is a pull');
  S = open(); go(S, [[400, 50], [380, 74], [380, 200]]); eq(S.types()[0], 'lidStart', 'also to the left');
  same('dy = 1.15 |dx|', null, Q => go(Q, [[400, 50], [420, 73], [420, 200]]));
  // across the cat, over an item, back and forth: only lid events
  S = open(); go(S, [...line(230, 20, 230, 60), ...line(150, 60, 150, 190), ...line(150, 190, 60, 20), ...line(60, 20, 60, 180), ...line(60, 180, 760, 180)]);
  ok(S.evs.length > 40 && S.evs.every(e => e.type === (e === S.evs[0] ? 'lidStart' : e === S.evs[S.evs.length - 1] ? 'lidEnd' : 'lid')), 'across the cat: nothing but the pull');
  // a second finger meanwhile
  for (const [what, x, y] of [['on the cat', 100, 100], ['on an item', 720, 100], ['in the zone', 500, 50]]) {
    S = open(); go(S, line(400, 50, 400, 120), { up: false }); const n = S.evs.length;
    go(S, [[x, y]], { id: 2, t: 400 }); go(S, line(x, y, x, y + 90), { id: 2, t: 600 }); eq(S.evs.length, n, `a second finger ${what}: nothing`);
    S.P('pointermove', 1, 400, 200, 1200); S.P('pointerup', 1, 400, 200, 1230); timers.clear();
    eq(S.evs.slice(n), [{ type: 'lid', id: 1, x: 400, y: 200, dy: 150 }, { type: 'lidEnd', id: 1, x: 400, y: 200, dy: 150 }], `… ${what}: the pull goes on`);
  }
  // a thumb that only rests does not stop a pull
  S = open(); S.P('pointerdown', 2, 300, 700, 0); go(S, line(400, 50, 400, 200), { t: 50 }); eq([S.types()[0], S.types().pop()], ['lidStart', 'lidEnd'], 'a resting thumb');
  // taken away
  for (const [name, f] of [['cancel()', s => s.g.cancel()], ['setMode()', s => s.g.setMode('laser')], ['detach()', s => s.g.detach()],
    ['pointercancel', s => s.P('pointercancel', 1, 400, 200, 700)], ['a lost capture', s => s.P('lostpointercapture', 1, 400, 200, 700)]]) {
    S = open(); go(S, line(400, 50, 400, 200), { up: false }); const n = S.evs.length; f(S);
    eq(S.evs.slice(n), [{ type: 'cancel', what: 'lid', id: 1 }], `a pull, then ${name}`);
    S.P('pointermove', 1, 400, 260, 800); S.P('pointerup', 1, 400, 260, 900); S.g.cancel(); eq(S.evs.length, n + 1, `${name}: nothing more comes`);
    if (name === 'detach()') continue;
    S.g.setMode('care'); go(S, line(400, 50, 400, 200), { id: 3, t: 1000 }); eq([S.types()[n + 1], S.types().pop()], ['lidStart', 'lidEnd'], `${name}: the next pull works`);
  }
  // the page cancels from inside its handler
  for (const at of ['lidStart', 'lid', 'lidEnd', 'cancel']) {
    S = open('care', (ev, g) => { if (ev.type === at) g.cancel(); }); go(S, line(400, 50, 400, 200), { up: at === 'lidEnd' }); if (at === 'cancel') S.g.cancel();
    S.P('pointerup', 1, 400, 200, 900);
    const e = S.evs.filter(x => x.type === 'lidEnd' || x.type === 'cancel');
    eq(e.length, 1, `cancel() inside ${at}: one end`); ok(S.evs[S.evs.length - 1] === e[0], `cancel() inside ${at}: nothing after the end`);
  }
  // on a button: a pull when lidOver and lidZone allow it, else the finger is only the button's
  const button = cls => { const b = { closest: sel => (/button/.test(sel) ? b : null), matches: sel => sel === cls, contains: q => q === b }; return b; };
  const press = (S, pts, { t = 0, step = 30, up = true, b = button('.nav') } = {}) => { S.P('pointerdown', 1, pts[0][0], pts[0][1], t, b); for (const [x, y] of pts.slice(1)) S.P('pointermove', 1, x, y, t += step, b); if (up) S.P('pointerup', 1, ...pts[pts.length - 1], t + step, b); };
  const over = (more = {}, lidZone = zone) => setup('care', null, Object.assign({ lidZone, lidOver: '.nav' }, more));
  S = over(); press(S, line(400, 50, 402, 200)); eq([S.types()[0], S.evs[0].button, S.types().pop(), !!S.evs.captured], ['lidStart', true, 'lidEnd', true], 'a pull on a button');
  for (const [name, pts, q] of [['a tap', [[400, 50]]], ['a tap that trembles', line(400, 50, 403, 55, 3)], ['a click that slips down', line(400, 50, 402, 68, 3)], ['sideways', line(400, 50, 600, 60)], ['sideways, then down', [...line(400, 50, 440, 52, 3), [440, 200]]], ['up', line(400, 90, 400, 10)], ['held, then down', [[400, 50], [400, 200]], { step: 700 }]]) {
    S = over(); press(S, pts, q); eq([S.types(), !!S.evs.captured, S.g.active(), fire()], [[], false, false, false], `${name} on a button: it is the button's alone`);
  }
  for (const [name, Q, b] of [['another button', over(), button('.cam')], ['without lidOver', open(), button('.nav')], ['where lidZone says no', over({}, () => false), button('.nav')]]) { press(Q, line(400, 50, 400, 200), { b }); eq(Q.types(), [], `a pull on ${name}: nothing`); }
  {
    const b = button('.nav'), asked = []; S = over({}, (x, y, el) => { asked.push(el === b); return true; }); press(S, line(400, 50, 400, 200), { b, up: false }); const n = S.evs.length;
    S.P('lostpointercapture', 1, 400, 200, 500, b); eq(S.evs.length, n, 'the button loses the finger to the page: the pull goes on'); S.P('pointermove', 1, 400, 220, 520); eq(S.evs.length, n + 1, 'and moves');
    S.P('lostpointercapture', 1, 400, 220, 540, {}); eq(S.evs.pop(), { type: 'cancel', what: 'lid', id: 1 }, 'the page loses it: over'); eq(asked, [true], 'lidZone gets the button');
  }
  S = over(); press(S, [[400, 50]], { up: false }); go(S, [[100, 100]], { id: 2, t: 50 }); S.P('pointermove', 1, 400, 200, 200); eq(S.types(), ['tap'], 'another finger comes: it taps, and the one on the button stays with it');
  S = over(); go(S, line(400, 300, 600, 300), { id: 2, up: false }); { const n = S.evs.length; press(S, line(400, 50, 400, 200)); eq(S.evs.length, n, 'no pull on a button beside a running gesture'); }
  // a pull is no tap of a run on the cat
  S = open(); go(S, [[100, 100]]); go(S, [[100, 100]], { t: 200 }); eq(S.evs[1].pat.n, 2, 'two pats'); go(S, line(400, 50, 400, 120, 4), { t: 300 }); go(S, [[100, 100]], { t: 600 });
  eq(S.evs[S.evs.length - 1].pat.n, 1, 'a pull ends the run of pats');
  timers.clear();
}
eq(I.T.LID_RATIO, 1.2, 'LID_RATIO');
eq([I.BUZZ.step, I.BUZZ.boop, I.BUZZ.pounce], [8, [14, 50, 22], 40], 'BUZZ.step, boop, pounce'); ok(I.vibrate('step') === true && nav.last === 8, "vibrate('step')");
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
  ['swish', {}, 0.35, 1500, 5000], ['knock', {}, 0.12, 350, 1200], ['yawn', {}, 0.9, 900, 3500], ['sniff', {}, 0.23, 1800, 5000], ['tweet', {}, 0.24, 3000, 5000],
  ['pad', {}, 0.12, 200, 900], ['pad', { near: 1 }, 0.12, 400, 1500], ['chatter', {}, 0.9, 2000, 4000], ['chatter', { n: 4 }, 0.33, 2000, 4000], ['tit', {}, 0.85, 3500, 4600], ['tit', { far: 1 }, 0.85, 3400, 4400]];
eq([...I.sound.FX], ['sneeze', 'splash', 'shake', 'clink', 'scratch', 'thump', 'swish', 'knock', 'yawn', 'sniff', 'tweet', 'pad', 'chatter', 'tit'], 'I.sound.FX');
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
  ok(top > (o.far ? 0.014 : 0.02) && top < 0.13, `${label}: peak ${top.toFixed(3)} is under the clink's`);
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
  // Zavři oči: the pad, her teeth, the tit. power = at f Hz of y[a…b) (Goertzel); the share of the energy from 400 to 3000 Hz
  const power = (y, f, a = 0, b = y.length) => { const c = 2 * Math.cos(2 * Math.PI * f / R); let p = 0, q = 0; for (let i = a; i < b; i++) { const v = y[i] + c * p - q; q = p; p = v; } return (p * p + q * q - c * p * q) / (b - a); };
  const share = y => { let part = 0, sum = 0; for (let f = 40; f < R / 2; f += 40) { const p = power(y, f); sum += p; if (f >= 400 && f <= 3000) part += p; } return part / sum; };
  // dB of the loudest 50 ms without what lies under 400 Hz: about what a phone's speaker plays
  const phone = y => {
    const k = Math.exp(-2 * Math.PI * 400 / R), h = Float32Array.from(y), w = Math.round(0.05 * R); let best = 0;
    for (let pass = 0; pass < 2; pass++) { let px = 0, q = 0; for (let i = 0; i < h.length; i++) { const v = h[i]; q = k * (q + v - px); px = v; h[i] = q; } }
    for (let i = 0; i + w <= h.length; i += w >> 2) best = Math.max(best, rms(h, i, i + w));
    return 20 * Math.log10(best);
  };
  const mean = (f, n = 12) => { let m = 0; for (let k = 1; k <= n; k++) m += f(seeded(k)) / n; return m; };
  const padAt = near => rnd => I.synthFx('pad', R, rnd, { near }), beat = mean(q => phone(I.synthFx('thump', R, q, { n: 1 })));
  const loud = [0, 0.5, 1].map(v => mean(q => phone(padAt(v)(q)))), top = [0, 0.5, 1].map(v => mean(q => peakOf(padAt(v)(q))));
  ok(loud[0] > beat - 4 && loud[0] < beat + 2, `a far pad is about as loud on a phone as one beat of the gallop: ${loud[0].toFixed(1)} dB, the beat ${beat.toFixed(1)}`);
  ok(loud[1] > loud[0] + 1.5 && loud[2] > loud[1] + 1.5 && loud[2] < loud[0] + 9, `pads grow louder as she comes: ${loud.map(v => v.toFixed(1))} dB`);
  ok(Math.abs(top[0] / 0.05 - 0.925) < 0.05 && Math.abs(top[2] / 0.09 - 0.925) < 0.05, `pad peaks ${top.map(v => v.toFixed(3))}: 0.05 far, 0.09 near`);
  ok(mean(q => share(padAt(0)(q)), 5) > 0.3 && mean(q => share(padAt(1)(q)), 5) > 0.4, 'a pad has its energy where a phone plays it');
  ok(mean(q => { const y = padAt(1)(q); return meanHz(y, ...span(y)); }) > 1.25 * mean(q => { const y = padAt(0)(q); return meanHz(y, ...span(y)); }), 'a near pad is brighter');
  for (let k = 1; k <= 12; k++) { const y = padAt(1)(seeded(k)), i = y.findIndex(v => Math.abs(v) === peakOf(y)); ok(i > 0.001 * R && i < 0.03 * R && rms(y, Math.round(0.07 * R), y.length) < peakOf(y) * 0.1, `pad #${k}: soft start, short`); }
  // the clicks of her teeth: loud windows apart by silence; their count and pace
  const bursts = y => { const w = Math.round(0.005 * R), th = peakOf(y) * 0.06, at = []; let quiet = 9; for (let i = 0; i + w <= y.length; i += w) { if (rms(y, i, i + w) > th) { if (quiet >= 5) at.push(i / R); quiet = 0; } else quiet++; } return at; };
  for (let k = 1; k <= 12; k++) for (const n of [1, 4, 9]) {
    const at = bursts(I.synthFx('chatter', R, seeded(k), { n })), gaps = at.slice(1).map((v, i) => v - at[i]);
    ok(at.length === n && gaps.every(g => g > 0.078 && g < 0.107), `chatter { n: ${n} } #${k}: ${at.length} clicks, ${gaps.map(g => Math.round(g * 1000))} ms`);
  }
  ok(mean(q => share(I.synthFx('chatter', R, q)), 4) > 0.6 && mean(q => phone(I.synthFx('chatter', R, q))) > beat - 3, 'chatter is heard on a phone');
  // the tit: six pure notes, high and low in turn (each one's strongest frequency)
  for (const far of [0, 0.7, 1]) for (let k = 1; k <= 6; k++) {
    const y = I.synthFx('tit', R, seeded(k), { far }), [a, b] = span(y), notes = [];
    const w = Math.round(0.01 * R), th = peakOf(y) * 0.1; let from = -1;
    for (let i = a; i <= b + w; i += w) { const on = i + w <= b && rms(y, i, i + w) > th; if (on && from < 0) from = i; if (!on && from >= 0) { notes.push([from, i]); from = -1; } }
    const hz = notes.map(([u, v]) => { let best = 0, at = 0, sum = 0; for (let f = 1000; f < 8000; f += 20) { const p = power(y, f, u, v); sum += p; if (p > best) { best = p; at = f; } } let near = 0; for (let f = at - 100; f <= at + 100; f += 20) near += power(y, f, u, v); return near / sum > 0.85 ? at : 0; });
    ok(hz.length === 6 && hz.every((f, i) => (i % 2 ? f > 3300 && f < 3700 : f > 4150 && f < 4650)), `tit { far: ${far} } #${k}: notes ${hz}`);
  }
  const titDb = 20 * Math.log10(mean(q => peakOf(I.synthFx('tit', R, q, { far: 1 }))) / mean(q => peakOf(I.synthFx('tit', R, q))));
  ok(Math.abs(titDb + 8) < 0.1, `behind the glass 8 dB quieter: ${titDb.toFixed(1)}`);
  for (const [name, bad] of [['pad', { near: 9 }], ['pad', { near: 'x' }], ['pad', null], ['chatter', { n: 1e9 }], ['chatter', { n: -1 }], ['tit', { far: 9 }], ['tit', { far: 'x' }], ['tit', null]]) {
    const y = I.synthFx(name, R, seeded(1), bad); ok(y.length < 2 * R && peakOf(y) > 0.01 && peakOf(y) <= 0.0901, `${name} ${JSON.stringify(bad)}: clamped`);
  }
  for (const rate of [8000, 11025, 24000, 48000]) for (const name of ['pad', 'chatter', 'tit']) ok(I.synthFx(name, rate, seeded(2), { near: 1, far: 0.1 }).every(Number.isFinite), `${name} at ${rate} Hz: finite`);
  ok(I.synthFx('nope') === null && I.synthFx('constructor') === null && I.synthFx('clink') === null, 'synthFx: an unknown name gives null');
}

/* ---------- Playing, stopping, the kneading purr ---------- */
(async () => {
  for (const [name, o, secs] of FX) {
    const x = await I.sound.render(name, R, Object.assign({ raw: true }, o)), [a, b] = span(x.data), pk = peakOf(x.data);
    ok(x.rate === R && pk > (o.far ? 0.01 : 0.02) && pk < 1, `render('${name}'): peak ${pk.toFixed(3)}`);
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
