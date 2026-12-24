#!/usr/bin/env node
// What Kočka says when the player comes back after a while (tools/kocka-dev/SPEC.md §11a): the whole page runs on the
// fake page of tools/saves-test.js with a fake clock, is played for a moment, goes to the background (or is closed, or the
// computer sleeps under it) for 3 minutes to 80 hours, and comes back. Every message shown from then on must be true at
// that moment: a visitor it names is really there and drawn in the garden, an illness still lasts, a crop is still ripe;
// at most two messages come from the gap; news that lasts is not lost; nothing of the gap is played as a sound or a pose.
//   node tools/kocka-return-test.js              the game, 32 Koxas for every gap and way of coming back
//   node tools/kocka-return-test.js --seeds N    N Koxas
//   node tools/kocka-return-test.js --file X     another copy of its index.html
// Runs in parallel processes. Only Node's built-in modules. Exit code 1 when a test fails.
'use strict';
process.env.TZ = 'Europe/Prague';   // the engine's day is local time; set before any Date is used
const assert = require('assert'), os = require('os'), { spawn } = require('child_process');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const file = opt('--file'), SEEDS = +opt('--seeds', 32), VERBOSE = args.includes('--verbose');
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const GAPS = [3 * MIN, 10 * MIN, HOUR, 3 * HOUR, 8 * HOUR, 30 * HOUR, 80 * HOUR];
// how the page comes back: frozen = the page event first, then the late timers; early = the late timers first, the page
// still hidden; race = they run when it is already visible, before the event; alive = its timers went on in the background;
// asleep = the computer slept, no event at all
// (the late timers right after it); screen = the page stays visible with Nápověda open over it; reload = the page was closed and
// is opened anew
const WAYS = ['frozen', 'early', 'race', 'alive', 'asleep', 'reload', 'screen'];
const { start } = require('./saves-test.js');

const random = seed => { let r = (seed * 48271 + 11) % 2147483647 || 1; return () => (r = (r * 16807) % 2147483647) / 2147483647; };
let draws = 0;   // ids of lives and saves: one sequence, so those of two pages differ

// one opened page; pages with the same storage share the save, like a reload
function open(storage, at, seed) {
  const p = { t: 0, hidden: false, on: { window: {}, document: {} }, els: new Map(), sounds: [], storage, first: [] };
  p.note = text => p.first.push(text);   // what appears while the page starts
  let timers = [], raf = [], tid = 0;
  const now = () => at + p.t;
  const listen = who => (type, fn) => { const L = p.on[who] || (p.on[who] = {}); (L[type] || (L[type] = [])).push(fn); };
  const texts = new Map();   // a text → the message it was made from
  const toast = { hide: true, text: '' };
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
    p.els.set('#toast', {
      classList: { add: () => { toast.hide = true; }, remove: () => { toast.hide = false; }, contains: () => toast.hide, toggle() {} }, style: {}, addEventListener() {}, setAttribute() {},
      get textContent() { return toast.text; }, set textContent(x) { toast.text = x; if (x) p.note(x); },
    });
    const own = { querySelector: el, getElementById: id => el('#' + id), addEventListener: listen('document') };
    const math = Object.defineProperties({}, Object.getOwnPropertyDescriptors(Math)); math.random = random(seed + 1);
    let T = null;
    Object.defineProperty(ctx, 'I18N', { configurable: true, get: () => T, set(v) {
      T = v; const t = v.t;
      v.t = (key, params) => { const s = t.call(v, key, params); texts.set(s, { key, params, made: now() }); return s; };
    } });
    return {
      document: new Proxy(doc, { get: (d, k) => (k === 'hidden' ? p.hidden : k in own ? own[k] : d[k]) }),
      localStorage: { getItem: k => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) },
      sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, Math: math,
      crypto: { getRandomValues: a => a.fill(a.length === 1 ? 7919 + seed * 104729 : ++draws) },
      location: { ...ctx.location, reload() { throw new Error('reloaded'); } }, addEventListener: listen('window'),
      performance: { now: () => p.t }, __kockaNow: now(),
      requestAnimationFrame: f => raf.push(f),
      setInterval: (f, ms) => { timers.push({ id: ++tid, f, at: p.t + ms, every: ms }); return tid; },
      setTimeout: (f, ms) => { timers.push({ id: ++tid, f, at: p.t + (+ms || 0) }); return tid; },
      clearTimeout: id => { timers = timers.filter(x => x.id !== id); }, clearInterval: id => { timers = timers.filter(x => x.id !== id); },
    };
  } });
  assert(!g.errors.length, 'the page does not start: ' + g.errors[0]);
  Object.assign(p, { g, K: g.ctx.Kocka, now, el: s => g.ctx.document.querySelector(s), toast });
  return Object.assign(p, {
    pass(ms) { p.t += ms; g.ctx.__kockaNow = now(); },
    // the timers that are due run once, in order (a late interval once)
    timers() { for (const x of timers.filter(x => x.at <= p.t).sort((a, b) => a.at - b.at)) { if (!timers.includes(x)) continue; if (x.every) x.at = p.t + x.every; else timers.splice(timers.indexOf(x), 1); x.f(); } },
    frames(ms, each) { for (const end = p.t + ms; p.t < end;) { p.pass(100); p.timers(); const due = raf; raf = []; due.forEach(f => f(p.t)); if (each) each(); } },
    fire(who, type, e = {}) { e = { type, timeStamp: p.t, preventDefault() {}, stopImmediatePropagation() {}, ...e }; for (const f of (p.on[who] || {})[type] || []) f(e); },
    st: () => p.K.state.G.st, 
    // the message a shown text was made from; a text put together from several: its first sentence
    meant(s) { const k = texts.has(s) ? s : [...texts.keys()].filter(x => x && s.startsWith(x)).sort((a, b) => b.length - a.length)[0]; return k ? texts.get(k) : { key: '?' + s, made: 0 }; },
  });
}

