#!/usr/bin/env node
// When Kočka shows a message (tools/kocka-dev/SPEC.md §11a): runs the page's own message, event and save functions with
// a fake clock and counts what appears on the screen. Node's built-in modules only.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../games/kocka/index.html'), 'utf8');

function block(start, end) {
  const a = src.indexOf(start), b = src.indexOf(end, a);
  assert(a >= 0 && b > a, `missing block ${start}`);
  return src.slice(a, b);
}
function functionSource(name) {
  const match = src.match(new RegExp(`\\nfunction ${name}\\([^\\n]*\\) \\{[^\\n]*\\n[\\s\\S]*?\\n\\}`));
  assert(match, `missing ${name}`);
  return match[0];
}
const code = [
  block('/* ---------- Save ownership ---------- */', '/* ---------- Save ownership end ---------- */'),
  block('function save(ahead, restart)', '// Her needs go on'),
  block('/* ---------- Messages (SPEC §11a) ---------- */', '/* ---------- Messages end ---------- */'),
  ...['handle', 'visitorEvent', 'gentleTip', 'playShow', 'teaseEvent', 'swatShow', 'pesterShow', 'toWindow', 'kidWindow', 'kidWhat', 'kidEvent',
    'leafShow', 'sitDown', 'startGame', 'gameInput', 'startTrain', 'strokeVisitorBy', 'doAct', 'restartLife'].map(functionSource),
  `function start() { ${block('const saved = load();', '// the place looked at and hers')} G.view = G.her = 'living'; }`,
].join('\n');
const engine = new Function(`${block('/* ---------- Life engine ---------- */', '/* ---------- Life engine end ---------- */')}; return KockaEngine();`)();

// Everything the tested functions touch but the messages do not depend on (drawing, sounds): a value that can be called,
// read and written in any way.
const any = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : any,
  set: () => true, apply: () => any,
});
const NOON = new Date(2026, 5, 10, 12).getTime();
const DAY = 86400000;

// one opened page; pages with the same store share the save, like a reload
function page(store = new Map(), at = NOON) {
  const log = [], timers = [];
  let t = 1000, id = 0;
  const env = {
    console, any, log, screenOpen: false, hisses: 0,
    now: () => at + t, perf: () => t,
    setTimeout: (fn, ms = 0) => { timers.push({ id: ++id, at: t + ms, fn }); return id; },
    setInterval: (fn, ms) => { timers.push({ id: ++id, at: t + ms, fn, every: ms }); return id; },
    clearTimeout: x => { const i = timers.findIndex(n => n.id === x); if (i >= 0) timers.splice(i, 1); },
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    sessionStorage: { setItem() {} }, location: { reload() {} }, document: { hidden: false },
    KEY: 'games.kocka.state', BADGE: 'badge', MOOD: 'mood', RESTARTED: 'restarted', DEFAULTS: { name: 'Koxa' }, S: null, G: null,
    seed: () => 7, normalize() {}, forecast: () => [], stToSave: () => env.G.st, takeTreats() {}, nothingOpen: () => !env.screenOpen,
    $: s => s === '#toast' ? { classList: any, set textContent(x) { log.push(x); } } : any,
    I18N: { lang: 'cs', t: (key, p) => key.replace('kocka.', '') + (p && p.what ? ':' + p.what : '') },
    E: engine, I: { sound: { other: { say(x) { if (x === 'hiss') env.hisses++; }, meow() {}, purr() {} }, fx() {}, meow() {} } },
    K: { act: null, place: null }, MODE: { game: null, train: null }, VZ: { m: null, kids: [], feather: null }, GZ: {}, KZ: {}, PB: {}, CT: {}, LV: {},
    drag: null, laser: { on: false }, gest: null, EVLOG: [], tipAt: {}, fleeTo: {}, spotEls: { litter: { dataset: { k: 'litterDirty' } } },
    nm: () => 'Koxa', acc: x => x, vAcc: v => v.name, listOf: x => x.join(), VIS: x => ({ id: x, name: x, fem: true }), VNAME: x => ({ id: x, name: x, fem: true }),
    REGION_LOC: { head: 'head', chin: 'chin' }, moverOf: () => null, visMovers: () => [], refusalText: ev => 'no ' + ev.reason,
    JOINT_TEXT: { greet: () => 'joint.greet', standoff: () => 'joint.standoff' }, places: () => ['kitchen', 'living', 'hall', 'garden'],
    spot: (room, what) => ({ bowl: 'kitchen', litter: 'hall', window: 'living', leaves: 'garden' }[what] === room ? { x: 100, y: 500 } : null), placeOf: () => null,
    kidInfo: () => ({ here: true, where: 'garden' }), kidShown: () => true, kidRoom: x => x,
    GAME_INFO: { mouse: { place: 'house', text: 'kocka.mg.mouse.text' }, fishing: { place: 'garden', text: 'kocka.mg.fishing.text' } },
    where: () => ({ inScene: true, r: { x: 1, y: 1 } }), teaseRefusal: () => '', actHere() { env.K.act = { p: {} }; },
  };
  const scope = new Proxy(env, { has: (_, k) => typeof k === 'string', get: (o, k) => k in o ? o[k] : k === Symbol.unscopables ? undefined : k in globalThis ? globalThis[k] : any });
  const api = new Function('scope', `with (scope) { ${code}
    return { start, handle, toast, notify, tip, hideToast, parkToast, overGap, validSeen, save, restartLife, sitDown, startGame, startTrain, gameInput, strokeVisitorBy, waiting: () => queue.length }; }`)(scope);
  api.start(); env.G.st.t = env.now();   // caught up, as the page does at its start
  const run = ms => {   // the clock goes on, due timers run in order
    for (const end = t + ms; ;) {
      timers.sort((a, b) => a.at - b.at);
      const n = timers[0];
      t = n && n.at <= end ? n.at : end;
      env.G.st.t = env.now();   // as the tick does
      if (!n || n.at > end) return;
      if (n.every) n.at += n.every; else timers.shift();
      n.fn();
    }
  };
  // what a step showed, with everything it left waiting; a kept one that comes back counts once
  const shows = fn => { const from = log.length; fn(); run(20000); return new Set(log.slice(from)).size; };
  return Object.assign(api, { env, log, run, shows, store, get G() { return env.G; }, get t() { return t; } });
}

