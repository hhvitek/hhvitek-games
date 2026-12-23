#!/usr/bin/env node
// Tests "Zavři oči" on the whole page with a fake DOM: the player's eyelids (a pull from the top of the picture; what a pull
// by mistake may never do) and the slow blink with the answers of Koxa and the visitors.
//   node tools/kocka-eyes-test.js            the game
//   node tools/kocka-eyes-test.js --file X   another copy of its index.html
// Only Node's built-in modules. Exit code 1 when a test fails.
'use strict';
const assert = require('assert');
const { open, nap, onLap, runTests } = require('./kocka-life-test.js');

const X = 330, Y = 60;   // on the wall, beside her
const at = q => { const p = open(q); p.frames(5000); p.calm(); p.k().petAt = -1e9; p.k().greet = false; return p; };
// a finger goes down at (x, y) and moves by dx, dy in ms
const move = (p, x, y, dx, dy, ms = 300, id = 5) => { const n = Math.max(1, Math.round(ms / 50)); for (let i = 1; i <= n; i++) { p.frames(50); p.point('move', x + dx * i / n, y + dy * i / n, { id }); } };
const down = (p, x = X, y = Y, id = 5) => p.point('down', x, y, { id });
const up = (p, x = X, y = Y, id = 5) => p.point('up', x, y, { id });
// a whole pull, held shut for ms, and the lids open again (the moment they do is p.opened)
function pull(p, ms, q = {}) {
  let shutAt = 0; const x = q.x || X; down(p, x); move(p, x, Y, 0, 260, 200);
  p.frames(2000, () => { shutAt = p.t; return !p.K.lids.shut; }); assert(p.K.lids.shut, 'shut');
  p.frames(ms - 100); up(p, x, Y + 260); p.frames(1000, () => p.K.lids.shut); p.opened = p.t; assert(!p.K.lids.shut);
  void shutAt;
}
const atRest = (p, what = '') => { p.frames(600); const L = p.K.lids; assert.deepEqual([L.c, L.on, L.shut, L.shown], [0, false, false, false], what + ' at rest ' + JSON.stringify(L)); };
// what her drawing says from now on for ms: a list of { t, o } of every change
const watch = (p, ms) => { const L = []; let was = ''; p.frames(ms, () => { const k = p.key(); if (k !== was) { was = k; L.push({ t: p.t, o: p.k().opts, pose: p.k().pose }); } }); return L; };
// she stays as she is by herself: no small act of her own comes in between
const still = p => { p.k().micro = null; p.K.act('opened'); return p; };
const quiet = p => { const S = p.K.state; S.G.st.needs.food = 95; still(p); };
const sulky = (p, kind = 'sulk') => { const st = p.st(); Object.assign(st.tease, { kind, until: st.t + 30 * 60000 }); p.K.act('opened'); p.K.settle(); p.frames(4000); assert(p.K.E.health(p.st())[kind], kind); };
const visit = (p, id) => { p.K.go('garden', 1); p.K.forceVisit(id, 'wander'); p.frames(9000); };
const slowOn = o => !!(o && o.slowBlink);

// she is ready to play in a room; p.has: the classes of her drawing
const stage = (p, room = 'living') => {
  const S = p.K.state, G = S.G; for (const n of Object.keys(G.st.needs)) G.st.needs[n] = 95; G.st.asleep = false; G.st.visit = null; G.st.kid.visit = null;
  const L = p.K.places(); while (p.K.view !== room) { const i = L.indexOf(p.K.view), d = Math.sign(L.indexOf(room) - i); p.K.go(L[i + d], d); }
  G.her = room; S.K.act = S.K.place = null; S.K.idle = { p: { room, pose: 'sit', fx: 240, fy: 520 }, until: p.t + 1e8 }; p.K.settle(); S.K.idle.until = p.t + 1e8; S.K.petAt = -1e9; S.K.greet = false;
};
const play = (q, room) => {
  const p = at(q); p.has = new Set(); const cl = { add: (...a) => a.forEach(x => p.has.add(x)), remove: (...a) => a.forEach(x => p.has.delete(x)), toggle: (x, on) => { if (on === undefined ? !p.has.has(x) : on) p.has.add(x); else p.has.delete(x); }, contains: x => p.has.has(x) };
  p.el('#catArt').classList = p.art = cl; p.K.E.sky = () => ({ w: 'clear', temp: 15, real: true }); p.K.E.weather = () => 'clear'; stage(p, room); return p;
};
// a game that has got to one still (open eyes), to an ending under way, or to the dark
const still1 = (id, room = { curtain: 'living', box: 'living', wardrobe: 'hall', counter: 'kitchen', branch: 'garden' }[id] || 'living') => { const p = play({}, room); p.K.oci.last({ ids: [id], end: 'nose' }); assert(p.K.oci.start(1), id); p.K.eyes(1); p.frames(1700); p.K.eyes(0); p.frames(900); assert.equal(p.K.oci.state.id, id); return p; };
const ending = (id, ms) => () => { const p = play({}); p.K.oci.last({ ids: [], end: id }); assert(p.K.oci.start(1)); p.K.eyes(1); p.frames(1700); p.K.eyes(0); p.frames(ms); assert(p.K.oci.state.ending, id); return p; };
const dark = (ms, id = 'crouch') => () => { const p = still1(id); p.K.oci.last(null); p.K.eyes(1); p.frames(ms); return p; };
const seenAs = p => { const k = p.k(); return [k.pose, k.bx.toFixed(1), k.by.toFixed(1), k.sc.toFixed(3), k.flip].join(); };
// the rule: her place, size and pose change only under quite shut lids, until the ending
const statue = (p, what) => { let was = seenAs(p), on = false; return () => { const s = p.K.oci.state, now = seenAs(p); if (s.on && now !== was && !s.ending) assert(p.K.lids.c >= 0.985, `${what}: moved from ${was} to ${now} at ${p.K.lids.c}`); if (s.on && !s.ending && s.i >= 0 && !/^(nose|rub)$/.test(s.id)) assert(p.has.has('kx-stone'), what + ': a statue'); if (s.on && p.K.lids.c < 0.9) on = true; was = now; void on; }; };
// the lids never show her shrink: a close-up is seen only as it was, then she has her own size
const blinkOnly = (p, what) => { let was = seenAs(p), big = p.k().sc > 1.1, t = p.t; return () => { const now = seenAs(p), b = p.k().sc > 1.1, gap = p.t - t > 1000; t = p.t; if (big && !gap && now !== was && !b && !p.k().carry && p.K.her === p.K.view && !p.k().gone && !p.hidden) assert(p.K.lids.c >= 0.6, `${what}: seen to shrink at ${p.K.lids.c}`); assert(!b || big, what + ': grew'); if (!b && !p.k().carry && !p.k().gone) { const y = p.k().by + 186 * 1.06 * p.k().sc; assert(y < 640, `${what}: below the picture, ${y}`); } big = b; was = now; }; };
const tidy = (p, what) => {
  const k = p.k(), L = p.K.lids, s = p.K.oci.state; assert(!s.on && !s.ask, what); assert(L.c === 0 && !L.on && !L.shown, what + ': the lids ' + JSON.stringify(L)); assert(k.sc <= 1.1 && k.sc > 0.25, what + ': size ' + k.sc);
  for (const c of ['kx-stone', 'kk-leap']) assert(!p.has.has(c), `${what}: ${c}`); if (!p.K.hiding) assert(!k.cover, what + ': the cover'); const y = k.by + 186 * 1.06 * k.sc; assert(y < 620, what + ': feet at ' + y);
};
const real = (p, what) => { tidy(p, what); const k = p.k(), y = k.by + 186 * 1.06 * k.sc; assert.equal(p.K.skitNow, '', what); if (!k.walking && y > 430 && !/^(inBox|boxSleep)$/.test(k.pose)) assert(Math.abs(k.sc - Math.min(1.04, Math.max(0.82, 0.84 + (y - 430) / 170 * 0.2))) < 0.03, `${what}: ${k.pose} ${k.sc} at ${y}`); };
const MOMENTS = {
  ask: () => { const p = play({}); assert(p.K.oci.ask()); p.frames(3500); assert(p.K.oci.state.ask); return p; }, 'dark before': dark(700), 'dark after': dark(2500), 'dark after an edge': dark(2500, 'peek'),
  step: () => still1('step'), curtain: () => still1('curtain'), box: () => still1('box'), crouch: () => still1('crouch'), peek: () => still1('peek'), tail: () => still1('tail'),
  nose: ending('nose', 1500), 'nose late': ending('nose', 3500), rub: ending('rub', 1500), pounce: ending('pounce', 250), leap: ending('pounce', 750),
};
const drag = (p, f) => { p.point('down', 200, 500, { id: 3, on: true }); for (let i = 1; i <= 8; i++) { p.frames(50, f); p.point('move', 200 + i * 9, 500, { id: 3, on: true }); } p.point('up', 272, 500, { id: 3, on: true }); };
const CAUSES = {
  tap: [(p, f) => { p.point('down', 200, 500, { id: 3, on: true }); p.frames(60, f); p.point('up', 200, 500, { id: 3, on: true }); }], stroke: [drag, p => p.K.events.some(e => /purr|stroke/i.test(e.type)) || p.k().petAt > 0],
  hold: [(p, f) => { p.touching = true; p.point('down', 200, 500, { id: 3, on: true }); p.touching = true; p.frames(900, f); p.held = !!p.k().carry; p.point('up', 200, 500, { id: 3, on: true }); }, p => p.held],
  treat: [p => p.K.pick('treat', 200, 700)], laser: [p => p.fire('#btnLaser', 'click'), p => { const on = p.el('#hint').textContent.length > 0; p.fire('#btnLaser', 'click'); return on; }],
  room: [p => p.K.go('kitchen', -1), p => p.K.view === 'kitchen'], diary: [p => p.K.openDiary(), p => { const o = !p.el('#screenDiary').hidden; p.el('#screenDiary').hidden = true; return o; }],
  dialog: [p => { p.el('#modal').hidden = false; }, p => { p.el('#modal').hidden = true; return true; }], hidden: [p => p.leave(2000)],
  asleep: [p => { nap(p); p.K.act('opened'); }, p => p.K.E.health(p.st()).asleep], food: [p => { p.st().needs.food = 10; p.st().bowl = 0; p.K.act('feed', 'kibble'); }, p => { const h = p.K.E.health(p.st()); return h.coming || h.eating || h.bowl > 0; }],
  game: [p => p.K.startGame('laserRun'), p => { const g = !!p.K.game; p.K.stopGame(true); return g; }], train: [p => { p.st().bond = 200; p.fire('#btnMore', 'click'); p.choose('Výcvik'); p.choose('Sedni'); }, p => { const k = p.k(), ok = !!k.place && k.place.until > 1e8; p.fire('window', 'popstate'); return ok; }],   // her place at Výcvik stays
  off: [p => p.K.life(false)], camera: [p => p.fire('#btnCam', 'click')], call: [p => p.K.act('call')], pester: [p => p.K.act('pester')],   // quick taps
};