// ---------- a Koxa with things that are about to happen, from a seed ----------
function live(p, r) {
  const st = p.st(), t = p.now(), E = p.K.E, pick = a => a[Math.floor(r() * a.length)], cats = ['mourek', 'liza', 'bivoj', 'ciperka', 'pacicka', 'rambo', 'sedivka', 'fousek'];
  st.lvl = Math.floor(r() * 5); st.bond = r() < 0.3 && st.lvl < 4 ? E.LEVELS[st.lvl + 1].min - 3 : E.LEVELS[st.lvl].min + 20;   // a new level at midnight
  st.born = t - (r() < 0.1 ? 365 * DAY - Math.floor(r() * 30) * HOUR : 40 * DAY); st.bday = 2025;
  if (r() < 0.7) { st.owned.visitorBowl = true; st.furniture.visitorBowl = { room: 'garden', x: 0.5, y: 0.8 }; }
  if (r() < 0.5) { st.owned.catFlap = true; st.furniture.catFlap = { room: 'hall', x: 0.5, y: 0.5 }; }
  for (const id of cats) if (r() < 0.6) st.visitors[id] = { friend: pick([0, 0.75, 2.75, 4]), pal: pick([0, 0.75, 1.75, 2.75]), met: t - 9 * DAY, visits: 3, fed: 0 };
  const happy = r() < 0.3;
  for (const n of Object.keys(st.needs)) st.needs[n] = happy ? 100 : 25 + Math.floor(r() * 75);
  if (r() < 0.25) { st.needs.litter = 5; st.acc.fleas = 23 * HOUR + Math.floor(r() * 58) * MIN; }
  else if (r() < 0.15) st.ill = { kind: 'tummy', since: t - 4 * DAY + Math.floor(r() * 5 * 60) * MIN };
  const today = +new Date(t).toLocaleDateString('sv').replace(/-/g, '');
  if (r() < 0.6) for (let i = 0; i < 2; i++) { const crop = pick(['radish', 'carrot', 'tomato']); st.beds[i] = { crop, sown: t - 5 * DAY, days: E.CROPS[crop].days - 1, watered: today }; }
  if (r() < 0.2) st.traits.fear = 'storm';
  E.repair(st, t);
  if (r() < 0.7) p.K.openedNow();
  const what = r(), inGarden = r() < 0.4;
  if (inGarden) p.K.go('garden', 1);
  if (what < 0.15) p.K.forceVisit(pick(cats), 'wander', 2 + Math.floor(r() * 130));
  else if (what < 0.25) p.K.forceKittens(pick(['liza', 'ciperka', 'pacicka']), 'wander', 4, 3);
  else if (what < 0.33) p.K.forceKid(pick(['garden', 'house']), pick(['ribbon', 'call']));
  else if (what < 0.4) p.K.forceGuest(pick(['mourek', 'fousek']));
}