// ---------- the memory: ever, day, gap; it survives a reload; a new life forgets ----------
{
  const p = page();
  const say = (q = p) => [q.shows(() => q.tip('e', 'ever', 'ever')), q.shows(() => q.tip('d', 'day', 'day'))];
  assert.deepEqual(say(), [1, 1]);
  assert.deepEqual(say(), [0, 0], 'the same day: nothing again');
  assert.deepEqual(say(page(p.store)), [0, 0], 'after a reload the same day');
  const next = page(p.store, NOON + DAY);
  assert.deepEqual(say(next), [0, 1], 'the next day only the daily one');
  assert.deepEqual(say(next), [0, 0]);
  next.restartLife();
  assert.deepEqual(next.G.seen, {});
  assert.deepEqual(say(page(p.store, NOON + DAY)), [1, 1], 'a new life starts with an empty memory');

  // the day is the local calendar day, not 24 hours
  const late = page(new Map(), new Date(2026, 5, 10, 23, 58).getTime());
  assert.equal(late.shows(() => late.tip('d', 'day', 'day')), 1);
  late.run(3 * 60000);
  assert.equal(late.shows(() => late.tip('d', 'day', 'day')), 1, 'after midnight');

  const g = page();
  g.tip('gap', 'gap', 20000); g.run(19000); g.tip('gap', 'gap', 20000);
  assert.equal(g.log.length, 1); g.run(1100); g.tip('gap', 'gap', 20000); assert.equal(g.log.length, 2);

  // a save made elsewhere wins: the memory never overwrites another tab's game
  const a = page(), b = page(a.store), theirs = (b.save(), a.store.get('games.kocka.state'));
  a.tip('e', 'ever', 'ever');
  assert.equal(a.store.get('games.kocka.state'), theirs);
}

