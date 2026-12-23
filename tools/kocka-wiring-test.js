#!/usr/bin/env node
// Tests that the parts of Kočka's page are connected: the whole page runs on the fake page of tools/saves-test.js and gets
// real events (visibilitychange, storage, pointer, click), so a handler that is no longer called is found here, while the
// other kocka-*-test.js files test the functions cut out of the page.
//   node tools/kocka-wiring-test.js            the game
//   node tools/kocka-wiring-test.js --file X   another copy of its index.html
// Only Node's built-in modules. Exit code 1 when a test fails.
'use strict';
process.env.TZ = 'Europe/Prague';   // the engine's day is local time; set before any Date is used
const assert = require('assert');
const { start } = require('./saves-test.js');

const at = process.argv.indexOf('--file'), file = at >= 0 ? process.argv[at + 1] : undefined;
const KEY = 'games.kocka.state', MOOD = 'games.kocka.mood', TREATS = 'games.kocka.treats';
const MIN = 60000, T0 = new Date(2026, 5, 15, 10, 0).getTime();   // a June morning: she is awake and the pond is not frozen
const SEED = 7919;   // of every new Koxa (the only single draw of the page); in its weather it does not rain at T0, else she would come in from the garden
let draws = 0;       // the ids of lives and saves: one sequence, so those of two windows differ

