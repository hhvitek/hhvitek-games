#!/usr/bin/env node
// Kočka's wardrobe screen (SPEC §15) on a fake page, in Node: the whole game is started as in tools/saves-test.js, with
// elements that keep their hidden state and listeners, a history and a MutationObserver, so the real handlers run:
// the "Víc" menu, dressing, undressing, an escape, the refused states, the shop and the Back button.
//   node tools/kocka-wardrobe-test.js
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const DIR = path.join(__dirname, '..', 'games', 'kocka'), html = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');

/* ---------- The fake page ---------- */
const observers = [];
let notified = false;
// the observers run once after the current task, as in a browser
function hiddenChanged() { if (notified) return; notified = true; queueMicrotask(() => { notified = false; for (const o of observers) if (o.on) o.fn([], o); }); }
// any property is another stand-in, calls and `new` work; hidden, innerHTML and listeners are real
function stub(sel) {
  const tag = /^#\w+$/.test(sel) && html.match(new RegExp(`<[a-z]+[^>]*id="${sel.slice(1)}"[^>]*>`));
  const store = { hidden: !tag || /\shidden[\s>]/.test(tag[0]) }, listeners = {};
  return new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return h => (h === 'string' ? '' : 0);
      if (k === Symbol.iterator) return function* () {};
      if (k === 'then' || k === 'toJSON') return undefined;
      if (k === 'listeners') return listeners;
      if (k === 'addEventListener') return (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
      if (k === 'querySelector') return s => (s !== '[data-act="close"]' ? store[s] || (store[s] = stub()) : /data-act="close"/.test(inner(sel)) ? { click: () => click(sel, 'data-act="close"') } : null);
      if (k === 'length') return 0;
      if (k in store) return store[k];
      if (k === 'querySelectorAll') return () => [];
      if (['value', 'textContent', 'innerHTML', 'className'].includes(k)) return '';
      if (typeof k === 'string' && /^(offset|client|scroll)(Width|Height|Top|Left)$|^(top|left|right|bottom|width|height|x|y)$/.test(k)) return /idth/.test(k) ? 393 : /eight/.test(k) ? 600 : 0;
      return (store[k] = stub());
    },
    set(t, k, v) { const was = store[k]; store[k] = v; if (k === 'hidden' && was !== v) hiddenChanged(); return true; },
    apply: () => stub(), construct: () => stub(), has: () => true,
  });
}
const els = new Map(), $ = s => { if (!els.has(s)) els.set(s, stub(s)); return els.get(s); };
// a screen's content lies in its inner element (#screenShop → #shopIn), the wardrobe's tiles in #wardList
const IN = { '#screenWardrobe': '#wardrobeIn', '#screenShop': '#shopIn', '#modal': '#modalCard' };
const inner = sel => (IN[sel] ? $(IN[sel]).innerHTML : '');
// a tap on the button of `sel` whose tag contains `attr`; it must be drawn
function click(sel, attr) {
  const box = IN[sel] || sel, src = box === '#wardrobeIn' ? $(box).innerHTML + $('#wardList').innerHTML : $(box).innerHTML;
  const tag = (src.match(/<button[^>]*>/g) || []).find(b => b.includes(attr));
  assert(tag, `no button with ${attr} in ${sel}`);
  const dataset = {}; for (const m of tag.matchAll(/data-([a-z]+)(?:="([^"]*)")?/g)) dataset[m[1]] = m[2] || '';
  const b = { dataset, classList: { contains: c => new RegExp(`class="[^"]*\\b${c}\\b`).test(tag) } };
  const e = { target: { closest: q => (q.split(',').some(p => { const m = p.match(/\[data-([a-z]+)(?:="([^"]*)")?\]/); return m && m[1] in dataset && (m[2] === undefined || m[2] === dataset[m[1]]); }) ? b : null) } };
  for (const fn of $(box).listeners.click || []) fn(e);
  if (box === '#modalCard') $(box).onclick(e);
}
let clock = 0, tid = 0; const timers = [], winOn = {};
const later = (f, ms, every) => { timers.push({ id: ++tid, f, at: clock + (+ms || 0), every }); return tid; };
const drop = id => { const i = timers.findIndex(q => q.id === id); if (i >= 0) timers.splice(i, 1); };
const micro = () => new Promise(r => setImmediate(r));
async function run(ms) {
  const end = clock + ms;
  for (let k = 0; k < 20000; k++) {
    timers.sort((a, b) => a.at - b.at || a.id - b.id);
    const q = timers[0]; if (!q || q.at > end) break;
    clock = Math.max(clock, q.at); if (q.every) q.at = clock + q.every; else timers.shift();
    q.f();
    if (k % 20 === 0) await micro();
  }
  clock = end; await micro();
}
const entries = [null]; let pos = 0;
const history = {
  get state() { return entries[pos]; },
  pushState(s) { entries.length = pos + 1; entries.push(s); pos++; }, replaceState(s) { entries[pos] = s; },
  go(n) { later(() => { pos = Math.max(0, Math.min(entries.length - 1, pos + n)); for (const f of winOn.popstate || []) f({ state: entries[pos] }); }, 1); }, back() { this.go(-1); },
};
const store = new Map(), localStorage = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); } };
const document = new Proxy(stub(), { get(t, k) {
  if (k === 'querySelector') return $; if (k === 'getElementById') return id => $('#' + id);
  if (k === 'querySelectorAll') return () => []; if (k === 'hidden') return false;
  return t[k];
} });
let reduced = false;
const ctx = {
  console, document, localStorage, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, history,
  navigator: { language: 'cs', languages: ['cs'], storage: {}, vibrate: () => true }, location: { search: '', href: 'http://localhost/', pathname: '/', reload() { throw Error('reload'); } },
  matchMedia: () => ({ matches: reduced, addEventListener() {} }), requestAnimationFrame: f => later(() => f(clock), 16), cancelAnimationFrame: drop,
  setTimeout: later, clearTimeout: drop, setInterval: (f, ms) => later(f, ms, ms), clearInterval: drop, queueMicrotask,
  performance: { now: () => clock }, crypto: require('crypto').webcrypto, visualViewport: { height: 873, width: 393, scale: 1, addEventListener() {} },
  innerHeight: 873, innerWidth: 393, getComputedStyle: () => stub(), Event: function () {}, dispatchEvent() {}, removeEventListener() {},
  addEventListener: (type, fn) => { (winOn[type] = winOn[type] || []).push(fn); },
  MutationObserver: function (fn) { const o = { fn, on: false }; observers.push(o); return { observe() { o.on = true; }, disconnect() { o.on = false; } }; },
  __kockaNow: new Date(2026, 5, 10, 12).getTime(),
};
ctx.window = ctx.globalThis = ctx.self = ctx;
vm.createContext(ctx);
for (const m of html.matchAll(/<script(?:\s+src="([^"]+)")?>([\s\S]*?)<\/script>/g))
  vm.runInContext(m[1] ? fs.readFileSync(path.resolve(DIR, m[1]), 'utf8') : m[2], ctx, { filename: m[1] || 'index.html' });

/* ---------- The tests ---------- */
(async () => {
  const { Kocka, I18N } = ctx, { E, A } = Kocka, open = s => !$(s).hidden, T = (k, p) => I18N.t(k, p);
  const S = () => Kocka.state, toastText = () => ($('#toast').classList, $('#toast').textContent);
  const cats = []; const cat0 = A.cat; A.cat = (pose, o) => { cats.push({ pose, o }); return cat0(pose, o); };
  const stageCat = () => { const i = cats.length; return i; }, since = i => cats.slice(i).filter(c => c.o && c.o.clothes);
  const ALL = Object.keys(E.CLOTHES), of = (st, taste) => ALL.filter(id => E.clothesTaste(st, id) === taste), slotOf = id => E.CLOTHES[id].slot;
  await run(3000);
  // a new Koxa of a seed that loves and dislikes something in the shop, awake, with everything owned
  async function fresh(seed, owned = ALL) {
    const st = E.create(seed, Kocka.state.G.st.t, 'Koxa'); for (const id of owned) st.owned[id] = true; st.needs.love = 90; st.napAt = st.t + 5 * 3600000;
    S().G.st = st; S().G.her = S().G.view = 'living'; S().K.act = S().K.place = null; Kocka.settle(); await run(6000); return st;
  }
  const more = async key => {
    for (const f of $('#btnMore').listeners.click) f({});
    const labels = [...$('#modalCard').innerHTML.matchAll(/data-i="(\d+)"[^>]*>([^<]*)</g)].map(m => m[2]);
    const i = labels.indexOf(T(key)); assert(i >= 0, `the menu has ${key}`);
    click('#modal', `data-i="${i}"`); await micro(); return labels;
  };

  // the menu: Šatník right after the shop; empty → the shop → back to an open wardrobe
  let st = await fresh(3, []);
  const labels = await more('kocka.more.wardrobe');
  assert.equal(labels.indexOf(T('kocka.more.wardrobe')), labels.indexOf(T('kocka.more.shop')) + 1, 'right after the shop');
  assert(open('#screenWardrobe') && !open('#modal'));
  assert($('#wardList').innerHTML.includes(T('kocka.wardrobe.empty')) && !/data-dress/.test($('#wardList').innerHTML), 'an empty wardrobe leads to the shop');
  click('#screenWardrobe', 'data-shop'); await micro();
  assert(open('#screenShop') && !open('#screenWardrobe'));
  assert(!/data-dress|data-wardrobe/.test($('#shopIn').innerHTML), 'the shop only sells');
  st.pamlsky = 50; click('#screenShop', 'data-buy="santaHat"'); await micro();
  assert(st.owned.santaHat && !/data-buy="santaHat"/.test($('#shopIn').innerHTML), 'bought: Máš instead of the price');
  click('#screenShop', 'data-wardrobe'); await micro();
  assert(open('#screenWardrobe') && !open('#screenShop') && /data-dress="santaHat"/.test($('#wardList').innerHTML), 'the shop leads to the wardrobe');

  // Back closes it, like its own Zpět, and leaves one history level
  await run(100); assert.equal(pos, 1, 'one layer, one history entry');
  history.back(); await run(100); assert(!open('#screenWardrobe') && pos === 0, 'Back closes the wardrobe');

  // dressing and undressing
  st = await fresh(3); await more('kocka.more.wardrobe'); await run(50);
  assert.equal((($('#wardList').innerHTML.match(/<section/g)) || []).length, 3, 'three groups');
  const calm = of(st, 'neutral').find(id => slotOf(id) !== 'mittens'), loved = of(st, 'loved')[0], bad = of(st, 'disliked')[0];
  $('#toast').textContent = '';
  let i = stageCat(); click('#screenWardrobe', `data-dress="${calm}"`);
  let seen = since(i);
  assert(st.clothes[slotOf(calm)] === calm && seen.length && seen.some(c => c.pose === 'sit' && c.o.clothes[slotOf(calm)] === E.CLOTHES[calm] && c.o.mood === 'happy'), 'the wardrobe\'s Koxa has it on at once, with a happy face');
  assert(new RegExp(`data-dress="${calm}" aria-pressed="true"`).test($('#wardList').innerHTML), 'the tile is marked');
  assert.equal(toastText(), '', 'dressing says nothing in words');
  i = stageCat(); await run(3000); assert(since(i).some(c => c.o.mood === 'calm'), 'a calm blink follows');
  i = stageCat(); click('#screenWardrobe', `data-dress="${loved}"`);
  assert(since(i).some(c => c.o.purring && c.o.mood === 'happy'), 'a loved piece: she purrs');
  assert(/class="wlove"/.test($('#wardList').innerHTML), 'known to be loved: a heart on the tile');
  if (slotOf(loved) === slotOf(calm)) click('#screenWardrobe', `data-dress="${calm}"`);
  click('#screenWardrobe', `data-dress="${calm}"`); assert.equal(st.clothes[slotOf(calm)], null, 'a second tap takes it off');
  click('#screenWardrobe', `data-dress="${calm}"`); click('#screenWardrobe', 'data-undress');
  assert(Object.values(st.clothes).every(v => v === null) && !/data-undress/.test($('#wardList').innerHTML), 'Všechno sundat');

  // closing after dressing: she shows it in the room once
  click('#screenWardrobe', `data-dress="${calm}"`); click('#screenWardrobe', 'data-act="close"'); await micro();
  assert(!open('#screenWardrobe') && S().K.act && S().K.act.kind === 'dressShow' && S().K.act.p.pose === 'trickSpin', 'she turns round once');
  await run(3000); assert(!S().K.act || S().K.act.kind !== 'dressShow', 'only once');
  Kocka.openWardrobe(); click('#screenWardrobe', 'data-act="close"'); assert(!S().K.act || S().K.act.kind !== 'dressShow', 'nothing new: nothing to show');
  const mit = ALL.find(id => slotOf(id) === 'mittens' && E.clothesTaste(st, id) !== 'disliked');
  Kocka.openWardrobe(); click('#screenWardrobe', `data-dress="${mit}"`); click('#screenWardrobe', 'data-act="close"');
  assert.equal(S().K.act.p.pose, 'shakePaw', 'new mittens: she shakes a paw'); await run(3000);
  // she shows only what she still has on
  const coat = ALL.find(id => slotOf(id) === 'body' && id !== st.clothes.body && E.clothesTaste(st, id) !== 'disliked'), tap = id => click('#screenWardrobe', `data-dress="${id}"`);
  Kocka.openWardrobe(); tap(mit); tap(coat); tap(mit); tap(mit); click('#screenWardrobe', 'data-act="close"');
  assert.equal(S().K.act.p.pose, 'trickSpin', 'a new coat, the mittens taken off again: she turns round'); await run(3000);
  Kocka.openWardrobe(); tap(mit); tap(mit); click('#screenWardrobe', 'data-act="close"');
  assert(!S().K.act || S().K.act.kind !== 'dressShow', 'mittens on and off again: nothing to show'); await run(3000);
  Kocka.openWardrobe(); tap(mit); click('#screenWardrobe', 'data-act="close"'); await run(3000);
  reduced = true; Kocka.openWardrobe(); click('#screenWardrobe', `data-dress="${mit}"`); click('#screenWardrobe', `data-dress="${mit}"`); click('#screenWardrobe', 'data-act="close"');
  assert.equal(S().K.act.p.pose, 'sit', 'reduced motion: only a happy face'); reduced = false; await run(3000);

  // the escape: the wardrobe closes, she wriggles, then runs; one toast; the same piece waits
  const worn = JSON.stringify(st.clothes), x0 = S().K.bx;
  Kocka.openWardrobe(); await micro(); click('#screenWardrobe', `data-dress="${bad}"`); await micro();
  assert(!open('#screenWardrobe') && S().K.act.kind === 'dressWriggle' && S().K.act.p.pose === 'wriggle', 'the wardrobe closes and she wriggles');
  assert.equal(toastText(), T('kocka.wardrobe.fled', { name: 'Koxa', again: false })); assert.equal(JSON.stringify(st.clothes), worn, 'what she wore stays on');
  await run(1300);
  assert(S().K.place && S().K.place.p.fast === 'run' && S().K.walking && S().K.pose === 'run', 'she really runs off');
  await run(2500); assert(Math.abs(S().K.bx - x0) > 60, 'to the other end of the room');
  Kocka.openWardrobe(); await micro();
  assert(new RegExp(`class="tile wtile dim" data-dress="${bad}"`).test($('#wardList').innerHTML), 'the piece is dimmed while it waits');
  click('#screenWardrobe', `data-dress="${bad}"`);
  assert(open('#screenWardrobe') && toastText() === T('kocka.why.soonDress'), 'a tap says why');
  ctx.__kockaNow += 61000; await run(1500);
  assert(!new RegExp(`class="tile wtile dim" data-dress="${bad}"`).test($('#wardList').innerHTML), 'after a minute it is ready again');
  click('#screenWardrobe', `data-dress="${bad}"`); assert.equal(st.clothes[slotOf(bad)], bad, 'with love over 80 the second time it stays on');
  click('#screenWardrobe', 'data-act="close"'); await run(3000);

  // an escape while the player looks at another room: the view goes to her
  st = await fresh(3); S().G.view = 'kitchen'; Kocka.openWardrobe(); click('#screenWardrobe', `data-dress="${of(st, 'disliked')[0]}"`);
  assert(S().G.view === S().G.her && !S().K.gone, 'the player sees her run'); await run(4000);

  // refused states: the line at the top, dimmed tiles, a tap explains, nothing of hers changes
  const states = {
    dressAsleep: s => { s.asleep = true; s.sleepAt = s.t; s.wakeAt = s.t + 3600000; }, dressLap: s => { s.lap = { since: s.t, annoy: 0, doze: false, pet: s.t, dozeAt: 0 }; },
    dressOut: s => { s.out = { since: s.t, until: s.t + 3600000, walk: true, byPlayer: true }; }, dressGarden: s => { s.out = { since: s.t, until: s.t + 3600000, walk: false, byPlayer: false }; },
    dressHiding: s => { s.hide = { spot: 'curtain', room: 'living', since: s.t, until: s.t + E.HIDE.len }; }, dressHeld: s => { s.held = true; s.heldAt = s.t; },
    dressCross: s => { s.tease.kind = 'cross'; s.tease.until = s.t + 600000; }, dressOffended: s => { s.off = { until: s.t + 3600000, turned: false }; }, dressScared: s => { s.scared = s.t + 3600000; },
  };
  for (const code of Object.keys(states)) {
    st = await fresh(3); st.clothes.hat = 'santaHat'; states[code](st); E.repair(st);
    Kocka.openWardrobe(); const text = T(`kocka.why.${code}`, { name: 'Koxa' });
    assert(!$('#wardWhy').hidden && $('#wardWhy').textContent === text, `${code}: the line at the top`);
    assert(!/class="tile wtile"/.test($('#wardList').innerHTML), `${code}: every tile dimmed`);
    for (const id of [calm, 'santaHat']) { $('#toast').textContent = ''; click('#screenWardrobe', `data-dress="${id}"`); assert.equal(toastText(), text, `${code}: a tap explains it`); }
    assert(open('#screenWardrobe') && st.clothes.hat === 'santaHat' && !(code === 'dressHiding' && !st.hide) && !(code === 'dressLap' && !st.lap), `${code}: nothing changed`);
    click('#screenWardrobe', 'data-act="close"'); await run(50);
  }
  // a minigame, training or furnishing: the wardrobe does not open
  st = await fresh(3); Kocka.startGame('mouse'); $('#toast').textContent = ''; Kocka.openWardrobe();
  assert(!open('#screenWardrobe') && toastText() === T('kocka.busy'), 'not during a minigame'); Kocka.stopGame(true);

  // the vet's pictures and the pill minigame show her outfit; the help draws
  st = await fresh(3); st.clothes.hat = 'santaHat'; st.ill = { kind: 'cold', since: st.t }; i = stageCat(); Kocka.openVet();
  assert(since(i).some(c => c.pose === 'sit' && c.o.clothes.hat === E.CLOTHES.santaHat), 'dressed at the vet');
  for (const f of $('#btnHelp').listeners.click) f({});
  assert($('#helpIn').innerHTML.includes(T('kocka.help.shop.wardrobe')), 'the help has the Šatník row');
  console.log('Kočka wardrobe: menu, shop, dressing, undressing, escape, refused states and Back passed');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