// the tit has come and she has been at her scene with it for ms
const watching = ms => { const p = play({}); p.frames(21000); stage(p); assert(p.K.titNow()); p.frames(9000, () => p.K.skitNow !== 'tit'); p.frames(ms); return p; };

const TESTS = {
  'a pull by mistake: only the lids move'() {
    const p = at({}); quiet(p); const key = p.k().key, hint = p.el('#hint').textContent, toast = p.el('#toast').textContent, n = p.sounds.length, evs = p.K.events.length, st = JSON.stringify(p.st().needs);
    p.K.life(false); p.K.life(true); let max = 0; const said = p.sounds.length; assert.equal(said, n);
    down(p); assert(!p.K.lids.shown, 'nothing before it moves'); move(p, X, Y, 0, 70, 150); p.frames(100, () => { max = Math.max(max, p.K.lids.c); });
    assert(max > 0.15 && max < 0.5, 'half shut: ' + max); assert(p.K.lids.shown && p.K.lids.on); move(p, X, Y + 70, 0, -70, 150); up(p); atRest(p);
    assert.equal(p.k().key, key, 'her drawing'); assert.equal(p.el('#hint').textContent, hint); assert.equal(p.el('#toast').textContent, toast); assert.equal(p.sounds.length, n, 'no sound'); assert.equal(p.K.events.length, evs, 'no act'); assert.equal(JSON.stringify(p.st().needs), st);
  },
  'the lids follow the finger without a jump, both ways, and open softly'() {
    const p = at({}); down(p); let was = 0, max = 0; const step = () => { const c = p.K.lids.c; max = Math.max(max, Math.abs(c - was)); was = c; };
    for (let i = 1; i <= 30; i++) { p.frames(50); step(); p.point('move', X, Y + i * 6, { id: 5 }); } assert(max < 0.06, 'closing in steps of ' + max); assert(was > 0.7, 'c ' + was);
    max = 0; for (let i = 29; i >= 15; i--) { p.frames(50); step(); p.point('move', X, Y + i * 6, { id: 5 }); } assert(max < 0.08, 'back in steps of ' + max); p.frames(300); was = p.K.lids.c; assert(was > 0.25 && was < 0.55, 'half way ' + was);
    p.point('move', X, Y + 190, { id: 5 }); p.frames(50); { const c = p.K.lids.c; p.frames(50); assert(c - was > 0.2 && p.K.lids.c - c > 0.03, 'a finger that jumps: smoothed, ' + [was, c, p.K.lids.c]); } p.point('move', X, Y + 90, { id: 5 }); p.frames(300); was = p.K.lids.c;
    up(p, X, Y + 90); let c = was, n = 0; p.frames(400, () => { assert(p.K.lids.c <= c + 1e-9, 'only opens'); c = p.K.lids.c; n++; return c > 0; }); assert(n >= 4, 'not at once: ' + n + ' frames'); atRest(p);
  },
  'a new pull while the lids are still opening goes on from where they are'() {
    const p = at({}); pull(p, 300); down(p); p.frames(50); const c = p.K.lids.c; assert(c > 0.2 && c < 0.72, 'opening ' + c);
    p.point('move', X, Y + 14, { id: 5 }); p.frames(100); assert(Math.abs(p.K.lids.c - c) < 0.05, c + ' to ' + p.K.lids.c); up(p); atRest(p);
  },
  'where a pull starts: above her head and on her it is a stroke, low in the picture nothing, in the top band the lids'() {
    const p = at({}); p.over = (x, y) => Math.abs(x - 200) < 40 && y > 100 && y < 500; const types = () => p.K.trace.map(e => e.type);
    const go = (x, y) => { p.K.trace = []; down(p, x, y); move(p, x, y, 0, 200, 250); up(p, x, y + 200); p.frames(700); return types(); };
    assert(!go(200, 60).some(t => /^lid/.test(t)), 'above her head'); assert(!go(200, 130).some(t => /^lid/.test(t)), 'on her');
    assert(!go(X, 250).some(t => /^lid/.test(t)), 'below the band'); const L = go(X, 60); assert.equal(L[0], 'lidStart'); assert.equal(L[L.length - 1], 'lidEnd'); assert.equal(L.filter(t => t === 'lidStart').length, 1); atRest(p);
  },
  'in the game a pull may start close above her, only not on her'() {
    const p = still1('up'), lidded = () => p.K.trace.some(e => /^lid/.test(e.type)); p.over = (x, y) => Math.abs(x - 200) < 80 && y > 120; p.K.trace = []; down(p, 200, 100); move(p, 200, 100, 0, 220, 250); assert(lidded() && p.K.oci.state.on, 'above her head'); p.frames(300); up(p, 200, 320); p.frames(500); assert(p.K.oci.state.on);
    p.K.trace = []; down(p, 200, 130); move(p, 200, 130, 0, 100, 250); up(p, 200, 230); assert(!lidded(), 'on her');
  },
  'a pull from the strip above the picture and from the button of a place, which is then not pressed'() {
    let p = at({}); down(p, X, -8); move(p, X, -8, 0, 260, 200); p.frames(300); assert(p.K.lids.shut, 'the strip'); up(p, X, 250); atRest(p);
    p = at({}); for (const [x, y] of [[X, -20], [-5, 40], [405, 40]]) { down(p, x, y); move(p, x, y, 0, 260, 200); assert(!p.K.lids.shown, x + ', ' + y); up(p, x, y + 260); p.frames(300); }
    const nav = { closest: s => (/\.nav|no-gesture/.test(s) ? nav : null), matches: s => s === '.nav', contains: q => q === nav }, on = (type, y) => p.fire('#app', type, { pointerId: 5, clientX: X, clientY: y, button: 0, target: nav });
    const click = () => { let n = 0; p.fire('#app', 'click', { target: nav, stopPropagation() { n++; } }); return n; };
    p = at({}); p.el('#app').contains = () => true; p.over = () => true; on('pointerdown', 30); p.frames(60); on('pointerup', 30); assert.equal(click(), 0, 'a tap is a click'); assert(!p.K.lids.shown); p.frames(300);
    on('pointerdown', 30); for (let i = 1; i <= 5; i++) { p.frames(50); on('pointermove', 30 + i * 50); } p.frames(300); assert(p.K.lids.shut, 'a pull on it, whoever sits below'); on('pointerup', 280); assert.equal(click(), 1, 'no click after it'); p.frames(900); assert.equal(click(), 0, 'the next one counts'); atRest(p);
    on('pointerdown', 30); for (let i = 1; i <= 5; i++) { p.frames(50); on('pointermove', 30 + i * 50); } on('pointerup', 280); assert.equal(click(), 1); p.frames(100); on('pointerdown', 30); p.frames(50); on('pointerup', 30); assert.equal(click(), 0, 'nor does a quick tap right after it get lost'); atRest(p);
    p.over = () => false; down(p); move(p, X, Y, 0, 260, 200); up(p, X, 320); assert.equal(click(), 0, 'after a pull elsewhere the button works at once');
  },
  'no pull over Anička, nor beside a finger that calls her'() {
    let p = at({ at: new Date(2026, 5, 15, 15, 0).getTime() }); p.st().bond = 200; p.K.go('garden', 1); p.K.forceKid('garden', 'ribbon'); p.frames(9000); assert(p.K.kid.shown, 'Anička is here'); down(p, 120, 90); move(p, 120, 90, 0, 200, 250); assert(!p.K.lids.shown, 'on Anička'); up(p, 120, 290); down(p); move(p, X, Y, 0, 200, 250); assert(p.K.lids.shown, 'beside her'); up(p, X, 260);
    p = at({}); down(p, 80, 400, 8); p.frames(900); assert(p.K.hold.on, 'a held finger'); down(p); move(p, X, Y, 0, 200, 250); assert(!p.K.lids.shown, 'beside it'); up(p, X, 260); up(p, 80, 400, 8); p.frames(500); assert(!p.K.hold.on); down(p); move(p, X, Y, 0, 200, 250); assert(p.K.lids.shown, 'then again'); up(p, X, 260);
  },
  'not in Výcvik, a minigame, with the laser, while she is carried, over a screen'() {
    const no = { game: p => p.K.startGame('mouse'), laser: p => p.fire('#btnLaser', 'click'), carried: p => { p.k().carry = { p: { x: 200, y: 300 }, r: { x: 200, y: 300 } }; }, help: p => { p.el('#screenHelp').hidden = false; } };
    for (const [what, set] of Object.entries(no)) { const p = at({}); set(p); p.frames(100); down(p); move(p, X, Y, 0, 200, 250); assert(!p.K.lids.shown, what); up(p, X, Y + 200); }
  },
  'a sideways drag from the band still changes the room, a pull does not, nor does a second finger'() {
    let p = at({}); down(p, 330); move(p, 330, Y, -260, 10, 300); up(p, 70, Y + 10); p.frames(600); assert.equal(p.K.view, 'hall', 'dragged');
    p = at({}); down(p); move(p, X, Y, 0, 120, 200); assert(p.K.lids.on); down(p, 300, 400, 6); move(p, 300, 400, -250, 0, 300, 6); up(p, 50, 400, 6); p.frames(500); assert.equal(p.K.view, 'living', 'a second finger'); assert(p.K.lids.on, 'the pull goes on');
    move(p, X, Y + 120, -300, 0, 300); up(p, 30, Y + 120); p.frames(600); assert.equal(p.K.view, 'living'); atRest(p);
  },
  'a quick blink: no answer, no sound, no message'() {
    for (const seed of [7, 99, 1234]) {
      const p = at({ seed }); quiet(p); const n = p.sounds.length, hint = p.el('#hint').textContent; pull(p, 300); const L = watch(p, 2500);
      assert(!L.some(x => slowOn(x.o) || x.o.content), 'no answer'); assert.equal(p.sounds.length, n); assert.equal(p.el('#hint').textContent, hint); atRest(p);
    }
  },
  'a slow blink: 0.8 s after the eyes open she blinks back, smiles and purrs'() {
    const p = at({}); quiet(p); pull(p, 900); const t = p.opened, L = watch(p, 4500), a = L.find(x => slowOn(x.o)); assert(a, 'she answers');
    assert(a.t - t >= 750 && a.t - t <= 950, 'after ' + (a.t - t)); assert.deepEqual([...a.o.gaze], [0, 0]); const b = L.find(x => x.t > a.t && x.o.mood === 'happy' && !x.o.content && !slowOn(x.o)); assert(b && Math.abs(b.t - a.t - 1700) <= 100, 'then the smile'); assert(L.some(x => x.o.purring), 'purrs');
    assert(!L[L.length - 1].o.purring && !slowOn(L[L.length - 1].o), 'and it passes'); atRest(p);
    const q = at({}); quiet(q); q.K.E.mood = () => 'calm'; q.frames(100); pull(q, 900); const M = watch(q, 4500); assert(M.some(x => x.o.mood === 'happy' && x.o.purring), 'a calm one smiles too'); assert.equal(q.k().opts.mood, 'calm', 'for a moment');
  },
  'washing: she stops, sits up where she is and blinks'() {
    const p = at({}); p.calm('groom'); p.k().petAt = -1e9; p.frames(300); const x = p.k().bx; pull(p, 900); const L = watch(p, 4000), a = L.find(q => slowOn(q.o)); assert(a && a.pose === 'sit', 'sits'); assert(Math.abs(p.k().bx - x) < 3, 'there');
  },
  'twice within 6 s: one answer; later again'() {
    const p = at({}); quiet(p); let n = 0, was = false; const count = ms => p.frames(ms, () => { const s = slowOn(p.k().opts); if (s && !was) n++; was = s; });
    pull(p, 900); count(1800); pull(p, 900); count(3500); assert.equal(n, 1); p.frames(3000); p.calm(); p.k().petAt = -1e9; n = 0; was = false; pull(p, 900); count(1500); assert.equal(n, 1, 'after a while');
  },
  'it is only a picture: no engine act, no bond, nothing in the save'() {
    const p = at({}); quiet(p); const ev = p.K.events.length, b = p.st().bond, seen = JSON.stringify(p.K.state.G.seen); pull(p, 900); p.frames(3500); assert.equal(p.K.events.length, ev); assert.equal(p.st().bond, b); assert.equal(JSON.stringify(p.K.state.G.seen), seen);
  },
  'asleep, hiding, elsewhere, life off: nothing of her changes'() {
    const no = {
      asleep: p => { nap(p); p.k().act = null; p.K.settle(); }, hiding: p => { assert(p.K.forceHide('curtain')); p.K.settle(); }, elsewhere: p => { p.K.go('kitchen', -1); p.K.state.G.her = 'living'; }, off: p => p.K.life(false),
    };
    for (const [what, set] of Object.entries(no)) {
      const p = at({}); set(p); p.frames(1500); p.k().greet = false; let flick = 0; p.el('#catArt').classList = { add: (...a) => { if (a.includes('kx-flick')) flick++; }, remove() {}, toggle() {}, contains: () => false };
      const n = p.sounds.length; pull(p, 900); const L = watch(p, 3500); assert(!L.some(x => slowOn(x.o) || x.o.content), what); assert.equal(flick, 0, what + ': no ear'); assert.equal(p.sounds.length, n, what); atRest(p, what);
    }
  },
  'from behind she only pricks her ears; eating or cross an ear at most'() {
    let p = at({}); p.calm('window'); p.k().petAt = -1e9; quiet(p); assert.equal(p.k().pose, 'window'); pull(p, 900); let L = watch(p, 3000); assert(!L.some(x => slowOn(x.o))); assert(L.some(x => x.o.ears === 'up'), 'her ears go up');
    p = at({}); sulky(p, 'cross'); pull(p, 900); L = watch(p, 3000); assert(!L.some(x => slowOn(x.o)), 'cross'); assert.equal(p.K.state.K.sulkBlinks, 0);
  },
  'sulking: at the third slow blink she turns round and blinks; the sulk is still there'() {
    const p = at({}); sulky(p); const x = p.k().bx; assert.equal(p.k().pose, 'sulk');
    for (let i = 1; i <= 2; i++) { pull(p, 900); p.frames(6500); assert.equal(p.k().pose, 'sulk', 'after ' + i); }
    pull(p, 900); const L = watch(p, 4000); assert.equal(p.k().pose, 'sit'); assert(L.some(q => slowOn(q.o)), 'she blinks'); assert(p.K.E.health(p.st()).sulk, 'the engine still sulks'); assert(Math.abs(p.k().bx - x) < 30, 'at her place'); p.frames(15000); assert.equal(p.k().pose, 'sit', 'she stays turned');
    p.st().tease.kind = null; p.K.act('opened'); p.frames(500); assert.equal(p.k().sulkBlinks, 0); sulky(p); pull(p, 900); p.frames(3000); assert.equal(p.k().pose, 'sulk', 'the next sulk counts anew');
  },
  'on the lap she answers too; not over a warning'() {
    let p = onLap(); p.k().greet = false; p.k().petAt = -1e9; pull(p, 900); let L = watch(p, 4000); assert(L.some(x => slowOn(x.o)), 'on the lap'); assert(L.some(x => x.o.purring && x.o.mood === 'happy' && !slowOn(x.o)), 'then the smile'); atRest(p);
    p = onLap(); p.k().greet = false; p.k().warnUntil = p.t + 9000; pull(p, 900); p.frames(600); L = watch(p, 3000); assert(!L.some(x => slowOn(x.o)));   // 600: one of her own may still run
  },
  'visitors: shy Líza always answers and stays; a bold one now and then'() {
    const ask = (id, seed) => { const p = at({ seed }); visit(p, id); if (!p.K.visitor) return null; pull(p, 900); if (p.K.visitor.walking) return null; let yes = false, held = false; p.frames(2600, () => { const v = p.K.visitor; yes = yes || slowOn(v && v.opts); held = held || !!(v && v.held); }); assert(!slowOn(p.K.visitor && p.K.visitor.opts) || p.frames(2000) || !slowOn(p.K.visitor.opts), 'it passes'); return { yes, held }; };
    let liza = 0, bold = [0, 0]; for (let s = 1; s <= 8; s++) { const a = ask('liza', s * 37), b = ask('bivoj', s * 37); if (a) { assert(a.yes && a.held, 'Líza ' + s); liza++; } if (b) bold[b.yes ? 0 : 1]++; }
    assert(liza >= 3, liza + ' of Líza'); assert(bold[1] > 0, 'Bivoj not always ' + bold);
  },
  'a hidden page, another window or a dialog: the eyes are open, and nothing comes late'() {
    for (const how of ['hidden', 'blur', 'cancel']) for (const ms of [100, 1500]) {
      const p = at({}); quiet(p); down(p); move(p, X, Y, 0, 260, 200); p.frames(ms);
      if (how === 'hidden') p.leave(2000); else if (how === 'blur') p.fire('window', 'blur'); else p.fire('#app', 'pointercancel', { pointerId: 5, clientX: X, clientY: Y + 260, target: { closest: () => null } });
      if (how !== 'cancel') { assert.equal(p.K.lids.c, 0, how); assert(!p.K.lids.shown); } p.point('move', X, Y + 200, { id: 5 }); p.frames(300); assert(!p.K.lids.on); atRest(p, how);
      if (how !== 'cancel') assert(!watch(p, 2500).some(x => slowOn(x.o)), how + ': no late answer');
    }
    const p = at({}); quiet(p); pull(p, 900); p.leave(1500); assert(!watch(p, 2500).some(x => slowOn(x.o)), 'left before she answered');
  },
  'the game\'s own moves of the lids: a cut, a slow blink, a dip; the finger waits and no answer comes'() {
    const p = at({}); quiet(p); let cut = 0; p.K.lidCut(() => { cut++; assert.equal(p.K.lids.c, 1); }); assert.equal(cut, 1, 'in the same call'); assert(p.K.lids.shown);
    down(p); move(p, X, Y, 0, 200, 100); assert(!p.K.lids.on, 'the finger waits'); up(p, X, Y + 200); p.frames(400); atRest(p);
    let c = -1; p.K.lidAuto(() => { c = p.K.lids.c; }); p.frames(350); assert.equal(c, -1); p.frames(200); assert.equal(c, 1, 'under shut lids'); p.frames(900); atRest(p);
    let max = 0; p.K.lidNudge(); p.frames(1200, () => { max = Math.max(max, p.K.lids.c); }); assert(max > 0.25 && max <= 0.3, 'dips to ' + max); atRest(p);
    assert(!watch(p, 2500).some(x => slowOn(x.o)), 'no answer to it');
  },
  'reduced motion: the picture goes dark without moving lids; the blink is answered'() {
    const p = at({ calm: true }); quiet(p); down(p); move(p, X, Y, 0, 110, 200); p.frames(200); const c = p.K.lids.c; assert(c > 0.3 && c < 0.9); up(p, X, Y + 110); atRest(p);
    pull(p, 900); assert(watch(p, 3000).some(x => slowOn(x.o)));
  },
  /* ---------- Cukr, káva, limonáda ---------- */
  'an early look into the dark: the prints of the next closing are again four steps, in order'() {
    const p = play({}); p.K.oci.last({ ids: ['step', 'stalk', 'up'], end: 'nose' }); assert(p.K.oci.start(1));
    p.K.eyes(1); p.frames(3000, () => p.K.oci.state.steps.length < 2); const cut = p.K.oci.state.steps.length; p.K.eyes(0); assert(cut >= 1 && cut < 4, 'cut short after ' + cut); p.frames(900);
    for (let i = 0; i < 2; i++) { p.K.eyes(1); p.frames(2200); assert.deepEqual([...p.K.oci.state.steps], [0, 1, 2, 3], 'closing ' + i); p.K.eyes(0); p.frames(900); }
  },
  'the plan: 3 or 4 different stills of the room from far to near, every still and ending comes up, her temper shows'() {
    const p = at({}), STAGE = { step: 0, back: 0, stalk: 1, curtain: 1, wardrobe: 1, counter: 1, box: 1, branch: 1, crouch: 2, up: 2, peek: 3, tail: 3 };
    const MID = { living: ['stalk', 'curtain', 'box'], kitchen: ['stalk', 'counter'], hall: ['stalk', 'wardrobe'], garden: ['stalk', 'branch'] };
    for (const [temper, own] of [['playful', 'pounce'], ['huffy', 'nose'], ['touchy', 'rub']]) for (const room of Object.keys(MID)) {
      p.st().traits.temper = temper; const ids = new Set(), ends = {};
      for (let s = 1; s <= 200; s++) {
        const q = p.K.oci.plan(s, room); assert(q.ids.length === 3 || q.ids.length === 4); assert.equal(new Set(q.ids).size, q.ids.length);
        q.ids.forEach((id, i) => { ids.add(id); assert(id in STAGE, id); if (i) assert(STAGE[id] > STAGE[q.ids[i - 1]], q.ids.join()); if (STAGE[id] === 1) assert(MID[room].includes(id), id + ' in ' + room); }); ends[q.end] = (ends[q.end] || 0) + 1;
      }
      for (const id of ['step', 'back', 'crouch', 'up', 'peek', 'tail', ...MID[room]]) assert(ids.has(id), `${id} in ${room}`);
      assert.deepEqual(Object.keys(ends).sort(), ['nose', 'pounce', 'rub']); assert(Object.keys(ends).every(e => e === own || ends[e] < ends[own]), temper + JSON.stringify(ends));
      assert.deepEqual(p.K.oci.plan(7, room), p.K.oci.plan(7, room));
    }
  },
  '200 whole games: she moves only under shut lids, and is really somewhere at the end'() {
    const seen = {}; let n = 0;
    for (let s = 1; s <= 200; s++) {
      const p = play({ seed: s }, ['living', 'kitchen', 'hall', 'garden'][s % 4]); assert(p.K.oci.start(s), 'starts ' + s);
      let was = null, st, turns = 0; const check = statue(p, 'game ' + s);
      while (++turns < 8) { p.K.eyes(1); p.frames(1500, check); st = p.K.oci.state; assert(st.on, 'on ' + s); assert(st.id !== was, 'moved'); was = st.id; seen[was] = 1; p.K.eyes(0); p.frames(500, check); if (st.id === st.end) break; }
      assert.equal(turns, st.ids.length + 1); p.frames(6000, check); real(p, 'game ' + s); p.frames(10000); n++;
    }
    assert.equal(n, 200); for (const id of ['step', 'back', 'stalk', 'curtain', 'box', 'counter', 'wardrobe', 'branch', 'crouch', 'up', 'peek', 'tail', 'nose', 'rub', 'pounce']) assert(seen[id], id + ' was played');
  },
  'a slow blink never starts it, whatever its length up to 1.6 s; a longer one does; after a game she rests 8 s, then a new one'() {
    for (const ms of [700, 1000, 1300, 1500]) { const p = play({}); pull(p, ms); assert(!p.K.oci.state.on, ms); assert(!p.sounds.includes('pad'), ms + ': a step'); assert(watch(p, 2500).some(x => slowOn(x.o)), ms + ': a blink back'); }
    const p = play({}); pull(p, 2300); assert(p.K.oci.state.on); assert(p.sounds.includes('pad')); for (let i = 0; i < 6 && p.K.oci.state.on; i++) { p.K.eyes(1); p.frames(1600); p.K.eyes(0); p.frames(5000); }
    assert(!p.K.oci.state.on); const far = p.K.oci.state.ids[0], again = q => { let c = 0; for (let s = 1; s <= 200; s++) if (q.K.oci.plan(s).ids.includes(far)) c++; return c; }; assert(again(p) < again(play({})) * 0.8, 'another start next time');
    stage(p); p.sounds.length = 0; pull(p, 2500); assert(!p.K.oci.state.on, 'she rests'); assert(!p.sounds.includes('pad')); assert(watch(p, 2500).some(x => slowOn(x.o)), 'but blinks back'); p.frames(6000); stage(p); pull(p, 2500); assert(p.K.oci.state.on, 'later again');
    const q = still1('step'); CAUSES.tap[0](q); assert(!q.K.oci.state.on); stage(q); pull(q, 2500); assert(!q.K.oci.state.on, 'broken off: the same rest'); q.frames(5000); stage(q); pull(q, 2500); assert(q.K.oci.state.on);
    const w = play({}); w.K.E.wants = () => 'play'; pull(w, 4000); assert(!w.K.oci.state.on, 'she cannot play'); assert(watch(w, 2500).some(x => slowOn(x.o)), 'a long closing is a slow blink then');
  },
  'in a game: shut for 0.7 s she has not moved, only an ear; a little longer and she has; shut for 9 s she moves once and is heard all the time'() {
    const p = play({}); p.K.oci.start(3); p.K.eyes(1); p.frames(1500); p.K.eyes(0); p.frames(500); const id = p.K.oci.state.id, key = p.k().key; p.sounds.length = 0; let flick = 0; const add = p.art.add; p.art.add = (...a) => { if (a.includes('kx-flick')) flick++; add(...a); };
    const shut = (q, ms) => { q.K.eyes(1); q.frames(2000, () => !q.K.lids.shut); q.frames(ms); q.K.eyes(0); q.frames(600); }; shut(p, 700); assert.equal(p.K.oci.state.id, id); assert.equal(p.k().key, key); assert.deepEqual(p.sounds, []); assert(flick >= 1);
    { const q = play({}); q.K.oci.start(3); shut(q, 850); assert.equal(q.K.oci.state.i, 0); }
    const purr = p.K.I.sound.purr, heard = []; p.K.I.sound.purr = (on, ...a) => { if (on) heard.push(p.t); return purr.call(p.K.I.sound, on, ...a); }; const fx = p.K.I.sound.fx; p.K.I.sound.fx = (...a) => { heard.push(p.t); return fx(...a); };
    const t = p.t, i = p.K.oci.state.i; p.K.eyes(1); p.frames(9000); assert.equal(p.K.oci.state.i, i + 1, 'once'); let last = t + 200; for (const x of heard) { assert(x - last <= 2500, 'silent for ' + (x - last)); last = x; } assert(t + 9000 - last <= 2500); p.K.eyes(0); p.frames(300); assert.equal(p.K.oci.state.i, i + 1);
  },
  'through the lashes she is only seen to turn an ear, never to move'() {
    const p = play({}); p.K.oci.start(3); p.K.eyes(1); p.frames(1500); p.K.eyes(0); p.frames(500); const key = p.k().key; let flick = 0; const add = p.art.add; p.art.add = (...a) => { if (a.includes('kx-flick')) flick++; add(...a); };
    p.K.eyes(0.7); p.frames(4000); assert.equal(p.k().key, key); assert.equal(flick, 1, 'once'); p.K.eyes(0.95); p.frames(3000); assert.equal(p.k().key, key, 'nearly shut is not shut'); p.K.eyes(1); p.frames(500); p.K.eyes(0.95); p.frames(2000); assert.equal(p.k().key, key, 'let in a slit again: she waits'); p.K.eyes(1); p.frames(300); assert.notEqual(p.k().key, key); p.K.eyes(0); p.frames(400);
  },
  'left alone for 40 s she gives up: out of a hiding place, from a close-up, and where she stands'() {
    for (const id of ['step', 'curtain', 'box', 'peek']) { const p = still1(id); p.frames(39000); assert(p.K.oci.state.on, id); const f = blinkOnly(p, id); p.frames(6000, f); real(p, id); assert(!p.K.oci.state.on); }
  },
  'every way out, at every moment: she is really there, the lids are open, and it did what it does'() {
    let n = 0; const bad = [];
    for (const [where, make] of Object.entries(MOMENTS)) for (const [how, [cut, did]] of Object.entries(CAUSES)) {
      if (/^(crouch|peek|tail|nose|rub)$/.test(where) && /^(tap|stroke)$/.test(how)) continue;   // a face so near is there to be touched: the next test
      const what = where + ', ' + how, p = make(); try { assert(p.K.skitNow, what + ': running'); const f = blinkOnly(p, what); cut(p, f); p.frames(1200, f);
      assert.equal(p.K.skitNow.startsWith('oci'), false, what + ': over'); if (did) assert(did(p), what + ': did it');
      p.K.eyes(0); p.frames(3500, f); tidy(p, what); n++; } catch (e) { bad.push(e.code === 'ERR_ASSERTION' ? e.message : e.stack); }
    }
    assert(!bad.length, bad.length + ' bad: ' + bad.join(' | '));
    assert(n > 150, n + ' ways');
  },
  'a touch on her face so near: she rubs against the hand and the game ends well; in an ending it plays on'() {
    for (const [where, made] of [...['crouch', 'up', 'peek', 'tail'].map(id => [id, () => still1(id)]), ['nose', MOMENTS.nose], ['nose at once', ending('nose', 150)], ['rub', MOMENTS.rub]]) for (const how of ['tap', 'stroke']) {
      const what = where + ', ' + how, p = made(), near = !/^(nose|rub)/.test(where), said = [], purrs = [], S = p.K.I.sound; for (const k of ['say', 'meow']) if (S[k]) S[k] = x => { said.push(x); };
      const purr = S.purr; S.purr = (on, ...a) => { if (on) purrs.push(p.t); return purr.call(S, on, ...a); }; const evs = p.K.events.length, t = p.t, id = p.K.oci.state.id, f = blinkOnly(p, what), look = seenAs(p); let cut = false, stay = true;
      const g = () => { cut = cut || p.K.lids.c === 1; if (!cut) stay = stay && seenAs(p) === look; f(); }; CAUSES[how][0](p, g); p.frames(50, g); const s = p.K.oci.state; assert(s.on && s.ending, what + ': the game took it'); assert.equal(s.id, near ? 'rub' : id, what); assert.equal(cut, near, what + ': a cut'); assert(stay, what + ': she moved in sight');
      assert(purrs.some(x => x - t < 900), what + ': purrs'); assert(p.k().opts.purring, what); assert(!said.some(x => x !== 'trill'), what + ': says ' + said); assert.equal(p.K.events.length, evs, what + ': an act'); assert(!p.el('#hint').textContent.includes('limonáda'), what + ': the hint');
      p.frames(6000, f); real(p, what); if (near) assert.equal(p.K.oci.state.end, 'rub');
    }
    const p = still1('crouch'); CAUSES.hold[0](p); assert(p.held, 'held: picked up'); assert(!p.K.oci.state.on);
  },
  'after a touch: out of a hiding place she comes, in the box and on the branch she stays'() {
    const feet = p => { const k = p.k(), a = p.K.A.anchors[k.pose] || [100, 186], u = 1.06 * k.sc; return [k.bx + (k.flip ? 200 - a[0] : a[0]) * u, k.by + a[1] * u].map(Math.round); };
    const ends = { curtain: ['sit', 200, 556], wardrobe: ['sit', 140, 556], box: ['inBox'], branch: ['onBranch'], counter: ['sit'], step: ['sit'] };
    for (const [id, [pose, x, y]] of Object.entries(ends)) for (const how of ['tap', 'stroke']) {
      const p = still1(id), at = feet(p); CAUSES[how][0](p); assert(!p.K.oci.state.on, id + ': over'); p.frames(3000); real(p, id); const now = feet(p); assert.equal(p.k().pose, pose, id);
      if (x) assert(Math.hypot(now[0] - x, now[1] - y) < 4, id + ' at ' + now); else if (id !== 'box') assert(Math.abs(now[1] - at[1]) < 4 && Math.abs(now[0] - at[0]) < 30, id + ': from ' + at + ' to ' + now); assert(!p.k().cover, id);
    }
  },
  'the player blinks in the middle of an ending: it ends as ever, nothing new begins'() {
    for (const end of ['nose', 'rub', 'pounce']) for (const ms of [100, 400, 700, 1200, 2000, 2800, 3300]) for (const len of [150, 900, 3000]) {
      const p = play({}); p.K.oci.last({ ids: [], end }); assert(p.K.oci.start(1)); p.K.eyes(1); p.frames(1000); p.K.eyes(0); p.frames(100); p.sounds.length = 0; const what = `${end}, ${len} at ${ms}`, f = blinkOnly(p, what); p.frames(ms, f);
      down(p); move(p, X, Y, 0, 260, 100); p.frames(len, f); up(p, X, 320); p.frames(7000, f); assert(!p.K.oci.state.on, what + ': still on'); assert(!p.sounds.includes('pad'), what + ': steps'); real(p, what);
    }
  },
  'another window in the middle of the game: with open eyes it goes on, otherwise she is really there, also when the lids were just moving by themselves'() {
    let went = 0, over = 0;
    for (const end of ['nose', 'rub', 'pounce']) for (let ms = 100; ms < 4200; ms += 200) { const what = end + ' at ' + ms, p = play({}); p.K.oci.last({ ids: [], end }); assert(p.K.oci.start(1)); p.K.eyes(1); p.frames(1000); p.K.eyes(0); p.frames(ms); if (!p.K.oci.state.on) continue; const f = blinkOnly(p, what), L = p.K.lids, open = !L.c && !L.moving; p.fire('window', 'blur'); assert.equal(p.K.oci.state.on, open, what); if (open) { went++; p.frames(9000, f); } else { over++; p.frames(3000, f); } real(p, what); }
    assert(went > 5 && over > 5, went + ' went on, ' + over + ' ended');
    for (const id of ['peek', 'curtain', 'step']) { const p = still1(id), key = p.k().key; p.fire('window', 'blur'); p.frames(1000); assert(p.K.oci.state.on, id); assert.equal(p.k().key, key, id); p.leave(1000); assert(!p.K.oci.state.on, id + ' hidden'); p.frames(3000); real(p, id); }
    const p = dark(1500)(); p.fire('window', 'blur'); p.frames(3000); assert(!p.K.oci.state.on); real(p, 'in the dark');
  },
  'the purr of the dark stops when the eyes open'() {
    const p = still1('crouch'); let on = false, n = 0; const S = p.K.I.sound, purr = S.purr; S.purr = (x, ...a) => { on = !!x; if (x) n++; return purr.call(S, x, ...a); };
    p.K.eyes(1); p.frames(12000, () => !on); assert(on && n === 1, 'she purrs in the dark'); p.frames(200); p.K.eyes(0); p.frames(150); assert(!on, 'and is quiet');
  },
  'the hint of the game goes when an ending begins'() {
    for (const end of ['nose', 'rub', 'pounce']) { const p = play({}), said = () => p.el('#hint').textContent.includes('limonáda'); p.K.oci.last({ ids: ['crouch'], end }); assert(p.K.oci.start(1)); p.K.eyes(1); p.frames(1000); p.K.eyes(0); p.frames(500); assert(said()); p.K.eyes(1); p.frames(1200); assert(!said(), end); p.K.eyes(0); p.frames(300); assert(!said(), end); }
  },
  'no butterfly in front of a close-up'() {
    const p = play({}, 'garden'), has = new Set(); p.el('#world').classList = { add: x => has.add(x), remove: (...a) => a.forEach(x => has.delete(x)), toggle: (x, on) => { if (on) has.add(x); else has.delete(x); }, contains: x => has.has(x) };
    p.K.oci.last({ ids: ['step', 'peek'], end: 'pounce' }); assert(p.K.oci.start(1)); const next = () => { p.K.eyes(1); p.frames(1200); p.K.eyes(0); p.frames(300); };
    next(); assert(!has.has('close'), 'far off it flies'); next(); assert(has.has('close'), 'peek'); next(); assert(has.has('close'), 'before the leap'); p.frames(5000); assert(!p.K.oci.state.on && !has.has('close'), 'back again');
  },
  'a tap beside her, a need tapped, a toast: the game goes on'() {
    const p = still1('crouch'), key = p.k().key; p.point('down', 330, 300); p.frames(60); p.point('up', 330, 300); p.frames(400); p.fire('#needs', 'click', { target: { closest: () => ({ dataset: { need: 'food' } }) } }); p.frames(500); assert(p.K.oci.state.on); assert.equal(p.k().key, key);
  },
  'a visitor, rain or a want: seen at the next cut, under shut lids'() {
    for (const set of [p => { p.K.E.wants = () => 'food'; }, p => p.K.forceVisit('mourek', 'wander')]) { const p = still1('peek', 'garden'); const f = blinkOnly(p, 'seen'); set(p); p.frames(1000, f); assert(p.K.oci.state.on, 'not at once'); p.K.eyes(1); p.frames(1700, f); assert(!p.K.oci.state.on); p.K.eyes(0); p.frames(2500, f); tidy(p, 'seen'); }
  },
  'the invitation: she crouches far off and stares, the lids dip, the hint says it; ignored she gives up in 14 s'() {
    const p = play({}); assert(p.K.oci.ask()); let dips = 0, up = false; const hints = new Set(); let t0 = 0, t1 = 0;
    p.frames(21000, () => { const c = p.K.lids.c; if (c > 0.2 && !up) { dips++; up = true; } if (c < 0.05) up = false; if (p.K.oci.state.ask) { t0 = t0 || p.t; t1 = p.t; hints.add(p.el('#hint').textContent); assert.equal(p.k().pose, 'crouch'); assert.equal(p.k().opts.eyes, 'huge'); } });
    assert.equal(dips, 2); assert(Math.abs(t1 - t0 - 14000) < 200, 'for ' + (t1 - t0)); assert(p.K.state.G.st.name && [...hints].every(x => x.includes('zavři oči')) && hints.size === 1, [...hints].join('|')); assert.equal(p.K.skitNow, ''); real(p, 'ignored');
    const q = play({}); q.K.oci.ask(); q.frames(3000); assert(q.K.oci.state.ask); q.K.eyes(1); q.frames(900); q.K.eyes(0); q.frames(400); assert(q.K.oci.state.ask && !q.K.oci.state.on, 'only a blink'); q.K.eyes(1); q.frames(1500); assert(q.K.oci.state.on && !q.K.oci.state.ask, 'accepted'); assert(q.el('#hint').textContent.includes('limonáda'));
  },
  'a finger takes the lids over in the middle of a dip'() {
    const p = play({}); p.K.lidNudge(); p.frames(400); const c = p.K.lids.c; assert(c > 0.1); down(p); move(p, X, Y, 0, 15, 50); assert(p.K.lids.on); assert(Math.abs(p.K.lids.c - c) < 0.1); move(p, X, Y + 15, 0, 240, 200); p.frames(300); assert(p.K.lids.shut); up(p, X, 300); p.frames(500);
  },
  'she invites by herself once a day, never wanting something, with a visitor or on a wet lawn'() {
    const asks = (q, set) => { const p = at(q); p.frames(90000); let n = 0, was = ''; p.frames(400000, () => { if (p.t % 5000 === 0) { p.fire('document', 'pointerdown', { target: { closest: () => null } }); if (!p.K.skitNow) { p.calm(); p.k().petAt = -1e9; } if (set) set(p); } const s = p.K.skitNow; if (s === 'ociAsk' && was !== s) n++; was = s; }); return n; };
    assert.equal(asks({}), 1, 'once'); assert.equal(asks({}, p => { p.st().needs.water = 20; }), 0, 'a want'); assert.equal(asks({ at: new Date(2026, 5, 15, 23, 30).getTime() }), 0, 'at night'); assert.equal(asks({}, p => { p.K.E.mood = () => 'calm'; }), 0, 'only when happy');
    const p = play({}, 'garden'); p.K.E.sky = () => ({ w: 'rain', temp: 12, real: true }); p.K.E.weather = () => 'rain'; assert(!p.K.oci.start(1), 'a wet lawn'); const q = play({}, 'garden'); q.K.forceVisit('mourek', 'wander'); q.frames(200); assert(!q.K.oci.start(1), 'a visitor');
  },
  'reduced motion: the same game without the leap and the dips'() {
    for (const end of ['nose', 'rub', 'pounce']) { const p = play({ calm: true }); p.K.oci.last({ ids: ['step', 'peek'], end }); assert(p.K.oci.start(1)); const f = statue(p, end); for (let i = 0; i < 3; i++) { p.K.eyes(1); p.frames(1600, f); p.K.eyes(0); p.frames(600, () => { f(); assert(!p.has.has('kk-leap')); }); } p.frames(6000, f); real(p, end); }
  },
  /* ---------- The tit at the window ---------- */
  'the tit: only in the obývák, by day, in dry weather; a few times an hour; gone when the player leaves'() {
    const p = play({}); assert(p.K.titNow()); assert(p.K.tit.on); assert(p.sounds.length === 0); p.frames(700); assert(p.sounds.includes('tit')); p.K.go('hall', 1); p.frames(60); assert(!p.K.tit.on, 'gone at once');
    assert(!p.K.titNow(), 'not in the hall'); stage(p); assert(p.K.forceHide('curtain')); p.K.settle(); p.frames(1000); assert(p.k().cover, 'behind the curtain'); assert(!p.K.titNow(), 'not while she hides there'); p.st().hide = null; p.K.act('opened'); stage(p); p.frames(300); p.K.E.sky = () => ({ w: 'rain', temp: 12, real: true }); assert(!p.K.titNow(), 'rain'); p.K.E.sky = () => ({ w: 'snow', temp: -3, real: true }); assert(p.K.titNow(), 'snow'); p.K.life(false);
    const n = play({ at: new Date(2026, 5, 15, 23, 0).getTime() }); assert(!n.K.titNow(), 'night'); const o = play({}); o.K.life(false); assert(!o.K.titNow()); o.frames(400000, () => assert(!o.K.tit.on, 'life off'));
    const q = play({}); let c = 0, on = false, len = 0, t0 = 0; q.frames(3600000 / 2, () => { if (q.t % 5000 === 0 && !q.K.skitNow) stage(q); const v = q.K.tit.on; if (v && !on) { c++; t0 = q.t; } if (!v && on) len = Math.max(len, q.t - t0); on = v; }); assert(c >= 2 && c <= 4, c + ' in half an hour'); assert(len < 60000, 'stays ' + len);
  },
  'she watches it: chatters at the window, on a low screen from the floor, then it flies and she goes on'() {
    for (const low of [false, true]) {
      let seen = 0; const p = play({}); if (low) { p.el('#scene').getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 400, width: 400, height: 400 }); p.fire('window', 'resize'); stage(p); } assert(p.K.titNow()); let chat = 0, was = '', bar = false, raised = false; p.el('#cat').getBoundingClientRect = () => { const k = p.k(), V = p.K.state.V, w = 212 * k.sc * V.s, l = V.ox + k.bx * V.s, t = V.oy + k.by * V.s; return { left: l, top: t, width: w, height: w, right: l + w, bottom: t + w }; };
      const x0 = p.k().bx, marks = [], add = p.el('#fx').appendChild; p.el('#fx').appendChild = e => { if (p.k().opts.chatter && e.style.left) marks.push(e); return add && add.call(p.el('#fx'), e); };
      p.frames(30000, () => { const k = p.k(); if (p.K.skitNow === 'tit') { if (k.opts.chatter && was !== 'c') chat++; was = k.opts.chatter ? 'c' : ''; bar = bar || p.K.tit.at === 'bar'; if (k.opts.chatter) {
        assert.equal(k.pose, low ? 'sit' : 'window'); assert(!k.opts.warn, 'not annoyed'); raised = k.by + 197 * k.sc < 400; const head = k.bx + 106 * k.sc, left = p.K.tit.x < head;
        if (low) { assert.equal(k.opts.eyes, 'huge'); assert(k.opts.gaze[1] < -2 && Math.sign(k.opts.gaze[0]) === (left ? -1 : 1), 'she looks up at it'); assert(Math.abs(k.bx - x0) < 90, 'near where she was'); }
        for (const e of marks.splice(0)) { const x = parseFloat(e.style.left); seen++; assert.equal(x < head, left, `the strokes at ${x}, her head at ${head}, the bird at ${p.K.tit.x}`); assert.equal(e.style.scale || '', left ? '-1 1' : ''); }
      } } });
      assert.equal(seen, 3, 'strokes at every chatter');
      assert.equal(chat, 3, 'low ' + low); assert.equal(raised, !low); assert.equal(bar, !low); assert.equal(p.sounds.filter(s => s === 'chatter').length, 3); assert(!p.K.tit.on, 'flown'); assert.equal(p.K.skitNow, ''); assert(!p.k().opts.chatter && !p.k().opts.warn);
    }
  },
  'her scene with it cut short at every moment leaves nothing behind; a tap sends it off'() {
    const cuts = { tap: CAUSES.tap[0], room: p => p.K.go('kitchen', -1), laser: p => p.fire('#btnLaser', 'click'), asleep: CAUSES.asleep[0], game: p => p.K.startGame('laserRun'), hidden: p => p.leave(1000), off: p => p.K.life(false), carried: p => p.K.act('pickUp') };
    for (const [how, cut] of Object.entries(cuts)) for (const ms of [100, 700, 1500, 3000, 5000, 8000, 9500]) {
      const p = watching(ms); assert.equal(p.K.skitNow, 'tit', how + ' at ' + ms); cut(p, () => {}); p.frames(1500); assert.notEqual(p.K.skitNow, 'tit', how + ' at ' + ms); assert(!p.k().opts.chatter, how); if (how === 'room') assert(!p.K.tit.on); p.frames(60000); assert(!p.K.tit.on, how + ' at ' + ms + ': it flew off in time');
    }
    const p = watching(3500); p.point('down', 330, 300); p.frames(60); p.point('up', 330, 300); p.frames(100); assert.equal(p.K.tit.at, 'away'); assert.equal(p.K.skitNow, ''); assert(p.sounds.includes('swish')); p.frames(1000); assert(!p.K.tit.on); assert(!p.k().opts.chatter);
  },
  'the tit stands where it is seen: not behind the arrow, not behind the curtain'() {
    for (const [w, h, r, b] of [[336, 338, 98, 72], [336, 338, 118, 72], [369, 407, 98, 60], [369, 510, 98, 60]]) {
      const p = play({}); p.el('#scene').getBoundingClientRect = () => ({ left: 0, top: 0, right: w, bottom: h, width: w, height: h }); p.el('#navL').getBoundingClientRect = () => ({ left: 8, top: 8, right: r, bottom: b, width: r - 8, height: b - 8 }); p.fire('window', 'resize'); stage(p); nap(p); p.k().act = null; p.K.settle(); p.el('#navL').hidden = false; assert(p.K.titNow());
      const size = p.K.A.titSize, V = p.K.state.V, xs = new Set(); p.frames(24000, () => { if (p.K.tit.at === 'sill') xs.add(p.K.tit.x); }); assert(xs.size > 1, 'it hops ' + [...xs]);
      for (const x of xs) { assert(V.oy + (262 - 0.9 * size) * V.s > b || V.ox + (x - size / 2) * V.s >= r, `${w} × ${h}: ${x} is behind the arrow`); assert(x + size / 2 <= 182, `${w} × ${h}: ${x} is behind the curtain`); }
    }
  },
  'one scene with it for a visit, also when it was cut short'() {
    let long = 0; for (let seed = 1; seed <= 14; seed++) {
      const p = play({ seed: seed * 91, at: new Date(2026, 5, 15, 10, seed).getTime() }); p.frames(21000); stage(p); assert(p.K.titNow()); p.frames(9000, () => p.K.skitNow !== 'tit'); assert.equal(p.K.skitNow, 'tit'); p.finger(); assert.equal(p.K.skitNow, ''); const t = p.t;
      p.frames(45000, () => { if (p.t % 1000 === 0 && !p.K.skitNow) stage(p); assert.notEqual(p.K.skitNow, 'tit', 'a second time'); return p.K.tit.on; }); if (p.t - t > 32000) long++;
    }
    assert(long > 0, 'a visit long enough for another');
  },
  'asleep or busy she lets it be, and with reduced motion she only looks'() {
    let p = play({}); nap(p); p.k().act = null; p.K.settle(); assert(p.K.titNow()); p.frames(50000, () => assert.notEqual(p.K.skitNow, 'tit')); assert(!p.K.tit.on);
    p = play({ calm: true }); assert(p.K.titNow()); let look = false; p.frames(50000, () => { assert.notEqual(p.K.skitNow, 'tit'); look = look || !!(p.k().micro && p.k().micro.o.gaze); }); assert(look); assert(!p.K.tit.on);
  },
  'she says it herself now and then'() {
    const p = at({}); let n = 0; p.frames(240000, () => { if (p.k().micro && slowOn(p.k().micro.o)) n++; if (p.k().pose !== 'sit' && !p.k().micro) p.calm(); }); assert(n > 0);
  },
};
runTests(TESTS, 'Kočka eyes');