// An open window of the game. storage (a Map) is shared by the windows given the same one.
function open(storage, later = 0) {
  const p = { t: later, hidden: false, reloads: 0, failKey: null, on: { window: {}, document: {} }, els: new Map() };
  const timers = [], intervals = [];
  let raf = [], tid = 0;
  const listen = who => (type, fn) => { const L = p.on[who] || (p.on[who] = {}); (L[type] || (L[type] = [])).push(fn); };
  const localStorage = {
    getItem: k => (storage.has(k) ? storage.get(k) : null), removeItem: k => storage.delete(k),
    setItem(k, v) { if (k === p.failKey) throw new Error('storage full'); storage.set(k, String(v)); },
  };
  const g = start('kocka', {}, '', 'cs', { file, page: ctx => {
    const doc = ctx.document;
    const el = s => {
      if (!p.els.has(s)) {
        const e = doc.querySelector(s); p.els.set(s, e);
        e.addEventListener = listen(s);
        e.getBoundingClientRect = () => ({ left: 0, top: 0, right: 393, bottom: 700, width: 393, height: 700 });
      }
      return p.els.get(s);
    };
    const own = { querySelector: el, getElementById: id => el('#' + id), addEventListener: listen('document') };
    const math = Object.defineProperties({}, Object.getOwnPropertyDescriptors(Math));
    let r = 7; math.random = () => (r = (r * 16807) % 2147483647) / 2147483647;
    return {
      document: new Proxy(doc, { get: (d, k) => (k === 'hidden' ? p.hidden : k in own ? own[k] : d[k]) }),
      localStorage, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, Math: math,
      crypto: { getRandomValues: a => a.fill(a.length === 1 ? SEED : ++draws) },
      location: { ...ctx.location, reload() { p.reloads++; } }, addEventListener: listen('window'),
      performance: { now: () => p.t }, __kockaNow: T0 + later,
      requestAnimationFrame: f => raf.push(f), setInterval: (f, ms) => intervals.push({ f, ms }),
      setTimeout: (f, ms) => { timers.push({ id: ++tid, f, at: p.t + (+ms || 0) }); return tid; },
      clearTimeout: id => { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers.splice(i, 1); },
    };
  } });
  assert(!g.errors.length, 'the page does not start: ' + g.errors[0]);
  const el = s => g.ctx.document.querySelector(s);
  // time passes without a frame or a timer, as in a page in the background
  const pass = ms => { p.t += ms; g.ctx.__kockaNow = T0 + p.t; };
  // the page is watched: due timers and an animation frame every 50 ms
  const frames = (ms, each) => {
    for (const end = p.t + ms; p.t < end;) {
      pass(50);
      for (const x of timers.filter(x => x.at <= p.t)) { timers.splice(timers.indexOf(x), 1); x.f(); }
      const due = raf; raf = []; due.forEach(f => f(p.t));
      if (each && each() === false) return;
    }
  };
  const fire = (who, type, e = {}) => { e = { type, timeStamp: p.t, preventDefault() { e.prevented = true; }, stopImmediatePropagation() { e.stopped = true; }, ...e }; for (const f of (p.on[who] || {})[type] || []) f(e); return e; };
  const show = on => { p.hidden = !on; fire('document', 'visibilitychange'); };
  // a finger on the scene: the document sees it first (capture), then the game
  const target = { closest: () => null };
  const touch = () => { for (const type of ['pointerdown', 'pointerup']) { const e = { pointerId: 1, clientX: 200, clientY: 400, button: 0, target }; if (!fire('document', type, e).stopped) fire('#app', type, e); } };
  const click = (sel, hit, dataset = {}) => fire(sel, 'click', { target: { closest: s => (s === hit ? { dataset } : null) } });
  const modal = () => (el('#modal').hidden ? '' : el('#modalCard').innerHTML);
  const choose = text => {
    const b = [...modal().matchAll(/data-i="(\d+)"[^>]*>([^<]*)/g)].find(m => m[2].includes(text));
    assert(b, `the dialog offers ${text}`);
    el('#modalCard').onclick({ target: { closest: () => ({ dataset: { i: b[1] }, classList: { contains: () => false } }) } });
  };
  const K = g.ctx.Kocka;
  return Object.assign(p, { K, el, pass, frames, fire, show, touch, click, modal, choose, storage, localStorage, st: () => K.state.G.st,
    interval: ms => intervals.filter(x => x.ms === ms).forEach(x => x.f()), playing: () => !el('#hud').hidden, saved: () => JSON.parse(storage.get(KEY)) });
}
// Rybaření in the garden: taps the way a player does until n fish are caught
function fish(p, n) {
  p.K.startGame('fishing');
  assert(p.playing() && p.st().yard, 'the round runs and she is in the garden with the player');
  p.frames(1600);   // taps count only after the start
  let was = '';
  p.frames(26000, () => {
    const s = p.el('#game').innerHTML, now = s.includes('bang') ? 'bite' : s.includes('bobber') ? (s.includes('jump') ? 'caught' : 'wait') : 'ready';
    if (now !== was && (now === 'bite' || now === 'ready')) p.touch();
    was = now;
    return !p.el('#hudScore').textContent.endsWith(': ' + n);
  });
  assert(p.el('#hudScore').textContent.endsWith(': ' + n), `caught ${n} fish by taps`);
}
// the round is over: n treats for n fish, a record, and the dialog that says so
function paid(p, had, n) {
  assert(!p.playing(), 'the round ended');
  assert.equal(p.st().pamlsky, had + n, 'the caught fish are paid');
  assert.equal(p.st().records.fishing.best, n);
  p.frames(1000);
  assert(p.modal().includes('Rybaření') && p.modal().includes(String(n)), 'the result dialog opens');
}