// ---------- is it true? (key → from her state now; null = only of its moment: true when it was made after the return) ----------
const nameOf = (p, id) => { const V = p.K.E.visitor(p.st(), id); return (V && V.name) || p.g.ctx.I18N.t('kocka.cat.' + id); };
const visiting = (st, a, p) => !!st.visit && st.visit.until > p.now() && nameOf(p, st.visit.id) === a.vname;
const kidHere = where => st => !!st.kid.visit && (!where || st.kid.visit.where === where);
const hearts = k => (st, a, p) => Object.keys(st.visitors).some(id => nameOf(p, id) === a.vname && Math.floor(st.visitors[id][k]) >= a.hearts.length);
const home = (st, a, p, h) => !h.out;
const ripe = (st, crop, p) => st.beds.some(b => b && b.crop === crop && b.days >= p.K.E.CROPS[crop].days);
const TRUE = {
  'kocka.ev.visitor': (st, a, p) => visiting(st, a, p) && p.now() - st.visit.since < 3 * MIN,   // "has come": just now
  'kocka.hint.visitGarden': visiting, 'kocka.ev.kitFirst': visiting,
  'kocka.ev.kittens': (st, a, p) => visiting(st, a, p) && !!st.visit.kits,
  'kocka.ev.heardVisitor': (st, a, p) => !!st.visit && st.visit.until > p.now(),
  'kocka.kid.arrive': (st, a, p) => kidHere('garden')(st) && p.now() - st.kid.visit.since < 3 * MIN, 'kocka.kid.bell': (st, a, p) => kidHere('house')(st) && p.now() - st.kid.visit.since < 3 * MIN,
  'kocka.kid.here': (st, a) => kidHere(a.where)(st), 'kocka.kid.heard': kidHere('garden'), 'kocka.kid.act': kidHere(),
  'kocka.kid.up': (st, a) => Math.floor(st.kid.friend) >= a.hearts.length,
  'kocka.ev.kitGrown': () => true, 'kocka.ev.visitorFriend': hearts('friend'), 'kocka.vis.pal': hearts('pal'),
  'kocka.vis.guestIn': st => !!st.guest, 'kocka.vis.guestSleep': st => !!st.guest && st.asleep, 'kocka.vis.guestOut': st => !st.guest,
  'kocka.ev.ill': (st, a) => !!st.ill && st.ill.kind === a.ill, 'kocka.ev.cured': st => !st.ill,
  'kocka.ev.thinner': st => st.weight < 3.6, 'kocka.ev.heavier': st => st.weight > 5,
  'kocka.ev.levelUp': (st, a, p) => a.level === p.g.ctx.I18N.t('kocka.level.' + st.lvl).toLowerCase(),
  'kocka.ev.birthday': (st, a, p) => { const b = new Date(st.born), d = new Date(p.now()); return b.getMonth() === d.getMonth() && b.getDate() === d.getDate(); },
  'kocka.ev.offended': (st, a, p, h) => h.offended, 'kocka.ev.gift': () => true, 'kocka.ev.present': () => true,
  // a found entry about a visit: with nobody there it only sends the player to an empty garden
  'kocka.ev.found': (st, a, p) => { const k = p.meant(a.text).key; return /kidFirst/.test(k) ? kidHere()(st) : /kittens|kitAlone/.test(k) ? !!st.visit : true; },
  'kocka.ev.gardenAlone': (st, a, p, h) => h.gardenAlone, 'kocka.ev.outFlap': (st, a, p, h) => h.out && h.walk, 'kocka.ev.outWalk': (st, a, p, h) => h.out && h.walk,
  'kocka.ev.backFlap': home, 'kocka.ev.backWalk': home, 'kocka.ev.backGarden': home,
  'kocka.ev.backRain': (st, a, p, h) => !h.out && p.K.E.weather(p.now(), st) === 'rain', 'kocka.ev.backCold': null,
  'kocka.ev.scared': (st, a, p, h) => h.scared, 'kocka.ev.climbStuck': (st, a, p, h) => h.tree, 'kocka.kid.hideTreeStuck': (st, a, p, h) => h.tree,
  'kocka.ev.ripe': (st, a, p) => a.crop.split(/,\s|\sa\s/).every(x => ['radish', 'carrot', 'tomato'].some(c => p.g.ctx.I18N.t('kocka.crop.' + c) === x && ripe(st, c, p))),
  'kocka.tip.rainDoor': (st, a, p, h) => (h.garden || h.gardenAlone) && p.K.E.weather(p.now(), st) === 'rain',   // where she stands now
  'kocka.staysHome': () => true,   // the answer to going to the garden below
  'kocka.catch.mouse': st => !!st.catch, 'kocka.catch.cricket': st => !!st.catch, 'kocka.hide.start': st => !!st.hide,
};
const MOMENT = /^kocka\.(ev\.(curious|climbDown|cured|lapLeave|socks|flea|wakesEarly)|kid\.leave|tip\.|tease\.|joint\.|vis\.|hide\.|catch\.|ate\.|drank\.|poured\.|leaves\.)/;

