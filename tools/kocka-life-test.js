#!/usr/bin/env node
// Tests what Koxa does by herself ("Koxa ožívá") on the whole page with a fake DOM: the short scenes (skits) end and clean
// up whatever happens to her, the micro-acts come and never at a wrong time, washing in stages, life(false), the chase that
// never gets stuck, naming the kittens only after a tap, Anička beside Koxa at Výcvik, the marks of the laser run.
//   node tools/kocka-life-test.js            the game
//   node tools/kocka-life-test.js --file X   another copy of its index.html
// Only Node's built-in modules. Exit code 1 when a test fails.
'use strict';
process.env.TZ = 'Europe/Prague';
const assert = require('assert');
const { start } = require('./saves-test.js');

const at = process.argv.indexOf('--file'), file = at >= 0 ? process.argv[at + 1] : undefined;
const HOUR = 3600000, T0 = new Date(2026, 5, 15, 10, 0).getTime();   // a June morning

// An open page: timers, intervals and frames run with the clock; #cat and the visitors sit where their transform says.
function open(o = {}) {
  const p = { t: 0, hidden: false, on: { window: {}, document: {} }, els: new Map(), sounds: [], touching: false, over: () => false, t0: o.at || T0 };
  let timers = [], raf = [], tid = 0, id = 0;
  const listen = who => (type, fn) => { const L = p.on[who] || (p.on[who] = {}); (L[type] || (L[type] = [])).push(fn); }, store = new Map();
  const g = start('kocka', {}, '', 'cs', { file, page: ctx => {
    const styled = e => { e.style = { setProperty(k, v) { this[k] = v; }, transform: '' }; return e; };   // a stand-in forgets a style
    const doc = ctx.document, el = s => {
      if (!p.els.has(s)) {
        const e = styled(doc.querySelector(s)); p.els.set(s, e); e.addEventListener = listen(s);
        e.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 600, width: 400, height: 600 });   // one room unit = 1 px
      }
      return p.els.get(s);
    };
    const own = { querySelector: el, getElementById: x => el('#' + x), addEventListener: listen('document'), createElement: t => { const e = styled(doc.createElement(t)), box = e.getBoundingClientRect; e.getBoundingClientRect = () => (e.className === 'tit' ? { left: 320, top: 280, right: 346, bottom: 306, width: 26, height: 26 } : /^vkid/.test(e.className) ? { left: 0, top: 0, right: 240, bottom: 340, width: 240, height: 340 } : box());   // the tit under the finger of kocka-eyes-test.js; Anička
      e.firstElementChild = styled(doc.createElement('i'));   // the picture of an effect: it remembers where it is put
      if (t === 'canvas') e.getContext = () => ({ isPointInPath: (path, u, v) => p.touching || p.over(u * 2, v * 3) }); return e; } };   // touching: the finger is on her; over(x, y): is she at this point
    const math = Object.defineProperties({}, Object.getOwnPropertyDescriptors(Math)); let r = o.seed || 7; math.random = () => (r = (r * 16807) % 2147483647) / 2147483647;
    return {
      document: new Proxy(doc, { get: (d, k) => (k === 'hidden' ? p.hidden : k in own ? own[k] : d[k]) }), Math: math,
      localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
      sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, crypto: { getRandomValues: a => a.fill(a.length === 1 ? 7919 : ++id) },
      addEventListener: listen('window'), performance: { now: () => p.t }, __kockaNow: p.t0, matchMedia: () => ({ matches: !!o.calm, addEventListener() {} }),
      // the end of a walk at once: good enough for places, the times are the page's own timers
      getComputedStyle: e => ({ transform: (e.style && e.style.transform) || '' }),
      DOMMatrixReadOnly: function (s) { const m = /translate\(([-\d.]+)px,([-\d.]+)px\) scale\(([\d.]+)\)/.exec(String(s)); this.e = m ? +m[1] : 0; this.f = m ? +m[2] : 0; this.a = m ? +m[3] : 1; },
      Path2D: function () {}, requestAnimationFrame: f => raf.push(f), setInterval: (f, ms) => { timers.push({ id: ++tid, f, at: p.t + ms, every: ms }); return tid; },
      setTimeout: (f, ms) => { timers.push({ id: ++tid, f, at: p.t + (+ms || 0) }); return tid; },
      clearTimeout: x => { timers = timers.filter(q => q.id !== x); }, clearInterval: x => { timers = timers.filter(q => q.id !== x); },
    };
  } });
  assert(!g.errors.length, 'the page does not start: ' + g.errors[0]);
  const K = g.ctx.Kocka, fx = K.I.sound.fx; K.I.sound.fx = (n, q) => { p.sounds.push(n); return fx.call(K.I.sound, n, q); };
  Object.assign(p, { K, el: s => g.ctx.document.querySelector(s), st: () => K.state.G.st, k: () => K.state.K, key: () => K.state.K.pose + JSON.stringify(K.state.K.opts) });
  p.frames = (ms, each) => {
    for (const end = p.t + ms; p.t < end;) {
      p.t += 50; g.ctx.__kockaNow = p.t0 + p.t;
      for (const x of timers.filter(q => q.at <= p.t).sort((a, b) => a.at - b.at)) { if (!timers.includes(x)) continue; if (x.every) x.at = p.t + x.every; else timers = timers.filter(q => q !== x); x.f(); }
      const due = raf; raf = []; due.forEach(f => f(p.t));
      if (each && each() === false) return;
    }
  };
  p.fire = (who, type, e = {}) => { e = { type, timeStamp: p.t, preventDefault() {}, stopImmediatePropagation() {}, ...e }; for (const f of (p.on[who] || {})[type] || []) f(e); };
  // a finger on her: a tap, or held for ms
  p.finger = (ms = 60) => {
    p.touching = true; const e = { pointerId: 1, clientX: 200, clientY: 500, button: 0, target: { closest: () => null } };
    p.fire('document', 'pointerdown', e); p.fire('#app', 'pointerdown', e); p.frames(ms); p.fire('document', 'pointerup', e); p.fire('#app', 'pointerup', e); p.touching = false;
  };
  // a finger of its own (id) somewhere: on = is she under it
  p.point = (type, x, y, { id = 1, on = false } = {}) => {
    p.touching = on; const e = { pointerId: id, clientX: x, clientY: y, button: 0, target: { closest: () => null } };
    if (type === 'down') p.fire('document', 'pointerdown', e); p.fire('#app', 'pointer' + type, e); p.touching = false;
  };
  p.leave = (ms, there = 100) => { p.hidden = true; p.fire('document', 'visibilitychange'); p.t += ms; g.ctx.__kockaNow = p.t0 + p.t; p.hidden = false; p.fire('document', 'visibilitychange'); p.frames(there); };
  p.choose = text => {
    const b = [...p.el('#modalCard').innerHTML.matchAll(/data-i="(\d+)"[^>]*>([^<]*)/g)].find(m => m[2].includes(text)); assert(b, 'the dialog offers ' + text);
    p.el('#modalCard').onclick({ target: { closest: () => ({ dataset: { i: b[1] }, classList: { contains: () => false } }) } });
  };
  // she sits on the rug of the obývák, content, wanting nothing
  p.calm = (pose = 'sit') => {
    const S = K.state, G = S.G; for (const n of Object.keys(G.st.needs)) G.st.needs[n] = 95;
    G.view = G.her = 'living'; S.K.act = S.K.place = null; S.K.idle = { p: { room: 'living', pose, fx: 200, fy: 548 }, until: p.t + 1e8 }; K.settle(); S.K.idle.until = p.t + 1e8;
  };
  return p;
}
const nap = p => { p.st().asleep = true; p.st().sleepAt = p.st().t; assert(p.K.E.health(p.st()).asleep); };
// she lies in the player's lap, happy
const onLap = q => {
  const p = open(q), S = p.K.state; p.frames(5000); p.calm(); S.G.st.bond = 250; S.G.st.lvl = 2; S.G.seat = 'chair'; p.K.act('lapOn'); assert(p.K.E.health(p.st()).lap, 'on the lap'); S.K.lapPose = 'lapLoaf'; return p;
};
// a finger strokes along her
const stroke = (p, id = 3) => { p.point('down', 200, 500, { id, on: true }); for (let i = 1; i <= 12; i++) { p.frames(50); p.point('move', 200 + i * 9, 500, { id, on: true }); } p.point('up', 308, 500, { id, on: true }); };
const steps = log => [{ pose: 'sniff', ms: 1000, on: () => log.push('sniff') }, { p: () => ({ room: 'living', pose: 'sit', fx: 90, fy: 560, fast: true }), ms: 800, on: () => log.push('there') }, { pose: 'groom', ms: 1000, on: () => log.push('wash') }];
function skit(q = {}) {
  const p = open(q), log = [], ends = [];
  p.frames(5000); p.calm();
  assert.equal(p.K.skit('t', steps(log), Object.assign({ end: why => ends.push(why) }, q.opts)), true, 'started');
  assert.equal(p.K.skitNow, 't');
  return Object.assign(p, { log, ends });
}
const over = (p, why) => { assert.deepEqual(p.ends, [why], 'its end runs once'); assert.equal(p.K.skitNow, ''); assert(!(p.k().act && p.k().act.kind === 'skit'), 'nothing of it is left'); };