// ---------- garbage in the save; old saves; the size limit ----------
{
  const p = page(); p.save();
  const saved = JSON.parse(p.store.get('games.kocka.state'));
  const many = Object.fromEntries(Array.from({ length: 300 }, (_, i) => ['k' + i, 0]));
  for (const seen of [undefined, null, 5, 'x', [1], { a: 'x' }, { a: 1.5 }, { a: null }, { a: -1 }, { a: {} }, { 'a b': 0 }, { ['x'.repeat(50)]: 0 }, many]) {
    const q = page(new Map([['games.kocka.state', JSON.stringify(Object.assign({}, saved, { seen }))]]));
    assert.deepEqual(q.G.seen, {}, `seen ${JSON.stringify(seen)}`.slice(0, 60));
    assert.equal(q.shows(() => q.tip('e', 'ever', 'ever')), 1);
  }
  for (let i = 0; i < 450; i++) { p.tip('k' + i, 'm' + i, 'ever'); p.run(1100); }
  assert(Object.keys(p.G.seen).length <= 200);
  assert.deepEqual(page(p.store).G.seen, p.G.seen, 'a full memory is still loaded');
  p.tip('today', 'x', 'day'); p.run(DAY); p.tip('tomorrow', 'y', 'day');
  assert(!('today' in p.G.seen) && 'tomorrow' in p.G.seen, 'older days are dropped');
}

// ---------- kept notifications, duplicates, not shown = not used up ----------
{
  const p = page();
  p.notify('kept', 4000, true); p.run(500); p.toast('answer', 1000);
  assert.deepEqual(p.log, ['kept', 'answer']);
  p.toast('answer 2', 1000); p.run(20000);
  assert.deepEqual(p.log, ['kept', 'answer', 'answer 2', 'kept'], 'the kept one comes back, once');

  const q = page();
  q.notify('kept', 4000, true); q.tip('e', 'ever', 'ever'); q.tip('gap', 'gap', 60000);
  assert.deepEqual(q.log, ['kept']); assert.deepEqual(q.G.seen, {});
  q.run(5000);
  assert.equal(q.shows(() => q.tip('e', 'ever', 'ever')), 1, 'not used up under the kept one');
  assert.equal(q.shows(() => q.tip('gap', 'gap', 60000)), 1);
  q.env.screenOpen = true; q.tip('s', 'screen', 'ever'); q.env.screenOpen = false;
  assert.equal(q.shows(() => q.tip('s', 'screen', 'ever')), 1, 'not used up under an open screen');
  q.tip('one', 'one', 'ever'); q.tip('two', 'two', 'ever');
  assert(!('two' in q.G.seen), 'two one-time messages of one moment: the second one waits for next time');

  const d = page();
  d.notify('a', 2000); d.notify('a', 2000); d.notify('b', 2000); d.notify('b', 2000); d.notify('a', 2000);
  d.run(20000);
  assert.deepEqual(d.log, ['a', 'b'], 'a text on screen or waiting is not queued again');
  for (let i = 0; i < 9; i++) d.notify('q' + i, 500, true);
  assert.equal(d.waiting(), 6);

  // jealousy: the player goes on stroking, so other toasts come before and right after it
  const j = page(); j.G.st.jealous = { since: 0, id: 'mourek' };
  j.toast('before'); j.handle([{ type: 'jealous', id: 'mourek' }]); j.toast('after'); j.run(20000);
  assert.deepEqual(j.log, ['before', 'after', 'vis.jealous'], 'it waits for the toasts');
  const k = page(); k.G.st.jealous = j.G.st.jealous;
  k.handle([{ type: 'jealous', id: 'mourek' }]); k.run(300); k.toast('another'); k.run(20000);
  assert.deepEqual(k.log, ['vis.jealous', 'another', 'vis.jealous'], 'it comes back after a toast');
  const m = page(); m.G.st.jealous = j.G.st.jealous;
  m.toast('before'); m.handle([{ type: 'jealous', id: 'mourek' }]); m.G.st.jealous = null; m.run(20000);
  assert.deepEqual(m.log, ['before'], 'she was stroked meanwhile: no longer true, skipped without a word');
  assert.deepEqual(m.G.seen, {}, 'and not used up');
}