// ---------- one Koxa, one gap, one way of coming back ----------
function run(seed, gap, way) {
  const r = random(seed * 977 + 5), months = [0, 3, 5, 6, 7, 9, 11];
  const T0 = new Date(2026, months[seed % 7], 3 + Math.floor(r() * 24), 6 + Math.floor(r() * 16), Math.floor(r() * 60)).getTime();
  const out = { seed, gap, way, bad: [], lost: [], shown: [] }, storage = new Map();
  let p = open(storage, T0, seed), back = 0;
  p.note = () => {};
  live(p, r);
  const screen = way === 'screen' || r() < 0.2, before = 2000 + Math.floor(r() * 150000);
  if (screen) { p.frames(Math.min(before, 20000)); p.el('#screenHelp').hidden = false; }
  p.frames(screen ? 3000 : before);
  const S0 = JSON.parse(JSON.stringify(p.st())), left = p.now(), unread0 = p.K.state.G.unread, toName = p.K.E.kitsNew(p.st()).length;
  if (r() < 0.2) storage.set('games.kocka.treats', JSON.stringify({ n: 2, day: new Date(left + gap).toLocaleDateString('sv').split('-').map(Number).join('-'), taken: 0 }));

  // every text that appears from the return on
  const look = text => {
    const m = p.meant(text), st = p.st(), h = p.K.E.health(st);
    if (m.key.startsWith('kocka.why.')) return;
    const fresh = m.made > back + 1000, rule = TRUE[m.key];   // fresh: from something that happened after the return
    const ok = rule ? rule(st, m.params || {}, p, h) : rule === null || MOMENT.test(m.key) ? fresh : 'no rule';
    if (!out.shown.some(x => x.text === text)) out.shown.push({ key: m.key, text, fresh });
    if (ok !== true) out.bad.push({ key: m.key, text, why: ok === 'no rule' ? ok : m.key === 'kocka.ev.visitor' && visiting(st, m.params, p) ? 'long ago' : 'false' });
  };
  // what is played at the moment of the return
  const listen = () => {
    const s = p.K.I.sound, wrap = (o, k, name) => { const f = o && o[k]; if (typeof f === 'function') o[k] = (...a) => { p.sounds.push(name + a[0]); return f.apply(o, a); }; };
    wrap(s, 'say', ''); wrap(s, 'fx', 'fx '); wrap(s.other, 'say', 'other ');
  };
  const show = on => { p.hidden = !on; p.fire('document', 'visibilitychange'); };
  if (way === 'reload') {
    show(false); p.fire('window', 'pagehide');
    back = left + gap;
    p = open(storage, back, seed + 1000);
    const first = p.first; p.note = look; first.forEach(look);
  } else {
    listen();
    const step = way === 'screen' ? 30000 : gap > HOUR ? 5 * MIN : MIN;
    if (way !== 'asleep' && way !== 'screen') show(false);
    if (way === 'alive' || way === 'screen') while (p.now() + step < left + gap) { p.pass(step); p.timers(); }
    p.pass(left + gap - p.now());
    back = p.now(); p.sounds = [];
    let seen = ''; p.note = text => { seen = text; look(text); };
    if (way === 'early') { p.timers(); show(true); } else if (way === 'race') { p.hidden = false; p.timers(); show(true); }
    else if (way === 'screen' || way === 'asleep') p.el('#screenHelp').hidden = true; else show(true);
    p.timers();
    if (!p.toast.hide && p.toast.text && p.toast.text !== seen) look(p.toast.text);   // the one that was on the screen all the time
  }
  let played = p.sounds.slice();
  if (way === 'screen') { let done = false; p.frames(1000, () => { if (!done && p.now() - p.st().t < 2 * MIN) { done = true; played = p.sounds.slice(); } }); }   // the timer that notices the gap
  const S1 = JSON.parse(JSON.stringify(p.st())), h1 = p.K.E.health(p.st()), G = p.K.state.G;
  // the pictures and sounds of the gap
  const V = p.K.visitor;
  if (V && (V.leaving || !S1.visit || V.id !== S1.visit.id)) out.bad.push({ key: 'picture', text: 'a visitor who has left is still drawn', why: 'false' });
  if (p.K.state.K.place && p.K.state.K.place.p.visitWin && !S1.visit) out.bad.push({ key: 'picture', text: 'she watches a visitor who has left', why: 'false' });
  const old = played.filter(x => !['trill', 'greet', 'meow', 'double', 'demand', 'beg', 'long', 'plaintive'].includes(x) && !(x === 'fx shake' && h1.wet));
  if (old.length) out.bad.push({ key: 'sound', text: old.join(), why: 'false' });
  if (screen && way !== 'screen') { p.frames(4000); p.el('#screenHelp').hidden = true; }
  p.el('#modal').hidden = true;   // the "Koťátka!" dialog may have been open when the page was left
  p.frames(22000);
  const said = k => out.shown.some(x => k.includes(x.key)), told = out.shown.filter(x => !x.fresh);
  out.told = told.length;
  if (told.length > 2) out.bad.push({ key: 'more than two', text: told.map(x => x.text).join(' | '), why: 'false' });
  for (const k of ['kocka.ev.visitor', 'kocka.hint.visitGarden', 'kocka.kid.here']) if (out.shown.filter(x => x.key === k).length > 1) out.bad.push({ key: k, text: 'announced twice', why: 'false' });

  // lasting news: told, unless two others were more important
  const must = (what, is, keys) => { if (is && !said(keys) && told.length < 2) out.lost.push(what); };
  const soon = (v, min) => !!v && v.since > left && v.until - back > min * MIN;
  if (S1.ill && (!S0.ill || S0.ill.since !== S1.ill.since) && h1.ill && !said(['kocka.ev.ill'])) out.lost.push('ill');   // always
  must('level', S1.lvl > S0.lvl, ['kocka.ev.levelUp']);
  must('visitor', soon(S1.visit, 4), ['kocka.ev.visitor', 'kocka.hint.visitGarden', 'kocka.ev.kitFirst', 'kocka.ev.kittens', 'kocka.ev.found']);
  must('Anička', soon(S1.kid.visit, 4), ['kocka.kid.arrive', 'kocka.kid.bell', 'kocka.kid.here', 'kocka.ev.found']);
  must('ripe', S1.beds.some((b, i) => b && b.days >= p.K.E.CROPS[b.crop].days && S0.beds[i] && S0.beds[i].days < b.days), ['kocka.ev.ripe']);
  must('present', JSON.stringify(S1.presents) !== JSON.stringify(S0.presents), ['kocka.ev.present', 'kocka.ev.backWalk', 'kocka.ev.backFlap']);
  must('postcard', S1.postcards.length > S0.postcards.length, ['kocka.ev.backWalk', 'kocka.ev.backFlap', 'kocka.ev.backPostcard']);
  must('treats', S1.pamlsky > S0.pamlsky && storage.has('games.kocka.treats'), ['kocka.ev.gift']);
  must('alone in the garden', h1.gardenAlone && !S0.out, ['kocka.ev.gardenAlone']);
  must('catch', !!S1.catch && !S0.catch, ['kocka.catch.mouse', 'kocka.catch.cricket']);
  const found = Object.keys(S1.diary).length - Object.keys(S0.diary).length + S1.postcards.length - S0.postcards.length;
  if (G.unread < unread0 + found) out.lost.push('the mark of the Deníček');
  // the naming of kittens still waits
  if (toName && !p.K.E.kitsNew(p.st()).length) out.lost.push('kittens to name');
  // the player goes to look: the one the message named is really there
  const st = p.st();
  if (said(['kocka.ev.visitor', 'kocka.hint.visitGarden', 'kocka.ev.kitFirst']) && st.visit && st.visit.until - p.now() > 5000 && p.el('#modal').hidden !== false) {
    const id = st.visit.id; p.K.go('garden', 1); p.frames(200);
    const m = p.K.visitor;
    if (p.st().visit && (!m || m.id !== id || m.leaving)) out.bad.push({ key: 'picture', text: 'the visitor is not in the garden', why: 'false' });
    out.looked = true;
  }
  // the guest of the opening (SPEC §8d) still comes while the player watches, and is announced as it comes
  if (way === 'reload' && gap >= 3 * HOUR && !st.visit && !st.kid.visit && st.due && st.due.who !== 'kid') {
    const from = out.shown.length; p.K.go('living', -1);
    p.frames(st.due.at - p.now() + 35000);
    if (p.st().visit) { out.opened = true; if (!out.shown.slice(from).some(x => ['kocka.ev.visitor', 'kocka.ev.kitFirst', 'kocka.ev.kittens', 'kocka.ev.found'].includes(x.key))) out.lost.push('the guest who came after the opening'); }
  }
  return out;
}