const TESTS = {
  'a skit goes through its steps and ends by itself'() {
    const p = skit(); p.frames(8000); assert.deepEqual(p.log, ['sniff', 'there', 'wash']); over(p, 'end');
  },
  'a skit ends when she falls asleep, at every step'() {
    for (const ms of [300, 1300, 2600]) {
      const p = skit(); p.frames(ms); nap(p); p.frames(4000); assert.equal(p.ends.length, 1, 'at ' + ms); assert.notEqual(p.ends[0], 'end'); assert.equal(p.K.skitNow, '');
    }
  },
  'a skit ends when she is picked up, when a screen opens, when a game starts, when life goes off'() {
    let p = skit(); p.frames(1200); p.K.act('pickUp'); p.frames(4000); assert.equal(p.ends.length, 1); assert.notEqual(p.ends[0], 'end');
    p = skit(); p.frames(400); p.el('#screenHelp').hidden = false; p.frames(4000); over(p, 'state');
    p = skit(); p.frames(400); p.K.startGame('mouse'); p.frames(3500); assert.equal(p.ends.length, 1); assert.equal(p.K.skitNow, '');
    p = skit(); p.frames(400); p.K.life(false); over(p, 'state');
  },
  'a tap ends a soft skit and she stays where she is; a hard one goes on, only picking her up ends it'() {
    let p = skit(); p.frames(400); const x = p.k().bx; p.finger(); over(p, 'touch'); p.frames(3000); assert(Math.abs(p.k().bx - x) < 1, 'she stays under the hand');
    p = skit({ opts: { soft: false } }); p.frames(400); p.finger(); assert.equal(p.K.skitNow, 't', 'hard'); assert.equal(p.K.skit('u', steps([])), false); p.frames(8000); over(p, 'end');
    p = skit({ opts: { soft: false } }); p.frames(400); p.finger(1200); p.frames(1500); assert.equal(p.ends.length, 1, 'picked up'); assert.notEqual(p.ends[0], 'end');
  },
  'a tap while she washes: she freezes, then goes on; no meow'() {
    const p = open(); p.frames(5000); p.calm('groom'); p.frames(600); p.k().greet = false; p.finger(); assert.equal(p.k().opts.groom, 'freeze'); assert(!p.k().opts.meow);
    p.frames(1000); assert.equal(p.k().opts.groom, 'lick');
  },
  'a touch ends a micro-act'() {
    const p = open(); p.frames(5000); p.calm(); p.k().micro = null; assert(p.K.microNow('yawn')); assert(p.k().opts.yawn); p.finger(); assert(!p.k().micro && !p.k().opts.yawn);
  },
  'watch: leaving the room ends it; without it she goes on'() {
    let p = skit({ opts: { watch: true } }); p.frames(300); p.K.go('kitchen', -1); p.frames(500); over(p, 'state');
    p = skit(); p.frames(300); p.K.go('kitchen', -1); p.frames(8000); over(p, 'end');
  },
  'a second skit is refused while one runs, an unknown one always'() {
    const p = skit(); assert.equal(p.K.skit('u', steps([])), false, 'she is not free'); p.frames(8000);
    assert.equal(p.K.skit('nothing'), false, 'an unknown one');
  },
  // every scene of hers, cut short at every moment by everything that can happen: nothing of it is left behind
  'the scenes: each one ends by itself, and leaves nothing behind when cut short'() {
    const own = { tunnel: ['tunnel', 0.5, 0.86], scratch: ['scratcher', 0.35, 0.9] }, IDS = ['tunnel', 'scratch', 'boot', 'pond', 'zoom', 'fly', 'hello', 'finger'];
    const begin = id => {
      const p = open(); p.frames(5000); p.calm();
      const f = own[id]; if (f) { p.st().owned[f[0]] = true; p.st().furniture[f[0]] = { room: 'living', x: f[1], y: f[2] }; p.K.act('opened'); }
      if (id === 'boot') { p.K.go('hall', 1); p.K.state.G.her = 'hall'; }
      if (id === 'pond' || id === 'fly') { p.K.go('garden', 1); p.K.state.G.her = 'garden'; }
      const k = p.k(); k.act = k.place = null; k.idle = { p: { room: p.K.her, pose: 'sit', fx: 200, fy: 548 }, until: p.t + 1e8 }; p.K.settle(); k.idle.until = p.t + 1e8; k.petAt = -1e9;
      if (id === 'fly') { assert(p.K.fly({ x: 260, y: 420 }), 'fly starts ' + JSON.stringify([p.K.her, p.k().pose, p.K.E.health(p.st()), p.K.skitNow])); return p; }   // the fake page has no butterfly
      if (id === 'finger') { p.point('down', 90, 450); p.frames(500); assert.equal(p.K.skitNow, 'finger'); p.point('up', 90, 450); return p; }
      assert(p.K.skit(id), id + ' starts'); return p;
    };
    const clean = (p, what) => {
      const k = p.k(); assert.equal(p.K.skitNow, '', what); assert(!(k.act && k.act.kind === 'skit'), what); assert(!p.K.props.tunnel, what + ': not in the tunnel');
      if (p.K.her === p.K.view && !p.K.E.health(p.st()).out) assert(!k.gone, what + ': seen again'); assert(k.sc > 0.7, what + ': her own size ' + k.sc);
    };
    const CUT = {
      asleep: nap, carried: p => p.K.act('pickUp'), away: p => p.K.go(p.K.view === 'kitchen' ? 'living' : p.K.view === 'living' ? 'kitchen' : 'living', -1), help: p => { p.el('#screenHelp').hidden = false; }, game: p => p.K.startGame('laserRun'),
      stroke: p => { const x = p.K.state.K.pose; stroke(p); p.stroked = [x, p.k().pose, p.k().bx]; },
      food: p => { p.st().needs.food = 10; p.st().bowl = 0; p.K.act('feed', 'kibble'); }, off: p => p.K.life(false), hidden: p => { p.hidden = true; p.fire('document', 'visibilitychange'); p.frames(2000); p.hidden = false; p.fire('document', 'visibilitychange'); },
    };
    for (const id of IDS) {
      let p = begin(id), len = 0; p.frames(30000, () => { len = p.t; return p.K.skitNow !== ''; }); clean(p, id + ' by itself'); assert(len > 0 && p.K.skitNow === '', id);
      for (const [how, cut] of Object.entries(CUT)) for (const ms of [100, 900, 2000, 3000, 4200, 6500, 11000]) {
        p = begin(id); p.frames(ms); if (!p.K.skitNow) continue; cut(p);
        if (how === 'carried') { p.frames(300); p.k().carry = null; p.K.act('putDown', 'floor'); }
        if (how === 'stroke' && !p.K.skitNow && !p.k().gone && !p.k().walking) {   // she stays under the hand, in a pose to be stroked in
          assert(/^(sit|loaf|groom|belly|window|rearUp|stretch)$/.test(p.k().pose), `${id} stroked at ${ms}: ${p.k().pose}`); const x = p.k().bx; p.frames(3000); assert(Math.abs(p.k().bx - x) < 2 && !(p.k().place && p.k().place.until > p.t && Math.abs(p.k().place.p.fx - x - 106 * p.k().sc) > 20), `${id} stroked at ${ms}: she goes away`);
        }
        p.frames(how === 'food' ? 30000 : 6000); if (how === 'stroke') p.frames(20000, () => p.K.skitNow !== ''); /* in the tunnel no hand reaches her */ p.el('#screenHelp').hidden = true; if (p.K.game) p.K.stopGame(true); p.frames(5000); clean(p, `${id}, ${how} at ${ms}`);
      }
    }
  },
  'zoomies: once in an evening, on their own; the rug is smooth again after a minute'() {
    const p = open({ at: new Date(2026, 9, 15, 19, 0).getTime() }); p.frames(5000); let n = 0, was = '', ruff = false;
    p.frames(420000, () => { if (p.t % 5000 === 0 && !p.K.skitNow) { p.K.setNow; p.calm(); } const id = p.K.skitNow; if (id === 'zoom' && was !== 'zoom') n++; was = id; ruff = ruff || p.K.props.ruff; });
    assert.equal(n, 1); assert(ruff, 'the rug'); assert(!p.K.props.ruff);
  },
  'zoomies after the litter box: now and then, never twice in two hours'() {
    const p = open(); p.frames(5000); let runs = 0, was = '';
    const visit = () => {
      p.calm(); p.K.state.G.view = p.K.state.G.her = 'hall'; const k = p.k(); k.idle = { p: { room: 'hall', pose: 'sit', fx: 200, fy: 548 }, until: p.t + 1e8 }; p.K.settle(); k.petAt = -1e9; p.frames(21000);
      p.K.litter(); p.frames(26000, () => { const id = p.K.skitNow; if (id === 'zoom' && was !== 'zoom') { runs++; assert(!p.K.props.ruff, 'the rug lies in the obývák'); } was = id; });
    };
    for (let i = 0; i < 40 && !runs; i++) visit(); assert.equal(runs, 1, 'they came'); for (let i = 0; i < 12; i++) visit(); assert.equal(runs, 1, 'not again so soon');
  },
  'a toy: a tap on it pushes it and nothing else; throwing one ends her own scene'() {
    const p = open(); p.frames(5000); p.calm(); assert(p.K.skit('t', steps([])));
    p.fire('#tray', 'click', { detail: 0, target: { closest: () => ({ dataset: { item: 'mouse' } }) } }); assert.equal(p.K.skitNow, '', 'the toy wins');
    p.K.act('pickUp'); p.k().carry = null; p.K.act('putDown', 'floor'); p.frames(200); p.st().asleep = true; p.st().sleepAt = p.st().t;   // she leaves it alone
    const at = () => p.K.itemPoint('mouse'), a = at(); p.point('down', a.x, a.y); p.frames(60); p.point('up', a.x, a.y); p.frames(500);
    const b = at(); assert(Math.hypot(a.x - b.x, a.y - b.y) > 3, 'it rolls'); assert.equal(p.K.skitNow, ''); assert(!Object.entries(p.K.props).some(([k, v]) => v && k !== 'lamp'), 'no thing of the room moved');
  },
  'stroked while an older place still waits for her: she stays under the hand'() {
    const p = open(); p.frames(6000); p.calm(); const k = p.k(); k.place = { p: { room: 'living', pose: 'window', fx: 300, fy: 560 }, until: p.t + 25000 }; k.idle = null; p.K.settle(); k.petAt = -1e9; p.frames(300);
    p.point('down', 90, 450); p.frames(2600); assert(p.K.hold.touched); const x = k.bx; stroke(p); assert.equal(p.K.skitNow, ''); p.frames(5000); assert(Math.abs(k.bx - x) < 2, 'she did not walk off');
  },
  'stroked while scratching she sits; after the run of the zoomies a touch is petting'() {
    let p = skit(); p.k().pose = 'scratch'; stroke(p); assert.equal(p.k().pose, 'sit');
    p = open({ at: new Date(2026, 9, 15, 19, 0).getTime() }); p.frames(5000); p.calm(); assert(p.K.skit('zoom')); p.frames(3000); p.finger(); assert.equal(p.K.skitNow, 'zoom', 'running: not now');
    p.frames(15000, () => !(p.k().pose === 'sit' && !p.k().walking && p.K.her === p.K.view && !p.k().gone && p.t > 11000)); p.frames(200); p.finger(); assert.equal(p.K.skitNow, '', 'sitting again: a touch ends it');
  },
  'washing because her coat wants it: a tap gets the answer, not the freeze'() {
    const p = open(); p.frames(5000); p.calm(); p.st().needs.coat = 5; p.K.act('opened'); p.k().idle = null; p.K.settle(); p.frames(3000); assert.equal(p.k().pose, 'groom'); assert.equal(p.K.E.wants(p.st()), 'coat');
    p.k().greet = false; p.finger(); assert(p.k().opts.groom !== 'freeze' && p.k().opts.meow, JSON.stringify(p.k().opts));
  },
  'a tap or a long press on the tunnel sends her out at once, whatever she does in it'() {
    for (const wait of [100, 900, 2600, 5000]) for (const press of [60, 900]) {
      const p = open(); p.frames(5000); p.calm(); p.st().owned.tunnel = true; p.st().furniture.tunnel = { room: 'living', x: 0.5, y: 0.86 }; p.K.act('opened'); p.calm(); p.k().petAt = -1e9;
      assert(p.K.skit('tunnel')); p.frames(9000, () => !p.K.props.tunnel); assert(p.K.props.tunnel); p.frames(wait);
      p.point('down', 200, 496); p.frames(press); p.point('up', 200, 496); assert(!p.K.props.tunnel, `out after ${wait}, pressed ${press}`); assert.equal(p.K.skitNow, 'tunnel', 'she runs out of it, she does not just stand before it'); p.frames(100); assert(p.k().pose === 'run' || p.k().sc > 0.7, p.k().pose + p.k().sc);
    }
  },
  'a toy, an item or the laser while she is in the tunnel: she shoots out, never just appears before it'() {
    const doing = { toy: p => p.fire('#tray', 'click', { detail: 0, target: { closest: () => ({ dataset: { item: 'mouse' } }) } }), item: p => p.K.pick('treat', 200, 700), treat: p => p.K.act('treat'), laser: p => p.fire('#btnLaser', 'click') };
    for (const [what, act] of Object.entries(doing)) for (const wait of [100, 2600, 5000]) {
      const p = open(); p.frames(5000); p.calm(); p.st().owned.tunnel = true; p.st().furniture.tunnel = { room: 'living', x: 0.5, y: 0.86 }; p.K.act('opened'); p.calm(); p.k().petAt = -1e9;
      assert(p.K.skit('tunnel')); p.frames(9000, () => !p.K.props.tunnel); p.frames(wait); assert(p.K.props.tunnel); act(p);
      assert(!p.K.props.tunnel && !p.k().gone, what); assert.equal(p.k().pose, 'run', `${what} after ${wait}: she runs out`); assert(p.k().walking);
      p.frames(1200); assert.equal(p.K.skitNow, '', what + ': and is free'); if (what === 'toy') { p.frames(9000); assert(p.K.events.some(e => e.type === 'played' || e.type === 'ignore'), 'and plays'); }
    }
  },
  'a still finger in bad weather: she stays, looks and meows once in 20 s; right beside her it gets the nose'() {
    for (const [w, temp] of [['rain', 12], ['storm', 15], ['snow', 0], ['clear', -5]]) {
      const p = open(); p.frames(6000); p.K.go('garden', 1); p.K.state.G.her = 'garden'; for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95;
      p.K.E.sky = () => ({ w, temp, real: true }); const k = p.k(); k.act = null; k.idle = null; k.place = { p: { room: 'garden', pose: 'loaf', fx: 300, fy: 470, ax: 115 }, until: p.t + 1e8 }; p.K.settle(); k.petAt = -1e9;
      let meows = 0; const say = p.K.I.sound.say; p.K.I.sound.say = (kind, ...a) => { if (['plaintive', 'long'].includes(kind)) meows++; return say.call(p.K.I.sound, kind, ...a); };
      const x = k.bx; for (let i = 0; i < 3; i++) { p.point('down', 80, 540); p.frames(700); assert.equal(p.K.skitNow, '', w); assert(k.micro && k.micro.o.gaze, w + ': she looks'); p.frames(1500); p.point('up', 80, 540); p.frames(500); }
      assert(Math.abs(k.bx - x) < 2, w + ': she stays'); assert.equal(meows, 1, w + ': meows');
      const f = 106 * k.sc, cx = k.bx + f; p.point('down', cx - 40, 440); p.frames(600); assert.equal(p.K.skitNow, 'finger', w + ': right beside her'); p.frames(2500); assert(p.K.hold.touched); p.point('up', cx - 40, 440);
    }
  },
  'a hold ends with its own finger only, also when a game began meanwhile'() {
    let p = open(); p.frames(6000); p.calm(); p.point('down', 90, 450); p.frames(1000); p.K.startGame('mouse'); p.frames(300); p.point('up', 90, 450); assert(!p.K.hold.on, 'a game'); p.K.stopGame(true); p.frames(500);
    p = open(); p.frames(6000); p.calm(); p.point('down', 90, 450); p.frames(1000); assert(p.K.hold.on); p.point('down', 330, 450, { id: 2 }); p.frames(800); p.point('up', 330, 450, { id: 2 }); assert(p.K.hold.on, 'the second finger lifted'); p.point('up', 90, 450); assert(!p.K.hold.on);
  },
  'the welcome in the garden: only when it is fine; in rain, snow or wet she stays and meows'() {
    const seen = {};
    for (let d = 0; d < 330 && Object.keys(seen).length < 4; d += 3) {
      const p = open({ at: new Date(2026, 0, 2 + d, 11, 0).getTime() }); p.K.life(false); p.frames(2000); p.K.go('garden', 1); if (!p.st().yard) continue;
      for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; const sky = p.K.E.sky(p.t0 + p.t, p.st()), w = p.K.E.health(p.st()).wet ? 'wet' : sky.w; if (seen[w] || (sky.w === 'fog')) continue;
      p.frames(4000); p.K.life(true); p.k().petAt = -1e9; const x = p.k().bx; p.K.hello(); let ran = false, meow = false; p.frames(2500, () => { ran = ran || p.K.skitNow === 'hello'; meow = meow || !!p.k().opts.meow; });
      if (!p.K.E.health(p.st()).garden || p.K.E.mood(p.st()) === 'grumpy') continue;
      seen[w] = true; assert.equal(ran, /^(clear|cloudy)$/.test(w), w); if (!ran) assert(meow, w + ': she meows'); void x;
    }
    assert(seen.rain || seen.storm || seen.wet, 'rain came: ' + Object.keys(seen)); assert(seen.snow, 'snow came: ' + Object.keys(seen)); assert(seen.clear || seen.cloudy);
  },
  'a treat picked up in the middle of her scene: she stops, looks and stands still'() {
    for (const id of ['hello', 'boot', 'scratch']) for (const ms of [200, 700, 1200]) {
      const p = open(); p.frames(6000); p.calm(); if (id === 'boot') { p.K.go('hall', 1); p.K.state.G.her = 'hall'; const k = p.k(); k.act = k.place = null; k.idle = { p: { room: 'hall', pose: 'sit', fx: 300, fy: 548 }, until: p.t + 1e8 }; p.K.settle(); }
      if (id === 'scratch') { p.st().owned.scratcher = true; p.st().furniture.scratcher = { room: 'living', x: 0.35, y: 0.9 }; p.K.act('opened'); p.calm(); }
      p.k().petAt = -1e9; assert(p.K.skit(id), id); p.frames(ms); if (!p.K.skitNow) continue;
      p.K.pick('treat', 200, 700); assert.equal(p.K.skitNow, ''); assert(!p.k().walking, 'stands'); assert(p.k().micro && p.k().micro.o.gaze && p.k().opts.gaze, `${id} at ${ms}: she looks at it`); const x = p.k().bx; p.frames(2500); assert(Math.abs(p.k().bx - x) < 2, id + ': still there');
    }
  },
  'touched in the air she comes down and sits on the ground'() {
    for (const ms of [500, 650, 800, 900, 1000]) {
      const p = open(); p.frames(6000); p.K.go('garden', 1); p.K.state.G.her = 'garden'; const k = p.k(); k.act = k.place = null; k.idle = { p: { room: 'garden', pose: 'sit', fx: 150, fy: 540 }, until: p.t + 1e8 }; p.K.settle(); k.idle.until = p.t + 1e8; k.petAt = -1e9;
      const feet = () => k.by + 186 * 1.06 * k.sc, y = feet(); assert(p.K.fly({ x: 260, y: 420 })); p.frames(ms); const air = /^jump/.test(k.pose); p.finger(); p.frames(1500); if (ms > 600 && ms < 950) assert(air, 'in the air at ' + ms);
      assert.equal(p.K.skitNow, ''); assert(Math.abs(feet() - y) < 3, `touched after ${ms} ms: ${feet() - y} from the ground`); assert.equal(k.pose, 'sit');
    }
  },
  'watched in the kitchen or the hall she only goes next door, never turns round on the way, and comes back'() {
    let seen = 0;
    for (const from of ['kitchen', 'hall']) for (const seed of [7, 99, 1234]) for (const hour of [11, 19]) {
      const p = open({ seed, at: new Date(2026, 9, 15, hour, 0).getTime() }); p.frames(6000); p.calm(); const S = p.K.state, L = p.K.places(); S.G.view = S.G.her = from; S.K.act = S.K.place = null; S.K.idle = { p: { room: from, pose: 'sit', fx: 200, fy: 548 }, until: 0 };
      let trips = 0, home = null, there = false;
      p.frames(500000, () => {
        if (p.t % 20000 === 0) { p.fire('document', 'pointerdown', { target: { closest: () => null } }); for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; p.st().asleep = false; }
        const i = S.K.idle; if (p.K.skitNow || !i) return;
        if (i.home && i !== home) { home = i; there = false; trips++; assert.equal(Math.abs(L.indexOf(i.p.room) - L.indexOf(from)), 1, from + ' to ' + i.p.room); }
        if (home && p.K.her === home.p.room) there = true;
        if (home && i !== home && !i.pet && !i.home && p.K.her === from) { if (!S.K.place && !S.K.act && home.until < p.t) assert(there, from + ': turned round on the way'); home = null; }
      });
      seen += trips;
    }
    assert(seen > 3, seen + ' trips');
  },
  'micro-acts vary: never the same twice running, a yawn at most once in 45 s'() {
    const p = open({ at: new Date(2026, 9, 15, 19, 0).getTime() }), acts = []; p.frames(5000); p.calm();
    let cur = null; Object.defineProperty(p.k(), 'micro', { get: () => cur, set(m) { if (m && !(cur && cur.o.gaze && m.o.gaze)) acts.push([m.o.yawn ? 'yawn' : m.o.slowBlink ? 'slow' : m.o.gaze ? 'look' : Object.keys(m.o)[0], p.t]); cur = m; } });   // also one that the next moment ended
    p.frames(400000, () => { if (p.K.skitNow || (p.k().pose !== 'sit' && !p.k().micro)) p.calm(); });
    let n = 0, yawn = -1e9; acts.forEach(([name, t], i) => { n++; if (i) assert.notEqual(name, acts[i - 1][0], `twice ${name} at ${t}`); if (name === 'yawn') { assert(t - yawn > 45000, 'a yawn after ' + (t - yawn)); yawn = t; } });
    assert(n > 25, n + ' acts');
  },
  'while the player is with her she is hardly ever away, and soon back; never the same spot twice running'() {
    let away = 0, total = 0, longest = 0;
    for (const seed of [7, 99, 1234, 5]) {
      const p = open({ seed }); p.frames(6000); p.calm(); p.k().idle = null; let gone = 0, idle = null, before = null;
      p.frames(600000, () => {
        if (p.t % 60000 === 0) { p.fire('document', 'pointerdown', { target: { closest: () => null } }); for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; }
        const h = p.K.E.health(p.st()); if (h.asleep || h.out || h.hiding || p.st().visit || p.st().kid.visit) { gone = 0; if (h.asleep) { p.st().asleep = false; } return; }
        total += 50; if (p.K.her !== 'living') { away += 50; gone += 50; longest = Math.max(longest, gone); } else gone = 0;
        const i = p.k().idle; if (i && i !== idle && !i.pet) { if (before && !i.home && !before.home && before.room === i.p.room) assert(!(before.pose === i.p.pose && Math.hypot(before.fx - i.p.fx, before.fy - i.p.fy) < 14 && p.t - before.at > 100 && !i.back), 'the same again: ' + i.p.pose); before = Object.assign({ at: p.t, home: i.home }, i.p); idle = i; }
      });
    }
    assert(total > 400000, 'watched ' + total); assert(away / total < 0.2, 'away ' + Math.round(away / total * 100) + ' %'); assert(longest <= 45000, 'the longest ' + longest);
  },
  'the welcome: at an opening, not after a minute away, again after a long one; the view is hers'() {
    const p = open(); const seen = [], look = ms => p.frames(ms, () => { const id = p.K.skitNow; if (id && seen[seen.length - 1] !== id) seen.push(id); });
    look(1000); assert.deepEqual([...seen], ['hello'], 'first thing'); p.frames(5000); assert.equal(p.K.skitNow, ''); assert.equal(p.K.her, p.K.view);
    seen.length = 0; p.calm(); p.leave(60000); look(3000); assert.deepEqual([...seen], [], 'a minute in another app');
    p.calm(); p.K.go('hall', 1); p.K.state.G.her = 'living'; p.leave(12 * 60000, 0); assert.equal(p.K.view, p.K.her, 'the room she is in');
    for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; look(3000); assert(seen.includes('hello'), 'after 12 minutes');
  },
  'the welcome never stands in the way: food, a toy, another room, a game, a tap'() {
    const doing = { food: p => { p.st().needs.food = 10; p.st().bowl = 0; p.K.act('feed', 'kibble'); }, toy: p => p.fire('#tray', 'click', { detail: 0, target: { closest: () => ({ dataset: { item: 'yarn' } }) } }), room: p => p.K.go(p.K.view === 'living' ? 'hall' : 'living', 1), game: p => p.K.startGame('laserRun'), tap: p => p.finger() };
    for (const [what, act] of Object.entries(doing)) for (const ms of [100, 500, 1500, 2300]) {
      const p = open(); p.frames(450); for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; assert.equal(p.K.skitNow, 'hello'); p.frames(ms); act(p); p.frames(200); assert.equal(p.K.skitNow, '', what + ' at ' + ms);
    }
  },
  'a still finger: she walks to it at every height, touches it, and sits there; a lift on her way changes nothing'() {
    for (const [y, pose] of [[340, 'sit'], [450, 'sit'], [560, 'sniff']]) for (const early of [false, true]) {
      const p = open(); p.frames(6000); p.calm(); p.point('down', 90, y); p.frames(500); assert(p.K.hold.on, 'held'); assert.equal(p.K.skitNow, 'finger');
      if (early) { p.frames(500); p.point('up', 90, y); assert(!p.K.hold.on); p.frames(3000); assert.equal(p.K.skitNow, ''); assert(!p.K.hold.touched, 'not touched'); }
      else { p.frames(3000); assert(p.K.hold.touched, 'touched at ' + y); assert.equal(p.k().pose, pose); p.point('up', 90, y); p.frames(1500); }
      assert.equal(p.K.skitNow, ''); assert.equal(p.k().pose, 'sit'); const x = p.k().bx + 106 * p.k().sc; assert(Math.abs(x - 90) < 80, 'she is by it: ' + x);
    }
  },
  'a still finger never drags the room, and a second one can stroke her meanwhile'() {
    const p = open(); p.frames(6000); p.calm(); p.point('down', 90, 450); p.frames(2500); assert(p.K.hold.on);
    p.point('down', 200, 500, { id: 2, on: true }); for (let i = 1; i <= 12; i++) { p.frames(50); p.point('move', 200 + i * 9, 500, { id: 2, on: true }); } assert.equal(p.K.skitNow, '', 'stroked: petting'); assert(p.K.hold.on, 'the first finger still holds');
    p.point('up', 308, 500, { id: 2, on: true }); p.frames(200); assert(p.K.hold.on);
    const view = p.K.view; for (let i = 1; i <= 20; i++) { p.frames(30); p.point('move', 90 + i * 14, 450); } assert(!p.K.hold.on, 'drifted: over'); p.point('up', 370, 450); p.frames(600); assert.equal(p.K.view, view, 'the room stays');
    p.k().petAt = -1e9; p.finger(1000); assert(p.K.events.some(e => e.type === 'held'), 'a hold on her still picks her up');
  },
  'she follows from room to room by chance, never from the garden, never twice in 90 s'() {
    const p = open(); p.frames(6000); p.st().bond = 950; p.st().lvl = 4; let came = 0, last = -1e9;
    for (let i = 0; i < 30; i++) { p.calm(); p.k().petAt = -1e9; p.K.go('kitchen', -1); p.frames(9000); if (p.K.her === 'kitchen' && p.k().place && p.k().place.p.follow) { came++; assert(p.t - last > 80000, 'too soon'); last = p.t; } }
    assert(came >= 1, 'she came'); assert(came < 12, came + ' of 30');
    for (let i = 0; i < 15; i++) { p.K.go('garden', 1); p.frames(500); p.K.go('hall', -1); p.frames(8000); assert(!(p.k().place && p.k().place.p.follow), 'not from the garden'); }
  },
  'the lap: she kneads, a held finger gets her paw, both end; nothing over a warning'() {
    const p = onLap(); let knead = false; p.frames(12000, () => { knead = knead || p.K.lap.knead; }); assert(knead, 'she kneads');
    p.finger = null; const st = p.K.state.K; p.point('down', 200, 500, { on: true }); p.touching = true; p.frames(700); assert(p.K.lap.paw, 'the paw over the finger'); assert(st.opts.pawOver && !st.opts.knead);
    p.point('up', 200, 500, { on: true }); p.frames(300); assert(p.K.lap.paw, 'it stays a moment'); p.frames(600); assert.equal(p.K.lap.paw, null); assert(p.K.E.health(p.st()).lap, 'never picked up from the lap');
    st.warnUntil = p.t + 3000; p.K.act('opened'); p.point('down', 200, 500, { on: true }); p.touching = true; p.frames(700); assert(!p.K.lap.paw); assert(st.opts.warn && !st.opts.knead && !st.opts.content && !st.opts.pawOver && st.opts.eyes !== 'closed', JSON.stringify(st.opts));
    p.point('up', 200, 500, { on: true }); p.K.act('lapOff'); p.frames(500); assert(!p.K.lap.paw && !p.K.lap.knead, 'nothing of it off the lap');
  },
  'micro-acts: the picture changes at least every 12 s, and goes back'() {
    const p = open(); p.frames(5000); p.calm();
    let last = p.key(), since = p.t, max = 0, n = 0;
    p.frames(150000, () => { const k = p.key(); if (k !== last) { max = Math.max(max, p.t - since); since = p.t; last = k; n++; } if (p.k().pose !== 'sit') p.calm(); });
    assert(max <= 12000, 'the longest stretch ' + max); assert(n > 20, n + ' changes');
  },
  'no micro-act while she sleeps, eats, is carried, in a game, or with life off'() {
    const states = {
      asleep: p => { nap(p); },
      carried: p => { p.k().carry = { p: { x: 200, y: 300 }, r: { x: 200, y: 300 } }; },
      game: p => p.K.startGame('mouse'), off: p => p.K.life(false), dialog: p => { p.el('#modal').hidden = false; }, act: p => { p.k().act = { kind: 'x', p: { room: 'living', pose: 'sit', fx: 200, fy: 548 }, ms: 1e6, until: p.t + 1e6, started: p.t }; },
    };
    for (const [name, set] of Object.entries(states)) { const p = open(); p.frames(5000); p.calm(); p.k().micro = null; set(p); p.frames(25000, () => assert(!p.k().micro, name)); }
  },
  'washing goes in stages and stops with her; life(false) only licks'() {
    const p = open(); p.frames(5000); p.calm('groom');
    const seen = new Set(); p.frames(16000, () => { if (p.k().pose === 'groom') seen.add(p.k().opts.groom); }); assert.deepEqual([...seen].sort(), ['chest', 'lick', 'wipe']);
    p.calm('sit'); p.frames(3000); assert.equal(p.k().opts.groom, undefined);
    p.K.life(false); p.calm('groom'); p.frames(9000, () => assert.equal(p.k().opts.groom, 'lick'));
  },
  'how she sleeps goes with the season and does not change in one sleep'() {
    const how = (at, mv) => { const p = open({ at }); p.frames(5000); p.calm(); nap(p); p.k().act = null; const L = new Set(); p.frames(15000, () => { if (p.k().sleepLook) L.add(p.k().sleepLook); }); assert.equal(L.size, 1); return [...L][0]; };
    assert.equal(how(new Date(2026, 0, 15, 22, 0).getTime()), 'tight'); assert.equal(how(new Date(2026, 6, 15, 13, 30).getTime()), 'side');
  },
  'the chase: legs one after another with every cat, both swap ends'() {
    for (const id of ['mourek', 'bivoj', 'fousek', 'ciperka']) for (const seed of [7, 99]) {
      const p = open({ seed }); p.frames(5000); for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95;
      p.K.go('garden', 1); p.frames(3000); p.K.forceVisit(id, 'chase'); p.k().place = null; p.k().petAt = -1e9;
      const xs = []; let run = false;
      p.frames(40000, () => { const r = p.k().walking && p.k().pose === 'run'; if (r && !run) xs.push(p.k().goal.bx); run = r; });
      assert(xs.length >= 8, id + ': ' + xs.length + ' legs'); assert(Math.max(...xs) - Math.min(...xs) > 120, id + ': the ends are ' + (Math.max(...xs) - Math.min(...xs)));
    }
  },
  'kittens: no dialog by itself, the hint line asks for names, not after "Později"'() {
    const p = open(); p.frames(5000); p.K.go('garden', 1); p.K.forceKittens('liza', 'wander'); p.frames(30000);
    assert(p.el('#modal').hidden, 'no dialog'); assert(p.el('#hint').textContent.includes('nemají jména'), p.el('#hint').textContent);
    p.K.kittenDialog(); p.choose('Později'); p.frames(1000); p.K.act('opened'); assert(!p.el('#hint').textContent.includes('nemají jména'));
  },
  'Výcvik with Anička: she stands beside Koxa, then goes on as before'() {
    const p = open({ at: T0 + 5 * HOUR }); p.frames(5000); p.calm(); p.st().bond = 200; p.K.forceKid('house', 'ribbon'); p.frames(6000);
    assert(p.K.kid.shown, 'she is here'); p.fire('#btnMore', 'click'); p.choose('Výcvik'); p.choose('Sedni'); p.frames(5000);
    assert(Math.abs(p.K.kid.at.x - 200) > 100 && p.K.kid.pose === 'stand', JSON.stringify(p.K.kid.at)); p.fire('window', 'popstate');
  },
  'a purr keeps its kind however she is stroked; only a calm one grows into the happy one, and not at once'() {
    const heard = p => { const log = [], S = p.K.I.sound, f = S.purr; S.purr = (on, x, q) => { if (on) log.push([p.t, x, q && q.kind]); return f.call(S, on, x, q); }; return log; };
    const p = open(); p.frames(5000); p.calm(); const log = heard(p); p.st().traits.spots = ['tailBase']; p.st().bond = 200;
    let i = 1; for (const to = p.t + 20000; p.t < to; i++) { for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; p.K.act('stroke', { region: i % 3 ? 'back' : 'tailBase', along: 'along', speed: 200 }); p.frames(300); }
    const kinds = log.map(x => x[2]), flips = kinds.filter((k, j) => j && k !== kinds[j - 1]).length;
    assert(log.length > 10 && new Set(log.map(x => x[1])).size > 1, 'she purrs, the intensity moves: ' + log.length); assert(kinds[0] === 'content' && flips === 1, flips + ' changes: ' + kinds.join(' '));
    const at = kinds.indexOf('happy'); assert(at > 0 && log[at][0] - log[0][0] >= 3900 && log[at][0] - log[0][0] < 6000, 'happy after a while: ' + (log[at] && log[at][0] - log[0][0]));
  },
  'a purr ends with its moment: she is left in another room, cross, or off the lap'() {
    const purring = p => p.K.I.sound.heard, listen = p => { const S = p.K.I.sound, f = S.purr; S.heard = false; S.purr = (on, ...a) => { S.heard = !!on; return f.call(S, on, ...a); }; };
    const strokes = p => { for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; p.K.act('stroke', { region: 'back', along: 'along', speed: 200 }); assert(purring(p) && p.k().purrUntil > p.t, 'she purrs'); };
    const quiet = (p, what) => { assert(!purring(p) && p.k().purrUntil <= p.t && !p.k().opts.purring, what); };
    let p = open(); listen(p); p.frames(5000); p.calm(); strokes(p); p.k().purrUntil = p.t + 9000; p.st().asleep = true; p.K.go('kitchen', 1); p.K.state.G.her = 'living'; p.frames(150); quiet(p, 'left alone');
    p = open(); listen(p); p.frames(5000); p.calm(); strokes(p); p.k().earsUntil = p.t + 3000; p.frames(150); quiet(p, 'ears back');
    for (const type of ['blowUp', 'woken', 'bite', 'scared']) {
      p = open(); listen(p); p.frames(5000); p.calm(); strokes(p); const act = p.K.E.act; p.K.E.act = (st, ...q) => ({ ...act(st, ...q), events: [{ type }] }); p.K.act('opened'); p.K.E.act = act; quiet(p, type + ': at once');
    }
    p = onLap(); listen(p); strokes(p); p.k().purrUntil = p.t + 9000; p.K.act('lapOff'); p.frames(150); quiet(p, 'the player stood up');
  },
  'kneading on the lap: happy with the swell from its start, and a stroke neither ends nor shortens it'() {
    const p = onLap(), log = [], S = p.K.I.sound, f = S.purr; S.purr = (on, x, q) => { log.push([p.t, on, q]); return f.call(S, on, x, q); };
    for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; p.K.act('stroke', { region: 'back', along: 'along', speed: 200 }); assert.equal(log[0][2].kind, 'content');
    for (let i = 0; i < 80 && !p.K.lap.knead; i++) { for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; if (i % 4 === 0) p.K.act('stroke', { region: 'back', along: 'along', speed: 200 }); p.frames(500); }
    assert(p.K.lap.knead, 'she kneads'); const k = log.findIndex(x => x[2] && x[2].pulse); assert(log[k][2].kind === 'happy' && log[k - 1][2].kind === 'content', 'from its start');
    const end = p.k().purrUntil; p.frames(1000); p.K.act('stroke', { region: 'back', along: 'along', speed: 200 }); const last = log.at(-1)[2];
    assert(last.pulse > 0 && last.kind === 'happy' && p.k().purrUntil === end, 'a stroke: ' + JSON.stringify(last)); const n = log.length; p.frames(end - p.t - 200); assert(log.slice(n).every(x => x[1]), 'not over before its time');
    p.frames(500, () => log.at(-1)[1]); assert(!log.at(-1)[1] && p.k().purrUntil <= p.t && log.at(-1)[0] - end < 160, 'sound and face end together');
  },
  'she falls asleep or wakes while she is stroked: the purr follows, once'() {
    for (const first of [false, true]) {
      const p = open(), log = [], S = p.K.I.sound, f = S.purr; p.frames(5000); p.calm(); S.purr = (on, x, q) => { if (on) log.push(q.kind); return f.call(S, on, x, q); };
      const H = p.K.E.health; let asleep = first; p.K.E.health = (...a) => Object.assign({}, H(...a), { asleep });
      const m = /let purrOff = 0, purrBuzz = 0[\s\S]*?\nfunction purr\(ms = 1800[\s\S]*?\n\}/.exec(require('fs').readFileSync(file || require('path').join(__dirname, '../games/kocka/index.html'), 'utf8')), W = { t: 1e5 };
      const purr = new Function('E', 'G', 'K', 'I', 'perf', 'buzz', 'popFx', 'redraw', 'setTimeout', 'clearTimeout', m[0] + '\nreturn purr;')({ health: () => ({ asleep }) }, { st: {} }, { purrUntil: 0 }, { sound: { purr: (on, x, q) => log.push(q.kind) } }, () => W.t, () => {}, () => {}, () => {}, () => 0, () => {});
      for (let i = 0; i < 40; i++) { if (i === 12) asleep = !asleep; purr(asleep ? 1200 : 2000, asleep ? 0.35 : 0.75); W.t += 300; }
      assert.deepEqual(log.filter((k, i) => !i || k !== log[i - 1]), first ? ['sleepy', 'content'] : ['content', 'sleepy']); assert.equal(log.lastIndexOf(log[0]), 11, 'at once');
    }
  },
  'the vibration of kneading only when she kneads'() {
    for (const [o, want] of [["{ kind: 'happy' }", 'purr'], ['{ pulse: 0.7 }', 'knead'], ['null', 'purr']]) {
      const html = require('fs').readFileSync(file || require('path').join(__dirname, '../games/kocka/index.html'), 'utf8'), m = /let purrOff = 0, purrBuzz = 0[\s\S]*?\nfunction purr\(ms = 1800[\s\S]*?\n\}/.exec(html), log = [];
      new Function('E', 'G', 'K', 'I', 'perf', 'buzz', 'popFx', 'redraw', 'fxRnd', 'setTimeout', 'clearTimeout', m[0] + `\npurr(2200, 1, ${o});`)({ health: () => ({}) }, { st: {} }, { purrUntil: 0 }, { sound: { purr() {} } }, () => 1e5, k => log.push(k), () => {}, () => {}, () => 0.5, () => 0, () => {});
      assert.deepEqual(log, [want], o);
    }
  },
  'after a meal a quiet mm now and then, never always'() {
    const p = open(); p.frames(5000); p.calm(); const said = [], S = p.K.I.sound, f = S.say; S.say = (k, q) => { said.push([k, q && q.gain]); return f.call(S, k, q); };
    const N = 60, act = p.K.E.act; p.K.life(false);
    for (let i = 0; i < N; i++) { p.calm(); p.K.state.G.view = p.K.state.G.her = 'kitchen'; p.K.settle(); p.K.E.act = (st, ...q) => ({ ...act(st, ...q), events: [{ type: 'ate' }] }); p.K.act('opened'); p.K.E.act = act; p.frames(50); }
    const mm = said.filter(x => x[0] === 'mm'); assert(mm.length > N * 0.15 && mm.length < N * 0.55, `${mm.length} of ${N}`); assert(mm.every(x => x[1] > 0 && x[1] <= 0.5), 'quietly');
  },
  'an evening yawn is a yawn or the quiet sleepy call, nothing else'() {
    const p = open({ at: new Date(2026, 5, 15, 20, 30).getTime() }); p.frames(5000); p.calm('loaf'); const S = p.K.I.sound, calls = [];
    for (const k of ['say', 'meow']) { const f = S[k]; S[k] = (...a) => { calls.push([k, ...a]); return f.apply(S, a); }; }
    let yawns = 0; for (let i = 0; i < 1200 && calls.length < 3; i++) { p.k().micro = null; p.frames(1000); if (i % 60 === 0) { for (const n of Object.keys(p.st().needs)) p.st().needs[n] = 95; } } yawns = p.sounds.filter(x => x === 'yawn').length;
    assert(yawns >= 1, 'she yawns'); for (const c of calls.filter(c => c[0] === 'meow' || ['mm', 'mew', 'lap', 'sleepy'].includes(c[1]))) assert(c[0] === 'say' && c[1] === 'sleepy' && c[2].gain <= 0.3, JSON.stringify(c));
  },
  'the laser run never runs out of marks, and none is close to the last'() {
    const p = open(); p.frames(5000); p.calm(); p.K.startGame('laserRun'); const S = p.K.game; p.frames(1600);
    for (let i = 0; i < 60; i++) { S.next = S.markers.length; p.frames(50); assert(S.markers.length > i, 'mark ' + i); }
    for (let i = 1; i < 60; i++) assert(Math.hypot(S.markers[i].x - S.markers[i - 1].x, S.markers[i].y - S.markers[i - 1].y) >= 90);
  },
};
function runTests(tests, title) {
  let failed = 0;
  for (const [name, run] of Object.entries(tests)) {
    try { run(); console.log(`  ok    ${name}`); }
    catch (e) { failed++; console.log(`  FAIL  ${name}\n        ${String(e && e.message).split('\n').slice(0, 6).join(' ')}${e && e.code === 'ERR_ASSERTION' ? '' : '\n' + (e && e.stack)}`); }
  }
  console.log(failed ? `\n${failed} FAILED` : `\n${title}: all passed`);
  process.exit(failed ? 1 : 0);
}
module.exports = { open, nap, onLap, runTests };   // tools/kocka-eyes-test.js plays on the same fake page
if (require.main === module) runTests(TESTS, 'Kočka life');