// ---------- the page is hidden, and a state from before a gap ----------
{
  const p = page();
  p.notify('kept', 4000, true); p.run(500); p.parkToast(); p.env.document.hidden = true;
  p.toast('nobody sees it'); p.notify('later', 2000, true); p.run(30000);
  assert.deepEqual(p.log, ['kept'], 'nothing is said to a hidden page');
  p.env.document.hidden = false; p.run(20000);
  assert.deepEqual(p.log, ['kept', 'kept', 'later'], 'back in a moment: both are said');

  const q = page();
  q.notify('of a moment', 2000, true); q.notify('waits', 2000, true); q.env.screenOpen = true; q.run(3 * 60000); q.env.screenOpen = false; q.run(20000);
  assert.deepEqual(q.log, ['of a moment'], 'what was only of its moment does not wait for minutes');

  const o = page();
  o.G.st.t -= 3 * 3600000;   // hours have passed and no tick yet
  o.notify('old', 2000, true); o.tip('e', 'ever', 'ever'); assert.deepEqual([o.log, o.G.seen], [[], {}]);

  // the gap: at most two, the most important first, only what is true now
  const g = page(), st = g.G.st;
  st.ill = { kind: 'cold', since: 0 }; st.lvl = 1;
  g.overGap(() => g.handle([{ type: 'visitor', id: 'mourek' }, { type: 'visitorLeave', id: 'mourek', reason: 'time' }, { type: 'gift', n: 1 }, { type: 'levelUp', level: 1 }, { type: 'curious', what: 'storm' }, { type: 'ill', kind: 'cold' }]));
  g.run(20000);
  assert.deepEqual(g.log, ['ev.ill', 'ev.levelUp']);
}

// ---------- a refusal while something is dragged ----------
{
  const p = page();
  const no = reason => p.handle([{ type: 'refused', reason }]);
  p.env.drag = { item: 'feather' };
  for (let i = 0; i < 60; i++) { no('tired'); p.run(1000); }
  assert(p.log.length >= 7 && p.log.length <= 8, `every 8 s: ${p.log.length} in a minute`);
  no('other'); assert.equal(p.log[p.log.length - 1], 'no other', 'another reason at once');
  p.env.drag = null;
  const n = p.log.length;
  for (let i = 0; i < 3; i++) p.handle([{ type: i % 2 ? 'refused' : 'ignore', reason: 'tired' }]);
  assert.equal(p.log.length, n + 3, 'every tap and drop is answered');
}