// ---------- all of them, in parallel processes ----------
const CASES = [];
for (const gap of GAPS) for (const way of WAYS) if (way !== 'screen' || gap <= 3 * HOUR) for (let s = 0; s < (gap > 30 * HOUR ? Math.ceil(SEEDS / 4) : SEEDS); s++) CASES.push([s + 1, gap, way]);
const only = opt('--case');   // seed,hours,way
const label = o => `Koxa ${o.seed}, ${o.gap >= HOUR ? o.gap / HOUR + ' h' : o.gap / MIN + ' min'}, ${o.way}`;
if (only) {
  const [s, hours, way] = only.split(',');
  console.log(JSON.stringify(run(+s, hours * HOUR, way), null, 1));
} else if (args.includes('--shard')) {
  const [k, n] = opt('--shard').split('/').map(Number);
  CASES.forEach((c, i) => {
    if (i % n !== k) return;
    let o;
    try { o = run(...c); } catch (e) { o = { seed: c[0], gap: c[1], way: c[2], bad: [{ key: 'crash', text: String(e && e.stack).split('\n').slice(0, 3).join(' '), why: 'false' }], lost: [], shown: [] }; }
    console.log(JSON.stringify(o));
  });
} else {
  const n = Math.max(2, Math.min(12, os.cpus().length - 2)), t0 = Date.now();
  Promise.all(Array.from({ length: n }, (_, k) => new Promise(res => {
    const c = spawn(process.execPath, [__filename, ...args, '--shard', `${k}/${n}`]); let o = '', e = '';
    c.stdout.on('data', d => o += d); c.stderr.on('data', d => e += d);
    c.on('close', code => res({ code, e, L: o.split('\n').filter(Boolean).map(x => JSON.parse(x)) }));
  }))).then(R => {
    const L = R.flatMap(x => x.L), fails = [], count = {}, keys = {};
    for (const x of R) if (x.code) fails.push(`a process failed: ${x.e.slice(0, 400)}`);
    if (L.length !== CASES.length) fails.push(`${L.length} of ${CASES.length} cases ran`);
    const add = (o, k) => { o[k] = (o[k] || 0) + 1; };
    for (const o of L) {
      for (const b of o.bad) { add(count, b.key); fails.push(`${label(o)}: ${b.why === 'false' ? 'untrue' : b.why}: ${b.key}: ${b.text}`); }
      for (const x of o.lost) { add(count, 'lost: ' + x); fails.push(`${label(o)}: lost: ${x}`); }
      for (const x of o.shown) add(keys, x.key + (x.fresh ? ' (fresh)' : ''));
    }
    for (const f of fails.slice(0, VERBOSE ? 1e9 : 25)) console.log('  FAIL  ' + f);
    if (fails.length > 25 && !VERBOSE) console.log(`  and ${fails.length - 25} more (--verbose)`);
    if (VERBOSE) { console.log('shown:', keys); console.log('wrong:', count); }
    const guest = o => o.bad.some(b => /^kocka\.(ev\.(visitor|kitFirst|kittens)|kid\.)/.test(b.key) && b.why === 'false');
    console.log(`${L.length} returns (${((Date.now() - t0) / 1000).toFixed(0)} s): ${L.filter(o => o.bad.some(b => b.key.startsWith('kocka.'))).length} with an untrue message (${L.filter(guest).length} about a visit that is over), ` +
      `${L.filter(o => o.told > 2).length} with more than two messages, ${L.filter(o => o.lost.length).length} that lost news; the visitor a message named was found in the garden ${L.filter(o => o.looked).length}×, guests seen coming after the opening ${L.filter(o => o.opened).length}×`);
    console.log(fails.length ? `\n${fails.length} FAILED` : 'Kočka return: all passed');
    process.exit(fails.length ? 1 : 0);
  });
}