const TESTS = {
  'garden, fishing, 16 minutes away: the round ends and is paid'() {
    const p = open(new Map()); fish(p, 2);
    const had = p.st().pamlsky;
    p.show(false); p.pass(16 * MIN); p.show(true);
    assert(p.st().out, 'she stayed in the garden alone');
    paid(p, had, 2);
    assert.equal(p.saved().st.pamlsky, had + 2, 'saved');
  },
  'a screen open over the round before the page was hidden: paid too'() {
    const p = open(new Map()); fish(p, 2);
    const had = p.st().pamlsky;
    p.el('#screenHelp').hidden = false; p.frames(100); p.pass(20 * MIN);
    p.show(false); p.pass(16 * MIN); p.show(true);
    p.el('#screenHelp').hidden = true;
    paid(p, had, 2);
  },
  'back sooner, but she is alone in the garden by then: ended and paid'() {
    const p = open(new Map()); fish(p, 1);
    const had = p.st().pamlsky;
    p.el('#screenHelp').hidden = false; p.frames(100); p.pass(14 * MIN);
    p.show(false); p.pass(4 * MIN); p.show(true);
    p.el('#screenHelp').hidden = true;
    assert(p.st().out, 'she is alone in the garden');
    paid(p, had, 1);
  },
  'Schovávaná, 16 minutes away: ended with its own result'() {
    const p = open(new Map());
    p.K.startGame('hide'); p.frames(5000);
    p.show(false); p.pass(16 * MIN); p.show(true);
    assert.equal(p.K.hideGame, null);
    p.frames(1000); assert(p.modal().includes('Schovávaná'));
  },
  '4 minutes away: the round goes on where it was'() {
    const p = open(new Map()); fish(p, 1);
    const had = p.st().pamlsky;
    p.show(false); p.pass(4 * MIN); p.show(true); p.frames(500);
    assert(p.playing(), 'the hidden time does not count into the round');
    p.frames(31000); paid(p, had, 1);
  },
  'a dialog over the round stops its clock'() {
    const p = open(new Map()); fish(p, 1);
    p.el('#modal').hidden = false; p.frames(60000);
    assert(p.playing(), 'the round waits');
    p.el('#modal').hidden = true; p.frames(500); assert(p.playing(), 'and goes on');
    p.frames(31000); assert(!p.playing());
  },
  'Výcvik ends when she is alone in the garden on return'() {
    const p = open(new Map()); p.st().bond = 150;
    p.K.go('garden', 1); assert(p.st().yard);
    p.fire('#btnMore', 'click'); p.choose('Výcvik'); p.choose('Sedni');
    assert(!p.el('#btnCtx2').hidden, 'training runs');
    p.show(false); p.pass(16 * MIN); p.show(true);
    assert(p.st().out && p.el('#btnCtx2').hidden, 'training ended');
  },
  'Pilulka after a long absence: nothing paid, ready to start again'() {
    const p = open(new Map()); p.st().ill = { kind: 'cold', since: T0 };
    p.K.openVet(); p.click('#vetIn', '#btnPill'); p.frames(500); assert(p.K.pill, 'the round runs');
    const had = p.st().pamlsky;
    p.show(false); p.pass(16 * MIN); p.show(true); p.frames(20000);
    assert(!p.K.pill && p.st().ill && p.st().pamlsky === had && p.el('#vetIn').innerHTML.includes('btnPill'));
  },
  'hiding the page saves her with the forecast'() {
    const p = open(new Map()), before = p.saved().revision;
    p.st().unread = 0; p.show(false);
    assert.notEqual(p.saved().revision, before, 'saved on hiding');
    assert(JSON.parse(p.storage.get(MOOD)).ahead.length > 0, 'the launcher knows how she will be');
  },
  'coming back to a save of another window loads it'() {
    const store = new Map(), a = open(store); a.show(false);
    const b = open(store); b.K.act('water');
    const theirs = store.get(KEY);
    a.pass(2 * MIN); a.show(true);
    assert.equal(a.reloads, 1, 'visibilitychange reloads'); assert.equal(store.get(KEY), theirs, 'nothing overwritten');
    a.fire('window', 'pageshow', { persisted: true }); assert.equal(a.reloads, 2, 'pageshow too');
    const e = a.fire('document', 'pointerdown', { target: { closest: () => null } });
    assert(e.stopped && e.prevented && a.reloads === 3, 'a tap in the old window does nothing but load the new save');
  },
  'a storage event about a removed life reloads the visible window'() {
    const store = new Map(), a = open(store);
    store.clear(); a.fire('window', 'storage', { storageArea: a.localStorage, key: KEY, newValue: null });
    assert.equal(a.reloads, 1);
  },
  'two visible windows do not reload each other by themselves'() {
    const lap = p => {   // the player sits in the chair and she is happy: she comes to the lap by herself, which is an act
      const { G } = p.K.state; G.seat = 'chair'; G.view = G.her = 'living';
      for (const k of Object.keys(G.st.needs)) G.st.needs[k] = 95;
      p.K.settle();
      for (let i = 0; i < 60 && !p.st().lap && !p.reloads; i++) { p.interval(3000); p.frames(3000); }
    };
    const one = open(new Map()); lap(one); assert(one.st().lap, 'she comes in the window that saved last');
    const store = new Map(), old = open(store); open(store);
    const theirs = store.get(KEY);
    lap(old);
    assert.equal(old.reloads, 0); assert.equal(store.get(KEY), theirs);
  },
  'Začít od začátku says when it could not be saved'() {
    const restart = p => { p.click('#settingsIn', '[data-act]', { act: 'restart' }); p.choose('Ano'); };
    const p = open(new Map()), life = p.saved().lifeId, st = p.st();
    p.failKey = KEY; restart(p);
    assert(p.modal().includes('nemohl uložit'), 'a dialog says so');
    assert(p.reloads === 0 && p.st() === st && p.saved().lifeId === life, 'nothing changed');
    p.failKey = null; p.choose('Zavřít'); restart(p);
    assert(p.reloads === 1 && p.saved().lifeId !== life, 'it works again once the phone can save');
  },
  'Začít od začátku says when a treat transfer could not be finished'() {
    const p = open(new Map()), life = p.saved().lifeId, had = p.st().pamlsky;
    p.failKey = TREATS;
    p.storage.set(TREATS, JSON.stringify({ n: 2, day: '2026-6-15', taken: 0 }));
    p.show(false); p.pass(MIN); p.show(true);
    assert.equal(p.st().pamlsky, had + 2); assert(p.saved().treatTransfer, 'the receipt waits');
    p.click('#settingsIn', '[data-act]', { act: 'restart' }); p.choose('Ano');
    assert(p.modal().includes('nemohl uložit') && p.reloads === 0 && p.saved().lifeId === life);
  },
  'selling the last piece: its row stays without a button, so nothing moves under the finger'() {
    const p = open(new Map()); p.st().pantry = { strawberry: 2, radish: 1 }; p.K.openShop();
    const shop = () => p.el('#shopIn').innerHTML, sells = () => [...shop().matchAll(/data-sell="(\w+)"/g)].map(m => m[1]).join(), rows = () => (shop().match(/class="srow/g) || []).length;
    const n = rows(); assert.equal(sells(), 'strawberry,radish');
    p.click('#shopIn', '[data-buy],[data-sell]', { sell: 'strawberry' }); assert.equal(sells(), 'strawberry,radish');
    p.click('#shopIn', '[data-buy],[data-sell]', { sell: 'strawberry' }); assert.equal(sells(), 'radish'); assert.equal(rows(), n);
    p.click('#shopIn', '[data-buy],[data-sell]', { sell: 'radish' }); assert.equal(sells(), ''); assert.equal(rows(), n);
    p.K.openShop(); assert.equal(rows(), n - 2, 'gone when the shop is opened again');
  },
  'the laser and the minigames never take her down from the tree'() {
    const p = open(new Map());
    p.K.go('garden', 1); assert(p.st().yard); p.st().yard.tree = { since: p.st().t, calls: 0 };
    p.fire('#btnLaser', 'click'); assert(p.el('#toast').textContent.includes('na stromě')); p.frames(300);
    for (const id of ['mouse', 'fishing', 'hide']) { p.K.startGame(id); assert(!p.playing(), id); }
    assert(p.st().yard && p.st().yard.tree && !p.el('#hint').textContent.includes('tečkou'), 'still up there, the laser off');
  },
  'a photo of Anička opens like the others, and the cross deletes just that photo'() {
    const p = open(new Map()), t = p.st().t;
    const ph = (id, more) => Object.assign({ id, t, pose: 'sit', room: 'garden', mood: 'calm', phase: 'day', season: 'summer', note: 'n' + id, visitor: null }, more);
    p.st().album = [ph(1), ph(2, { kid: true, kpose: 'wave' }), ph(3)]; p.st().photoN = 3; Object.assign(p.st().kid, { met: t, visits: 1 });
    p.K.openDiary(); assert.deepEqual([...p.el('#diaryIn').innerHTML.matchAll(/data-ph="(\d+)"/g)].map(m => m[1]), ['3', '1', '2']);
    p.click('#diaryIn', '[data-ph]', { ph: '2' }); assert(p.modal().includes('Poslat')); p.choose('Smazat');
    p.choose('Smazat'); assert.equal(p.st().album.map(x => x.id).join(), '1,3');
  },
  'the click of a touch that began in the picture never presses a button that has just appeared'() {
    const p = open(new Map()), el = (hits, dataset = {}) => { const e = { dataset, closest: s => (hits.some(h => s.split(',').includes(h)) ? e : null) }; return e; };
    const scene = el(['#scene']), item = el(['.it[data-item]', 'button'], { item: 'food' }), btn = el(['button', '#modal']);
    const clicks = (from, to, detail = 1) => { p.fire('document', 'pointerdown', { target: from }); return !p.fire('document', 'click', { target: to, detail }).stopped; };
    assert(!clicks(scene, btn), 'the picture, then a dialog button'); assert(!clicks(item, btn), 'the tray, then a dialog button');
    assert(clicks(btn, btn), 'a real tap on the button'); assert(clicks(item, item)); assert(clicks(scene, scene)); assert(clicks(scene, btn, 0), 'the keyboard');
  },
  'a catch: picked up she is praised; taken to the garden she brings it along'() {
    const p = open(new Map());
    p.K.go('hall', 1); p.K.forceCatch('mouse'); p.frames(300); p.K.go('garden', 1); p.frames(300);
    assert(p.st().yard && p.st().catch && p.K.her === 'garden', 'in the garden, the catch still waits for praise');
    p.K.go('hall', -1); p.frames(300); assert(!p.st().yard && p.K.her === 'hall');
  },
  // every minigame and Výcvik with a catch in the hall: it never moves her, never runs out meanwhile, and waits on afterwards
  'a catch during the minigames and Výcvik: praised, waiting or nearly over; finished, Back, left'() {
    for (const id of ['mouse', 'laserRun', 'feather', 'fishing', 'hide', 'train']) for (const how of ['praised', 'waiting', 'nearly over']) for (const end of ['finish', 'back', 'away']) {
      const p = open(new Map()), what = [id, how, end].join(', '), train = id === 'train', runs = () => (train ? !p.el('#btnCtx2').hidden : p.playing());
      p.st().bond = 150; p.K.go('hall', 1); p.K.forceCatch('mouse'); p.frames(300);
      if (how === 'praised') p.K.act('praise');
      if (how === 'nearly over') { p.frames(108000); assert(p.st().catch, what); }
      if (!['fishing', 'hide'].includes(id)) p.K.go('living', -1);
      if (train) { p.fire('#btnMore', 'click'); p.choose('Výcvik'); p.choose('Sedni'); } else p.K.startGame(id);
      assert(runs(), what); const sulks = p.K.events.length;
      const still = ms => p.frames(ms, () => {
        const hid = p.K.hideGame && p.K.hideGame.hidden;
        assert.equal(p.K.her, id === 'hide' ? (hid ? hid.room : p.K.her) : p.K.view, what + ': she stays');
        assert(!p.st().catch && !p.K.tease.sulk, what + ': the catch does nothing');
      });
      still(id === 'hide' ? 2600 : 15000);
      if (id === 'hide') for (const room of ['living', 'kitchen', 'living', 'hall', 'living']) { p.K.go(room, 1); still(700); }
      if (end === 'finish') { if (id === 'hide') p.K.stopGame(); else if (!train) p.frames(18000); }
      if (end === 'back' || (train && end === 'finish')) p.fire('window', 'popstate');
      if (end === 'away') { p.show(false); p.pass(16 * MIN); p.show(true); }
      if (train && end === 'away' && runs()) { still(1000); p.fire('window', 'popstate'); }   // at home and awake Výcvik goes on
      assert(!runs(), what + ': ended');
      if ((end === 'away' && !train) || how === 'praised') { assert(!p.st().catch && !p.K.events.slice(sulks).some(e => e.type === 'catchSnub'), what + ': no late sulk'); continue; }
      const C = p.st().catch; assert(C && C.until - C.at === 120000 && C.at <= p.st().t, what + ': waits on');
      p.K.act('praise'); assert(p.K.events.some(e => e.type === 'praised') && !p.st().catch, what + ': can be praised');
    }
  },
  'a catch laid aside during a round is in every save: reload, leaving, two windows'() {
    const left = s => (s.st.catch ? s.st.catch.until - s.st.t : 0);
    for (const id of ['mouse', 'hide', 'train']) {
      const round = () => {   // the round starts 40 s after she put the catch down
        const p = open(new Map()); p.st().bond = 150; p.K.go('hall', 1); p.K.forceCatch('mouse'); p.frames(40000);
        if (id === 'train') { p.fire('#btnMore', 'click'); p.choose('Výcvik'); p.choose('Sedni'); } else p.K.startGame(id);
        p.interval(30000); p.frames(10000); p.interval(30000);   // the ticks of 10 s in the round
        assert(!p.st().catch && Math.abs(left(p.saved()) - 80000) < 1500, id + ': saved with the time it had left: ' + left(p.saved())); return p;
      };
      // another window opened on this save, gap ms after the first one was left
      const again = (p, gap) => { const q = open(p.storage, p.t + gap); q.frames(100); return q; };
      { const p = round(), q = again(p, 0); assert(q.st().catch && !q.playing(), id + ': a reload in the round'); q.K.act('praise'); assert.equal(q.K.events.filter(e => e.type === 'praised').length, 1); assert(!q.saved().st.catch);
        const r = again(q, 0); assert(!r.st().catch, id + ': praised once, not back after another reload'); p.frames(500);
        if (id !== 'train') { p.K.stopGame(); assert(!p.saved().st.catch && p.reloads > 0, id + ': the older window loads the new save'); } }
      { const p = round(); p.show(false); const q = again(p, 60000); assert(q.st().catch, id + ': back after 1 minute it still waits'); }
      // longer than it had left: exactly as when the page is left without a round (3 minutes = she sulks a little, an hour = it passed)
      for (const gap of [180000, 3600000]) {
        const p = round(); p.show(false); const q = again(p, gap);
        const n = open(new Map()); n.st().bond = 150; n.K.go('hall', 1); n.K.forceCatch('mouse'); n.frames(40000); n.interval(30000); n.show(false); const m = again(n, gap);
        assert(!q.st().catch && !m.st().catch); assert.equal(!!q.K.tease.sulk, !!m.K.tease.sulk, id + ': as without a round');
      }
    }
  },
  'a catch laid aside during a round never gets into a new life or a deleted save'() {
    const round = () => { const p = open(new Map()); p.K.go('hall', 1); p.K.forceCatch('mouse'); p.frames(300); p.interval(30000); p.K.startGame('mouse'); p.frames(1000); assert(p.playing() && !p.st().catch); return p; };
    const restart = p => { p.click('#settingsIn', '[data-act]', { act: 'restart' }); p.choose('Ano'); };
    const p = round(), life = p.saved().lifeId;
    p.failKey = KEY; restart(p); p.failKey = null; p.choose('Zavřít');
    p.interval(30000); p.K.act('opened'); assert(p.saved().lifeId === life && p.saved().st.catch, 'could not start over: the old life keeps it');
    restart(p); p.show(false); assert(p.saved().lifeId !== life && !p.saved().st.catch, 'the new life has none');
    const q = open(p.storage, p.t); q.frames(300); assert(!q.st().catch);
    const d = round(); d.storage.delete(KEY); d.show(false); d.interval(30000); assert(!d.storage.has(KEY), 'a deleted save stays deleted');
    const o = round(), n = open(o.storage, o.t); n.K.act('praise'); o.interval(30000); o.show(false); assert(!o.saved().st.catch, 'nor into the newer save of another window');
  },
};
let failed = 0;
for (const [name, run] of Object.entries(TESTS)) {
  try { run(); console.log(`  ok    ${name}`); }
  catch (e) { failed++; console.log(`  FAIL  ${name}\n        ${String(e && e.message).split('\n')[0]}${e && e.code === 'ERR_ASSERTION' ? '' : '\n' + (e && e.stack)}`); }
}
console.log(failed ? `\n${failed} FAILED` : '\nKočka wiring: all passed');
process.exit(failed ? 1 : 0);