// ---------- every event: how often it speaks ([three times one day, three times the next day]) ----------
{
  const NEVER = [0, 0], EVER = [1, 0], DAILY = [1, 1], ALWAYS = [3, 3];
  const table = [
    [NEVER, { type: 'visitorPurr', id: 'mourek' }], [NEVER, { type: 'visitorPurr', id: 'mourek', region: 'back', liked: false }],
    [NEVER, { type: 'visitorTreat', id: 'mourek' }], [NEVER, { type: 'visitorPlay', id: 'mourek', koxa: true, caught: 'koxa' }], [NEVER, { type: 'jealousOk', id: 'mourek' }],
    [NEVER, { type: 'visitorLeave', id: 'mourek', reason: 'time' }], [NEVER, { type: 'visitAct', id: 'mourek', kind: 'wander', with: null }],
    [NEVER, { type: 'cross', until: 0 }], [NEVER, { type: 'crossEnd' }], [NEVER, { type: 'lapLeave', reason: 'annoyed' }], [NEVER, { type: 'sown', bed: 0, crop: 'carrot' }],
    [NEVER, { type: 'wet' }], [NEVER, { type: 'kidAct', kind: 'leave' }], [NEVER, { type: 'kidPlay', koxa: true }], [NEVER, { type: 'perform', trick: 'sedni', shown: true, ok: true }],
    [NEVER, { type: 'poured', food: 'none', comes: 'run' }], [NEVER, { type: 'clean' }, { view: 'hall' }],
    [EVER, { type: 'visitorPurr', id: 'mourek', region: 'head', liked: true }], [EVER, { type: 'jealous', id: 'mourek' }, { st: { jealous: { since: 0, id: 'mourek' } } }], [EVER, { type: 'guestSleep', id: 'mourek' }, { st: { guest: { id: 'mourek' }, asleep: true } }],
    [EVER, { type: 'visitAct', id: 'mourek', kind: 'greet', with: 'koxa' }], [EVER, { type: 'visitorNoticed', id: 'mourek' }, { view: 'living' }], [EVER, { type: 'kidNoticed' }, { view: 'living' }],
    [EVER, { type: 'flop' }], [EVER, { type: 'poured', food: 'FAV', comes: 'run' }], [EVER, { type: 'dishFilled', tap: true }], [EVER, { type: 'harvested', crop: 'carrot' }],
    [EVER, { type: 'harvested', crop: 'catnip' }], [EVER, { type: 'catnip' }], [EVER, { type: 'leafJump' }], [EVER, { type: 'leafJump', self: true }], [EVER, { type: 'kidAct', kind: 'carry' }],
    [EVER, { type: 'kidAct', kind: 'carry', out: 'wriggle' }],
    ...['against', 'fast', 'region'].map(why => [DAILY, { type: 'visitorDislike', id: 'mourek', region: 'belly', why }]),
    [DAILY, { type: 'visitorHiss', id: 'rambo', region: 'belly' }], [DAILY, { type: 'jealousEnd', id: 'mourek' }], [DAILY, { type: 'earsBack', rough: true }], [DAILY, { type: 'earsBack', rough: false }],
    ...['bite', 'loveBite', 'trap', 'splash', 'reconcile', 'turnBack', 'flea', 'snowPaws'].map(type => [DAILY, { type }]),
    [DAILY, { type: 'blowUp', why: 'fast' }], [DAILY, { type: 'blowUp', why: 'eat' }], [DAILY, { type: 'swat', why: 'boop' }], [DAILY, { type: 'pester', level: 'playful' }],
    [DAILY, { type: 'poured', food: 'none' }], [DAILY, { type: 'ate', left: true }], [DAILY, { type: 'quirk', id: 'socks' }], [DAILY, { type: 'garden', weather: 'rain' }], [DAILY, { type: 'photo', n: 1 }],
    [DAILY, { type: 'clean' }, { view: 'garden' }],
    [ALWAYS, { type: 'refused', reason: 'tired' }], [ALWAYS, { type: 'visitorFed', id: 'mourek' }], [ALWAYS, { type: 'visitorLeave', id: 'liza', reason: 'shy' }], [ALWAYS, { type: 'woken' }],
    [ALWAYS, { type: 'pester', level: 'huffy' }], [ALWAYS, { type: 'kidPlay', koxa: false, why: 'asleep' }], [ALWAYS, { type: 'ill', kind: 'cold' }, { health: { ill: 'cold' } }], [NEVER, { type: 'ill', kind: 'cold' }], [ALWAYS, { type: 'levelUp', level: 1 }, { st: { lvl: 1 } }],
    [ALWAYS, { type: 'watered' }], [ALWAYS, { type: 'swat', why: 'pat' }], [ALWAYS, { type: 'callSlow', at: 0 }], [ALWAYS, { type: 'perform', shown: true, ok: false }],
  ];
  for (const [want, ev, { view = 'garden', health = {}, st = {} } = {}] of table) {
    const store = new Map(), got = [];
    for (const at of [NOON, NOON + DAY]) {
      const p = page(store, at), h = Object.assign({}, health);
      p.env.E = Object.assign(Object.create(engine), { health: () => h, wants: () => null, mood: () => 'calm', advance: st => ({ st, events: [] }) });
      p.G.view = p.G.her = view; p.G.st.needs.food = 100; Object.assign(p.G.st, st);
      if (ev.type === 'visitorNoticed') { p.G.st.visit = { id: ev.id }; h.visitNoticed = true; }
      const e = Object.assign({}, ev, ev.food === 'FAV' ? { food: p.G.st.traits.favFood } : {});
      let n = 0;
      for (let i = 0; i < 3; i++) { n += p.shows(() => p.handle([e])); p.run(5000); }
      if (ev.type === 'visitorHiss') assert.equal(p.env.hisses, 3, 'the hiss itself is never left out');
      p.save(); got.push(n);
    }
    assert.deepEqual(got, want, JSON.stringify(ev));
  }
  // what she does not like is told for every cat and reason; a gentle cat has one text for two reasons
  const p = page();
  p.G.view = 'garden';
  const dislike = (id, why) => p.shows(() => p.handle([{ type: 'visitorDislike', id, why }]));
  assert.deepEqual([dislike('mourek', 'fast'), dislike('bivoj', 'fast'), dislike('mourek', 'against'), dislike('liza', 'fast'), dislike('liza', 'region')], [1, 1, 1, 1, 0]);
}

// ---------- sitting down, minigames, training ----------
{
  const p = page();
  p.env.E = Object.assign(Object.create(engine), { health: () => ({}) });
  assert.equal(p.shows(() => p.sitDown('chair')), 0);
  assert.deepEqual([p.shows(() => p.startGame('mouse')), p.shows(() => p.startGame('mouse')), p.shows(() => p.startGame('fishing'))], [1, 0, 1]);
  assert.equal(p.shows(() => p.startTrain('sedni')), 0);
  const early = () => p.shows(() => { p.env.MODE.game = { id: 'fishing', t0: 0, state: 'wait' }; p.gameInput({ type: 'pdown' }); });
  assert.deepEqual([early(), early()], [1, 0]);
}

// ---------- the user's example: a minute of stroking a neighbour's cat back and forth, through the real engine ----------
{
  const store = new Map();
  const look = p => { p.G.view = 'garden'; p.env.moverOf = () => ({}); };   // the visitor is on the screen
  const visit = p => {
    look(p);
    p.G.st.visit = { id: 'mourek', since: p.env.now(), until: p.env.now() + 60 * 60000, gain: 0 };
    engine.repair(p.G.st);
  };
  const minute = p => {
    const n = p.log.length, seen = new Set();
    for (let i = 0; i < 200; i++) {
      p.strokeVisitorBy({ id: 'mourek', region: 'head' }, i % 2 === 0, i % 7 === 6 ? 2500 : 300);
      for (const e of p.env.EVLOG.slice(-3)) seen.add(e.type + (e.why || ''));
      p.run(300);
    }
    for (const e of ['visitorPurr', 'visitorDislikeagainst', 'visitorDislikefast']) assert(seen.has(e), `the engine sent ${e}`);
    return p.log.slice(n).filter(x => x !== 'ev.visitorFriend').length;   // a new heart of friendship is news, not a repeated tip
  };
  const p = page(store); visit(p);
  const first = minute(p);
  assert(first >= 1 && first <= 3, `the first minute: ${first} messages (${p.log.join(', ')})`);
  assert.equal(minute(p), 0, 'the second minute');
  // neither a walk through the rooms, nor many more strokes, nor a reload brings them back
  for (const view of ['hall', 'garden', 'living', 'garden']) { p.G.view = view; p.run(1000); }
  for (let i = 0; i < 8; i++) assert.equal(minute(p), 0, `minute ${i + 3}`);
  p.save();
  const again = page(store, p.env.now() + 60000); look(again);   // the visit goes on
  assert.equal(minute(again), 0, 'after a reload');
}
{
  // a one-time message that waits is not used up: not by a gap, nor by closing the game before its turn
  const jealousy = { type: 'jealous', id: 'mourek' }, count = p => p.log.filter(x => x === 'vis.jealous').length;
  const a = page(); a.G.st.jealous = { since: 0, id: 'mourek' };
  a.toast('before'); a.handle([jealousy]);
  assert(!('jealous' in a.G.seen), 'waiting: not said yet');
  a.overGap(() => {}); a.run(20000);
  assert(count(a) === 0 && !('jealous' in a.G.seen), 'dropped by a gap: not used up');
  a.handle([jealousy]); a.run(20000);
  assert(count(a) === 1 && a.G.seen.jealous === 0, 'said at the next jealousy');
  a.handle([jealousy]); a.run(20000);
  assert.equal(count(a), 1, 'and then never again');
  const b = page(); b.G.st.jealous = { since: 0, id: 'mourek' };
  b.handle([jealousy]); b.run(300); b.parkToast(); b.overGap(() => {});
  assert(!('jealous' in b.G.seen), 'on the screen for a moment only: not used up');
  // read almost to its end, covered by an answer to a tap and no longer true when its turn comes: said, never again
  const d = page();
  for (let i = 0; i < 4; i++) {
    d.G.st.jealous = { since: 0, id: 'mourek' }; d.handle([jealousy]); d.run(3000);
    d.toast('answer'); d.G.st.jealous = null; d.run(20000);
  }
  assert(count(d) === 1 && d.G.seen.jealous === 0, 'read almost to its end: said once');
  const store = new Map(), c = page(store); c.G.st.jealous = { since: 0, id: 'mourek' };
  c.toast('before'); c.handle([jealousy]); c.save();
  assert(!('jealous' in page(store).G.seen), 'the game closed before its turn: not used up');
}
console.log('Kočka messages: passed');
