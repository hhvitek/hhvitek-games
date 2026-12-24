#!/usr/bin/env node
// Tests the Kočka life engine (tools/kocka-dev/src/engine.js, copied into games/kocka/index.html by assemble.js) in Node:
//   node tools/kocka-test.js            all tests
//   node tools/kocka-test.js --file X   test the engine in another file (an .html with the "Life engine" block, or a .js)
// Only Node's built-in modules. Exit code 1 when a test fails.
'use strict';
process.env.TZ = 'Europe/Prague';               // day phases are local time; set before any Date is used
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const file = opt('--file', path.join(__dirname, 'kocka-dev', 'src', 'engine.js'));
let src = fs.readFileSync(file, 'utf8');
if (/\.html?$/i.test(file)) {
  const m = src.match(/\/\* -{10} Life engine -{10} \*\/([\s\S]*?)\/\* -{10} Life engine end -{10} \*\//);
  if (!m) { console.error('No "Life engine" block in ' + file); process.exit(1); }
  src = m[1];
}
if (/Date\.now\(|Math\.random\(|document\.|window\.|localStorage/.test(src)) { console.error('The engine must be pure (no Date.now, Math.random, DOM)'); process.exit(1); }
if (src.includes('</script')) { console.error('The engine contains "</script"'); process.exit(1); }
const Factory = new Function(src + '\nreturn KockaEngine;')();
const E = Factory();

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + msg); } };
const section = name => console.log(name);
const H = 3600000, D = 24 * H, MIN = 60000;
const at = (y, m, d, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();   // local time, month 1-based
const clone = o => JSON.parse(JSON.stringify(o));
const L1 = E.LEVELS[1].min, L2 = E.LEVELS[2].min;   // the bond of Známá and Kamarádka
// walks (letOut) need bond level Kamarádka; the bond itself is reached by care (tested in 'Care only' and 'The pace of the friendship')
const friend = st => { st.bond = Math.max(st.bond, L2); st.lvl = Math.max(st.lvl, 2); return st; };
// the bowl (2026-11-17): a pour fills the bowl and she eats it within about a minute. feedUp pours while she is under
// `upTo` and the bowl is empty, waiting 2 min after each pour (asleep or away she eats later), and returns the time
function feedUp(st, t, kind = 'kibble', upTo = 70) {
  for (let i = 0; i < 4 && st.needs.food < upTo; i++) {
    if (E.act(st, 'feed', kind, Math.max(t, st.t)).events.some(e => e.type === 'refused')) break;
    E.advance(st, st.t + 2 * MIN);
  }
  return Math.max(t, st.t);
}
// pours and lets her eat it at once (2 min later)
function feedNow(st, kind, t) { const r = E.act(st, 'feed', kind, t); const a = E.advance(st, st.t + 2 * MIN); return r.events.concat(a.events); }
const MOODS = ['happy', 'calm', 'grumpy', 'sad'];
const WANTS = [null, 'food', 'water', 'fun', 'love', 'litter', 'coat'];

// every number finite, needs/weight/bond in range, canonical (repair changes nothing), no death or loss
function invariants(st, where) {
  const bad = [];
  (function walk(o, p) {
    if (typeof o === 'number' && !Number.isFinite(o)) bad.push(p);
    else if (o === undefined) bad.push(p + ' undefined');
    else if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k], p + '.' + k);
  })(st, 'st');
  if (bad.length) return ok(false, `${where}: not finite ${bad.join(', ')}`);
  for (const k of Object.keys(st.needs)) if (!(st.needs[k] >= 0 && st.needs[k] <= 100)) return ok(false, `${where}: need ${k} = ${st.needs[k]}`);
  if (!(st.weight >= 3.0 && st.weight <= 5.6)) return ok(false, `${where}: weight ${st.weight}`);
  if (!(st.bond >= 0 && st.bond <= 1000 && st.bond >= E.LEVELS[st.lvl].min)) return ok(false, `${where}: bond ${st.bond} lvl ${st.lvl}`);
  if (!(Number.isInteger(st.pamlsky) && st.pamlsky >= 0)) return ok(false, `${where}: pamlsky ${st.pamlsky}`);
  if (!MOODS.includes(E.mood(st))) return ok(false, `${where}: mood ${E.mood(st)}`);
  if (!WANTS.includes(E.wants(st))) return ok(false, `${where}: wants ${E.wants(st)}`);
  const mv = E.moodValue(st); if (!(mv >= -100 && mv <= 100)) return ok(false, `${where}: moodValue ${mv}`);
  const j = JSON.stringify(st);
  if (/"(dead|died|lost|gone|death)"/i.test(j)) return ok(false, `${where}: a death/loss field`);
  const c = clone(st); E.repair(c);
  if (JSON.stringify(c) !== j) return ok(false, `${where}: repair changed a valid state\n    ${j}\n    ${JSON.stringify(c)}`);
  ok(true);
}

// a random player: actions with valid and garbage arguments at random times
function randomRun(seed, days) {
  let x = seed >>> 0;
  const r = () => { x = (Math.imul(x ^ (x >>> 15), 0x2C1B3C6D) + 0x6D2B79F5) >>> 0; x ^= x >>> 12; return (x >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(r() * a.length)];
  const t0 = at(2026, 1 + Math.floor(r() * 12), 1 + Math.floor(r() * 28), Math.floor(r() * 24));
  const st = E.create(seed, t0, 'Koxa');
  // neighbour cats she already knows (Koxa's own hearts: a friend, a hissing Bivoj) and the visitors' bowl: more visits, joint acts
  st.visitors = { sedivka: { friend: 5, pal: 3.5, met: t0, visits: 2, fed: 0 }, bivoj: { friend: 4, pal: 0, met: t0, visits: 1, fed: 0 }, ciperka: { friend: 0, pal: 1, met: 0, visits: 1, fed: 0 } };
  st.owned.visitorBowl = true; st.furniture.visitorBowl = { room: 'garden', x: 0.5, y: 0.8 };
  for (const id of Object.keys(E.CLOTHES)) st.owned[id] = true;
  let t = t0, events = [];
  const ARGS = {
    feed: () => pick(['kibble', 'pouch', 'chicken', 'tuna', null, 'stone', 42]),
    stroke: () => pick([null, { region: pick(Object.keys(E.REGIONS).concat('nose')), along: pick([true, false, 'sideways', 'x']), speed: pick([50, 300, 1200, 'good', NaN]) }]),
    scratch: () => ({ region: pick(Object.keys(E.REGIONS)), seconds: pick([1, 2, 0.5, -3, 99, NaN]) }),
    play: () => pick(Object.keys(E.TOYS).concat('stone', null)),
    vetCure: () => ({ won: r() < 0.5 }),
    putDown: () => pick(['window', 'bed', null, 'x'.repeat(50)]),
    feedVisitor: () => ({ id: st.visit && r() < 0.7 ? st.visit.id : pick(['mourek', 'bivoj', 'sedivka', 'tom', null]) }),
    strokeVisitor: () => Object.assign({ id: st.visit && r() < 0.7 ? st.visit.id : pick(['mourek', 'bivoj', 'sedivka', 'tom', null]) },
      r() < 0.6 ? { region: pick(Object.keys(E.REGIONS).concat('nose', null)), along: pick([true, false, 'sideways', 'x']), speed: pick([50, 300, 700, 1200, 'good', 'fast', NaN]) } : {}),
    treatVisitor: () => ({ id: st.visit && r() < 0.7 ? st.visit.id : pick(['mourek', 'sedivka', 'tom', null]) }),
    playVisitor: () => ({ id: st.visit && r() < 0.7 ? st.visit.id : pick(['mourek', 'sedivka', 'tom', null]), caught: pick(['koxa', 'visitor', 'x', null]) }),
    invite: () => ({ id: st.visit && r() < 0.7 ? st.visit.id : pick(['sedivka', 'bivoj', 'tom', null]) }),
    photo: () => pick([null, {}, { room: pick(['garden', 'living', 'lap', 'moon']), pose: 'sit', vpose: pick(['sit', '', 'x'.repeat(30), 5]), vx: pick([0, 123.4, 999, -5, NaN, 'x']), vflip: pick([true, false, 'yes']), nokoxa: pick([true, false, 1]) }]),
    // teasing (SPEC §13): good and garbage pats; boop and splash take no argument
    pat: () => pick([null, 'x', { region: pick(Object.keys(E.REGIONS).concat('nose', 'v:liza:head', null, 7)), n: pick([1, 2, 3, 8, 14, 20, -5, 1.5, NaN, 1e6, '3']),
      ms: pick([0, 150, 500, 650, 6000, NaN, -1]), cv: pick([0, 0.1, 0.5, 5, NaN, 'x']), eating: pick([true, false, 1]) }]),
    boop: () => pick([null, {}, 'x']),
    splash: () => pick([null, {}, 7]),
    // play (SPEC §14): the right spot often, wrong and garbage ones; praise and leafJump take no argument
    seek: () => pick([st.hide ? st.hide.spot : 'curtain', st.hide ? { spot: st.hide.spot } : { spot: 'box' }, 'wardrobe', { spot: 'blanket' }, 'moon', null, { spot: 7 }]),
    praise: () => pick([null, {}]),
    dress: () => pick([null, 'x', { slot: pick(['body', 'hat', 'mittens', 'tail', 5]) }, { id: pick(Object.keys(E.CLOTHES)) }, { id: pick(Object.keys(E.CLOTHES)) }, { id: '__proto__' }]),
    leafJump: () => pick([null, 'x']),
    // Anička (Phase 4): good and garbage arguments
    kidFeather: () => pick([null, {}, { toy: pick(['feather', 'featherWand', 'laser', 5]) }]),
    kidPhoto: () => pick([null, {}, { pose: pick(['sit', '', 'x'.repeat(30), 5]), kpose: pick(['carry', '', 'x'.repeat(30), null]), nokoxa: pick([true, false, 1]) }]),
  };
  const acts = E.ACTIONS.concat(['bogus', '', null]);
  let lvl = 0, forced = null;
  while (t < t0 + days * D) {
    const k = r();
    t += (st.visit || st.guest || st.kid.visit) && k < 0.5 ? Math.floor(r() * 3 * MIN) : k < 0.6 ? Math.floor(r() * 30 * MIN) : k < 0.97 ? Math.floor(r() * 20 * H) : Math.floor(r() * 5 * D);   // with a visitor: often minutes
    if (r() < 0.02) t -= Math.floor(r() * 3 * H);            // the clock moved back
    let res;
    // now and then a neighbour cat comes over (made by hand, then repaired), so the visitor actions meet a visitor
    if (r() < 0.08 && !st.visit && !st.guest) { st.visit = { id: pick(['sedivka', 'sedivka', 'mourek', 'liza', 'rambo', 'ciperka']), since: st.t, until: st.t + 60 * MIN, gain: 0 }; E.repair(st); }
    // now and then she hides or brings a catch (made by hand, then repaired: the random player rarely keeps her happy enough)
    if (r() < 0.04) {
      const s = pick(E.hideSpots(st));
      if (r() < 0.6) st.hide = { spot: s.spot, room: s.room, since: st.t, until: st.t + E.HIDE.len };
      else st.catch = { kind: pick(['mouse', 'cricket']), at: st.t, until: st.t + E.CATCH.ms };
      E.repair(st);
      if (st.hide || st.catch) t = st.t + Math.floor(r() * 3 * MIN);
      if (r() < 0.6) forced = st.hide ? 'seek' : st.catch ? 'praise' : null;   // the player looks for her / praises it
    }
    // and now and then Anička (made by hand, then repaired: a broken act or place is mended, next to a cat she is dropped)
    if (r() < 0.04 && !st.kid.visit && !st.visit && !st.guest) {   // next to a cat repair would drop her
      st.kid.visit = { since: st.t, until: st.t + pick([40, 60, 600]) * MIN, where: pick(['garden', 'house', 'house', 'roof']),
        act: { kind: pick(['arrive', 'stroke', 'carry', 'lap', 'wait', 'hide', 'x']), since: st.t, with: pick([null, 'koxa']), out: pick([undefined, 'held', 'wriggle']) } };
      E.repair(st);
      // the player talks, plays or takes a photo at once (the hide and the catch above share the random sequence, so
      // without this Anička's actions met her only by luck; merged 2026-11-23)
      if (st.kid.visit && !forced && r() < 0.6) { t = st.t + Math.floor(r() * 3 * MIN); forced = pick(['kidTalk', 'kidFeather', 'kidPhoto']); }
    }
    if (forced) { res = E.act(st, forced, ARGS[forced] ? ARGS[forced]() : null, t); forced = null; }
    else if (st.kid.visit && r() < 0.3) { const a = pick(['kidTalk', 'kidFeather', 'kidFeather', 'kidPhoto', 'goGarden', 'goHouse', 'pickUp', 'opened']); res = E.act(st, a, ARGS[a] ? ARGS[a]() : null, t); }
    else if (st.visit && r() < 0.3) { const a = pick(['strokeVisitor', 'strokeVisitor', 'treatVisitor', 'playVisitor', 'invite', 'photo', 'feedVisitor']); res = E.act(st, a, ARGS[a](), t); }
    else if (r() < 0.05) {   // a run of pats (or nose taps, or the can) seconds apart: warnings, blowUps, sulks, crosses, paybacks
      const kind = pick(['pat', 'pat', 'pat', 'boop', 'splash']), region = pick(['back', 'tailBase', 'tail', 'head', 'belly', 'nose']);
      const ms = pick([150, 450, 600]), k = 2 + Math.floor(r() * 25), eating = r() < 0.1, all = [];
      if (kind === 'splash' && r() < 0.8) all.push(...E.act(st, 'goGarden', null, t).events);
      for (let i = 1; i <= k; i++) {
        t += kind === 'pat' ? ms : 5000;
        res = E.act(st, kind, kind === 'pat' ? { region, n: i, ms: i > 1 ? ms : 0, cv: pick([0, 0.1, 0.5]), eating } : null, t);
        all.push(...res.events);
      }
      if (r() < 0.6) { t += 3000; all.push(...E.act(st, pick(['stroke', 'stroke', 'scratch', 'treat', 'call', 'play', 'pickUp', 'lapOn']), pick([null, { region: 'back', along: true, speed: 300 }]), t).events); }
      if (r() < 0.5) for (let i = 0; i < 9; i++) { t += 10 * MIN; all.push(...E.advance(st, t).events); }   // the player watches her
      res = { st, events: all };
    }
    else if (r() < 0.15) res = E.advance(st, t);
    else if (r() < 0.02) res = E.consumeTreats(st, pick([1, 5, -3, NaN, 1e9]), t);
    else if (r() < 0.02) res = E.minigameResult(st, 'hide', pick([{ found: 3, secs: 40 }, { found: 'x' }, 7, null]), t);
    else { const a = pick(acts); res = E.act(st, a, ARGS[a] ? ARGS[a]() : null, t); }
    ok(res.st === st && Array.isArray(res.events), `seed ${seed}: result shape`);
    for (const e of res.events) if (!e || typeof e.type !== 'string') ok(false, `seed ${seed}: bad event ${JSON.stringify(e)}`);
    ok(st.lvl >= lvl, `seed ${seed}: bond level fell`); lvl = st.lvl;
    events.push(res.events);
    invariants(st, `seed ${seed} t=${new Date(t).toISOString()}`);
    if (failed > 20) break;
  }
  return JSON.stringify({ st, events });
}

/* ---------- 1. random 60-day sequences ---------- */
section('Random 60-day sequences: needs, weight, bond in range, canonical state');
const runs = [1, 2, 3, 77, 4242, 0xdeadbeef];
const results = runs.map(s => randomRun(s, 60));
{
  const seen = {};
  for (const j of results) for (const evs of JSON.parse(j).events) for (const e of evs) seen[e.type] = (seen[e.type] || 0) + 1;
  // the frequent ones only: a rare one comes or not by chance with every change of the engine, see the made-up situations below
  const need = ['pat', 'blowUp', 'trap', 'boop', 'swat', 'splash', 'sulk', 'cross', 'sulkEnd', 'crossEnd', 'payback'], rare = ['reconcile', 'kidPlay'];
  console.log(`  teasing in the fuzz: ${need.concat(rare).map(k => `${k} ${seen[k] || 0}`).join(', ')}`);
  ok(need.every(k => seen[k] > 0), `the random runs meet the teasing events (missing: ${need.filter(k => !seen[k]).join(', ')})`);
  const play = ['hide', 'seekFound', 'seekMiss', 'unhide', 'catch', 'praised', 'catchSnub', 'leafJump'];
  console.log(`  play in the fuzz: ${play.map(k => `${k} ${seen[k] || 0}`).join(', ')}`);
  ok(['unhide', 'seekFound', 'seekMiss', 'praised', 'catchSnub'].every(k => seen[k] > 0), 'the random runs meet hide and seek and the catch');
  // Anička (Phase 4) and the guest at an opening (4b)
  const kidNeed = ['kidArrive', 'kidAct', 'kidLeave'];
  let kidPhotos = 0;
  for (const j of results) for (const evs of JSON.parse(j).events) for (const e of evs) if (e.type === 'photo' && e.kid) kidPhotos++;
  console.log(`  Anička in the fuzz: ${kidNeed.map(k => `${k} ${seen[k] || 0}`).join(', ')}, photos ${kidPhotos}`);
  ok(kidNeed.every(k => seen[k] > 0) && kidPhotos > 0, `the random runs meet Anička's events (missing: ${kidNeed.filter(k => !seen[k]).join(', ')})`);
  // the rare ones on the same worn states after 60 random days, in a situation that must bring them
  let made = 0, talk = 0, played = 0, noticed = 0;
  for (const j of results) {
    const day = JSON.parse(j).st; E.repair(day);
    const d = new Date(day.t + D), at15 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 15).getTime(); E.advance(day, at15);
    // awake at home, well and free
    const free = () => { const s = clone(day); Object.assign(s, { asleep: false, wakeAt: 0, wokeAt: s.t - H, napAt: s.t + 3 * H, sleepPlace: null, out: null, yard: null, lap: null, held: null, hide: null, catch: null, visit: null, guest: null, due: null, meal: null, drink: null, ill: null, scared: 0, jealous: null, off: { until: 0, turned: false } }); for (const n of Object.keys(s.needs)) s.needs[n] = 80; Object.assign(s.tease, { kind: null, until: 0 }); s.kid.visit = null; s.kid.day = 0; E.repair(s); return s; };
    const s = free(); Object.assign(s.tease, { kind: 'sulk', until: s.t + 3 * MIN }); E.repair(s);
    if (E.act(s, 'stroke', { region: 'back', along: true, speed: 300 }, s.t).events.some(e => e.type === 'reconcile')) made++;
    invariants(s, 'made up after 60 random days');
    const k = free(); k.kid.visit = { since: k.t - MIN, until: k.t + 40 * MIN, where: 'house', act: { kind: 'stroke', since: k.t, with: 'koxa' } }; E.repair(k);
    if (E.act(k, 'kidTalk', null, k.t + 1000).events.some(e => e.type === 'kidTalk')) talk++;
    if (E.act(k, 'kidFeather', {}, k.t + 1000).events.some(e => e.type === 'kidPlay' && e.koxa)) played++;
    const g = free(); g.kid.visit = { since: g.t, until: g.t + 58 * MIN, where: 'garden', act: { kind: 'call', since: g.t, with: null } }; E.setWx(g, { city: 'praha', at: g.t, h0: Math.floor(g.t / H) * H - 2 * H, w: 'c'.repeat(12), t: Array(12).fill(18) }); E.repair(g);
    for (let i = 0; i < 100; i++) if (E.advance(g, g.t + 30000).events.some(e => e.type === 'kidNoticed')) { noticed++; break; }
  }
  const all = results.length;
  ok(made === all, `a sulk and a stroke along the fur: made up (${made}/${all})`);
  ok(talk === all && played === all, `Anička with a free Koxa: they talk and play with the feather (${talk}, ${played}/${all})`);
  ok(noticed >= all - 1, `Koxa at home notices Anička in the garden (${noticed}/${all})`);
}

/* ---------- 2. determinism ---------- */
section('Determinism');
ok(randomRun(77, 60) === results[3], 'the same seed and inputs give identical JSON and events');
{
  const E2 = Factory(), t0 = at(2026, 5, 10, 9);
  const a = E.create(5, t0, 'Koxa'), b = E2.create(5, t0, 'Koxa');
  E.advance(a, t0 + 20 * H); for (let i = 0; i < 120; i++) E2.advance(b, t0 + (i + 1) * 10 * MIN);
  ok(Math.abs(a.needs.food - b.needs.food) < 1e-6 && a.asleep === b.asleep && a.ill === null === (b.ill === null), 'one 20-hour advance equals 120 ten-minute ones');
  ok(JSON.stringify(E.create(9, t0, 'X')) === JSON.stringify(E2.create(9, t0, 'X')), 'create is deterministic');
}

/* ---------- 3. clock moved back ---------- */
section('Clock moved back');
{
  const t0 = at(2026, 11, 12, 10), st = E.create(11, t0, 'Koxa');
  E.advance(st, t0 + 5 * H);
  const before = clone(st), r = E.advance(st, t0 + 2 * H);
  ok(r.events.length === 0, 'no events');
  const rel = s => JSON.stringify([s.needs, s.weight, s.bond, s.asleep, s.litterAt - s.t, s.wokeAt - s.t, s.sleepAt ? s.sleepAt - s.t : 0, s.traits, s.cnt]);
  ok(st.t === t0 + 2 * H && rel(st) === rel(before), 'nothing happens; stored moments move with the clock');
  const r2 = E.act(st, 'feed', 'kibble', t0 + H);
  ok(r2.events.every(e => e.type !== 'ill' && e.type !== 'weighed'), 'an act with an earlier clock works');
  ok(E.advance(st, NaN).events.length === 0 && st.t === t0 + H, 'advance(NaN) does nothing');
}

/* ---------- 4. a long absence: paní Nováková ---------- */
section('30-day absence (paní Nováková)');
{
  const t0 = at(2026, 6, 1, 9), st = E.create(21, t0, 'Koxa');
  const w0 = st.weight, bond0 = st.bond;
  E.advance(E.create(1, t0, 'W'), t0 + 30 * D);                 // warm up
  const t1 = process.hrtime.bigint();
  const r = E.advance(st, t0 + 30 * D), w30 = st.weight;
  const ms = Number(process.hrtime.bigint() - t1) / 1e6;
  ok(ms < 50, `takes < 50 ms (${ms.toFixed(1)} ms)`);
  ok(st.needs.food === 40 && st.needs.water === 40, 'food and water 40');
  ok(r.events.some(e => e.type === 'offended') && E.health(st).offended && st.off.until === t0 + 31 * D, 'offended for 24 h');
  ok(w0 - st.weight <= 0.4 + 3 * 0.08 + 1e-9 && st.weight >= 3.0, `weight drop capped (${w0} → ${st.weight})`);
  ok(st.t === t0 + 30 * D && !st.out, 'she is home, time is now');
  ok(!st.ill && E.advance(E.create(23, t0, 'Koxa'), t0 + 73 * H).events.every(e => e.type !== 'ill'), 'away > 72 h: not ill (paní Nováková fed her from 24 h on)');
  ok(st.bond >= bond0 - 20 && st.bond >= 0, 'bond falls at most 20 and never below its level');
  const c1 = E.act(st, 'call', null, st.t), c2 = E.act(st, 'call', null, st.t);
  ok(c1.events.some(e => e.type === 'turnBack') && c2.events.some(e => e.type === 'come' || e.type === 'callSlow' || (e.type === 'ignore' && (e.reason === 'deaf' || e.reason === 'sadCall'))), 'turns her back once when called, then she may come');
  E.advance(st, st.t + 25 * H);
  ok(!E.health(st).offended, 'not offended after 24 h');
  // the same 72 h are simulated; then 0.1 kg for every whole day over 3, at most 0.4
  const s3 = E.create(21, t0, 'Koxa'), s10 = E.create(21, t0, 'Koxa');
  E.advance(s3, t0 + 4 * D + H); E.advance(s10, t0 + 10 * D);
  ok(Math.abs((s3.weight - w30) - 0.3) < 1e-9 && s10.weight === w30, `4 days away −0.1 kg, 10 and 30 days −0.4 (${s3.weight}, ${s10.weight}, ${w30})`);
  // 60 h away: nobody came (paní Nováková only for more than 72 h)
  const s4 = E.create(22, t0, 'Koxa'); E.advance(s4, t0 + 60 * H);
  ok(s4.needs.food >= 20 && s4.needs.water >= 20 && !s4.ill && !s4.off, 'away 60 h: paní Nováková looked in after 24 h, not ill, not offended');
}

/* ---------- 5. neglect never kills or loses her ---------- */
section('Neglect: never dead or lost');
{
  const t0 = at(2026, 1, 10, 9), st = E.create(31, t0, 'Koxa');
  friend(st); E.act(st, 'letOut', null, t0);
  const kinds = new Set();
  for (let t = t0 + H; t <= t0 + 60 * D; t += H) {
    const r = E.advance(st, t);
    for (const e of r.events) if (e.type === 'ill') kinds.add(e.kind);
    if (t % (24 * H) === 0) invariants(st, 'neglect');
  }
  invariants(st, 'neglect end');
  ok(!st.out, 'she came home by herself');
  ok(st.weight === 3.0, `thin but alive (${st.weight} kg)`);
  ok(kinds.size >= 1, `fell ill (${[...kinds].join(', ')}), never worse`);
  ok(['grumpy', 'sad'].includes(E.mood(st)), 'unhappy');
  const ev = feedNow(st, 'kibble', st.t);
  ok(ev.some(e => e.type === 'poured' && e.comes === 'run') && ev.some(e => e.type === 'ate'), 'and still runs to the bowl and eats');
}

/* ---------- 6. DST (Europe/Prague) ---------- */
section('Daylight saving time');
{
  ok(new Date(2026, 0, 1).getTimezoneOffset() === -60 && new Date(2026, 6, 1).getTimezoneOffset() === -120, 'TZ=Europe/Prague works in this Node');
  const expect = h => h >= 22 || h < 6 ? 'night' : h < 10 ? 'morning' : h < 17 ? 'day' : 'evening';
  for (const [m, d] of [[3, 29], [10, 25]]) {
    const a = at(2026, m, d, 0), b = at(2026, m, d + 1, 0);
    ok(b - a === (m === 3 ? 23 : 25) * H, `${d}.${m}. has ${(b - a) / H} hours`);
    let changes = 0, prev = null, wrong = 0;
    for (let t = a; t < b; t += 10 * MIN) {
      const p = E.dayPhase(t);
      if (p !== expect(new Date(t).getHours())) wrong++;
      if (p !== prev) { changes++; prev = p; }
    }
    ok(wrong === 0 && changes === 5, `${d}.${m}.: phases follow the local clock (night, morning, day, evening, night)`);
  }
  // 10 days over each change with hourly ticks: one weighing per local day, asleep at 3:00 local, awake at 11:00
  for (const [m, d] of [[3, 24], [10, 20]]) {
    const t0 = at(2026, m, d, 8), st = E.create(41, t0, 'Koxa');
    let weighed = 0, asleep3 = 0, awake11 = 0;
    for (let t = t0 + H; t <= at(2026, m, d + 10, 8); t += H) {
      const r = E.advance(st, t); weighed += r.events.filter(e => e.type === 'weighed').length;
      const hr = new Date(t).getHours();
      if (hr === 8) { E.act(st, 'feed', 'kibble', t); E.act(st, 'feed', 'kibble', t); E.act(st, 'water', null, t); E.act(st, 'cleanLitter', null, t); }
      if (hr === 3 && st.asleep) asleep3++;
      if (hr === 11 && !st.asleep) awake11++;
    }
    ok(weighed === 10, `${d}.${m}. + 10 days: ${weighed} weighings (10)`);
    // a cat's sleep (2026-11-17): a rare night stroll, naps by day
    ok(asleep3 >= 7 && awake11 >= 5, `${d}.${m}. + 10 days: asleep at 3:00 ${asleep3}×, awake at 11:00 ${awake11}×`);
    invariants(st, 'DST');
  }
}

/* ---------- 7. holidays and seasons ---------- */
section('Holidays and seasons');
{
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
  ok(eq(E.easter(2026), [3, 5]) && eq(E.easter(2027), [2, 28]) && eq(E.easter(2025), [3, 20]) && eq(E.easter(2024), [2, 31]) && eq(E.easter(2038), [3, 25]) && eq(E.easter(2285), [2, 22]), 'Easter Sunday dates');
  const has = (ms, id, st) => E.holiday(ms, st).includes(id);
  ok(has(at(2026, 4, 5, 12), 'velikonoce') && has(at(2026, 4, 3, 12), 'velikonoce') && has(at(2026, 4, 6, 12), 'velikonoce') && !has(at(2026, 4, 2, 12), 'velikonoce') && !has(at(2026, 4, 7, 12), 'velikonoce'), 'Velikonoce 2026: Good Friday 3.4. – Easter Monday 6.4.');
  ok(has(at(2027, 3, 26, 9), 'velikonoce') && has(at(2027, 3, 29, 9), 'velikonoce') && !has(at(2027, 3, 30, 9), 'velikonoce'), 'Velikonoce 2027');
  ok(has(at(2026, 2, 17, 9), 'masopust') && !has(at(2026, 2, 16, 9), 'masopust') && has(at(2027, 2, 9, 9), 'masopust'), 'Masopust = Easter − 47 (17.2.2026, 9.2.2027)');
  ok(has(at(2026, 12, 1), 'advent') && has(at(2026, 12, 23, 23), 'advent') && !has(at(2026, 12, 24), 'advent') && !has(at(2026, 11, 30), 'advent'), 'Advent 1.–23.12.');
  ok(has(at(2026, 12, 5, 10), 'mikulas') && !has(at(2026, 12, 6, 10), 'mikulas'), 'Mikuláš 5.12.');
  ok(has(at(2026, 12, 24), 'vanoce') && has(at(2027, 1, 6, 23), 'vanoce') && !has(at(2027, 1, 7), 'vanoce') && !has(at(2026, 12, 23), 'vanoce'), 'Vánoce 24.12.–6.1.');
  ok(has(at(2026, 12, 31, 18), 'silvestr') && !has(at(2026, 12, 31, 12), 'silvestr') && !has(at(2027, 1, 1, 1), 'silvestr'), 'Silvestr 31.12. evening');
  ok(has(at(2026, 4, 30, 20), 'carodejnice') && has(at(2026, 11, 2, 8), 'dusicky') && E.holiday(at(2026, 7, 14, 12)).length === 0, 'Čarodějnice, Dušičky, an ordinary day');
  const st = E.create(1, at(2026, 11, 12, 15), 'Koxa');
  ok(!has(at(2026, 11, 12, 18), 'birthday', st) && has(at(2027, 11, 12, 8), 'birthday', st) && !has(at(2027, 11, 13, 8), 'birthday', st), 'her birthday on the adoption day from the next year');
  const leap = E.create(1, at(2028, 2, 29, 10), 'Koxa');
  ok(has(at(2029, 2, 28, 10), 'birthday', leap) && has(at(2032, 2, 29, 10), 'birthday', leap) && !has(at(2032, 2, 28, 10), 'birthday', leap), 'born 29.2.: 28.2. in other years');
  const b = E.create(1, at(2026, 11, 12, 15), 'Koxa'); let bd = null;
  for (let t = at(2027, 11, 10, 12); t <= at(2027, 11, 13, 12); t += H) {
    const r = E.advance(b, t);
    for (const e of r.events) if (e.type === 'birthday') bd = e;
  }
  ok(bd && bd.age === 1, 'a birthday event with age 1');
  ok(E.season(at(2026, 3, 1)) === 'spring' && E.season(at(2026, 6, 1)) === 'summer' && E.season(at(2026, 9, 1)) === 'autumn' && E.season(at(2026, 12, 1)) === 'winter' && E.season(at(2026, 2, 28)) === 'winter', 'seasons');
}

/* ---------- 8. illnesses: every one is cured by the vet and ends by itself after 4 days ---------- */
section('Illnesses');
function careAt(st, t, litter = true) {
  t = feedUp(st, t);
  E.act(st, 'water', null, t);
  if (litter) E.act(st, 'cleanLitter', null, t);
  for (let i = 0; i < 10; i++) E.act(st, 'stroke', { region: 'back', along: true, speed: 300 }, t);
  return t;
}
function makeIll(kind) {
  const t0 = kind === 'cold' ? at(2026, 12, 2, 21, 30) : at(2026, 9, 1, 8);
  const st = E.create(51, t0, 'Koxa');
  let got = null, t = t0;
  const watch = r => { for (const e of r.events) if (e.type === 'ill') got = e.kind; };
  if (kind === 'fleas') for (; !got && t < t0 + 10 * D; t += H) { watch(E.advance(st, t)); if (new Date(t).getHours() % 6 === 0) careAt(st, t, false); }
  if (kind === 'tummy') { E.consumeTreats(st, 20, t); for (let i = 0; i < 13; i++) watch(E.act(st, 'treat', null, t)); }
  if (kind === 'cold') { friend(st); watch(E.act(st, 'letOut', null, t)); for (; !got && t < t0 + 3 * H; t += 10 * MIN) watch(E.advance(st, t)); }
  return { st, got };
}
for (const kind of Object.keys(E.ILLS)) {
  const { st, got } = makeIll(kind);
  ok(got === kind && st.ill && st.ill.kind === kind, `${kind}: caught (${got})`);
  if (!st.ill) continue;
  ok(E.mood(st) !== 'happy' && E.health(st).ill === kind, `${kind}: shown in health, mood lower`);
  const a = clone(st), b = clone(st), c = clone(st);
  a.pamlsky = 30;
  const r = E.act(a, 'vetCure', { won: true }, a.t);
  ok(!a.ill && r.events.some(e => e.type === 'cured' && e.by === 'vet') && a.pamlsky === 15 && !a.pill, `${kind}: the vet cures (15 pamlsky, a win: no pill)`);
  b.pamlsky = 4;
  const rb = E.act(b, 'vetCure', { won: false }, b.t);
  ok(!b.ill && b.pamlsky === 0 && rb.events.some(e => e.type === 'cured' && e.short) && E.health(b).pill === 'tomorrow', `${kind}: the vet cures with too few pamlsky; lost minigame = a pill tomorrow`);
  ok(E.act(b, 'pill', null, b.t).events.some(e => e.type === 'refused'), `${kind}: the pill not yet today`);
  E.advance(b, b.t + D);
  ok(E.act(b, 'pill', null, b.t).events.some(e => e.type === 'pill') && !b.pill, `${kind}: the pill the next day`);
  let cured = null, t = c.t;
  for (; !cured && t <= c.ill.since + 4 * D + H; t += H) {
    for (const e of E.advance(c, t).events) if (e.type === 'cured') cured = e;
    if (new Date(t).getHours() % 6 === 0) careAt(c, t);
  }
  ok(cured && cured.by === 'time' && !c.ill && t - H - st.ill.since <= 4 * D + H, `${kind}: ends by itself after 4 days`);
  ok(E.act(clone(c), 'vetCure', {}, c.t).events.some(e => e.type === 'refused'), `${kind}: the vet refuses a healthy cat`);
}

/* ---------- 9. care with free things only keeps her healthy ---------- */
section('Care only with free granule and water, 30 days');
function careRun(full, seed) {
  const t0 = at(2026, 11, 1, 8), st = E.create(seed, t0, 'Koxa');
  let ill = 0, sad = 0, happy = 0, n = 0;
  for (let d = 0; d < 30; d++) for (const hr of [8, 13, 19]) {
    const t = at(2026, 11, 1 + d, hr);
    while (st.t + H < t) for (const e of E.advance(st, st.t + H).events) if (e.type === 'ill') ill++;
    const t1 = careAt(st, t);
    if (full) { E.act(st, 'play', 'mouse', t1); if (hr === 19) E.act(st, 'brush', null, t1); }
    const m = E.mood(st); n++; if (m === 'sad') sad++; if (m === 'happy') happy++;
    if (st.ill) ill++;
    invariants(st, 'care');
  }
  return { st, ill, sad, happy, n };
}
for (const seed of [3, 61, 1234]) {
  const b = careRun(false, seed);
  ok(b.ill === 0 && b.sad === 0 && b.st.weight >= 3.6 && b.st.weight <= 5.0 && b.st.pamlsky === 5, `seed ${seed}: granule, water, litter, strokes 3×/day: healthy (ill ${b.ill}, sad ${b.sad}, ${b.st.weight} kg)`);
  const f = careRun(true, seed);
  ok(f.ill === 0 && f.happy >= f.n * 0.8 && f.st.bond >= 100, `seed ${seed}: + play and brushing: happy ${f.happy}/${f.n}, bond ${Math.round(f.st.bond)}`);
}

/* ---------- the pace of the friendship: the first trick after about a week, walks around week 4 (the faster start of 2026-12-23) ---------- */
section('The pace of the friendship');
{
  // a player who opens the game at `hours` for ten minutes: bowls, litter, strokes, a treat, a toy, minigames, tricks.
  // topUp: fills the bowls once more before leaving; food 'fav': her favourite food while the pamlsky last
  function paceRun(seed, { hours, games, food, topUp }, days) {
    const day = d => at(2027, 2, 1 + d, 7), st = E.create(seed, day(0), 'Koxa'), t0 = st.t, level = {}, learned = {};
    let t = t0;
    const note = r => { for (const e of r.events) { if (e.type === 'levelUp') level[e.level] = (t - t0) / D; if (e.type === 'learned') learned[e.trick] = (t - t0) / D; } };
    const act = (name, arg) => note(E.act(st, name, arg, t));
    const live = to => { const r = E.advance(st, to); t = st.t; note(r); };
    for (let d = 0; d < days; d++) for (const h of hours) {
      live(at(2027, 2, 1 + d, h)); act('opened');
      if (st.out && !st.out.walk) act('letIn');
      if (!st.out) {
        if (st.ill) act('vetCure', { won: true });
        const fav = st.traits.favFood;
        act('feed', food === 'fav' && st.pamlsky >= E.FOODS[fav].price ? fav : 'kibble'); act('water'); act('cleanLitter');
        if (st.needs.coat < 70) act('brush');
        for (let i = 0; i < 20; i++) { t += 1000; act('stroke', { region: st.traits.spots[i % 2], along: 'along', speed: 300 }); }
        act('scratch', { region: 'chin', seconds: 4 }); act('treat'); act('boop'); act('play', st.traits.toy);
        for (const g of games) { t += 40000; note(E.minigameResult(st, g, 30, t)); }
        for (const T of E.tricks(st)) {
          if (T.learned) act('showTrick', { trick: T.id });
          else if (T.available) for (let i = 0; i < 4; i++) { t += 5000; act('train', { trick: T.id, cue: T.cue, treatAt: t + 500 }); }
        }
        if (!st.asleep && h < 20) act('goGarden');
      }
      for (let i = 0; i < 20; i++) live(t + 30000);
      if (st.yard) act('goHouse');
      if (topUp && !st.out) { act('feed', 'kibble'); act('water'); }
    }
    return { st, level, learned };
  }
  const say = r => `level 1 on day ${r.level[1] === undefined ? '-' : r.level[1].toFixed(1)}, Sedni ${r.learned.sedni === undefined ? '-' : r.learned.sedni.toFixed(1)}, level 2 ${r.level[2] === undefined ? '-' : r.level[2].toFixed(1)}, bond ${Math.round(r.st.bond)}`;
  const once = { hours: [17], games: ['mouse'] };
  for (const seed of [1, 22, 333]) {
    const r = paceRun(seed, { hours: [8, 18], games: ['mouse', 'hide'] }, 35);
    console.log(`  seed ${seed}, twice a day: ${say(r)}`);
    ok(r.level[1] >= 5 && r.level[1] <= 9, `seed ${seed}: twice a day: Známá on day 5-9 (${say(r)})`);
    ok(r.learned.sedni <= 10, `seed ${seed}: twice a day: the first trick learned by day 10 (${say(r)})`);
    ok(r.level[2] >= 24 && r.level[2] <= 31, `seed ${seed}: twice a day: Kamarádka on day 24-31 (${say(r)})`);
    for (const [name, opts] of [['bowls filled again before leaving', { topUp: true }], ['her favourite food', { food: 'fav' }]]) {
      const c = paceRun(seed, { ...once, ...opts }, 14);
      console.log(`  seed ${seed}, once a day, ${name}: ${say(c)}`);
      ok(c.level[1] <= 12, `seed ${seed}: once a day, ${name}: Známá by day 12 (${say(c)})`);
    }
    // one bowl of granule a day leaves her hungry and the day's mood under 30: only the +2 of a day together
    const g = paceRun(seed, once, 26);
    console.log(`  seed ${seed}, once a day, one bowl of granule: ${say(g)}`);
    ok(g.level[1] >= 12 && g.level[1] <= 24 && g.level[1] > r.level[1], `seed ${seed}: once a day, one bowl of granule: Známá on day 12-24, later than with good care (${say(g)})`);
  }
  // the bond of one day by what happened on it. All days start alike: one middling day (hungry in the morning)
  const oneDay = (needs, doIt, before) => {
    const st = E.create(5, at(2027, 3, 1, 23, 50), 'Koxa'); st.bond = 100; st.lvl = 1;
    E.advance(st, at(2027, 3, 2, 0, 10)); Object.assign(st.needs, needs); if (before) before(st);
    const b0 = st.bond, t = at(2027, 3, 2, 17); E.advance(st, t); Object.assign(st.needs, needs);
    if (doIt) doIt(st, t);
    const b1 = st.bond, probes = [at(2027, 3, 3, 1), at(2027, 3, 4, 1)].map(x => st.t + Math.ceil((x - st.t) / (10 * MIN)) * 10 * MIN), got = [];
    E.advance(clone(st), probes[1], { at: probes, fn: c => got.push(JSON.stringify(c)) });
    ok(got.length === 2 && probes.every((x, i) => { const c = clone(st); E.advance(c, x); return JSON.stringify(c) === got[i]; }), 'a day together: every probe equals its own advance');
    const next = clone(st); E.advance(next, probes[1]);
    E.advance(st, probes[0]);
    return { gain: st.bond - b1, before: b1 - b0, next: next.bond - st.bond };
  };
  const SOSO = { food: 45, water: 45, energy: 70, fun: 40, love: 45, litter: 60, coat: 60 };
  const near = (st, t) => E.act(st, 'stroke', { region: 'back', along: true, speed: 300 }, t);
  for (const [what, doIt, want] of [['nobody came', null, 0], ['only opened', (s, t) => E.act(s, 'opened', null, t), 0],
    ['only the water and the litter', (s, t) => { E.act(s, 'water', null, t); E.act(s, 'cleanLitter', null, t); }, 0], ['stroked', near, 2],
    ['played', (s, t) => E.act(s, 'play', 'mouse', t), 2], ['a minigame', (s, t) => E.minigameResult(s, 'mouse', 5, t), 2],
    ['a treat', (s, t) => E.act(s, 'treat', null, t), 2], ['all of it', (s, t) => { near(s, t); E.act(s, 'play', 'mouse', t); E.act(s, 'treat', null, t); near(s, t + MIN); }, 2]]) {
    const r = oneDay(SOSO, doIt);
    ok(r.gain === want, `a middling day, ${what}: bond +${r.gain}, expected +${want}`);
    ok(r.next <= 0, `a middling day, ${what}: nothing for the next day alone (${r.next})`);
  }
  ok(oneDay(SOSO, near, s => { s.ill = { kind: 'cold', since: s.t }; }).gain <= 0, 'an ill day gives nothing, also with strokes');
  const low = { food: 0, water: 0, energy: 40, fun: 0, love: 0, litter: 0, coat: 0 };
  ok(oneDay(low, near).gain === -5, 'a sad day still takes 5, a stroke does not hide it');
  for (const l of E.LEVELS.slice(1, 3)) ok(Object.values(E.TRICKS).some(T => T.bond === l.min), `a trick needs exactly the bond of its level (${l.min}), so the bond floor keeps it`);
}

/* ---------- saves from before the faster start (levels at 100 and 300) ---------- */
section('Older saves: a new level is told once, nothing is lost');
{
  const t0 = at(2026, 12, 20, 10), ups = r => r.events.filter(e => e.type === 'levelUp').map(e => e.level);
  const OLD = [0, 100, 300, 600, 900], oldLevel = b => OLD.filter(m => b >= m).length - 1;
  const older = (bond, lvl = oldLevel(bond)) => { const s = E.create(77, t0, 'Koxa'); s.bond = bond; s.lvl = lvl; return clone(s); };
  for (const bond of [0, 29, 30, 99, 100, 150, 189, 190, 299, 300, 599, 600, 1000]) {
    const was = oldLevel(bond), now = E.LEVELS.filter(l => bond >= l.min).length - 1, want = now > was ? String(now) : '';
    for (const [how, go] of [['advance', s => E.advance(s, t0 + MIN)], ['act', s => E.act(s, 'opened', null, t0)], ['minigame', s => E.minigameResult(s, 'mouse', 5, t0)],
      ['the clock moved back', s => E.advance(s, t0 - H)], ['a week away', s => E.advance(s, t0 + 7 * D)]]) {
      const s = E.repair(older(bond), t0);
      ok(s.bond === bond && s.lvl === was, `bond ${bond}: repair keeps the bond and the level (${s.bond}, ${s.lvl})`);
      const first = ups(go(s)).join();
      ok(first === want && s.lvl === now && s.lvl >= was, `bond ${bond}, ${how}: levelUp "${first}", expected "${want}", level ${s.lvl}`);
      const again = E.repair(clone(s), s.t);
      ok(ups(E.advance(again, again.t + MIN)).length === 0 && again.lvl === now, `bond ${bond}, ${how}: told only once`);
    }
    // all she could do before, she still can, also after a long neglect
    const s = E.repair(older(bond), t0); E.advance(s, t0 + MIN);
    for (let i = 1; i <= 12; i++) E.advance(s, s.t + 5 * D);
    ok(s.lvl >= was && s.bond >= E.LEVELS[s.lvl].min, `bond ${bond}: the level holds after 60 days alone`);
    const T = E.tricks(s).filter(x => x.available).map(x => x.id);
    ok((was < 1 || T.includes('sedni')) && (was < 2 || T.includes('dejPac')), `bond ${bond}: the tricks of her level stay (${T.join()})`);
  }
  // learned tricks, things from the shop and the placed cat flap stay
  const rich = older(300); rich.tricks = { sedni: { progress: 5, learned: t0 - D, shown: 0 }, dejPac: { progress: 3, learned: 0, shown: 0 } };
  rich.owned.catFlap = true; rich.furniture.catFlap = { room: 'hall', x: 0.5, y: 0.5 };
  E.repair(rich, t0); E.advance(rich, t0 + MIN);
  ok(rich.tricks.sedni.learned === t0 - D && rich.tricks.dejPac.progress === 3 && rich.owned.catFlap && rich.furniture.catFlap && rich.lvl === 2, 'an older Kamarádka keeps her tricks, the training and the cat flap');
  // a level without its bond (an older or broken save) is kept and the bond raised to it; a broken level comes from the bond
  for (const [bond, lvl, bondAfter, lvlAfter] of [[5, 2, L2, 2], [150, 1, 150, 1], [350, 'x', 350, 2], [350, null, 350, 2], [350, -3, 350, 2], [350, 1.5, 350, 2], [950, undefined, 950, 4], [10, 99, 900, 4], [NaN, 1, L1, 1]]) {
    const s = older(0); s.bond = bond; s.lvl = lvl; E.repair(s, t0);
    const got = ups(E.advance(s, t0 + 1000));
    ok(s.lvl === lvlAfter && s.bond === bondAfter && got.length <= 1, `broken level ${lvl} with bond ${bond}: level ${s.lvl}, bond ${s.bond}, ${got.length} levelUp`);
  }
  // the launcher's forecast from such a save
  for (const bond of [30, 99, 190, 299]) {
    const s = older(bond), T = [2, 5, 11, 26, 48].map(h => t0 + h * H), got = [];
    E.advance(clone(s), T[T.length - 1], { at: T, fn: c => got.push(JSON.stringify(c)) });
    ok(got.length === T.length && T.every((t, i) => { const c = clone(s); E.advance(c, t); return JSON.stringify(c) === got[i]; }), `bond ${bond}: every probe equals its own advance`);
  }
}

/* ---------- 10. every Deníček entry is reachable ---------- */
section('Deníček: every entry reachable');
function discover(seed) {
  const t0 = at(2026, 6, 1, 8);
  const st = E.create(seed, t0, 'Koxa'), T = st.traits;
  st.pamlsky = 50;   // her favourite food is bought (kapsička 2, kuře 3, tuňák 4 a serving)
  let t = t0;
  if (T.quirk === 'box') { E.act(st, 'buy', 'box', t); E.act(st, 'place', { id: 'box', room: 'living', x: 0.2, y: 0.9 }, t); }   // she sleeps in a box only when it stands at home
  const tick = dt => { t += dt; E.advance(st, t); };
  // she naps by day (2026-11-17): the player waits until she is up
  const up = () => { for (let i = 0; i < 40 && (st.asleep || st.out); i++) tick(10 * MIN); };
  // her favourite clothes: a loved piece goes on at once
  { const loved = Object.keys(E.CLOTHES).find(id => E.clothesTaste(st, id) === 'loved'); st.owned[loved] = true; E.act(st, 'dress', { id: loved }, t); }
  // the next time it is h o'clock (today or tomorrow), with care on the way
  const nextDay = h => { const d = new Date(t), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (d.getHours() < h ? 0 : 1), h).getTime(); while (t + 6 * H < n) { tick(6 * H); t = careAt(st, t); } t = n; E.advance(st, t); t = careAt(st, t); };
  // favourite food 3×
  for (let i = 0; i < 3; i++) { tick(6 * H); t = careAt(st, t); st.needs.food = Math.min(st.needs.food, 50); st.bowl = null; E.act(st, 'feed', T.favFood, t); tick(2 * MIN); }
  nextDay(10); up();
  // her spots, 10 strokes along the fur each
  for (const s of T.spots) for (let i = 0; i < 10; i++) E.act(st, 'stroke', { region: s, along: true, speed: 400 }, t);
  // belly: until 5 welcome rubs
  for (let i = 0; i < 400 && !st.diary.belly; i++) { E.act(st, 'stroke', { region: 'belly' }, t); if (i % 5 === 0) t = careAt(st, t); }
  // her toy 5×
  for (let i = 0; i < 5; i++) { tick(30 * MIN); up(); E.act(st, 'play', T.toy, t); }
  // teasing (SPEC §13): the flop (8 regular pats at the tail base in her tempo), a nose tap, the can in the garden (a sulk,
  // made up by a stroke), two more splashes (a cross) and her payback back in the house
  for (let i = 0; i < 5 && !['happy', 'calm'].includes(E.mood(st)); i++) { tick(30 * MIN); t = careAt(st, t); up(); E.act(st, 'play', T.toy, t); }
  up();
  const tempo = E.patTempo(st);
  for (let i = 1; i <= 8; i++) { t += tempo; E.act(st, 'pat', { region: 'tailBase', n: i, ms: i > 1 ? tempo : 0, cv: 0 }, t); }
  t += 5000; E.act(st, 'boop', null, t);
  E.act(st, 'goGarden', null, t); E.act(st, 'splash', null, t);
  t += 5000; E.act(st, 'stroke', { region: 'back', along: true, speed: 300 }, t);
  t += 5000; E.act(st, 'splash', null, t); t += 5000; E.act(st, 'splash', null, t);
  E.act(st, 'goHouse', null, t);
  for (let i = 0; i < 18 && !st.diary.payback; i++) tick(10 * MIN);
  // a walk
  up(); friend(st); E.act(st, 'letOut', null, t); tick(H); E.act(st, 'letIn', null, t);
  // her quirk, seen on two days
  for (let d = 0; d < 30 && !st.diary.quirk; d++) {
    if (T.quirk === 'wakesEarly') nextDay(7);
    else if (T.quirk === 'box') { nextDay(10); const n = new Date(t); t = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 23).getTime(); E.advance(st, t); E.act(st, 'stroke', { region: 'back' }, t); }
    else if (T.quirk === 'socks') { nextDay(18); up(); for (let i = 0; i < 5; i++) E.act(st, 'play', 'mouse', t); }
    else { nextDay(10); up(); st.needs.water = 20; st.dish = 50; E.act(st, 'water', null, t); }
  }
  // her fear
  if (T.fear === 'vacuum') E.act(st, 'vacuum', null, t);
  else if (T.fear === 'storm') for (let d = 0; d < 90 && !st.diary.fear; d++) { for (let h = 0; h < 24; h++) tick(H); t = careAt(st, t); }
  else { t = at(2026, 12, 31, 12); E.advance(st, t); t = careAt(st, t); for (let h = 0; h < 16; h++) tick(H); }
  // pestering her twice shows her temper (the reactions, whatever they are)
  up(); E.act(st, 'pester', null, t); t += 30 * MIN; E.advance(st, t); up(); E.act(st, 'pester', null, t);
  nextDay(8);   // the weight
  // her dream: the player looks at her while she sleeps (5-minute ticks, seen)
  for (let i = 0; i < 24 * 12 && !st.diary.dream; i++) { tick(5 * MIN); if (i % 36 === 35) t = careAt(st, t); }
  return st;
}
{
  const seen = { favFood: new Set(), fear: new Set(), quirk: new Set(), toy: new Set(), spot: new Set() };
  const all = { favFood: 3, fear: 3, quirk: 4, toy: 4, spot: 5 };
  const full = () => Object.keys(all).every(k => seen[k].size === all[k]);
  let tested = 0;
  for (let seed = 1; seed < 400 && !full(); seed++) {   // cats until every value of every trait was discovered
    const T = E.create(seed, at(2026, 6, 1), 'K').traits;
    const fresh = seen.favFood.has(T.favFood) && seen.fear.has(T.fear) && seen.quirk.has(T.quirk) && seen.toy.has(T.toy) && T.spots.every(s => seen.spot.has(s));
    if (fresh) continue;
    const st = discover(seed); tested++;
    const list = E.diary(st);
    const missing = list.filter(e => !e.found && !e.id.startsWith('pal') && !e.id.startsWith('kid') && !['sleepover', 'kittens', 'kitGrown'].includes(e.id)).map(e => e.id);   // pal*, sleepover, kittens: neighbour cats, see 'Visitors 2', 3 and 4; kid*: Anička, see 'Anička'
    ok(missing.length === 0, `seed ${seed} (${T.favFood}, ${T.spots}, ${T.fear}, ${T.quirk}, ${T.toy}): all found, missing ${missing.join(', ')}`);
    ok(list.every(e => (e.found ? e.info && typeof e.info === 'object' : e.info === null) && !/undefined|NaN|null/.test(JSON.stringify(Object.assign({}, e.info, { cat: 0, fem: 0 })))), `seed ${seed}: entry facts`);
    if (!missing.length) { seen.favFood.add(T.favFood); seen.fear.add(T.fear); seen.quirk.add(T.quirk); seen.toy.add(T.toy); T.spots.forEach(s => seen.spot.add(s)); }
    invariants(st, 'diary');
  }
  ok(full(), `every trait value reached (${tested} cats)`);
  const st = E.create(1, at(2026, 11, 12, 15), 'Koxa');
  const d = E.diary(st);
  ok(d.length === 27 && d[22].id === 'dream' && !d[22].found && d.slice(-4).map(e => e.id).join() === 'kidFirst,kidLikes,kidLap,outfit' && d.slice(-4).every(e => !e.found && e.info === null) && d.find(e => e.id === 'birthday').found && JSON.stringify(d.find(e => e.id === 'birthday').info) === '{"y":2026,"m":11,"d":12}', 'the list: 27 entries (the dream, the three of Anička, her clothes last), the birthday found at once (12. 11. 2026)');
  // the dream entry: only when the player looks at her asleep for 10 minutes (an advance over 10 min is not looking)
  {
    const a = E.create(3, at(2026, 6, 9, 22), 'Koxa'); E.advance(a, at(2026, 6, 10, 2));
    ok(a.asleep && !a.diary.dream, 'asleep while nobody looked: no dream entry');
    let ev = []; for (let k = 1; k <= 3; k++) ev = ev.concat(E.advance(a, a.t + 5 * MIN).events);
    ok(a.diary.dream && ev.some(e => e.type === 'found' && e.id === 'dream' && JSON.stringify(e.info) === '{}'), 'watched asleep: found dream {}');
  }
  ok(d.map(e => e.id).slice(9, 16).join() === 'birthday,bliss,boop,reconcile,splash,payback,temper' &&
    d.filter(e => ['bliss', 'boop', 'reconcile', 'splash', 'payback', 'temper'].includes(e.id)).every(e => !e.found && e.info === null),
    'the six teasing entries follow the birthday; not found yet: no facts (the UI shows a question or a neutral hint)');
}

/* ---------- 11. repair survives garbage ---------- */
section('repair / valid');
{
  for (const g of [null, undefined, 'Koxa', 42, NaN, [], [1, 2], true, () => 1]) {
    let r; try { r = E.repair(g); ok(r === null, `repair(${String(g)}) = null`); } catch (e) { ok(false, `repair(${String(g)}) threw ${e.message}`); }
    ok(E.valid(g) === false, `valid(${String(g)}) = false`);
  }
  const base = E.create(7, at(2026, 11, 12, 10), 'Koxa');
  E.act(base, 'feed', 'tuna', base.t); E.advance(base, base.t + 30 * H); friend(base); E.act(base, 'letOut', null, base.t);
  const GARBAGE = [null, 'x', NaN, Infinity, -Infinity, 1e308, -1e308, [], {}, true, -5, '<b>', 2 ** 53, { kind: 'plague' }, [1, 2, 3]];
  const paths = [];
  (function walk(o, p) { for (const k of Object.keys(o)) { paths.push(p.concat(k)); if (o[k] && typeof o[k] === 'object') walk(o[k], p.concat(k)); } })(base, []);
  paths.push(['ill'], ['off'], ['needs', 'extra'], ['__proto__']);
  let survived = 0;
  for (const p of paths) for (const g of GARBAGE) {
    const s = clone(base);
    let o = s; for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = g;
    try {
      const r = E.repair(s);
      if (p.length === 1 && p[0] === 't' && r === null) { ok(false, 't garbage with a good born must survive'); continue; }
      ok(r === s, `repair ${p.join('.')} = ${String(g)} keeps the object`);
      if (r.born === base.born) ok(r.traits.favFood === base.traits.favFood || p.includes('traits'), `${p.join('.')}: Koxa's traits kept`);
      invariants(r, `repair ${p.join('.')} = ${String(g)}`);
      E.advance(r, r.t + 3 * H); E.act(r, 'feed', 'kibble', r.t + 3 * H); E.act(r, 'stroke', null, r.t);
      invariants(r, `after repair ${p.join('.')} = ${String(g)}`);
      survived++;
    } catch (e) { ok(false, `repair ${p.join('.')} = ${String(g)} threw ${e.stack}`); }
  }
  console.log(`  ${survived} corrupted states repaired`);
  const bare = { t: at(2026, 1, 1) };
  ok(E.valid(bare) && bare.needs && bare.traits && bare.diary.birthday === bare.born, 'a state with only a time is repaired');
  const noT = { needs: {} };
  ok(E.repair(noT) === null && E.repair({ needs: {} }, at(2026, 1, 1)) !== null, 'no time at all: null, unless now is given');
  const old = { v: 1, seed: 5, n: 0, t: at(2026, 11, 10), born: at(2026, 11, 10), needs: { food: 80, water: 80, energy: 80, fun: 70, love: 70, litter: 100, coat: 100 }, pamlsky: 5 };
  ok(E.valid(old) && old.needs.food === 80 && old.pamlsky === 5 && old.born === at(2026, 11, 10), 'the Phase 0 stub save is upgraded, its values kept');
  const huge = clone(base); huge.t = 1e300; huge.born = 1e300;
  ok(E.repair(huge) === null, 'impossible times: unusable');
}

/* ---------- 12. actions: the skeleton UI calls and the rules of §4 and §6 ---------- */
section('Actions');
{
  const t0 = at(2026, 11, 12, 10), st = E.create(8, t0, 'Koxa');
  st.needs.food = 30; st.needs.water = 30;
  const fe = E.act(st, 'feed', null, t0).events;
  ok(fe.some(e => e.type === 'poured' && e.food === 'kibble' && e.comes === 'run') && st.needs.food === 30 && st.bowl.kind === 'kibble' && st.bowl.amt === 35,
    'feed(null) = granule into the bowl; she runs to it, the need does not rise at the pour');
  ok(E.act(st, 'water', null, t0).events.some(e => e.type === 'refused' && e.reason === 'dishFull'), 'a full water dish: refused (dishFull)');
  st.dish = 20; const wf = E.act(st, 'water', null, t0).events.find(e => e.type === 'dishFilled');
  ok(wf && st.dish === 100 && st.needs.water === (wf.tap ? 60 : 30), 'water fills the dish; the need does not rise (unless she drinks from the tap)');
  const l0 = st.needs.love; E.act(st, 'stroke', null, t0);
  ok(st.needs.love === Math.min(100, l0 + (st.traits.spots.includes('back') ? 4 : 2)), 'stroke(null) = along the back');
  ok(E.act(st, 'feed', 'kibble', t0).events.some(e => e.type === 'refused' && e.reason === 'bowlNotEmpty'), 'a second pour while food is left: refused (bowlNotEmpty)');
  ok(E.act(st, 'dance', null, t0).events[0].type === 'refused', 'unknown action: refused');
  const r = E.advance(st, t0 + 2 * MIN).events.find(e => e.type === 'ate');
  ok(r && r.food === 'kibble' && r.gain === 35 && !r.left && st.bowl === null && st.needs.food > 64.5 && st.needs.food < 65, `she ate the bowl within 2 min (${st.needs.food})`);
  // grumpy: the belly always bites
  const g = E.create(8, t0, 'Koxa'); Object.assign(g.needs, { food: 30, water: 30, fun: 30, love: 30 });
  ok(E.mood(g) === 'grumpy', 'grumpy set up');
  let bites = 0; for (let i = 0; i < 20; i++) { g.needs.love = 30; if (E.act(g, 'stroke', { region: 'belly' }, t0).events.some(e => e.type === 'bite')) bites++; }
  ok(bites === 20, 'grumpy: the belly always bites');
  // sad: toys ignored about half the time, stroking gives half
  const s = E.create(9, t0, 'Koxa'); Object.assign(s.needs, { food: 5, water: 5, fun: 5, love: 5, energy: 80 });
  ok(E.mood(s) === 'sad', 'sad set up');
  let ign = 0; for (let i = 0; i < 200; i++) { s.needs.fun = 5; s.needs.energy = 80; if (E.act(s, 'play', 'mouse', t0).events.some(e => e.type === 'ignore')) ign++; }
  ok(ign > 70 && ign < 130, `sad: ignores toys ~50 % (${ign}/200)`);
  const lv = s.needs.love = 5; E.act(s, 'stroke', { region: 'tail', along: true, speed: 300 }, t0);
  ok(s.needs.love === lv + 1, `sad: stroking gives half (${lv} → ${s.needs.love})`);
  // against the fur, too fast
  const a = E.create(10, t0, 'Koxa'); a.needs.love = 50;
  ok(E.act(a, 'stroke', { region: 'back', along: false, speed: 300 }, t0).events.some(e => e.type === 'earsBack') && a.needs.love === 49, 'against the fur: ears back, love −1');
  ok(E.act(a, 'stroke', { region: 'back', along: true, speed: 2000 }, t0).events.some(e => e.type === 'earsBack' && e.rough), 'too fast: rough');
  ok(E.act(a, 'stroke', { region: 'back', along: true, speed: 50 }, t0).events.length === 0 && a.needs.love === 48, 'too slow: nothing');
  // pick up: wriggles when unhappy or tired
  const p = E.create(11, t0, 'Koxa');
  ok(E.act(p, 'pickUp', null, t0).events.some(e => e.type === 'held') && E.act(p, 'putDown', 'window', t0).events.some(e => e.type === 'put' && e.place === 'window'), 'pick up and put down');
  p.needs.energy = 10;
  ok(E.act(p, 'pickUp', null, t0).events.some(e => e.type === 'wriggle'), 'tired: she wriggles free');
  ok(E.act(p, 'putDown', null, t0).events.some(e => e.type === 'refused'), 'put down when not held: refused');
  // scratching, brushing, litter, treats
  const q = E.create(12, t0, 'Koxa'); q.needs.love = 20;
  E.act(q, 'scratch', { region: 'ears', seconds: 2 }, t0);
  ok(q.needs.love === 28, 'scratching behind the ears +4/s');
  q.needs.coat = 50; E.act(q, 'brush', null, t0);
  ok(q.needs.coat === 75, 'brushing +25');
  q.needs.litter = 10; E.act(q, 'cleanLitter', null, t0);
  ok(q.needs.litter === 100 && E.act(q, 'cleanLitter', null, t0).events[0].type === 'refused', 'clean litter = 100');
  const tr = E.create(13, t0, 'Koxa'); tr.pamlsky = 0;
  ok(E.act(tr, 'treat', null, t0).events.some(e => e.type === 'refused'), 'no pamlsky: no treat');
  E.consumeTreats(tr, 3, t0);
  ok(tr.pamlsky === 3 && E.act(tr, 'treat', null, t0).events.some(e => e.type === 'treat') && tr.pamlsky === 2, 'launcher pamlsky arrive; a treat costs 1');
  ok(E.consumeTreats(tr, 'x', t0).events.length === 0 && tr.pamlsky === 2, 'consumeTreats ignores garbage');
  // outside: not in the room
  const o = friend(E.create(14, t0, 'Koxa')); E.act(o, 'letOut', null, t0);
  ok(E.act(o, 'stroke', null, t0).events.some(e => e.type === 'refused') && E.act(o, 'cleanLitter', null, t0).events.length >= 0, 'outside: no stroking');
  let back = null; for (let t = t0; !back && t < t0 + 10 * H; t += 10 * MIN) back = E.advance(o, t).events.find(e => e.type === 'back');
  ok(back && back.minutes >= 120 && back.minutes <= 8 * 60 + 10, `she comes home by herself after 2–8 h (${back && back.minutes} min)`);
  // the bond: levels never lost
  const bnd = E.create(15, t0, 'Koxa'); bnd.bond = L1 - 1;
  bnd.needs.food = 20;
  const lu = feedNow(bnd, 'kibble', t0).find(e => e.type === 'levelUp');
  ok(lu && lu.level === 1 && !('name' in lu) && E.bondLevel(bnd).next === L2, 'a satisfied want +1 bond (at the end of the meal), level up');
  E.advance(bnd, bnd.t + 5 * D);
  ok(bnd.bond >= L1 && bnd.lvl === 1, 'bond never falls below a level reached');
  // sleeping: refused, phases
  const z = E.create(16, at(2026, 11, 12, 21), 'Koxa'); E.advance(z, at(2026, 11, 13, 2));
  ok(z.asleep && E.act(z, 'play', 'mouse', z.t).events.some(e => e.type === 'refused' && e.reason === 'asleep'), 'asleep at night; play refused');
  E.advance(z, at(2026, 11, 13, 7));
  ok(!z.asleep, 'awake in the morning (lively at dawn)');
  // rename
  E.rename(z, '  Micka  '); ok(z.name === 'Micka' && E.act(z, 'dance', null, z.t).events.length === 1, 'rename');
  E.rename(z, ''); ok(z.name === 'Koxa', 'an empty name = Koxa');
  // the constants cannot be changed by mistake
  try { E.FOODS.kibble.gain = 99; } catch (e) {}
  ok(E.FOODS.kibble.gain === 35, 'constants are frozen');
}

/* ---------- 13. balance: two visits a day with basic care, mood sampled every hour ---------- */
section('Balance (hourly samples)');
// basic care at one moment: fill the bowl (once: a second pour waits until she ate it), the water dish, clean the
// litter, 10 strokes, one play
function basicCare(st, t, plays = 1) {
  E.act(st, 'feed', 'kibble', t);
  E.act(st, 'water', null, t); E.act(st, 'cleanLitter', null, t);
  for (let i = 0; i < 10; i++) E.act(st, 'stroke', { region: 'back', along: true, speed: 300 }, t);
  for (let i = 0; i < plays; i++) E.act(st, 'play', 'mouse', t);
  return t;
}
// a visit: fill the bowl until she leaves some (each pour waits 2 min for her meal), then basic care; returns the time
function visitCare(st, t, plays = 1) { return basicCare(st, feedUp(st, t, 'kibble', 90), plays); }
// visits at the given local hours for `days` days; returns hourly mood shares, illnesses, weight range
function visitRun(seed, hours, days, plays = 1, once = false) {
  const t0 = at(2026, 9, 1, 7), st = E.create(seed, t0, 'Koxa');
  const c = { happy: 0, calm: 0, grumpy: 0, sad: 0 }; let n = 0, ill = 0, minW = 9, maxW = 0;
  for (let t = t0 + H; t <= t0 + days * D; t += H) {
    for (const e of E.advance(st, t).events) if (e.type === 'ill') ill++;
    if (hours.includes(new Date(t).getHours())) (once ? basicCare : visitCare)(st, t, plays);
    c[E.mood(st)]++; n++; minW = Math.min(minW, st.weight); maxW = Math.max(maxW, st.weight);
  }
  return { st, ill, minW, maxW, sad: c.sad / n, good: (c.happy + c.calm) / n, c, n };
}
for (const seed of [3, 61, 1234]) {
  const r = visitRun(seed, [8, 20], 60);
  ok(r.sad < 0.1 && r.good > 0.7 && r.ill === 0 && r.minW >= 3.8 && r.maxW <= 4.6,
    `seed ${seed}: 2×/day (8, 20) basic care, 60 days: happy+calm ${Math.round(100 * r.good)} %, sad ${Math.round(100 * r.sad)} %, ill ${r.ill}×, weight ${r.minW}–${r.maxW}`);
  const r0 = visitRun(seed, [8, 20], 30, 0);
  ok(r0.sad < 0.1 && r0.ill === 0, `seed ${seed}: 2×/day without play: sad ${Math.round(100 * r0.sad)} %, never ill`);
  // the bowl (2026-11-17): one bowl of granule at each of two visits is enough; one a day is neglect
  const r1 = visitRun(seed, [8, 20], 60, 1, true);
  ok(r1.sad < 0.1 && r1.good > 0.9 && r1.ill === 0 && r1.minW >= 4.0, `seed ${seed}: one bowl of granule at 8 and 20, 60 days: happy+calm ${Math.round(100 * r1.good)} %, never ill, ${r1.minW}–${r1.maxW} kg`);
  const r2 = visitRun(seed, [8], 30, 1, true);
  ok(r2.sad > 0.5 && r2.ill > 0 && r2.minW < 4.0, `seed ${seed}: one bowl a day: sad ${Math.round(100 * r2.sad)} %, ill ${r2.ill}×, thinner (${r2.minW} kg)`);
}
{
  // neglect still shows: four days of nothing while the app is open, and four days away
  const t0 = at(2026, 9, 1, 8), st = E.create(5, t0, 'Koxa'); basicCare(st, t0);
  let ill = 0; for (let t = t0 + H; t <= t0 + 4 * D; t += H) for (const e of E.advance(st, t).events) if (e.type === 'ill') ill++;
  ok(E.mood(st) === 'sad' && ill >= 1 && st.weight < 4.2, `4 days of nothing (app open): sad, ill ${ill}×, thinner ${st.weight}`);
  const a = E.create(5, t0, 'Koxa'); basicCare(a, t0); const w = a.weight; E.advance(a, t0 + 5 * D);
  ok(E.mood(a) === 'sad' && E.health(a).offended && a.weight < w, `5 days away: sad, offended, thinner (${w} → ${a.weight})`);
}

/* ---------- 14. regressions from the independent review (2026-11-12) ---------- */
section('Review regressions');
{
  // 1. the clock set forward and corrected leaves no future moments
  const t0 = at(2026, 11, 12, 10);
  const a = E.create(5, t0, 'Koxa');
  E.advance(a, t0 + 4 * D); E.advance(a, t0 + 10 * MIN); E.valid(a);
  ok(a.off && a.off.until - a.t <= D && a.litterAt - a.t <= 9 * H && a.wokeAt <= a.t, '#1 +4 days and back: offended at most 24 h more, no future timers');
  E.advance(a, t0 + 25 * H); ok(!E.health(a).offended, '#1 +4 days and back: not offended a day later');
  const b = E.create(5, t0, 'Koxa');
  E.advance(b, at(2100, 1, 1)); E.advance(b, t0 + H); E.valid(b);
  ok(b.off.until - b.t <= D && b.bday <= 2026 && b.day.key <= 20261112 && b.born <= b.t && Object.values(b.diary).every(v => v <= b.t), '#1 2100 and back: nothing left in the future');
  const c = E.create(5, t0, 'Koxa'); c.traits.fear = 'vacuum';
  E.advance(c, t0 + 20 * H); E.act(c, 'vacuum', null, t0 + 20 * H); E.advance(c, t0 + 5 * MIN); E.valid(c);
  ok(c.scared - c.t <= 2 * H, '#1 scared at a wrong clock: at most 2 h after the correction');
  let slept = false; for (let t = t0 + 10 * MIN; t < t0 + 22 * H; t += 10 * MIN) { E.advance(c, t); slept = slept || c.asleep; }
  ok(slept, '#1 she sleeps again after the correction');
  const d = E.create(5, t0, 'Koxa'); E.consumeTreats(d, 20, t0 + 2 * D); for (let i = 0; i < 13; i++) E.act(d, 'treat', null, t0 + 2 * D);
  ok(d.ill && d.ill.kind === 'tummy', '#1 setup: ill at the wrong clock');
  E.advance(d, t0 + MIN); E.valid(d);
  ok(E.health(d).illDaysLeft <= 4 && d.ill.since <= d.t, '#1 ill.since moved back with the clock');
  E.advance(d, d.t + 4 * D + H); ok(!d.ill, '#1 the illness still ends by itself');
  const e = E.create(5, t0, 'Koxa'); Object.assign(e, { off: { until: t0 + 400 * D, turned: false }, scared: t0 + 400 * D, ill: { kind: 'cold', since: t0 + 400 * D }, heldAt: t0 + D, pill: 20991231, bday: 2099 });
  E.repair(e);
  ok(e.off === null && e.scared === 0 && e.ill.since === t0 && e.heldAt === 0 && e.pill === 0 && e.bday === 2026, '#1 repair clamps moments relative to t');
  // 2. a clock before 2000 (or after 2200) is ignored like NaN
  const f = E.create(5, t0, 'Koxa'); E.advance(f, t0 + 5 * MIN);
  E.advance(f, 0); E.advance(f, Date.UTC(1999, 0, 1)); E.act(f, 'feed', 'kibble', 0); E.advance(f, Date.UTC(2300, 0, 1));
  ok(f.t === t0 + 5 * MIN, '#2 a clock at 1970/1999/2300 changes nothing');
  const g = clone(f); E.valid(g); const rg = E.advance(g, t0 + 10 * MIN);
  ok(!rg.events.some(x => x.type === 'offended') && !E.health(g).offended, '#2 no absence penalty after a momentary 1970 clock');
  // 3. a longer absence is never better than a shorter one
  let prev = null, mono = true, sick = [];
  for (const gap of [12, 18, 24, 30, 36, 48, 60, 71, 72, 73, 96, 168, 720]) {
    const s = E.create(3, at(2026, 9, 1, 18), 'Koxa'); basicCare(s, s.t);
    E.advance(s, s.t + gap * H);
    const cur = { gap, mood: E.moodValue(s), w: s.weight, off: E.health(s).offended };
    if (s.ill) sick.push(gap);
    if (prev && (cur.mood > prev.mood + 5 || cur.w > prev.w + 0.03 || (prev.off && !cur.off))) { mono = false; console.log('    not monotonic', prev, cur); }
    ok(cur.off === gap > 72, `#3 away ${gap} h: offended only over 72 h`);
    prev = cur;
  }
  ok(mono, '#3 mood, weight and offence never better after a longer absence');
  ok(sick.length === 0, `#3 well cared for before leaving: never ill after any absence (${sick.join(', ')})`);
  ok(visitRun(3, [8], 30).ill === 0, '#3 a visit every 24 h: never ill');
  // 4. weight moves back to normal
  const thin = (() => { const t1 = at(2026, 9, 1, 7), s = E.create(3, t1, 'Koxa'); s.weight = 3.0;
    for (let t = t1 + H; t <= t1 + 30 * D; t += H) { E.advance(s, t); if ([8, 20].includes(new Date(t).getHours())) visitCare(s, t); } return s; })();
  ok(thin.weight >= 4.0 && !E.health(thin).thin, `#4 a thin cat recovers with care 2×/day (3.0 → ${thin.weight} in 30 days)`);
  const fed = visitRun(3, [7, 11, 15, 19, 22], 60);
  ok(fed.maxW <= 4.5, `#4 feeding 5×/day never makes her heavier than 4.5 (${fed.maxW})`);
  const tr = E.create(3, at(2026, 9, 1, 8), 'Koxa'); tr.weight = 5.2; E.advance(tr, tr.t + H);
  for (let d2 = 0; d2 < 40; d2++) { const t = at(2026, 9, 2 + d2, 8); E.advance(tr, t); visitCare(tr, t); E.advance(tr, t + 12 * H); visitCare(tr, t + 12 * H); }
  ok(tr.weight <= 4.6, `#4 chubby without treats slims back (5.2 → ${tr.weight})`);
  // 5. no flea loop; the litter box and the coat are told apart
  let vet = 0; const fl = E.create(3, at(2026, 9, 1, 8), 'Koxa');
  for (let d2 = 0; d2 < 30; d2++) for (const h of [7, 22]) {
    const t = at(2026, 9, 1 + d2, h); E.advance(fl, t);
    feedUp(fl, t);
    E.act(fl, 'water', null, fl.t); E.act(fl, 'cleanLitter', null, fl.t);
    for (let i = 0; i < 10; i++) E.act(fl, 'stroke', null, fl.t);
    if (fl.ill) { fl.pamlsky = 99; E.act(fl, 'vetCure', { won: true }, fl.t); vet++; }
  }
  ok(vet <= 1, `#5 2×/day (7, 22) without brushing: vet ${vet}× in 30 days`);
  const fc = E.create(3, t0, 'Koxa'); fc.ill = { kind: 'fleas', since: t0 }; fc.needs.coat = 0;
  E.act(fc, 'vetCure', { won: true }, t0); ok(fc.needs.coat >= 60, '#5 the vet leaves her coat at 60 or more after fleas');
  const wl = E.create(3, t0, 'Koxa'); Object.assign(wl.needs, { litter: 5, coat: 90 });
  const wc = E.create(3, t0, 'Koxa'); Object.assign(wc.needs, { litter: 100, coat: 5 });
  ok(E.wants(wl) === 'litter' && E.wants(wc) === 'coat' && E.needs(wl).litter === 5 && E.needs(wc).clean === 5, '#5 wants litter / coat apart; needs() gives both and clean');
  // 6. "budí ráno" wakes her only between 5:00 and 5:59
  let seed6 = 1; while (E.create(seed6, t0, 'K').traits.quirk !== 'wakesEarly') seed6++;
  const q = E.create(seed6, at(2026, 11, 12, 21, 30), 'Koxa'); q.needs.energy = 80;
  const wakes = [];
  for (let t = q.t + 5 * MIN; t <= at(2026, 11, 13, 7); t += 5 * MIN) for (const x of E.advance(q, t).events) if (x.type === 'wake') wakes.push(new Date(t).getHours());
  ok(wakes.length >= 1 && wakes[0] === 5, `#6 wakesEarly: first wake at 5:xx (${wakes.join(', ')})`);
  // 7. the bond cannot be farmed
  const bf = E.create(4, t0, 'Koxa'); Object.assign(bf.needs, { food: 90, water: 90, fun: 90, energy: 90, litter: 100, coat: 90, love: 39 });
  for (let i = 0, t = t0; i < 600; i++) { t += 500; E.act(bf, 'stroke', { region: 'tail', along: true, speed: 300 }, t); E.act(bf, 'stroke', { region: 'tail', along: false, speed: 300 }, t); E.act(bf, 'stroke', { region: 'tail', along: false, speed: 300 }, t); }
  ok(bf.bond <= 1, `#7 1800 strokes in 5 minutes: bond ${bf.bond}`);
  // 8. no pill while she is outside
  const pl = E.create(14, t0, 'Koxa'); pl.pill = 20261112; friend(pl); E.act(pl, 'letOut', null, t0);
  const rp = E.act(pl, 'pill', null, t0 + MIN).events;
  ok(rp.some(x => x.type === 'refused' && x.reason === 'outside') && pl.pill === 20261112, '#8 pill refused outside');
  // minor: the morning quirk only when she is home and awake
  const mq = E.create(seed6, at(2026, 11, 12, 6, 30), 'Koxa'); mq.out = { since: mq.t, until: mq.t + 3 * H };
  ok(!E.act(mq, 'call', null, mq.t).events.some(x => x.type === 'quirk') && mq.cnt.quirk === 0, 'minor: wakesEarly not seen while she is outside');
  // minor: pickUp works after she turned her back once
  const pu = E.create(6, t0, 'Koxa'); Object.assign(pu.needs, { food: 100, water: 100, fun: 100, love: 100, energy: 100 }); pu.off = { until: t0 + D, turned: false };
  const w1 = E.act(pu, 'pickUp', null, t0).events.some(x => x.type === 'wriggle');
  E.act(pu, 'call', null, t0);
  ok(w1 && E.act(pu, 'pickUp', null, t0).events.some(x => x.type === 'held'), 'minor: offended: wriggles until she turned her back once, then can be held');
  // minor: frequent acts do not lose the small falls to rounding
  const ra = E.create(7, t0, 'Koxa'), rb = E.create(7, t0, 'Koxa');
  E.advance(ra, t0 + 10 * MIN); for (let t = t0 + 1000; t <= t0 + 10 * MIN; t += 1000) E.advance(rb, t);
  ok(Math.abs(ra.needs.food - rb.needs.food) < 1e-3 && rb.needs.food < 80, `minor: 1-second ticks fall like one advance (${ra.needs.food} vs ${rb.needs.food})`);
}

/* ---------- 15. integration with the UI (2026-11-12) ---------- */
section('UI integration');
{
  const t0 = at(2026, 11, 12, 10);
  // body regions: exactly Art's strokable regions; favourite spots only among them
  const ART = ['head', 'chin', 'ears', 'back', 'tail', 'paws', 'belly', 'tailBase'];
  ok(Object.keys(E.REGIONS).every(r => ART.includes(r)), `every engine region can be stroked (${Object.keys(E.REGIONS)})`);
  let spotsOk = true;
  for (let s = 0; s < 500; s++) if (!E.create(s, t0, 'K').traits.spots.every(r => ['chin', 'ears', 'head', 'back', 'tailBase'].includes(r))) spotsOk = false;
  ok(spotsOk, 'favourite spots are always chin, ears, head, back or tailBase');
  const p = E.create(5, t0, 'Koxa'); p.needs.love = 50;
  const ep = E.act(p, 'stroke', { region: 'paws', along: true, speed: 300 }, t0).events;
  const eq = E.act(p, 'stroke', { region: 'paw', along: true, speed: 300 }, t0).events;
  const es = E.act(p, 'stroke', { region: 'side', along: true, speed: 300 }, t0).events;
  ok(!ep.some(e => e.type === 'refused') && !eq.some(e => e.type === 'refused') && !es.some(e => e.type === 'refused') && p.needs.love > 50, "'paws' strokes; 'paw' and 'side' are accepted as aliases");
  // a new cat adopted in the afternoon stays awake for the first 2 hours
  for (const h of [13, 14, 15, 16]) {
    const n = E.create(9, at(2026, 11, 12, h, 20), 'Koxa');
    const born = n.t; let slept = false; for (let t = born + 10 * MIN; t <= born + 2 * H - MIN; t += 10 * MIN) { E.advance(n, t); slept = slept || n.asleep; }
    const r = E.act(n, 'play', 'mouse', n.t).events;
    ok(!slept && r.some(e => e.type === 'played'), `adopted at ${h}:20: awake for 2 h and plays`);
  }
  const night = E.create(9, at(2026, 11, 12, 22, 30), 'Koxa'); E.advance(night, at(2026, 11, 13, 2));
  ok(night.asleep, 'adopted at night: she still sleeps that night');
  // favourite food: with granule only (Etapa 1) the entry stays a question
  const ff = E.create(5, t0, 'Koxa');
  for (let i = 0; i < 30; i++) { const t = t0 + i * 8 * H; E.advance(ff, t); E.act(ff, 'feed', 'kibble', t); }
  const entry = E.diary(ff).find(e => e.id === 'favFood');
  ok(!entry.found && entry.info === null && ff.cnt.favFood === 0, 'favourite food: granule never reveals it, the entry stays a question');
}

/* ---------- 16. the lap (SPEC §12d) ---------- */
section('Lap');
function lapCat(seed, needs) {
  const t0 = at(2026, 11, 12, 15), st = E.create(seed, t0, 'Koxa');
  Object.assign(st.needs, { food: 85, water: 85, fun: 80, love: 70, energy: 80, litter: 100, coat: 80 }, needs || {});
  return st;
}
// a session with a stroke (of the given kind) every 10 s and an advance tick every 10 s; minutes until she leaves
function lapSession(seed, needs, stroke, maxMin = 120, strokeMin = maxMin) {
  const st = lapCat(seed, needs), t0 = st.t;
  const ev0 = E.act(st, 'lapOn', null, t0).events;
  if (!ev0.some(e => e.type === 'lapOn')) return { refused: ev0 };
  let doze = false, leave = null;
  for (let t = t0 + 10000; t <= t0 + maxMin * MIN && !leave; t += 10000) {
    const r = stroke && t - t0 <= strokeMin * MIN ? E.act(st, 'stroke', stroke, t) : E.advance(st, t);
    for (const e of r.events) { if (e.type === 'lapDoze') doze = true; if (e.type === 'lapLeave') leave = e; }
    if (st.lap && st.lap.doze) break;
  }
  return { st, doze, leave, min: (st.t - t0) / MIN };
}
{
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const good = { region: 'back', along: true, speed: 300 };
  const happy = [], none = [], annoyed = [], hungry = []; let dozed = 0, stuck = 0;
  for (let s = 1; s <= 200; s++) {
    const a = lapSession(s, null, good); if (a.leave) happy.push(a.min); else if (a.doze) dozed++; else stuck++;
    const b = lapSession(s, null, null); if (b.leave) none.push(b.min); else if (!b.doze) stuck++;
    const c = lapSession(s, null, { region: 'back', along: false, speed: 300 }); if (c.leave) annoyed.push(c.min); else stuck++;
    const d = lapSession(s, { food: 20 }, good); if (d.leave) hungry.push(d.leave.reason);
  }
  console.log(`  happy with strokes: median ${med(happy).toFixed(1)} min; without strokes ${med(none).toFixed(1)} min; against the fur ${med(annoyed).toFixed(1)} min`);
  ok(med(happy) >= 1.5 && med(happy) <= 6 && med(none) < med(happy), `a happy session lasts a few minutes (median ${med(happy).toFixed(1)} min), shorter without stroking (${med(none).toFixed(1)})`);
  ok(med(annoyed) < 1.2 && annoyed.length === 200, `strokes against the fur end it quickly (median ${med(annoyed).toFixed(1)} min)`);
  ok(stuck === 0, 'she always leaves within 2 hours unless she dozes off');
  ok(hungry.filter(r => r === 'hungry').length > 150, `a hungry cat leaves because of hunger (${hungry.filter(r => r === 'hungry').length}/200)`);
  ok(JSON.stringify(lapSession(7, null, good).st) === JSON.stringify(lapSession(7, null, good).st), 'deterministic');
  // dozing: a sleepy content cat often dozes off and stays until stroked awake or the player stands up
  let dz = 0, staid = 0, woke = 0;
  for (let s = 1; s <= 100; s++) {
    const a = lapSession(s, { energy: 40 }, good, 30, 1);   // stroked for a minute, then left alone
    if (!a.doze) continue;
    dz++;
    const st = a.st, t1 = st.t;
    let left = false; for (let t = t1 + 30000; t <= t1 + 30 * MIN; t += 30000) for (const e of E.advance(st, t).events) if (e.type === 'lapLeave') left = true;
    if (!left && st.lap && st.lap.doze && E.health(st).lapDoze) staid++;
    const r = E.act(st, 'stroke', good, st.t).events;
    if (r.some(e => e.type === 'wake' && e.lap) && st.lap && !st.lap.doze) woke++;
  }
  ok(dz >= 30 && staid === dz && woke === dz, `sleepy: dozed ${dz}/100, stayed dozing 30 min ${staid}, woke by a stroke and stayed ${woke}`);
  // a dozing cat is never stuck: rested, she wakes and later leaves; with ticks every 30 s for 12 h
  let free = 0, tried = 0;
  for (let s = 1; s <= 40; s++) {
    const a = lapSession(s, { energy: 30 }, good, 30, 1); if (!a.doze) continue; tried++;
    const st = a.st, t1 = st.t;
    for (let t = t1 + 30000; t <= t1 + 12 * H && st.lap; t += 30000) E.advance(st, t);
    if (!st.lap) free++;
  }
  ok(tried > 0 && free === tried, `a dozing cat wakes rested and leaves by herself within 12 h (${free}/${tried})`);
  // her nap plan (2026-11-17): rested (energy 85) but with her nap due in 10 min she dozes off on the lap; with the nap
  // 3 h away she does not; a doze of 15 min or more is her nap: the next one is planned from its end
  {
    const napLap = (seed, inMin) => {
      const s = E.create(seed, at(2026, 11, 12, 9), 'Koxa'); s.t = at(2026, 11, 12, 13); s.asleep = false; s.wokeAt = s.t - H;
      Object.assign(s.needs, { food: 85, water: 85, fun: 80, love: 70, energy: 85, litter: 100, coat: 80 }); s.dish = 0;
      s.napAt = s.t + inMin * MIN; E.repair(s);
      E.act(s, 'lapOn', null, s.t); E.act(s, 'stroke', good, s.t + 5000);
      let doze = 0; const s0 = s.t;
      for (let x = s0 + 10000; x <= s0 + 30 * MIN && s.lap && !doze; x += 10000) if (E.advance(s, x).events.some(e => e.type === 'lapDoze')) doze = x;
      return { s, doze };
    };
    let soon = 0, far = 0, counted = 0, untilOk = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const a = napLap(seed, 10), b = napLap(seed, 180);
      if (a.doze) {
        soon++;
        const st = a.s, until = E.health(st).wakeAt, d0 = st.t;
        const dz0 = st.lap.dozeAt; if (dz0 <= a.doze && until >= dz0 + 45 * MIN && until <= dz0 + 90 * MIN) untilOk++;
        let woke = 0; for (let x = d0 + 30000; x <= d0 + 2 * H && !woke; x += 30000) if (E.advance(st, x).events.some(e => e.type === 'wake' && e.lap)) woke = x;
        if (woke && st.lap && st.wokeAt === until && st.napAt >= st.wokeAt + 45 * MIN) counted++;
        invariants(st, 'lap nap');
      }
      if (b.doze) far++;
    }
    ok(soon >= 30 && far <= 2, `on the lap near her nap time she dozes off (${soon}/40), with the nap 3 h away hardly (${far}/40)`);
    ok(untilOk === soon && counted === soon, `the doze lasts 45–90 min (health().wakeAt) and counts as her nap (${counted}/${soon})`);
  }
  // a long advance (the app closed) ends the lap
  const lg = lapCat(3); E.act(lg, 'lapOn', null, lg.t); lg.lap.doze = true;
  const rl = E.advance(lg, lg.t + 2 * H);
  ok(!lg.lap && !E.health(lg).lap && rl.events.some(e => e.type === 'lapLeave' && e.reason === 'away'), 'a 2-hour advance ends the lap (away), even dozing');
  // refusals
  const t0 = at(2026, 11, 12, 15);
  const cases = [
    ['asleep', s => { s.asleep = true; s.sleepAt = t0; }, 'refused'], ['outside', s => { s.out = { since: t0, until: t0 + 3 * H }; }, 'refused'],
    ['offended', s => { s.off = { until: t0 + D, turned: false }; }, 'wriggle'], ['tummy', s => { s.ill = { kind: 'tummy', since: t0 }; }, 'wriggle'],
    ['scared', s => { s.scared = t0 + H; }, 'wriggle'], ['very hungry', s => { s.needs.food = 10; }, 'wriggle'], ['very thirsty', s => { s.needs.water = 5; }, 'wriggle'],
  ];
  for (const [nm, set, type] of cases) {
    const s = lapCat(4); set(s); const r = E.act(s, 'lapOn', null, t0).events;
    ok(r.some(e => e.type === type) && !s.lap, `lapOn when ${nm}: ${type}`);
  }
  // on the lap: love ×1.5, purrs, lapOff, other actions stand up, health
  const l = lapCat(5); l.needs.love = 40; E.act(l, 'lapOn', null, t0);
  ok(E.health(l).lap && E.health(l).lapSince === t0, 'health: lap and lapSince');
  const pr = E.act(l, 'stroke', { region: 'tail', along: true, speed: 300 }, t0).events;
  ok(l.needs.love === 43 && pr.some(e => e.type === 'purr'), 'on the lap: love ×1.5 and a purr');
  const of = E.act(l, 'lapOff', null, t0).events;
  ok(of.some(e => e.type === 'lapOff') && !l.lap && E.act(l, 'lapOff', null, t0).events[0].type === 'refused', 'lapOff; again: refused');
  E.act(l, 'lapOn', null, t0); l.needs.food = 50;
  const fe = E.act(l, 'feed', 'kibble', t0).events;
  ok(fe[0].type === 'lapOff' && fe.some(e => e.type === 'poured' && e.comes) && !l.lap, 'feeding means standing up first; she comes to the bowl');
  // repair
  const g = lapCat(6); E.act(g, 'lapOn', null, t0); const c = clone(g); E.repair(c);
  ok(JSON.stringify(c) === JSON.stringify(g), 'a lap state is canonical');
  g.lap = { since: 'x', annoy: NaN }; E.repair(g); ok(g.lap === null, 'a broken lap is dropped');
}

/* ---------- 17. outside: weather, the garden, the tree, walks, the beds (SPEC §12e) ---------- */
section('Weather');
{
  const st = E.create(42, at(2026, 1, 1), 'Koxa');
  const count = { winter: {}, spring: {}, summer: {}, autumn: {} }, days = { winter: 0, spring: 0, summer: 0, autumn: 0 };
  for (let d = 0; d < 365 * 3; d++) {
    const t = at(2026, 1, 1 + d, 12), s = E.season(t), w = E.weather(t, st);
    days[s]++; count[s][w] = (count[s][w] || 0) + 1;
    if (E.weather(t, st) !== w || E.weather(at(2026, 1, 1 + d, 8), st) !== w) ok(false, 'weather is the same all day and deterministic');
  }
  const p = (s, w) => (count[s][w] || 0) / days[s];
  ok(p('winter', 'snow') > 0.15 && p('winter', 'snow') < 0.35 && !count.spring.snow && !count.summer.snow && !count.autumn.snow, `snow only in winter (${Math.round(100 * p('winter', 'snow'))} % of winter days)`);
  ok(p('spring', 'rain') > 0.15 && p('spring', 'rain') < 0.4 && p('autumn', 'rain') > 0.2 && p('autumn', 'rain') < 0.45, `rain some spring and autumn days (${Math.round(100 * p('spring', 'rain'))} %, ${Math.round(100 * p('autumn', 'rain'))} %)`);
  ok(p('summer', 'clear') > 0.5 && Object.keys(E.WEATHERS).join() === 'clear,cloudy,rain,snow', `mostly clear summers (${Math.round(100 * p('summer', 'clear'))} %)`);
  ok(E.weather(at(2026, 4, 1), null) === E.weather(at(2026, 4, 1), { seed: 0 }) && E.weather(NaN) === 'clear', 'weather without a cat or with a bad time');
  // a storm day is a rainy day
  let stormRain = true;
  for (let d = 0; d < 120; d++) {
    const s = E.create(7, at(2026, 5, 1 + d, 13), 'Koxa');
    const r = E.advance(s, at(2026, 5, 1 + d, 21));
    if (r.events.some(e => (e.type === 'scared' || e.type === 'curious') && e.what === 'storm') && E.weather(at(2026, 5, 1 + d, 15), s) !== 'rain') stormRain = false;
  }
  ok(stormRain, 'a storm day has rainy weather');
}
section('Garden');
// the first day from t (at hour h) whose weather is w
function dayWith(st, w, from, h = 10) { for (let d = 0; d < 400; d++) { const t = from + d * D, x = new Date(t); const u = new Date(x.getFullYear(), x.getMonth(), x.getDate(), h).getTime(); if (E.weather(u, st) === w) return u; } return null; }
function gardenCat(seed, t) {
  const st = E.create(seed, t - 3 * H, 'Koxa');
  Object.assign(st.needs, { food: 90, water: 90, fun: 30, love: 70, energy: 90, litter: 100, coat: 80 });
  E.advance(st, t); st.asleep = false; st.wokeAt = t; Object.assign(st.needs, { food: 90, water: 90, fun: 30, energy: 90 });
  return st;
}
{
  const probe = E.create(11, at(2026, 4, 1), 'K');
  const clear = dayWith(probe, 'clear', at(2026, 4, 1)), rain = dayWith(probe, 'rain', at(2026, 4, 1)), snow = dayWith(probe, 'snow', at(2026, 12, 1));
  // a clear day: fun rises fast, the coat suffers a little, love does not fall at the rate of being alone
  const g = gardenCat(11, clear), f0 = g.needs.fun, c0 = g.needs.coat;
  const r = E.act(g, 'goGarden', null, clear).events;
  ok(r.some(e => e.type === 'garden' && e.weather === 'clear') && E.health(g).garden, 'goGarden: garden event with the weather');
  for (let t = clear + MIN; t <= clear + 30 * MIN; t += MIN) { E.advance(g, t); if (g.yard && g.yard.tree) E.act(g, 'fetchDown', null, t); }
  ok(g.needs.fun >= f0 + 4 && g.needs.coat < c0, `30 min outside: fun ${f0} → ${g.needs.fun.toFixed(1)}, coat ${c0} → ${g.needs.coat.toFixed(1)}`);
  ok(E.act(g, 'goHouse', null, g.t).events.some(e => e.type === 'house') && !E.health(g).garden, 'goHouse');
  ok(E.act(g, 'goHouse', null, g.t).events[0].type === 'refused', 'goHouse when not in the garden: refused');
  // rain: wet, grumpy for 2 h
  const w = gardenCat(11, rain), m0 = E.moodValue(w);
  const rw = E.act(w, 'goGarden', null, rain).events;
  ok(rw.some(e => e.type === 'wet') && E.health(w).wet && E.moodValue(w) <= m0 - 15, `rain: wet at once, mood ${m0} → ${E.moodValue(w)}`);
  E.act(w, 'goHouse', null, rain + 5 * MIN); E.advance(w, rain + 90 * MIN);
  ok(E.health(w).wet, 'still wet 1.5 h later'); E.advance(w, rain + 3 * H); ok(!E.health(w).wet, 'dry after 2 h');
  // snow: paw prints once
  const sn = gardenCat(12, snow); const rs = E.act(sn, 'goGarden', null, snow).events;
  for (let t = snow + MIN; t <= snow + 10 * MIN; t += MIN) for (const e of E.advance(sn, t).events) rs.push(e);
  ok(rs.filter(e => e.type === 'snowPaws').length === 1, 'snow: she shakes her paws once');
  // presents and the tree over many garden hours; the tree never keeps her more than 30 min
  let presents = 0, stuck = 0, longest = 0, callsMax = 0;
  for (let s = 1; s <= 60; s++) {
    const day = dayWith(E.create(s, clear, 'K'), 'clear', at(2026, 6, 1));
    const c = gardenCat(s, day); E.act(c, 'goGarden', null, day);
    let since = null;
    for (let t = day + MIN; t <= day + 4 * H; t += MIN) {
      for (const e of E.advance(c, t).events) {
        if (e.type === 'present') { presents++; if (!E.PRESENTS[e.item]) ok(false, 'a known present'); }
        if (e.type === 'climbStuck') { stuck++; since = t; }
        if (e.type === 'climbDown') { longest = Math.max(longest, t - since); since = null; }
      }
      if (!c.yard) { E.act(c, 'goGarden', null, t); }
    }
    if (since) longest = Math.max(longest, c.t - since);
  }
  ok(presents > 20 && stuck > 8 && longest <= 31 * MIN, `4 h in the garden × 60 cats: ${presents} presents, stuck ${stuck}×, never longer than 30 min (${Math.round(longest / MIN)} min)`);
  // call: down within three calls; fetchDown: at once; goHouse refused while she is up there
  for (let s = 1; s <= 20; s++) {
    const c = gardenCat(s, clear); E.act(c, 'goGarden', null, clear); c.yard.tree = { since: clear, calls: 0 };
    ok(E.act(c, 'goHouse', null, clear).events[0].type === 'refused', `#${s} goHouse refused on the tree`);
    let n = 0; while (c.yard.tree && n < 5) { E.act(c, 'call', null, clear); n++; }
    callsMax = Math.max(callsMax, n);
  }
  ok(callsMax <= 3, `call brings her down within 3 calls (max ${callsMax})`);
  const fd = gardenCat(3, clear); E.act(fd, 'goGarden', null, clear); fd.yard.tree = { since: clear, calls: 0 };
  ok(E.act(fd, 'fetchDown', null, clear).events.some(e => e.type === 'climbDown' && e.by === 'fetch') && !fd.yard.tree, 'fetchDown');
  // the player leaves: an advance over 15 min = she stays in the garden alone (letOut) and comes back by herself
  { // stuck on a branch she never falls asleep, however tired; on the ground she does
    const nap = tree => { const c = gardenCat(6, clear); E.act(c, 'goGarden', null, clear); c.needs.energy = 10; c.napAt = clear; c.yard.tree = tree ? { since: clear, calls: 0 } : null; const e = E.advance(c, clear + 60000).events; return e.some(x => x.type === 'sleep') || c.asleep; };
    ok(!nap(true) && nap(false), 'up the tree she does not fall asleep');
  }
  { const c = gardenCat(7, clear); E.act(c, 'goGarden', null, clear); c.yard.tree = { since: clear, calls: 0 }; c.asleep = true; c.sleepAt = clear; let n = 0; while (c.yard.tree && n < 5) { E.act(c, 'call', null, clear); n++; }
    ok(!c.yard.tree && !c.asleep && n <= 3, 'asleep up the tree (an older save): a call brings her down too'); }
  const al = gardenCat(4, clear); E.act(al, 'goGarden', null, clear); al.yard.tree = { since: clear, calls: 0 };
  const ra = E.advance(al, clear + H).events;
  ok(!al.yard && (al.out || ra.some(e => e.type === 'back')) && ra.some(e => e.type === 'out' && e.walk === false), 'the garden left alone: she stays outside, off the tree');
  let back = ra.find(e => e.type === 'back'); for (let t = clear + H; !back && t < clear + 5 * H; t += 10 * MIN) back = E.advance(al, t).events.find(e => e.type === 'back');
  ok(back && !back.walk && back.postcard === null && back.minutes <= 180, `she comes back by herself within 3 h, no postcard (${back && back.minutes} min)`);
  const lg = gardenCat(4, clear); E.act(lg, 'goGarden', null, clear); E.advance(lg, clear + 10 * D);
  ok(!lg.yard && !lg.out, 'a long absence: home again, nobody in the garden');
  // a cold winter night in the garden gives a cold
  const wn = E.create(5, at(2026, 12, 3, 21), 'Koxa'); E.act(wn, 'goGarden', null, wn.t);
  let cold = false; for (let t = wn.t + 10 * MIN; t <= at(2026, 12, 3, 23); t += 10 * MIN) for (const e of E.advance(wn, t).events) if (e.type === 'ill' && e.kind === 'cold') cold = true;
  ok(cold && !wn.yard, 'a winter night in the garden: a cold, and she goes in');
  ok(E.act(wn, 'goGarden', null, wn.t).events[0].type === 'refused', 'with a cold she stays home');
}
section('Walks and postcards');
{
  const t0 = at(2026, 6, 1, 10), st = E.create(8, t0, 'Koxa');
  const rr = E.act(st, 'letOut', null, t0).events[0];
  ok(rr.type === 'refused' && rr.reason === 'walkBond' && rr.level === 2 && rr.min === L2 && !st.out, `letOut below bond ${L2}: "${rr.reason}"`);
  friend(st);
  const seen = []; let presents = 0, nothing = 0, t = t0;
  for (let i = 0; i < 200; i++) {
    const d0 = new Date(t); t = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 1, 10).getTime();   // every walk at 10:00
    E.advance(st, t); st.asleep = false; st.ill = null; Object.assign(st.needs, { food: 90, water: 90, energy: 90 });
    E.act(st, 'letOut', null, t);
    let b = null; for (let k = 0; !b && k < 60; k++) { t += 10 * MIN; b = E.advance(st, t).events.find(e => e.type === 'back'); }
    if (!b) { ok(false, 'she came back from the walk'); break; }
    if (b.minutes < 120 && st.needs.energy >= 25) ok(false, `a walk lasts 2–8 h (${b.minutes})`);
    if (b.postcard !== null) seen.push(b.postcard); else if (b.present) presents++; else nothing++;
    t += H;
  }
  const r1 = seen.slice(0, 42), r2 = seen.slice(42, 84);
  ok(seen.length >= 84 && new Set(r1).size === 42 && new Set(r2).size === 42, `postcards: ${seen.length} in 200 walks; the first 42 and the next 42 never repeat`);
  ok(presents > 10 && nothing > 10, `walks also bring dárky (${presents}) or nothing (${nothing})`);
  ok(st.postcards.length === seen.length && st.postcards.every((p, i) => p.id === seen[i]) && E.postcardAt(st.seed, 0) === seen[0], 'st.postcards keeps them in order');
  const c = clone(st); c.postcards.splice(3, 1); E.repair(c);
  ok(c.postcards.length === 3, 'a broken postcard list is cut where it stops following the order (no early repeats)');
}
section('Beds');
{
  const rich = s => { s.pamlsky = 500; return s; };   // seeds cost pamlsky (tested in 'Economy')
  const sp = at(2026, 4, 6, 9), st = rich(E.create(13, sp, 'Koxa'));
  ok(E.bedCount(st) === 4 && E.act(st, 'sow', { bed: 4, crop: 'radish' }, sp).events[0].type === 'refused', '4 beds; the 5th from bond level Parťačka');
  ok(E.act(st, 'sow', { bed: 0, crop: 'cactus' }, sp).events[0].type === 'refused' && E.act(st, 'sow', { bed: 9, crop: 'radish' }, sp).events[0].type === 'refused', 'unknown crop or bed: refused');
  ok(E.act(st, 'waterBeds', null, sp).events[0].type === 'refused', 'nothing to water: refused');
  // every crop ripens after exactly its number of watered days (dry days: no growth)
  const crops = Object.keys(E.CROPS);
  crops.slice(0, 4).forEach((c, i) => ok(E.act(st, 'sow', { bed: i, crop: c }, sp).events.some(e => e.type === 'sown' && e.crop === c), `sow ${c}`));
  ok(E.act(st, 'sow', { bed: 0, crop: 'catnip' }, sp).events[0].type === 'refused', 'a bed with a plant: refused');
  const ripeDay = {}; let wateredDays = 0, t = sp;
  for (let d = 0; d < 12; d++) {
    t = at(2026, 4, 6 + d, 9); for (const e of E.advance(st, t).events) if (e.type === 'ripe') ripeDay[e.crop] = wateredDays;
    const rained = E.weather(t, st) === 'rain';
    const r = E.act(st, 'waterBeds', null, t).events;
    if (!r.some(e => e.type === 'watered') && st.beds.some(b => b && b.days < E.CROPS[b.crop].days)) ok(false, 'watering works once a day');
    if (E.act(st, 'waterBeds', null, t).events[0].type !== 'refused') ok(false, 'a second watering the same day: refused');
    wateredDays++;
    E.advance(st, at(2026, 4, 6 + d, 23, 59));
    for (const e of E.advance(st, at(2026, 4, 7 + d, 0, 5)).events) if (e.type === 'ripe') ripeDay[e.crop] = wateredDays;
    void rained;
  }
  ok(crops.slice(0, 4).every(c => ripeDay[c] === E.CROPS[c].days), `ripe after exactly their days: ${JSON.stringify(ripeDay)}`);
  const h = E.act(st, 'harvest', { bed: 3 }, t).events;
  ok(h.some(e => e.type === 'harvested' && e.crop === 'tomato') && st.pantry.tomato === 3 && st.beds[3] === null, 'harvest puts 3 tomatoes in the pantry');
  ok(E.act(st, 'harvest', { bed: 3 }, t).events[0].type === 'refused', 'an empty bed cannot be harvested');
  // dry days pause, never kill; rain waters
  const dry = rich(E.create(14, sp, 'Koxa')); E.act(dry, 'sow', { bed: 0, crop: 'carrot' }, sp);
  let dryGrowth = 0, rainy = 0;
  for (let d = 1; d <= 40; d++) { const t1 = at(2026, 4, 6 + d, 9); E.advance(dry, t1); if (E.weather(at(2026, 4, 5 + d, 12), dry) === 'rain') rainy++; }
  dryGrowth = dry.beds[0].days;
  ok(dry.beds[0] && dry.beds[0].crop === 'carrot' && dryGrowth === Math.min(4, rainy), `40 days without the can: alive, grew only on the ${rainy} rainy days (${dryGrowth})`);
  ok(E.act(dry, 'harvest', { bed: 0 }, dry.t).events.some(e => e.type === (dryGrowth >= 4 ? 'harvested' : 'refused')), 'unripe: refused');
  // winter: no sowing, no growth
  const wi = rich(E.create(15, at(2026, 11, 28, 9), 'Koxa')); E.act(wi, 'sow', { bed: 0, crop: 'tomato' }, wi.t);
  for (let d = 0; d < 20; d++) { const t1 = at(2026, 11, 28 + d, 9); E.advance(wi, t1); E.act(wi, 'waterBeds', null, t1); }
  const nov = wi.beds[0].days;
  ok(nov <= 3 && E.act(wi, 'sow', { bed: 1, crop: 'radish' }, wi.t).events[0].reason === 'bedsSnow', `Dec–Feb: no sowing, growth stops (${nov} days from November only)`);
  // šanta kočičí: zoomies at the harvest, or into the pantry when she sleeps; catnip from the pantry
  const ct = rich(E.create(16, sp, 'Koxa')); E.act(ct, 'sow', { bed: 0, crop: 'catnip' }, sp); ct.beds[0].days = 3; ct.needs.fun = 20;
  const hc = E.act(ct, 'harvest', { bed: 0 }, sp).events;
  ok(hc.some(e => e.type === 'catnip') && ct.needs.fun === 80 && !ct.pantry.catnip, 'šanta: catnip, fun +60');
  E.act(ct, 'sow', { bed: 0, crop: 'catnip' }, sp); ct.beds[0].days = 3; ct.asleep = true; ct.sleepAt = sp;
  E.act(ct, 'harvest', { bed: 0 }, sp); ok(ct.pantry.catnip === 1, 'šanta while she sleeps: into the pantry');
  ct.asleep = false; ct.needs.fun = 10;
  ok(E.act(ct, 'catnip', null, sp).events.some(e => e.type === 'catnip') && !ct.pantry.catnip && E.act(ct, 'catnip', null, sp).events[0].type === 'refused', 'catnip from the pantry, once');
  // 6 beds at Parťačka
  const bp = rich(E.create(17, sp, 'Koxa')); bp.bond = 600; bp.lvl = 3;
  ok(E.bedCount(bp) === 6 && E.act(bp, 'sow', { bed: 5, crop: 'radish' }, sp).events.some(e => e.type === 'sown'), '6 beds at bond 600');
  // repair of garden data
  const rp = clone(bp); Object.assign(rp, { beds: [{ crop: 'x' }, 5, null], pantry: { radish: -1, gold: 5, carrot: 2 }, presents: { leaf: 'x', cone: 2 }, yard: { since: 'no' }, wet: 1e20 });
  E.repair(rp);
  ok(rp.beds.length === 6 && rp.beds.every(b => b === null) && JSON.stringify(rp.pantry) === '{"carrot":2}' && JSON.stringify(rp.presents) === '{"cone":2}' && rp.yard === null && rp.wet === 0, 'repair: beds, pantry, presents, yard, wet');
  const ok2 = clone(st); E.repair(ok2); ok(JSON.stringify(ok2) === JSON.stringify(st), 'a garden state is canonical');
  // a crop on a bed that is not open yet (a broken save: beds 5–6 below Parťačka) is dropped, the open beds keep theirs
  const hb = clone(bp); hb.bond = L2; hb.lvl = 2; hb.beds[1] = clone(hb.beds[5]); hb.beds[4] = clone(hb.beds[5]);
  E.repair(hb);
  ok(E.bedCount(hb) === 4 && hb.beds.length === 6 && hb.beds[4] === null && hb.beds[5] === null && hb.beds[1] && hb.beds[1].crop === 'radish',
    'repair: crops on beds not open yet are dropped, the open ones kept');
  const hb2 = clone(hb); E.repair(hb2); ok(JSON.stringify(hb2) === JSON.stringify(hb), 'repair of the hidden beds is idempotent');
  const bp2 = clone(bp); E.repair(bp2); ok(JSON.stringify(bp2) === JSON.stringify(bp) && bp2.beds[5] && bp2.beds[5].crop === 'radish', 'repair keeps the crop on bed 6 at Parťačka');
}

/* ---------- 18. every good stroke gets a visible reaction ---------- */
section('Stroke reactions');
{
  const t0 = at(2026, 11, 12, 10), REACT = ['purr', 'content', 'tolerate', 'earsBack', 'bite'];
  const moods = { happy: { food: 95, water: 95, fun: 95, love: 95 }, calm: { food: 60, water: 60, fun: 60, love: 60 }, grumpy: { food: 30, water: 30, fun: 30, love: 30 }, sad: { food: 5, water: 5, fun: 5, love: 5 } };
  for (const [m, needs] of Object.entries(moods)) {
    let silent = 0, content = 0, n = 0;
    for (let s = 1; s <= 30; s++) {
      const st = E.create(s, t0, 'Koxa'); Object.assign(st.needs, needs, { energy: 80 });
      if (E.mood(st) !== m) { ok(false, `set up ${m}`); continue; }
      const plain = ['tail', 'paws'].concat(['back', 'head', 'chin', 'ears', 'tailBase'].filter(r => !st.traits.spots.includes(r)));
      const region = plain[s % 3];
      for (const along of [true, 'sideways']) {
        const ev = E.act(st, 'stroke', { region, along, speed: 300 }, t0).events; n++;
        if (!ev.some(e => REACT.includes(e.type))) silent++;
        if (ev.some(e => e.type === 'content')) content++;
        Object.assign(st.needs, needs);
      }
    }
    ok(silent === 0, `${m}: every along or sideways stroke on a plain spot gets a reaction (${n - silent}/${n})`);
    if (m === 'calm') ok(content === n / 2, `calm: a good stroke on a plain spot = content (${content}/${n / 2})`);
    if (m === 'grumpy' || m === 'sad') ok(content > 0 && content < n / 2, `${m}: content sometimes (${content}/${n / 2}), otherwise tolerate`);
  }
}

/* ---------- 19. Phase 3: economy, shop, minigames, tricks (SPEC §8) ---------- */
section('Economy');
{
  const t0 = at(2026, 6, 10, 10), st = E.create(20, t0, 'Koxa');
  st.needs.food = 40; st.pamlsky = 3;
  const r = E.act(st, 'feed', 'tuna', t0).events[0];
  ok(r.type === 'refused' && r.reason === 'foodFunds' && r.food === 'tuna' && r.price === 4, `tuna with 3 pamlsky: "${r.reason}"`);
  ok(E.act(st, 'feed', 'kibble', t0).events.some(e => e.type === 'poured') && st.pamlsky === 3, 'granule is free');
  st.bowl = null; st.pamlsky = 4; E.act(st, 'feed', 'tuna', t0);
  ok(st.pamlsky === 0 && st.bowl.kind === 'tuna', 'a serving of tuna costs 4');
  st.pamlsky = 8; E.act(st, 'buy', 'pouch5', t0); st.bowl = null; E.act(st, 'feed', 'pouch', t0);
  ok(st.pamlsky === 0 && st.stock.pouch === 4, 'a pack of 5 kapsičky (8): feeding takes a serving from the stock');
  for (const [crop, price] of [['radish', 3], ['carrot', 5], ['strawberry', 8], ['tomato', 9], ['catnip', 7]]) {
    const rs = E.act(st, 'sow', { bed: 0, crop }, t0).events[0];
    ok(rs.type === 'refused' && rs.reason === 'seedFunds' && rs.crop === crop && rs.price === price, `seeds without pamlsky: "${rs.reason}" ${rs.crop} ${rs.price}`);
  }
  st.pamlsky = 8; E.act(st, 'buy', 'seedsRadish', t0);
  ok(E.act(st, 'sow', { bed: 0, crop: 'radish' }, t0).events.some(e => e.type === 'sown') && st.stock.seed_radish === 2 && st.pamlsky === 0, 'a seed packet from the stock');
  st.pantry = { carrot: 3, catnip: 1 };
  const sl = E.act(st, 'sell', { crop: 'carrot', n: 2 }, t0).events.find(e => e.type === 'sold');
  ok(sl && sl.earned === 6 && st.pamlsky === 6 && st.pantry.carrot === 1, 'selling 2 carrots: 6 pamlsky');
  ok(E.act(st, 'sell', { crop: 'catnip' }, t0).events[0].type === 'refused' && E.act(st, 'sell', { crop: 'gold' }, t0).events[0].type === 'refused', 'šanta and unknown crops cannot be sold');
  st.pamlsky = 6; E.act(st, 'buy', 'sticks5', t0); const l0 = st.needs.love = 50;
  ok(E.act(st, 'treat', 'stick', t0).events.some(e => e.type === 'treat' && e.stick) && st.stock.stick === 4 && st.needs.love === l0 + 5 && st.pamlsky === 0, 'a kočičí tyčinka from the stock: love +5');
}
section('Shop');
{
  const t0 = at(2026, 6, 10, 10), st = E.create(21, t0, 'Koxa'); st.pamlsky = 1000;
  const list = E.shop(st);
  ok(list.every(i => E.SHOP.find(x => x.id === i.id).bond === 0) && !list.some(i => i.id === 'catTree'), 'level Nová: only the basic items are offered');
  ok(E.act(st, 'buy', 'catTree', t0).events[0].type === 'refused', 'the cat tree needs bond level Kamarádka');
  ok(E.act(st, 'buy', 'scratcher', t0).events.some(e => e.type === 'bought' && e.kind === 'furniture') && st.owned.scratcher && st.pamlsky === 970, 'buy a škrabadlo (30)');
  ok(E.act(st, 'buy', 'scratcher', t0).events[0].reason === 'owned', 'not twice');
  const poor = E.create(22, t0, 'Koxa'); poor.pamlsky = 5;
  ok(E.act(poor, 'buy', 'rug', t0).events[0].reason === 'price' && E.act(poor, 'buy', 'rug', t0).events[0].item === 'rug' && E.act(poor, 'buy', 'rug', t0).events[0].price === 35 && E.act(poor, 'buy', 'nothing', t0).events[0].type === 'refused', 'too expensive / unknown: refused (price, item, price)');
  ok(E.act(st, 'place', { id: 'scratcher', room: 'living', x: 3, y: -1 }, t0).events.some(e => e.type === 'placed') && JSON.stringify(st.furniture.scratcher) === '{"room":"living","x":1,"y":0}', 'place: coordinates clamped to 0–1');
  ok(E.act(st, 'place', { id: 'scratcher', room: 'attic' }, t0).events[0].type === 'refused' && E.act(st, 'place', { id: 'lamp', room: 'living' }, t0).events[0].type === 'refused', 'place: unknown room or not owned: refused');
  friend(st);
  E.act(st, 'buy', 'catFlap', t0);
  ok(E.act(st, 'place', { id: 'catFlap', room: 'living' }, t0).events[0].type === 'refused' && E.act(st, 'place', { id: 'catFlap', room: 'hall', x: 0.2, y: 0.9 }, t0).events.some(e => e.type === 'placed'), 'the cat flap only in the předsíň');
  const c = clone(st); E.repair(c); ok(JSON.stringify(c) === JSON.stringify(st), 'a shop state is canonical');
  const g = clone(st); Object.assign(g, { owned: { scratcher: 'yes', pouch5: true, gold: true }, furniture: { scratcher: { room: 'living' }, lamp: { room: 'living' } }, stock: { pouch: -1, bananas: 3 } });
  E.repair(g); ok(JSON.stringify(g.owned) === '{}' && JSON.stringify(g.furniture) === '{}' && JSON.stringify(g.stock) === '{}', 'repair drops garbage owned / furniture / stock');
  // what bought things do
  const pair = (fn, setup) => { const a = E.create(23, t0, 'Koxa'), b = E.create(23, t0, 'Koxa'); setup(b); return fn(a, b); };
  pair((a, b) => { for (const s of [a, b]) { s.needs.coat = 30; E.advance(s, t0 + 40 * H); }
    ok(b.needs.coat >= 59 && a.needs.coat <= 50.5, `škrabadlo: she keeps her coat at 60 by herself (${a.needs.coat.toFixed(0)} → ${b.needs.coat.toFixed(0)})`); }, b => { b.owned.scratcher = true; });
  pair((a, b) => { for (const s of [a, b]) { s.needs.fun = 90; E.advance(s, t0 + 4 * H); }
    ok(b.needs.fun > a.needs.fun, `kočičí strom: fun falls slower (${a.needs.fun.toFixed(1)} vs ${b.needs.fun.toFixed(1)})`); }, b => { b.owned.catTree = true; });
  pair((a, b) => { for (const s of [a, b]) { s.asleep = true; s.sleepAt = t0; s.needs.energy = 20; E.advance(s, t0 + H); }
    ok(b.needs.energy > a.needs.energy, 'pelíšek deluxe: she rests faster'); }, b => { b.owned.bedDeluxe = true; });
  const bx = E.create(24, at(2026, 6, 10, 14), 'Koxa'); bx.owned.box = true; bx.furniture.box = { room: 'living', x: 0.2, y: 0.9 }; bx.needs.energy = 60; bx.wokeAt = bx.t - 3 * H;
  let place = null; for (let tt = bx.t + MIN; !place && tt < bx.t + H; tt += MIN) { const e = E.advance(bx, tt).events.find(x => x.type === 'sleep'); if (e) place = e.place; }
  ok(place === 'box', `krabice: she naps in the box (${place})`);
  // the cat flap: while the player is away she goes on walks by herself
  let flapWalks = 0, noFlap = 0;
  for (let s = 1; s <= 10; s++) {
    const fl = friend(E.create(s, at(2026, 6, 10, 8), 'Koxa')), nf = friend(E.create(s, at(2026, 6, 10, 8), 'Koxa'));
    fl.owned.catFlap = true; fl.furniture.catFlap = { room: 'hall', x: 0.5, y: 0.5 };
    const rf = E.advance(fl, at(2026, 6, 11, 20)).events, rn = E.advance(nf, at(2026, 6, 11, 20)).events;
    if (rf.some(e => e.type === 'out' && e.flap) && rf.some(e => e.type === 'back' && e.walk)) flapWalks++;
    if (rn.some(e => e.type === 'out')) noFlap++;
  }
  ok(flapWalks >= 8 && noFlap === 0, `kočičí dvířka: walks by herself while the player is away (${flapWalks}/10 cats in 36 h; none without it)`);
  const fw = E.create(26, t0, 'Koxa'); fw.owned.catFlap = true; fw.furniture.catFlap = { room: 'hall', x: 0.5, y: 0.5 };
  ok(!E.advance(fw, t0 + 30 * H).events.some(e => e.type === 'out'), 'the cat flap needs bond Kamarádka');
  // toys: shop toys only when owned; her favourite counts for its kind
  const ty = E.create(27, t0, 'Koxa'); ty.pamlsky = 50;
  ok(E.act(ty, 'play', 'tunnel', t0).events[0].type === 'refused', 'a shop toy that is not owned: refused');
  E.act(ty, 'buy', 'bellBall', t0); ty.needs.fun = 10;
  const pl = E.act(ty, 'play', 'bellBall', t0).events.find(e => e.type === 'played');
  ok(pl && pl.fav === (ty.traits.toy === 'ball') && pl.gain >= 30, `the bell ball plays (+${pl && pl.gain})`);
}
section('Clothes');
{
  const t = at(2026, 12, 12, 12), ALL = Object.keys(E.CLOTHES), slotOf = id => E.CLOTHES[id].slot;
  const has = (evs, type) => evs.some(e => e.type === type), why = evs => { const e = evs.find(x => x.type === 'refused'); return e ? e.reason : null; };
  const rich = seed => { const st = E.create(seed, t, 'Koxa'); st.pamlsky = 1000; for (const id of ALL) st.owned[id] = true; st.needs.love = 90; return st; };
  const of = (st, taste) => ALL.filter(id => E.clothesTaste(st, id) === taste);
  const dress = (st, id, tt) => E.act(st, 'dress', { id }, tt === undefined ? st.t : tt).events;
  // puts it on whatever it takes (waits out the escapes)
  const wear = (st, id) => { for (let i = 0; i < 3; i++) { if (has(dress(st, id), 'dressed')) return true; E.advance(st, st.t + MIN + 1000); st.asleep = false; } return false; };

  // the shop
  const st = E.create(23, t, 'Koxa'); st.pamlsky = 1000;
  const ids = ['snowCoat', 'santaHat', 'redMittens'];
  ok(why(dress(st, ids[0])) === 'notOwned' && !st.clothes.body && why(dress(st, 'unknown')) === 'notOwned' && why(dress(st, 7)) === 'notOwned', 'an unowned or unknown item is refused');
  for (const id of ids) {
    const item = E.SHOP.find(x => x.id === id), before = st.pamlsky;
    const bought = E.act(st, 'buy', { id }, t).events;
    ok(!!item && bought.some(e => e.type === 'bought' && e.id === id) && st.owned[id] && st.pamlsky === before - item.price, `buy ${id} once at its listed price`);
    ok(why(E.act(st, 'buy', { id }, t).events) === 'owned' && st.pamlsky === before - item.price, `do not buy ${id} twice`);
    ok(wear(st, id) && st.clothes[slotOf(id)] === id, `dress ${id}`);
    invariants(st, `wearing ${id}`);
  }
  ok(ids.every(id => st.clothes[slotOf(id)] === id), 'three clothing slots can be combined');
  { const e = E.act(st, 'dress', { slot: 'hat' }, st.t).events.find(x => x.type === 'dressed');
    ok(e && e.id === null && e.slot === 'hat' && e.taste === null && st.clothes.hat === null && st.clothes.body === ids[0] && st.clothes.mittens === ids[2], 'undressing one slot keeps the others'); }
  ok(!E.act(st, 'dress', { slot: 'hat' }, st.t).events.some(e => e.type !== 'found') && why(E.act(st, 'dress', { slot: 'tail' }, st.t).events) === 'cantNow', 'an empty slot: nothing happens; an unknown slot is refused');

  // taste: from the id, stable, one loved at least, about a quarter disliked
  let dis = 0, lov = 0, least = 99; const N = 400;
  for (let seed = 1; seed <= N; seed++) {
    const c = E.create(seed * 7919, t, 'Koxa'), l = of(c, 'loved').length; lov += l; dis += of(c, 'disliked').length; least = Math.min(least, l);
  }
  dis /= N * ALL.length; lov /= N;
  ok(least >= 1 && dis > 0.21 && dis < 0.29 && lov > 2 && lov < 4.5, `taste over ${N} cats: ${(dis * 100).toFixed(0)} % disliked, ${lov.toFixed(1)} loved a cat, at least ${least}`);
  { const c = rich(5), before = ALL.map(id => E.clothesTaste(c, id)).join(); E.advance(c, t + 40 * D); E.repair(c);
    ok(ALL.map(id => E.clothesTaste(c, id)).join() === before && E.clothesTaste(c, 'x') === null && E.clothesTaste(c, '__proto__') === null, 'her taste is stable; an unknown item has none');
    ok(new Set(ALL.map(id => E.clothesTaste(rich(6), id) + E.clothesTaste(rich(7), id) + E.clothesTaste(rich(8), id))).size > 3, 'cats differ'); }

  // escapes: only a disliked item, once from love 80, else at most twice; a wait of 60 s after each
  let seen = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const c = rich(seed);
    ok(ALL.filter(id => E.clothesTaste(c, id) !== 'disliked').every(id => has(dress(c, id), 'dressed')), `cat ${seed}: loved and neutral items go on at once`);
    const x = of(c, 'disliked')[0]; if (!x) continue;
    seen++;
    const slot = slotOf(x), kept = c.clothes[slot]; c.needs.love = 80;
    const e1 = dress(c, x).find(e => e.type === 'dressEscape');
    ok(e1 && e1.id === x && e1.slot === slot && e1.again === false && c.clothes[slot] === kept, 'love 80: she wriggles out, what she wore stays on');
    invariants(c, 'after an escape');
    ok(E.wardrobe(c).find(i => i.id === x).wait === c.t + MIN, 'the list has the wait');
    const r = dress(c, x, c.t + 59000).find(e => e.type === 'refused');
    ok(r && r.reason === 'soonDress' && r.item === x, 'refused with a reason for 60 s');
    const other = ALL.find(id => id !== x && slotOf(id) !== slot && E.clothesTaste(c, id) === 'neutral' && c.clothes[slotOf(id)] !== id);
    ok(!other || has(dress(c, other), 'dressed'), 'another item goes on meanwhile');
    c.needs.love = 85;
    ok(has(dress(c, x, c.t + 2000), 'dressed') && c.clothes[slot] === x, 'love 80+: the second attempt succeeds');
    invariants(c, 'the disliked item on');
    ok(!E.act(c, 'dress', { slot }, c.t).events.some(e => e.type === 'dressEscape') && c.clothes[slot] === null, 'taking it off never causes an escape');
    const y = of(c, 'disliked').find(id => id !== x) || x; c.needs.love = 70;
    const low = []; for (let i = 0; i < 3; i++) { c.needs.love = 70; low.push(dress(c, y).find(e => e.type === 'dressEscape' || e.type === 'dressed')); E.advance(c, c.t + MIN); }
    ok(low[0].type === 'dressEscape' && !low[0].again && low[1].type === 'dressEscape' && low[1].again && low[2].type === 'dressed', 'love under 80: two escapes, then she lets herself be dressed');
  }
  ok(seen >= 10, `cats with a disliked item: ${seen}/12`);

  // three completed wears of at least 10 minutes: neutral for good
  {
    const c = rich(3), x = of(c, 'disliked')[0], slot = slotOf(x), off = () => E.act(c, 'dress', { slot }, c.t);
    const keep = mins => { c.needs.love = 90; c.asleep = false; c.napAt = c.t + 5 * H; const w = wear(c, x); for (let m = 0; m < mins; m++) { E.advance(c, c.t + MIN); c.napAt = c.t + 5 * H; } return w; };
    ok(keep(9) && (off(), c.wear.done[x] === 0), 'nine minutes are not a completed wear');
    ok(keep(10) && (off(), c.wear.done[x] === 1), 'ten minutes are');
    ok(keep(12) && (dress(c, ALL.find(id => id !== x && slotOf(id) === slot && E.clothesTaste(c, id) !== 'disliked')), c.wear.done[x] === 2) && E.clothesTaste(c, x) === 'disliked', 'changing for another piece completes it too; two are not enough');
    ok(keep(9) && E.clothesTaste(c, x) === 'disliked', 'the third one is not over yet');
    E.advance(c, c.t + MIN); ok(E.clothesTaste(c, x) === 'neutral', 'the third one: she got used to it');
    off(); c.needs.love = 10; E.repair(c);
    ok(c.wear.done[x] === 3 && E.clothesTaste(c, x) === 'neutral' && has(dress(c, x), 'dressed'), 'neutral for good, whatever her love');
    invariants(c, 'used to it');
  }

  // loved: +2 / +2 once a day for the whole wardrobe, the Deníček
  {
    let c = null; for (let seed = 1; !c; seed++) { const q = rich(seed); if (of(q, 'loved').length >= 2) c = q; }
    const [l1, l2] = of(c, 'loved'); c.needs.love = 50; c.needs.fun = 50; c.napAt = c.t + 5 * H;
    ok(E.diary(c).find(e => e.id === 'outfit').found === null, 'the Deníček asks about her favourite clothes first');
    dress(c, of(c, 'neutral')[0]); ok(!c.diary.outfit && c.needs.love === 50, 'a neutral item: no bonus, no entry');
    const evs = dress(c, l1), d1 = evs.find(e => e.type === 'dressed'), f1 = evs.find(e => e.type === 'found');
    ok(d1.taste === 'loved' && d1.first === true && c.needs.love === 52 && c.needs.fun === 52, 'loved: love +2, fun +2');
    ok(f1 && f1.id === 'outfit' && f1.info.ids.join() === l1 && c.diary.outfit === c.t, 'found when she first wears a loved item');
    invariants(c, 'a loved item on');
    const again = dress(c, l2); ok(!has(again, 'found') && c.needs.love === 52 && c.needs.fun === 52, 'once a day for the whole wardrobe');
    ok(E.diary(c).find(e => e.id === 'outfit').info.ids.length === 2, 'the entry grows with every loved item she has worn');
    E.act(c, 'dress', { slot: slotOf(l1) }, c.t);
    ok(!dress(c, l1).find(e => e.type === 'dressed').first, 'first only once');
    E.advance(c, at(2026, 12, 13, 12)); c.asleep = false; c.out = null; c.off = null; c.needs.love = 50; c.needs.fun = 50; E.repair(c);
    E.act(c, 'dress', { slot: slotOf(l1) }, c.t); dress(c, l1);
    ok(c.needs.love === 52 && c.needs.fun === 52, 'the next day again');
  }

  // refusals, the same for putting on and taking off; nothing of hers ends by them
  {
    const base = rich(9), n1 = of(base, 'neutral')[0]; dress(base, n1); const slot = slotOf(n1), other = ALL.find(id => slotOf(id) !== slot && E.clothesTaste(base, id) === 'neutral');
    const T = base.t, cases = {
      dressAsleep: c => { c.asleep = true; c.sleepAt = T; c.wakeAt = T + H; }, dressLap: c => { c.lap = { since: T, annoy: 0, doze: false, pet: T, dozeAt: 0 }; },
      dressHeld: c => { c.held = true; c.heldAt = T; }, dressOut: c => { c.out = { since: T, until: T + H, walk: true, byPlayer: true }; },
      dressGarden: c => { c.out = { since: T, until: T + H, walk: false, byPlayer: false }; }, dressTree: c => { c.yard = { since: T, snow: false, tree: { since: T, calls: 0 } }; },
      dressHiding: c => { c.hide = { spot: 'curtain', room: 'living', since: T, until: T + E.HIDE.len }; },
      dressCross: c => { c.tease.kind = 'cross'; c.tease.until = T + 10 * MIN; }, dressOffended: c => { c.tease.kind = 'sulk'; c.tease.until = T + 2 * MIN; },
      dressScared: c => { c.scared = T + H; },
    };
    for (const code of Object.keys(cases)) {
      const c = clone(base); cases[code](c); E.repair(c); const b = JSON.stringify(c);
      ok(E.dressWhy(c) === code, `dressWhy: ${code}`);
      const on = E.act(c, 'dress', { id: other }, T).events, off = E.act(c, 'dress', { slot }, T).events;
      ok(why(on) === code && why(off) === code && on.filter(e => e.type === 'refused').length === 1 && JSON.stringify(c) === b, `${code}: refused both ways, nothing changed`);
    }
    const lo = clone(base); lo.off = { until: T + H, turned: true }; ok(E.dressWhy(lo) === 'dressOffended', 'offended after a long absence too');
    const sick = clone(base); sick.ill = { kind: 'cold', since: T }; ok(E.dressWhy(sick) === null && has(dress(sick, other), 'dressed'), 'being ill does not forbid it');
    const yard = clone(base); yard.yard = { since: T, snow: false, tree: null }; ok(E.dressWhy(yard) === null, 'in the garden with the player: allowed');
  }
  // she runs from the bowls when she wriggles out
  {
    const c = rich(3), x = of(c, 'disliked')[0]; c.needs.food = 30; c.napAt = c.t + 5 * H; E.act(c, 'feed', 'kibble', c.t); E.advance(c, c.t + 20000);
    const eating = !!c.meal, evs = dress(c, x);
    ok(eating && has(evs, 'dressEscape') && !c.meal && c.bowl && c.bowl.wait > c.t, 'an escape during a meal: she leaves the bowl for a while'); invariants(c, 'escape from the bowl');
  }

  // saves: 1.0.36 (no clothes at all), 1.0.37 (clothes and clothesTry), damaged ones
  {
    const o36 = rich(2); delete o36.clothes; delete o36.clothesTry; delete o36.wear; E.repair(o36);
    ok(['body', 'hat', 'mittens'].every(s => o36.clothes[s] === null) && JSON.stringify(o36.wear) === '{"on":{"body":0,"hat":0,"mittens":0},"done":{},"wait":{},"day":0}', 'a 1.0.36 save gets an empty wardrobe'); invariants(o36, '1.0.36 save');
    const o37 = rich(2), dx = of(o37, 'disliked'), nx = of(o37, 'neutral')[0]; delete o37.wear;
    o37.clothes = { body: 'snowCoat', hat: null, mittens: 'redMittens' }; o37.clothesTry = { [dx[0]]: 2, [nx]: 1 }; E.repair(o37);
    ok(o37.clothes.body === 'snowCoat' && o37.clothes.mittens === 'redMittens' && ALL.every(id => o37.owned[id]) && o37.wear.on.body === o37.t && o37.wear.on.hat === 0 && o37.wear.done.snowCoat === 0
      && JSON.stringify(o37.clothesTry) === JSON.stringify({ [dx[0]]: 2 }), 'a 1.0.37 save keeps what she owns and wears; only disliked items keep their escapes'); invariants(o37, '1.0.37 save');
    const bad = rich(2); delete bad.owned.snowHat;
    bad.clothes = { body: 'santaHat', hat: 'snowHat', mittens: '__proto__' }; bad.clothesTry = { snowHat: true, santaHat: 'bad' };
    bad.wear = { on: { body: 5, hat: 'x' }, done: { snowCoat: 99, santaHat: -1, redMittens: 'x', snowHat: 2, moon: 1 }, wait: { snowCoat: t + 9 * H, santaHat: t - 1, redMittens: t + 30000, moon: t + 1 }, day: 20991231 };
    E.repair(bad);
    ok(Object.values(bad.clothes).every(id => id === null) && Object.keys(bad.clothesTry).length === 0, 'repair discards wrong slots, unowned and malformed clothing');
    ok(JSON.stringify(bad.wear) === JSON.stringify({ on: { body: 0, hat: 0, mittens: 0 }, done: { snowCoat: 3, santaHat: 0, redMittens: 0 }, wait: { redMittens: t + 30000 }, day: 0 }), 'repair mends the wear record: ' + JSON.stringify(bad.wear)); invariants(bad, 'a damaged wardrobe');
    for (const w of [null, 1, 'x', [], { on: [], done: null, wait: 7, day: 'x' }]) { const c = rich(2); c.clothes.hat = 'santaHat'; c.wear = w; E.repair(c); invariants(c, 'wear = ' + JSON.stringify(w)); ok(c.clothes.hat === 'santaHat' && c.wear.on.hat === c.t, 'a broken record never takes her clothes'); }
  }
  // the clock moved back, and a forecast equals separate advances
  {
    const c = rich(3), x = of(c, 'disliked')[0]; dress(c, x); dress(c, of(c, 'loved')[0]); const on = Object.values(c.wear.on).reduce((a, b) => Math.max(a, b), 0);
    E.advance(c, t - 2 * D);
    ok(Math.max(...Object.values(c.wear.on)) === on - 2 * D && c.wear.wait[x] === t - 2 * D + MIN && c.wear.day <= 20261210, 'the clock moved back: the wear and the wait keep their length'); invariants(c, 'the clock moved back');
    const p = rich(4); dress(p, of(p, 'disliked')[0]); dress(p, of(p, 'loved')[0]);
    const at2 = [t + 2 * H, t + 9 * H, t + 30 * H], got = []; E.advance(clone(p), at2[2], { at: at2, fn: q => got.push(JSON.stringify(q)) });
    ok(got.length === 3 && at2.every((x2, i) => { const q = clone(p); E.advance(q, x2); return JSON.stringify(q) === got[i]; }), 'a probe equals separate advances with clothes on and a wait running');
  }
  // the list for the UI
  { const c = rich(3), L = E.wardrobe(c), l = of(c, 'loved')[0]; dress(c, l); const i = E.wardrobe(c).find(q => q.id === l);
    ok(L.length === ALL.length && L.every(q => q.owned && !q.worn && !q.known && q.slot === slotOf(q.id)) && i.worn && i.known && i.taste === 'loved', 'wardrobe(st): every item, what she wears and what is known'); }
}
section('Minigames');
{
  const t0 = at(2026, 6, 10, 10), st = E.create(30, t0, 'Koxa'); st.pamlsky = 0; st.needs.fun = 20; st.needs.energy = 80;
  ok(E.minigameResult(st, 'chess', 10, t0).events[0].type === 'refused', 'unknown game: refused');
  const r = E.minigameResult(st, 'mouse', 15, t0).events;
  ok(r.some(e => e.type === 'earned' && e.n === 5) && st.pamlsky === 5 && st.needs.fun === 60 && st.needs.energy === 70, 'Chyť myšku 15: 5 pamlsků, fun +40, energy −10');
  ok(r.some(e => e.type === 'record' && e.best === 15 && e.prev === 0) && st.records.mouse.best === 15, 'a record');
  ok(!E.minigameResult(st, 'mouse', 9, t0).events.some(e => e.type === 'record') && st.records.mouse.best === 15, 'a lower score is no record');
  let total = 0, capped = false;
  for (let i = 0; i < 10; i++) for (const e of E.minigameResult(st, 'feather', 40, t0 + i * MIN).events) { if (e.type === 'earned') total += e.n; if (e.type === 'capReached') capped = true; }
  ok(total === 30 - 3 - 5 && st.earnDay.n === 30 && capped, `at most 30 a day from minigames (earned ${5 + 3 + total})`);
  const nd = E.minigameResult(st, 'fishing', 6, at(2026, 6, 11, 10)).events;
  ok(nd.some(e => e.type === 'earned' && e.n === 6) && st.earnDay.n === 6, 'the next day the cap starts again');
  ok(E.minigameResult(st, 'pill', 1, st.t).events.some(e => e.type === 'earned' && e.n === 1) && E.minigameResult(st, 'pill', 50, st.t).events.some(e => e.type === 'earned' && e.n === 3), 'Pilulka: at most 3');
  const p0 = st.pamlsky; E.minigameResult(st, 'laserRun', NaN, st.t); E.minigameResult(st, 'laserRun', -5, st.t);
  ok(st.pamlsky === p0, 'garbage scores earn nothing');
  const o = friend(E.create(31, t0, 'Koxa')); E.act(o, 'letOut', null, t0);
  ok(E.minigameResult(o, 'mouse', 10, t0).events[0].type === 'refused', 'not while she is out');
}
section('Tricks');
{
  const t0 = at(2026, 6, 10, 10);
  const happy = s => Object.assign(s.needs, { food: 90, water: 90, fun: 90, love: 90, energy: 90, litter: 100, coat: 90 });
  const st = E.create(40, t0, 'Koxa'); happy(st); st.pamlsky = 100;
  ok(E.act(st, 'train', { trick: 'sedni', cue: 'swipeUp' }, t0).events.some(e => e.type === 'trickRefused'), 'Sedni needs the bond of Známá');
  st.bond = L1; st.lvl = 1;
  ok(E.act(st, 'train', { trick: 'sedni', cue: 'circle' }, t0).events.some(e => e.type === 'perform' && !e.ok && e.understood === false), 'a wrong cue: she does not understand');
  let tries = 0, t = t0;
  while (!(st.tricks.sedni && st.tricks.sedni.learned) && tries < 60) {
    t += 5000; tries++; happy(st);
    E.act(st, 'train', { trick: 'sedni', cue: 'swipeUp', treatAt: t + 800 }, t);
  }
  ok(st.tricks.sedni.learned && st.tricks.sedni.progress === 5 && tries <= 40, `Sedni learned after ${tries} tries (5 rewarded performances)`);
  ok(st.pamlsky === 95, `each success cost a pamlsek (${st.pamlsky})`);
  // a late treat does not count; the two-step way (train, then the treat action) does
  const s2 = E.create(41, t0, 'Koxa'); happy(s2); s2.bond = L2; s2.lvl = 2; s2.pamlsky = 50;
  let late = 0, timely = 0;
  for (let i = 0; i < 40; i++) {
    const tt = t0 + i * 10000; happy(s2);
    const ev = E.act(s2, 'train', { trick: 'dejPac', cue: 'tapPaw', treatAt: tt + 2000 }, tt).events;
    if (ev.some(e => e.type === 'perform' && e.ok)) late++;
  }
  ok(late > 0 && !(s2.tricks.dejPac.progress > 0), `treats after 1.5 s never count (${late} performances)`);
  for (let i = 0; i < 40 && !s2.tricks.dejPac.learned; i++) {
    const tt = t0 + H + i * 10000; happy(s2);
    const ev = E.act(s2, 'train', { trick: 'dejPac', cue: 'tapPaw' }, tt).events;
    if (ev.some(e => e.type === 'perform' && e.ok)) { E.act(s2, 'treat', null, tt + 1000); timely++; }
  }
  ok(s2.tricks.dejPac.learned && timely === 5, `train, then a treat within 1.5 s: learned after ${timely} rewards`);
  // showing a learned trick: bond +3, 1 pamlsek per trick a day
  ok(E.act(s2, 'showTrick', { trick: 'sedni' }, s2.t).events.some(e => e.type === 'trickRefused'), 'an unlearned trick cannot be shown');
  const b0 = s2.bond, p0 = s2.pamlsky; let shown = 0, earned = 0;
  for (let i = 0; i < 10; i++) { happy(s2); for (const e of E.act(s2, 'showTrick', { trick: 'dejPac' }, s2.t + 1000).events) { if (e.type === 'perform' && e.ok) shown++; if (e.type === 'earned') earned += e.n; } }
  ok(shown >= 6 && earned === 1 && s2.pamlsky === p0 + 1 && s2.bond === b0 + 3, `shown ${shown}×: bond +${s2.bond - b0} and 1 pamlsek, only the first show of the day`);
  // sad: tricks fail
  const sd = E.create(42, t0, 'Koxa'); Object.assign(sd.needs, { food: 5, water: 5, fun: 5, love: 5 }); sd.bond = L1; sd.lvl = 1; sd.tricks.sedni = { progress: 5, learned: t0, shown: 0 };
  let okSad = 0; for (let i = 0; i < 20; i++) if (E.act(sd, 'showTrick', { trick: 'sedni' }, t0 + i * 1000).events.some(e => e.type === 'perform' && e.ok)) okSad++;
  ok(okSad === 0, 'a sad cat does no tricks');
  ok(E.tricks(s2).length === 4 && E.tricks(s2).find(x => x.id === 'dejPac').learned && !E.tricks(s2).find(x => x.id === 'panacek').available, 'tricks(st) for the UI');
}
section('Economy balance (60 days)');
{
  // a player who plays two minigames a day (typical scores) and does basic care twice a day, kapsička every morning
  const t0 = at(2026, 9, 1, 7), st = E.create(50, t0, 'Koxa');   // starts with 5 pamlsků
  let pouchRefused = 0, toys = 0, firstRich = null, sad = 0, n = 0, ill = 0;
  const toyList = ['catnipMouse', 'bellBall', 'box', 'featherWand', 'tunnel'];
  for (let tt = t0 + H; tt <= t0 + 60 * D; tt += H) {
    for (const e of E.advance(st, tt).events) if (e.type === 'ill') ill++;
    const hr = new Date(tt).getHours(), day = Math.floor((tt - t0) / D);
    if (hr === 8) {
      st.needs.food = Math.min(st.needs.food, 60); st.bowl = null;   // the leftovers go, the kapsička goes in
      if (E.act(st, 'feed', 'pouch', tt).events.some(e => e.type === 'refused' && e.reason === 'foodFunds')) pouchRefused++;
      const t1 = visitCare(st, tt);
      E.minigameResult(st, 'mouse', 15, t1 + 5 * MIN);
    }
    if (hr === 20) { const t1 = visitCare(st, tt); E.minigameResult(st, 'feather', 10, t1 + 5 * MIN); }
    if (hr === 21 && day % 7 === 6) { const id = toyList.find(x => !st.owned[x] && E.shop(st).some(i => i.id === x)); if (id && E.act(st, 'buy', id, tt).events.some(e => e.type === 'bought')) toys++; }
    if (firstRich === null && st.pamlsky >= 120) firstRich = day;
    n++; if (E.mood(st) === 'sad') sad++;
  }
  console.log(`  2 minigames a day: kapsička refused ${pouchRefused}×, toys bought ${toys}, 120 pamlsků saved on day ${firstRich}, ${st.pamlsky} at the end`);
  ok(pouchRefused === 0 && toys >= toyList.filter(x => !E.create(50, t0, 'K').owned[x]).length && ill === 0 && sad / n < 0.1, 'kapsička every day and a toy every week are affordable; healthy');
  ok(firstRich !== null && firstRich >= 14, `the cat tree (120) takes weeks of saving (day ${firstRich})`);
  const care = visitRun(50, [8, 20], 30);
  ok(care.ill === 0 && care.sad < 0.1 && care.st.pamlsky === 5, 'free care only (granule, water): still healthy, no pamlsky spent');
}

/* ---------- 19b. regressions from the second review (lap, garden, economy, tricks) ---------- */
section('Review 2 regressions');
{
  const happy = s => Object.assign(s.needs, { food: 90, water: 90, fun: 90, love: 90, energy: 90, litter: 100, coat: 90 });
  // 1. clock back and forth over midnight: the minigame cap and the trick pay hold
  const m = E.create(5, at(2026, 11, 12, 23, 50), 'Koxa'); const p0 = m.pamlsky;
  for (let i = 0; i < 5; i++) for (const tt of [at(2026, 11, 12, 23, 57), at(2026, 11, 13, 0, 1)])
    for (const g of ['mouse', 'laserRun', 'feather']) E.minigameResult(m, g, 90, tt);
  ok(m.pamlsky - p0 <= 60, `#1 five clock round trips over midnight: ${m.pamlsky - p0} pamlsků (2 days × 30 at most)`);
  const tr = E.create(9, at(2026, 6, 10, 23, 55), 'Koxa'); happy(tr); tr.bond = L1; tr.lvl = 1; tr.tricks.sedni = { progress: 5, learned: tr.t, shown: 0 };
  const q0 = tr.pamlsky;
  for (let i = 0; i < 10; i++) for (const tt of [at(2026, 6, 10, 23, 56), at(2026, 6, 11, 0, 1)]) for (let k = 0; k < 3; k++) { happy(tr); E.act(tr, 'showTrick', { trick: 'sedni' }, tt); }
  ok(tr.pamlsky - q0 <= 2 && tr.bond <= L1 + 6, `#1 trick pay over 10 round trips: ${tr.pamlsky - q0} pamlsky, bond ${tr.bond}`);
  const rp = clone(m); rp.earnDay = { key: 20991231, n: 3 }; rp.tricks = { sedni: { progress: 5, learned: m.t, shown: 20991231 } }; E.repair(rp);
  ok(rp.earnDay.key <= 20261114 && rp.earnDay.n === E.EARN_CAP && rp.tricks.sedni.shown <= 20261114, '#1 repair: paid keys at most tomorrow (and then full)');
  // 2. showing a trick: bond +3 only once a trick a day
  const b = E.create(5, at(2026, 11, 12, 10), 'Koxa'); b.bond = L1; b.lvl = 1; b.tricks.sedni = { progress: 5, learned: b.t, shown: 0 };
  for (let i = 0; i < 400; i++) { happy(b); E.act(b, 'showTrick', { trick: 'sedni' }, b.t + 2000); }
  ok(b.bond === L1 + 3, `#2 400 shows in 13 min: bond ${b.bond} (+3 once)`);
  // 3. no winter colds the player cannot prevent
  const fl = friend(E.create(7, at(2026, 12, 1, 8), 'Koxa')); fl.pamlsky = 200;
  E.act(fl, 'buy', 'catFlap', fl.t); E.act(fl, 'place', { id: 'catFlap', room: 'hall' }, fl.t);
  let colds = 0, walks = 0;
  for (let d = 0; d < 60; d++) for (const h of [8, 20]) {
    const t = at(2026, 12, 1 + d, h);
    for (const e of E.advance(fl, t).events) { if (e.type === 'ill' && e.kind === 'cold') colds++; if (e.type === 'out' && e.flap) walks++; }
    if (fl.out) E.act(fl, 'letIn', null, t);
    basicCare(fl, t); if (fl.ill) E.act(fl, 'vetCure', { won: true }, t);
  }
  ok(walks > 20 && colds === 0, `#3 Dec–Jan with the cat flap: ${walks} walks by herself, ${colds} colds`);
  let gc = 0;
  for (let s = 1; s <= 30; s++) { const g = E.create(s, at(2026, 12, 10, 21, 30), 'Koxa'); happy(g); E.act(g, 'goGarden', null, g.t);
    if (E.advance(g, at(2026, 12, 11, 8)).events.some(e => e.type === 'ill' && e.kind === 'cold')) gc++; }
  ok(gc === 0, `#3 the garden left at 21:30 in December, app closed: ${gc}/30 colds`);
  const lo = friend(E.create(8, at(2026, 12, 10, 18), 'Koxa')); happy(lo); E.act(lo, 'letOut', null, lo.t);
  ok(lo.out.byPlayer === true, '#3 a walk the player started is marked byPlayer (it may run into the night)');
  // 4. the shop while she is out
  const sh = friend(E.create(9, at(2026, 6, 10, 10), 'Koxa')); sh.pamlsky = 100; sh.pantry.carrot = 2; sh.owned.rug = true; E.act(sh, 'letOut', null, sh.t);
  ok(['bought', 'sold', 'placed'].every((type, i) => E.act(sh, ['buy', 'sell', 'place'][i], [ 'pouch5', { crop: 'carrot' }, { id: 'rug', room: 'living' }][i], sh.t + MIN).events.some(e => e.type === type)), '#4 buy, sell and place work while she is out');
  // 5. up the tree: only the allowed actions
  const tt = E.create(10, at(2026, 6, 3, 10), 'Koxa'); happy(tt); E.act(tt, 'goGarden', null, tt.t); tt.yard.tree = { since: tt.t, calls: 0 };
  for (const a of ['lapOn', 'pickUp', 'feed', 'play', 'showTrick', 'stroke', 'brush', 'letOut'])
    ok(E.act(tt, a, a === 'showTrick' ? { trick: 'sedni' } : null, tt.t).events[0].reason === 'onTree', `#5 ${a} on the tree: refused`);
  ok(!tt.lap && !tt.held && E.minigameResult(tt, 'mouse', 10, tt.t).events[0].reason === 'onTree', '#5 no minigame on the tree');
  ok(E.act(tt, 'photo', {}, tt.t).events.some(e => e.type === 'photo') && E.act(tt, 'buy', 'pouch5', tt.t).events.every(e => e.type !== 'refused' || e.reason !== 'onTree'), '#5 the camera and the shop still work');
  const tr2 = clone(tt); tr2.lap = { since: tt.t, annoy: 0, doze: false, pet: tt.t, dozeAt: 0 }; tr2.held = true; E.repair(tr2);
  ok(tr2.lap === null && tr2.held === false, '#5 repair: on the tree she is neither on the lap nor held');
  // 6. an unripe crop says which crop
  const ur = E.create(11, at(2026, 6, 1, 10), 'Koxa'); ur.pamlsky = 999; ur.bond = 700; ur.lvl = 3;
  ['radish', 'carrot', 'strawberry', 'tomato', 'catnip'].forEach((c, i) => { E.act(ur, 'sow', { bed: i, crop: c }, ur.t);
    const e = E.act(ur, 'harvest', { bed: i }, ur.t).events[0]; ok(e.reason === 'unripe' && e.crop === c, `#6 unripe ${c}`); });
  // 7. a normal training session never makes her ill; training treats do not count for the weight
  const ts = E.create(5, at(2026, 11, 12, 10), 'Koxa'); ts.bond = 500; ts.lvl = 2; ts.pamlsky = 80; let ill = null, t = ts.t;
  for (const [trk, cue] of [['sedni', 'swipeUp'], ['dejPac', 'tapPaw'], ['otocSe', 'circle']])
    for (let i = 0; i < 40 && !(ts.tricks[trk] && ts.tricks[trk].learned); i++) { t += 3000; happy(ts); for (const e of E.act(ts, 'train', { trick: trk, cue, treatAt: t + 500 }, t).events) if (e.type === 'ill') ill = e.kind; }
  ok(Object.keys(ts.tricks).every(k => ts.tricks[k].learned) && !ill && ts.day.treats === 0 && ts.day.ttreats === 15, `#7 three tricks taught in one session: not ill (${ts.day.ttreats} training treats)`);
  for (let i = 0; i < 11; i++) { happy(ts); t += 3000; E.act(ts, 'train', { trick: 'panacek', cue: 'swipeUp2', treatAt: t + 500 }, t); E.act(ts, 'treat', null, t + 60000); }
  ok(ts.ill && ts.ill.kind === 'tummy', '#7 but piles of ordinary treats on top still give tummy');
  // 8. gardening pays a little: a pack of seeds sells for more than it costs, far less a day than the minigames
  for (const it of E.SHOP.filter(x => x.kind === 'seed' && x.stock !== 'seed_catnip')) {
    const c = E.CROPS[it.stock.slice(5)], sale = it.n * c.yield * c.sell, perDay = (c.yield * c.sell - it.price / it.n) / c.days;
    ok(sale >= it.price * 1.3 && sale <= it.price * 1.6 && c.yield * c.sell > c.seed && perDay < 1, `#8 ${it.name}: ${it.price} → sells for ${sale} (${(sale / it.price).toFixed(2)}×), ${perDay.toFixed(2)} a bed a day`);
  }
  let rep = 0;
  for (const seed of [1, 2, 3, 77, 4242]) for (let r = 1; r < 6; r++) if (E.postcardAt(seed, r * 42 - 1) === E.postcardAt(seed, r * 42)) rep++;
  ok(rep === 0, '#8 a postcard round never starts with the card that ended the last');
  // r5: a doze on the lap ends by itself within 90 min
  const dz = E.create(12, at(2026, 11, 12, 14), 'Koxa'); happy(dz); dz.needs.energy = 40; E.act(dz, 'lapOn', null, dz.t); dz.lap.doze = true; dz.lap.dozeAt = dz.t;
  let wokeAt = null; for (let x = dz.t + 30000; !wokeAt && x < dz.t + 3 * H; x += 30000) if (E.advance(dz, x).events.some(e => e.type === 'wake' && e.lap)) wokeAt = x;
  ok(wokeAt && wokeAt - dz.lap.since <= 91 * MIN, `a doze on the lap lasts at most 90 min (${wokeAt && Math.round((wokeAt - dz.lap.since) / MIN)} min)`);
}

/* ---------- 19c. feel round: tricks that feel fair, present names ---------- */
section('Tricks feel');
{
  const happy = s => Object.assign(s.needs, { food: 90, water: 90, fun: 90, love: 90, energy: 90, litter: 100, coat: 90 });
  // a happy cat with a new trick performs most correct cues, and never refuses 4 in a row
  let okN = 0, n = 0, worstRun = 0;
  for (let s = 1; s <= 50; s++) {
    const st = E.create(s, at(2026, 11, 12, 10), 'Koxa'); st.bond = L1; st.lvl = 1; st.pamlsky = 50;
    let run = 0;
    for (let i = 0; i < 4; i++) {
      happy(st); const ev = E.act(st, 'train', { trick: 'sedni', cue: 'swipeUp' }, st.t + 3000).events.find(e => e.type === 'perform');
      n++; if (ev.ok) { okN++; run = 0; } else { run++; worstRun = Math.max(worstRun, run); ok(ev.understood === true && ev.reason === 'notNow', 'a happy cat refusing a right cue: understood, notNow'); }
    }
  }
  ok(okN / n >= 0.55 && worstRun <= 2, `a new trick, happy cat, right cue: performed ${Math.round(100 * okN / n)} %, longest refusal run ${worstRun}`);
  // reasons: tired, grumpy; a wrong cue is not understood
  const tired = E.create(3, at(2026, 11, 12, 10), 'Koxa'); tired.bond = L1; tired.lvl = 1; happy(tired); tired.needs.energy = 30;
  const grumpy = E.create(3, at(2026, 11, 12, 10), 'Koxa'); grumpy.bond = L1; grumpy.lvl = 1; Object.assign(grumpy.needs, { food: 30, water: 30, fun: 30, love: 30, energy: 80 });
  const reasons = st => { const r = new Set(); const e0 = st.needs.energy; for (let i = 0; i < 30; i++) { st.needs.energy = e0; const e = E.act(st, 'train', { trick: 'sedni', cue: 'swipeUp' }, st.t + 3000).events.find(x => x.type === 'perform'); if (e && !e.ok) r.add(e.reason); } return [...r]; };
  ok(reasons(tired).join() === 'tired' && reasons(grumpy).join() === 'grumpy', `refusal reasons: tired (${reasons(tired)}), grumpy (${reasons(grumpy)})`);
  const w = E.act(tired, 'train', { trick: 'sedni', cue: 'circle' }, tired.t).events.find(e => e.type === 'perform');
  ok(w && w.ok === false && w.understood === false && !w.reason, 'a wrong cue: not understood, no reason');
  // a learned trick: train answers trickLearned and takes no treat
  const l = E.create(4, at(2026, 11, 12, 10), 'Koxa'); happy(l); l.bond = L1; l.lvl = 1; l.pamlsky = 10; l.tricks.sedni = { progress: 5, learned: l.t, shown: 0 };
  const lt = E.act(l, 'train', { trick: 'sedni', cue: 'swipeUp', treatAt: l.t + 500 }, l.t).events;
  ok(lt.some(e => e.type === 'trickLearned' && e.trick === 'sedni') && !lt.some(e => e.type === 'perform' || e.type === 'treat') && l.pamlsky === 10, 'training a learned trick: trickLearned, no pamlsek used');
  // presents in the accusative
  ok(Object.keys(E.PRESENTS).join() === 'feather,leaf,cone', 'presents: feather, leaf, cone (the UI says Přinesla ti pírko / lísteček / šišku)');
}

/* ---------- 20. Phase 5: neighbour cats and the album ---------- */
section('Visitors');
{
  // 20 days of hourly ticks with care: who comes, when, for how long
  function visits(seed, setup) {
    const t0 = at(2026, 6, 1, 7), st = E.create(seed, t0, 'Koxa'); if (setup) setup(st);
    const list = []; let open = null, nightOthers = 0;
    for (let t = t0 + H; t <= t0 + 20 * D; t += H) {
      for (const e of E.advance(st, t).events) {
        if (e.type === 'visitor') { open = { id: e.id, at: t, reaction: e.reaction }; if (E.dayPhase(t - 30 * MIN) === 'night' && e.id !== 'bivoj') nightOthers++; }
        if (e.type === 'visitorLeave') { if (open) list.push(Object.assign(open, { min: (t - open.at) / MIN })); open = null; }
      }
      if ([8, 20].includes(new Date(t).getHours())) basicCare(st, t);
    }
    return { st, list, nightOthers };
  }
  const a = visits(60), b = visits(60);
  ok(JSON.stringify(a.st) === JSON.stringify(b.st), 'deterministic');
  let total = 0, withBowl = 0, longest = 0, nightOthers = 0;
  const ids = new Set();
  for (let s = 60; s < 70; s++) {
    const r = visits(s); total += r.list.length; nightOthers += r.nightOthers;
    for (const v of r.list) { ids.add(v.id); longest = Math.max(longest, v.min); }
    withBowl += visits(s, st => { st.owned.visitorBowl = true; st.furniture.visitorBowl = { room: 'garden', x: 0.5, y: 0.8 }; }).list.length;
  }
  console.log(`  20 days × 10 cats: ${total} visits, ${withBowl} with the miska pro návštěvy, longest ${longest} min, ${ids.size} different cats`);
  // hourly ticks = nobody watching: ×VISIT.away (2026-11-25), so about a quarter of the visits of before
  ok(total >= 25 && withBowl > total * 1.5, 'visits are regular and the bowl brings more');
  ok(longest <= 150, `a visit never stays long (${longest} min at most)`);
  ok(nightOthers === 0, 'only Bivoj comes at night');
  ok(ids.size === 8, 'all eight neighbour cats come over');
  const lg = E.create(61, at(2026, 6, 1, 10), 'Koxa'); lg.visit = { id: 'liza', since: lg.t, until: lg.t + H, gain: 0 };
  E.advance(lg, lg.t + 10 * D); ok(!lg.visit || lg.visit.since >= lg.t - 3 * H, 'a long absence leaves no visitor behind');
  // Koxa's reactions
  const t0 = at(2026, 6, 10, 10);
  // she saw it through the window (noticed): only then a visitor changes her mood at home (2026-11-17)
  const with_ = (id, friend) => { const s = E.create(62, t0, 'Koxa'); if (friend != null) s.visitors[id] = { friend, met: t0, visits: 1, fed: 0 }; s.visit = { id, since: t0, until: t0 + H, gain: 0, noticed: t0 }; return s; };
  const base = E.moodValue(E.create(62, t0, 'Koxa'));
  ok(E.moodValue(with_('bivoj')) === base - 10 && E.moodValue(with_('bivoj', 3)) === base + 5, 'Bivoj: she hisses (mood −10) until 3 hearts, then they are friends (+5)');
  ok(E.moodValue(with_('rambo', 1)) === base - 10 && E.moodValue(with_('rambo', 2)) === base, 'Rambo: hissing until 2 hearts');
  // Phase A: they play only together in the garden (chase, wrestle), no longer through the window
  let more = 0, less = 0, fair = 0;
  for (let s = 1; s <= 30; s++) {
    const mk = vis => { const x = E.create(s, t0, 'Koxa'); x.needs.fun = 20; x.yard = { since: t0, snow: false, tree: null }; if (vis) x.visit = { id: 'ciperka', since: t0, until: t0 + 2 * H, gain: 0 }; return x; };
    const a = mk(true), b = mk(false);
    let other = false;   // a cat of its own came to b (watched: the chance ×3, Phase 4b): no fair comparison
    for (let k = 1; k <= 9; k++) { E.advance(a, t0 + k * 10 * MIN); if (E.advance(b, t0 + k * 10 * MIN).events.some(e => e.type === 'visitor')) other = true; }
    if (other) continue;
    fair++;
    if (a.needs.fun > b.needs.fun + 1e-9) more++; else if (a.needs.fun < b.needs.fun - 1e-9) less++;
  }
  ok(fair >= 15 && more >= fair * 0.7 && less === 0 && E.moodValue(with_('ciperka')) === base + 5, `Čiperka: they play in the garden (more fun in ${more}/${fair}, less in ${less}), mood +5 while she only watches`);
  ok(E.moodValue(with_('mourek')) === base, 'Mourek: she just watches');
  // feeding and stroking
  const p = with_('pacicka');
  ok(E.act(p, 'feedVisitor', { id: 'liza' }, t0).events[0].reason === 'notHere', 'an absent visitor: refused');
  ok(E.act(p, 'feedVisitor', { id: 'pacicka' }, t0).events.some(e => e.type === 'visitorFed') && p.visitors.pacicka.friend === 1 && p.visit.until === t0 + H + 30 * MIN, 'Pacička (greedy): food = a heart and a longer visit');
  ok(E.act(p, 'feedVisitor', { id: 'pacicka' }, t0).events[0].reason === 'fedToday' && E.act(p, 'feedVisitor', { id: 'pacicka' }, t0).events[0].vis === 'pacicka', 'fed once a day');
  for (let i = 0; i < 20; i++) E.act(p, 'strokeVisitor', { id: 'pacicka' }, t0 + i * MIN);   // one stroke a minute counts (Phase B)
  ok(p.visitors.pacicka.friend === 2, `strokes: at most +1 heart a visit (${p.visitors.pacicka.friend})`);
  let fled = 0, hissed = 0;
  for (let s = 1; s <= 30; s++) {
    const l = E.create(s, t0, 'Koxa'); l.visit = { id: 'liza', since: t0, until: t0 + H, gain: 0 };
    if (E.act(l, 'strokeVisitor', { id: 'liza' }, t0).events.some(e => e.type === 'visitorLeave' && e.reason === 'shy')) fled++;
    const r = E.create(s, t0, 'Koxa'); r.visit = { id: 'rambo', since: t0, until: t0 + H, gain: 0 };
    if (E.act(r, 'strokeVisitor', { id: 'rambo' }, t0).events.some(e => e.type === 'visitorHiss')) hissed++;
  }
  ok(fled > 5 && fled < 30 && hissed > 5 && hissed < 30, `shy Líza runs off sometimes (${fled}/30), grumpy Rambo hisses sometimes (${hissed}/30)`);
  // friendship grows to 5 hearts over visits
  const fr = E.create(63, t0, 'Koxa'); let hearts = [];
  for (let d = 0; d < 10; d++) {
    const t = t0 + d * D; E.advance(fr, t); fr.visit = { id: 'sedivka', since: t, until: t + H, gain: 0 };
    E.act(fr, 'feedVisitor', { id: 'sedivka' }, t);
    for (const e of E.act(fr, 'strokeVisitor', { id: 'sedivka' }, t).events) if (e.type === 'visitorFriend') hearts.push(e.hearts);
  }
  ok(fr.visitors.sedivka.friend === 5 && hearts.includes(5), `Šedivka: 5 hearts after a few visits (${hearts.join(', ')})`);
  ok(E.act(fr, 'strokeVisitor', { id: 'tom' }, fr.t).events[0].type === 'refused', 'an unknown cat: refused');
  const c = clone(fr); E.repair(c); ok(JSON.stringify(c) === JSON.stringify(fr), 'a visitors state is canonical');
  const g = clone(fr); Object.assign(g, { visitors: { sedivka: { friend: 99 }, tom: { friend: 1 } }, visit: { id: 'liza', since: fr.t, until: fr.t + 30 * D } });
  E.repair(g); ok(g.visitors.sedivka.friend === 5 && !g.visitors.tom && g.visit === null, 'repair: friendship ≤ 5, unknown cats dropped, an endless visit dropped');
}
section('Album');
{
  const t0 = at(2026, 6, 10, 10), st = E.create(70, t0, 'Koxa');
  const dressed = E.create(702, t0, 'Koxa');
  dressed.owned.snowCoat = true; dressed.owned.santaHat = true;
  dressed.clothes.body = 'snowCoat'; dressed.clothes.hat = 'santaHat';
  E.act(dressed, 'photo', {}, t0);
  dressed.clothes.body = null; dressed.clothes.hat = null;
  ok(JSON.stringify(dressed.album[0].clothes) === JSON.stringify({ body: 'snowCoat', hat: 'santaHat' }), 'photo keeps a snapshot after undressing');
  delete dressed.owned.snowCoat; E.repair(dressed);
  ok(JSON.stringify(dressed.album[0].clothes) === JSON.stringify({ body: 'snowCoat', hat: 'santaHat' }), 'photo outfit survives repair even without current ownership');
  dressed.album[0].clothes = { body: 'santaHat', hat: '__proto__', mittens: 'redMittens' };
  E.repair(dressed);
  ok(JSON.stringify(dressed.album[0].clothes) === JSON.stringify({ mittens: 'redMittens' }), 'repair drops unknown and wrong-slot photo outfits');
  delete dressed.album[0].clothes; E.repair(dressed);
  ok(!('clothes' in dressed.album[0]), 'old photos remain without an outfit');
  const environment = { weather: 'snow', temp: -4, sunX: 0.3, treeDecor: 'white', month: 12, day: 24, week: 3, holiday: ['vanoce', 'narozeniny'] };
  const scene = E.create(703, t0, 'Koxa');
  E.act(scene, 'photo', { environment }, t0);
  environment.holiday.push('advent'); environment.temp = 30;
  ok(scene.album[0].environment.temp === -4 && scene.album[0].environment.holiday.length === 2, 'photo snapshots the environment independently of later changes');
  const savedEnvironment = JSON.stringify(scene.album[0].environment);
  E.repair(scene);
  ok(JSON.stringify(scene.album[0].environment) === savedEnvironment, 'photo environment survives save repair');
  scene.album[0].environment.weather = '<svg onload=alert(1)>';
  E.repair(scene);
  ok(!('environment' in scene.album[0]), 'invalid environment is discarded without affecting the photo');
  E.act(scene, 'photo', {}, t0 + 1000); E.repair(scene);
  ok(!('environment' in scene.album[1]), 'legacy photos stay without an environment');
  const r = E.act(st, 'photo', { pose: 'stretch', room: 'kitchen', note: '  První fotka  ' }, t0).events;
  const p = st.album[0];
  ok(r.some(e => e.type === 'photo' && e.n === 1) && p.t === t0 && p.pose === 'stretch' && p.room === 'kitchen' && p.note === 'První fotka' && p.mood === E.mood(st) && p.phase === 'day' && p.season === 'summer', 'a photo record: pose, room, mood, phase, season, note, date');
  for (let i = 1; i < 200; i++) E.act(st, 'photo', { pose: 'sit' }, t0 + i * 1000);
  const full = E.act(st, 'photo', {}, t0 + 300 * 1000).events[0];
  ok(st.album.length === 200 && full.type === 'refused' && full.reason === 'albumFull' && full.max === 200, `at most 200 photos: "${full.reason}"`);
  ok(E.act(st, 'deletePhoto', { id: p.id }, t0 + 301 * 1000).events.some(e => e.type === 'photoDeleted') && st.album.length === 199 && E.act(st, 'photo', {}, t0 + 302 * 1000).events.some(e => e.type === 'photo'), 'delete one, then there is room again');
  ok(E.act(st, 'deletePhoto', { id: p.id }, st.t).events[0].type === 'refused', 'deleting a photo that is not there: refused');
  const o = friend(E.create(71, t0, 'Koxa')); E.act(o, 'letOut', null, t0);
  ok(E.act(o, 'photo', {}, t0).events[0].type === 'refused', 'no photo while she is out');
  st.postcards = [{ id: E.postcardAt(st.seed, 0), t: t0 }]; st.visitors = { liza: { friend: 2.5, pal: 1, met: t0, visits: 3, fed: 0 }, rambo: { friend: 0, pal: 0, met: 0, visits: 1, fed: 0 } };
  const al = E.album(st);
  ok(al.photos.length === 200 && al.photos[0].t > al.photos[199].t && al.postcards.length === 1 && al.visitors.length === 1 && al.visitors[0].id === 'liza' && al.visitors[0].name === null && al.visitors[0].hearts === 2 && al.visitors[0].pal === 1, 'album(st): photos newest first, postcards, only the cats met');
  const g = clone(st); g.album = [null, { t: 'x' }, { t: t0, room: 'moon', mood: 'ecstatic', pose: 5 }].concat(Array(300).fill({ t: t0 }));
  E.repair(g); ok(g.album.length === 200 && g.album[0].room === 'living' && g.album[0].mood === 'calm' && g.album[0].pose === 'sit', 'repair: broken photos fixed or dropped, at most 200');
  const c = clone(st); E.repair(c); ok(JSON.stringify(c) === JSON.stringify(st), 'an album state is canonical');
  // a clock set back gives photos the same time: the chosen one is deleted, and an id is never used again
  const b = friend(E.create(72, t0, 'Koxa'));
  for (let i = 0; i < 5; i++) E.act(b, 'photo', { note: 'n' + i }, t0 + i * 1000);
  E.act(b, 'deletePhoto', { id: b.album[4].id }, b.t); E.act(b, 'photo', { note: 'n5' }, t0 + 6000);
  E.advance(b, t0 - H); E.repair(b);
  ok(new Set(b.album.map(x => x.t)).size === 1 && b.album.map(x => x.id).join() === '1,2,3,4,6', 'clock back: the same times, different ids');
  E.act(b, 'deletePhoto', { id: 3 }, b.t); ok(b.album.map(x => x.note).join() === 'n0,n1,n3,n5', 'clock back: the chosen photo is deleted, not another one');
  // a save from before the ids: every photo stays and gets the same id each time it is loaded; broken and double ids too
  const old = clone(b); delete old.photoN; for (const x of old.album) { delete x.id; x.t = t0 - 2 * H; }
  const o1 = clone(old), o2 = clone(old); E.repair(o1); E.repair(o2);
  ok(o1.album.map(x => x.note + x.id).join() === 'n01,n12,n33,n54' && o1.photoN === 4 && JSON.stringify(o1) === JSON.stringify(o2), 'photos without ids: all kept, ids by their order');
  const bad = clone(o1); bad.photoN = 'x'; bad.album[1].id = 1; bad.album[2].id = -3; E.repair(bad);
  ok(bad.album.length === 4 && bad.album.map(x => x.id).join() === '1,5,6,4', 'broken or double photo ids are given anew');
  invariants(b, 'photo ids');
}

/* ---------- 21. Phase A: Koxa and the visiting cat do things together ---------- */
section('Visitors 2');
{
  const ACTS = Object.keys(E.VISIT_ACTS), JOINT = ACTS.filter(k => E.VISIT_ACTS[k].joint);
  const rec = (friend, pal) => ({ friend, pal, met: 0, visits: 1, fed: 0 });
  // a visit forced at 10:00 with Koxa in the garden, watched in 10-minute steps; a rainy day is moved on (rain ends visits)
  function gardenVisit(st, id, t, minutes, each) {
    while (E.weather(t, st) === 'rain') t += D;
    E.advance(st, t); basicCare(st, t); st.needs.energy = 90;
    if (st.asleep) { st.asleep = false; st.wokeAt = t; }   // the player waits until she is up (she naps by day, 2026-11-17)
    st.yard = { since: t, snow: false, tree: null };
    st.visit = { id, since: t, until: t + minutes * MIN, gain: 0, palGain: 0, greeted: false, act: { kind: 'arrive', since: t, with: null } };
    const acts = [], events = [], pal0 = st.visitors[id] ? st.visitors[id].pal : 0, love0 = st.needs.love;
    for (let k = 1; k * 10 < minutes && st.visit; k++) {
      const ev = E.advance(st, t + k * 10 * MIN).events;
      for (const e of ev) { events.push(e); if (e.type === 'visitAct') acts.push(e); }
      if (each) each(st, t + k * 10 * MIN);
    }
    if (st.yard) E.act(st, 'goHouse', null, st.t);
    return { acts, events, pal0, love0, t };
  }
  // the programme is seeded: a save and reload in the middle of a visit changes nothing, and another seed gives other acts
  const run = (seed, reloadAfter) => {
    const st = E.create(seed, at(2026, 6, 10, 9), 'Koxa'); st.visitors.ciperka = rec(1, 1);
    let k = 0;
    const r = gardenVisit(st, 'ciperka', at(2026, 6, 10, 10), 90, s => {
      if (++k !== reloadAfter) return;
      const c = clone(s); E.repair(c); Object.keys(s).forEach(key => delete s[key]); Object.assign(s, c);   // the saved state, read again
    });
    return JSON.stringify([st, r.acts]);
  };
  ok(run(80) === run(80, 3) && run(80) === run(80, 5), 'a save and reload in the middle of a visit: the same acts and the same state');
  ok([81, 82, 83, 84].some(s => JSON.parse(run(s))[1].map(a => a.kind).join() !== JSON.parse(run(80))[1].map(a => a.kind).join()), 'another seed: other acts');
  ok(JSON.parse(run(80))[1].length >= 3, 'a visit in the garden has a programme of several acts');
  { // the programme draws nothing from st.n and changes no needs while Koxa is not with the visitor (indoors)
    const indoor = (id, kind, pal) => {
      const t = at(2026, 6, 10, 10), st = E.create(81, t - H, 'Koxa'); E.advance(st, t); basicCare(st, t); st.visitors[id] = rec(pal, pal);
      const n0 = st.n;
      st.visit = { id, since: t, until: t + 80 * MIN, gain: 0, palGain: 0, greeted: false, act: { kind, since: t, with: null } };
      const acts = [];
      for (let k = 1; k <= 6; k++) E.advance(st, t + k * 10 * MIN).events.forEach(e => { if (e.type === 'visitAct') acts.push(e.kind); });
      return { n: st.n - n0, needs: JSON.stringify(st.needs), acts: acts.join() };
    };
    const a = indoor('mourek', 'arrive', 0), b = indoor('fousek', 'nap', 3);
    ok(a.acts !== b.acts && a.n === b.n && a.needs === b.needs, `indoors: other acts (${a.acts} / ${b.acts}), the same random draws (${a.n}) and needs`);
    // in the garden: the joint acts change her needs, never the random sequence
    const garden = (id, pal) => { const st = E.create(81, at(2026, 6, 10, 9), 'Koxa'); st.visitors[id] = rec(pal, pal); const n0 = st.n; const r = gardenVisit(st, id, at(2026, 6, 10, 10), 60); return { n: st.n - n0, acts: r.acts.map(a => a.kind).join() }; };
    const g = garden('ciperka', 1), h = garden('mourek', 0);
    ok(g.acts !== h.acts && g.n === h.n, `in the garden: other acts (${g.acts} / ${h.acts}), the same random draws (${g.n})`);
  }
  // the step does not matter: 10-minute steps, 30 s steps and stroking her every 200 ms give the same acts
  function stepped(seed, id, pal, ms, stroke) {
    const st = E.create(seed, at(2026, 6, 10, 9), 'Koxa'); st.visitors[id] = rec(pal, pal);
    let t = at(2026, 6, 10, 10); while (E.weather(t, st) === 'rain') t += D;
    E.advance(st, t); basicCare(st, t); st.needs.energy = 90; st.yard = { since: t, snow: false, tree: null };
    st.visit = { id, since: t, until: t + 60 * MIN, gain: 0, palGain: 0, greeted: false, act: { kind: 'arrive', since: t, with: null } };
    const acts = [], when = [];
    let tree = false;
    for (let x = t + ms; st.visit; x += ms) {
      const ev = stroke ? E.act(st, 'stroke', { region: 'back', speed: 500 }, x).events : E.advance(st, x).events;
      for (const e of ev) { if (e.type === 'visitAct') { acts.push(e.kind + (e.with ? '+' : '')); when.push(x); } if (e.type === 'climbStuck') tree = true; }
    }
    return { acts, when, tree };
  }
  let same = 0, cmp = 0, gapBad = 0, perSec = 0;
  for (const [seed, id, pal] of [[1, 'ciperka', 1], [2, 'sedivka', 3], [3, 'mourek', 3], [4, 'bivoj', 0], [5, 'fousek', 4], [6, 'ciperka', 3], [7, 'rambo', 1], [8, 'liza', 3], [9, 'pacicka', 3], [10, 'bivoj', 4], [11, 'ciperka', 0], [12, 'sedivka', 4], [13, 'mourek', 1], [14, 'fousek', 3]]) {
    const a = stepped(seed, id, pal, 10 * MIN), b = stepped(seed, id, pal, 30000), c = stepped(seed, id, pal, 200, true);
    if (a.tree || b.tree || c.tree) continue;   // up the tree at another moment: the garden's own randomness, not the programme
    cmp++;
    if (a.acts.join() === b.acts.join() && b.acts.join() === c.acts.join()) same++;
    else console.log(`    ${seed} ${id}: ${a.acts.join()} | ${b.acts.join()} | ${c.acts.join()}`);
    // stroking every 200 ms: never two acts in a second, and after the greeting every act lasts at least its minimum
    for (let i = 1; i < c.when.length; i++) {
      if (c.when[i] - c.when[i - 1] < 1000) perSec++;
      const prev = c.acts[i - 1].replace('+', '');
      if (c.acts.slice(0, i).some(k => k.endsWith('+')) && c.when[i] - c.when[i - 1] < E.VISIT_ACTS[prev].min * MIN - 200) gapBad++;
    }
  }
  ok(cmp >= 8 && same === cmp, `10 min, 30 s and 200 ms steps give the same acts (${same}/${cmp})`);
  ok(perSec === 0 && gapBad === 0, `stroking every 200 ms: never two acts in a second (${perSec}), every act lasts its minimum (${gapBad} shorter)`);
  { // a visit that comes by itself, watched: 'visitor' then visitAct 'arrive' on the fence; visitAct only while watching
    const st = E.create(94, at(2026, 6, 1, 9), 'Koxa'); let arrivals = 0, arriveOk = 0, actsAway = 0;
    for (let t = st.t + 10 * MIN; t <= at(2026, 6, 15, 9); t += 10 * MIN) {
      const ev = E.advance(st, t).events;
      ev.forEach((e, i) => { if (e.type === 'visitor') { arrivals++; const n = ev[i + 1]; if (n && n.type === 'visitAct' && n.kind === 'arrive' && n.with === null && n.id === e.id) arriveOk++; } });
      if (new Date(t).getHours() === 20 && new Date(t).getMinutes() === 0) basicCare(st, t);
    }
    const away = E.create(94, at(2026, 6, 1, 9), 'Koxa');
    for (let t = away.t + 5 * H; t <= at(2026, 6, 15, 9); t += 5 * H) actsAway += E.advance(away, t).events.filter(e => e.type === 'visitAct').length;
    ok(arrivals > 5 && arriveOk === arrivals && actsAway === 0, `arrival: visitor + visitAct arrive (${arriveOk}/${arrivals}); none while nobody watches (${actsAway})`);
  }
  // the first joint act is greet, or standoff for a hissing pair; standoff only Bivoj < 3 hearts and Rambo < 2;
  // groom and snuggle only from 3 hearts; at most +½ heart a visit
  let firstOk = 0, firstN = 0, badStand = 0, badGroom = 0, badGain = 0, stand = 0, groom = 0, snug = 0, chase = 0, seen = new Set();
  for (let s = 1; s <= 12; s++) for (const id of Object.keys(E.VISITORS)) for (const p of [0, 1, 2, 3, 4.5]) {
    const st = E.create(s, at(2026, 6, 1 + s, 9), 'Koxa'); st.visitors[id] = rec(p, p);
    const r = gardenVisit(st, id, at(2026, 6, 1 + s, 10), 90);
    const joint = r.acts.filter(a => a.with === 'koxa');
    r.acts.forEach(a => seen.add(a.kind));
    const hissing = (id === 'bivoj' && p < 3) || (id === 'rambo' && p < 2);
    if (joint.length) { firstN++; if (joint[0].kind === (hissing ? 'standoff' : 'greet')) firstOk++; }
    for (const a of joint) {
      if (a.kind === 'standoff') { stand++; if (!hissing) badStand++; }
      if (a.kind === 'groom' || a.kind === 'snuggle') { a.kind === 'groom' ? groom++ : snug++; if (p < 3) badGroom++; }
      if (a.kind === 'chase' || a.kind === 'wrestle') chase++;
      if (a.id !== id || !E.VISIT_ACTS[a.kind].joint) badStand++;
    }
    if (hissing && joint.length > 1) badStand++;   // after a standoff they keep apart for the rest of the visit
    if (st.visitors[id].pal - r.pal0 > 0.5 + 1e-9 || st.visitors[id].pal < r.pal0) badGain++;
  }
  console.log(`  ${firstN} visits with joint acts: ${stand} standoffs, ${chase} chases/wrestles, ${groom} groomings, ${snug} snuggles`);
  ok(firstN > 300 && firstOk === firstN, `the first joint act is greet (standoff for a hissing pair): ${firstOk}/${firstN}`);
  ok(badStand === 0 && stand > 10, 'standoff only Bivoj < 3 hearts and Rambo < 2, once a visit, then they keep apart');
  ok(badGroom === 0 && groom > 10 && snug > 10 && chase > 20, 'groom and snuggle only from 3 hearts');
  ok(badGain === 0, 'Koxa gains at most ½ heart a visit and never loses one');
  ok(ACTS.every(k => seen.has(k) || k === 'bowl' || k === 'arrive' || E.VISIT_ACTS[k].kits), `every act occurs (missing: ${ACTS.filter(k => !seen.has(k)).join(', ')})`);   // kittens: 'Visitors 4'
  const bw = E.create(82, at(2026, 6, 10, 9), 'Koxa'); bw.owned.visitorBowl = true; bw.furniture.visitorBowl = { room: 'garden', x: 0.5, y: 0.8 };
  let bowl = 0; for (let d = 0; d < 6; d++) bowl += gardenVisit(bw, 'pacicka', at(2026, 6, 10 + d, 10), 90).acts.filter(a => a.kind === 'bowl').length;
  ok(bowl > 0, `greedy Pacička goes to the miska pro návštěvy (${bowl}×)`);
  const wi = E.create(83, at(2027, 1, 10, 9), 'Koxa'); let drinkW = 0;
  for (let d = 0; d < 8; d++) drinkW += gardenVisit(wi, 'mourek', at(2027, 1, 10 + d, 10), 90).acts.filter(a => a.kind === 'drink').length;
  ok(drinkW === 0, 'no drinking from the frozen pond in winter');
  // Šedivka (old, she) every day: Koxa's hearts grow to 3+, the diary entries appear with her name
  const fr = E.create(84, at(2026, 6, 1, 9), 'Koxa'); const ups = [];
  let day = at(2026, 6, 1, 10);
  for (let d = 0; d < 40 && !(fr.diary.palGroom && fr.diary.palSnuggle); d++) {
    const r = gardenVisit(fr, 'sedivka', day, 90); day = r.t + D;
    r.events.forEach(e => { if (e.type === 'palUp') ups.push(e.pal); });
    invariants(fr, `Šedivka day ${d}`);
  }
  ok(fr.visitors.sedivka.pal >= 3 && ups.join() === '1,2,3' + (fr.visitors.sedivka.pal >= 4 ? ',4' : '') + (fr.visitors.sedivka.pal >= 5 ? ',5' : ''), `pal grows over the visits (${fr.visitors.sedivka.pal}, palUp ${ups.join(',')})`);
  ok(fr.visitors.sedivka.friend === 0, "Koxa's hearts are her own: the player's stay 0");
  const dl = E.diary(fr), txt = id => JSON.stringify(dl.find(e => e.id === id).info);
  ok(fr.diaryCat.palFirst === 'sedivka' && txt('palFirst') === '{"cat":"sedivka","fem":true}', `palFirst: ${txt('palFirst')}`);
  ok(txt('palGroom') === '{"cat":"sedivka","fem":true}' && txt('palSnuggle') === '{"cat":"sedivka","fem":true}', `palGroom / palSnuggle: ${txt('palGroom')} / ${txt('palSnuggle')}`);
  const mo = clone(fr); mo.diaryCat = { palFirst: 'mourek', palGroom: 'bivoj', palSnuggle: 'fousek' }; E.repair(mo);
  const md = id => E.diary(mo).find(e => e.id === id).info;
  ok(md('palFirst').cat === 'mourek' && !md('palFirst').fem && md('palSnuggle').cat === 'fousek' && !md('palSnuggle').fem && md('palGroom').cat === 'bivoj' && !md('palGroom').fem, 'he: fem false (kamaráda, zdřímli schoulení, umyli)');
  const fresh = E.diary(E.create(85, at(2026, 6, 1), 'Koxa')).filter(e => e.id.startsWith('pal'));
  ok(fresh.length === 3 && fresh.every(e => !e.found && e.info === null), 'not found yet: a hint (the UI)');
  // Bivoj: Koxa hisses, but when the player befriends him in the garden she gets used to him
  const bv = E.create(86, at(2026, 6, 1, 9), 'Koxa'); let bday = at(2026, 6, 1, 10), standoffs = 0, greets = 0;
  for (let d = 0; d < 12; d++) {
    const r = gardenVisit(bv, 'bivoj', bday, 60, (s, t) => { if (s.visit) E.act(s, 'strokeVisitor', { id: 'bivoj' }, t); }); bday = r.t + D;
    standoffs += r.acts.filter(a => a.kind === 'standoff').length; greets += r.acts.filter(a => a.kind === 'greet').length;
  }
  ok(standoffs > 0 && bv.visitors.bivoj.pal >= 3 && greets > 0, `Bivoj: standoffs (${standoffs}) until Koxa has 3 hearts (${bv.visitors.bivoj.pal}), then greetings (${greets})`);
  // a standoff is mild: a little love and mood, nothing more
  const so = E.create(87, at(2026, 6, 10, 9), 'Koxa'); let low = 100, mvLow = 100;
  const sr = gardenVisit(so, 'rambo', at(2026, 6, 10, 10), 60, s => { low = Math.min(low, s.needs.love); mvLow = Math.min(mvLow, E.moodValue(s)); });
  const love0 = sr.love0;   // before the visit, so the first 10 minutes count too
  ok(sr.acts.some(a => a.kind === 'standoff') && love0 - low <= 6 && mvLow > 30, `a standoff with Rambo: love −${Math.round((love0 - low) * 10) / 10} at most, mood ${mvLow} at worst`);
  // an old save: Koxa takes over the player's hearts; the reaction is Koxa's own now
  const old = E.create(88, at(2026, 6, 10, 10), 'Koxa'); old.visitors = { bivoj: { friend: 3.5, met: old.t, visits: 4, fed: 0 }, rambo: { friend: 1, met: old.t, visits: 2, fed: 0 } };
  old.visit = { id: 'bivoj', since: old.t, until: old.t + H, gain: 0.5 };
  E.repair(old);
  ok(old.visitors.bivoj.pal === 3.5 && old.visitors.rambo.pal === 1 && old.visit.act.kind === 'wander' && old.visit.act.with === null && old.visit.palGain === 0 && old.visit.greeted === false, 'a save without pal: pal = friend, the visit gets a solo act');
  { // an old save with the player's 5 hearts (= Koxa's): the first friend is found, and before grooming or snuggling
    let found = 0, order = 0, n = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const os = E.create(seed, at(2026, 6, 10, 9), 'Koxa'); os.visitors = { sedivka: { friend: 5, met: os.t, visits: 6, fed: 0 } }; E.repair(os);
      gardenVisit(os, 'sedivka', at(2026, 6, 10, 10), 90);
      if (!Object.keys(os.diary).some(k => k.startsWith('pal'))) continue;
      n++; if (os.diary.palFirst && os.diaryCat.palFirst === 'sedivka') found++;
      if (['palGroom', 'palSnuggle'].every(k => !os.diary[k] || os.diary[k] >= os.diary.palFirst)) order++;
    }
    ok(n >= 4 && found === n && order === n, `old save, 5 hearts: palFirst found (${found}/${n}), never after palGroom / palSnuggle (${order}/${n})`);
  }
  const vb = E.create(89, at(2026, 6, 10, 10), 'Koxa'); vb.visitors.bivoj = rec(5, 0); vb.visit = { id: 'bivoj', since: vb.t, until: vb.t + H, gain: 0, palGain: 0, greeted: false, act: { kind: 'arrive', since: vb.t, with: null }, noticed: vb.t };
  const base = E.moodValue(E.create(89, at(2026, 6, 10, 10), 'Koxa'));
  ok(E.moodValue(vb) === base - 10, "Bivoj, the player's best friend: Koxa still hisses (pal 0)");
  vb.visit.act = { kind: 'greet', since: vb.t, with: 'koxa' }; vb.visitors.mourek = rec(0, 3);
  ok(E.moodValue(vb) === base + 5, 'mood from the joint act (greet +5) instead of the reaction');
  const al = E.album(Object.assign(clone(vb), { visitors: { liza: { friend: 1.5, pal: 3.75, met: vb.t, visits: 2, fed: 0 } } }));
  ok(al.visitors[0].hearts === 1 && al.visitors[0].pal === 3, 'album: hearts (player) and pal (Koxa), whole hearts');
  // garbage: repaired, canonical
  const g = clone(fr); g.visitors.sedivka.pal = 'x'; g.visitors.mourek = { friend: 2, pal: 9 }; g.visitors.liza = { friend: 1, pal: 1.3 };
  g.visit = { id: 'mourek', since: g.t - 10 * MIN, until: g.t + H, gain: 0, palGain: 7, greeted: 'yes', act: { kind: 'dance', since: 'y', with: 'x' } };
  E.repair(g);
  ok(g.visitors.sedivka.pal === g.visitors.sedivka.friend && g.visitors.mourek.pal === 5 && g.visitors.liza.pal === 1.25, 'pal: a number 0–5 in quarters, else the player\'s hearts');
  ok(g.visit.palGain === 0.5 && g.visit.greeted === false && g.visit.act.kind === 'wander' && g.visit.act.with === null && g.visit.act.since === g.visit.since, 'a broken act: wander alone from the start of the visit');
  invariants(g, 'garbage visit');
  for (const bad of [{ kind: 'chase', with: null }, { kind: 'nap', with: 'koxa' }, { kind: 'greet', with: 'koxa', since: g.t + H }, null, 'greet', { kind: '__proto__', with: null }]) {
    const b = clone(g); b.visit.act = bad; E.repair(b); const A = b.visit.act;
    ok((A.with === 'koxa') === E.VISIT_ACTS[A.kind].joint && A.since >= b.visit.since && A.since <= b.t && (A.kind === 'wander' || (bad && bad.kind === A.kind)), `act ${JSON.stringify(bad)} repaired to ${JSON.stringify(A)}`);
    invariants(b, `act ${JSON.stringify(bad)}`);
  }
  const dc = clone(fr); dc.diaryCat = { palSnuggle: 'tom', palFirst: 'liza', extra: 'mourek', palGroom: 'sedivka' }; delete dc.diary.palGroom; E.repair(dc);
  ok(JSON.stringify(dc.diaryCat) === '{"palFirst":"liza","palSnuggle":"sedivka"}' || JSON.stringify(dc.diaryCat) === '{"palFirst":"liza"}', `diaryCat: known cats of found entries only (${JSON.stringify(dc.diaryCat)})`);
  invariants(dc, 'diaryCat garbage');
  // the clock moved back in the middle of a visit: every time moves along
  const cb = E.create(90, at(2026, 6, 10, 10), 'Koxa'); cb.yard = { since: cb.t, snow: false, tree: null };
  cb.visit = { id: 'ciperka', since: cb.t, until: cb.t + 90 * MIN, gain: 0, palGain: 0, greeted: false, act: { kind: 'arrive', since: cb.t, with: null } };
  for (let k = 1; k <= 3; k++) E.advance(cb, cb.t + 10 * MIN);
  const ab = cb.visit.act.since - cb.visit.since; E.advance(cb, cb.t - 2 * H);
  ok(cb.visit && cb.visit.act.since - cb.visit.since === ab && cb.visit.act.since <= cb.t, 'clock back: the act moves with the visit');
  invariants(cb, 'clock back in a visit');
  // 30 days with the garden twice a day: joint acts only while Koxa is in the garden (never indoors, out or up the tree)
  let bad = 0, joint = 0, checks = 0;
  for (const seed of [91, 92, 93, 94, 95, 96]) {
    const st = E.create(seed, at(2026, 5, 1, 7), 'Koxa'); st.owned.visitorBowl = true; st.furniture.visitorBowl = { room: 'garden', x: 0.5, y: 0.8 };
    st.visitors = { ciperka: rec(1, 1), sedivka: rec(3, 3), mourek: rec(0, 0) };
    for (let t = st.t + 10 * MIN; t <= at(2026, 5, 31, 7); t += 10 * MIN) {
      const hr = new Date(t).getHours(), mi = new Date(t).getMinutes();
      E.advance(st, t);
      if ([8, 20].includes(hr) && mi === 0) basicCare(st, t);
      if ((hr === 10 || hr === 11 || hr === 17 || hr === 18) && !st.yard && !st.asleep) E.act(st, 'goGarden', null, t);   // asleep: the player waits
      if ((hr === 12 || hr === 19) && mi === 0 && st.yard) { if (st.yard.tree) E.act(st, 'fetchDown', null, t); E.act(st, 'goHouse', null, t); }
      if (hr === 11 && mi === 0 && st.visit) E.act(st, 'strokeVisitor', { id: st.visit.id }, t);
      if (st.visit) {
        checks++;
        const A = st.visit.act;
        if (A.with === 'koxa') { joint++; if (!st.yard || st.out || st.yard.tree) bad++; }
        if ((A.with === 'koxa') !== E.VISIT_ACTS[A.kind].joint) bad++;
      }
      if (mi === 0 && hr % 6 === 0) invariants(st, `garden days seed ${seed}`);
    }
  }
  ok(bad === 0 && joint > 30, `joint acts only in the garden (${joint} of ${checks} visit steps together, ${bad} wrong)`);
}

/* ---------- 22. Phase B: the player and the visitor ---------- */
section('Visitors 3');
{
  const rec = (friend, pal) => ({ friend, pal, met: 0, visits: 1, fed: 0 });
  const types = ev => ev.map(e => e.type);
  // a cat visiting at time t (moved to a dry day), Koxa cared for and awake; garden: she is in the garden with the player
  function visiting(seed, id, friend, pal, t, garden) {
    const probe = E.create(seed, t, 'Koxa');
    while (E.weather(t, probe) === 'rain') t += D;
    const st = E.create(seed, t - H, 'Koxa');
    E.advance(st, t); basicCare(st, t); st.needs.energy = 90;
    st.visitors[id] = rec(friend, pal);
    st.visit = { id, since: t, until: t + 2 * H, gain: 0, palGain: 0, greeted: false, act: { kind: 'arrive', since: t, with: null } };
    if (garden) st.yard = { since: t, snow: false, tree: null };
    return { st, t };
  }
  const T0 = at(2026, 6, 10, 10);
  // liked, neutral and disliked spots
  {
    const { st, t } = visiting(100, 'sedivka', 0, 0, T0);
    let ev = E.act(st, 'strokeVisitor', { id: 'sedivka', region: 'back', along: true, speed: 300 }, t).events;
    ok(ev.some(e => e.type === 'visitorPurr' && e.region === 'back' && e.liked === true) && st.visitors.sedivka.friend === 1, `Šedivka loves the back: +¾ +¼ (${st.visitors.sedivka.friend})`);
    ev = E.act(st, 'strokeVisitor', { id: 'sedivka', region: 'paws', along: true, speed: 300 }, t + MIN).events;
    ok(ev.some(e => e.type === 'visitorDislike' && e.region === 'paws' && e.why === 'region' && e.away === false) && st.visitors.sedivka.friend === 1, 'Šedivka: paws disliked, no friendship');
    ev = E.act(st, 'strokeVisitor', { id: 'sedivka', region: 'back', along: false, speed: 300 }, t + 2 * MIN).events;
    ok(ev.some(e => e.type === 'visitorDislike' && e.why === 'against'), 'against the fur: disliked');
    ev = E.act(st, 'strokeVisitor', { id: 'sedivka', region: 'back', speed: 1500 }, t + 3 * MIN).events;
    ok(ev.some(e => e.type === 'visitorDislike' && e.why === 'fast'), 'too fast: disliked');
    ev = E.act(st, 'strokeVisitor', { id: 'sedivka', region: 'back', speed: 60 }, t + 4 * MIN).events;
    ok(!ev.some(e => /^visitor/.test(e.type)) && st.visitors.sedivka.friend === 1, 'too slow: it does not notice');
    ev = E.act(st, 'strokeVisitor', { id: 'sedivka', region: 'head', along: 'sideways', speed: 300 }, t + 5 * MIN).events;
    ok(ev.some(e => e.type === 'visitorPurr' && e.liked === false) && st.visitors.sedivka.friend === 1, 'neutral (sideways): purrs, but neutral strokes stop at +1 a visit');
    for (let k = 6; k < 20; k++) E.act(st, 'strokeVisitor', { id: 'sedivka', region: 'back', speed: 300 }, t + k * MIN);
    ok(st.visitors.sedivka.friend === 1.5 && st.visit.gain === 1.5, `liked strokes: at most +1½ a visit (${st.visitors.sedivka.friend})`);
    invariants(st, 'liked strokes');
    const n = visiting(100, 'mourek', 0, 0, T0).st;
    for (let k = 0; k < 10; k++) E.act(n, 'strokeVisitor', { id: 'mourek', region: 'back', speed: 300 }, n.t + k * MIN);
    ok(n.visitors.mourek.friend === 1, 'neutral strokes only: at most +1 a visit (as before)');
    const u = visiting(100, 'mourek', 0, 0, T0).st;
    ok(E.act(u, 'strokeVisitor', { id: 'mourek', region: 'whiskers', speed: 300 }, u.t).events.some(e => e.type === 'visitorPurr' && !('region' in e)) && u.visitors.mourek.friend === 0.5, 'an unknown region: like the menu\'s Pohladit');
    // the nose (Art's region, SPEC §13.2) counts as the head: Mourek likes the head
    const nz = visiting(100, 'mourek', 0, 0, T0).st;
    ok(E.act(nz, 'strokeVisitor', { id: 'mourek', region: 'nose', along: true, speed: 300 }, nz.t).events.some(e => e.type === 'visitorPurr' && e.region === 'head' && e.liked) && nz.visitors.mourek.friend === 0.75,
      'a visitor\'s nose counts as its head (liked by Mourek)');
    invariants(nz, 'visitor nose');
  }
  // the likes table
  {
    const all = Object.keys(E.REGIONS);
    let bad = 0;
    for (const id of Object.keys(E.VISITORS)) {
      const L = E.visitorLikes(id);
      if (!L || !L.likes.length || L.likes.some(r => !all.includes(r) || L.dislikes.includes(r)) || L.dislikes.some(r => !all.includes(r)) || L.line !== id) bad++;
    }
    ok(bad === 0 && E.visitorLikes('liza').gentle && !E.visitorLikes('bivoj').gentle && E.visitorLikes('tom') === null, 'visitorLikes: known regions, the help line of the cat (line = its id), Líza only gently');
    ok(E.visitorLikes('ciperka').dislikes.join() === 'tail' && E.visitorLikes('rambo').dislikes.includes('belly') && E.visitorLikes('pacicka').likes.includes('chin') && E.visitorLikes('mourek').likes.includes('head'), 'Čiperka anything but the tail, Rambo hates the belly, Pacička the chin, Mourek the head');
  }
  // shy Líza: head and chin, gently; fast or elsewhere she runs off under 2 hearts, else she moves away a bit
  {
    let r = visiting(101, 'liza', 0, 0, T0);
    let ev = E.act(r.st, 'strokeVisitor', { id: 'liza', region: 'head', speed: 300 }, r.t).events;
    ok(ev.some(e => e.type === 'visitorPurr' && e.liked) && r.st.visit, 'Líza: a gentle stroke on the head is liked');
    ev = E.act(r.st, 'strokeVisitor', { id: 'liza', region: 'head', speed: 700 }, r.t + MIN).events;
    ok(ev.some(e => e.type === 'visitorLeave' && e.reason === 'shy') && !r.st.visit, 'Líza: a quick stroke (700 px/s) makes her run off');
    r = visiting(101, 'liza', 1.75, 0, T0);
    ev = E.act(r.st, 'strokeVisitor', { id: 'liza', region: 'back', speed: 300 }, r.t).events;
    ok(ev.some(e => e.type === 'visitorLeave' && e.reason === 'shy'), 'Líza under 2 hearts: the back makes her run off');
    r = visiting(101, 'liza', 2, 0, T0);
    ev = E.act(r.st, 'strokeVisitor', { id: 'liza', region: 'back', speed: 300 }, r.t).events;
    ok(ev.some(e => e.type === 'visitorDislike' && e.away === true) && r.st.visit && r.st.visitors.liza.friend === 2, 'Líza with 2 hearts: she just moves away a bit');
    invariants(r.st, 'Líza');
  }
  // grumpy Rambo: the belly makes him swipe under 3 hearts (a quarter heart once a visit), later he just dislikes it
  {
    let r = visiting(102, 'rambo', 2.5, 0, T0), hiss = 0;
    for (let k = 0; k < 5; k++) hiss += E.act(r.st, 'strokeVisitor', { id: 'rambo', region: 'belly', speed: 300 }, r.t + k * 1000).events.filter(e => e.type === 'visitorHiss' && e.region === 'belly').length;
    ok(hiss === 5 && r.st.visitors.rambo.friend === 2.25, `Rambo: swipes at every belly stroke (${hiss}), −¼ heart once a visit (${r.st.visitors.rambo.friend})`);
    r = visiting(102, 'rambo', 3, 0, T0);
    ok(E.act(r.st, 'strokeVisitor', { id: 'rambo', region: 'belly', speed: 300 }, r.t).events.some(e => e.type === 'visitorDislike') && r.st.visitors.rambo.friend === 3, 'Rambo with 3 hearts: no swipe, he just does not like it');
    // a neutral spot under 2 hearts: half the minutes he swipes, the same answer within a minute
    let mixed = 0, swipes = 0, n = 0;
    for (let s = 1; s <= 30; s++) {
      const q = visiting(s, 'rambo', 1, 0, T0), out = [];
      for (let k = 0; k < 6; k++) out.push(E.act(q.st, 'strokeVisitor', { id: 'rambo', region: 'head', speed: 300 }, q.t + 10 * MIN + k * 5000).events.some(e => e.type === 'visitorHiss'));
      if (out.some(x => x !== out[0])) mixed++;
      n++; if (out[0]) swipes++;
    }
    ok(mixed === 0 && swipes > 5 && swipes < 25, `Rambo at a neutral spot: ${swipes}/${n} minutes he swipes, never mixed within a minute (${mixed})`);
  }
  // stroke farming: any number of strokes within a minute counts once
  {
    const a = visiting(103, 'mourek', 0, 0, T0).st, a0 = a.t;
    for (let x = 0; x < 60000; x += 200) E.act(a, 'strokeVisitor', { id: 'mourek', region: 'back', speed: 400 }, a0 + x);
    ok(a.visitors.mourek.friend === 0.5, `300 strokes within a minute: +½ only (${a.visitors.mourek.friend})`);
    const c = visiting(103, 'mourek', 0, 0, T0), d = visiting(103, 'mourek', 0, 0, T0);
    for (let x = 0; x < 3 * MIN; x += 200) E.act(c.st, 'strokeVisitor', { id: 'mourek', region: 'head', speed: 400 }, c.t + x);
    for (let k = 0; k < 3; k++) E.act(d.st, 'strokeVisitor', { id: 'mourek', region: 'head', speed: 400 }, d.t + k * MIN);
    ok(c.st.visitors.mourek.friend === d.st.visitors.mourek.friend && c.st.visitors.mourek.friend === 1.5, `strokes every 200 ms for 3 min = one a minute (${c.st.visitors.mourek.friend} / ${d.st.visitors.mourek.friend})`);
  }
  // a treat from the hand
  {
    const { st, t } = visiting(104, 'pacicka', 0, 0, T0);
    const p0 = st.pamlsky;
    let ev = E.act(st, 'treatVisitor', { id: 'pacicka' }, t).events;
    ok(ev.some(e => e.type === 'visitorTreat' && e.id === 'pacicka') && st.pamlsky === p0 - 1 && st.visitors.pacicka.friend === 1, 'treatVisitor: a pamlsek, greedy Pacička +1 heart');
    ok(E.act(st, 'treatVisitor', { id: 'pacicka' }, t + MIN).events.find(e => e.type === 'refused').reason === 'treatGiven' && st.pamlsky === p0 - 1, 'once a visit');
    ok(E.act(st, 'feedVisitor', { id: 'pacicka' }, t + MIN).events[0].reason === 'fedToday', 'a treat counts as fed today');
    const m = visiting(104, 'mourek', 0, 0, T0); m.st.pamlsky = 0;
    ok(E.act(m.st, 'treatVisitor', { id: 'mourek' }, m.t).events[0].reason === 'noTreats' && m.st.visitors.mourek.friend === 0 && m.st.pamlsky === 0, 'no pamlsky: refused');
    m.st.pamlsky = 3;
    ok(E.act(m.st, 'treatVisitor', { id: 'mourek' }, m.t).events.some(e => e.type === 'visitorTreat') && m.st.visitors.mourek.friend === 0.5 && E.act(m.st, 'treatVisitor', { id: 'mourek' }, m.t).events[0].reason === 'treatGiven', 'Mourek +½, "už pamlsek dostal"');
    ok(E.act(m.st, 'treatVisitor', { id: 'liza' }, m.t).events[0].reason === 'notHere', 'an absent cat: refused');
    invariants(m.st, 'treat');
  }
  // the feather for two
  {
    const { st, t } = visiting(105, 'ciperka', 0, 0, T0, true);
    st.needs.fun = 50; const fun0 = st.needs.fun;
    let ev = E.act(st, 'playVisitor', { id: 'ciperka', caught: 'koxa' }, t).events;
    ok(ev.some(e => e.type === 'visitorPlay' && e.caught === 'koxa' && e.koxa === true) && st.visitors.ciperka.friend === 0.25 && st.visitors.ciperka.pal === 0.25 && st.needs.fun > fun0, 'playVisitor: +¼ heart, Koxa plays along (+¼ of hers, fun)');
    ev = E.act(st, 'playVisitor', { id: 'ciperka', caught: 'visitor' }, t + 30000).events;
    ok(ev[0].type === 'refused' && ev[0].reason === 'resting' && ev[0].vis === 'ciperka' && st.visitors.ciperka.friend === 0.25, 'one game a minute');
    for (let k = 1; k <= 5; k++) E.act(st, 'playVisitor', { id: 'ciperka', caught: 'visitor' }, t + k * MIN);
    ok(st.visitors.ciperka.friend === 0.5 && st.visit.playGain === 0.5 && st.visitors.ciperka.pal <= 0.5, `at most +½ a visit from games (${st.visitors.ciperka.friend}, Koxa ${st.visitors.ciperka.pal})`);
    const i = visiting(105, 'ciperka', 0, 0, T0), f0 = i.st.needs.fun;
    ev = E.act(i.st, 'playVisitor', { id: 'ciperka', caught: 'koxa' }, i.t).events;
    ok(ev.some(e => e.type === 'visitorPlay' && e.caught === 'visitor' && e.koxa === false) && i.st.visitors.ciperka.pal === 0 && i.st.needs.fun <= f0, 'Koxa indoors: only the visitor plays (caught = visitor)');
    invariants(st, 'feather');
  }
  // jealousy
  {
    const jcat = (seed, lvl, garden = true, pal = 1.5) => { const r = visiting(seed, 'mourek', 0, pal, T0, garden); r.st.bond = E.LEVELS[lvl].min; r.st.lvl = lvl; return r; };
    // the twin is the same cat at the same moment, only further in the random stream (st.n), as other advance steps
    // would leave it: the answer must come from the moment, never from rnd(st)
    let jealous = 0, again = 0, drew = 0;
    for (let s = 1; s <= 200; s++) {
      const a = jcat(s, 1), b = clone(a.st); b.n = (b.n + 7919) >>> 0;
      const n0 = a.st.n;
      const ja = E.act(a.st, 'strokeVisitor', { id: 'mourek', region: 'head', speed: 300 }, a.t).events.some(e => e.type === 'jealous');
      const jb = E.act(b, 'strokeVisitor', { id: 'mourek', region: 'head', speed: 300 }, a.t).events.some(e => e.type === 'jealous');
      if (ja) jealous++; if (ja === jb) again++; if (a.st.n !== n0) drew++;
    }
    ok(jealous > 35 && jealous < 90 && again === 200 && drew === 0, `jealous after a stroke in ${jealous}/200 (about 30 %), the same whatever the random stream (${again}/200, drew ${drew})`);
    // the same moment reached in 5-second steps or in one jump: the same answer
    let stepSame = 0;
    for (let s = 1; s <= 12; s++) {
      const a = jcat(s, 1), b = clone(a.st), c = clone(a.st), t1 = a.t + 3 * MIN;
      E.advance(b, t1); for (let x = a.t + 5000; x <= t1; x += 5000) E.advance(c, x);
      const jb = E.act(b, 'strokeVisitor', { id: 'mourek', region: 'head', speed: 300 }, t1).events.some(e => e.type === 'jealous');
      const jc = E.act(c, 'strokeVisitor', { id: 'mourek', region: 'head', speed: 300 }, t1).events.some(e => e.type === 'jealous');
      if (jb === jc) stepSame++;
    }
    ok(stepSame === 12, `5-second steps or one jump to the same moment: the same jealousy (${stepSame}/12)`);
    let low = 0, indoor = 0;
    for (let s = 1; s <= 60; s++) {
      const a = jcat(s, 0); if (E.act(a.st, 'strokeVisitor', { id: 'mourek', region: 'head', speed: 300 }, a.t).events.some(e => e.type === 'jealous')) low++;
      const b = jcat(s, 2, false); if (E.act(b.st, 'treatVisitor', { id: 'mourek' }, b.t).events.some(e => e.type === 'jealous')) indoor++;
    }
    ok(low === 0 && indoor === 0, 'never below Známá, never when she does not see it (indoors)');
    // a stroke once a minute for an hour: jealous at most every 20 min; strokes on Koxa within 2 min make it right
    let tooOften = 0, starts = 0, oks = 0, ends = 0, okBad = 0;
    for (let s = 1; s <= 15; s++) {
      const r = jcat(s, 2, true, 0.5); r.st.needs.energy = 28; r.st.needs.love = 60;   // no tree climbing, no chasing: awake for the hour
      let last = -1e15, open = null;
      for (let k = 0; k < 60; k++) {
        const t = r.t + k * MIN, ev = E.act(r.st, 'strokeVisitor', { id: 'mourek', region: 'head', speed: 300 }, t).events;
        for (const e of ev) {
          if (e.type === 'jealous') { starts++; if (t - last < 20 * MIN) tooOften++; last = t; open = t; }
          if (e.type === 'jealousEnd') ends++;
        }
        if (open !== null && s % 2 === 0 && t - open === MIN) {   // even seeds: stroke Koxa a minute later
          const love = r.st.needs.love, e2 = E.act(r.st, 'stroke', { region: 'back', along: true, speed: 300 }, t + 1000).events;
          if (e2.some(e => e.type === 'jealousOk')) oks++; else okBad++;
          if (r.st.jealous || !(r.st.needs.love > love)) okBad++;
          open = null;
        }
        if (!r.st.visit) break;
      }
      invariants(r.st, `jealousy seed ${s}`);
    }
    ok(starts > 3 && tooOften === 0, `jealous ${starts}× in 15 hours of strokes, never twice within 20 min`);
    ok(oks > 0 && okBad === 0 && ends > 0, `stroking her makes it right (${oks}×), else it ends by itself (${ends}×)`);
    // the end without stroking: a mild dip (love −4), the same whatever the step
    let seed = 1, r0;
    for (; seed < 200; seed++) { r0 = jcat(seed, 1); r0.st.needs.energy = 28; if (E.act(r0.st, 'strokeVisitor', { id: 'mourek', region: 'head', speed: 300 }, r0.t).events.some(e => e.type === 'jealous')) break; }
    const twin = clone(r0.st); twin.jealous = null;
    const big = clone(r0.st), small = clone(r0.st), t1 = r0.t + 5 * MIN;
    const endsBig = E.advance(big, t1).events.filter(e => e.type === 'jealousEnd').length;
    let endsSmall = 0; for (let x = r0.t + 5000; x <= t1; x += 5000) endsSmall += E.advance(small, x).events.filter(e => e.type === 'jealousEnd').length;
    E.advance(twin, t1);
    const dip = twin.needs.love - big.needs.love;
    ok(endsBig === 1 && endsSmall === 1 && !big.jealous && Math.abs(big.needs.love - small.needs.love) < 1e-3 && Math.abs(dip - 4) < 1e-3 && E.mood(big) !== 'sad', `jealousEnd once whatever the step, love −${Math.round(dip * 100) / 100} (mild)`);
    // stroking Koxa after the 2 minutes is too late
    const late = clone(r0.st);
    ok(!E.act(late, 'stroke', { region: 'back', along: true, speed: 300 }, r0.t + 2 * MIN).events.some(e => e.type === 'jealousOk') && !late.jealous, 'after 2 minutes: too late, it ended');
    // asleep, let out, back in the house or up the tree she cannot be stroked for it: it passes, no event, no dip
    {
      const J = ev => ev.filter(e => /^jealous/.test(e.type)).length, t5 = r0.t + 5 * MIN;
      const calm = clone(r0.st); calm.jealous = null; calm.needs.energy = 24;
      const sl = clone(r0.st); sl.needs.energy = 24;   // too tired: she falls asleep at once
      const jS = J(E.advance(sl, t5).events); E.advance(calm, t5);
      ok(sl.asleep && sl.yard && !sl.jealous && jS === 0 && Math.abs(sl.needs.love - calm.needs.love) < 1e-6 && !E.health(sl).jealous, `jealous, then asleep: it passes without the dip (love ${Math.round(sl.needs.love * 100) / 100} = ${Math.round(calm.needs.love * 100) / 100})`);
      const sl5 = clone(r0.st); sl5.needs.energy = 24; let j5 = 0;
      for (let x = r0.t + 5000; x <= t5; x += 5000) j5 += J(E.advance(sl5, x).events);
      ok(j5 === 0 && !sl5.jealous && Math.abs(sl5.needs.love - sl.needs.love) < 1e-3, 'asleep: the same in 5-second steps');
      const lo = friend(clone(r0.st)), jl = J(E.act(lo, 'letOut', null, r0.t + 30000).events) + J(E.advance(lo, t5).events);
      const loT = friend(clone(r0.st)); loT.jealous = null; E.act(loT, 'letOut', null, r0.t + 30000); E.advance(loT, t5);
      ok(lo.out && !lo.jealous && jl === 0 && Math.abs(lo.needs.love - loT.needs.love) < 1e-6, 'jealous, then let out: it passes without the dip');
      const gh = clone(r0.st), jh = J(E.act(gh, 'goHouse', null, r0.t + 30000).events) + J(E.advance(gh, t5).events);
      const ghT = clone(r0.st); ghT.jealous = null; E.act(ghT, 'goHouse', null, r0.t + 30000); E.advance(ghT, t5);
      ok(!gh.yard && !gh.jealous && jh === 0 && Math.abs(gh.needs.love - ghT.needs.love) < 1e-6, 'jealous, then back in the house: it passes without the dip');
      const tr = clone(r0.st); tr.yard.tree = { since: r0.t, calls: 0 };
      ok(J(E.advance(tr, t5).events) === 0 && !tr.jealous, 'jealous, then up the tree: it passes without the dip');
      invariants(sl, 'jealous asleep'); invariants(lo, 'jealous let out');
    }
    // repair, clock back
    const g = clone(r0.st); g.jealous = { since: g.t + H, id: 'mourek' }; E.repair(g); ok(g.jealous === null, 'repair: jealousy in the future dropped');
    const g2 = clone(r0.st); g2.jealous = { since: g2.t - 10 * MIN, id: 'mourek' }; E.repair(g2); ok(g2.jealous === null, 'repair: stale jealousy dropped');
    const g3 = clone(r0.st); g3.jealous = { since: g3.t, id: 'tom' }; g3.jealousAt = 'x'; E.repair(g3); ok(g3.jealous === null && g3.jealousAt === 0, 'repair: an unknown cat, a broken time');
    const cb = clone(r0.st); E.advance(cb, cb.t - H);
    ok(cb.jealous && cb.jealous.since === cb.t && cb.jealousAt === cb.t, 'clock back: jealousy moves with it');
    invariants(cb, 'jealousy clock back');
    invariants(r0.st, 'jealous');
  }
  // invite in for the night
  {
    const EVE = at(2026, 6, 10, 19);
    const inv = (seed, id, friend, pal, t = EVE, garden = false) => visiting(seed, id, friend, pal, t, garden);
    const why = (r, id) => E.canInvite(r.st, id, r.t).reason;
    let r = inv(110, 'sedivka', 5, 3);
    ok(E.canInvite(r.st, 'sedivka', r.t).ok === true && E.canInvite(r.st, 'sedivka', r.t).reason === null, 'canInvite: ok');
    ok(why(inv(110, 'sedivka', 4.75, 3), 'sedivka') === 'notFriend', 'friend < 5: "není tak velká kamarádka"');
    ok(why(inv(110, 'mourek', 4, 3), 'mourek') === 'notFriend', 'he: "není tak velký kamarád"');
    ok(why(inv(110, 'sedivka', 5, 2.75), 'sedivka') === 'notPals' && why(inv(110, 'mourek', 5, 2), 'mourek') === 'notPals', 'pal < 3: "nejsou kamarádky / kamarádi"');
    ok(why(inv(110, 'sedivka', 5, 3, at(2026, 6, 10, 15)), 'sedivka') === 'inviteHours', 'only in the evening');
    ok(why(r, 'mourek') === 'notHere' && why(r, 'tom') === 'noCat', 'only the cat visiting now');
    const o = inv(110, 'sedivka', 5, 3); friend(o.st); E.act(o.st, 'letOut', null, o.t);
    ok(why(o, 'sedivka') === 'outside' && E.act(o.st, 'invite', { id: 'sedivka' }, o.t).events[0].reason === 'outside', 'Koxa out: refused');
    const tr = inv(110, 'sedivka', 5, 3, EVE, true); tr.st.yard.tree = { since: tr.t, calls: 0 };
    ok(why(tr, 'sedivka') === 'onTree' && E.act(tr.st, 'invite', { id: 'sedivka' }, tr.t).events[0].reason === 'onTree', 'Koxa up the tree: refused');
    const before = JSON.stringify(r.st); E.canInvite(r.st, 'sedivka', r.t + 5 * MIN); ok(JSON.stringify(r.st) === before, 'canInvite changes nothing');
    // the invitation
    let ev = E.act(r.st, 'invite', { id: 'sedivka' }, r.t).events;
    const d0 = new Date(r.t), key0 = d0.getFullYear() * 10000 + (d0.getMonth() + 1) * 100 + d0.getDate();
    const until = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + 1, 7).getTime(), MORNING = until + H;
    ok(ev.some(e => e.type === 'visitorLeave' && e.reason === 'inside' && e.id === 'sedivka') && ev.some(e => e.type === 'guestIn' && e.id === 'sedivka') && !r.st.visit &&
      r.st.guest && r.st.guest.id === 'sedivka' && r.st.guest.until === until && r.st.invDay === key0, 'invite: the visit ends ("inside"), the guest stays until 7:00');
    const found = ev.find(e => e.type === 'found' && e.id === 'sleepover');
    ok(found && found.info.cat === 'sedivka' && found.info.fem === true && r.st.diaryCat.sleepover === 'sedivka' && JSON.stringify(E.diary(r.st).find(e => e.id === 'sleepover').info) === JSON.stringify(found.info), `diary: ${found && JSON.stringify(found.info)}`);
    ok(why(r, 'sedivka') === 'guestHere', 'already a guest');
    ok(E.act(r.st, 'treatVisitor', { id: 'sedivka' }, r.t).events[0].reason === 'guestWaits' && E.act(r.st, 'strokeVisitor', { id: 'sedivka', region: 'back', speed: 300 }, r.t).events.some(e => e.type === 'visitorPurr') && r.st.visitors.sedivka.friend === 5, 'the guest: strokes only, no hearts');
    // below the clamp (friend 4, Koxa's 3½): liked strokes, the menu's Pohladit and a disliked spot change neither
    {
      const gs = clone(r.st); gs.visitors.sedivka.friend = 4; gs.visitors.sedivka.pal = 3.5;
      const evG = [];
      for (let k = 0; k < 4; k++) evG.push(...E.act(gs, 'strokeVisitor', { id: 'sedivka', region: 'back', along: true, speed: 300 }, r.t + k * MIN).events);
      evG.push(...E.act(gs, 'strokeVisitor', { id: 'sedivka' }, r.t + 5 * MIN).events, ...E.act(gs, 'strokeVisitor', { id: 'sedivka', region: 'paws', speed: 300 }, r.t + 6 * MIN).events);
      ok(evG.some(e => e.type === 'visitorPurr' && e.liked) && evG.some(e => e.type === 'visitorDislike') && !evG.some(e => e.type === 'jealous' || e.type === 'visitorFriend') &&
        gs.visitors.sedivka.friend === 4 && gs.visitors.sedivka.pal === 3.5, `the guest with 4 hearts: strokes change no hearts (${gs.visitors.sedivka.friend}, Koxa ${gs.visitors.sedivka.pal})`);
      const evO = E.advance(gs, until + H).events;
      ok(evO.some(e => e.type === 'guestOut') && gs.visitors.sedivka.friend === 4.25 && gs.visitors.sedivka.pal === 3.75, `a good night from below 5: +¼ from the cat and +¼ of Koxa's (${gs.visitors.sedivka.friend}, ${gs.visitors.sedivka.pal})`);
    }
    invariants(r.st, 'guest in');
    // the night in 10-minute steps: no other visitors, she sleeps, no sleeping together with 3 hearts, home at 7:00
    const night = (st, from, step) => {
      const out = []; let visitors = 0;
      for (let x = from + step; x <= MORNING; x += step) for (const e of E.advance(st, x).events) { out.push(e); if (e.type === 'visitor') visitors++; }
      return { out, visitors };
    };
    const r3 = clone(r.st), n3 = night(r3, r.t, 10 * MIN);
    const go = n3.out.find(e => e.type === 'guestOut');
    ok(n3.visitors === 0 || n3.out.findIndex(e => e.type === 'visitor') > n3.out.findIndex(e => e.type === 'guestOut'), 'no visitor while the guest is in');
    ok(go && go.slept === false && !n3.out.some(e => e.type === 'guestSleep') && !r3.guest && r3.visitors.sedivka.pal === 3.25 && r3.visitors.sedivka.friend === 5, 'pal 3: they do not sleep together; at 7:00 home with +¼ of Koxa\'s hearts');
    invariants(r3, 'guest out');
    // pal 4: they sleep together (once an event), a little more love than a twin with 3¾
    const p4 = clone(r.st); p4.visitors.sedivka.pal = 4;
    const p3 = clone(r.st); p3.visitors.sedivka.pal = 3.75;
    let love4 = 0, love3 = 0;
    const n4 = night(p4, r.t, 10 * MIN); night(p3, r.t, 10 * MIN);
    const p4b = clone(r.st); p4b.visitors.sedivka.pal = 4; const p3b = clone(r.st); p3b.visitors.sedivka.pal = 3.75;
    E.advance(p4b, until - 10 * MIN); E.advance(p3b, until - 10 * MIN); love4 = p4b.needs.love; love3 = p3b.needs.love;
    ok(n4.out.filter(e => e.type === 'guestSleep').length === 1 && n4.out.find(e => e.type === 'guestOut').slept === true && love4 > love3 && love4 - love3 < 40, `pal 4: they sleep together, love ${Math.round(love4)} vs ${Math.round(love3)}`);
    // invited from the garden: Koxa comes in with the guest, and they sleep together in the house
    {
      const gy = inv(110, 'sedivka', 5, 4, EVE, true);
      const evY = E.act(gy.st, 'invite', { id: 'sedivka' }, gy.t).events;
      ok(evY.some(e => e.type === 'house') && !gy.st.yard && gy.st.guest && gy.st.guest.id === 'sedivka', 'invited from the garden: Koxa comes in too ("house")');
      const ny = night(gy.st, gy.t, 10 * MIN);
      ok(ny.out.filter(e => e.type === 'guestSleep').length === 1 && ny.out.find(e => e.type === 'guestOut').slept === true, 'then they sleep together in the house');
      // Koxa asleep in the garden (kept there): no sleeping together, no bonus, no mood from the guest
      const yd = clone(r.st); yd.visitors.sedivka.pal = 4; yd.yard = { since: yd.t, snow: false, tree: null };
      const ydNo = clone(yd); ydNo.guest = null;
      ok(E.moodValue(yd) === E.moodValue(ydNo), `Koxa in the garden: the guest inside does not lift her mood (${E.moodValue(yd)} / ${E.moodValue(ydNo)})`);
      let sleptOut = false; const outY = [];
      for (let x = yd.t + 10 * MIN; x <= MORNING; x += 10 * MIN) { outY.push(...E.advance(yd, x).events); if (yd.asleep && yd.yard) sleptOut = true; }
      ok(sleptOut && !outY.some(e => e.type === 'guestSleep') && outY.find(e => e.type === 'guestOut').slept === false, 'Koxa asleep in the garden: no "spí spolu"');
    }
    // the step does not matter: 10-minute steps or one jump give the same guest's end and hearts
    const one = clone(r.st); one.visitors.sedivka.pal = 4; const evOne = E.advance(one, MORNING).events;
    ok(evOne.filter(e => e.type === 'guestOut').length === 1 && one.visitors.sedivka.pal === p4.visitors.sedivka.pal && one.visitors.sedivka.friend === p4.visitors.sedivka.friend && !one.guest, 'one jump to the morning: the same end');
    // once a day: the same evening no other sleepover (the guest gone by a repair of a broken guest)
    const od = clone(r.st); od.guest = null; od.visit = { id: 'mourek', since: od.t, until: od.t + H, gain: 0 }; od.visitors.mourek = rec(5, 5);
    ok(why({ st: od, t: od.t + MIN }, 'mourek') === 'guestToday', 'at most one sleepover a day');
    const nx = clone(r3); E.advance(nx, until + 12 * H); nx.visit = { id: 'mourek', since: nx.t, until: nx.t + H, gain: 0 }; nx.visitors.mourek = rec(5, 5); nx.out = null; nx.yard = null;
    ok(E.canInvite(nx, 'mourek', nx.t).ok, `the next evening another one may come (${E.canInvite(nx, 'mourek', nx.t).reason})`);
    // a long absence, the clock moved back, repair
    const la = clone(r.st); const evLa = E.advance(la, r.t + 5 * D).events;
    ok(!la.guest && evLa.filter(e => e.type === 'guestOut').length === 1, 'a long absence: the guest went home in the morning');
    invariants(la, 'guest long absence');
    const ck = clone(r.st); E.advance(ck, r.t + 2 * H); const left = ck.guest.until - ck.t; E.advance(ck, ck.t - 3 * H);
    ok(ck.guest && ck.guest.until - ck.t === left && ck.guest.until - ck.guest.since <= 14 * H, 'clock back: the guest\'s night moves with it, never longer');
    invariants(ck, 'guest clock back');
    const rp = clone(r.st); rp.guest = { id: 'sedivka', since: rp.t, until: rp.t + 3 * D, slept: 'x' }; E.repair(rp); ok(rp.guest === null, 'repair: a guest for more than a night dropped');
    const rp2 = clone(r.st); rp2.guest = { id: 'tom', since: rp2.t, until: rp2.t + H }; rp2.invDay = 99999999; E.repair(rp2); ok(rp2.guest === null && rp2.invDay === 0, 'repair: an unknown guest, a broken day');
    const rp3 = clone(r.st); rp3.guest.slept = 1; rp3.visit = { id: 'sedivka', since: rp3.t, until: rp3.t + H, gain: 0 }; E.repair(rp3);
    ok(rp3.guest && rp3.guest.slept === false && rp3.visit === null, 'repair: the guest is not in the garden at the same time');
    invariants(rp3, 'guest repair');
  }
  // photos: the visitor's place, Koxa not in the picture
  {
    const { st, t } = visiting(120, 'mourek', 1, 1, T0, true);
    E.act(st, 'photo', { room: 'garden', pose: 'sit', vpose: ' loaf ', vx: 123.6, vflip: true }, t);
    let p = st.album[st.album.length - 1];
    ok(p.visitor === 'mourek' && p.vpose === 'loaf' && p.vx === 124 && p.vflip === true && !('nokoxa' in p), 'a photo with the visitor: vpose, vx, vflip');
    E.act(st, 'photo', { room: 'garden', vpose: 'x'.repeat(30), vx: 999, vflip: 'yes', nokoxa: true }, t + 1000);
    p = st.album[st.album.length - 1];
    ok(p.vpose.length === 20 && p.vx === 400 && !('vflip' in p) && p.nokoxa === true, 'vpose ≤ 20, vx ≤ 400, vflip only true; nokoxa');
    E.act(st, 'photo', { room: 'kitchen', vpose: 'sit', vx: 10, nokoxa: false }, t + 2000);
    p = st.album[st.album.length - 1];
    ok(p.visitor === null && !('vpose' in p) && !('vx' in p), 'indoors the visitor is not in the picture');
    ok(E.act(st, 'photo', { room: 'kitchen', nokoxa: true }, t + 3000).events[0].reason === 'photoEmpty', 'nobody in the picture: refused');
    const o = visiting(120, 'mourek', 1, 1, T0); friend(o.st); E.act(o.st, 'letOut', null, o.t);
    const evO = E.act(o.st, 'photo', { room: 'garden', vpose: 'sit', vx: 200 }, o.t + 1000).events;
    p = o.st.album[0];
    ok(evO.some(e => e.type === 'photo') && p.nokoxa === true && p.visitor === 'mourek', 'Koxa out: a photo of the visitor alone');
    ok(E.act(o.st, 'photo', { room: 'living' }, o.t + 2000).events[0].reason === 'outside', 'Koxa out, nobody else: refused');
    const gq = visiting(121, 'sedivka', 5, 3, at(2026, 6, 10, 19)); E.act(gq.st, 'invite', { id: 'sedivka' }, gq.t);
    E.act(gq.st, 'photo', { room: 'living', vpose: 'loaf', vx: 300 }, gq.t + 1000);
    p = gq.st.album[0];
    ok(p.visitor === 'sedivka' && p.vpose === 'loaf' && !('nokoxa' in p), 'the guest in the living room is in the photo');
    // on the lap: a photo keeps her there; indoors the guest is never in it, on the garden bench the visitor is
    const lp = visiting(121, 'sedivka', 5, 3, at(2026, 6, 10, 19)); E.act(lp.st, 'invite', { id: 'sedivka' }, lp.t);
    E.act(lp.st, 'lapOn', null, lp.t + 1000);
    const evL = E.act(lp.st, 'photo', { room: 'lap', pose: 'lapLoaf' }, lp.t + 2000).events;
    p = lp.st.album[0];
    ok(lp.st.lap && !evL.some(e => e.type === 'lapOff') && p.room === 'lap' && p.visitor === null && !('vx' in p), 'a lap photo indoors: she stays on the lap, the guest is not in it');
    const lb = visiting(122, 'mourek', 1, 1, T0, true); E.act(lb.st, 'lapOn', null, lb.t + 1000);
    const environment = { weather: 'rain', temp: 8, sunX: 0.4, treeDecor: 'white', month: 6, day: 10, week: 1, holiday: [] };
    const evB = E.act(lb.st, 'photo', { room: 'lap', pose: 'lapLoaf', place: 'bench', environment }, lb.t + 2000).events;
    ok(lb.st.lap && !evB.some(e => e.type === 'lapOff') && lb.st.album[0].visitor === 'mourek', 'a lap photo on the garden bench: the visitor is in it');
    const benchPhoto = lb.st.album[0];
    ok(benchPhoto.place === 'bench' && JSON.stringify(benchPhoto.environment) === JSON.stringify(environment), 'bench photo keeps its place and weather');
    const restored = clone(lb.st); E.repair(restored);
    ok(restored.album[0].place === 'bench' && JSON.stringify(restored.album[0].environment) === JSON.stringify(environment), 'bench photo survives repair');
    restored.album[0].place = 'invalid'; E.repair(restored);
    ok(!('place' in restored.album[0]), 'invalid lap place is discarded');
    ok(!('place' in p), 'old lap photo keeps its original chair default');
    invariants(lp.st, 'lap photo'); invariants(lb.st, 'bench photo');
    invariants(st, 'photos'); invariants(o.st, 'photo out'); invariants(gq.st, 'photo guest');
    // an older photo stays as it was; broken new fields are dropped
    const old = { id: 1, t: t - D, pose: 'sit', room: 'garden', mood: 'calm', phase: 'day', season: 'summer', note: '', visitor: 'mourek' };
    const h = clone(st); h.album = [clone(old), Object.assign(clone(old), { id: 2, t: t - D + 1, vx: 'x', vflip: 'yes', nokoxa: 1, vpose: 7 }), Object.assign(clone(old), { id: 3, t: t - D + 2, visitor: null, vpose: 'sit', vx: 5, nokoxa: true })];
    E.repair(h);
    ok(JSON.stringify(h.album[0]) === JSON.stringify(old) && JSON.stringify(h.album[1]) === JSON.stringify(Object.assign(clone(old), { id: 2, t: t - D + 1 })) && !('vpose' in h.album[2]) && !('nokoxa' in h.album[2]), 'repair: an old photo unchanged, broken fields dropped');
    invariants(h, 'old photos');
  }
  // a month with the garden, treats, games, strokes and evening invitations: canonical every day, guests never stay long
  {
    let guests = 0, longGuest = 0, jealous = 0;
    for (const seed of [130, 131]) {
      const st = E.create(seed, at(2026, 5, 1, 7), 'Koxa'); st.owned.visitorBowl = true; st.furniture.visitorBowl = { room: 'garden', x: 0.5, y: 0.8 };
      st.bond = L2; st.lvl = 2; st.pamlsky = 500;
      for (const id of Object.keys(E.VISITORS)) st.visitors[id] = rec(4.5, 3.5);
      for (let t = st.t + 10 * MIN; t <= at(2026, 5, 31, 7); t += 10 * MIN) {
        const hr = new Date(t).getHours(), mi = new Date(t).getMinutes();
        for (const e of E.advance(st, t).events) if (e.type === 'jealous') jealous++;
        if ([8, 20].includes(hr) && mi === 0) basicCare(st, t);
        if ((hr === 10 || hr === 18) && mi === 0) E.act(st, 'goGarden', null, t);
        if ((hr === 12 || hr === 21) && mi === 30 && st.yard) { if (st.yard.tree) E.act(st, 'fetchDown', null, t); E.act(st, 'goHouse', null, t); }
        if (st.visit && st.yard) {
          const id = st.visit.id, L = E.visitorLikes(id);
          for (const e of E.act(st, 'strokeVisitor', { id, region: L.likes[0], speed: 300 }, t + 1000).events) if (e.type === 'jealous') jealous++;
          if (st.visit) E.act(st, 'treatVisitor', { id }, t + 2000);
          if (st.visit) E.act(st, 'playVisitor', { id, caught: 'koxa' }, t + 3000);
          if (st.visit && E.canInvite(st, id, t + 4000).ok) E.act(st, 'invite', { id }, t + 4000);
        }
        if (st.guest) { guests += mi === 0 && hr === 23 ? 1 : 0; if (t - st.guest.since > 14 * H) longGuest++; }
        if (mi === 0 && hr % 6 === 0) invariants(st, `month seed ${seed}`);
      }
    }
    console.log(`  a month × 2: ${guests} nights with a guest, ${jealous} jealous moments`);
    ok(guests > 3 && longGuest === 0 && jealous > 3, 'sleepovers happen, never longer than a night; jealousy happens');
  }
  // a visitor fuzz: the Phase B actions with good and garbage arguments, minutes apart, sometimes hours or back in time
  {
    const seen = {};
    for (const seed of [140, 141, 142, 143, 144, 145]) {
      let x = seed;
      const r = () => { x = (Math.imul(x ^ (x >>> 15), 0x2C1B3C6D) + 0x6D2B79F5) >>> 0; x ^= x >>> 12; return (x >>> 0) / 4294967296; };
      const pick = a => a[Math.floor(r() * a.length)];
      const st = E.create(seed, at(2026, 6, 1, 16), 'Koxa'); st.bond = L2; st.lvl = 2; st.pamlsky = 40;
      for (const id of Object.keys(E.VISITORS)) st.visitors[id] = rec(pick([0, 1.5, 4.75, 5]), pick([0, 2.5, 3, 4]));
      let t = st.t;
      const ids = Object.keys(E.VISITORS).concat('tom', null);
      const ARG = {
        strokeVisitor: id => ({ id, region: pick(Object.keys(E.REGIONS).concat(null, 'nose')), along: pick([true, false, 'sideways']), speed: pick([60, 300, 700, 1500, 'fast', NaN]) }),
        playVisitor: id => ({ id, caught: pick(['koxa', 'visitor', 7]) }),
        photo: () => ({ room: pick(['garden', 'living', 'lap', 'kitchen']), vpose: pick(['sit', '', 9]), vx: pick([0, 250.5, 1e9, NaN]), vflip: pick([true, 'x']), nokoxa: pick([true, false]) }),
        stroke: () => ({ region: 'back', along: true, speed: 300 }), scratch: () => ({ region: 'head', seconds: 1 }),
      };
      for (let i = 0; i < 1500; i++) {
        const k = r();
        t += k < 0.8 ? Math.floor(r() * 3 * MIN) : k < 0.97 ? Math.floor(r() * 6 * H) : -Math.floor(r() * 2 * H);
        if (!st.visit && !st.guest && r() < 0.3) { st.visit = { id: pick(Object.keys(E.VISITORS)), since: st.t, until: st.t + 90 * MIN, gain: 0 }; E.repair(st); }
        const id = st.visit && r() < 0.8 ? st.visit.id : st.guest && r() < 0.5 ? st.guest.id : pick(ids);
        const a = pick(['strokeVisitor', 'strokeVisitor', 'strokeVisitor', 'treatVisitor', 'playVisitor', 'invite', 'photo', 'feedVisitor', 'stroke', 'scratch', 'goGarden', 'goGarden', 'goHouse', 'advance', 'fetchDown', 'basic']);
        let res;
        if (a === 'advance') res = E.advance(st, t);
        else if (a === 'basic') { basicCare(st, t); res = { st, events: [] }; }
        else res = E.act(st, a, ARG[a] ? ARG[a](id) : { id }, t);
        for (const e of res.events) seen[e.type] = (seen[e.type] || 0) + 1;
        if (st.guest && st.guest.until - st.guest.since > 14 * H) ok(false, `visitor fuzz ${seed}: a guest for more than a night`);
        if (st.guest && st.visit && st.guest.id === st.visit.id) ok(false, `visitor fuzz ${seed}: the guest also in the garden`);
        invariants(st, `visitor fuzz ${seed} step ${i}`);
        if (failed > 20) break;
      }
    }
    const need = ['visitorPurr', 'visitorDislike', 'visitorHiss', 'visitorTreat', 'visitorPlay', 'jealous', 'jealousOk', 'jealousEnd', 'guestIn', 'guestOut', 'photo'];
    console.log(`  visitor fuzz: ${need.map(k => `${k} ${seen[k] || 0}`).join(', ')}`);
    ok(need.every(k => seen[k] > 0), `the visitor fuzz meets every new event (missing: ${need.filter(k => !seen[k]).join(', ')})`);
  }
}

section('Visitors 4 (kittens)');
{
  const rec = (friend, pal) => ({ friend, pal, met: 0, visits: 1, fed: 0 });
  const T0 = at(2026, 5, 1, 8);
  const bowl = st => { st.owned.visitorBowl = true; st.furniture.visitorBowl = { room: 'garden', x: 0.5, y: 0.8 }; return st; };
  // a cat with friends among the mothers: Líza (3 hearts, Koxa's 3) and Pacička (4, Koxa's 1), and the visitors' bowl
  const mothers = (seed, t = T0) => { const st = bowl(E.create(seed, t, 'Koxa')); st.visitors.liza = rec(3, 3); st.visitors.pacicka = rec(4, 1); return st; };
  const midnight = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  // `days` of life in `step` advances: care at 8 and 20, the garden 9–13 and 15–19; each(st, t, events) after every advance
  function live(st, days, step, each) {
    const end = st.t + days * D;
    for (let t = st.t + step; t <= end; t += step) {
      const d = new Date(t), hr = d.getHours(), mi = d.getMinutes(), s = d.getSeconds();
      const on = h => hr === h && mi === 0 && s < step / 1000;
      const ev = E.advance(st, t).events;   // first: a visit that starts now is seen here, not inside an act
      if (on(8) || on(20)) basicCare(st, t);
      if (on(9) || on(15)) E.act(st, 'goGarden', null, t);
      if ((on(13) || on(19)) && st.yard) { if (st.yard.tree) E.act(st, 'fetchDown', null, t); E.act(st, 'goHouse', null, t); }
      if (each) each(st, t, ev);
    }
    return st;
  }
  // eligibility: never before 7 days, never without 3 hearts with a mother, never Šedivka or a tom, at most 3, 120 days apart
  {
    let early = 0, n = 0, wait = [], aways = new Set(), sizes = new Set(), moms = new Set(), boys = 0, kits = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const st = live(mothers(seed), 40, H);
      if (!st.litter) continue;
      n++; wait.push((st.litter.since - T0) / D);
      if (st.litter.since - st.born < 7 * D) early++;
      aways.add((st.litter.back - st.litter.since) / D); moms.add(st.litter.mother);
      const L = st.kits.filter(k => k.born === st.litter.since);
      sizes.add(L.length); kits += L.length; boys += L.filter(k => !k.fem).length;
      if (st.litter.since !== midnight(st.litter.since) || L.some(k => k.mother !== st.litter.mother) || st.litter.count !== 1) early += 100;
    }
    wait.sort((a, b) => a - b);
    console.log(`  litters in 40 days: ${n}/30, the median day ${wait[n >> 1].toFixed(1)}, away ${[...aways]} days, ${[...sizes].sort()} kittens, ${boys}/${kits} toms`);
    ok(n >= 27 && early === 0 && wait[n >> 1] <= 7 + 14, 'a litter at the earliest 7 days after the start, at midnight, usually within two weeks after that');
    ok(aways.size === 2 && aways.has(2) && aways.has(3) && [2, 3, 4].every(k => sizes.has(k)) && sizes.size === 3 && moms.size === 2 && !moms.has('sedivka'), 'away 2 or 3 days, 2–4 kittens, the mothers with 3+ hearts');
    ok(boys > kits * 0.25 && boys < kits * 0.75, 'kittens of both sexes');
    // nobody may have them: under 3 hearts, Šedivka, the toms
    const none = [];
    for (let seed = 1; seed <= 6; seed++) {
      const st = bowl(E.create(seed, T0, 'Koxa'));
      st.visitors = { liza: rec(2.75, 4), ciperka: rec(2.5, 3), pacicka: rec(0, 0), sedivka: rec(5, 5), mourek: rec(5, 5), bivoj: rec(5, 5), rambo: rec(5, 5), fousek: rec(5, 5) };
      live(st, 60, 2 * H);
      none.push(st.litter, st.kits.length);
    }
    ok(none.every(x => !x), 'no litter under 3 hearts, with Šedivka or with a tom');
    // three litters at most, 120 days apart
    const g = mothers(7, T0); g.born = T0 - 200 * D;
    g.litter = { mother: 'liza', since: midnight(T0 - 100 * D), back: midnight(T0 - 100 * D) + 2 * D, count: 1 };
    E.repair(g);
    live(g, 19, 2 * H);
    ok(g.litter.count === 1 && g.kits.length === 0, 'no second litter within 120 days');
    live(g, 60, 2 * H);
    ok(g.litter.count === 2 && g.litter.since - midnight(T0 - 100 * D) >= 120 * D - H && g.kits.length >= 2 && g.kits.every(k => /^k[5-8]$/.test(k.id)), `the second litter after 120 days: ids k5–k8 (${g.kits.map(k => k.id)})`);
    const m = mothers(8, T0); m.born = T0 - 900 * D; m.litter = { mother: 'pacicka', since: midnight(T0 - 300 * D), back: midnight(T0 - 300 * D) + 3 * D, count: 3 };
    E.repair(m); live(m, 60, 2 * H);
    ok(m.litter.count === 3 && m.kits.length === 0, 'at most three litters a game');
    invariants(g, 'second litter'); invariants(m, 'three litters');
    // never while the mother sleeps over: the same day with Líza as the guest gives no litter that night
    const lizaOnly = () => { const s = mothers(2); s.visitors.pacicka = rec(0, 0); return s; };
    const a = live(lizaOnly(), 30, H), L = a.litter.since;
    const b = lizaOnly(); live(b, (L - 3 * H - b.t) / D, H);
    b.guest = { id: 'liza', since: b.t, until: b.t + 10 * H, slept: false }; b.visit = null;
    E.advance(b, L + H);
    ok(a.litter.mother === 'liza' && (!b.litter || b.litter.since !== L), 'no litter on the night the mother sleeps over');
    invariants(b, 'guest night');
  }
  // the same litter day and kittens whatever the step: 10-minute advances, 30-second ones, irregular ones
  {
    const s10 = live(mothers(2), 11, 10 * MIN), s30 = live(mothers(2), 11, 30 * 1000);
    const irr = mothers(2); let x = 5;
    for (let t = T0; t < T0 + 11 * D;) { x = (x * 1103515245 + 12345) % 2147483648; t = Math.min(T0 + 11 * D, t + 1000 + x % (3 * H)); E.advance(irr, t); }
    const pick = st => JSON.stringify([st.litter, st.kits]);
    ok(s10.litter && pick(s10) === pick(s30) && pick(s10) === pick(irr), `the same litter in 10 min, 30 s and irregular steps (${s10.litter && new Date(s10.litter.since).toDateString()})`);
  }
  // the mother is away, then comes with all her kittens; the kittens come only with her until 21 days, then alone
  {
    let bad = [], kittensEv = 0, group = 0, alone = 0, grown = 0, acts = {}, kitOutside = 0, diaryOk = 0, runs = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const st = mothers(seed);
      let firstSeen = null;
      live(st, 70, 10 * MIN, (s, t, ev) => {
        const Lt = s.litter;
        for (const e of ev) {
          if (e.type === 'visitor') {
            const V = E.visitor(s, e.id);
            if (Lt && e.id === Lt.mother && t >= Lt.since && t < Lt.back + 10 * MIN && s.visit && s.visit.since < Lt.back) bad.push(`${seed}: the mother came while away`);
            if (V.mother) {
              alone++;
              if (V.ageDays < 21) bad.push(`${seed}: ${e.id} alone at ${V.ageDays} days`);
            }
            if (e.kits) {
              group++;
              const want = s.kits.filter(k => k.mother === e.id && s.visit.since - k.born < 21 * D).map(k => k.id);
              if (e.kits.join() !== want.join() || s.visit.kits.join() !== want.join()) bad.push(`${seed}: kits ${e.kits} want ${want}`);
            } else if (Lt && e.id === Lt.mother && s.kits.some(k => k.mother === e.id && s.visit.since - k.born < 21 * D)) bad.push(`${seed}: the mother without her small kittens`);
          }
          if (e.type === 'kittens' && e.alone) { if (!(e.n === 1 && e.ids.join() === s.visit.id && E.visitor(s, e.ids[0]).ageDays >= 21)) bad.push(`${seed}: kittens alone ${JSON.stringify(e)}`); }
          else if (e.type === 'kittens') {
            kittensEv++;
            if (firstSeen === null) firstSeen = t;
            if (!(e.n >= 2 && e.n <= 4 && e.ids.length === e.n && t >= Lt.back)) bad.push(`${seed}: kittens ${JSON.stringify(e)}`);
          }
          if (e.type === 'kitGrown') { grown++; if (E.visitor(s, e.id).ageDays < 21) bad.push(`${seed}: kitGrown at ${E.visitor(s, e.id).ageDays}`); }
          if (e.type === 'visitAct' && E.VISIT_ACTS[e.kind].kits) {
            acts[e.kind] = (acts[e.kind] || 0) + 1;
            if (E.VISIT_ACTS[e.kind].partner && !(s.visit && s.visit.kits.includes(e.kit) || !s.visit)) bad.push(`${seed}: partner ${e.kit}`);
          }
        }
        if (s.visit && s.visit.act && E.VISIT_ACTS[s.visit.act.kind].kits && !(s.yard && !s.asleep)) kitOutside++;
      });
      if (!st.litter) continue;
      runs++;
      const dl = E.diary(st), dk = dl.find(e => e.id === 'kittens'), dg = dl.find(e => e.id === 'kitGrown');
      const ids = st.kits.filter(k => k.mother === st.litter.mother).map(k => k.id);
      if (dk.found && dk.info.cat === st.litter.mother && ids.every(n => dk.info.kits.includes(n)) && dk.info.kits.length === ids.length &&
        dg.found && E.visitor(st, dg.info.cat) && E.visitor(st, dg.info.cat).fem === dg.info.fem) diaryOk++;
    }
    console.log(`  12 lives of 70 days: ${kittensEv} litters seen, ${group} visits with kittens, ${alone} visits of young cats, ${grown} kitGrown, acts ${JSON.stringify(acts)}`);
    ok(bad.length === 0, `kittens visit right: ${bad.slice(0, 4).join('; ')}`);
    ok(kittensEv === runs && runs >= 10 && group >= runs * 3 && alone > runs && grown >= runs, 'each litter is seen, comes with its mother several times, then alone');
    ok(acts.kitPlay > 0 && acts.kitFlee > 0 && acts.kitGroom > 0 && kitOutside === 0, 'kitPlay, kitFlee, kitGroom happen, only with Koxa awake in the garden');
    ok(diaryOk === runs, `the diary: the kittens by name and the first one alone (${diaryOk}/${runs})`);
    const st = mothers(1); live(st, 70, 10 * MIN);
    invariants(st, 'kittens 70 days');
  }
  // a state with Líza's kittens: k1 Micinka (she, 5 days), k2 Tygřík (he, 5 days), k3 (30 days) and k4 (70 days) of Pacička
  const T = at(2026, 6, 10, 10);
  function family(t = T) {
    let u = t; const probe = E.create(5, u, 'Koxa'); while (E.weather(u, probe) === 'rain') u += D;
    const st = bowl(E.create(5, u - 100 * D, 'Koxa'));
    E.advance(st, u - 100 * D + H); st.t = u; st.asleep = false; st.wokeAt = u; st.day = { key: Number(new Date(u).toISOString().slice(0, 10).replace(/-/g, '')), ms: 0, food: 0, mood: 0, minE: 100, treats: 0, ttreats: 0, q: false, acted: false };
    basicCare(st, u); st.needs.energy = 90; st.lvl = 2; st.bond = L2; st.pamlsky = 20;
    const b5 = midnight(u - 5 * D), b30 = midnight(u - 30 * D), b70 = midnight(u - 70 * D);
    st.kits = [
      { id: 'k1', mother: 'pacicka', name: 'Žofka', named: true, fem: true, coat: 'pacicka', born: b70, trait: 'greedy', solo: b70 + 22 * D },
      { id: 'k5', mother: 'pacicka', name: 'Drobek', named: false, fem: false, coat: 'mourek', born: b30, trait: 'shy', solo: 0 },
      { id: 'k9', mother: 'liza', name: 'Micinka', named: false, fem: true, coat: 'liza', born: b5, trait: 'shy', solo: 0 },
      { id: 'k10', mother: 'liza', name: 'Tygřík', named: false, fem: false, coat: 'rambo', born: b5, trait: 'playful', solo: 0 },
    ];
    st.litter = { mother: 'liza', since: b5, back: b5 + 2 * D, count: 3 };
    st.visitors = { liza: rec(5, 3), pacicka: rec(4, 2), k1: rec(5, 3), k5: { friend: 0, pal: 0, met: 0, visits: 0, fed: 0 }, k9: rec(0, 0), k10: rec(0, 0) };
    E.repair(st);
    return st;
  }
  const withKits = (st, garden) => { st.visit = { id: 'liza', since: st.t, until: st.t + 2 * H, gain: 0, palGain: 0, greeted: false, act: { kind: 'arrive', since: st.t, with: null }, kits: ['k10', 'k9', 'k1', 'x'] }; if (garden) st.yard = { since: st.t, snow: false, tree: null }; E.repair(st); return st; };
  // visitor() and visitorIds()
  {
    const st = family();
    ok(E.visitorIds(st).join() === Object.keys(E.VISITORS).concat('k1', 'k5', 'k9', 'k10').join(), 'visitorIds: the eight, then the kittens');
    const all = E.visitorIds(st).map(id => E.visitor(st, id));
    ok(all.every(v => v && (v.name === null ? !v.mother : typeof v.name === 'string') && typeof v.fem === 'boolean' && typeof v.trait === 'string' && typeof v.coat === 'string' && Object.prototype.hasOwnProperty.call(E.VISITORS, v.coat) && v.kit >= 0 && v.kit <= 1), 'visitor(): every id has a name, sex, trait, a neighbour\'s coat and kit 0–1');
    ok(Object.keys(E.VISITORS).every(id => { const v = E.visitor(st, id); return v.coat === id && v.kit === 0 && v.mother === null && v.name === null; }), 'the eight: their own coat, kit 0, no mother');
    const m = E.visitor(st, 'k9'), b = E.visitor(st, 'k5'), g = E.visitor(st, 'k1');
    ok(m.name === 'Micinka' && m.fem && m.mother === 'liza' && m.ageDays === 5 && m.small && m.kit > 0.8 && b.ageDays === 30 && !b.small && b.kit > 0.2 && b.kit < 0.35 && g.kit === 0 && g.ageDays === 70, `kittens: age and kit (${m.kit}, ${b.kit}, ${g.kit})`);
    ok(E.visitor(st, 'k2') === null && E.visitor(st, 'tom') === null && E.visitor(st, null) === null && E.visitor(st, '__proto__') === null, 'visitor(): null for unknown ids');
    // the growth curve: 1 up to 2 days, 0.35 at 21, 0 from 60, never growing back
    const c = clone(st), ks = [];
    for (let a = 0; a <= 70; a++) { c.t = c.kits[2].born + a * D + H; ks.push(E.visitor(c, 'k9').kit); }
    ok(ks[0] === 1 && ks[2] === 1 && ks[21] === 0.35 && ks[60] === 0 && ks[70] === 0 && ks.every((k, i) => !i || k <= ks[i - 1]), `kit by age: ${[0, 2, 10, 21, 40, 60].map(a => ks[a])}`);
  }
  // strokes, treats and the feather on small kittens: each has its own; they like it everywhere, never run off
  {
    const st = withKits(family(), true);
    ok(st.visit.kits.join() === 'k9,k10', `a visit keeps only the mother's small kittens, in order (${st.visit.kits})`);
    let ev = E.act(st, 'strokeVisitor', { id: 'k9', region: 'belly', along: true, speed: 300 }, st.t).events;
    ok(ev.some(e => e.type === 'visitorPurr' && e.id === 'k9' && e.liked) && st.visitors.k9.friend === 0.5 && st.visitors.liza.friend === 5, `a kitten likes the belly: +¼ +¼ (${st.visitors.k9.friend})`);
    ev = E.act(st, 'strokeVisitor', { id: 'k10', region: 'tail', along: true, speed: 300 }, st.t + 1000).events;
    ok(ev.some(e => e.type === 'visitorPurr' && e.id === 'k10') && st.visitors.k10.friend === 0.75, 'its brother in the same minute: his own minute (+½ playful, +¼ liked)');
    for (let k = 0; k < 20; k++) E.act(st, 'strokeVisitor', { id: 'k9', speed: 300 }, st.t + 2000 + k * 1000);
    ok(st.visit && st.visit.kits.length === 2 && st.visitors.k9.friend >= 0.5, 'shy Micinka with no hearts never runs off (the menu\'s Pohladit)');
    ev = E.act(st, 'treatVisitor', { id: 'k9' }, st.t + 30000).events;
    ok(ev.some(e => e.type === 'visitorTreat' && e.id === 'k9') && st.pamlsky === 19, 'a treat for Micinka');
    ok(E.act(st, 'treatVisitor', { id: 'k9' }, st.t + 31000).events.some(e => e.type === 'refused' && e.reason === 'treatGiven' && e.vis === 'k9'), 'once a visit: treatGiven');
    ok(E.act(st, 'treatVisitor', { id: 'k10' }, st.t + 32000).events.some(e => e.type === 'visitorTreat') && E.act(st, 'treatVisitor', { id: 'liza' }, st.t + 33000).events.some(e => e.type === 'visitorTreat') && st.pamlsky === 17, 'Tygřík and Líza get their own');
    ev = E.act(st, 'playVisitor', { id: 'k10', caught: 'visitor' }, st.t + 40000).events;
    ok(ev.some(e => e.type === 'visitorPlay' && e.id === 'k10' && e.koxa === true), 'the feather with Tygřík (Koxa plays too)');
    ok(E.act(st, 'playVisitor', { id: 'k10' }, st.t + 50000).events.some(e => e.type === 'refused' && e.reason === 'resting' && e.vis === 'k10'), 'one game a minute each');
    ok(E.act(st, 'playVisitor', { id: 'k9' }, st.t + 51000).events.some(e => e.type === 'visitorPlay'), 'Micinka has her own minute');
    ok(E.act(st, 'feedVisitor', { id: 'k9' }, st.t + 52000).events.some(e => e.type === 'refused' && e.reason === 'fedToday'), 'fed today by the treat');
    ok(Object.keys(st.visit.kp).join() === 'k9,k10', 'per-kitten state in the visit\'s order');
    {   // a greedy kitten fed: the mother's visit is not longer (a greedy visitor alone would stay 30 min more)
      const g = withKits(family(), true); g.kits.find(k => k.id === 'k10').trait = 'greedy'; E.repair(g);
      const until = g.visit.until, fe = E.act(g, 'feedVisitor', { id: 'k10' }, g.t + 1000).events;
      ok(E.visitor(g, 'k10').trait === 'greedy' && fe.some(e => e.type === 'visitorFed' && e.id === 'k10') && g.visit.until === until, 'feeding a greedy kitten does not make its mother\'s visit longer');
      invariants(g, 'greedy kitten fed');
    }
    ok(E.act(st, 'strokeVisitor', { id: 'k5', speed: 300 }, st.t + 53000).events.some(e => e.type === 'refused' && e.reason === 'notHere' && e.vis === 'k5'), 'a kitten not here: notHere');
    invariants(st, 'kittens touched');
    // a young cat on its own follows its trait: shy Drobek under 2 hearts runs off from the belly
    const y = family(); y.visit = { id: 'k5', since: y.t, until: y.t + H, gain: 0 }; E.repair(y);
    ev = E.act(y, 'strokeVisitor', { id: 'k5', region: 'belly', along: true, speed: 300 }, y.t).events;
    ok(ev.some(e => e.type === 'visitorLeave' && e.reason === 'shy') && !y.visit, 'a shy young cat (30 days) runs off like Líza');
    ok(E.visitorLikes('k5', y).line === 'shy' && E.visitorLikes('k9', y).dislikes.length === 0 && E.visitorLikes('k9', y).line === 'small' && E.visitorLikes('k9') === null && E.visitorLikes('liza', y).line === 'liza' && E.visitorLikes('liza').line === 'liza', 'visitorLikes(id, st): a kitten everywhere, a young cat by its trait');
    invariants(y, 'young cat');
  }
  // kitten acts only with Koxa awake in the garden; the partner is one of the kittens; her hearts with the kitten grow too
  {
    let seen = {}, partner = 0, palK = 0, outside = 0;
    for (let s = 1; s <= 40; s++) {
      const st = family(); st.seed = s; st.visitors.liza = rec(5, s % 2 ? 3 : 0.5); withKits(st, s % 4 !== 0);
      for (let k = 1; k <= 12 && st.visit; k++) {
        const ev = E.advance(st, st.t + 10 * MIN).events;
        for (const e of ev) if (e.type === 'visitAct') { seen[e.kind] = (seen[e.kind] || 0) + 1; if (E.VISIT_ACTS[e.kind].partner && ['k9', 'k10'].includes(e.kit)) partner++; }
        if (st.visit && E.VISIT_ACTS[st.visit.act.kind].kits && !st.yard) outside++;
      }
      if (st.visitors.k9.pal + st.visitors.k10.pal > 0) palK++;
      invariants(st, `kitten acts ${s}`);
    }
    console.log(`  kitten acts: ${JSON.stringify(seen)}`);
    ok(seen.kitPlay > 0 && seen.kitFlee > 0 && seen.kitGroom > 0 && partner === seen.kitPlay + seen.kitGroom && outside === 0 && palK > 0, 'kitPlay / kitFlee / kitGroom with Koxa in the garden, with a kitten partner; Koxa makes friends with the kittens');
    // kitGroom needs 3 of Koxa's hearts with the mother; fleeing more often when they are not friends
    let groomLow = 0, fleeLow = 0, fleeHigh = 0, low = 0, high = 0;
    for (let s = 1; s <= 60; s++) for (const p of [0.5, 4]) {
      const st = family(); st.seed = s; st.visitors.liza = rec(5, p); withKits(st, true);
      for (let k = 1; k <= 12 && st.visit; k++) for (const e of E.advance(st, st.t + 10 * MIN).events) if (e.type === 'visitAct') {
        if (p < 3) { low++; if (e.kind === 'kitGroom') groomLow++; if (e.kind === 'kitFlee') fleeLow++; } else { high++; if (e.kind === 'kitFlee') fleeHigh++; }
      }
    }
    ok(groomLow === 0 && fleeLow / low > fleeHigh / high, `kitGroom only from 3 hearts; she flees more before they are friends (${fleeLow}/${low} vs ${fleeHigh}/${high})`);
    // a kitten act ends when she leaves the garden
    const st = family(); withKits(st, true);
    for (let k = 1; k <= 30 && !(st.visit && E.VISIT_ACTS[st.visit.act.kind].kits); k++) E.advance(st, st.t + MIN);
    if (st.visit && E.VISIT_ACTS[st.visit.act.kind].kits) {
      E.act(st, 'goHouse', null, st.t + 1000);
      ok(st.visit && !st.visit.act.with && st.visit.kits.length === 2, 'going in ends the kitten act; the kittens stay with their mother');
    }
  }
  // the invitation: kittens are too small, the mother has small kittens, a grown one can sleep over
  {
    const ev = at(2026, 6, 10, 19);
    const st = withKits(family(ev), false);
    ok(E.canInvite(st, 'k9', ev).reason === 'tooSmall' && E.canInvite(st, 'k9', ev).vis === 'k9' && E.canInvite(st, 'k10', ev).reason === 'tooSmall', 'a kitten: tooSmall ("je ještě moc malá / malý")');
    ok(E.canInvite(st, 'liza', ev).reason === 'hasKits' && E.act(st, 'invite', { id: 'liza' }, ev).events.some(e => e.type === 'refused' && e.reason === 'hasKits' && e.vis === 'liza'), 'the mother with small kittens stays with them');
    const y = family(ev); y.visit = { id: 'k5', since: y.t, until: y.t + H, gain: 0 }; y.visitors.k5 = rec(5, 3); E.repair(y);
    ok(E.canInvite(y, 'k5', ev).reason === 'tooSmall', 'a young cat (30 days) is still too small');
    const g = family(ev); g.visit = { id: 'k1', since: g.t, until: g.t + H, gain: 0 }; E.repair(g);
    const r = E.act(g, 'invite', { id: 'k1' }, g.t + 1000).events;
    ok(E.canInvite(family(ev), 'k1', ev).reason === 'notHere' && r.some(e => e.type === 'guestIn' && e.id === 'k1') && g.guest.id === 'k1', 'a grown kitten (70 days) can sleep over');
    ok(E.act(g, 'treatVisitor', { id: 'k1' }, g.t + 2000).events.some(e => e.reason === 'guestWaits' && e.vis === 'k1'), 'the grown kitten as the guest');
    E.advance(g, g.t + 14 * H);
    ok(!g.guest, 'the night ends');
    invariants(g, 'kitten guest'); invariants(st, 'invite mother');
  }
  // naming
  {
    const st = withKits(family(), false);
    ok(E.kitsNew(st).map(v => v.id).join() === 'k9,k10', 'kitsNew: the unnamed kittens that have come (not Drobek, never seen)');
    let ev = E.act(st, 'nameKitten', { id: 'k9', name: '  Mourinka Malinká z Náchoda u Hradce  ' }, st.t).events;
    const K = st.kits.find(k => k.id === 'k9');
    ok(ev.some(e => e.type === 'kitNamed' && e.id === 'k9' && e.name === K.name) && K.named && K.name === 'Mourinka Malinká z N' && E.visitor(st, 'k9').name === K.name, `nameKitten: trimmed, at most 20 characters (${K.name})`);
    for (const bad of ['', '   ', 5, null])
      ok(E.act(st, 'nameKitten', { id: 'k10', name: bad }, st.t).events.some(e => e.type === 'refused' && e.reason === 'kitNameEmpty') && !st.kits.find(k => k.id === 'k10').named, `a bad name refused (${JSON.stringify(bad)})`);
    for (const id of ['k2', 'k5', 'mourek', null, '__proto__'])
      ok(E.act(st, 'nameKitten', { id, name: 'Bob' }, st.t).events.some(e => e.type === 'refused' && e.reason === 'noKitten'), `an unknown kitten refused (${id})`);
    st.yard = { since: st.t, snow: false, tree: { since: st.t, calls: 0 } }; E.repair(st);
    ok(E.act(st, 'nameKitten', { id: 'k10', name: 'Rarášek' }, st.t + 1000).events.some(e => e.type === 'kitNamed') && st.yard.tree && E.kitsNew(st).length === 0, 'naming works whatever Koxa does (up the tree); kitsNew empty');
    ok(E.diary(st).find(e => e.id === 'kittens').found === null, 'no diary entry for kittens made by hand');
    invariants(st, 'naming');
  }
  // a litter nobody saw while small: each young cat is announced alone, as itself, the first time it comes
  {
    const st = family(); st.visit = null;
    st.kits.push({ id: 'k6', mother: 'pacicka', name: 'Sněženka', named: false, fem: true, coat: 'pacicka', born: st.kits[1].born, trait: 'curious', solo: 0 });
    E.repair(st);
    const first = {}, evs = [];
    for (let t = st.t + 10 * MIN; t < st.t + 40 * D && !(first.k5 && first.k6); t += 10 * MIN) {
      const ev = E.advance(st, t).events;
      for (const e of ev) if (e.type === 'visitor' && (e.id === 'k5' || e.id === 'k6') && !first[e.id]) { first[e.id] = ev; evs.push(e.id); }
    }
    const k = id => first[id] && first[id].filter(e => e.type === 'kittens');
    ok(first.k5 && first.k6 && ['k5', 'k6'].every(id => k(id).length === 1 && k(id)[0].alone === true && k(id)[0].n === 1 && k(id)[0].ids.join() === id && k(id)[0].mother === 'pacicka'),
      `a young cat first seen alone: 'kittens' alone, only itself (${evs.map(id => JSON.stringify(k(id)))})`);
    const dk = E.diary(st).find(e => e.id === 'kittens'), fe = st.kits.find(o => o.id === evs[0]);
    ok(dk.found && dk.info.cat === fe.id && dk.info.fem === fe.fem && dk.info.mother === 'pacicka' && !dk.info.kits, `the diary: ${JSON.stringify(dk.info)} (Na zahradu poprvé přišla …, koťátko Pacičky.)`);
    ok(['k5', 'k6'].every(id => E.kitsNew(st).some(v => v.id === id)), 'both can be named once seen');
    invariants(st, 'kittens seen alone');
    const r = clone(st); E.repair(r);
    ok(JSON.stringify(r.diaryCat) === JSON.stringify(st.diaryCat) && r.diaryCat.kittens === evs[0], 'repair keeps a kitten in the diary\'s kittens entry');
  }
  // a kitten named while small stays in the album when grown (60 days), an unnamed one seen too
  {
    const st = withKits(family(), false);
    E.act(st, 'nameKitten', { id: 'k9', name: 'Mína' }, st.t + 1000);
    ok(st.visitors.k9.met > 0, 'naming a kitten counts as meeting it');
    st.visit = null; E.repair(st);
    E.advance(st, st.t + 60 * D);
    const al = E.album(st);
    ok(E.visitor(st, 'k9').kit === 0 && al.visitors.some(v => v.id === 'k9' && v.name === 'Mína') && al.visitors.some(v => v.id === 'k10'),
      `grown kittens once seen are among the neighbours' cats (${al.visitors.map(v => v.id)})`);
  }
  // album
  {
    const st = withKits(family(), false); st.visitors.k1.met = st.t; st.visitors.k9.met = st.t;
    const al = E.album(st);
    ok(al.kittens.map(k => k.id).join() === 'k1,k9,k10' && al.kittens.every(k => ['id', 'name', 'named', 'mother', 'ageDays', 'kit', 'coat', 'fem', 'hearts', 'pal'].every(f => f in k)), `album.kittens: the seen ones with every field (${al.kittens.map(k => k.id)})`);
    const z = al.kittens[0];
    ok(z.name === 'Žofka' && z.named && z.mother === 'pacicka' && !('motherName' in z) && z.ageDays === 70 && z.kit === 0 && z.hearts === 5 && z.pal === 3 && al.kittens[1].mother === 'liza', 'album.kittens: names, mother, age, hearts');
    ok(al.visitors.some(v => v.id === 'k1' && v.name === 'Žofka') && !al.visitors.some(v => v.id === 'k9'), 'album.visitors: a grown kitten once met, not a small one');
    const ph = E.act(st, 'photo', { room: 'garden', vpose: 'sit' }, st.t + 1000).events;
    st.yard = { since: st.t, snow: false, tree: null }; E.repair(st);
    E.act(st, 'photo', { room: 'garden' }, st.t + 2000);
    ok(st.album[st.album.length - 1].visitor === 'liza' && st.album[st.album.length - 1].kits.join() === 'k9,k10', 'a garden photo with the mother has her kittens');
    invariants(st, 'album kittens');
  }
  // repair: garbage kittens, litters, visits
  {
    const st = withKits(family(), true);
    const g = clone(st);
    g.kits = g.kits.concat([
      { id: 'k9', mother: 'liza', name: 'Dup', named: true, fem: true, coat: 'liza', born: g.t - D, trait: 'shy' },             // a duplicate id
      { id: 'k11', mother: 'sedivka', name: 'X', fem: true, coat: 'sedivka', born: g.t - D, trait: 'shy' },                    // not a mother
      { id: 'k12', mother: 'liza', name: 'Y', fem: true, coat: 'liza', born: g.t + D, trait: 'shy' },                          // born tomorrow
      { id: 'k13', mother: 'liza', name: 'Z', fem: true, coat: 'liza', born: g.t - D, trait: 'shy' },                          // a bad id
      { id: 'k11', mother: 'liza', name: 7, named: true, fem: 'yes', coat: 'tygr', born: g.kits[2].born, trait: 'old', solo: 'x' },   // repaired
      { id: 'k12', mother: 'liza', name: 'Five', fem: false, coat: 'liza', born: g.kits[2].born, trait: 'shy' },                    // the 5th of a litter? (3rd here)
      { id: 'k4', mother: 'ciperka', name: 'W', fem: true, coat: 'ciperka', born: g.t - 2 * D, trait: 'bold' },                     // a 4th litter
      null, 'k8', [],
    ]);
    g.litter = { mother: 'sedivka', since: 'x', back: 5, count: 9 };
    g.visitors.k6 = rec(1, 1); g.visitors.k11 = rec(2, 2);
    g.visit.kp = { k9: { gain: 9, pet: 'x', treat: 1, play: g.t + H, playGain: 3 }, liza: { gain: 1 }, k5: {} };
    g.visit.act = { kind: 'kitGroom', since: g.t, with: 'koxa', kit: 'k5' };
    E.repair(g);
    const k11 = g.kits.find(k => k.id === 'k11');
    ok(g.kits.map(k => k.id).join() === 'k1,k5,k9,k10,k11,k12' && k11.name === 'Koťátko' && !k11.named && !k11.fem && k11.coat === 'liza' && k11.trait === 'playful' && k11.solo === 0, `repair: duplicates, strangers, the future and a 4th litter dropped, fields fixed (${g.kits.map(k => k.id)})`);
    ok(g.litter && g.litter.mother === 'liza' && g.litter.count === 3 && g.litter.since === g.kits[2].born, `repair: a broken litter record rebuilt from the kittens (${JSON.stringify(g.litter)})`);
    ok(!g.visitors.k6 && g.visitors.k11, 'repair: records of unknown kittens dropped');
    ok(JSON.stringify(g.visit.kp) === JSON.stringify({ k9: { gain: 1.5, pet: 0, treat: false, play: 0, playGain: 0.5 } }) && g.visit.act.kind === 'wander' && g.visit.kits.join() === 'k9,k10', `repair: the per-kitten state and a kitGroom with a stranger (${JSON.stringify(g.visit.kp)}, ${g.visit.act.kind})`);
    invariants(g, 'kitten garbage');
    // five of one litter: the fifth dropped
    const f = clone(st); f.kits = f.kits.concat([0, 1, 2].map(i => ({ id: 'k' + (11 + i), mother: 'liza', name: 'N' + i, named: false, fem: true, coat: 'liza', born: f.kits[2].born, trait: 'shy', solo: 0 })));
    E.repair(f);
    ok(f.kits.filter(k => k.mother === 'liza').length === 4, 'at most 4 kittens a litter');
    for (const bad of [null, 'x', 5, { mother: 'liza' }, { mother: 'liza', since: T, back: T + D, count: 1 }]) {
      const b = clone(st); b.litter = bad; E.repair(b);
      ok(b.litter && b.litter.count >= 2 && b.litter.since <= b.t, `repair: litter ${JSON.stringify(bad)} → ${JSON.stringify(b.litter)}`);
      invariants(b, 'litter garbage');
    }
    const e = clone(st); e.kits = 'x'; e.litter = null; E.repair(e);
    ok(e.kits.length === 0 && e.litter === null && !e.visit.kits && !e.visitors.k9 && e.diaryCat.kitGrown === undefined, 'repair: no kittens at all');
    invariants(e, 'no kittens');
    const old = clone(st); delete old.kits; delete old.litter; E.repair(old);
    ok(Array.isArray(old.kits) && old.litter === null, 'an older save: no kittens, no litter');
  }
  // the clock moves back in a visit with kittens; a long absence: they keep growing by real time
  {
    const st = withKits(family(), true);
    E.act(st, 'strokeVisitor', { id: 'k9', region: 'head', speed: 300 }, st.t + 1000);
    const born = st.kits[2].born, since = st.litter.since;
    E.advance(st, st.t - 2 * H);
    ok(st.visit && st.visit.kits.join() === 'k9,k10' && st.kits[2].born === born - 2 * H && E.visitor(st, 'k9').ageDays === 5 && st.litter.since === since - 2 * H && st.visit.kp.k9.pet === st.visit.since + 1000, 'the clock moved back: the kittens stay as old as they were, the litter plan and the strokes move with it');
    invariants(st, 'kittens clock back');
    const fut = withKits(family(), false); fut.kits[2].born = fut.t; fut.kits[3].born = fut.t; E.repair(fut);
    E.advance(fut, fut.t - 3 * D);
    ok(fut.kits[2].born === fut.t && fut.visit.kits.join() === 'k9,k10', 'kittens born just now, the clock 3 days back: born now, still with their mother');
    invariants(fut, 'kittens clock far back');
    // two litters of one mother (200 and 50 days), the clock 300 days back: still two litters, nobody lost, ages kept
    const two = family(); two.kits = two.kits.filter(k => k.mother === 'pacicka');
    const b200 = midnight(two.t - 200 * D), b50 = midnight(two.t - 50 * D);
    two.kits = [
      { id: 'k1', mother: 'liza', name: 'Žofka', named: true, fem: true, coat: 'liza', born: b200, trait: 'greedy', solo: b200 + 22 * D },
      { id: 'k2', mother: 'liza', name: 'Bobík', named: true, fem: false, coat: 'liza', born: b200, trait: 'shy', solo: b200 + 23 * D },
      { id: 'k3', mother: 'liza', name: 'Ťapka', named: true, fem: true, coat: 'mourek', born: b200, trait: 'bold', solo: 0 },
      { id: 'k5', mother: 'liza', name: 'Mňouk', named: true, fem: false, coat: 'liza', born: b50, trait: 'playful', solo: b50 + 30 * D },
      { id: 'k6', mother: 'liza', name: 'Kulička', named: false, fem: true, coat: 'rambo', born: b50, trait: 'sleepy', solo: 0 },
    ];
    two.litter = { mother: 'liza', since: b50, back: b50 + 2 * D, count: 2 }; two.visit = null; two.visitors = { liza: rec(5, 3) }; E.repair(two);
    const ids2 = two.kits.map(k => k.id).join(), ages = two.kits.map(k => E.visitor(two, k.id).ageDays).join();
    E.advance(two, two.t - 300 * D); E.repair(two);
    ok(two.kits.map(k => k.id).join() === ids2 && two.kits.map(k => E.visitor(two, k.id).ageDays).join() === ages && two.kits[0].born !== two.kits[3].born && two.litter.count === 2,
      `the clock 300 days back: two litters of Líza stay two, every kitten kept with its age (${ids2} / ${two.kits.map(k => k.id)}, ${ages})`);
    invariants(two, 'two litters clock back');
    // repair groups by the id block: kittens of one block with another birth join their litter, a stranger mother is dropped
    const blk = clone(two); blk.kits[1].born += D; blk.kits.push({ id: 'k4', mother: 'pacicka', name: 'X', named: false, fem: true, coat: 'pacicka', born: blk.kits[0].born, trait: 'shy', solo: 0 }); E.repair(blk);
    ok(blk.kits.map(k => k.id).join() === ids2 && blk.kits[1].born === blk.kits[0].born, 'repair: a litter is a block of ids (k1–k4): one birth, one mother');
    // a small kitten never visits alone, a kitten under 60 days is never the guest (states made by hand, an old clock)
    const sm = family(); sm.visit = { id: 'k9', since: sm.t, until: sm.t + H, gain: 0 }; E.repair(sm);
    ok(sm.visit === null, 'repair: a kitten of 5 days visiting alone is no visit');
    const gs = family(); gs.visit = null; gs.guest = { id: 'k5', since: gs.t - H, until: gs.t + 5 * H, slept: false }; E.repair(gs);
    const gg = family(); gg.visit = null; gg.guest = { id: 'k1', since: gg.t - H, until: gg.t + 5 * H, slept: false }; E.repair(gg);
    ok(gs.guest === null && gg.guest && gg.guest.id === 'k1', 'repair: a young cat (30 days) is never the guest, a grown one (70 days) may be');
    invariants(sm, 'small alone'); invariants(gs, 'young guest');
    const ab = family(); E.advance(ab, ab.t + 30 * D);
    ok(E.visitor(ab, 'k9').ageDays === 35 && E.visitor(ab, 'k9').kit < 0.35 && E.visitor(ab, 'k9').kit > 0, 'a 30-day absence: the kittens are 30 days older');
    invariants(ab, 'kittens absence');
  }
  // fuzz: the kitten actions with good and garbage ids, minutes apart, sometimes hours or back in time
  {
    const seen = {};
    for (const seed of [150, 151, 152, 153]) {
      let x = seed;
      const r = () => { x = (Math.imul(x ^ (x >>> 15), 0x2C1B3C6D) + 0x6D2B79F5) >>> 0; x ^= x >>> 12; return (x >>> 0) / 4294967296; };
      const pick = a => a[Math.floor(r() * a.length)];
      const st = family(); st.seed = seed;
      let t = st.t;
      const ids = () => E.visitorIds(st).concat('k2', 'k12', 'tom', null, 7);
      for (let i = 0; i < 1500; i++) {
        const k = r();
        t += k < 0.8 ? Math.floor(r() * 3 * MIN) : k < 0.97 ? Math.floor(r() * 8 * H) : -Math.floor(r() * 2 * H);
        if (!st.visit && !st.guest && r() < 0.2) { r() < 0.5 ? withKits(st, false) : (st.visit = { id: pick(E.visitorIds(st)), since: st.t, until: st.t + 90 * MIN, gain: 0 }, E.repair(st)); }
        const V = st.visit, id = V && r() < 0.8 ? (V.kits && r() < 0.6 ? pick(V.kits) : V.id) : pick(ids());
        const a = pick(['strokeVisitor', 'strokeVisitor', 'treatVisitor', 'playVisitor', 'feedVisitor', 'invite', 'photo', 'nameKitten', 'nameKitten', 'goGarden', 'goHouse', 'advance', 'basic']);
        let res;
        if (a === 'advance') res = E.advance(st, t);
        else if (a === 'basic') { basicCare(st, t); res = { st, events: [] }; }
        else if (a === 'nameKitten') res = E.act(st, a, { id: pick(ids()), name: pick(['Bob', '', '  Líza  ', 'x'.repeat(40), 3]) }, t);
        else res = E.act(st, a, a === 'strokeVisitor' ? { id, region: pick(Object.keys(E.REGIONS).concat(null)), along: pick([true, false]), speed: pick([60, 300, 1500]) } : { id, caught: 'koxa', room: 'garden' }, t);
        for (const e of res.events) seen[e.type] = (seen[e.type] || 0) + 1;
        if (st.visit && st.visit.kits && st.visit.kits.some(k => !st.kits.some(o => o.id === k && o.mother === st.visit.id))) ok(false, `kitten fuzz ${seed}: a stranger in the visit`);
        invariants(st, `kitten fuzz ${seed} step ${i}`);
        if (failed > 20) break;
      }
    }
    const need = ['kitNamed', 'visitorPurr', 'visitorTreat', 'visitorPlay', 'kitGrown', 'visitAct', 'refused'];
    console.log(`  kitten fuzz: ${need.map(k => `${k} ${seen[k] || 0}`).join(', ')}`);
    ok(need.every(k => seen[k] > 0), `the kitten fuzz meets the kitten events (missing: ${need.filter(k => !seen[k]).join(', ')})`);
  }
}

section('Cat flap installed, shop toys, šanta from the pantry');
{
  const t0 = at(2026, 6, 10, 10);
  // buying the cat flap puts it in the předsíň door at once (it used to stay unplaced, so she never went out by herself)
  const cf = friend(E.create(31, t0, 'Koxa')); cf.pamlsky = 100;
  ok(E.act(cf, 'buy', 'catFlap', t0).events.some(e => e.type === 'bought') && cf.furniture.catFlap && cf.furniture.catFlap.room === 'hall' && cf.pamlsky === 20,
    'buying the cat flap installs it in the předsíň');
  invariants(cf, 'cat flap bought');
  let walks = 0;
  for (let s = 1; s <= 10; s++) {
    const st = friend(E.create(100 + s, at(2026, 6, 10, 8), 'Koxa')); st.pamlsky = 100;
    E.act(st, 'buy', 'catFlap', st.t);
    const r = E.advance(st, at(2026, 6, 11, 20)).events;
    if (r.some(e => e.type === 'out' && e.flap) && r.some(e => e.type === 'back' && e.walk && e.flap)) walks++;
    invariants(st, `cat flap walks ${s}`);
  }
  ok(walks >= 8, `a bought cat flap: she goes out by herself and comes back through it (${walks}/10 cats in 36 h)`);
  // a walk through the garden gate (Pustit ven) comes back as a gate walk, not through the flap
  const gw = clone(cf); const go = E.act(gw, 'letOut', null, gw.t).events, gb = E.advance(gw, gw.t + 9 * H).events.find(e => e.type === 'back');
  ok(go.some(e => e.type === 'out' && e.walk && !e.flap) && gb && gb.walk && gb.flap === false, 'a walk through the gate: out and back without the flap');
  // an older save that bought it without installing it gets it on load; nothing without owning it
  const old = clone(cf); delete old.furniture.catFlap; E.repair(old);
  ok(old.furniture.catFlap && old.furniture.catFlap.room === 'hall' && JSON.stringify(old) === JSON.stringify(cf), 'repair installs an owned cat flap in an older save');
  const no = clone(cf); no.owned = {}; E.repair(no); ok(!no.furniture.catFlap, 'no cat flap without owning it');
  const moved = clone(cf); moved.furniture.catFlap = { room: 'living', x: 0.1, y: 0.1 }; E.repair(moved);
  ok(moved.furniture.catFlap && moved.furniture.catFlap.room === 'hall', 'a cat flap in a wrong room goes back to the předsíň');

  // shop toys: refused until bought, then they play like their basic toy plus the bonus (her favourite counts for its kind)
  for (const [k, base] of [['catnipMouse', 'mouse'], ['bellBall', 'ball'], ['featherWand', 'feather']]) {
    const a = friend(E.create(40, t0, 'Koxa')), b = friend(E.create(40, t0, 'Koxa'));   // the udice is offered from Známá
    a.needs.fun = b.needs.fun = 50; b.pamlsky = 100;
    ok(E.act(b, 'play', k, t0).events[0].type === 'refused', `${k}: refused before it is bought`);
    ok(E.act(b, 'buy', k, t0).events.some(e => e.type === 'bought' && e.kind === 'toy') && b.owned[k] === true, `${k}: bought`);
    const pa = E.act(a, 'play', base, t0).events.find(e => e.type === 'played'), pb = E.act(b, 'play', k, t0).events.find(e => e.type === 'played');
    ok(pa && pb && pb.toy === k && pb.fav === pa.fav && pb.gain === pa.gain + E.TOYS[k].bonus && E.TOYS[k].bonus > 0,
      `${k} plays as ${base} with its bonus (+${pb && pb.gain} vs +${pa && pa.gain})`);
    invariants(b, `shop toy ${k}`);
  }
  const fv = E.create(41, t0, 'Koxa'); fv.traits.toy = 'mouse'; fv.owned.catnipMouse = true;
  ok(E.act(fv, 'play', 'catnipMouse', t0).events.some(e => e.type === 'played' && e.fav), 'her favourite kind counts for the shop toy too');

  // šanta harvested while she sleeps (or is out) goes to the pantry and she gets it later
  const cn = E.create(50, at(2026, 6, 10, 14), 'Koxa');
  cn.beds[0] = { crop: 'catnip', sown: cn.t - 3 * D, days: 3, watered: 0 };
  cn.asleep = true; cn.sleepAt = cn.t; cn.needs.energy = 20;
  const hv = E.act(cn, 'harvest', { bed: 0 }, cn.t).events;
  ok(hv.some(e => e.type === 'harvested' && e.crop === 'catnip') && !hv.some(e => e.type === 'catnip') && cn.pantry.catnip === 1, 'šanta harvested while she sleeps: into the pantry');
  invariants(cn, 'catnip in the pantry');
  ok(E.act(cn, 'catnip', null, cn.t).events.some(e => e.type === 'refused') && cn.pantry.catnip === 1, 'šanta from the pantry: not while she sleeps (kept)');
  cn.asleep = false; cn.wokeAt = cn.t; cn.needs.fun = 20; cn.needs.energy = 80;
  const gv = E.act(cn, 'catnip', null, cn.t).events;
  ok(gv.some(e => e.type === 'catnip') && !cn.pantry.catnip && cn.needs.fun === 80, 'šanta from the pantry: she goes wild (fun +60), the pantry is empty');
  ok(E.act(cn, 'catnip', null, cn.t).events[0].reason === 'noCatnip', 'no more šanta: refused');
  invariants(cn, 'catnip given');
  const co = E.create(51, at(2026, 6, 10, 14), 'Koxa'); co.pantry.catnip = 2;
  co.out = { since: co.t, until: co.t + 3 * H, walk: true, byPlayer: true };
  ok(E.act(co, 'catnip', null, co.t).events[0].type === 'refused' && co.pantry.catnip === 2, 'šanta from the pantry: not while she is out (kept)');
  co.beds[1] = { crop: 'catnip', sown: co.t - 3 * D, days: 3, watered: 0 };
  ok(!E.act(co, 'harvest', { bed: 1 }, co.t).events.some(e => e.type === 'catnip') && co.pantry.catnip === 3, 'šanta harvested while she is out: into the pantry');
}

/* ---------- the bowls, meals, the water dish, her routine (user's wish 2026-11-17) ---------- */
section('Bowls, meals and routine');
{
  const T = at(2026, 6, 10, 10);
  // an awake Koxa at t (adopted an hour before), her needs set
  const cat = (seed, needs, t = T) => { const st = E.create(seed, t - H, 'Koxa'); E.advance(st, t); Object.assign(st.needs, needs || {}); st.want = E.wants(st); return st; };
  const types = ev => ev.map(e => e.type);
  const seedWith = (k, v, from = 1) => { let s = from; while (E.create(s, T, 'K').traits[k] !== v) s++; return s; };
  const notFav = st => ['pouch', 'chicken', 'tuna'].find(k => k !== st.traits.favFood);
  const sec = 1000;

  // A. the pour: the need rises only as she eats; she hears it, walks over and eats about a minute
  {
    const st = cat(1, { food: 50 }), l0 = st.needs.love, b0 = st.bond;
    const ev = E.act(st, 'feed', 'kibble', T).events, p = ev.find(e => e.type === 'poured');
    ok(p && p.food === 'kibble' && p.comes === 'trot' && p.woke === false && st.needs.food === 50 && st.needs.love === l0 && st.bond === b0 && !types(ev).includes('ate'),
      'a pour: she trots over (food 50), nothing rises at the pour');
    ok(st.meal && st.meal.since === T + 8 * sec && E.health(st).coming && !E.health(st).eating && E.bowls(st).bowl.amt === 35, 'the meal starts after the walk (8 s); health: coming');
    ok(!types(E.advance(st, T + 7 * sec).events).includes('mealStart'), 'no bite before she gets there');
    const e1 = E.advance(st, T + 20 * sec).events;
    ok(types(e1).includes('mealStart') && E.health(st).eating && st.needs.food > 61 && st.needs.food < 63 && Math.abs(E.health(st).bowl - 23) <= 1, `mealStart; 12 s of eating: +12 (${st.needs.food.toFixed(2)})`);
    const e2 = E.advance(st, T + 60 * sec).events, ate = e2.find(e => e.type === 'ate');
    ok(ate && ate.food === 'kibble' && ate.gain === 35 && ate.left === false && ate.fav === false && !st.meal && st.bowl === null && Math.abs(st.needs.love - l0 - 2) < 0.1,
      `ate after 35 s: +35, the bowl empty, love +2 at the end (${JSON.stringify(ate)})`);
    invariants(st, 'after a meal');
    const r = cat(2, { food: 30 }); E.act(r, 'feed', 'kibble', T);
    ok(r.meal.since === T + 5 * sec && E.act(cat(2, { food: 30 }), 'feed', 'kibble', T).events.find(e => e.type === 'poured').comes === 'run', 'hungry (under 40): she runs (5 s)');
    // her favourite food: she runs even when nearly full, eats to 95 and leaves the rest
    const f = cat(3, { food: 90 }), fav = f.traits.favFood; f.pamlsky = 20;
    const pf = E.act(f, 'feed', fav, T).events.find(e => e.type === 'poured');
    const ef = E.advance(f, T + 2 * MIN).events, af = ef.find(e => e.type === 'ate');
    ok(pf.comes === 'run' && af && af.fav && af.left && af.gain === 5 && f.bowl && Math.abs(f.bowl.amt - (E.FOODS[fav].gain - 5)) < 0.01 && types(ef).includes('purr') && f.cnt.favFood === 1,
      `her favourite at food 90: she runs, eats 5, leaves ${f.bowl && f.bowl.amt.toFixed(1)}; purr and the favourite count at the end`);
    // full, not her favourite: she does not come; she eats it later by herself when hungry (under 60), also while away
    const n = cat(4, { food: 90 }), nk = notFav(n); n.pamlsky = 20;
    ok(E.act(n, 'feed', nk, T).events.find(e => e.type === 'poured').comes === null && !n.meal, 'full (90), not her favourite: she does not come');
    E.advance(n, T + 3 * H);
    ok(n.bowl && n.bowl.amt === E.FOODS[nk].gain && n.needs.food < 90, 'three hours later the bowl is still full (food over 60)');
    const m = clone(n), m0 = clone(n); m0.bowl = null;
    E.advance(m, T + 30 * H); E.advance(m0, T + 30 * H);
    ok(m.bowl === null && m.needs.food > m0.needs.food + 20, `away 30 h: she ate the bowl when she got hungry (${m.needs.food.toFixed(1)} vs ${m0.needs.food.toFixed(1)} without it)`);
    invariants(m, 'eaten while away');
  }
  // A. who hears the pour: the garden, out, asleep (fed / hungry), scared
  {
    const y = cat(5, { food: 30 }); E.act(y, 'goGarden', null, T);
    const py = E.act(y, 'feed', 'kibble', T).events.find(e => e.type === 'poured');
    E.advance(y, T + 5 * MIN);
    ok(py && py.comes === null && y.bowl.amt === 35 && y.needs.food < 30, 'in the garden she does not hear it and does not eat');
    E.act(y, 'goHouse', null, y.t); E.advance(y, y.t + 2 * MIN);
    ok(y.bowl === null && y.needs.food > 60, 'back in the house (hungry) she eats it by herself');
    const o = friend(cat(6, { food: 30 })); E.act(o, 'letOut', null, T);
    ok(E.act(o, 'feed', 'kibble', T + MIN).events.find(e => e.type === 'poured').comes === null && o.bowl.amt === 35, 'out on a walk: the bowl can be filled, she does not hear it');
    E.act(o, 'letIn', null, T + 2 * MIN); E.advance(o, T + 4 * MIN);
    ok(o.bowl === null, 'home again: she eats');
    const night = at(2026, 6, 11, 2);
    const asleep = food => { const s = cat(7, {}); E.advance(s, night); s.needs.food = food; return s; };
    const z = asleep(70);
    const pz = E.act(z, 'feed', 'kibble', night).events.find(e => e.type === 'poured');
    ok(z.asleep && pz.comes === null && pz.woke === false && z.bowl.amt === 35, 'asleep and fed (70): she sleeps on');
    let woke = 0, n = 0, order = true;
    for (let s = 1; s <= 200; s++) {
      const c = E.create(s, night - 6 * H, 'Koxa'); E.advance(c, night);
      if (!c.asleep) continue;
      c.needs.food = 20; n++;
      const ev = E.act(c, 'feed', 'kibble', night).events, p = ev.find(e => e.type === 'poured');
      if (p.woke) { woke++; if (!(types(ev).indexOf('wake') < types(ev).indexOf('poured') && p.comes === 'run' && !c.asleep && c.meal)) order = false; }
      else if (!c.asleep || p.comes !== null) order = false;
    }
    ok(n > 100 && woke > n * 0.6 && woke < n * 0.8 && order, `asleep and hungry (20): the rustle wakes her ${woke}/${n} (70 %), then she runs`);
    const h = cat(8, { food: 30 }); E.act(h, 'pickUp', null, T);
    const ph = E.act(h, 'feed', 'kibble', T).events.find(e => e.type === 'poured');
    ok(ph.comes === 'run' && !h.held, 'held: she jumps down and runs to the bowl');
  }
  // A. a second pour, a refill, leftovers, interruptions, a sore tummy, a pat while she eats
  {
    const st = cat(9, { food: 80 });
    E.act(st, 'feed', 'kibble', T);
    ok(E.act(st, 'feed', 'pouch', T + sec).events.some(e => e.type === 'refused' && e.reason === 'bowlNotEmpty') && st.pamlsky === 5, 'a second pour while food is left: refused, nothing paid');
    E.advance(st, T + MIN);
    ok(st.bowl && Math.abs(st.bowl.amt - 20) < 0.1 && st.needs.food >= 94.9, `food 80: she eats 15 and leaves 20 (${st.bowl && st.bowl.amt.toFixed(2)})`);
    st.bowl.amt = 10.5;
    ok(E.act(st, 'feed', 'kibble', st.t).events.some(e => e.type === 'refused'), 'more than 10 left: refused');
    st.bowl.amt = 10;
    ok(E.act(st, 'feed', 'kibble', st.t).events.some(e => e.type === 'poured') && st.bowl.amt === 35, '10 left: a fresh portion');
    // picked up from the bowl: the meal ends with what she ate, the rest waits
    const p = cat(10, { food: 30 }); E.act(p, 'feed', 'kibble', T); E.advance(p, T + 20 * sec);
    const pe = E.act(p, 'pickUp', null, T + 20 * sec).events, pa = pe.find(e => e.type === 'ate');
    ok(pa && pa.gain === 15 && pa.left && !p.meal && Math.abs(p.bowl.amt - 20) < 0.01, `picked up after 15 s of eating: ate 15, 20 left (${JSON.stringify(pa)})`);
    E.act(p, 'putDown', null, T + 30 * sec); E.advance(p, T + 2 * MIN);
    ok(p.bowl === null && p.needs.food > 60, 'put down (still hungry): she finishes it');
    // a sore tummy: the bowl empties, the need rises half
    const t2 = cat(11, { food: 30 }); t2.ill = { kind: 'tummy', since: T - H };
    E.act(t2, 'feed', 'kibble', T); const ta = E.advance(t2, T + 2 * MIN).events.find(e => e.type === 'ate');
    ok(ta && ta.gain === 18 && t2.bowl === null, `a sore tummy: the bowl of 35 gives +${ta && ta.gain}`);
    // a pat while she eats: warned, then she leaves the bowl for 2 minutes
    const q = cat(12, { food: 30 }); E.act(q, 'feed', 'kibble', T); E.advance(q, T + 10 * sec);
    let tq = T + 10 * sec, out = [];
    for (let i = 1; i <= 8 && q.meal; i++) { tq += 400; out.push(...E.act(q, 'pat', { region: 'back', n: i, ms: i > 1 ? 400 : 0, cv: 0 }, tq).events); }
    for (let i = 0; i < 6 && q.meal; i++) { tq += 400; out.push(...E.act(q, 'pat', { region: 'back', n: 9 + i, ms: 400, cv: 0 }, tq).events); }
    const bu = out.find(e => e.type === 'blowUp');
    ok(out.some(e => e.type === 'pat' && e.eating && e.stage === 'warn') && bu && bu.why === 'eat' && !q.meal && q.bowl && q.bowl.wait === tq + 2 * MIN,
      'patted while eating (no UI flag): warned, then she leaves the bowl (blowUp eat)');
    E.advance(q, tq + 90 * sec);
    ok(!q.meal && q.bowl, 'she stays away from the bowl for 2 minutes');
    E.advance(q, tq + 4 * MIN);
    ok(q.bowl === null, 'then she comes back and finishes it');
    // a meal in 1-second ticks = one advance
    const a1 = cat(13, { food: 40 }), a2 = cat(13, { food: 40 });
    E.act(a1, 'feed', 'tuna', T); E.act(a2, 'feed', 'tuna', T);
    for (let x = sec; x <= 2 * MIN; x += sec) E.advance(a1, T + x);
    E.advance(a2, T + 2 * MIN);
    ok(Math.abs(a1.needs.food - a2.needs.food) < 0.01 && JSON.stringify(a1.bowl) === JSON.stringify(a2.bowl), `a meal in 1-second ticks = one advance (${a1.needs.food.toFixed(3)} / ${a2.needs.food.toFixed(3)})`);
  }
  // B. the water dish: filled, refused when nearly full, she drinks in short sessions by herself
  {
    const tapSeed = seedWith('quirk', 'socks');
    const st = cat(tapSeed, { water: 60 }); st.dish = 85;
    const fe = E.act(st, 'water', null, T).events;
    ok(fe.some(e => e.type === 'dishFilled' && e.tap === false) && st.dish === 100 && st.needs.water === 60, 'the jug fills the dish; the need does not rise');
    ok(E.act(st, 'water', null, T).events.some(e => e.type === 'refused' && e.reason === 'dishFull') && E.act(cat(1), 'water', null, T).events.some(e => e.type === 'refused'), 'a full dish (a new cat: 100): refused');
    const e1 = E.advance(st, T + 10 * sec).events;
    ok(types(e1).includes('drinkStart') && E.health(st).drinking && st.needs.water > 74 && st.needs.water < 76, `she drinks by herself (water under 70): 1.5 a second (${st.needs.water.toFixed(2)})`);
    const e2 = E.advance(st, T + MIN).events;
    ok(types(e2).includes('drank') && e2.find(e => e.type === 'drank').tap === false && !st.drink && Math.abs(st.needs.water - 90) < 0.1 && Math.abs(st.dish - 70) < 0.1,
      `a session: +30 in 20 s, the dish −30 (water ${st.needs.water.toFixed(1)}, dish ${st.dish.toFixed(1)})`);
    E.advance(st, T + 2 * H);
    ok(!st.drink && Math.abs(st.dish - 70) < 0.1, 'not thirsty (over 70): she does not drink');
    const low = cat(14, { water: 20 }); low.dish = 10; E.advance(low, T + MIN);
    ok(low.dish === 0 && low.needs.water > 29.9 && low.needs.water < 30.1, 'she drinks only what is in the dish');
    const fl = cat(15, { water: 20 }); fl.dish = 0; const w0 = E.advance(clone(fl), T + 10 * H).st.needs.water;
    ok(w0 < 1, 'an empty dish: she stays thirsty');
    const o = friend(cat(16, { water: 60 })); E.act(o, 'letOut', null, T); E.advance(o, T + H);
    ok(o.dish === 100 && o.needs.water < 60, 'out: the water falls, the dish stays');
    // a long day: sessions while away keep her drinking, the dish runs dry in about a day and a half
    const d = cat(17, {}); E.advance(d, T + 20 * H);
    ok(d.needs.water > 35 && d.dish < 60, `20 h alone: water ${d.needs.water.toFixed(0)}, the dish ${d.dish.toFixed(0)}`);
    // her tap quirk: about half the fills she jumps up to the tap and drinks at once
    let taps = 0, n = 0, okTap = true;
    for (let s = 1; s <= 400 && n < 120; s++) {
      if (E.create(s, T, 'K').traits.quirk !== 'tap') continue;
      const c = cat(s, { water: 40 }); c.dish = 50; n++;
      const ev = E.act(c, 'water', null, T).events;
      if (ev.find(e => e.type === 'dishFilled').tap) { taps++; if (!(c.needs.water === 70 && ev.some(e => e.type === 'drank' && e.tap) && ev.some(e => e.type === 'quirk' && e.id === 'tap'))) okTap = false; }
      else if (c.needs.water !== 40) okTap = false;
    }
    ok(okTap && taps > n * 0.35 && taps < n * 0.65, `the tap quirk: ${taps}/${n} fills she drinks from the tap (+30, quirk seen)`);
  }
  // C. her routine: three pours within ±45 min make a meal time; she waits at the empty bowl and asks
  {
    const st = cat(18, {}, at(2026, 6, 10, 7, 20));
    for (const [d, h, mi] of [[10, 7, 20], [11, 7, 40], [12, 8, 0]]) {
      const t = at(2026, 6, d, h, mi); E.advance(st, t); st.bowl = null; E.act(st, 'feed', 'kibble', t);
    }
    ok(st.mealLog.length === 3 && JSON.stringify(E.mealTimes(st)) === '[7.67]', `three pours 7:20, 7:40, 8:00 = a meal time at 7:40 (${JSON.stringify(E.mealTimes(st))}, log ${JSON.stringify(st.mealLog)})`);
    // three bowls in a row for a hungry cat are one meal: logged once, no meal time
    const row = cat(18, { food: 10 }, at(2026, 6, 10, 7));
    for (const mi of [0, 2, 4]) { const t = at(2026, 6, 10, 7, mi); E.advance(row, t); row.bowl = null; row.meal = null; E.act(row, 'feed', 'kibble', t); }
    ok(row.mealLog.length === 1 && E.mealTimes(row).length === 0, `three bowls within minutes: logged once, no meal time (log ${JSON.stringify(row.mealLog)})`);
    const gap = cat(18, {}, at(2026, 6, 10, 7));
    for (const mi of [0, 44, 46]) { const t = at(2026, 6, 10, 7, mi); E.advance(gap, t); gap.bowl = null; gap.meal = null; E.act(gap, 'feed', 'kibble', t); }
    ok(gap.mealLog.length === 2, `the next pour is logged 45 min after the last logged one (log ${JSON.stringify(gap.mealLog)})`);
    // three logged pours on one day (7:00, 7:45, 8:30) make no meal time; one more on another day does
    const day = cat(18, {}); day.mealLog = [[7, 20260610], [7.75, 20260610], [8.5, 20260610]];
    const two0 = E.mealTimes(day).length; day.mealLog.push([7.5, 20260611]);
    ok(two0 === 0 && E.mealTimes(day).length === 1, `three pours on one day: no meal time; on two days: one (${JSON.stringify(E.mealTimes(day))})`);
    ok(E.mealTime(st, at(2026, 6, 13, 7, 11)) === 7.67 && E.mealTime(st, at(2026, 6, 13, 7, 9)) === null && E.mealTime(st, at(2026, 6, 13, 8, 40)) === 7.67 && E.mealTime(st, at(2026, 6, 13, 8, 42)) === null,
      'the window: 30 min before to 60 min after');
    const days = hs => hs.map((h, i) => [h, 20260601 + i]);
    const two = cat(19, {}); two.mealLog = days([7, 7.5, 7.25, 19, 19.5, 18.75, 13]);
    const one = cat(19, {}); one.mealLog = days([7, 9, 11, 13, 15, 17, 19, 21]);
    const wrap = cat(19, {}); wrap.mealLog = days([23.5, 0.25, 23.75]);
    ok(JSON.stringify(E.mealTimes(two)) === '[7.25,19.08]' && E.mealTimes(one).length === 0 && JSON.stringify(E.mealTimes(wrap)) === '[23.83]', 'two meal times; scattered pours: none; across midnight');
    // the last 8 pours only
    const lg = cat(20, {}); for (let i = 0; i < 12; i++) { lg.bowl = null; lg.meal = null; E.act(lg, 'feed', 'kibble', T + i * H); }
    ok(lg.mealLog.length === 8, 'the log keeps the last 8 pours');
    // at the meal time with an empty bowl: she wants food (and meows) even at sytost 70; not at 85, not with a full bowl
    const w = clone(st); w.bowl = null; w.meal = null; const tw = at(2026, 6, 13, 7, 30);
    E.advance(w, tw - 31 * MIN); Object.assign(w.needs, { food: 72, water: 90, fun: 90, love: 90, litter: 100, coat: 90, energy: 90 }); w.asleep = false; w.want = E.wants(w);
    ok(w.want === null, 'before the window: no want at 72');
    const ew = E.advance(w, tw).events;
    ok(E.wants(w) === 'food' && ew.some(e => e.type === 'meow' && e.want === 'food'), 'in the window, the bowl empty: she asks for food (meow)');
    const w2 = clone(w); w2.needs.food = 85; ok(E.wants(w2) === null, 'at 85 she does not ask');
    const w3 = clone(w); w3.bowl = { kind: 'kibble', amt: 30, at: tw, wait: 0 }; ok(E.wants(w3) !== 'food', 'with food in the bowl she does not ask');
    // at the meal time she also eats a bowl she would leave otherwise (sytost 60–80)
    const w4 = clone(w); w4.needs.food = 72; w4.bowl = { kind: 'kibble', amt: 35, at: tw, wait: 0 };
    E.advance(w4, tw + MIN);
    ok(w4.bowl === null || w4.bowl.amt < 35, 'at her meal time she eats at 72');
    const w5 = clone(w4); w5.bowl = { kind: 'kibble', amt: 35, at: tw, wait: 0 }; w5.meal = null; w5.needs.food = 72; w5.mealLog = [];
    E.advance(w5, w5.t + MIN);
    ok(w5.bowl.amt === 35, 'without a meal time she leaves it at 72');
    // the satisfied want: bond +1 when a hungry cat finished her meal; a pour at her meal time also counts (she asked)
    const b = cat(21, { food: 30 }); const bb = b.bond;
    E.act(b, 'feed', 'kibble', T); E.advance(b, T + MIN);
    ok(b.bond === bb + 1, 'hungry, fed: bond +1 at the end of the meal');
    // at her meal time she asks at sytost 70, but that is no real want: a stroke (or anything else) gives no bond
    const mt = clone(w); mt.bowl = null; mt.meal = null; mt.needs.food = 70; mt.wantAt = {};
    const mb = mt.bond, tm = mt.t + MIN;
    const wantedFood = (() => { const c = clone(mt); E.advance(c, tm); return E.wants(c) === 'food'; })();
    E.act(mt, 'stroke', { region: 'back' }, tm);
    ok(wantedFood && mt.bond === mb && !mt.wantAt.food, `her meal time at sytost 70, an empty bowl, a stroke: bond unchanged (${mb} → ${mt.bond})`);
  }
  // D. the litter box: only awake and free; later when asleep, on the lap or held; in the garden she digs by a bed
  {
    const st = cat(22, {}); st.litterAt = T + MIN;
    const ev = E.advance(st, T + 5 * MIN).events;
    ok(ev.some(e => e.type === 'litter' && !e.garden) && st.needs.litter === 70 && st.litterAt >= T + 7 * H, 'awake at home: she uses the box');
    const z = cat(23, {}); E.advance(z, at(2026, 6, 11, 2)); z.litterAt = z.t + MIN; const l0 = z.needs.litter;
    E.advance(z, z.t + 10 * MIN);
    ok(z.asleep && z.needs.litter === l0 && z.litterAt > z.t + 14 * MIN && z.litterAt <= z.t + 31 * MIN, `asleep: postponed 15–30 min (${(z.litterAt - z.t) / MIN} min)`);
    E.advance(z, at(2026, 6, 11, 9));
    ok(!z.asleep && z.needs.litter < l0, 'she goes once she is up');
    const l = cat(24, { love: 50 }); E.act(l, 'lapOn', null, T); l.litterAt = T + 30 * sec;
    E.advance(l, T + MIN);
    ok((!l.lap || l.needs.litter === 100) && (l.lap ? l.litterAt > T + MIN : true), 'on the lap: not on the lap');
    const g = cat(25, {}); E.act(g, 'goGarden', null, T); g.litterAt = T + 30 * sec;
    const eg = E.advance(g, T + MIN).events;
    ok(eg.some(e => e.type === 'litter' && e.garden === true) && g.needs.litter === 100 && g.litterAt > T + 7 * H, 'in the garden: she digs by a bed, the box stays clean');
  }
  // E. the meow waits while she sleeps, is out or on the lap
  {
    const st = cat(26, {}); st.bowl = null; st.dish = 0;
    E.advance(st, at(2026, 6, 10, 23, 30));
    Object.assign(st.needs, { food: 45, water: 90, fun: 90, love: 90, litter: 100, coat: 90 }); st.want = null;
    let early = 0;
    for (let t = st.t + 10 * MIN; t <= at(2026, 6, 11, 4); t += 10 * MIN) early += E.advance(st, t).events.filter(e => e.type === 'meow').length;
    ok(st.asleep && early === 0 && st.want === null && E.wants(st) === 'food', 'asleep and hungry: no meow, the want waits');
    let meows = [];
    for (let t = st.t + 10 * MIN; t <= at(2026, 6, 11, 10) && !meows.length; t += 10 * MIN) meows = E.advance(st, t).events.filter(e => e.type === 'meow');
    ok(!st.asleep && meows.length === 1 && meows[0].want === 'food' && st.want === 'food', 'awake: the meow comes now');
    const o = friend(cat(27, { food: 45 })); E.act(o, 'letOut', null, T);
    let om = 0, backEv = null;
    for (let t = T + 10 * MIN; t <= T + 10 * H && !backEv; t += 10 * MIN) {
      o.needs.food = 30;
      const ev = E.advance(o, t).events;
      if (ev.some(e => e.type === 'back')) backEv = ev; else om += ev.filter(e => e.type === 'meow').length;
    }
    ok(om === 0 && backEv && backEv.some(e => e.type === 'meow' && e.want === 'food'), 'out and hungry: no meow; she meows when she comes home');
    const lp = cat(28, { food: 45, love: 60 }); E.act(lp, 'lapOn', null, T); lp.needs.food = 35;
    const el = E.advance(lp, T + 20 * sec).events;
    ok(!lp.lap || (!el.some(e => e.type === 'meow') && lp.want === null), 'on the lap: no meow');
  }
  // F. the vacuum while she is out: nothing about her
  {
    const o = friend(cat(29, {})); E.act(o, 'letOut', null, T);
    const ev = E.act(o, 'vacuum', null, T + MIN).events;
    ok(ev.length === 0, `the vacuum while she is out: no event (${types(ev)})`);
  }
  // G. where she sleeps: her box only when she has one, the sun only on a clear day, the sill cushion
  {
    const boxSeed = seedWith('quirk', 'box');
    // every Koxa gets the box (2026-11-21): these take it away unless `own` has it
    const placed = (s, own) => { delete s.owned.box; delete s.furniture.box; Object.assign(s.owned, own || {}); for (const k of Object.keys(own || {})) s.furniture[k] = { room: 'living', x: 0.3, y: 0.9 }; };
    const night = (seed, own, put = true) => { const s = E.create(seed, at(2026, 6, 10, 20), 'Koxa'); if (put) placed(s, own); else { placed(s); Object.assign(s.owned, own || {}); } let place = null; for (let t = s.t + 10 * MIN; !place && t <= at(2026, 6, 11, 3); t += 10 * MIN) { const e = E.advance(s, t).events.find(x => x.type === 'sleep'); if (e) place = e.place; } return { s, place }; };
    const nb = night(boxSeed), wb = night(boxSeed, { box: true });
    ok(nb.place === 'bed' && nb.s.sleepPlace === 'bed' && E.health(nb.s).sleepPlace === 'bed', 'the box quirk without a box: her bed');
    ok(wb.place === 'box' && E.health(wb.s).sleepPlace === 'box', 'with a box: the box');
    const q0 = nb.s.cnt.quirk;
    ok(!E.act(nb.s, 'stroke', { region: 'back' }, nb.s.t).events.some(e => e.type === 'quirk') && nb.s.cnt.quirk === q0, 'stroking her asleep in the bed: the box quirk is not seen');
    ok(E.act(wb.s, 'stroke', { region: 'back' }, wb.s.t).events.some(e => e.type === 'quirk' && e.id === 'box'), 'asleep in the box: seen');
    ok(E.health(cat(30)).sleepPlace === null, 'awake: no sleep place');
    // a box bought but not placed (or put in the garden) is not drawn at home: not her sleep place, no quirk
    const nbp = night(boxSeed, { box: true }, false);
    ok(nbp.place === 'bed' && nbp.s.owned.box && !nbp.s.furniture.box, `the box bought but not placed: her bed (${nbp.place})`);
    const q1 = nbp.s.cnt.quirk;
    ok(!E.act(nbp.s, 'stroke', { region: 'back' }, nbp.s.t).events.some(e => e.type === 'quirk') && nbp.s.cnt.quirk === q1, 'the box not placed: the box quirk is not seen');
    const gb = (() => { const s = E.create(boxSeed, at(2026, 6, 10, 20), 'Koxa'); s.owned.box = true; s.furniture.box = { room: 'garden', x: 0.5, y: 0.9 }; let place = null; for (let t = s.t + 10 * MIN; !place && t <= at(2026, 6, 11, 3); t += 10 * MIN) { const e = E.advance(s, t).events.find(x => x.type === 'sleep'); if (e) place = e.place; } return place; })();
    ok(gb === 'bed', `the box in the garden: her bed (${gb})`);
    // an afternoon nap: the sun patch on a clear day, never on a cloudy or rainy one; the sill cushion when she has it
    const nap = (own, want) => {
      for (let d = 0; d < 60; d++) {
        const t0 = at(2026, 6, 1 + (d % 28), 12) + Math.floor(d / 28) * 28 * D, probe = E.create(31, t0, 'K');
        if ((E.weather(t0, probe) === 'clear') !== want) continue;
        const s = E.create(31, t0 - 3 * H, 'Koxa'); placed(s, own); s.traits.quirk = 'socks';
        E.advance(s, t0); s.needs.energy = 50;
        for (let t = t0 + 10 * MIN; t <= t0 + 5 * H; t += 10 * MIN) { const e = E.advance(s, t).events.find(x => x.type === 'sleep'); if (e) return e.place; }
      }
      return null;
    };
    ok(nap({}, true) === 'sun' && nap({}, false) === 'bed' && nap({ sillCushion: true }, false) === 'sill', 'a nap: sun on a clear day, bed otherwise, the sill cushion');
    const rp = cat(32); rp.sleepPlace = 'moon'; E.repair(rp); ok(rp.sleepPlace === null, 'repair: an unknown sleep place');
  }
  // H. "Dnes ráno tě vzbudila": only after a real early wake, the first act within 2 h
  {
    const ws = seedWith('quirk', 'wakesEarly');
    const morning = (actAt, energy = 80) => {
      const s = E.create(ws, at(2026, 6, 10, 21, 30), 'Koxa'); s.needs.energy = energy;
      let early = null;
      for (let t = s.t + 10 * MIN; t <= actAt; t += 10 * MIN) for (const e of E.advance(s, t).events) if (e.type === 'wake' && e.early) early = t;
      E.advance(s, actAt); if (s.asleep) return { early, quirk: null };
      return { early, quirk: E.act(s, 'call', null, actAt).events.some(e => e.type === 'quirk' && e.id === 'wakesEarly'), s };
    };
    const a = morning(at(2026, 6, 11, 6, 30)), b = morning(at(2026, 6, 11, 7, 40));
    ok(a.early && new Date(a.early).getHours() === 5 && a.quirk === true, 'woke early at 5, the first act at 6:30: "she woke you"');
    ok(b.early && b.quirk === false, 'the first act more than 2 h after her early wake: nothing');
    ok(a.s && !E.act(a.s, 'stroke', null, a.s.t + MIN).events.some(e => e.type === 'quirk'), 'only the first act of the day');
    const other = E.create(seedWith('quirk', 'socks'), at(2026, 6, 10, 21, 30), 'Koxa'); E.advance(other, at(2026, 6, 11, 6, 30));
    ok(!E.act(other, 'call', null, at(2026, 6, 11, 6, 30)).events.some(e => e.type === 'quirk'), 'another cat at 6:30: nothing');
    const late = E.create(ws, at(2026, 6, 11, 6), 'Koxa'); E.advance(late, at(2026, 6, 11, 6, 30));
    ok(!E.act(late, 'call', null, late.t).events.some(e => e.type === 'quirk'), 'no early wake today (adopted at 6): nothing');
  }
  // repair: the new keys
  {
    const st = cat(33, { food: 30 }); E.act(st, 'feed', 'kibble', T); E.advance(st, T + 15 * sec);
    const c = clone(st); E.repair(c);
    ok(JSON.stringify(c) === JSON.stringify(st) && st.meal && st.bowl, 'a meal in progress is canonical');
    const bad = clone(st);
    Object.assign(bad, { bowl: { kind: 'stone', amt: 5 }, dish: 'x', meal: { since: 1 }, drink: [], mealLog: [[7, 20260610], 7, ['a', 20260610], [-1, 20260610], [25, 20260610], [8, 20261399], [8, 20260610, 1], [7.333333, 20260611]], sleepPlace: 3 });
    E.repair(bad);
    ok(bad.bowl === null && bad.dish === 60 && bad.meal === null && bad.drink === null && JSON.stringify(bad.mealLog) === '[[7,20260610],[7.33,20260611]]' && bad.sleepPlace === null, 'broken bowl, dish, meal, drink, log, sleep place: defaults');
    const old = clone(st); for (const k of ['bowl', 'dish', 'meal', 'drink', 'mealLog', 'sleepPlace']) delete old[k]; old.needs.water = 55; delete old.day.early;
    E.repair(old);
    ok(old.bowl === null && old.dish === 55 && old.meal === null && Array.isArray(old.mealLog) && old.mealLog.length === 0 && old.day.early === 0, 'an older save: an empty bowl, the dish as full as she was satisfied');
    invariants(old, 'older save');
    const fut = clone(st); fut.meal.since = fut.t + H; E.repair(fut); ok(fut.meal === null, 'a meal far in the future: dropped');
    const back = clone(st); E.advance(back, back.t - 10 * MIN);
    ok(back.meal && back.meal.since <= back.t && back.bowl.at <= back.t, 'the clock moved back: the meal and the pour move with it');
    invariants(back, 'bowls clock back');
  }
}

/* ---------- a cat, not a scripted human (user's wishes 2026-11-17, round 2) ---------- */
section("A cat's day: sleep, the garden alone, calls, visitors seen, walks");
{
  const has = (ev, type, f) => ev.some(e => e.type === type && (!f || f(e)));
  const rec = (friend, pal) => ({ friend, pal, met: 0, visits: 1, fed: 0 });
  const hourOf = ms => new Date(ms).getHours();
  // 1. a cat's sleep: 16 cats × 21 days, basic care at 8 and 20, watched in 10-minute steps
  {
    let days = 0, total = 0, minDay = 99, maxDay = 0, naps = 0, napMin = 0, napMax = 0, napNight = 0, strolls = 0, strollBad = 0, nights = 0, strollNights = 0;
    let eMin = 100, eSum = 0, eN = 0, perCatBad = 0;
    const share = Array(24).fill(0), shareN = Array(24).fill(0);
    for (let seed = 1; seed <= 16; seed++) {
      const t0 = at(2026, 9, 1, 7), st = E.create(seed, t0, 'Koxa');
      let dayMin = 0, catMin = 0, catDays = 0, napFrom = null, strollFrom = null, strollNight = false;
      for (let t = t0 + 10 * MIN; t <= t0 + 21 * D; t += 10 * MIN) {
        const ev = E.advance(st, t).events, hr = hourOf(t);
        for (const e of ev) {
          if (e.type === 'sleep') {
            if (e.nap) napFrom = st.sleepAt;
            if (strollFrom !== null) { const len = (st.sleepAt - strollFrom) / MIN; if (len < 20 || len > 45) strollBad++; strollFrom = null; }
          }
          if (e.type === 'wake' && e.stroll) { strolls++; strollNight = true; strollFrom = st.wokeAt; if (!(hourOf(st.wokeAt) >= 23 || hourOf(st.wokeAt) < 4)) strollBad++; }
          if (e.type === 'wake' && !e.stroll && napFrom !== null && st.wokeAt - napFrom < 6 * H) { const len = (st.wokeAt - napFrom) / MIN; naps++; napMin += len; napMax = Math.max(napMax, len); napFrom = null; }
        }
        if ([8, 20].includes(hr) && new Date(t).getMinutes() === 0) basicCare(st, t);
        if (st.asleep) dayMin += 10;
        if (t >= t0 + D) { share[hr] += st.asleep ? 1 : 0; shareN[hr]++; eMin = Math.min(eMin, st.needs.energy); eSum += st.needs.energy; eN++; }
        if (hr === 7 && new Date(t).getMinutes() === 0) {
          if (t > t0 + D) { days++; total += dayMin; catMin += dayMin; catDays++; minDay = Math.min(minDay, dayMin / 60); maxDay = Math.max(maxDay, dayMin / 60); nights++; if (strollNight) strollNights++; }
          dayMin = 0; strollNight = false;
        }
        if (E.health(st).nap && napFrom === null) napNight++;   // a nap is always announced by a sleep { nap: true }
        if (napFrom !== null && st.asleep && !E.health(st).nap) napFrom = null;   // a late nap ran into the night: not a nap any more
      }
      const avg = catMin / catDays / 60; if (avg < 12 || avg > 16) perCatBad++;
      invariants(st, `sleep days ${seed}`);
    }
    const sh = hs => hs.reduce((a, h) => a + share[h], 0) / hs.reduce((a, h) => a + shareN[h], 0);
    const avg = total / days / 60, mid = sh([11, 12, 13, 14, 15]), dawn = sh([7]), dusk = sh([18, 19]), night = sh([0, 1, 2, 3, 4]);
    console.log(`  sleep ${avg.toFixed(1)} h a day (${minDay.toFixed(1)}–${maxDay.toFixed(1)}), ${(naps / days).toFixed(1)} naps a day of ${Math.round(napMin / naps)} min (longest ${Math.round(napMax)}), asleep 11–16 h ${Math.round(mid * 100)} %, at 7 ${Math.round(dawn * 100)} %, 18–20 ${Math.round(dusk * 100)} %, 0–5 ${Math.round(night * 100)} %, strolls ${strolls} in ${nights} nights, energy ${Math.round(eSum / eN)} (min ${Math.round(eMin)})`);
    ok(avg >= 12.5 && avg <= 15 && perCatBad === 0 && minDay >= 8 && maxDay <= 18, `12–16 h of sleep a day on average for every cat (${avg.toFixed(1)} h, days ${minDay.toFixed(1)}–${maxDay.toFixed(1)})`);
    ok(naps / days >= 2.5 && napMin / naps >= 45 && napMin / naps <= 110 && napMax <= 150 && napNight === 0, `several short naps by day (${(naps / days).toFixed(1)} a day, ${Math.round(napMin / naps)} min, at most ${Math.round(napMax)})`);
    ok(dawn < mid / 3 && dusk < mid / 2 && night > 0.9, 'lively at dawn and dusk, asleep at night');
    ok(strollNights > nights * 0.1 && strollNights < nights * 0.45 && strollBad === 0, `night strolls are rare and short (${strollNights}/${nights} nights, 23–4 h, 20–40 min)`);
    ok(eMin >= 40 && eSum / eN > 70, 'energy stays balanced');
  }
  // 2. the step length never moves her sleep: 10-minute and 1-minute advances agree at every 10-minute mark
  {
    const mk = () => { const s = E.create(7, at(2026, 9, 3, 9), 'Koxa'); s.dish = 0; s.needs.water = 90; s.needs.food = 90; return s; };
    const A = mk(), B = mk(), a0 = A.t; let same = 0, n = 0, sleeps = 0;
    for (let t = a0 + 10 * MIN; t <= a0 + 24 * H; t += 10 * MIN) {
      E.advance(A, t); for (let x = t - 9 * MIN; x <= t; x += MIN) E.advance(B, x);
      const k = s => JSON.stringify([s.asleep, s.sleepAt, s.wokeAt, s.wakeAt, s.napAt, s.stroll]);
      n++; if (k(A) === k(B)) same++; if (A.asleep) sleeps++;
    }
    ok(same === n && sleeps > 30, `10-minute and 1-minute steps: the same sleep at every mark (${same}/${n})`);
  }
  // 3. playing keeps her up; tired she naps sooner
  {
    let kept = 0, slept = 0, n = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s = E.create(seed, at(2026, 9, 3, 9), 'Koxa'); s.dish = 0; Object.assign(s.needs, { food: 90, water: 90, energy: 70, fun: 30, love: 30 });
      s.wokeAt = s.t; s.napAt = 0; E.repair(s);
      const nap = s.napAt; if (hourOf(nap) < 9 || hourOf(nap) >= 16) continue;
      E.advance(s, nap - 2 * MIN);
      if (s.asleep) continue;
      n++;
      const a = clone(s), b = clone(s);
      E.act(a, 'stroke', { region: 'back', along: true, speed: 300 }, nap - MIN);
      E.advance(a, nap + MIN); E.advance(b, nap + MIN);
      if (!a.asleep && a.napAt >= nap + 20 * MIN && a.napAt <= nap + 41 * MIN) kept++;
      if (b.asleep && b.sleepAt === nap) slept++;
    }
    ok(n > 15 && kept === n && slept === n, `stroked just before her nap and wanting love: the nap waits 20–40 min (${kept}/${n}); else she naps right then (${slept}/${n})`);
    const delay = e => { let sum = 0; for (let seed = 1; seed <= 60; seed++) { const s = E.create(seed, at(2026, 9, 3, 9), 'Koxa'); s.needs.energy = e; s.wokeAt = at(2026, 9, 3, 11); s.t = s.wokeAt; s.napAt = 0; E.repair(s); sum += s.napAt - s.wokeAt; } return sum / 60 / MIN; };
    const tired = delay(30), fresh = delay(95);
    ok(tired < fresh * 0.7, `tired she naps sooner (${Math.round(tired)} vs ${Math.round(fresh)} min after waking)`);
  }
  // 4. a night stroll: she is up, free (eats from the bowl, drinks), then back to sleep
  {
    let found = null;
    for (let seed = 1; seed <= 200 && !found; seed++) {
      const s = E.create(seed, at(2026, 9, 3, 21), 'Koxa'); s.needs.food = 45; s.bowl = null;
      for (let t = s.t + 10 * MIN; t <= at(2026, 9, 4, 6); t += 10 * MIN) {
        const ev = E.advance(s, t).events;
        if (has(ev, 'wake', e => e.stroll)) { found = s; break; }
      }
    }
    ok(found && E.health(found).stroll && !found.asleep && found.napAt === found.stroll && found.stroll - found.wokeAt >= 20 * MIN && found.stroll - found.wokeAt <= 40 * MIN, 'a stroll: awake, health().stroll, back to sleep at its end');
    if (found) {
      found.needs.food = 45; const ev = E.act(found, 'feed', 'kibble', found.t).events.concat(E.advance(found, found.t + 3 * MIN).events);
      ok(has(ev, 'poured', e => e.comes) && (found.meal || !found.bowl), 'on a stroll she hears the pour and eats');
      const end = found.stroll, f0 = found.t, ev2 = []; for (let t = f0 + 5 * MIN; t <= end + 10 * MIN; t += 5 * MIN) ev2.push(...E.advance(found, t).events);
      ok(found.asleep && !E.health(found).nap && !E.health(found).stroll && has(ev2, 'sleep', e => e.nap === false), 'after the stroll: asleep for the night again');
      invariants(found, 'stroll');
    }
  }
  // 5. her early wake (quirk) and the morning
  {
    const ws = (() => { let s = 1; while (E.create(s, at(2026, 6, 1), 'K').traits.quirk !== 'wakesEarly') s++; return s; })();
    const e = E.create(ws, at(2026, 6, 10, 23), 'Koxa'); let early = 0;
    for (let t = e.t + 10 * MIN; t <= at(2026, 6, 11, 6); t += 10 * MIN) for (const x of E.advance(e, t).events) if (x.type === 'wake' && x.early) early = e.wokeAt;
    ok(early && hourOf(early) === 5 && e.day.early === early, 'wakesEarly: up at 5');
    const tired = E.create(ws, at(2026, 6, 10, 23), 'Koxa'); tired.needs.energy = 0; E.advance(tired, tired.t + MIN);
    let te = false; for (let t = tired.t + 10 * MIN; t <= at(2026, 6, 11, 7); t += 10 * MIN) for (const x of E.advance(tired, t).events) if (x.type === 'wake' && x.early) te = true;
    ok(!te, 'too tired at 5 (energy under 60): no early wake');
  }
  // 6. left alone in the garden: in the garden (not away), never in the rain; the player can join her or let her in
  {
    const probe = E.create(41, at(2026, 6, 1), 'K');
    let clear = at(2026, 6, 2, 10); while (E.weather(clear, probe) !== 'clear') clear += D;
    let rain = at(2026, 6, 2, 10); while (E.weather(rain, probe) !== 'rain') rain += D;
    const g = E.create(41, clear - H, 'Koxa'); E.advance(g, clear); if (g.asleep) { g.asleep = false; g.wokeAt = g.t; }
    E.act(g, 'goGarden', null, clear);
    const ev = E.advance(g, clear + 2 * H).events, h = E.health(g);
    ok(has(ev, 'out', e => e.garden === true && e.walk === false) && h.gardenAlone && h.out && !h.walk && !h.garden, 'the player went away: health().gardenAlone (out, not a walk)');
    const c = E.act(clone(g), 'call', null, g.t).events;
    ok(has(c, 'ignore', e => e.reason === 'inGarden'), 'a call: inGarden ("Koxa je na zahradě.")');
    const j = clone(g), je = E.act(j, 'goGarden', null, j.t).events;
    ok(has(je, 'garden', e => e.joined) && j.yard && !j.out && !E.health(j).gardenAlone, 'goGarden: the player joins her out there');
    const l = clone(g), le = E.act(l, 'letIn', null, l.t).events;
    ok(has(le, 'back', e => e.walk === false && e.begs === false) && !l.out, 'the house door: letIn');
    const vg = clone(g); vg.visitors.bivoj = rec(0, 0); vg.visit = { id: 'bivoj', since: vg.t, until: vg.t + H, gain: 0 }; E.repair(vg);
    const vb = clone(vg); vb.visit = null;
    ok(E.moodValue(vg) === E.moodValue(vb) - 10, 'alone in the garden she sees the visitor (Bivoj: −10)');
    invariants(g, 'garden alone');
    // rain: she comes in with the player, and alone she comes in when it starts to rain
    const r = E.create(41, rain - H, 'Koxa'); E.advance(r, rain); if (r.asleep) { r.asleep = false; r.wokeAt = r.t; }
    E.act(r, 'goGarden', null, rain);
    const re = E.advance(r, rain + 2 * H).events;
    ok(has(re, 'house') && !r.out && !r.yard, 'rain: the player goes away, she comes in with the player');
    const ra = E.create(41, rain - H, 'Koxa'); E.advance(ra, rain); ra.asleep = false; ra.wokeAt = ra.t;
    ra.out = { since: ra.t, until: ra.t + 3 * H, walk: false, byPlayer: false }; E.repair(ra);
    const rae = E.advance(ra, rain + 10 * MIN).events;
    ok(has(rae, 'back', e => e.rain === true && e.walk === false) && !ra.out, 'alone in the garden and it rains: she comes in by herself');
  }
  // 7. coming when called: by mood and bond; callSlow comes later; eating first
  {
    const mood = (s, m) => { const v = { happy: 100, calm: 70, grumpy: 45 }[m]; Object.assign(s.needs, { food: v, water: v, energy: v, fun: v, love: v, litter: v, coat: v }); };
    const trial = (m, lvl, n) => {
      const c = { come: 0, callSlow: 0, ignore: 0 };
      for (let seed = 1; seed <= n; seed++) {
        const s = E.create(seed, at(2026, 9, 3, 10), 'Koxa'); s.dish = 0; s.lvl = lvl; s.bond = E.LEVELS[lvl].min; mood(s, m); E.repair(s);
        if (E.mood(s) !== m) { ok(false, `call setup ${m}: ${E.mood(s)}`); break; }
        const e = E.act(s, 'call', null, s.t).events.filter(x => c[x.type] !== undefined);
        if (e.length === 1) c[e[0].type]++;
      }
      return c;
    };
    const hp = trial('happy', 2, 400), cl = trial('calm', 0, 400), gr = trial('grumpy', 0, 400), gb = trial('grumpy', 4, 400);
    console.log(`  calls: happy friend ${JSON.stringify(hp)}, calm new ${JSON.stringify(cl)}, grumpy new ${JSON.stringify(gr)}, grumpy best friend ${JSON.stringify(gb)}`);
    ok(hp.come > 290 && hp.come < 350 && hp.ignore === 0 && hp.come + hp.callSlow === 400, 'happy, Kamarádka: about 80 % come at once, the rest a little later');
    ok(cl.come > 130 && cl.come < 190 && cl.ignore === 0, 'calm, Nová: about 40 % at once');
    ok(gr.come > 90 && gr.come < 150 && gr.ignore > 50 && gr.ignore < 120 && gr.callSlow > 150, 'grumpy: about 30 % at once, now and then ignored, mostly later');
    ok(gb.come > gr.come + 40 && gb.come < 270, 'a better bond: she comes more often (at most 60 % unless happy)');
    // callSlow: an ear turns now, she comes 10–40 s later, never before
    let late = 0, n = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = E.create(seed, at(2026, 9, 3, 10), 'Koxa'); s.dish = 0; mood(s, 'calm'); E.repair(s);
      const e = E.act(s, 'call', null, s.t).events.find(x => x.type === 'callSlow');
      if (!e) continue;
      n++;
      const due = e.at, c0 = s.t; let when = 0;
      if (!(due - c0 >= 10000 && due - c0 <= 40000 && E.health(s).callAt === due)) continue;
      for (let x = c0 + 1000; x <= c0 + 45000 && !when; x += 1000) if (has(E.advance(s, x).events, 'come', y => y.late)) when = x;
      if (when === due || (when > due && when - due < 1000)) late++;
      if (s.callAt) ok(false, 'callAt cleared after she came');
    }
    ok(n > 20 && late === n, `callSlow: she comes on her own at callAt, 10–40 s later (${late}/${n})`);
    // eating: she finishes first
    const s = E.create(3, at(2026, 9, 3, 10), 'Koxa'); s.dish = 0; s.needs.food = 30; mood(s, 'happy'); s.needs.food = 30;
    E.act(s, 'feed', 'kibble', s.t); E.advance(s, s.t + 10000);
    const ce = E.act(s, 'call', null, s.t).events;
    const ev = [], m0 = s.t; for (let x = m0 + 1000; x <= m0 + 90000; x += 1000) for (const e of E.advance(s, x).events) ev.push(e.type + (e.late ? 'Late' : ''));
    ok(has(ce, 'callSlow', e => e.meal === true) && ev.indexOf('ate') >= 0 && ev.indexOf('comeLate') > ev.indexOf('ate'), `eating: callSlow { meal }, she comes after the meal (${ev.join()})`);
    // determinism, asleep, picked up
    const d1 = E.create(5, at(2026, 9, 3, 10), 'Koxa'); mood(d1, 'calm'); E.repair(d1); const d2 = clone(d1);
    ok(JSON.stringify(E.act(d1, 'call', null, d1.t).events) === JSON.stringify(E.act(d2, 'call', null, d2.t).events), 'the same state: the same answer');
    const z = E.create(5, at(2026, 9, 2, 22), 'Koxa'); E.advance(z, at(2026, 9, 3, 3));
    ok(z.asleep && has(E.act(z, 'call', null, z.t).events, 'ignore', e => e.reason === 'asleepCall') && !z.callAt, 'asleep: asleepCall ("Koxa spí.")');
    let pk = null;
    for (let seed = 1; seed <= 60 && !pk; seed++) { const p = E.create(seed, at(2026, 9, 3, 10), 'Koxa'); mood(p, 'calm'); E.repair(p); if (has(E.act(p, 'call', null, p.t).events, 'callSlow')) pk = p; }
    E.act(pk, 'pickUp', null, pk.t + 1000);
    ok(pk.held && !pk.callAt && !has(E.advance(pk, pk.t + 60000).events, 'come'), 'picked up meanwhile: the late come is forgotten');
  }
  // 8. neighbour cats change her mood only when she can perceive them
  {
    const base = (seed, f) => { const s = E.create(seed, at(2026, 6, 10, 10), 'Koxa'); s.visitors.bivoj = rec(0, 0); if (f) f(s); E.repair(s); return s; };
    const vis = (s, noticed) => { s.visit = { id: 'bivoj', since: s.t, until: s.t + H, gain: 0, noticed: noticed ? s.t : 0 }; E.repair(s); return s; };
    const m = s => E.moodValue(s);
    const awake = base(62), sleep = base(62, s => { s.asleep = true; s.sleepAt = s.t; }), walk = base(62, s => { s.out = { since: s.t, until: s.t + 3 * H, walk: true, byPlayer: true }; }), yard = base(62, s => { s.yard = { since: s.t, snow: false, tree: null }; });
    ok(m(vis(clone(sleep), true)) === m(sleep) && m(vis(clone(walk), true)) === m(walk), 'asleep in the house or out on a walk: a visitor changes nothing');
    ok(m(vis(clone(awake), false)) === m(awake) && m(vis(clone(awake), true)) === m(awake) - 10, 'awake at home: only once she noticed it (−10 for Bivoj)');
    ok(m(vis(clone(yard), false)) === m(yard) - 10, 'in the garden: always');
    // arrivals over many days: noticed at once only awake at home (by day about 60 %), later visitorNoticed only awake at home
    let arrHome = 0, seenHome = 0, arrAsleep = 0, seenAsleep = 0, later = 0, laterBad = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const st = E.create(seed, at(2026, 5, 1, 7), 'Koxa'); st.owned.visitorBowl = true; st.furniture.visitorBowl = { room: 'garden', x: 0.5, y: 0.8 };
      for (let t = st.t + 10 * MIN; t <= at(2026, 5, 21, 7); t += 10 * MIN) {
        const a0 = st.asleep, ev = E.advance(st, t).events, hr = hourOf(t);
        if ([8, 20].includes(hr) && new Date(t).getMinutes() === 0) basicCare(st, t);
        for (const e of ev) {
          if (e.type === 'visitor' && !st.out && !st.yard && a0 === st.asleep && hr >= 10 && hr < 17) {
            if (!a0) { arrHome++; if (e.noticed) seenHome++; } else { arrAsleep++; if (e.noticed) seenAsleep++; }
            if (st.visit && (st.visit.noticed === st.visit.since) !== e.noticed) laterBad++;
          }
          // (within the same 10 minutes the visit may end, or she may fall asleep after she heard it)
          if (e.type === 'visitorNoticed') { later++; if (st.out || st.yard || (st.visit && !(st.visit.noticed > st.visit.since))) laterBad++; }
        }
      }
      invariants(st, `visitors seen ${seed}`);
    }
    console.log(`  visitors at home by day: awake ${seenHome}/${arrHome} seen at once, asleep ${seenAsleep}/${arrAsleep}; heard later ${later}`);
    ok(arrHome > 20 && seenHome > arrHome * 0.4 && seenHome < arrHome * 0.8 && arrAsleep > 5 && seenAsleep === 0 && later > 3 && laterBad === 0,
      'noticed: awake at home by day about 60 % at once (st.visit.noticed), asleep never; later visitorNoticed only awake at home');
  }
  // 9. walks: she snacks at the neighbours' (food falls at half the rate) and always comes back begging
  {
    const s = friend(E.create(8, at(2026, 9, 3, 10), 'Koxa')); s.asleep = false; s.wokeAt = s.t; s.needs.food = 80; s.bowl = null; E.repair(s);
    const home = clone(home0(s)), w = clone(s);
    function home0(x) { return x; }
    E.act(w, 'letOut', null, w.t); const f0 = w.needs.food;
    E.advance(w, w.t + 2 * H); E.advance(home, home.t + 2 * H);
    const dw = f0 - w.needs.food, dh = 80 - home.needs.food;
    ok(w.out && w.out.walk && Math.abs(dw - dh / 2) < 0.01, `on a walk food falls at half the rate (${dw.toFixed(2)} vs ${dh.toFixed(2)} at home)`);
    const back = E.act(w, 'letIn', null, w.t).events.find(e => e.type === 'back');
    ok(back && back.walk && back.begs === true, 'back from the walk: begs: true, whatever her hunger');
    const by = friend(E.create(9, at(2026, 9, 3, 10), 'Koxa')); by.asleep = false; by.wokeAt = by.t; E.repair(by); E.act(by, 'letOut', null, by.t);
    let b2 = null; const y0 = by.t; for (let t = y0 + 10 * MIN; t <= y0 + 9 * H && !b2; t += 10 * MIN) b2 = E.advance(by, t).events.find(e => e.type === 'back');
    ok(b2 && b2.begs === true && b2.minutes >= 120, `she comes home by herself after 2–8 h, begging (${b2 && b2.minutes} min)`);
  }
  // 10. repair: the new keys
  {
    const s = E.create(4, at(2026, 9, 3, 10), 'Koxa');
    const bad = clone(s); Object.assign(bad, { napAt: 'x', wakeAt: -5, stroll: {}, callAt: s.t + H, playAt: s.t + D });
    E.repair(bad);
    ok(bad.napAt > bad.t && bad.wakeAt === 0 && bad.stroll === 0 && bad.callAt === 0 && bad.playAt === 0, 'broken sleep plan, call and play: planned again or 0');
    const old = clone(s); for (const k of ['napAt', 'wakeAt', 'stroll', 'callAt', 'playAt']) delete old[k]; old.asleep = true; old.sleepAt = old.t;
    E.repair(old);
    ok(old.wakeAt > old.t && old.napAt === 0 && old.callAt === 0, 'an older save asleep: a wake is planned');
    invariants(old, 'older save sleep');
    const vv = clone(s); vv.visit = { id: 'mourek', since: s.t, until: s.t + H, gain: 0, noticed: s.t + H }; E.repair(vv);
    ok(vv.visit && vv.visit.noticed === 0, 'repair: a visitor noticed in the future = not yet');
    const bk = clone(s); E.advance(bk, bk.t + 3 * H); const rel = x => [x.asleep ? x.wakeAt - x.t : x.napAt - x.t, x.wokeAt - x.t];
    const r0 = rel(bk); E.advance(bk, bk.t - H); const r1 = rel(bk);
    ok(r0[0] === r1[0] && r0[1] === r1[1], 'the clock moved back: the sleep plan moves with it');
  }
  // 11. back from out (a walk, alone in the garden): her old nap moment passed out there, so the next nap is planned from
  // her return (review 2026-11-17: she fell asleep at once, before a meal at a full bowl); begs only when the player watches
  {
    // watched 10-minute steps until `until` (or a stop condition); the events in order
    const watch = (s, until, stop) => { const ev = []; for (let t = s.t + 10 * MIN; t <= until; t += 10 * MIN) { ev.push(...E.advance(s, t).events); if (stop && stop(ev)) break; } return ev; };
    const firstIdx = (ev, type) => ev.findIndex(e => e.type === type);
    // a walk; her nap was due 50 min after she left; a bowl filled while she was away; she comes back at 45 food
    const walker = seed => {
      const s = friend(E.create(seed, at(2026, 9, 3, 10), 'Koxa')); s.asleep = false; s.wokeAt = s.t - 2 * H; s.needs.energy = 85; s.bowl = null; E.repair(s);
      s.napAt = s.t + 50 * MIN;
      E.act(s, 'letOut', null, s.t); E.advance(s, s.t + 3 * H);   // 3 h on the walk (one advance: unwatched)
      return s;
    };
    let staid = 0, ate = 0, n = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = walker(seed); if (!s.out) continue;
      n++;
      E.act(s, 'feed', 'kibble', s.t); s.needs.food = 45;
      const t0 = s.t, b = E.act(s, 'letIn', null, t0).events.find(e => e.type === 'back');
      const plan = s.napAt - t0;
      const ev = watch(s, t0 + 45 * MIN), ms = firstIdx(ev, 'mealStart'), sl = firstIdx(ev, 'sleep');
      if (b && b.begs === true && plan >= 45 * MIN && sl < 0 && !s.asleep) staid++;
      if (ms >= 0 && (sl < 0 || ms < sl)) ate++;
    }
    ok(n >= 10 && staid === n, `after a walk her next nap is planned from her return: awake at least 45 min (${staid}/${n})`);
    ok(n >= 10 && ate === n, `after a walk, food 45 and a filled bowl: she eats (before any nap) (${ate}/${n})`);
    // very tired (energy under 25) she still sleeps at once: not a lasting rule against sleep
    {
      const s = walker(3); s.needs.energy = 20; E.act(s, 'letIn', null, s.t);
      const ev = watch(s, s.t + 30 * MIN, e => e.some(x => x.type === 'sleep'));
      ok(has(ev, 'sleep'), 'back from a walk very tired (energy 20): she sleeps soon');
    }
    // begs: on a long unwatched absence she came back to nobody; a watched return begs
    {
      const u = friend(E.create(8, at(2026, 9, 3, 10), 'Koxa')); u.asleep = false; u.wokeAt = u.t; E.repair(u); E.act(u, 'letOut', null, u.t);
      const ub = E.advance(u, u.t + 10 * H).events.find(e => e.type === 'back');
      ok(ub && ub.walk && ub.begs === false && !u.out, 'a walk, then 10 h with the app closed: back { begs: false }');
      const w = friend(E.create(8, at(2026, 9, 3, 10), 'Koxa')); w.asleep = false; w.wokeAt = w.t; E.repair(w); E.act(w, 'letOut', null, w.t);
      const wb = watch(w, w.t + 9 * H, ev => has(ev, 'back')).find(e => e.type === 'back');
      ok(wb && wb.walk && wb.begs === true, 'a walk, the app open (10-minute steps): back { begs: true }');
      const g = friend(E.create(8, at(2026, 9, 3, 10), 'Koxa')); g.asleep = false; g.wokeAt = g.t; E.repair(g); E.act(g, 'letOut', null, g.t);
      E.advance(g, g.t + 50 * MIN); g.needs.energy = 20;   // tired: she comes home in the next (watched) step
      const gb = E.advance(g, g.t + 10 * MIN).events.find(e => e.type === 'back');
      ok(gb && gb.begs === true, 'tired on a walk, the app open: back { begs: true }');
    }
    // the player joins her alone in the garden: her nap is planned from that moment too
    {
      const probe = E.create(41, at(2026, 6, 1), 'K');
      let clear = at(2026, 6, 2, 10); while (E.weather(clear, probe) !== 'clear' || E.weather(clear + 3 * H, probe) !== 'clear') clear += D;
      const g = E.create(41, clear - H, 'Koxa'); E.advance(g, clear); g.asleep = false; g.wokeAt = g.t; g.needs.energy = 85; E.repair(g);
      E.act(g, 'goGarden', null, clear); E.advance(g, clear + 2 * H);
      ok(E.health(g).gardenAlone, 'garden join: she is alone in the garden first');
      g.napAt = g.t - MIN;   // her nap fell due while she was out there alone (her plan does not run while out)
      const t0 = g.t; E.act(g, 'goGarden', null, t0);
      const plan = g.napAt - t0, ev = watch(g, t0 + 45 * MIN);
      ok(g.yard && plan >= 45 * MIN && g.wokeAt === t0 && !has(ev, 'sleep') && !g.asleep, `garden join: her next nap planned from now (${Math.round(plan / MIN)} min), awake 45 min`);
      invariants(g, 'garden join');
    }
    // in general: a hungry cat at a filled bowl eats before her nap, even when the nap is overdue
    {
      const s = E.create(5, at(2026, 9, 3, 14), 'Koxa'); s.asleep = false; s.wokeAt = s.t - 2 * H; s.needs.energy = 70; s.needs.food = 45; E.repair(s);
      s.napAt = s.t - MIN; s.bowl = { kind: 'kibble', amt: 40, at: s.t - 2 * H, wait: 0 };
      const ev = watch(s, s.t + 2 * H), ms = firstIdx(ev, 'mealStart'), sl = firstIdx(ev, 'sleep');
      ok(ms >= 0 && sl > ms, `an overdue nap and a filled bowl at food 45: she eats first, then naps (meal ${ms}, sleep ${sl})`);
      const f = E.create(5, at(2026, 9, 3, 14), 'Koxa'); f.asleep = false; f.wokeAt = f.t - 2 * H; f.needs.energy = 70; f.needs.food = 90; E.repair(f);
      f.napAt = f.t - MIN; f.bowl = { kind: 'kibble', amt: 40, at: f.t - 2 * H, wait: 0 };
      const fe = E.advance(f, f.t + 10 * MIN).events;
      ok(has(fe, 'sleep') && !has(fe, 'mealStart'), 'full (food 90) at a filled bowl: the overdue nap is not put off');
    }
  }
}

/* ---------- The launcher's forecast: one advance with probes = an advance to each time alone ---------- */
section('Forecast probes (advance with probe = advance to each time alone)');
{
  const times = t0 => { const a = []; for (let h = 1.5; h <= 48; h += h < 12 ? 0.5 : 1) a.push(t0 + h * H); return a; };
  let same = 0, all = 0, diff = '';
  for (let seed = 1; seed <= 6; seed++) {
    const tc = at(2026, 1 + seed * 2, 3 + seed, 6 + seed * 2, 7 * seed), st = E.create(seed, tc, 'Koxa');
    E.advance(st, tc + seed * 5 * H + 13 * MIN);   // she has lived a while: needs, plans, maybe out or asleep
    if (seed % 2) E.act(st, 'feed', { food: 'granule' }, st.t);
    if (seed % 3 === 0) E.act(st, 'goGarden', {}, st.t);
    const T = times(st.t), got = new Map();
    E.advance(clone(st), T[T.length - 1], { at: T, fn: c => got.set(c.t, JSON.stringify(c)) });
    for (const t of T) {
      const c = clone(st); E.advance(c, t);
      all++;
      if (got.get(t) === JSON.stringify(c)) same++; else if (!diff) diff = `seed ${seed}, +${((t - st.t) / H).toFixed(1)} h`;
    }
  }
  ok(same === all, `every probe equals its own advance (${same}/${all})${diff ? ': first difference ' + diff : ''}`);
  // probes in the first hour are skipped (an advance that short is "watching" and steps differently)
  const st = E.create(3, at(2026, 5, 5, 10), 'Koxa'), seen = [];
  E.advance(clone(st), st.t + 3 * H, { at: [st.t + 0.5 * H, st.t + H, st.t + 2 * H], fn: c => seen.push((c.t - st.t) / H) });
  ok(seen.join() === '2', 'probes within the first hour are skipped: ' + seen.join());
}

/* ---------- Škádlení: teasing out of love (SPEC §13.3) ---------- */
section('Teasing');
{
  const TZ = E.TEASE, T0 = at(2026, 6, 10, 10);
  const NEED_SETS = { happy: [90, 90, 90, 80, 60, 100, 90], calm: [60, 60, 60, 50, 50, 90, 80], grumpy: [40, 40, 50, 30, 30, 60, 60], sad: [15, 15, 40, 10, 10, 30, 30] };
  const setMood = (st, mood) => { ['food', 'water', 'energy', 'fun', 'love', 'litter', 'coat'].forEach((k, i) => { st.needs[k] = NEED_SETS[mood][i]; }); st.want = E.wants(st); };
  // an awake Koxa at 10:00 on a dry day (moved to the next dry one), her mood set by her needs
  function tc(seed, mood = 'happy', t = T0) {
    const probe = E.create(seed, t, 'Koxa');
    while (E.weather(t, probe) === 'rain') t += D;
    const st = E.create(seed, t - H, 'Koxa'); E.advance(st, t);
    setMood(st, mood);
    st.pamlsky = 30; st.dish = 0;   // an empty water dish: she does not go to drink, her needs stay as set
    if (E.mood(st) !== mood || st.asleep) ok(false, `teasing setup ${seed}: ${mood} awake (${E.moodValue(st)}, asleep ${st.asleep})`);
    return st;
  }
  // a run of k pats on `region`, ms apart (n goes on from n0); all the events and the time of the last tap
  function pats(st, t, region, k, ms, o = {}) {
    const ev = [], n0 = o.n0 || 0;
    for (let i = 1; i <= k; i++) {
      t += ms;
      const n = n0 + i;
      ev.push(...E.act(st, 'pat', { region, n, ms: n > 1 ? ms : 0, cv: o.cv === undefined ? 0 : o.cv, eating: !!o.eating }, t).events);
    }
    return { ev, t };
  }
  const has = (ev, type, f) => ev.some(e => e.type === type && (!f || f(e)));
  const cnt = (ev, type, f) => ev.filter(e => e.type === type && (!f || f(e))).length;
  const idx = (ev, type, f) => ev.findIndex(e => e.type === type && (!f || f(e)));
  const near = (a, b, d = 0.05) => Math.abs(a - b) <= d;
  const dk = ms => { const d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };   // local day key
  const heatAt = (st, t) => Math.max(0, st.tease.heat - (t - st.tease.at) / (10 * MIN));
  // three blowUps seconds apart (fast pats on her back): a sulk, a longer sulk, then a cross
  function makeCross(st) {
    let t = st.t; const ev = [];
    for (let k = 0; k < 3; k++) { const r = pats(st, t + 2000, 'back', 15, 150); ev.push(...r.ev); t = r.t; }
    return { ev, t };
  }
  const FRESH = JSON.stringify({ kind: null, until: 0, heat: 0, at: 0, warnAt: 0, boops: [], gain: 0, gainAt: 0, pay: null, payDay: 0, bondDay: 0, splash: 0 });

  // constants and the tempo
  {
    ok(E.TEASE.fast === 260 && E.TEASE.warnMs === 1800 && E.TEASE.gainMax === 8 && E.TEASE.crossAt === 5 && Object.isFrozen(E.TEASE) && Object.isFrozen(E.TEASE.heat), 'TEASE exported, frozen');
    ok(E.ACTIONS.includes('pat') && E.ACTIONS.includes('boop') && E.ACTIONS.includes('splash'), 'pat, boop and splash are actions');
    const tempos = []; for (let s = 1; s <= 300; s++) tempos.push(E.patTempo(E.create(s, T0, 'K')));
    ok(tempos.every(x => Number.isInteger(x) && x >= 400 && x <= 650) && Math.min(...tempos) < 420 && Math.max(...tempos) > 630, `her tempo 400–650 ms from the seed (${Math.min(...tempos)}–${Math.max(...tempos)})`);
    const c = E.create(1, T0, 'Koxa');
    ok(JSON.stringify(c.tease) === FRESH && Object.keys(c).indexOf('tease') === Object.keys(c).indexOf('litter') + 1, 'create: the default tease, after the kittens\' litter');
    ok(JSON.stringify(E.create(1, T0, 'Koxa').traits) === JSON.stringify(E.create(1, T0, 'Koxa').traits) && c.n === 0, 'no draws from st.n at creation');
  }

  // bliss: her tempo at the tail base; the love cap per 10 minutes; the flop once a run, its bond once a day; over-patting
  {
    const st = tc(1), fav = E.patTempo(st), l0 = st.needs.love, b0 = st.bond;
    let r = pats(st, st.t, 'tailBase', 8, fav);
    const bl = r.ev.filter(e => e.type === 'pat');
    ok(bl.length === 8 && bl.every(e => e.stage === 'bliss' && e.region === 'tailBase') && bl.map(e => e.rear).join() === 'false,false,true,true,true,true,true,true' && bl[7].close === 1 && bl[0].close === 0,
      'tail base, regular, in her tempo: bliss; the rear up from tap 3; close 1 in her tempo');
    ok(cnt(r.ev, 'flop') === 1 && idx(r.ev, 'flop') > r.ev.indexOf(bl[7]) && r.ev.find(e => e.type === 'flop').lap === false, 'the flop exactly once, after the 8th pat');
    const fd = r.ev.find(e => e.type === 'found' && e.id === 'bliss');
    ok(fd && fd.info.brisk === (fav <= 520), `Deníček: bliss (${fd && JSON.stringify(fd.info)})`);
    ok(near(st.needs.love, l0 + 8 + 4) && st.tease.gain === 12, `8 steady pats in her tempo: pats capped at +8, the flop +4 on top, the window full (${l0} → ${st.needs.love})`);
    ok(st.bond === b0 + 1 && st.tease.bondDay === dk(st.t), 'the flop: bond +1 (bondDay today)');
    r = pats(st, r.t, 'tailBase', 5, fav, { n0: 8 });
    ok(r.ev.filter(e => e.type === 'pat').every(e => e.stage === 'bliss') && !has(r.ev, 'flop') && near(st.needs.love, l0 + 12), 'taps 9–13: bliss, no flop, no more love');
    const l1 = st.needs.love;
    r = pats(st, r.t, 'tailBase', 3, fav, { n0: 13 });
    ok(r.ev.filter(e => e.type === 'pat').map(e => e.stage).join() === 'warn,warn,warn' && !has(r.ev, 'loveBite'), 'tap 14: over-patting warns');
    let k = 17, bite = null;
    for (; k < 40 && !bite; k++) { r = pats(st, r.t, 'tailBase', 1, fav, { n0: k - 1 }); bite = r.ev.find(e => e.type === 'loveBite'); }
    ok(bite && bite.lap === false && (k - 1 - 14) * fav >= 1800 && (k - 2 - 14) * fav < 1800, `a loveBite 1.8 s after the warning (tap ${k - 1})`);
    ok(st.tease.kind === null && near(st.needs.love, l1 - 1) && near(st.tease.heat, 1, 0.01), 'loveBite: love −1, heat +1, no sulk');
    invariants(st, 'bliss');
    // a second run in the same window: she flops again, but no more love (the window is full) and no bond
    {
      const b = st.bond, l = st.needs.love;
      r = pats(st, r.t + 3000, 'tailBase', 8, fav);
      ok(cnt(r.ev, 'flop') === 1 && near(st.needs.love, l) && st.tease.gain === 12 && st.bond === b, `a second run in the same window: the flop, no love (${l} → ${st.needs.love}), no bond`);
    }
    // the next run 11 min later: the flop again, love +8 +4 again (a new window), the bond not again today
    E.advance(st, r.t + 11 * MIN);
    st.needs.love = 70;
    const b1 = st.bond, l2 = st.needs.love;
    r = pats(st, r.t + 11 * MIN, 'tailBase', 8, fav);
    ok(cnt(r.ev, 'flop') === 1 && st.bond === b1 && near(st.needs.love, l2 + 12, 0.2) && !has(r.ev, 'found'), `a second flop the same day: love in a new window, no bond, no diary (${l2} → ${st.needs.love})`);
    // a window that ends inside a run: no love in the full old window, then +1.5 a pat and the flop's +4 in the new one
    const G = st.tease.gainAt;
    E.advance(st, G + 10 * MIN - 3.5 * fav);
    const l3 = st.needs.love;
    r = pats(st, G + 10 * MIN - 3.5 * fav, 'tailBase', 8, fav);
    ok(cnt(r.ev, 'flop') === 1 && st.tease.gain === 12 && near(st.needs.love, l3 + 5 * (1 + 0.5) + 4, 0.2), `the flop in a window that began inside the run: love +4 (${l3} → ${st.needs.love})`);
    // the next day: bond again
    const nx = clone(st); E.advance(nx, nx.t + D); setMood(nx, 'happy');
    ok(!nx.asleep, 'the next day at 10: awake');
    const b2 = nx.bond; pats(nx, nx.t, 'tailBase', 8, fav);
    ok(nx.bond >= b2 + 1, 'the flop on the next day: bond +1 again');
    invariants(st, 'bliss windows'); invariants(nx, 'bliss next day');
    // irregular at the tail base, or on the back: like (+1 a pat, the same cap); a close tempo only
    const lk = tc(2), l4 = lk.needs.love;
    r = pats(lk, lk.t, 'tailBase', 4, 500, { cv: 0.5 });
    const r2 = pats(lk, r.t, 'back', 4, 500, { n0: 4 });
    ok(r.ev.concat(r2.ev).filter(e => e.type === 'pat').every(e => e.stage === 'like') && near(lk.needs.love, l4 + 8, 0.05), 'irregular tail base and the back: like, +1 each (8 pats = +8)');
    const far = tc(3), fv = E.patTempo(far), slow = Math.min(5000, fv + 400);
    r = pats(far, far.t, 'tailBase', 8, slow);
    ok(!has(r.ev, 'flop') && r.ev.filter(e => e.type === 'pat').every(e => e.stage === 'bliss' && e.close === 0), 'far from her tempo: bliss without the flop');
    invariants(lk, 'like'); invariants(far, 'far tempo');
  }

  // drumming on her back: a warning; stopping within 1.8 s is fine, going on = blowUp
  {
    const st = tc(4);
    let r = pats(st, st.t, 'back', 7, 150);
    // (tap 1 has no tempo yet: liked; the UI sends pats only from tap 2)
    ok(r.ev.filter(e => e.type === 'pat').map(e => e.stage).join() === 'like,tolerate,warn,warn,warn,warn,warn' && !has(r.ev, 'blowUp') && st.tease.warnAt > 0, 'fast on the back: tolerated, a warning from tap 3');
    r = pats(st, r.t + 3000, 'back', 2, 150);
    ok(!has(r.ev, 'blowUp') && !has(r.ev, 'sulk') && st.tease.kind === null && st.tease.warnAt === 0, 'stopped within 1.8 s: nothing, the next run starts fresh');
    // a pause longer than 1.5 s resets the warning even when the UI's n goes on
    r = pats(st, r.t + 3000, 'back', 3, 150);
    const t3 = r.t; r = pats(st, r.t + 1600, 'back', 12, 150, { n0: 3 });
    ok(!has(r.ev, 'blowUp') && st.tease.warnAt === t3 + 1750, 'a pause over 1.5 s: a new warning, no blowUp');
    const l0 = st.needs.love;
    r = pats(st, r.t + 3000, 'back', 20, 150);
    const bi = idx(r.ev, 'blowUp');
    ok(cnt(r.ev, 'blowUp') === 1 && r.ev.slice(0, bi).filter(e => e.type === 'pat').length === 14 && r.ev[bi].why === 'fast' && r.ev[bi].lap === false, 'going on 1.8 s after the warning: blowUp fast at tap 15');
    ok(r.ev[bi + 1] && r.ev[bi + 1].type === 'sulk' && r.ev[bi + 1].until === r.t - 5 * 150 + 3 * MIN && st.tease.kind === 'sulk', 'then a sulk of 3 minutes');
    ok(near(st.needs.love, l0 + 1 - 2, 0.02) && near(heatAt(st, st.t), 2, 0.01), 'blowUp: love −2 (after the liked tap 1), heat +2');
    ok(E.health(st).sulk && !E.health(st).cross && E.health(st).teaseUntil === st.tease.until, 'health: sulk, teaseUntil');
    invariants(st, 'blowUp fast');
    // the tail: irritation even slow and happy
    const tl = tc(5); r = pats(tl, tl.t, 'tail', 10, 500);
    ok(r.ev.find(e => e.type === 'blowUp').why === 'tail' && r.ev.slice(0, idx(r.ev, 'blowUp')).filter(e => e.type === 'pat').map(e => e.stage).join() === 'tolerate,tolerate,warn,warn,warn,warn', 'the tail: warned from tap 3, blowUp tail 1.8 s later');
    invariants(tl, 'tail');
  }

  // asleep (or dozing on the lap): a short run is only tolerated, the 4th tap of a run wakes her hissing (user's wish
  // 2026-11-19), never a blowUp; the nose tap is refused
  {
    const sleeper = k => { const st = tc(k); st.asleep = true; st.sleepAt = st.t; st.wakeAt = st.t + 2 * H; st.needs.energy = 50; return st; };
    const st = sleeper(6);
    const T = JSON.stringify(st.tease);
    const ev = [];
    for (const reg of ['back', 'tail', 'belly', 'tailBase', 'nose']) ev.push(...pats(st, st.t, reg, 3, 120).ev);
    ok(st.asleep && ev.every(e => e.type === 'pat' && e.stage === 'tolerate' && e.sleeping === true) && JSON.stringify(st.tease) === T, 'asleep: runs of 3 fast pats are only tolerated in her sleep, the tease state unchanged');
    ok(E.act(st, 'boop', null, st.t).events.pop().reason === 'asleep', 'boop asleep: refused');
    invariants(st, 'pats asleep');
    for (const reg of ['back', 'belly', 'nose']) {
      const w = sleeper(6), l0 = w.needs.love, r = pats(w, w.t, reg, 4, 120);
      ok(!w.asleep && cnt(r.ev, 'wake', e => e.rude === true && e.early === false) === 1 && cnt(r.ev, 'woken', e => e.lap === false) === 1
        && idx(r.ev, 'wake') < idx(r.ev, 'woken') && r.ev.filter(e => e.type === 'pat').length === 3 && !has(r.ev, 'blowUp')
        && near(w.needs.love, l0 - 2, 0.3) && !w.tease.kind && w.tease.heat === 0 && !w.tease.pay && w.napAt >= r.t + 45 * MIN,
      `asleep: the 4th tap of a run on the ${reg} wakes her hissing (love −2, no sulk, the next nap planned anew)`);
      invariants(w, 'tapped awake');
    }
    const lp = tc(7); E.act(lp, 'lapOn', null, lp.t); lp.lap.doze = true; lp.lap.dozeAt = lp.t;
    const e2 = pats(lp, lp.t, 'back', 3, 120).ev;
    ok(lp.lap && lp.lap.doze && e2.every(e => e.type === 'pat' && e.sleeping), 'dozing on the lap: 3 taps tolerated, she stays dozing');
    ok(E.act(lp, 'boop', null, lp.t).events.pop().reason === 'asleep' && lp.lap, 'boop while she dozes on the lap: refused, the lap stays');
    const e3 = pats(lp, lp.t, 'back', 4, 120).ev;
    ok(!lp.lap && cnt(e3, 'lapLeave', e => e.reason === 'annoyed') === 1 && cnt(e3, 'woken', e => e.lap === true) === 1 && idx(e3, 'lapLeave') < idx(e3, 'woken') && !has(e3, 'blowUp'),
      'dozing on the lap: the 4th tap wakes her, she jumps down hissing');
    invariants(lp, 'pats dozing');
  }

  // at the bowl: the mild blowUp ('eat'), no payback ever
  {
    const st = tc(8), l0 = st.needs.love;
    const r = pats(st, st.t, 'back', 8, 500, { eating: true });
    const ps = r.ev.filter(e => e.type === 'pat'), before = r.ev.slice(0, idx(r.ev, 'blowUp')).filter(e => e.type === 'pat');
    ok(ps.every(e => e.eating === true) && before.map(e => e.stage).join() === 'tolerate,warn,warn,warn,warn' && r.ev.find(e => e.type === 'blowUp').why === 'eat', 'eating: warned from tap 2, blowUp eat 1.8 s later');
    ok(st.tease.kind === 'sulk' && near(st.needs.love, l0 - 1, 0.02) && near(heatAt(st, st.t), 1, 0.01), 'the meal blowUp: love −1, heat +1, a sulk');
    let planned = 0;
    for (let s = 1; s <= 40; s++) { const x = tc(100 + s); pats(x, x.t, 'tail', 8, 500, { eating: true }); if (x.tease.pay) planned++; if (x.tease.kind !== 'sulk') ok(false, `eat ${s}: a sulk`); }
    ok(planned === 0, 'the meal blowUp never plans a payback (40 cats)');
    invariants(st, 'eat');
  }

  // the belly is a trap; the head, chin, ears, paws and nose never blow up
  {
    const st = tc(9), l0 = st.needs.love;
    const r = { ev: E.act(st, 'pat', { region: 'belly', n: 2, ms: 500 }, st.t + 500).events };
    ok(r.ev.map(e => e.type).join() === 'trap' && st.tease.kind === null && near(st.needs.love, l0, 0.01) && near(heatAt(st, st.t), 1, 0.01), 'the belly: a trap (from the run), heat +1, no love, no sulk');
    const lp = tc(10); E.act(lp, 'lapOn', null, lp.t);
    const e2 = E.act(lp, 'pat', { region: 'belly', n: 3, ms: 400 }, lp.t + 500).events;
    ok(has(e2, 'trap') && lp.lap && lp.lap.annoy === 2, 'a trap on the lap: she stays, annoyed +2');
    invariants(st, 'trap'); invariants(lp, 'trap lap');
    for (const mood of ['happy', 'grumpy', 'sad']) for (const reg of ['head', 'chin', 'ears', 'paws', 'nose']) {
      const x = tc(11, mood), ev = pats(x, x.t, reg, 40, 100).ev;
      const ps = ev.filter(e => e.type === 'pat');
      if (has(ev, 'blowUp') || has(ev, 'sulk') || !ps.slice(0, 13).every(e => e.stage === 'tolerate' && e.region === (reg === 'nose' ? 'head' : reg)) || !has(ev, 'loveBite')) ok(false, `${mood} ${reg}: tolerated, never a blowUp, over-patting = a loveBite`);
      else ok(true);
    }
  }

  // her mood: grumpy blows up even when slow, sad tolerates, a sulk irritates
  {
    const g = tc(12, 'grumpy'), r = pats(g, g.t, 'back', 10, 500);
    ok(r.ev.find(e => e.type === 'blowUp').why === 'grumpy', 'grumpy: slow regular pats on the back blow up (grumpy)');
    const s = tc(13, 'sad'), r2 = pats(s, s.t, 'back', 13, 500);
    ok(r2.ev.filter(e => e.type !== 'meow').every(e => e.type === 'pat' && e.stage === 'tolerate') && s.tease.kind === null, 'sad: tolerated');
    const c = tc(14, 'calm'), r3 = pats(c, c.t, 'tailBase', 8, E.patTempo(c));
    ok(has(r3.ev, 'flop'), 'calm: bliss and the flop too');
    const so = tc(15); pats(so, so.t, 'back', 8, 500, { eating: true });   // a sulk from the bowl
    const r4 = pats(so, so.t + 3000, 'back', 10, 500);
    ok(r4.ev.find(e => e.type === 'blowUp').why === 'grumpy' && has(r4.ev, 'sulk', e => e.until === so.tease.until), 'a sulk running: slow pats on the back blow up again (grumpy), the sulk is prolonged');
    invariants(g, 'grumpy'); invariants(s, 'sad'); invariants(so, 'sulk again');
  }

  // making up after a sulk: a stroke along the fur, a scratch, a treat; against the fur keeps the sulk; or it ends by itself
  {
    const sulky = seed => { const x = tc(seed); pats(x, x.t, 'back', 8, 500, { eating: true }); return x; };   // a sulk, no payback
    const st = sulky(16);
    for (const [arg, why] of [[{ region: 'back', along: false, speed: 300 }, 'against'], [{ region: 'back', along: true, speed: 1500 }, 'too fast'], [{ region: 'back', along: 'sideways', speed: 300 }, 'sideways'],
      [{ region: 'back', along: true, speed: 50 }, 'too slow'], [{ region: 'belly', along: true, speed: 300 }, 'the belly']]) {
      const ev = E.act(st, 'stroke', arg, st.t).events;
      ok(!has(ev, 'reconcile') && st.tease.kind === 'sulk', `a stroke ${why}: still sulking`);
    }
    const z = clone(st); z.asleep = true; z.sleepAt = z.t; z.needs.energy = 50;
    ok(!has(E.act(z, 'stroke', { region: 'back', along: true, speed: 300 }, z.t).events, 'reconcile') && z.tease.kind === 'sulk', 'asleep: a stroke does not make it up');
    const b0 = st.bond, ref = clone(st); ref.tease.kind = null; ref.tease.until = 0;
    const ev = E.act(st, 'stroke', { region: 'back', along: true, speed: 300 }, st.t).events;
    E.act(ref, 'stroke', { region: 'back', along: true, speed: 300 }, ref.t);
    const rc = ev.find(e => e.type === 'reconcile');
    ok(rc && rc.by === 'stroke' && rc.bond === true && st.tease.kind === null && st.tease.until === 0 && st.bond === b0 + 1, 'a stroke along the fur: made up, bond +1');
    ok(near(st.needs.love - ref.needs.love, 3, 1e-9) && has(ev, 'found', e => e.id === 'reconcile' && JSON.stringify(e.info) === '{}'), 'reconcile: love +3, Deníček');
    ok(idx(ev, 'reconcile') < idx(ev, 'found', e => e.id === 'reconcile'), 'reconcile before its found');
    ok(!has(E.advance(st, st.t + 5 * MIN).events, 'sulkEnd'), 'no sulkEnd after making up');
    pats(st, st.t, 'back', 8, 500, { eating: true });
    const e2 = E.act(st, 'scratch', { region: 'head', seconds: 1 }, st.t).events.find(e => e.type === 'reconcile');
    ok(e2 && e2.by === 'scratch' && e2.bond === false && st.bond === b0 + 1, 'a scratch makes up too; the bond only once a day');
    pats(st, st.t, 'back', 8, 500, { eating: true });
    const e3 = E.act(st, 'treat', null, st.t).events;
    ok(has(e3, 'treat') && has(e3, 'reconcile', e => e.by === 'treat' && !e.bond) && st.tease.kind === null, 'a treat makes up');
    pats(st, st.t, 'back', 8, 500, { eating: true });
    ok(has(E.act(st, 'treat', 'stick', st.t).events, 'refused') && st.tease.kind === 'sulk', 'no stick in stock: refused, still sulking');
    invariants(st, 'reconcile');
    // it ends by itself, exactly at until
    const se = sulky(17), u = se.tease.until;
    ok(!has(E.advance(se, u - 1).events, 'sulkEnd') && E.health(se).sulk, 'still sulking 1 ms before the end');
    ok(has(E.advance(se, u).events, 'sulkEnd') && !E.health(se).sulk && se.tease.kind === null && se.tease.until === 0, 'sulkEnd exactly at until');
    invariants(se, 'sulk end');
  }

  // a cross: swats (no claws, no heat), ignores, wriggles; she eats a treat and stays cross; it ends after 20 min
  {
    const st = tc(18), r = makeCross(st), t = st.t;
    ok(cnt(r.ev, 'blowUp') === 3 && r.ev.filter(e => e.type === 'sulk' || e.type === 'cross').map(e => e.type).join() === 'sulk,sulk,cross', 'three blowUps: sulk, sulk, cross');
    ok(st.tease.kind === 'cross' && st.tease.until === t + 20 * MIN && st.tease.pay && E.health(st).cross, 'a cross of 20 minutes always plans a payback');
    const h0 = heatAt(st, t), l0 = st.needs.love;
    const one = (a, arg) => E.act(st, a, arg, t).events;
    ok(one('pat', { region: 'back', n: 2, ms: 500 }).map(e => e.type).join() === 'swat' && one('pat', { region: 'tailBase', n: 5, ms: 500 })[0].why === 'pat', 'pats: a swat');
    ok(one('stroke', { region: 'back', along: true, speed: 300 }).map(e => e.type + e.why).join() === 'swatstroke' && one('scratch', { region: 'chin' })[0].why === 'scratch', 'stroke and scratch: a swat');
    const b4 = st.tease.boops.length;
    ok(one('boop', null)[0].why === 'boop' && st.tease.boops.length === b4, 'boop: a swat, not counted');
    ok(near(heatAt(st, t), h0, 1e-6) && near(st.needs.love, l0, 1e-9), 'swats: no heat, no love');
    ok(one('call', null)[0].reason === 'crossCall' && one('play', 'mouse')[0].reason === 'playCross', 'call and play: ignored');
    ok(one('pickUp', null)[0].type === 'wriggle' && !st.held && one('lapOn', null)[0].type === 'wriggle' && !st.lap, 'pickUp and lapOn: wriggle');
    const tr = one('treat', null);
    ok(has(tr, 'treat') && !has(tr, 'reconcile') && st.tease.kind === 'cross', 'a treat: eaten, still cross');
    const z = clone(st); z.asleep = true; z.sleepAt = z.t; z.needs.energy = 50;
    ok(E.act(z, 'stroke', { region: 'back', along: true, speed: 300 }, z.t).events.map(e => e.type).join() === 'purr' && E.act(z, 'pat', { region: 'back', n: 3, ms: 150 }, z.t).events[0].sleeping
      && E.act(z, 'pat', { region: 'back', n: 4, ms: 150 }, z.t).events.map(e => e.type).join() === 'wake,woken', 'asleep while cross: purrs in her sleep, never swats; tapped awake she hisses');
    const ref = clone(st); ref.tease.kind = null; ref.tease.until = 0;
    ok(E.moodValue(ref) - E.moodValue(st) === 20, `mood while cross: −20 (${E.moodValue(st)})`);
    invariants(st, 'cross');
    ok(!has(E.advance(st, st.tease.until - 1).events, 'crossEnd') && has(E.advance(st, t + 20 * MIN).events, 'crossEnd') && st.tease.kind === null, 'crossEnd after 20 minutes');
    const cc = E.act(st, 'call', null, st.t).events;
    ok(has(cc, 'come') || has(cc, 'callSlow') || (has(cc, 'ignore') && cc[cc.length - 1].reason !== 'crossCall'), 'after the cross she comes when called (or a little later)');
    invariants(st, 'cross end');
  }

  // heat cools by 1 per 10 minutes, analytically
  {
    const st = tc(19);
    let r = pats(st, st.t, 'back', 15, 150);
    ok(near(st.tease.heat, 2, 1e-6), 'one blowUp: heat 2');
    const a0 = st.tease.at;
    E.act(st, 'pat', { region: 'head', n: 1 }, a0 + 10 * MIN);
    ok(near(st.tease.heat, 1, 1e-6) && st.tease.at === a0 + 10 * MIN, 'after 10 min a pat brings it up to date: 1');
    r = pats(st, a0 + 25 * MIN, 'back', 15, 150);
    ok(has(r.ev, 'sulk') && !has(r.ev, 'cross') && near(st.tease.heat, 2, 1e-6), 'a blowUp 25 min later: heat 0 + 2, a sulk');
    const c = tc(20); let t = c.t, kinds = [];
    for (let k = 0; k < 3; k++) { const x = pats(c, t, 'back', 15, 150); kinds.push(x.ev.find(e => e.type === 'sulk' || e.type === 'cross').type); t = x.t + 4 * MIN; }
    ok(kinds.join() === 'sulk,sulk,cross', `three blowUps 4 minutes apart: ${kinds.join()} (heat ${c.tease.heat})`);
    const d = tc(21); t = d.t; kinds = [];
    for (let k = 0; k < 3; k++) { const x = pats(d, t, 'back', 15, 150); kinds.push(x.ev.find(e => e.type === 'sulk' || e.type === 'cross').type); t = x.t + 8 * MIN; }
    ok(kinds.join() === 'sulk,sulk,sulk', `three blowUps 8 minutes apart: never cross (${kinds.join()})`);
    invariants(st, 'heat'); invariants(c, 'heat cross');
  }

  // the nose tap
  {
    const st = tc(22), t = st.t;
    let ev = E.act(st, 'boop', null, t).events;
    ok(ev[0].type === 'boop' && !ev[0].swat && has(ev, 'found', e => e.id === 'boop' && JSON.stringify(e.info) === '{}') && st.tease.boops.join() === String(t), 'the first boop: she sneezes, Deníček');
    ev = E.act(st, 'boop', null, t + 10000).events;
    ok(ev.map(e => e.type).join() === 'boop' && st.tease.boops.length === 2 && !st.tease.kind, 'the second: a boop');
    invariants(st, 'two boops');
    ev = E.act(st, 'boop', null, t + 20000).events;
    ok(ev.map(e => e.type).join().startsWith('boop,sulk') && ev[0].swat === true && st.tease.boops.length === 0 && st.tease.kind === 'sulk' && near(heatAt(st, st.t), 1, 0.01), 'the third within 60 s: a swat and a sulk, heat +1');
    ok(E.act(st, 'boop', null, t + 30000).events[0].swat === undefined && st.tease.boops.length === 1, 'the next one counts from zero');
    invariants(st, 'boop swat');
    const sl = tc(23), t2 = sl.t;
    E.act(sl, 'boop', null, t2); E.act(sl, 'boop', null, t2 + 30000);
    ok(!E.act(sl, 'boop', null, t2 + 61000).events[0].swat && sl.tease.boops.length === 2, 'three nose taps over 61 s: no swat');
    E.advance(sl, t2 + 125000);
    ok(sl.tease.boops.length === 0, 'old nose taps are dropped');
    invariants(sl, 'boops dropped');
    const lp = tc(24); E.act(lp, 'lapOn', null, lp.t);
    const t3 = lp.t;
    ok(E.act(lp, 'boop', null, t3).events[0].type === 'boop' && lp.lap, 'a boop on the lap: she stays');
    E.act(lp, 'boop', null, t3 + 1000);
    ev = E.act(lp, 'boop', null, t3 + 2000).events;
    ok(ev.map(e => e.type).slice(0, 3).join() === 'lapLeave,boop,sulk' && ev[0].reason === 'annoyed' && !lp.lap, 'the swat on the lap: lapLeave (annoyed), boop, sulk');
    invariants(lp, 'boop lap');
    // a run of taps on the nose is patting the head
    const pn = tc(25), rn = pats(pn, pn.t, 'nose', 3, 400);
    ok(rn.ev.every(e => e.type === 'pat' && e.region === 'head') && pn.tease.boops.length === 0, 'pats on the nose: the head, not boops');
  }

  // the watering can
  {
    const st = tc(26);
    ok(E.act(st, 'splash', null, st.t).events.pop().reason === 'splashGarden', 'splash in the house: refused');
    const w = tc(27, 'happy', at(2027, 1, 14, 10)); E.act(w, 'goGarden', null, w.t);
    ok(w.yard && E.act(w, 'splash', null, w.t).events.pop().reason === 'splashWinter', 'splash in winter: refused');
    const g = tc(28); E.act(g, 'goGarden', null, g.t);
    const a = clone(g); a.asleep = true; a.sleepAt = a.t; a.needs.energy = 50;
    ok(E.act(a, 'splash', null, a.t).events.pop().reason === 'splashAsleep', 'splash asleep: refused');
    const tr = clone(g); tr.yard.tree = { since: tr.t, calls: 0 };
    ok(E.act(tr, 'splash', null, tr.t).events.pop().reason === 'onTree', 'splash up the tree: refused');
    const o = friend(clone(g)); E.act(o, 'letOut', null, o.t);
    ok(o.out && E.act(o, 'splash', null, o.t).events.pop().reason === 'outside', 'splash while she is out: refused');
    for (const x of [st, w, a, tr, o]) invariants(x, 'splash refused');
    const l0 = g.needs.love, t = g.t, ref = clone(g);
    const ev = E.act(g, 'splash', null, t).events;
    ok(ev.map(e => e.type).slice(0, 2).join() === 'splash,sulk' && has(ev, 'found', e => e.id === 'splash'), 'splash: splash, sulk, Deníček');
    ok(g.wet === t + 30 * MIN && g.tease.splash === g.wet && E.health(g).splashed && E.health(g).wet && near(g.needs.love, l0 - 3, 1e-9) && near(heatAt(g, t), 2, 1e-6), 'wet for 30 min from the can, love −3, heat +2');
    const dry = clone(g); dry.wet = 0; dry.tease.splash = 0; dry.tease.kind = null; dry.tease.until = 0;
    ok(E.moodValue(dry) - E.moodValue(g) === 25, `mood: wet −15 and sulk −10 (${E.moodValue(dry)} → ${E.moodValue(g)})`);
    invariants(g, 'splash');
    E.act(g, 'splash', null, t + 10 * MIN);
    ok(g.wet === t + 40 * MIN && g.tease.splash === g.wet, 'a second splash: wet until max(wet, t + 30 min)');
    E.advance(g, t + 41 * MIN);
    ok(!E.health(g).splashed && !E.health(g).wet && g.tease.splash === 0, 'dry again: no longer from the can');
    invariants(g, 'splash dry');
    // already wetter from the rain: the can does not shorten it
    let rd = null; for (let s = 30; s < 200 && !rd; s++) { const p = E.create(s, T0, 'K'); for (let d = 0; d < 60 && !rd; d++) if (E.weather(T0 + d * D, p) === 'rain') rd = { s, t: T0 + d * D }; }
    const rn = E.create(rd.s, rd.t - H, 'Koxa'); E.advance(rn, rd.t); rn.needs.energy = 90;
    E.act(rn, 'goGarden', null, rd.t);
    const wr = rn.wet;
    ok(wr === rd.t + 120 * MIN && E.act(rn, 'splash', null, rd.t).events.some(e => e.type === 'splash') && rn.wet === wr && rn.tease.splash === 0 && !E.health(rn).splashed, 'wet from the rain: the can keeps the longer wet, not "from the can"');
    invariants(rn, 'splash rain');
    // rain after a splash still soaks her (coat −10, the wet event)
    let pair = null;
    for (let s = 1; s < 300 && !pair; s++) { const p = E.create(s, T0, 'K'); for (let d = 0; d < 80 && !pair; d++) { const x = at(2026, 6, 1 + d, 12); if (E.weather(x, p) !== 'rain' && E.weather(x + D, p) === 'rain') pair = { s, t: at(2026, 6, 1 + d, 23, 40) }; } }
    const pr = E.create(pair.s, pair.t - H, 'Koxa'); E.advance(pr, pair.t); pr.wokeAt = pr.t; pr.needs.energy = 90;
    E.act(pr, 'goGarden', null, pair.t); E.act(pr, 'splash', null, pair.t);
    ok(pr.tease.splash === pair.t + 30 * MIN, 'a splash before midnight');
    const c0 = pr.needs.coat, all = [];
    for (let k = 1; k <= 4; k++) all.push(...E.advance(pr, pair.t + k * 10 * MIN).events);
    ok(has(all, 'wet') && pr.needs.coat <= c0 - 10 && pr.wet > pr.t + 100 * MIN && pr.tease.splash === 0 && !E.health(pr).splashed, `rain after the splash: soaked, coat −10 (${c0} → ${pr.needs.coat})`);
    invariants(pr, 'rain after splash');
  }

  // the long offence (st.off, after an absence over 72 h) is untouched and blocks new sulks and paybacks
  {
    const st = tc(29); st.off = { until: st.t + 20 * H, turned: false };
    const off = JSON.stringify(st.off), l0 = st.needs.love;
    let r = pats(st, st.t, 'back', 15, 150);
    ok(has(r.ev, 'blowUp', e => e.why === 'fast') && !has(r.ev, 'sulk') && !has(r.ev, 'cross') && st.tease.kind === null && st.tease.pay === null && near(st.needs.love, l0 - 2, 0.02) && near(heatAt(st, st.t), 2, 0.01),
      'the long offence: the blowUp and its love and heat, but no sulk and no payback');
    r = pats(st, st.t + 3000, 'back', 12, 500);
    ok(has(r.ev, 'blowUp', e => e.why === 'grumpy'), 'slow pats on the back: grumpy (the long offence)');
    for (let k = 0; k < 3; k++) r = { ev: E.act(st, 'boop', null, st.t + 1000).events };
    ok(r.ev[0].swat === true && !has(r.ev, 'sulk'), 'the third boop: a swat, no sulk');
    E.act(st, 'goGarden', null, st.t);
    const se = E.act(st, 'splash', null, st.t).events;
    ok(has(se, 'splash') && !has(se, 'sulk') && !has(se, 'cross') && st.tease.kind === null && st.wet > st.t, 'the can: wet, no sulk');
    ok(JSON.stringify(st.off) === off, 'st.off never changes');
    invariants(st, 'long offence');
    // an absence over 72 h ends a sulk or cross and drops the payback
    const ab = tc(30); makeCross(ab);
    ok(ab.tease.kind === 'cross' && ab.tease.pay, 'a cross with a payback');
    const ra = E.advance(ab, ab.t + 4 * D).events;
    ok(has(ra, 'offended') && ab.tease.kind === null && ab.tease.until === 0 && ab.tease.pay === null && ab.off, 'away 4 days: no cross, no payback, the long offence instead');
    invariants(ab, 'absence');
  }

  // her payback: only shelf or ambush, once a day, it waits for a watching advance and a free cat, and lapses
  {
    const kinds = { shelf: 0, ambush: 0 };
    let ok1 = 0;
    for (let s = 1; s <= 30; s++) {
      const st = tc(200 + s); makeCross(st);
      const P = clone(st.tease.pay), U = st.tease.until, all = [];
      if (!P || !['shelf', 'ambush'].includes(P.kind) || P.at < U + 5 * MIN || P.at > U + 25 * MIN) { ok(false, `payback ${s}: planned 5–25 min after the cross (${JSON.stringify(P)})`); continue; }
      let when = 0;
      for (let k = 1; k <= 18; k++) { const e = E.advance(st, st.t + 10 * MIN).events; if (has(e, 'payback') && !when) when = st.t; all.push(...e); }
      const pb = all.filter(e => e.type === 'payback');
      if (pb.length === 1 && pb[0].kind === P.kind && when >= P.at && when < P.at + 10 * MIN && st.tease.pay === null && st.tease.payDay === dk(when) && st.diary.payback) { ok1++; kinds[P.kind]++; }
      else ok(false, `payback ${s}: ${JSON.stringify(pb)} at ${when} planned ${JSON.stringify(P)}`);
      invariants(st, `payback ${s}`);
    }
    ok(ok1 === 30 && kinds.shelf > 3 && kinds.ambush > 3, `a cross: one payback when due (${JSON.stringify(kinds)})`);
    // the Deníček text
    const dt = tc(231); makeCross(dt); for (let k = 0; k < 18; k++) E.advance(dt, dt.t + 10 * MIN);
    ok(E.diary(dt).find(e => e.id === 'payback').found && JSON.stringify(E.diary(dt).find(e => e.id === 'payback').info) === '{}', 'Deníček: payback');
    // a sulk plans one with chance 0.5
    let planned = 0;
    for (let s = 1; s <= 200; s++) { const x = tc(300 + s); pats(x, x.t + s * 1000, 'back', 15, 150); if (x.tease.pay) planned++; }
    ok(planned > 70 && planned < 130, `a sulk plans a payback about half the time (${planned}/200)`);
    // once a day: after a payback no new one is planned that day; the next day again
    const st = tc(232); makeCross(st);
    for (let k = 0; k < 18; k++) E.advance(st, st.t + 10 * MIN);
    ok(st.diary.payback && st.tease.payDay > 0, 'a payback today');
    if (st.asleep) { st.asleep = false; st.wokeAt = st.t; }   // she may nap meanwhile (2026-11-17)
    makeCross(st);
    ok(st.tease.kind === 'cross' && st.tease.pay === null, 'another cross the same day: no payback planned');
    let more = 0; for (let k = 0; k < 18; k++) more += cnt(E.advance(st, st.t + 10 * MIN).events, 'payback');
    ok(more === 0, 'no second payback that day');
    const nd = clone(st); E.advance(nd, at(2026, 6, 11, 10)); nd.needs.energy = 90;
    if (nd.asleep) { nd.asleep = false; nd.wokeAt = nd.t; }
    makeCross(nd);
    ok(nd.tease.pay !== null, 'the next day: planned again');
    invariants(st, 'payback once a day'); invariants(nd, 'payback next day');
    // the garden: always the ambush (no kitchen counter there)
    let amb = 0, gs = 0;
    for (let s = 1; s <= 10; s++) {
      const g = tc(400 + s); E.act(g, 'goGarden', null, g.t);
      for (let k = 0; k < 3; k++) E.act(g, 'splash', null, g.t + 2000);
      if (g.tease.kind !== 'cross' || !g.tease.pay) { ok(false, `garden ${s}: three splashes make a cross`); continue; }
      const all = []; for (let k = 0; k < 18; k++) all.push(...E.advance(g, g.t + 10 * MIN).events);
      const pb = all.filter(e => e.type === 'payback');
      if (pb.length) { gs++; if (pb.every(e => e.kind === 'ambush')) amb++; }
      invariants(g, `garden payback ${s}`);
    }
    ok(gs >= 7 && amb === gs, `in the garden it is always the ambush (${amb}/${gs})`);
    // it waits: not while the advance is not watching (a jump over an hour), then at the next watching one
    const wa = tc(233); makeCross(wa);
    const P = wa.tease.pay, t0 = wa.t;
    ok(!has(E.advance(wa, t0 + 61 * MIN).events, 'payback') && wa.tease.pay && wa.tease.pay.at === P.at, 'a jump over an hour: it waits');
    ok(has(E.advance(wa, t0 + 71 * MIN).events, 'payback'), 'the next watching advance: the payback');
    // it waits while she sleeps, comes when she is awake again
    const sl = tc(234); makeCross(sl);
    const P2 = clone(sl.tease.pay), ev2 = [];
    E.advance(sl, sl.tease.until); sl.asleep = true; sl.sleepAt = sl.t; sl.needs.energy = 30;
    while (sl.t < P2.at + 20 * MIN) ev2.push(...E.advance(sl, sl.t + 10 * MIN).events);
    ok(!has(ev2, 'payback') && sl.asleep && sl.tease.pay, 'asleep when it is due: it waits');
    sl.asleep = false; sl.wokeAt = sl.t; sl.needs.energy = 90;
    ok(has(E.advance(sl, sl.t + 10 * MIN).events, 'payback'), 'awake again: the payback');
    invariants(sl, 'payback waits');
    // and it lapses after 120 min
    const lp = tc(235); makeCross(lp);
    const P3 = clone(lp.tease.pay);
    ok(!has(E.advance(lp, P3.at + 121 * MIN).events, 'payback') && lp.tease.pay === null && !lp.diary.payback, 'not seen within 120 min: it lapses silently');
    let late = 0; for (let k = 0; k < 6; k++) late += cnt(E.advance(lp, lp.t + 10 * MIN).events, 'payback');
    ok(late === 0, 'and never comes later');
    invariants(lp, 'payback lapses');
  }

  // the step length never matters: 10-minute and 10-second advances give the same tease, off and paybacks
  {
    for (const s of [500, 501, 502, 503]) {
      const st = tc(s);
      pats(st, st.t, 'tailBase', 4, 500, { cv: 0.5 });   // the love window
      E.act(st, 'boop', null, st.t + 1000); E.act(st, 'boop', null, st.t + 1000);   // two nose taps
      if (s % 2) makeCross(st); else pats(st, st.t + 2000, 'back', 15, 150);       // a cross, or a sulk
      const A = clone(st), B = clone(st), t0 = st.t, pa = [], pb = [];
      for (let t = t0 + 10 * MIN; t <= t0 + 3 * H; t += 10 * MIN) pa.push(...E.advance(A, t).events.filter(e => /^(payback|sulkEnd|crossEnd)$/.test(e.type)).map(e => e.type + (e.kind || '')));
      for (let t = t0 + 10000; t <= t0 + 3 * H; t += 10000) pb.push(...E.advance(B, t).events.filter(e => /^(payback|sulkEnd|crossEnd)$/.test(e.type)).map(e => e.type + (e.kind || '')));
      ok(JSON.stringify([A.tease, A.off]) === JSON.stringify([B.tease, B.off]) && pa.join() === pb.join() && pa.length > 0,
        `seed ${s}: the same tease after 18 × 10 min and 1080 × 10 s (${pa.join()})`);
      invariants(A, 'steps A'); invariants(B, 'steps B');
    }
  }

  // the clock moved back: every moment moves with it, the days are clamped
  {
    const st = tc(36); E.act(st, 'goGarden', null, st.t);
    pats(st, st.t, 'tailBase', 8, E.patTempo(st));                        // bondDay, the love window
    E.act(st, 'boop', null, st.t + 1000); E.act(st, 'boop', null, st.t + 1000);   // two nose taps
    pats(st, st.t + 3000, 'tail', 3, 300);                                       // a warning
    for (let k = 0; k < 3; k++) E.act(st, 'splash', null, st.t + 2000);           // a cross, wet from the can, a payback planned
    st.tease.warnAt = st.tease.at - 500;                                         // (the splash ended the run: a warning by hand)
    st.tease.payDay = Math.floor(st.tease.bondDay / 100) * 100 + 1;              // a payback on the 1st of the month
    E.repair(st); invariants(st, 'before the clock moves back');
    const b = clone(st), d = -11 * H;
    ok(b.tease.kind === 'cross' && b.tease.pay && b.tease.splash && b.tease.gainAt && b.tease.warnAt && b.tease.boops.length === 2 && b.tease.bondDay > b.tease.payDay, 'every field set');
    ok(E.advance(st, st.t + d).events.length === 0, 'no events');
    const T = st.tease, B = b.tease;
    ok(T.until === B.until + d && T.at === B.at + d && T.warnAt === B.warnAt + d && T.gainAt === B.gainAt + d && T.splash === B.splash + d && st.wet === T.splash &&
      T.boops.join() === B.boops.map(x => x + d).join() && T.pay.at === B.pay.at + d && T.pay.kind === B.pay.kind && T.heat === B.heat && T.gain === B.gain, 'until, at, warnAt, gainAt, splash, boops, pay.at move; heat and gain stay');
    const today = dk(st.t);
    ok(T.bondDay === today && today < B.bondDay && T.payDay === B.payDay, `bondDay clamped to the new today (${B.bondDay} → ${T.bondDay}), an older payDay kept`);
    invariants(st, 'clock moved back');
    ok(E.health(st).cross && E.health(st).splashed && E.health(st).teaseUntil === T.until, 'still cross and wet from the can');
  }

  // repair: garbage in tease gives the canonical default or the valid parts; older saves get the default
  {
    const base = tc(37), t = base.t;
    base.wet = t + 20 * MIN;
    const G = [
      [null, FRESH], ['x', FRESH], [[1, 2], FRESH], [{}, FRESH], [{ kind: 'plague', until: t + MIN }, FRESH],
      [{ kind: 'sulk', until: t + 10 * MIN }, FRESH], [{ kind: 'sulk', until: t }, FRESH], [{ kind: 'cross', until: t + 21 * MIN }, FRESH],
      [{ heat: 7, at: 0 }, FRESH], [{ heat: 99, at: t - MIN, warnAt: t }, null], [{ boops: [t + 1, t - 70000, 'x', t - 5000, t - 3000, t - 1000] }, null],
      [{ gain: 50, gainAt: t - MIN }, null], [{ gain: 5, gainAt: t - 11 * MIN }, FRESH], [{ pay: { kind: 'tray', at: t } }, FRESH],
      [{ pay: { kind: 'shelf', at: t + 50 * MIN } }, FRESH], [{ pay: { kind: 'shelf', at: t - 121 * MIN } }, FRESH], [{ payDay: 20991231, bondDay: 'x' }, FRESH],
      [{ splash: t + 10 * MIN }, FRESH], [{ extra: 1, kind: null }, FRESH],
    ];
    for (const [g, want] of G) {
      const s = clone(base); s.tease = g; E.repair(s);
      invariants(s, `repair tease ${JSON.stringify(g)}`);
      if (want) ok(JSON.stringify(s.tease) === want, `repair tease ${JSON.stringify(g)}: the default`);
    }
    const s1 = clone(base); s1.tease = { heat: 99, at: t - MIN, warnAt: t, boops: [t + 1, t - 70000, 'x', t - 5000, t - 3000, t - 1000], gain: 50, gainAt: t - MIN, kind: 'cross', until: t + 20 * MIN,
      pay: { kind: 'ambush', at: t + 45 * MIN, x: 1 }, payDay: 20260101, bondDay: 20260610, splash: t + 20 * MIN };
    E.repair(s1);
    ok(JSON.stringify(s1.tease) === JSON.stringify({ kind: 'cross', until: t + 20 * MIN, heat: 10, at: t - MIN, warnAt: 0, boops: [t - 3000, t - 1000], gain: 12, gainAt: t - MIN, pay: { kind: 'ambush', at: t + 45 * MIN }, payDay: 20260101, bondDay: 20260610, splash: t + 20 * MIN }),
      `repair keeps the valid parts in the canonical order (${JSON.stringify(s1.tease)})`);
    const lo = clone(s1); lo.off = { until: t + 5 * H, turned: false }; E.repair(lo);
    ok(lo.tease.kind === null && lo.tease.until === 0 && lo.tease.pay === null && lo.off.until === t + 5 * H, 'during the long offence repair drops the sulk/cross and the payback, st.off stays');
    const old = clone(base); delete old.tease; E.repair(old);
    ok(JSON.stringify(old.tease) === FRESH && Object.keys(old).pop() === 'tease', 'an older save without tease: the default');
    invariants(old, 'old save'); E.act(old, 'pat', { region: 'tailBase', n: 3, ms: 500 }, old.t + 1000); invariants(old, 'old save patted');
  }

  // mood and the launcher's forecast during a sulk
  {
    const st = tc(38); pats(st, st.t, 'back', 8, 500, { eating: true });
    const ref = clone(st); ref.tease.kind = null; ref.tease.until = 0;
    ok(E.moodValue(ref) - E.moodValue(st) === 10, 'a sulk: mood −10');
    const fa = clone(st), fb = clone(ref);   // the launcher moves a copy on (the 'ahead' forecast)
    E.advance(fa, st.tease.until + MIN); E.advance(fb, st.tease.until + MIN);
    ok(E.moodValue(fa) === E.moodValue(fb) && !E.health(fa).sulk, 'moved on past the end: the mood as without the sulk');
    const hm = E.health(st);
    ok(hm.sulk === true && hm.cross === false && hm.splashed === false && hm.teaseUntil === st.tease.until && E.health(ref).teaseUntil === 0, 'health: sulk, cross, splashed, teaseUntil');
  }

  // the lap: patting and a nose tap keep her there; a blowUp or loveBite ends it first
  {
    const st = tc(39); E.act(st, 'lapOn', null, st.t);
    const t = st.t;
    let ev = E.act(st, 'pat', { region: 'back', n: 2, ms: 500, cv: 0.5 }, t + 1000).events;
    ok(ev.map(e => e.type).join() === 'pat' && ev[0].stage === 'like' && st.lap && st.lap.pet === t + 1000, 'a pat on the lap: like, she stays, it counts as stroking');
    ev = E.act(st, 'boop', null, t + 2000).events;
    ok(st.lap && ev[0].type === 'boop', 'a boop on the lap: she stays');
    const r = pats(st, t + 5000, 'back', 15, 150);
    const li = idx(r.ev, 'lapLeave');
    ok(li >= 0 && r.ev[li].reason === 'annoyed' && r.ev[li + 1].type === 'blowUp' && r.ev[li + 1].lap === true && r.ev[li + 2].type === 'sulk' && !st.lap, 'a blowUp on the lap: lapLeave (annoyed), blowUp { lap }, sulk');
    invariants(st, 'lap blowUp');
    const lb = tc(40); E.act(lb, 'lapOn', null, lb.t);
    const r2 = pats(lb, lb.t, 'head', 25, 300);
    const bi = idx(r2.ev, 'loveBite');
    ok(bi > 0 && r2.ev[bi - 1].type === 'lapLeave' && r2.ev[bi].lap === true && !lb.lap && !has(r2.ev, 'sulk'), 'a loveBite on the lap: lapLeave, loveBite { lap }, no sulk');
    const sp = tc(41); E.act(sp, 'goGarden', null, sp.t); E.act(sp, 'lapOn', null, sp.t);
    const e3 = E.act(sp, 'splash', null, sp.t + 1000).events;
    ok(e3[0].type === 'lapOff' && has(e3, 'splash') && !sp.lap, 'the can is not a lap action: the player stands up first');
    invariants(lb, 'lap loveBite'); invariants(sp, 'lap splash');
  }

  // with a visitor: while she sulks no joint act goes on and no jealousy starts
  {
    const st = tc(42); E.act(st, 'goGarden', null, st.t); st.lvl = 1; st.bond = L1;
    st.visitors.sedivka = { friend: 5, pal: 3.5, met: st.t, visits: 3, fed: 0 };
    st.visit = { id: 'sedivka', since: st.t, until: st.t + 2 * H, gain: 0, palGain: 0, greeted: true, act: { kind: 'snuggle', since: st.t, with: 'koxa' } };
    E.repair(st);
    ok(st.visit && st.visit.act.with === 'koxa', 'snuggling with Šedivka');
    E.act(st, 'splash', null, st.t + 1000);
    E.advance(st, st.t + 10000);
    ok(st.visit && st.visit.act.with === null, 'a sulk: the joint act ends at the next step');
    let jl = 0;
    for (let k = 0; k < 40; k++) jl += cnt(E.act(st, 'strokeVisitor', { id: 'sedivka', region: 'back', along: true, speed: 300 }, st.t + 1000).events, 'jealous');
    ok(st.tease.kind === 'sulk' && jl === 0, 'no jealousy while she sulks');
    invariants(st, 'visitor sulk');
  }
}

/* ---------- Real weather (SPEC §12f): st.wx from Open-Meteo, the seeded weather outside it ---------- */
section('Real weather');
{
  // a series: w = chars, temps = a number (every hour) or an array
  const mkWx = (h0, w, temps, city = 'praha') => ({ city, at: h0 + 50 * H, h0, w, t: Array.from(w, (_, i) => Array.isArray(temps) ? temps[i] : temps) });
  const rep = (c, n) => c.repeat(n);
  const isStorm = e => (e.type === 'scared' || e.type === 'curious') && e.what === 'storm';

  // WMO codes → chars, every edge
  const wmo = { c: [0, 1], o: [2, 3, -1, 4, 44, 46, 47, 49, 50, 68, 70, 78, 79, 83, 84, 87, 90, 94, 100, 1000], f: [45, 48],
    r: [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82], s: [71, 73, 75, 77, 85, 86], x: [95, 96, 99, 97, 98] };
  let wmoBad = '';
  for (const ch of Object.keys(wmo)) for (const code of wmo[ch]) if (E.wmoChar(code) !== ch) wmoBad += ` ${code}→${E.wmoChar(code)}`;
  ok(!wmoBad, 'WMO mapping: 0–1 c, 2–3 o, 45/48 f, 51–67 and 80–82 r, 71–77 and 85–86 s, 95–99 x, else o' + wmoBad);

  // wxParse: the real sample (Prague, 72 hours) with temperatures added, and broken inputs
  const T0 = 1794783600;   // 2026-11-15 00:00 CET
  const codes = [3, 3, 3, 3, 61, 61, 61, 3, 3, 3, 3, 3, 2, 3, 3, 3, 3, 3, 80, 1, 0, 3, 3, 61, 61, 61, 61, 61, 61, 61, 61, 61, 3, 3, 3, 61, 61, 61, 61, 61, 61, 61, 61, 80, 80, 2, 3, 3, 3, 3, 3, 3, 61, 80, 3, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 1, 2, 2];
  const om = (n = codes.length, f) => {
    const j = { latitude: 50.08, hourly: { time: [], weather_code: [], temperature_2m: [] } };
    for (let i = 0; i < n; i++) { j.hourly.time.push(T0 + i * 3600); j.hourly.weather_code.push(codes[i % codes.length]); j.hourly.temperature_2m.push(Math.round((4.3 - 3 * Math.sin(i / 4)) * 10) / 10); }
    if (f) f(j.hourly);
    return j;
  };
  const fetched = T0 * 1000 + 49 * H;
  const g = E.wxParse(om(), 'praha', fetched);
  ok(g && E.wxValid(g) && g.city === 'praha' && g.at === fetched && g.h0 === T0 * 1000 && g.w.length === 72 && g.t.length === 72 &&
    g.w.slice(0, 8) === 'oooorrro' && g.w[18] === 'r' && g.w[19] === 'c' && g.w[12] === 'o' && g.t.every(Number.isInteger) && Object.keys(g).join() === 'city,at,h0,w,t',
    'wxParse: the Open-Meteo sample → a valid st.wx ' + (g && g.w.slice(0, 24)));
  ok(g && g.t[0] === 4 && g.t.includes(1) && g.t.every(v => !Object.is(v, -0)), 'wxParse: temperatures rounded to whole °C (no −0)');
  const one = E.wxParse(om(1), 'brno', fetched), max = E.wxParse(om(144), 'brno', fetched);
  ok(one && one.w.length === 1 && max && max.w.length === 144, '1 and 144 hours are fine');
  const gap1 = E.wxParse(om(72, h => { h.weather_code[10] = null; h.temperature_2m[0] = null; h.temperature_2m[71] = null; }), 'praha', fetched);
  ok(gap1 && gap1.w[10] === E.wmoChar(codes[9]) && gap1.t[0] === g.t[1] && gap1.t[71] === g.t[70], 'a null hour takes its neighbour');
  const bad = {
    'no json': null, 'a string': 'x', 'no hourly': { latitude: 1 }, 'hourly not an object': { hourly: 5 },
    'no temperatures': om(72, h => { delete h.temperature_2m; }), 'codes shorter': om(72, h => h.weather_code.pop()),
    'temps longer': om(72, h => h.temperature_2m.push(3)), 'empty': om(0), '145 hours': om(145),
    'a gap in time': om(72, h => { for (let i = 30; i < 72; i++) h.time[i] += 3600; }), 'time backwards': om(72, h => h.time.reverse()),
    'time not whole seconds': om(72, h => { h.time = h.time.map(v => v + 0.5); }), 'time as strings': om(72, h => { h.time = h.time.map(String); }),
    'NaN temperature': om(72, h => { h.temperature_2m[5] = NaN; }), 'Infinity temperature': om(72, h => { h.temperature_2m[5] = Infinity; }),
    'string temperature': om(72, h => { h.temperature_2m[5] = '4'; }), 'string code': om(72, h => { h.weather_code[5] = '3'; }),
    'float code': om(72, h => { h.weather_code[5] = 3.5; }), 'temperature 999': om(72, h => { h.temperature_2m[5] = 999; }),
    'too many nulls': om(72, h => { for (let i = 0; i < 20; i++) h.weather_code[i * 3] = null; }), 'all null': om(4, h => { h.temperature_2m.fill(null); }),
    'one null hour of one': om(1, h => { h.weather_code[0] = null; }), 'time before 2000': om(3, h => { h.time = [0, 3600, 7200]; }),
  };
  let parsedBad = '';
  for (const k of Object.keys(bad)) { let r; try { r = E.wxParse(bad[k], 'praha', fetched); } catch (e) { r = 'threw ' + e.message; } if (r !== null) parsedBad += ' ' + k; }
  ok(!parsedBad, 'wxParse: broken inputs give null' + parsedBad);
  ok(E.wxParse(om(), '', fetched) === null && E.wxParse(om(), 7, fetched) === null && E.wxParse(om(), 'praha', NaN) === null && E.wxParse(om(), 'praha') === null, 'wxParse: a bad city or fetch time gives null');
  // wxValid
  const vBad = [null, [], 5, Object.assign({}, g, { w: g.w.slice(0, 71) + 'z' }), Object.assign({}, g, { t: g.t.slice(1) }), Object.assign({}, g, { t: g.t.map((v, i) => i ? v : 1.5) }),
    Object.assign({}, g, { h0: g.h0 + 0.5 }), Object.assign({}, g, { city: '' }), Object.assign({}, g, { at: 'now' }), Object.assign({}, g, { w: '', t: [] }),
    mkWx(g.h0, rep('c', 145), 3), Object.assign({}, g, { t: g.t.map(() => 200) }), Object.assign({}, g, { w: 5 })];
  ok(E.wxValid(g) && vBad.every(v => !E.wxValid(v)), 'wxValid: good and broken series');

  // weather() and sky() inside the series, before and after it, and with no or a broken st.wx
  const day = at(2026, 11, 20), st = E.create(42, day - D, 'Koxa');
  const plain = clone(st);
  st.wx = mkWx(day, rep('c', 6) + 'ofrsx' + rep('c', 13), [5, 5, 5, 5, 5, 5, 4, 3, 2, 1, -3, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const wIn = [6, 7, 8, 9, 10].map(h => E.weather(day + h * H + 30 * MIN, st)).join();
  const sIn = [6, 7, 8, 9, 10].map(h => E.sky(day + h * H + 59 * MIN, st).w).join();
  ok(wIn === 'cloudy,cloudy,rain,snow,rain' && sIn === 'cloudy,fog,rain,snow,storm', `weather/sky follow the hours: ${wIn} / ${sIn}`);
  const s10 = E.sky(day + 10 * H, st);
  ok(s10.temp === -3 && s10.real === true && E.sky(day, st).w === 'clear' && E.sky(day + 24 * H - 1, st).temp === 12, 'sky: the hour\'s temperature, real');
  let outside = true;
  for (const t of [day - 1, day - 5 * H, day + 24 * H, day + 30 * H, day + 3 * D]) {
    const a = E.sky(t, st), b = E.sky(t, plain);
    if (E.weather(t, st) !== E.weather(t, plain) || a.real || a.temp !== null || a.w !== b.w) outside = false;
  }
  ok(outside, 'before h0 and after the last hour: the seeded weather, temp null, real false');
  let brokenOk = true;
  for (const wx of [undefined, null, 5, 'x', [], {}, { h0: day, w: 'zzzz', t: [1, 1, 1, 1] }, { h0: 'a', w: 'cccc' }, { h0: day, w: 5 }, { h0: day, w: 'rrrr', t: 'x' }]) {
    const c = clone(plain); c.wx = wx;
    try {
      const t = day + 2 * H + 1, x = E.sky(t, c);
      if (wx && wx.w === 'rrrr') { if (!(E.weather(t, c) === 'rain' && x.real && x.temp === null)) brokenOk = false; }   // the chars still count, no temp
      else if (E.weather(t, c) !== E.weather(t, plain) || x.real || x.temp !== null) brokenOk = false;
      E.advance(c, t + 3 * H);
    } catch (e) { brokenOk = false; console.log('    ' + e.stack); }
  }
  ok(brokenOk, 'no or a broken st.wx: seeded weather, never a crash');
  ok(E.sky(NaN, st).w === 'clear' && E.sky(day, null).real === false && E.sky(day, undefined).temp === null, 'sky without a cat or with a bad time');

  // a seeded storm day: sky says 'storm' around its thunder, never on a day without one; with real data the storm hours scare
  const st7 = E.create(7, at(2026, 5, 1), 'Koxa');
  const stormSky = d0 => { let n = 0; for (let t = d0; t < d0 + D; t += 10 * MIN) if (E.sky(t, st7).w === 'storm') n++; return n; };
  let stormDay = null, skyAgrees = true, stormDays = 0;
  for (let d = 0; d < 120; d++) {
    const s = E.create(7, at(2026, 5, 1 + d, 13), 'Koxa'), d0 = at(2026, 5, 1 + d);
    const scare = E.advance(s, at(2026, 5, 1 + d, 21)).events.some(isStorm), n = stormSky(d0);
    if (scare) { stormDays++; if (!stormDay) stormDay = d0; }
    if (scare ? n !== 9 : n !== 0) skyAgrees = false;
  }
  ok(stormDay && skyAgrees && stormSky(at(2026, 11, 2)) === 0, `sky: 'storm' for 1.5 h around the thunder on every seeded storm day (${stormDays} days), never on others`);
  // real data over the storm day, all clear: no thunder (stormDay ignored while covered)
  const quiet = E.create(7, stormDay + 13 * H, 'Koxa'); quiet.wx = mkWx(stormDay, rep('c', 24), 22);
  ok(!E.advance(quiet, stormDay + 21 * H).events.some(isStorm) && E.weather(stormDay + 15 * H, quiet) === 'clear', 'real data covering a seeded storm day: no seeded thunder');
  // real storm hours in November (never a seeded storm month): one thunder per run of storm hours, in its first 40 min
  const nov = at(2026, 11, 18), ns = E.create(7, nov + 8 * H, 'Koxa');
  ns.wx = mkWx(nov, rep('c', 14) + 'xxx' + rep('o', 3) + 'x' + rep('c', 3), 12);
  const thunders = [];
  for (let t = nov + 8 * H + 10 * MIN; t <= nov + 24 * H; t += 10 * MIN) for (const e of E.advance(ns, t).events) if (isStorm(e)) thunders.push((t - nov) / H);
  ok(thunders.length === 2 && thunders[0] > 14 && thunders[0] <= 14 + 50 / 60 && thunders[1] > 20 && thunders[1] <= 20 + 50 / 60, `real storm hours: thunder at the start of each run (${thunders.map(x => x.toFixed(2)).join(', ')} h)`);
  const ns2 = E.create(7, nov + 8 * H, 'Koxa'); ns2.wx = clone(ns.wx);
  ok(E.advance(ns2, nov + 23 * H).events.filter(isStorm).length === 2, 'the same thunders in one long advance');
  // the storm sends her in from the garden, as the seeded one
  const ng = gardenCat(7, nov + 14 * H); ng.wx = clone(ns.wx); E.act(ng, 'goGarden', null, ng.t);
  let inside = false; for (let t = ng.t + 5 * MIN; t <= nov + 15 * H; t += 5 * MIN) if (E.advance(ng, t).events.some(e => e.type === 'house')) inside = true;
  ok(inside && !ng.yard, 'a real storm: she goes in from the garden');

  // beds: rain in one daytime hour of a real day waters them; a real dry day does not, whatever the seeded day says
  const sp = at(2026, 6, 1, 9);
  let rainSeed = null, rainDay = null;
  for (let s = 1; s < 100 && !rainSeed; s++) { const p = E.create(s, sp, 'K'); for (let d = 0; d < 20; d++) if (E.weather(sp + d * D, p) === 'rain') { rainSeed = s; rainDay = at(2026, 6, 1 + d); break; } }
  const bedCat = (wx) => { const b = E.create(rainSeed, rainDay + 9 * H, 'K'); b.pamlsky = 500; E.act(b, 'sow', { bed: 0, crop: 'carrot' }, b.t); if (wx) b.wx = wx; E.advance(b, rainDay + D + 2 * H); return b.beds[0].days; };
  ok(bedCat(mkWx(rainDay, rep('c', 24), 18)) === 0 && bedCat(mkWx(rainDay, rep('c', 15) + 'r' + rep('c', 8), 18)) === 1 && bedCat(mkWx(rainDay, rep('c', 15) + 'x' + rep('c', 8), 18)) === 1 &&
    bedCat(mkWx(rainDay, rep('c', 22) + 'rr', 18)) === 0 && bedCat(undefined) === 1, 'beds: real rain in an hour 6–20 waters them; a real dry day does not (the seeded day said rain)');

  // frost: alone in the garden she comes in after 30 min at most; no nap in the garden
  const jan = at(2027, 1, 12, 11);
  const frostCat = (temps, seed = 4) => {
    const c = gardenCat(seed, jan); c.wx = mkWx(at(2027, 1, 12), rep('c', 24), temps);
    E.act(c, 'goGarden', null, jan);
    const ev = E.advance(c, jan + H).events.concat([]);
    for (let t = jan + H + 10 * MIN; t <= jan + 5 * H && !ev.some(e => e.type === 'back'); t += 10 * MIN) for (const e of E.advance(c, t).events) ev.push(e);
    return { out: ev.find(e => e.type === 'out' && e.garden), back: ev.find(e => e.type === 'back') };
  };
  let frostOk = true, mildOk = true, mins = [];
  for (let s = 1; s <= 12; s++) {
    const f = frostCat(-5, s), m = frostCat(-1, s);
    if (!(f.out && f.out.until - jan === 30 * MIN && f.back && f.back.cold === true && f.back.minutes <= 40)) frostOk = false;
    if (f.back) mins.push(f.back.minutes);
    if (!(m.out && m.out.until - jan >= 60 * MIN && (!m.back || (!m.back.cold && m.back.minutes >= 60)))) mildOk = false;
  }
  ok(frostOk, `−5 °C: alone in the garden for 30 min, then back { cold: true } (${mins.join(', ')} min)`);
  ok(mildOk, '−1 °C: no frost, the usual 1–3 h');
  // frost that begins while she is out there alone: she comes in at its first step
  const late = gardenCat(4, jan); late.wx = mkWx(at(2027, 1, 12), rep('c', 24), Array.from({ length: 24 }, (_, h) => h < 13 ? 2 : -4));
  E.act(late, 'goGarden', null, jan);
  let lb = E.advance(late, jan + 40 * MIN).events.find(e => e.type === 'back'); let lt = late.t;
  if (late.out) late.out.until = late.out.since + 3 * H;   // a long time alone was drawn
  for (let t = jan + 50 * MIN; !lb && t <= jan + 4 * H; t += 10 * MIN) { lb = E.advance(late, t).events.find(e => e.type === 'back'); lt = t; }
  ok(lb && lb.cold && lt <= at(2027, 1, 12, 13, 10), `frost from 13:00: back { cold } at ${new Date(lt).toTimeString().slice(0, 5)}`);
  // no nap in the garden in a frost; at 5 °C a tired cat naps there
  const napIn = temps => {
    const c = gardenCat(9, jan); c.wx = mkWx(at(2027, 1, 12), rep('c', 24), temps); E.act(c, 'goGarden', null, jan);
    c.needs.energy = 20; c.napAt = jan;
    let slept = false;
    for (let t = jan + 10 * MIN; t <= jan + 2 * H; t += 10 * MIN) { E.advance(c, t); if (c.asleep && c.yard) slept = true; if (!c.yard) break; }
    return slept;
  };
  ok(!napIn(-6) && napIn(5), 'a real frost: no nap in the garden (at 5 °C she naps there)');

  // heat: thirst ×1.3, never the sun patch or the sill
  const hot = at(2026, 7, 15, 10);
  const thirst = temps => { const c = E.create(21, hot, 'Koxa'); c.dish = 0; c.needs.water = 95; c.wx = mkWx(at(2026, 7, 15), rep('c', 24), temps); E.advance(c, hot + 2 * H); return 95 - c.needs.water; };
  const dw30 = thirst(30), dw20 = thirst(20), dw28 = thirst(28), dw27 = thirst(27);
  ok(Math.abs(dw30 / dw20 - 1.3) < 0.01 && Math.abs(dw28 / dw20 - 1.3) < 0.01 && Math.abs(dw27 - dw20) < 1e-6, `heat: water falls ×1.3 from 28 °C (${dw20.toFixed(2)} → ${dw30.toFixed(2)} in 2 h)`);
  const napPlace = (temps, sill) => {
    const c = E.create(23, hot - H, 'Koxa'); delete c.owned.box; delete c.furniture.box; if (sill) c.owned.sillCushion = true;
    c.wx = mkWx(at(2026, 7, 15), rep('c', 24), temps);
    for (let t = hot; t <= hot + 10 * H; t += 30 * MIN) { const e = E.advance(c, t).events.find(x => x.type === 'sleep' && x.nap); if (e) return e.place; }
    return null;
  };
  const places = [napPlace(22, false), napPlace(22, true), napPlace(31, false), napPlace(31, true)].join();
  ok(places === 'sun,sill,bed,bed', `nap place on a clear summer day: 22 °C sun / sill, 31 °C bed / bed (${places})`);

  // a series that does not cover the time changes nothing (only the key itself)
  const far = E.create(31, at(2026, 8, 3, 7), 'Koxa'), far2 = clone(far);
  far2.wx = mkWx(at(2025, 8, 3), rep('x', 144), 35);
  E.advance(far, at(2026, 8, 5, 19)); E.advance(far2, at(2026, 8, 5, 19));
  const fx = clone(far2); delete fx.wx;
  ok(JSON.stringify(fx) === JSON.stringify(far), 'a series outside the time: exactly the seeded behaviour');

  // the launcher's forecast: probes = separate advances, with real weather (storms, frost, heat, rain)
  {
    const times = t0 => { const a = []; for (let h = 1.5; h <= 48; h += h < 12 ? 0.5 : 1) a.push(t0 + h * H); return a; };
    let same = 0, all = 0, diff = '';
    for (let seed = 1; seed <= 6; seed++) {
      const tc = at(2026, 1 + seed * 2, 3 + seed, 6 + seed * 2, 7 * seed), s = E.create(seed, tc, 'Koxa');
      const h0 = Math.floor(tc / H) * H, n = 120;
      let w = '', tt = [];
      for (let i = 0; i < n; i++) { w += 'cofrsxrrcc'[Math.floor(i / (1 + seed % 3) + seed) % 10]; tt.push(Math.round(12 * Math.sin((i + seed * 5) / 7)) + (seed % 2 ? 18 : -2)); }
      s.wx = mkWx(h0, w, tt);
      if (!E.wxValid(s.wx) || !/x/.test(w) || !tt.some(v => v <= -2 || v >= 28)) ok(false, `probe series ${seed} is valid, with storms and frost or heat`);
      E.advance(s, tc + seed * 5 * H + 13 * MIN);
      if (seed % 2) E.act(s, 'feed', { food: 'granule' }, s.t);
      if (seed % 3 === 0) E.act(s, 'goGarden', {}, s.t);
      const T = times(s.t), got = new Map();
      E.advance(clone(s), T[T.length - 1], { at: T, fn: c => got.set(c.t, JSON.stringify(c)) });
      for (const t of T) {
        const c = clone(s); E.advance(c, t);
        all++;
        if (got.get(t) === JSON.stringify(c)) same++; else if (!diff) diff = `seed ${seed}, +${((t - s.t) / H).toFixed(1)} h`;
      }
    }
    ok(same === all, `with st.wx every probe equals its own advance (${same}/${all})${diff ? ': first difference ' + diff : ''}`);
  }

  // saving and loading: a valid series survives (canonical), a broken one is dropped, never a crash
  const sv = E.create(5, day - D, 'Koxa'); sv.wx = clone(st.wx);
  const loaded = JSON.parse(JSON.stringify(sv)); E.repair(loaded);
  ok(JSON.stringify(loaded.wx) === JSON.stringify(st.wx), 'a valid st.wx survives saving and loading');
  invariants(sv, 'with st.wx');
  const extra = clone(sv); extra.wx.junk = 1; extra.wx.t = extra.wx.t.slice(); E.repair(extra);
  ok(extra.wx && !('junk' in extra.wx) && Object.keys(extra.wx).join() === 'city,at,h0,w,t', 'repair keeps only the known fields of st.wx');
  let dropped = 0, threw = '';
  const breaks = [w => null, w => 5, w => 'x', w => [], w => ({}), w => Object.assign(w, { w: w.w + 'c' }), w => Object.assign(w, { t: w.t.map(String) }), w => Object.assign(w, { h0: NaN }),
    w => Object.assign(w, { city: null }), w => Object.assign(w, { at: -5 }), w => Object.assign(w, { w: 'q' + w.w.slice(1) }), w => Object.assign(w, { t: null })];
  for (const b of breaks) {
    const c = JSON.parse(JSON.stringify(sv)); c.wx = b(c.wx);
    try { const ok2 = E.valid(c); if (ok2 && !('wx' in c)) dropped++; E.advance(c, c.t + 5 * H); E.sky(c.t, c); } catch (e) { threw += ' ' + e.message; }
  }
  ok(dropped === breaks.length && !threw, `a broken st.wx is dropped on load (${dropped}/${breaks.length})${threw}`);
  const sw = clone(sv);
  ok(E.setWx(sw, { w: 'c' }) === false && sw.wx.w === sv.wx.w && E.setWx(sw, g) === true && sw.wx.w === g.w && sw.wx.t !== g.t && E.setWx(sw, null) === true && !('wx' in sw),
    'setWx: invalid → false (unchanged), valid → a copy, null → removed');
  ok(!('wx' in E.create(1, day, 'K')), 'a new cat has no st.wx');
}

section('Input: pat runs, rhythm, sounds (the Input block)');
{
  // the Input block from the same file as the engine (an .html: the "Input" block; a .js: input.js next to it)
  const vm = require('vm');
  let isrc;
  if (/\.html?$/i.test(file)) {
    const m = fs.readFileSync(file, 'utf8').match(/\/\* -{10} Input -{10} \*\/([\s\S]*?)\/\* -{10} Input end -{10} \*\//);
    isrc = m ? m[1] : null;
  } else {
    const near = path.join(path.dirname(file), 'input.js');
    isrc = fs.readFileSync(fs.existsSync(near) ? near : path.join(__dirname, 'kocka-dev', 'src', 'input.js'), 'utf8');
  }
  ok(!!isrc, 'the Input block is there');
  // a fake Web Audio: every node, param and method exists and does nothing
  const any = () => { const f = function () { return any(); }; return new Proxy(f, { get: (t, k) => (k in t ? t[k] : k === Symbol.toPrimitive ? () => 0 : (t[k] = any())), set: (t, k, v) => { t[k] = v; return true; } }); };
  class FakeAC {
    constructor() {
      this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = any();
      return new Proxy(this, { get: (t, k) => (k in t ? t[k] : () => any()) });
    }
    createBuffer(ch, len) { const d = new Float32Array(len); return { getChannelData: () => d, length: len, duration: len / 8000 }; }
    resume() { return Promise.resolve(); }
  }
  const timers = [];
  const doc = { hidden: false, addEventListener() {}, removeEventListener() {} };
  const nav = { userActivation: { hasBeenActive: false } };
  const sandbox = { window: {}, document: doc, navigator: nav, performance: { now: () => 0 }, console, Math,
    setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {} };
  sandbox.window.AudioContext = FakeAC;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  let I = null;
  try { vm.runInContext(isrc + '\n;globalThis.KockaInput = KockaInput;', sandbox); I = sandbox.KockaInput(); } catch (e) { ok(false, 'Input block loads: ' + e.message); }
  if (I) {
    const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
    // rhythm(): n, the mean interval, its coefficient of variation (population, 2 decimals)
    eq(I.rhythm([]), { n: 0, ms: 0, cv: 0 }, 'rhythm of nothing');
    eq(I.rhythm(null), { n: 0, ms: 0, cv: 0 }, 'rhythm of null');
    eq(I.rhythm([100]), { n: 1, ms: 0, cv: 0 }, 'rhythm of one tap');
    eq(I.rhythm([0, 500]), { n: 2, ms: 500, cv: 0 }, 'one interval: cv 0');
    eq(I.rhythm([0, 400, 800, 1200]), { n: 4, ms: 400, cv: 0 }, 'steady taps');
    eq(I.rhythm([0, 300, 900]), { n: 3, ms: 450, cv: 0.33 }, 'intervals 300 and 600');
    eq(I.rhythm([5, 5, 5]), { n: 3, ms: 0, cv: 0 }, 'mean 0: cv 0');
    eq(I.rhythm([0, 333, 667, 1000]), { n: 4, ms: 333, cv: 0 }, 'rounded mean');
    ok(I.T.PAT_GAP === 900 && I.T.PAT_NEAR === 24 && I.T.PAT_WINDOW === 6, 'PAT_GAP 900, PAT_NEAR 24, PAT_WINDOW 6');

    // a fake element and pointer events; Koxa x 0..200 (back y < 100, nose x < 50 y 100..120, head), visitors beside her
    const makeEl = () => { const L = {}; return { L, addEventListener(t, f) { L[t] = f; }, removeEventListener(t) { delete L[t]; },
      getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture() {}, releasePointerCapture() {}, contains: () => true }; };
    const hitRegion = (x, y) => {
      if (y < 0 || y >= 200) return null;
      if (x >= 0 && x < 200) return { id: y < 100 ? 'back' : x < 50 && y < 120 ? 'nose' : 'head', fur: [1, 0] };
      if (x >= 300 && x < 400) return { id: y < 100 ? 'v:liza:back' : 'v:liza:head', fur: [1, 0] };
      if (x >= 400 && x < 500) return { id: 'v:mia:back', fur: [1, 0] };
      return null;
    };
    const setup = (mode = 'care', extra = {}) => {
      const el = makeEl(), evs = [];
      const g = I.attach(el, Object.assign({ mode, hitRegion, hitItem: x => (x >= 700 ? 'toy' : null), time: e => e.t, on: ev => evs.push(ev) }, extra));
      let id = 1;
      const P = (type, pid, x, y, t) => el.L[type] && el.L[type]({ pointerId: pid, clientX: x, clientY: y, t, pointerType: 'touch', button: 0, target: null });
      const tap = (x, y, t, dur = 60) => { const p = id++; P('pointerdown', p, x, y, t); P('pointerup', p, x, y, t + dur); return evs[evs.length - 1]; };
      return { el, g, evs, P, tap, nid: () => id++ };
    };
    let S = setup(), e = S.tap(50, 50, 1000);
    ok(e.type === 'tap' && e.t === 1060, 'a tap has t (the release)');
    eq(e.pat, { n: 1, ms: 0, cv: 0, region: 'back', fast: 1 }, 'the first pat');
    e = S.tap(52, 52, 1500); eq(e.pat, { n: 2, ms: 500, cv: 0, region: 'back', fast: 1 }, 'the second pat');
    e = S.tap(150, 20, 2000); eq(e.pat && e.pat.n, 3, 'the same region far away continues');
    e = S.tap(150, 20, 2960); eq(e.pat && e.pat.n, 1, '960 ms later: a new run');
    e = S.tap(150, 20, 3860); eq(e.pat && e.pat.n, 2, 'exactly 900 ms: the run goes on');
    e = S.tap(150, 20, 4761); eq(e.pat && e.pat.n, 1, '901 ms: a new run');
    // another region of Koxa: only within PAT_NEAR
    S = setup(); S.tap(60, 90, 0); e = S.tap(60, 114, 400); eq([e.pat.n, e.pat.region], [2, 'head'], 'another region 24 px away continues');
    S = setup(); S.tap(60, 90, 0); e = S.tap(60, 115, 400); eq([e.pat.n, e.pat.region], [1, 'head'], 'another region 25 px away: a new run');
    S = setup(); S.tap(60, 90, 0); e = S.tap(60, 130, 400); eq([e.pat.n, e.pat.region], [1, 'head'], 'another region 40 px away: a new run');
    S = setup(); S.tap(40, 101, 0); e = S.tap(40, 99, 300); eq([e.pat.n, e.pat.region], [2, 'back'], 'nose → back next to it continues');
    // pestering (fast): quick taps anywhere on the same cat, each ≤ PESTER_GAP (250 ms) after the one before
    ok(I.T.PESTER_GAP === 250, 'PESTER_GAP 250');
    S = setup(); eq([0, 200, 400, 600].map((t, i) => S.tap(i % 2 ? 150 : 50, i % 2 ? 150 : 50, t).pat.fast), [1, 2, 3, 4], 'quick taps on back and head far apart: fast 1–4');
    S = setup(); S.tap(50, 50, 0); S.tap(150, 150, 250); e = S.tap(50, 50, 500); eq(e.pat.fast, 3, 'exactly 250 ms: still quick');
    e = S.tap(150, 150, 751); eq([e.pat.fast, e.pat.n > 0], [1, true], '251 ms: fast starts again');
    S = setup(); S.tap(50, 50, 0); S.tap(50, 50, 400); e = S.tap(50, 50, 800); eq([e.pat.n, e.pat.fast], [3, 1], 'steady patting (400 ms): a run, never quick');
    S = setup(); S.tap(320, 50, 0); S.tap(320, 50, 150); e = S.tap(150, 50, 300); eq(e.pat.fast, 1, 'a visitor, then Koxa: not one quick run');
    S = setup(); S.tap(50, 50, 0); S.tap(50, 50, 150); S.g.cancel(); e = S.tap(50, 50, 300); eq(e.pat.fast, 1, 'cancel() ends the quick run too');
    // visitors: a run only on the same visitor
    S = setup(); S.tap(320, 90, 0); e = S.tap(320, 105, 300); eq([e.pat.n, e.pat.region], [2, 'v:liza:head'], 'the same visitor nearby continues');
    e = S.tap(198, 105, 600); eq(e.pat.n, 1, 'Koxa after a visitor: a new run');
    S = setup(); S.tap(398, 50, 0); e = S.tap(401, 50, 200); eq([e.pat.n, e.pat.region], [1, 'v:mia:back'], 'another visitor 3 px away: a new run');
    S = setup(); S.tap(199, 50, 0); e = S.tap(301, 50, 200); eq(e.pat.n, 1, 'Koxa → a visitor: a new run');
    // a tap off the cat or on an item: pat null and the run is over
    S = setup(); S.tap(50, 50, 0); e = S.tap(250, 50, 100); ok('pat' in e && e.pat === null, 'off the cat: pat null');
    e = S.tap(50, 50, 200); eq(e.pat.n, 1, 'after an off-cat tap: n = 1');
    S = setup(); S.tap(50, 50, 0); e = S.tap(750, 50, 100); ok(e.item === 'toy' && e.pat === null, 'an item: pat null');
    e = S.tap(50, 50, 200); eq(e.pat.n, 1, 'after an item tap: n = 1');
    // cancel(), setMode() (also the same mode), cancel() inside the tap handler
    S = setup(); S.tap(50, 50, 0); S.g.cancel(); e = S.tap(50, 50, 100); eq(e.pat.n, 1, 'cancel() ends the run');
    S = setup(); S.tap(50, 50, 0); S.g.setMode('care'); e = S.tap(50, 50, 100); eq(e.pat.n, 1, 'setMode (the same mode) ends the run');
    S = setup(); S.tap(50, 50, 0); S.g.setMode('drag'); S.g.setMode('care'); e = S.tap(50, 50, 100); eq(e.pat.n, 1, 'setMode away and back ends the run');
    {
      const el = makeEl(), evs = [];
      const g = I.attach(el, { mode: 'care', hitRegion, time: ev => ev.t, on: ev => { evs.push(ev); if (ev.type === 'tap' && ev.pat && ev.pat.n === 3) g.cancel(); } });
      for (let i = 0; i < 5; i++) { el.L.pointerdown({ pointerId: i + 1, clientX: 50, clientY: 50, t: i * 300, pointerType: 'touch', button: 0 }); el.L.pointerup({ pointerId: i + 1, clientX: 50, clientY: 50, t: i * 300 + 50, pointerType: 'touch', button: 0 }); }
      eq(evs.map(v => v.pat.n), [1, 2, 3, 1, 2], 'cancel() inside the tap handler: the next tap starts a new run');
    }
    // a stroke, a moved finger, a slow press, a long press, pointercancel: each ends the run
    S = setup(); S.tap(50, 50, 0);
    { const p = S.nid(); S.P('pointerdown', p, 20, 50, 200); S.P('pointermove', p, 60, 50, 260); S.P('pointermove', p, 100, 50, 320); S.P('pointerup', p, 100, 50, 340); }
    ok(S.evs.some(v => v.type === 'stroke'), 'a stroke happened');
    e = S.tap(50, 50, 500); eq(e.pat.n, 1, 'a stroke ends the run');
    S = setup(); S.tap(50, 50, 0);
    { const p = S.nid(); S.P('pointerdown', p, 50, 50, 200); S.P('pointermove', p, 62, 50, 230); S.P('pointerup', p, 62, 50, 260); }
    e = S.tap(50, 50, 400); eq(e.pat.n, 1, 'a finger that moved (no tap) ends the run');
    S = setup(); S.tap(50, 50, 0);
    { const p = S.nid(); S.P('pointerdown', p, 50, 50, 200); S.P('pointerup', p, 50, 50, 700); }
    e = S.tap(50, 50, 800); eq(e.pat.n, 1, 'a press longer than a tap ends the run');
    S = setup(); S.tap(50, 50, 0);
    { const p = S.nid(); S.P('pointerdown', p, 50, 50, 200); timers[timers.length - 1](); ok(S.evs[S.evs.length - 1].type === 'pickup', 'a long press picks her up'); S.P('pointerup', p, 50, 50, 700); }
    e = S.tap(50, 50, 800); eq(e.pat.n, 1, 'a long press ends the run');
    S = setup(); S.tap(50, 50, 0);
    { const p = S.nid(); S.P('pointerdown', p, 50, 50, 100); S.el.L.pointercancel({ pointerId: p }); }
    e = S.tap(50, 50, 300); eq(e.pat.n, 1, 'pointercancel ends the run');
    // an idle resting finger (a thumb off the cat) does not end it
    S = setup(); S.P('pointerdown', 500, 250, 180, 0);
    S.tap(50, 50, 100); S.tap(50, 50, 400);
    S.P('pointerup', 500, 250, 180, 500);
    e = S.tap(50, 50, 700); eq(e.pat && e.pat.n, 3, 'a resting thumb lifted: the run goes on');
    // two fingers overlapping on Koxa: a scratch, no taps, the run is over; alternate drumming without overlap: a run
    S = setup(); S.tap(50, 50, 0);
    S.P('pointerdown', 91, 40, 50, 200); S.P('pointerdown', 92, 80, 50, 230); S.P('pointerup', 91, 40, 50, 260); S.P('pointerup', 92, 80, 50, 290);
    ok(!S.evs.slice(1).some(v => v.type === 'tap'), 'two overlapping fingers: no taps');
    e = S.tap(50, 50, 400); eq(e.pat.n, 1, 'two overlapping fingers end the run');
    S = setup();
    let threw = null;
    try { for (let i = 0; i < 40; i++) { const x = i % 2 ? 70 : 40; S.P('pointerdown', 300 + i, x, 50, i * 70); if (i) S.P('pointerup', 299 + i, i % 2 ? 40 : 70, 50, i * 70 + 10); } } catch (err) { threw = err; }
    ok(!threw, 'overlapping two-finger drumming never throws' + (threw ? ': ' + threw.message : ''));
    S = setup();
    for (let i = 0; i < 8; i++) { const x = i % 2 ? 70 : 40; S.P('pointerdown', 200 + i, x, 50, i * 150); S.P('pointerup', 200 + i, x, 50, i * 150 + 60); }
    eq(S.evs.filter(v => v.type === 'tap').map(v => v.pat.n), [1, 2, 3, 4, 5, 6, 7, 8], 'drumming without overlap: one run');
    e = S.evs[S.evs.length - 1]; eq([e.pat.ms, e.pat.cv], [150, 0], 'its tempo');
    // the tempo of a run that slows down: only the last PAT_WINDOW taps
    S = setup();
    for (const t of [0, 200, 400, 600, 800, 1000, 1500, 2000, 2500, 3000, 3500]) e = S.tap(50, 50, t, 0);
    eq([e.pat.n, e.pat.ms, e.pat.cv], [11, 500, 0], 'n counts the whole run, ms/cv the last 6 taps');
    // other modes: t, no pat key
    for (const m of ['drag', 'train']) { S = setup(m); e = S.tap(50, 50, 0); ok(e.type === 'tap' && e.t === 60 && !('pat' in e), m + ' mode: t and no pat'); }
    // detach: the listeners go (and the run with them)
    S = setup(); S.tap(50, 50, 0); S.g.detach(); ok(!S.el.L.pointerdown && !S.el.L.pointerup, 'detach removes the listeners');
    // the Škádlení sounds: not meow kinds; null when unknown, before the first gesture, while off or hidden
    eq(I.sound.FX, ['sneeze', 'splash', 'shake', 'clink', 'scratch', 'thump', 'swish', 'knock', 'yawn', 'sniff', 'tweet', 'pad', 'chatter', 'tit'], 'I.sound.FX');
    ok(!I.sound.FX.some(k => I.sound.KINDS.includes(k)), 'the fx are not meow kinds');
    ok(I.sound.fx('sneeze') === null, 'before the first gesture: null');
    nav.userActivation.hasBeenActive = true;
    ok(I.sound.fx('nope') === null && I.sound.fx('meow') === null, 'an unknown name: null');
    for (const k of I.sound.FX) { let r = null; try { r = I.sound.fx(k); } catch (err) { r = 'threw ' + err.message; } ok(r === k, `fx('${k}') plays: ${r}`); }
    doc.hidden = true; ok(I.sound.fx('clink') === null, 'a hidden page: null'); doc.hidden = false;
    I.sound.setEnabled(false); ok(I.sound.fx('splash') === null, 'sound off: null');
    I.sound.setEnabled(true); ok(I.sound.fx('splash') === 'splash', 'sound on again: plays');
  }
}

section('Art: rearUp lifts her rear right under the finger (the Cat art block)');
{
  // the Cat art block from the same file as the engine (an .html: the "Cat art" block; a .js: art.js next to it)
  let asrc;
  if (/\.html?$/i.test(file)) {
    const m = fs.readFileSync(file, 'utf8').match(/\/\* -{10} Cat art -{10} \*\/([\s\S]*?)\/\* -{10} Cat art end -{10} \*\//);
    asrc = m ? m[1] : null;
  } else {
    const near = path.join(path.dirname(file), 'art.js');
    asrc = fs.readFileSync(fs.existsSync(near) ? near : path.join(__dirname, 'kocka-dev', 'src', 'art.js'), 'utf8');
  }
  ok(!!asrc, 'the Cat art block is there');
  let A = null;
  try { A = new Function(asrc + '\nreturn KockaArt;')()(); } catch (e) { ok(false, 'Cat art block loads: ' + e.message); }
  if (A) {
    // Seasonal scenes: assert the drawn elements, rather than generated SVG IDs.
    const scene = (month, day, extra = {}) => A.room(Object.assign({ id: 'living', phase: 'day', season: 'winter', month, day, week: Math.floor((day - 1) / 7), weather: 'clear' }, extra));
    const hasTree = svg => svg.includes('M41 290L66 334H16Z');
    ok(!hasTree(scene(12, 9)) && hasTree(scene(12, 10)), 'Christmas tree appears on 10 December');
    ok(hasTree(scene(1, 6)) && !hasTree(scene(1, 7)), 'Christmas tree remains through 6 January');
    const white = scene(12, 15, { treeDecor: 'white' }), coloured = scene(12, 15, { treeDecor: 'colour' });
    ok(white.includes('cx="30" cy="350" r="4" fill="#fff9e8"') && coloured.includes('cx="30" cy="350" r="4" fill="#c0392b"'), 'tree decorations follow the colour choice');
    for (const id of ['living', 'kitchen', 'hall']) {
      const opts = { id, phase: 'day', season: 'spring', month: 5, weather: 'clear' };
      const first = A.room(Object.assign({}, opts, { day: 1, week: 0 }));
      const second = A.room(Object.assign({}, opts, { day: 8, week: 1 }));
      const heartPaths = svg => (svg.match(/<path d="M[^"\n]*c-14-9-6-18 0-11c6-7 14 2 0 11Z"/g) || []).join('');
      ok(heartPaths(first) && heartPaths(first) !== heartPaths(second), id + ': seasonal decorations change with the week');
    }
    for (const id of ['living', 'kitchen', 'hall']) {
      const clear = scene(1, 15, { id }), snow = scene(1, 15, { id, weather: 'snow' });
      ok(!clear.includes('class="kx-snow"') && snow.includes('class="kx-snow"'), id + ': snow is shown through the window only while snowing');
    }
    // a region path → polygons (M L H V C S Q T Z, absolute and relative; curves in 12 steps), hit by the nonzero rule
    const flatten = d => {
      const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || [], subs = [];
      let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cur = null;
      const num = () => +tok[i++];
      const bez = P0 => { for (let k = 1; k <= 12; k++) { let P = P0.map(q => q.slice()); while (P.length > 1) P = P.slice(1).map((q, j) => [P[j][0] + (q[0] - P[j][0]) * k / 12, P[j][1] + (q[1] - P[j][1]) * k / 12]); cur.push(P[0]); } };
      while (i < tok.length) {
        if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
        const C = cmd.toUpperCase(), ox = cmd === C ? 0 : x, oy = cmd === C ? 0 : y;
        if (C === 'Z') { x = sx; y = sy; cur = null; continue; }
        if (C === 'M') { x = ox + num(); y = oy + num(); sx = x; sy = y; cur = [[x, y]]; subs.push(cur); cmd = cmd === C ? 'L' : 'l'; continue; }
        if (!cur) { cur = [[x, y]]; subs.push(cur); }
        let e;
        if (C === 'L' || C === 'T') e = [ox + num(), oy + num()];
        else if (C === 'H') e = [ox + num(), y];
        else if (C === 'V') e = [x, oy + num()];
        else if (C === 'C') { const a = [ox + num(), oy + num()], b = [ox + num(), oy + num()]; e = [ox + num(), oy + num()]; bez([[x, y], a, b, e]); }
        else if (C === 'Q' || C === 'S') { const a = [ox + num(), oy + num()]; e = [ox + num(), oy + num()]; bez([[x, y], a, e]); }
        else throw new Error('path command ' + cmd);
        if (C === 'L' || C === 'T' || C === 'H' || C === 'V') cur.push(e);
        x = e[0]; y = e[1];
      }
      return subs;
    };
    const inside = (subs, px, py) => {
      let w = 0;
      for (const sp of subs) for (let k = 0; k < sp.length; k++) {
        const [x1, y1] = sp[k], [x2, y2] = sp[(k + 1) % sp.length], c = (x2 - x1) * (py - y1) - (px - x1) * (y2 - y1);
        if (y1 <= py) { if (y2 > py && c > 0) w++; } else if (y2 <= py && c < 0) w--;
      }
      return w !== 0;
    };
    const regs = (p, o) => A.regions(p, o).map(r => ({ id: r.id, s: flatten(r.path) }));
    const hit = (R, u, v) => { for (const r of R) if (inside(r.s, u, v)) return r.id; return null; };
    // the UI's regionMid(): the region sampled on a 3-unit grid
    const grid = (R, id) => { const r = R.find(g => g.id === id), pts = []; if (r) for (let v = 0; v < 200; v += 3) for (let u = 0; u < 200; u += 3) if (inside(r.s, u, v)) pts.push([u, v]); return pts; };
    const midOf = pts => ({ x: pts.reduce((a, q) => a + q[0], 0) / pts.length, y: pts.reduce((a, q) => a + q[1], 0) / pts.length });
    const RU = regs('rearUp', { mood: 'happy' }), ids = RU.map(r => r.id);
    ok(ids.indexOf('tailBase') >= 0 && ids.indexOf('tailBase') < ids.indexOf('paws'), 'rearUp: tailBase is hit before paws: ' + ids.join());
    const ORDER = ['nose', 'chin', 'tail', 'paws', 'head', 'ears', 'tailBase', 'belly', 'back'];
    for (const p of ['sit', 'loaf', 'belly', 'sideLie', 'shake']) { const L = A.regions(p, 'calm').map(r => r.id); ok(L.join() === ORDER.filter(id => L.includes(id)).join(), `${p} keeps the usual hit order: ${L.join()}`); }
    const b = midOf(grid(RU, 'tailBase'));
    for (const [p, mood] of [['sit', 'calm'], ['loaf', 'calm'], ['belly', 'happy'], ['sideLie', 'happy']]) {
      const pts = grid(regs(p, { mood }), 'tailBase');
      if (!pts.length) { ok(false, p + ': has a tailBase'); continue; }
      // the UI puts rearUp so the two tailBase middles line up horizontally (both poses stand on (100, 186))
      const a = midOf(pts), dx = a.x - b.x, on = q => hit(RU, q[0] - dx, q[1]);
      ok(on([a.x, a.y]) === 'tailBase', `${p} → rearUp: the middle of its tailBase stays on tailBase (${on([a.x, a.y])})`);
      const low = pts.filter(q => q[1] >= a.y), lowOn = low.filter(q => on(q) === 'tailBase').length;
      ok(lowOn === low.length, `${p} → rearUp: the lower part of its tailBase lands on tailBase (${lowOn}/${low.length})`);
      const allOn = pts.filter(q => on(q) === 'tailBase').length;
      ok(allOn / pts.length >= 0.95, `${p} → rearUp: at least 95 % of its tailBase lands on tailBase (${allOn}/${pts.length})`);
    }
    // the contract of SPEC §13.2: rearUp's tailBase (vertex centroid as art.html prints it) within 15 units of loaf's
    const cen = d => { const n = (d.match(/-?\d*\.?\d+/g) || []).map(Number); let x = 0, y = 0, k = 0; for (let i = 0; i + 1 < n.length; i += 2) { x += n[i]; y += n[i + 1]; k++; } return [x / k, y / k]; };
    const tb = (p, o) => cen(A.regions(p, o).find(g => g.id === 'tailBase').path);
    const r = tb('rearUp', 'happy'), l = tb('loaf', 'calm');
    ok(Math.hypot(r[0] - l[0], r[1] - l[1]) <= 15, 'rearUp tailBase within 15 units of loaf\'s: ' + Math.hypot(r[0] - l[0], r[1] - l[1]).toFixed(1));
  }
}

/* ---------- The box (2026-11-21): a gift for every Koxa, naps in it, carried into it, what peeks over the rim ---------- */
section('The box');
{
  const MIN = 60000, H = 60 * MIN, D = 24 * H, T = at(2026, 6, 10, 10);
  const seedWith = (k, v, from = 1) => { let s = from; while (E.create(s, T, 'K').traits[k] !== v) s++; return s; };
  const plain = seedWith('quirk', 'socks'), boxy = seedWith('quirk', 'box');
  // the gift
  const g0 = E.create(plain, T, 'Koxa');
  ok(g0.owned.box === true && g0.furniture.box && g0.furniture.box.room === 'living' && g0.gift.box === 1, 'a new Koxa has her box in the obývák');
  ok(E.shop(g0).some(i => i.id === 'box' && i.owned), 'the shop shows the box as owned');
  const old = clone(g0); delete old.gift; delete old.owned.box; delete old.furniture.box; const n0 = old.n; E.repair(old);
  ok(old.owned.box && JSON.stringify(old.furniture.box) === JSON.stringify(g0.furniture.box) && old.gift.box === 1 && old.n === n0, 'an older save gets the box once (no rnd draw)');
  const again = clone(old); E.repair(again); ok(JSON.stringify(again) === JSON.stringify(old), 'repair again: nothing changes');
  const moved = clone(g0); delete moved.gift; moved.furniture.box = { room: 'kitchen', x: 0.3, y: 0.8 }; E.repair(moved);
  ok(moved.furniture.box.room === 'kitchen' && moved.furniture.box.x === 0.3, 'an older save with its own box placed: kept where it is');
  const loose = clone(g0); delete loose.gift; delete loose.furniture.box; E.repair(loose);
  ok(loose.owned.box && !loose.furniture.box && loose.gift.box === 1, 'an older save with the box bought, not placed: stays unplaced');
  const gone = clone(g0); delete gone.owned.box; delete gone.furniture.box; E.repair(gone);
  ok(!gone.owned.box && !gone.furniture.box, 'given once: a box gone later never comes back');
  const mv = clone(g0); E.act(mv, 'place', { id: 'box', room: 'hall', x: 0.7, y: 0.9 }, T); E.repair(mv);
  ok(mv.furniture.box.room === 'hall', 'the player moves it: repair leaves it there');
  const bad = clone(g0); bad.gift = [1]; delete bad.owned.box; delete bad.furniture.box; E.repair(bad);
  ok(bad.gift.box === 1 && bad.owned.box, 'a broken gift flag: repaired');

  // naps: the box quirk always, others about 40 %, the sill and the sun still happen
  const napPlaces = (quirk, own, salt, days = 160) => {
    const out = {};
    for (let d = 0; d < days; d++) {
      const t0 = at(2026, 5, 1, 11) + d * D, s = E.create(salt + d * 7919, t0 - 3 * H, 'Koxa');
      s.traits.quirk = quirk; Object.assign(s.owned, own || {});
      E.advance(s, t0); s.needs.energy = 50;
      for (let t = t0 + 10 * MIN; t <= t0 + 5 * H; t += 10 * MIN) { const e = E.advance(s, t).events.find(x => x.type === 'sleep' && x.nap); if (e) { out[e.place] = (out[e.place] || 0) + 1; break; } }
    }
    return out;
  };
  const qb = napPlaces('box', null, 3), pl = napPlaces('socks', { sillCushion: true }, 5), pl2 = napPlaces('tap', null, 11);
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  console.log(`  naps: box quirk ${JSON.stringify(qb)}, others with the sill cushion ${JSON.stringify(pl)}, without ${JSON.stringify(pl2)}`);
  ok(sum(qb) > 80 && qb.box === sum(qb), 'the box quirk: every nap in the box');
  const share = ((pl.box || 0) + (pl2.box || 0)) / (sum(pl) + sum(pl2));
  ok(share > 0.3 && share < 0.5, `other cats: about 40 % of naps in the box (${(share * 100).toFixed(0)} %)`);
  ok(pl.sill > 0 && pl2.sun > 0, 'the sill cushion and the sun patch still get naps');
  const same = () => { const s = E.create(plain, T - 3 * H, 'Koxa'); s.needs.energy = 50; let p = null; for (let t = T; !p && t <= T + 8 * H; t += 10 * MIN) { const e = E.advance(s, t).events.find(x => x.type === 'sleep'); if (e) p = e.place + s.sleepAt; } return p; };
  ok(same() !== null && same() === same(), 'the nap place is the same every time (seeded on the nap start)');

  // carried into the box
  const awake = (seed, needs, t = T) => { const s = E.create(seed, t - H, 'Koxa'); E.advance(s, t); s.asleep = false; s.wakeAt = 0; s.wokeAt = t - H; Object.assign(s.needs, { food: 90, water: 90, energy: 90, fun: 90, love: 90 }, needs || {}); s.napAt = t + 3 * H; return s; };
  const putIn = s => { const p = E.act(s, 'pickUp', null, s.t).events; return { held: p.some(e => e.type === 'held'), ev: E.act(s, 'putDown', 'box', s.t).events }; };
  const tired = awake(plain, { energy: 40 }), r1 = putIn(tired);
  ok(r1.held && tired.asleep && tired.sleepPlace === 'box' && E.health(tired).sleepPlace === 'box' && r1.ev.some(e => e.type === 'sleep' && e.place === 'box' && e.put), 'tired, put into the box: she falls asleep there');
  ok(E.act(tired, 'pickUp', null, tired.t).events.every(e => e.type !== 'held'), 'asleep in the box: she cannot be picked up');
  const rested = awake(plain), r2 = putIn(rested), put = r2.ev.find(e => e.type === 'put');
  ok(r2.held && !rested.asleep && put && put.place === 'box' && put.sit >= 60000 && put.sit <= 180000, `rested: she sits in it ${put && put.sit / 1000} s, awake`);
  const r2b = putIn(awake(plain)); ok(JSON.stringify(r2b.ev) === JSON.stringify(r2.ev), 'the same state: the same answer');
  const soon = awake(plain); soon.napAt = soon.t + 20 * MIN; putIn(soon); ok(soon.asleep && soon.sleepPlace === 'box', 'her nap due within 30 min: asleep in the box');
  const nt = awake(plain, {}, at(2026, 6, 10, 23)); putIn(nt); ok(nt.asleep && nt.sleepPlace === 'box', 'at night: asleep in the box');
  const q = awake(boxy); putIn(q); ok(q.asleep && q.sleepPlace === 'box', 'the box quirk, rested: asleep in the box');
  const hungry = awake(plain, { energy: 40, food: 10 }); putIn(hungry); ok(!hungry.asleep, 'hungry: she does not sleep in it');
  const nob = awake(plain, { energy: 40 }); delete nob.owned.box; delete nob.furniture.box; const r3 = putIn(nob);
  ok(!nob.asleep && r3.ev.some(e => e.type === 'put' && e.place === 'box' && e.sit === undefined), 'no box: a plain put');
  const gbx = awake(plain, { energy: 40 }); gbx.furniture.box = { room: 'garden', x: 0.5, y: 0.9 }; putIn(gbx); ok(!gbx.asleep, 'the box in the garden: no sleep in it');

  // carried out into the garden: still held; going out together: put down
  const cg = awake(plain); E.act(cg, 'pickUp', null, cg.t); E.act(cg, 'goGarden', 'carried', cg.t);
  ok(cg.yard && cg.held, 'carried out into the garden: still held');
  E.act(cg, 'goHouse', null, cg.t); ok(!cg.yard && cg.held, 'carried back in: still held');
  const wg = awake(plain); E.act(wg, 'pickUp', null, wg.t); E.act(wg, 'goGarden', null, wg.t); ok(wg.yard && !wg.held, 'going out together: she walks');

  // what peeks over the rim
  const bs = awake(plain, { energy: 40 }); putIn(bs);
  ok(E.boxPeek(rested, rested.t) === null && E.boxPeek(awake(plain), T) === null, 'awake: nothing peeks');
  const seen = {}, runs = []; let last = null, since = 0, n = 0;
  for (let ms = bs.t; ms < bs.t + 12 * H; ms += 5000) {
    const v = E.boxPeek(bs, ms); seen[v] = (seen[v] || 0) + 1; n++;
    if (v !== last) { if (last !== null) runs.push(ms - since); last = v; since = ms; }
  }
  ok(Object.keys(seen).sort().join() === 'back,ears,eyes,head,paw,tail', `all six: head, ears, eyes, tail, paw, back (${Object.keys(seen).sort().join()})`);
  ok(seen.head > n * 0.4 && seen.head < n * 0.6 && Object.keys(seen).every(k => k === 'head' || seen[k] < seen.head / 2), `the head is the most frequent: about half of the time (${(seen.head / n * 100).toFixed(0)} %)`);
  const inner = runs.slice(1);
  ok(inner.length > 100 && inner.every(r => r >= 3 * MIN - 5000 && r <= 5 * MIN + 5000), `runs of 3–5 min (${Math.min(...inner) / 1000}–${Math.max(...inner) / 1000} s)`);
  ok(E.boxPeek(bs, bs.t + 77777) === E.boxPeek(clone(bs), bs.t + 77777), 'seeded: the same after a reload');
}

/* ---------- Pestering (2026-11-21): a run of quick taps; her temper decides how she takes it ---------- */
section('Pestering');
{
  const MIN = 60000, H = 60 * MIN, T = at(2026, 6, 10, 10);
  const kitty = (temper, seed = 40, t = T) => {
    const s = E.create(seed, t - H, 'Koxa'); E.advance(s, t);
    s.asleep = false; s.wakeAt = 0; s.wokeAt = t - H; s.napAt = t + 3 * H;
    Object.assign(s.needs, { food: 90, water: 90, energy: 80, fun: 90, love: 80, litter: 100, coat: 90 });
    s.traits.temper = temper; return s;
  };
  const pester = (s, t = s.t) => E.act(s, 'pester', null, t).events;
  const ofType = (ev, k) => ev.find(e => e.type === k);
  // the trait: from the seed (k = 9), all three, about a third each; an older save gets the same one, no rnd draw
  const cnt = { playful: 0, huffy: 0, touchy: 0 };
  for (let i = 1; i <= 600; i++) cnt[E.create(i, T, 'K').traits.temper]++;
  ok(Object.values(cnt).every(v => v > 150), `tempers from the seed: ${JSON.stringify(cnt)}`);
  const o = E.create(7, T, 'K'), tp = o.traits.temper, other = JSON.stringify(Object.assign({}, o.traits, { temper: 0 }));
  delete o.traits.temper; const n0 = o.n; E.repair(o);
  ok(o.traits.temper === tp && o.n === n0 && JSON.stringify(Object.assign({}, o.traits, { temper: 0 })) === other, 'an older save: the temper from its seed, the other traits kept, no rnd draw');
  const bad = E.create(7, T, 'K'); bad.traits.temper = 'angry'; E.repair(bad); ok(bad.traits.temper === tp, 'a broken temper: from the seed');

  // each temper
  const pl = kitty('playful'), b0 = pl.bond, n1 = pl.n, e1 = pester(pl), p1 = ofType(e1, 'pester');
  ok(p1 && p1.level === 'playful' && !p1.woke && !p1.flee && pl.needs.love === 79 && !E.health(pl).sulk && !E.health(pl).cross, 'playful: a half-play hiss, love −1, no sulk');
  ok(pl.bond === b0 && pl.n === n1, 'bond never drops; no rnd draw');
  const hu = kitty('huffy'), e2 = pester(hu), p2 = ofType(e2, 'pester');
  ok(p2 && p2.level === 'huffy' && hu.needs.love === 78 && E.health(hu).sulk && e2.findIndex(e => e.type === 'pester') < e2.findIndex(e => e.type === 'sulk'), 'huffy: she sulks, love −2 (the pester first, then the sulk)');
  const to = kitty('touchy'), e3 = pester(to), p3 = ofType(e3, 'pester'), c3 = ofType(e3, 'cross');
  ok(p3 && p3.level === 'touchy' && p3.flee && to.needs.love === 76 && E.health(to).cross && c3 && c3.until - to.t >= 10 * MIN && c3.until - to.t <= 20 * MIN, `touchy: she runs off, cross ${c3 && (c3.until - to.t) / MIN} min, love −4`);
  ok(E.moodValue(hu) < E.moodValue(kitty('huffy')), 'huffy: a worse mood');
  ok([pl, hu, to].every(s => s.bond === b0), 'bond unchanged for every temper');
  // escalation: again within 10 min (heat left) one step up; after the heat cooled the temper again
  const again = kitty('playful'); pester(again);
  ok(ofType(pester(again, again.t + 5 * MIN), 'pester').level === 'huffy', 'playful pestered again after 5 min: huffy');
  const later = kitty('playful'); pester(later);
  ok(ofType(pester(later, later.t + 11 * MIN), 'pester').level === 'playful', 'after 11 min (the heat cooled): playful again');
  const hh = kitty('huffy'); pester(hh); ok(ofType(pester(hh, hh.t + 4 * MIN), 'pester').level === 'touchy', 'huffy pestered again: touchy');
  const tt = kitty('touchy'); pester(tt); ok(ofType(pester(tt, tt.t + MIN), 'pester').level === 'touchy', 'touchy stays touchy (the top)');
  const gr = kitty('playful'); Object.assign(gr.needs, { fun: 0, love: 0 }); gr.wet = gr.t + H;
  ok(E.mood(gr) === 'grumpy' || E.mood(gr) === 'sad', `a grumpy cat (${E.mood(gr)})`);
  ok(ofType(pester(gr), 'pester').level === 'huffy', 'grumpy or sad: one step up');
  // asleep: a single tap never wakes her, a pestering does (energy −3, no nap again for a while)
  const sl = E.create(40, at(2026, 6, 10, 21), 'Koxa'); sl.traits.temper = 'playful';
  let ts = sl.t; for (; ts < at(2026, 6, 11, 2) && !sl.asleep; ts += 10 * MIN) E.advance(sl, ts);
  ok(sl.asleep, 'asleep at night');
  E.act(sl, 'pat', { region: 'back', n: 1 }, sl.t); ok(sl.asleep, 'a single pat: still asleep');
  const ref = clone(sl); E.advance(ref, sl.t + 1000);
  const es = pester(sl, sl.t + 1000), ps = ofType(es, 'pester');
  ok(!sl.asleep && ps && ps.woke && Math.abs(ref.needs.energy - sl.needs.energy - 3) < 0.01, `pestered asleep: she wakes with a start, energy −3 (${(ref.needs.energy - sl.needs.energy).toFixed(2)})`);
  ok(sl.napAt >= sl.t + 45 * MIN, 'and does not fall asleep again for a while');
  // determinism, out, the Deníček
  const d1 = kitty('huffy'), d2 = clone(d1);
  ok(JSON.stringify(pester(d1)) === JSON.stringify(pester(d2)) && JSON.stringify(d1) === JSON.stringify(d2), 'the same state: the same reaction');
  const out = kitty('huffy'); out.out = { since: out.t, until: out.t + 2 * H, walk: true, byPlayer: true };
  ok(pester(out).some(e => e.type === 'refused'), 'out on a walk: nothing to pester');
  const dy = kitty('touchy'); pester(dy); ok(!dy.diary.temper, 'one reaction: not in the Deníček yet');
  pester(dy, dy.t + 30 * MIN); const de = E.diary(dy).find(e => e.id === 'temper');
  ok(de.found && JSON.stringify(de.info) === '{"temper":"touchy"}', 'two reactions: the Deníček knows her temper');
  // on the lap: she leaves it
  const lp = kitty('playful'); friend(lp); E.act(lp, 'lapOn', null, lp.t);
  if (E.health(lp).lap) { const el = pester(lp); ok(!E.health(lp).lap && el.some(e => e.type === 'lapLeave') && ofType(el, 'pester'), 'on the lap: she jumps off'); }
}

/* ---------- Kitten names in the player's language (setKitNames) ---------- */
section('Kitten names');
{
  const cs = E.kitNames();
  ok(cs.f === E.KIT_NAMES.f && cs.m === E.KIT_NAMES.m && cs.kitten === 'Koťátko', 'the Czech names are the default');
  const en = { f: ['Daisy', 'Paws', 'Pebble', 'Tabby'], m: ['Tiger', 'Smudge', 'Biscuit', 'Pepper'], girl: 'Kitty', boy: 'Tom', kitten: 'Kitten' };
  for (const [what, bad] of [['no object', null], ['a short list', { ...en, f: ['A', 'B'] }], ['a duplicate', { ...en, m: ['Tiger', 'tiger', 'C', 'D'] }],
    ['an empty name', { ...en, f: ['', 'B', 'C', 'D'] }], ['a padded name', { ...en, boy: ' Tom' }], ['a long name', { ...en, kitten: 'x'.repeat(21) }], ['a number', { ...en, girl: 5 }]])
    ok(E.setKitNames(bad) === false && E.kitNames() === cs, 'setKitNames refuses ' + what + ' and keeps the names');
  ok(E.setKitNames(en) === true && E.kitNames().f.join() === en.f.join() && E.kitNames().kitten === 'Kitten', 'setKitNames takes a valid set');
  en.f[0] = 'Changed';
  ok(E.kitNames().f[0] === 'Daisy', 'setKitNames keeps its own copy');
  const g = E.create(7, at(2026, 6, 10, 10), 'Koxa');
  g.kits.push({ id: 'k1', mother: 'liza', name: '', named: false, fem: true, coat: 'liza', born: g.t - 2 * D, trait: 'playful', solo: 0 });
  E.repair(g);
  ok(g.kits.length === 1 && g.kits[0].name === 'Kitten', 'repair names a nameless kitten in the language set (' + (g.kits[0] && g.kits[0].name) + ')');
  ok(E.setKitNames({ f: E.KIT_NAMES.f, m: E.KIT_NAMES.m, girl: 'Kočička', boy: 'Kocourek', kitten: 'Koťátko' }) === true && E.kitNames().kitten === 'Koťátko', 'back to the Czech names');
}

/* ---------- Play and memories (SPEC §14, user's wishes 2026-11-19) ---------- */
section('Play and memories: hide and seek, dreams, a catch, the leaf pile');
{
  const has = (ev, type, f) => ev.some(e => e.type === type && (!f || f(e)));
  const cnt = (ev, type, f) => ev.filter(e => e.type === type && (!f || f(e))).length;
  const key = ms => { const d = new Date(ms); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const T0 = at(2026, 6, 10, 10), HL = E.HIDE.len;
  // a cat hidden by hand at t (repair keeps a valid hide)
  const hidden = (seed, spot = 'curtain', t = T0) => {
    const st = E.create(seed, t, 'Koxa');
    st.hide = { spot, room: spot === 'wardrobe' ? 'hall' : 'living', since: t, until: t + HL };
    E.repair(st);
    return st;
  };

  // hide: the spots
  {
    const st = E.create(1, T0, 'Koxa');
    // every Koxa gets a free box in the obývák (§6b, merged 2026-11-23): it is a hiding spot at once
    ok(E.hideSpots(st).map(s => s.spot + ':' + s.room).join() === 'curtain:living,blanket:living,wardrobe:hall,box:living', 'a new Koxa: her free box in the obývák is the fourth spot');
    delete st.furniture.box;   // a box that is not placed (or sold)
    ok(E.hideSpots(st).map(s => s.spot + ':' + s.room).join() === 'curtain:living,blanket:living,wardrobe:hall', 'three spots without the box');
    st.owned.box = true; st.furniture.box = { room: 'kitchen', x: 0.3, y: 0.9 };
    ok(E.hideSpots(st).some(s => s.spot === 'box' && s.room === 'kitchen'), 'the box: in its room');
    st.furniture.box.room = 'garden';
    ok(!E.hideSpots(st).some(s => s.spot === 'box'), 'a box in the garden is no hiding spot');
  }
  // hide: found, missed, the boo, ended by another action, kept by the shop, gone while nobody watches
  {
    const st = hidden(2);
    ok(st.hide && st.hide.until === T0 + HL && E.health(st).hiding.spot === 'curtain', 'repair keeps a valid hide; health().hiding');
    const l0 = st.needs.love, f0 = st.needs.fun;
    const r = E.act(st, 'seek', { spot: 'curtain' }, T0 + 10000).events;
    ok(has(r, 'seekFound', e => e.spot === 'curtain' && e.secs === 10 && e.quick === true) && st.hide === null, 'found within 30 s: quick');
    ok(st.needs.love > l0 + 4.9 && st.needs.fun > f0 + 9.9, `quick: love +5, fun +10 (${l0} → ${st.needs.love}, ${f0} → ${st.needs.fun})`);
    invariants(st, 'found');
    const s2 = hidden(2), l2 = s2.needs.love;
    const r2 = E.act(s2, 'seek', 'curtain', T0 + 60000).events;
    ok(has(r2, 'seekFound', e => e.secs === 60 && e.quick === false) && s2.needs.love > l2 + 2.9 && s2.needs.love < l2 + 3.1, 'found after a minute: love +3');
    const s3 = hidden(3, 'wardrobe');
    E.act(s3, 'water', null, s3.t);   // the first act of the day was made (st.day.acted)
    E.repair(s3); s3.hide = { spot: 'wardrobe', room: 'hall', since: s3.t, until: s3.t + HL };
    const before = JSON.stringify(s3), m = E.act(s3, 'seek', { spot: 'blanket' }, s3.t).events;
    ok(m.length === 1 && m[0].type === 'seekMiss' && m[0].spot === 'blanket' && JSON.stringify(s3) === before, 'a wrong spot: seekMiss, nothing changes');
    ok(has(E.act(s3, 'seek', { spot: 'moon' }, s3.t).events, 'refused', e => e.reason === 'noSpot') && s3.hide, 'an unknown spot: refused (noSpot), still hidden');
    ok(has(E.act(E.create(4, T0, 'K'), 'seek', 'curtain', T0).events, 'refused', e => e.reason === 'notHiding'), 'nobody hides: refused (notHiding)');
    // the boo after 150 s (30-second ticks, as the UI)
    const b = hidden(5), fb = b.needs.fun, all = [];
    for (let t = T0 + 30000; t <= T0 + 180000; t += 30000) all.push(...E.advance(b, t).events);
    ok(cnt(all, 'unhide', e => e.boo === true && e.spot === 'curtain') === 1 && b.hide === null && b.needs.fun > fb + 2.8, 'after 150 s she jumps out (boo, fun +3)');
    ok(all.findIndex(e => e.type === 'unhide') === all.length - 1 || all.slice(all.findIndex(e => e.type === 'unhide') + 1).every(e => e.type !== 'unhide'), 'one boo');
    // another action: unhide first, then the action
    const c = hidden(6), ce = E.act(c, 'call', null, T0 + 5000).events;
    ok(ce[0].type === 'unhide' && ce[0].by === 'call' && ce.slice(1).some(e => ['come', 'callSlow', 'ignore'].includes(e.type)) && c.hide === null, 'a call: unhide { by: call } first, then the call');
    const p = hidden(7), pe = E.act(p, 'pickUp', null, T0 + 5000).events;
    ok(pe[0].type === 'unhide' && pe[0].by === 'pickUp' && !p.hide, 'picking her up ends it');
    const sh = hidden(8); sh.pamlsky = 50;
    ok(!has(E.act(sh, 'buy', 'pouch5', T0 + 5000).events, 'unhide') && sh.hide, 'the shop does not end it');
    ok(has(E.act(sh, 'feed', 'kibble', T0 + 6000).events, 'unhide', e => e.by === 'feed') && !sh.hide, 'a pour ends it');
    const w = hidden(9), we = E.advance(w, T0 + 2 * H).events;
    ok(w.hide === null && !has(we, 'unhide'), 'not watching: the hide ends silently');
    const cb = hidden(10); E.advance(cb, T0 - H);
    ok(cb.hide && cb.hide.since === T0 - H && cb.hide.until === T0 - H + HL, 'clock back: the hide moves with it');
    invariants(cb, 'hide after the clock went back');
  }
  // hide: she starts by herself only while watching, by day, at most 3 a day and 30 min apart
  {
    let days = 0, total = 0, maxDay = 0, badHour = 0, badGap = 0, badState = 0, first = null;
    for (let seed = 1; seed <= 40; seed++) {
      const st = E.create(seed, at(2026, 6, 9, 7), 'Koxa'); E.advance(st, at(2026, 6, 10, 7));   // a day at home first (unwatched)
      let last = 0, n = 0;
      for (let t = st.t + 10 * MIN; t <= at(2026, 6, 11, 7); t += 10 * MIN) {
        const hr = new Date(t).getHours(), mi = new Date(t).getMinutes(), before = clone(st);
        const ev = E.advance(st, t).events;
        for (const e of ev) {
          if (e.type !== 'hide') continue;
          n++; total++;
          if (!first && !before.hide) first = { before, t };
          if (hr < 8 || hr >= 21) badHour++;
          if (last && t - last < 30 * MIN) badGap++;
          if (!st.hide || st.asleep || st.out || st.yard || st.lap || st.held) badState++;
          last = t;
        }
        if ([8, 13, 18].includes(hr) && mi === 0) basicCare(st, t);
      }
      days++; maxDay = Math.max(maxDay, n);
    }
    console.log(`  hide and seek: ${(total / days).toFixed(2)} a watched day (most ${maxDay})`);
    ok(total / days >= 1 && total / days <= 3 && maxDay <= 3, `about 1–3 a watched day, never more than 3 (${(total / days).toFixed(2)}, most ${maxDay})`);
    ok(badHour === 0 && badGap === 0 && badState === 0, `by day, 30 min apart, at home and free (${badHour}, ${badGap}, ${badState})`);
    // the same advance with one condition changed: no hide
    const F = first, again = c => E.advance(c, F.t).events;
    ok(F && has(again(clone(F.before)), 'hide'), 'the found moment: the same advance hides her again');
    const k0 = key(F.t);
    const variants = {
      asleep: c => { c.asleep = true; c.sleepAt = c.t; c.wakeAt = c.t + 2 * H; c.needs.food = Math.max(c.needs.food, 50); c.needs.water = Math.max(c.needs.water, 50); },   // not woken by hunger
      garden: c => { c.yard = { since: c.t, snow: false, tree: null }; },
      lap: c => { c.lap = { since: c.t, annoy: 0, doze: true, pet: c.t, dozeAt: c.t }; },   // dozing: she stays
      held: c => { c.held = true; c.heldAt = c.t; },
      scared: c => { c.scared = c.t + H; },
      cross: c => { c.tease.kind = 'cross'; c.tease.until = c.t + 15 * MIN; },
      ill: c => { c.ill = { kind: 'fleas', since: c.t }; },
      visitor: c => { c.visit = { id: 'mourek', since: c.t, until: c.t + H, gain: 0 }; },
      walk: c => { c.out = { since: c.t, until: c.t + 3 * H, walk: true, byPlayer: true }; },
      threeToday: c => { c.hides = { key: k0, n: 3, at: c.t - 2 * H }; },
      newCat: c => { c.born = c.t - 20 * H; },
      lastAt15MinAgo: c => { c.hides = { key: k0, n: 1, at: c.t - 15 * MIN }; },
      paybackDue: c => { c.tease.pay = { kind: 'shelf', at: c.t + 30 * MIN }; },
      tired: c => { c.needs.energy = 20; },
    };
    for (const [name, f] of Object.entries(variants)) {
      const c = clone(F.before); f(c); E.repair(c);
      const ce = again(c);
      ok(!has(ce, 'hide'), `no hide when ${name} (${ce.map(e => e.type).join()})`);
    }
    const nw = clone(F.before), nev = E.advance(nw, F.t + 2 * H).events;
    ok(!has(nev, 'hide') && nw.hide === null, 'no hide in an advance nobody watches');
  }
  // Schovávaná (the minigame): the score, the treats, the daily cap shared with the others
  {
    ok(E.hideScore(5, 30) === 12 && E.hideScore(5, 200) === 5 && E.hideScore(0, 0) === 0 && E.hideScore(10, 0) === 30 && E.hideScore('x', 5) === 0 && E.hideScore(3, NaN) === 3,
      'hideScore: 3 a round found, −1 per 10 s, at least 1 a round');
    const st = hidden(11); st.pamlsky = 0;
    const r = E.minigameResult(st, 'hide', { found: 5, secs: 30 }, T0 + 5000).events;
    ok(r[0].type === 'unhide' && r[0].by === 'minigame' && has(r, 'earned', e => e.n === 6 && e.game === 'hide') && st.pamlsky === 6 && st.records.hide.best === 12,
      'the minigame ends a hide; 5 rounds in 30 s: 6 pamlsků, a record of 12');
    ok(has(E.minigameResult(st, 'hide', { found: 10, secs: 0 }, T0 + 6000).events, 'earned', e => e.n === 8), 'at most 8 a game');
    ok(!has(E.minigameResult(st, 'hide', { found: 'x', secs: 5 }, T0 + 7000).events, 'earned') && !has(E.minigameResult(st, 'hide', null, T0 + 7000).events, 'earned'), 'garbage earns nothing');
    st.earnDay.n = 28;
    const cap = E.minigameResult(st, 'hide', 12, T0 + 8000).events;
    ok(has(cap, 'earned', e => e.n === 2) && has(cap, 'capReached') && st.earnDay.n === 30, 'the 30 a day are shared with the other minigames');
    invariants(st, 'hide minigame');
  }

  // dreams: what she lived through today and yesterday
  {
    const st = E.create(12, T0, 'Koxa');
    ok(JSON.stringify(st.mem) === JSON.stringify({ today: { birds: 0, cats: [], toy: null, fav: false, walk: false, food: null }, prev: { birds: 0, cats: [], toy: null, fav: false, walk: false, food: null } }), 'a new cat has empty memories');
    ok(E.dream(st, T0) === null, 'awake: no dream');
    E.act(st, 'play', 'ball', T0);
    const favOk = st.traits.toy === 'ball' ? st.mem.today.fav : !st.mem.today.fav;
    ok(st.mem.today.toy === 'ball' && favOk, 'a toy played with is remembered');
    E.act(st, 'play', st.traits.toy, T0 + 1000);
    ok(st.mem.today.toy === st.traits.toy && st.mem.today.fav, 'her favourite toy too');
    st.pamlsky = 5; E.act(st, 'treat', null, T0 + 2000);
    ok(st.mem.today.food === 'treat', 'a treat');
    const fv = E.create(13, T0, 'Koxa'); fv.needs.food = 30; fv.pamlsky = 20; feedNow(fv, fv.traits.favFood, T0);
    ok(fv.mem.today.food === fv.traits.favFood, 'her favourite food, once eaten');
    const wk = friend(E.create(14, T0, 'Koxa')); E.act(wk, 'letOut', null, T0); E.act(wk, 'letIn', null, T0 + H);
    ok(wk.mem.today.walk, 'a walk');
    const g = E.create(15, at(2026, 6, 10, 9), 'Koxa');
    g.owned.birdFeeder = true; g.furniture.birdFeeder = { room: 'garden', x: 0.5, y: 0.5 };
    E.act(g, 'goGarden', null, g.t);
    for (let i = 1; i <= 3; i++) E.advance(g, g.t + 10 * MIN);
    ok(g.mem.today.birds >= 29.9 && g.mem.today.birds <= 30.1 || g.yard === null || g.yard.tree, `minutes at the bird feeder (${g.mem.today.birds})`);
    g.visit = { id: 'mourek', since: g.t, until: g.t + H, gain: 0 }; E.repair(g);
    E.advance(g, g.t + 5 * MIN);
    ok(g.mem.today.cats.includes('mourek') || !g.yard, 'a neighbour cat she saw');
    invariants(g, 'memories');
    // midnight: today becomes yesterday
    const n = E.create(16, at(2026, 6, 10, 22, 30), 'Koxa'); n.mem.today.walk = true; n.mem.today.cats = ['liza']; E.repair(n);
    E.advance(n, at(2026, 6, 11, 1));
    ok(n.mem.prev.walk && n.mem.prev.cats.join() === 'liza' && !n.mem.today.walk && n.mem.today.cats.length === 0, 'at midnight today becomes yesterday');
    // asleep: a dream from the memories, the same for 15 minutes, changing between the slots, pure
    const d = E.create(17, T0, 'Koxa');
    d.mem.today = { birds: 45, cats: ['mourek'], toy: 'ball', fav: false, walk: true, food: 'treat' };
    d.mem.prev.cats = ['liza'];
    d.asleep = true; d.sleepAt = T0; d.wakeAt = T0 + 3 * H; E.repair(d);
    const j = JSON.stringify(d), dr = [];
    for (let s = 0; s < 12; s++) dr.push(E.dream(d, T0 + s * 15 * MIN + 30000));
    ok(JSON.stringify(d) === j, 'dream() changes nothing');
    ok(dr.every(x => x && E.DREAMS.includes(x.kind)), 'asleep: a dream of a known kind: ' + dr.map(x => x.kind + (x.id ? ':' + x.id : '')).join(' '));
    ok(dr.every((x, s) => JSON.stringify(E.dream(d, T0 + s * 15 * MIN + 14 * MIN)) === JSON.stringify(x)), 'the same dream for 15 minutes');
    const kinds = new Set(dr.map(x => x.kind)), rep = dr.filter((x, s) => s && JSON.stringify(x) === JSON.stringify(dr[s - 1])).length;
    ok(kinds.size >= 3 && rep <= 2, `the dreams change between slots (${kinds.size} kinds, ${rep} repeats)`);
    const ids = dr.filter(x => x.id).map(x => x.kind + ':' + x.id);
    ok(ids.every(x => ['cat:mourek', 'cat:liza', 'toy:ball', 'food:treat'].includes(x)), 'ids from her memories: ' + [...new Set(ids)].join(' '));
    const e = E.create(18, T0, 'Koxa'); e.asleep = true; e.sleepAt = T0; e.wakeAt = T0 + 3 * H; E.repair(e);
    const ek = new Set(); for (let s = 0; s < 20; s++) ek.add(E.dream(e, T0 + s * 15 * MIN).kind);
    ok([...ek].every(k => k === 'mouse' || k === 'food') && ek.size === 2, 'nothing remembered: a mouse or food');
    const lp = E.create(19, T0, 'Koxa'); lp.lap = { since: T0, annoy: 0, doze: true, pet: T0, dozeAt: T0 }; E.repair(lp);
    ok(E.dream(lp, T0 + MIN) && E.dream(lp, T0 + MIN).kind, 'dozing on the lap: she dreams');
    lp.lap.doze = false; lp.lap.dozeAt = 0;
    ok(E.dream(lp, T0 + MIN) === null, 'awake on the lap: no dream');
  }

  // a catch from a walk
  {
    let backs = 0, catches = 0, mice = 0, order = 0, longCatch = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const st = friend(E.create(seed, T0, 'Koxa'));
      E.act(st, 'letOut', null, T0);
      for (let t = T0 + 10 * MIN; t < T0 + 10 * H && st.out; t += 10 * MIN) {
        const ev = E.advance(st, t).events, b = ev.findIndex(e => e.type === 'back'), c = ev.findIndex(e => e.type === 'catch');
        if (b >= 0) backs++;
        if (c >= 0) { catches++; if (ev[c].kind === 'mouse') mice++; if (c > b && b >= 0 && (st.catch ? st.catch.kind === ev[c].kind : has(ev, 'catchSnub', e => e.kind === ev[c].kind))) order++; }
      }
      const l = friend(E.create(seed, T0, 'Koxa')); E.act(l, 'letOut', null, T0);
      if (has(E.advance(l, T0 + 10 * H).events, 'catch') || l.catch) longCatch++;
    }
    console.log(`  catches: ${catches} of ${backs} walks seen ending, ${mice} toy mice`);
    ok(catches / backs > 0.22 && catches / backs < 0.38 && mice / catches > 0.45 && mice / catches < 0.75, `about 30 % of the walks seen bring a catch, 60 % toy mice (${catches}/${backs}, ${mice})`);
    ok(order === catches, 'catch comes after back; st.catch waits (or, 2 min on in the same advance, the snub)');
    ok(longCatch === 0, 'back while nobody watches: no catch');
    // review fix 2026-11-19: the phone put away for under an hour (one watching advance in many steps): a catch or a hide
    // never starts and runs out unseen inside the batch, and a catch left waiting ends without a snub
    {
      let batchCatch = 0, batchHide = 0, snub = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const st = friend(E.create(seed, T0, 'Koxa')); E.act(st, 'letOut', null, T0);
        for (let t = T0 + 50 * MIN; t < T0 + 10 * H; t += 50 * MIN) { const ev = E.advance(st, t).events; if (has(ev, 'catch')) batchCatch++; if (has(ev, 'catchSnub')) snub++; }
        const h = E.create(seed, at(2026, 6, 9, 7), 'Koxa'); E.advance(h, at(2026, 6, 10, 8));
        for (let t = h.t + 50 * MIN; t <= at(2026, 6, 10, 20); t += 50 * MIN) { E.act(h, 'feed', 'kibble', t); E.act(h, 'water', null, t); if (has(E.advance(h, t + 30 * MIN).events, 'hide')) batchHide++; }
        const w = friend(E.create(seed, T0, 'Koxa')); w.catch = { kind: 'mouse', at: T0, until: T0 + E.CATCH.ms }; E.repair(w);
        if (has(E.advance(w, T0 + 30 * MIN).events, 'catchSnub') || w.catch) snub++;
      }
      ok(batchCatch === 0 && batchHide === 0 && snub === 0, `a batch of 30–50 min (phone put away): no catch, no hide, no snub (${batchCatch}, ${batchHide}, ${snub})`);
    }
    // praise: love +2, bond +1 once a day
    const mk = (seed, t) => { const s = E.create(seed, t, 'Koxa'); s.catch = { kind: 'cricket', at: t, until: t + E.CATCH.ms }; E.repair(s); return s; };
    const p = mk(20, T0), l0 = p.needs.love, b0 = p.bond;
    ok(p.catch && E.health(p).catch.kind === 'cricket', 'repair keeps a valid catch; health().catch');
    const pr = E.act(p, 'praise', null, T0 + 10000).events;
    ok(has(pr, 'praised', e => e.kind === 'cricket' && e.bond === true) && p.bond === b0 + 1 && p.needs.love > l0 + 1.9 && p.catch === null, 'praised: love +2, bond +1');
    p.catch = { kind: 'mouse', at: p.t, until: p.t + E.CATCH.ms };
    ok(has(E.act(p, 'praise', null, p.t + 1000).events, 'praised', e => e.bond === false) && p.bond === b0 + 1, 'a second catch the same day: no more bond');
    const nd = at(2026, 6, 11, 10); E.advance(p, nd); p.catch = { kind: 'mouse', at: nd, until: nd + E.CATCH.ms };
    ok(has(E.act(p, 'praise', null, nd).events, 'praised', e => e.bond === true), 'the next day bond again');
    ok(has(E.act(p, 'praise', null, nd).events, 'refused', e => e.reason === 'noCatch'), 'no catch: refused (noCatch)');
    invariants(p, 'praise');
    // unpraised: a short sulk, only while the player watches
    const s = mk(21, T0), all = [];
    for (let t = T0 + 30000; t <= T0 + 150000; t += 30000) all.push(...E.advance(s, t).events);
    const si = all.findIndex(e => e.type === 'catchSnub');
    ok(si >= 0 && all[si].kind === 'cricket' && all[si + 1].type === 'sulk' && E.health(s).sulk && s.tease.pay === null && s.catch === null, 'unpraised for 2 min: catchSnub, a sulk, no payback');
    invariants(s, 'snub');
    const q = mk(22, T0), qe = E.advance(q, T0 + 2 * H).events;
    ok(!has(qe, 'catchSnub') && !has(qe, 'sulk') && q.catch === null, 'not watching: it just passes');
    const cb = mk(23, T0); E.advance(cb, T0 - H);
    ok(cb.catch && cb.catch.at === T0 - H && cb.catch.until === T0 - H + E.CATCH.ms, 'clock back: the catch moves with it');
  }

  // the autumn leaf pile
  {
    const A = at(2026, 10, 14, 10);
    const st = E.create(24, A, 'Koxa');
    ok(E.leafPile(st, A) && !E.leafPile(st, at(2026, 7, 14, 10)) && !E.leafPile(st, at(2026, 12, 14, 10)) && E.leafPile(st, at(2026, 9, 1, 10)), 'a pile only in autumn (Sep–Nov)');
    ok(has(E.act(st, 'leafJump', null, A).events, 'refused', e => e.reason === 'notInGarden'), 'not in the garden: refused');
    E.act(st, 'goGarden', null, A);
    const f0 = st.needs.fun, r = E.act(st, 'leafJump', null, A + 1000).events;
    ok(has(r, 'leafJump', e => e.self === false) && st.leaves === A + 1000 && st.needs.fun > f0 + 2.9 && !E.leafPile(st, A + H), 'she jumps in: fun +3, the pile is scattered');
    ok(has(E.act(st, 'leafJump', null, A + 2000).events, 'refused', e => e.reason === 'noLeaves'), 'scattered: refused (noLeaves) the rest of the day');
    ok(E.leafPile(st, at(2026, 10, 15, 8)), 'raked up again the next day');
    invariants(st, 'leaf pile');
    const su = E.create(25, at(2026, 7, 14, 10), 'Koxa'); E.act(su, 'goGarden', null, su.t);
    ok(has(E.act(su, 'leafJump', null, su.t).events, 'refused', e => e.reason === 'noLeaves'), 'summer: no pile');
    // by herself: at most once a day, only while the player is with her
    let self = 0, many = 0, away = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = E.create(seed, at(2026, 10, 14, 9), 'Koxa');
      E.act(g, 'goGarden', null, g.t);
      let n = 0;
      for (let t = g.t + 10 * MIN; t <= at(2026, 10, 14, 17); t += 10 * MIN) {
        n += cnt(E.advance(g, t).events, 'leafJump', e => e.self === true);
        if (!g.yard && !g.out) E.act(g, 'goGarden', null, t);
      }
      self += n; if (n > 1) many++;
      const w = E.create(seed, at(2026, 10, 14, 9), 'Koxa'); E.act(w, 'goGarden', null, w.t);
      if (has(E.advance(w, at(2026, 10, 14, 17)).events, 'leafJump')) away++;
    }
    console.log(`  leaf pile: she jumped in by herself on ${self} of 40 autumn days in the garden`);
    ok(self >= 10 && many === 0 && away === 0, `by herself sometimes, at most once a day, never unwatched (${self}, ${many}, ${away})`);
  }

  // old saves, repair, probes
  {
    const st = E.create(26, T0, 'Koxa'), fresh = clone(st);
    for (const k of ['hide', 'hides', 'mem', 'catch', 'catchDay', 'leaves']) delete st[k];
    E.repair(st);
    ok(['hide', 'hides', 'mem', 'catch', 'catchDay', 'leaves'].every(k => JSON.stringify(st[k]) === JSON.stringify(fresh[k])), 'an old save without the new fields loads with the defaults');
    invariants(st, 'old save');
    const bad = (f, msg, check) => { const s = E.create(27, T0, 'Koxa'); f(s); E.repair(s); ok(check(s), msg); invariants(s, msg); };
    bad(s => { s.hide = { spot: 'curtain', room: 'hall', since: T0, until: T0 + HL }; }, 'a hide in the wrong room is dropped', s => s.hide === null);
    bad(s => { s.hide = { spot: 'curtain', room: 'living', since: T0, until: T0 + 5 * HL }; }, 'a hide of the wrong length is dropped', s => s.hide === null);
    bad(s => { delete s.furniture.box; s.hide = { spot: 'box', room: 'living', since: T0, until: T0 + HL }; }, 'the box without a box is dropped', s => s.hide === null);
    bad(s => { s.owned.box = true; s.furniture.box = { room: 'kitchen', x: 0.5, y: 0.5 }; s.hide = { spot: 'box', room: 'kitchen', since: T0, until: T0 + HL }; }, 'in the box in the kitchen: kept', s => s.hide && s.hide.room === 'kitchen');
    bad(s => { s.hide = { spot: 'curtain', room: 'living', since: T0, until: T0 + HL }; s.asleep = true; s.sleepAt = T0; }, 'asleep: no hide', s => s.hide === null);
    bad(s => { s.catch = { kind: 'bird', at: T0, until: T0 + E.CATCH.ms }; }, 'an unknown catch is dropped', s => s.catch === null);
    bad(s => { s.mem.today.cats = ['mourek', 'tom', 'mourek', 5, 'liza']; s.mem.prev = 'x'; s.mem.today.toy = 'stone'; s.mem.today.birds = -4; },
      'memories: unknown cats, toys and numbers are cleaned', s => s.mem.today.cats.join() === 'mourek,liza' && s.mem.prev.cats.length === 0 && s.mem.today.toy === null && s.mem.today.birds === 0);
    bad(s => { s.hides = { key: 20991231, n: 9, at: T0 + D }; s.leaves = T0 + D; s.catchDay = 'x'; }, 'future days and times are cleaned',
      s => s.hides.key === 0 && s.hides.n === 0 && s.hides.at === 0 && s.leaves === 0 && s.catchDay === 0);
    // probes stay exact with memories: the bird feeder, alone in the garden, a visitor
    let same = 0, all = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const s = E.create(seed, at(2026, 10, 2 + seed, 9), 'Koxa');
      s.owned.birdFeeder = true; s.furniture.birdFeeder = { room: 'garden', x: 0.5, y: 0.5 };
      s.mem.prev = { birds: 12, cats: ['liza'], toy: 'mouse', fav: true, walk: true, food: 'tuna' };
      E.act(s, 'goGarden', null, s.t); E.advance(s, s.t + 20 * MIN);
      const T = [], got = new Map();
      for (let h = 1.5; h <= 30; h += 1.5) T.push(s.t + h * H);
      E.advance(clone(s), T[T.length - 1], { at: T, fn: c => got.set(c.t, JSON.stringify(c)) });
      for (const t of T) { const c = clone(s); E.advance(c, t); all++; if (got.get(t) === JSON.stringify(c)) same++; }
    }
    ok(same === all, `probes equal their own advances with the memories (${same}/${all})`);
  }
}

/* ---------- Phase 4: Anička, paní Nováková's granddaughter, comes to see Koxa (st.kid) ---------- */
section('Anička');
{
  const hourOf = ms => { const d = new Date(ms); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
  const home19 = ms => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 19).getTime(); };
  const dayAt = (ms, h) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime(); };
  // a Koxa that lived a while, at home, fed, awake and content at t
  const koxa = (seed, t, o = {}) => {
    const s = E.create(seed, t - 2 * D, 'Koxa'); E.advance(s, t - 3 * H); careAt(s, s.t); E.advance(s, t);
    s.asleep = false; s.wakeAt = 0; s.wokeAt = t - H; s.napAt = t + 4 * H; s.sleepPlace = null; s.meal = null; s.drink = null; s.bowl = null;
    Object.assign(s.needs, { food: 90, water: 90, energy: 80, fun: 70, love: 80, litter: 100, coat: 90 }, o.needs || {});
    if (o.temper) s.traits.temper = o.temper;
    s.visit = null; s.guest = null; s.due = null;
    s.kid = { visits: 0, friend: o.friend || 0, met: 0, day: 0, owe: 0, diary: {}, visit: null };   // she has not been here yet
    E.repair(s);
    return s;
  };
  // she is due one minute later (as after an opening) and comes
  const come = s => { s.due = { who: 'kid', at: s.t + MIN }; return E.advance(s, s.t + MIN + 1000).events; };
  // watched minute ticks until she has gone (or `until`); f(s, events) after each
  const watch = (s, f, until = s.t + 2 * H, step = MIN) => { const all = []; for (let x = s.t + step; x <= until; x += step) { const e = E.advance(s, x).events; all.push(...e); if (f) f(s, e); if (!s.kid.visit && e.some(v => v.type === 'kidLeave')) break; } return all; };
  const day = (seed, w, from, h) => dayWith(E.create(seed, from, 'K'), w, from, h);

  // 1. her days: 10 Koxas × 8 weeks, advanced a day at a time while nobody watches (probes see every visit)
  const life = (seed, weeks) => {
    const st = E.create(seed, at(2026, 4, 6, 7), 'Koxa'), visits = new Map(), out = { arrivals: 0, maxDay: 0, bad: 0, cats: 0, visits };
    for (let d = 0; d < weeks * 7; d++) {
      const to = new Date(2026, 3, 7 + d, 7).getTime(), T = [];
      for (let x = st.t + 6 * H; x < st.t + 13 * H; x += 10 * MIN) T.push(x);
      const r = E.advance(st, to, { at: T, fn: c => { const V = c.kid.visit; if (V) { visits.set(V.since, { since: V.since, until: V.until, where: V.where }); if (c.visit || c.guest) out.bad++; } } });
      const n = r.events.filter(e => e.type === 'kidArrive').length;
      out.arrivals += n; out.maxDay = Math.max(out.maxDay, n); out.cats += r.events.filter(e => e.type === 'visitor').length;
      careAt(st, st.t);
      invariants(st, `Anička life ${seed}`);
    }
    out.st = st;
    return out;
  };
  let arrivals = 0, weeks = 0, cats = 0, bad = 0, maxDay = 0, window = 0, length = 0, wet = 0, fairHouse = 0, fair = 0, all = 0;
  for (let s = 1; s <= 10; s++) {
    const L = life(s, 8); arrivals += L.arrivals; weeks += 8; cats += L.cats; bad += L.bad; maxDay = Math.max(maxDay, L.maxDay);
    for (const v of L.visits.values()) {
      all++;
      const h = hourOf(v.since), len = (v.until - v.since) / MIN;
      if (h >= 13 && h < 18.5 && v.until <= home19(v.since)) window++;
      if (len >= 30 - 1e-9 && len <= 60 + 1e-9) length++;
      const sky = E.sky(v.since, L.st).w;
      if (['rain', 'storm', 'snow'].includes(sky)) { if (v.where !== 'house') wet++; } else { fair++; if (v.where === 'house') fairHouse++; }
    }
  }
  console.log(`  ${weeks} weeks: ${arrivals} visits (${(arrivals / weeks).toFixed(2)} a week), ${cats} cat visits, inside on ${fairHouse}/${fair} fair days`);
  // nobody watches: ×KID.away (2026-11-25), about a quarter of the 1–2 a week she comes to a player who is there
  ok(arrivals / weeks >= 0.2 && arrivals / weeks <= 0.6, `about 0.25–0.5 visits a week while nobody watches (${(arrivals / weeks).toFixed(2)})`);
  ok(all === arrivals && window === all && length === all, `every visit 13:00–18:30, home by 19:00, 30–60 min (${window}/${length}/${all})`);
  ok(maxDay <= 1, 'at most one visit a day');
  ok(bad === 0, 'never together with a neighbour cat or a guest');
  ok(wet === 0 && fairHouse > 0 && fairHouse < fair * 0.45, `rain, a storm or snow: always inside; a fair day inside now and then (${fairHouse}/${fair})`);

  // 2. garden or inside by the weather (forced at 14:00)
  let rainHouse = 0, rainN = 0, clearGarden = 0, clearN = 0;
  for (let s = 1; s <= 30; s++) {
    for (const [w, n] of [['rain', 'r'], ['clear', 'c']]) {
      const t = day(s, w, at(2026, 6, 1), 14); if (!t) continue;
      const k = koxa(s, t); come(k);
      if (!k.kid.visit) { ok(false, `seed ${s} ${w}: she came`); continue; }
      if (n === 'r') { rainN++; if (k.kid.visit.where === 'house') rainHouse++; } else { clearN++; if (k.kid.visit.where === 'garden') clearGarden++; }
    }
  }
  ok(rainN >= 10 && rainHouse === rainN && clearGarden >= clearN * 0.6 && clearGarden < clearN, `rain: inside ${rainHouse}/${rainN}; a clear day: the garden ${clearGarden}/${clearN}`);
  const real = (s, ch, temp) => { const h0 = Math.floor(s.t / H) * H - 2 * H; E.setWx(s, { city: 'praha', at: s.t, h0, w: ch.repeat(12), t: Array(12).fill(temp) }); };
  { const t = day(5, 'clear', at(2026, 1, 5), 14), k = koxa(5, t); real(k, 'c', -5); come(k); ok(k.kid.visit && k.kid.visit.where === 'house', 'a real frost (−5 °C): she rings and plays inside'); }
  { const t = day(6, 'clear', at(2026, 7, 5), 14), k = koxa(6, t); real(k, 'x', 24); come(k); ok(k.kid.visit && k.kid.visit.where === 'house', 'a real storm: inside'); }
  { const t = day(6, 'clear', at(2026, 7, 5), 14), k = koxa(6, t); come(k); E.setWx(k, null); const g = k.kid.visit.where === 'garden';
    if (g) { real(k, 'r', 15); const ev = watch(k); ok(ev.some(e => e.type === 'kidLeave' && e.reason === 'rain' && e.where === 'garden'), 'rain on a garden visit: she goes home'); } }

  // 3. the window, the day, the cats: forced arrivals that must not happen
  { const t = day(7, 'clear', at(2026, 6, 1), 10), k = koxa(7, t); come(k); ok(!k.kid.visit && !k.due, 'at 10:00: not her time, the due visit drops'); }
  { const t = day(7, 'clear', at(2026, 6, 1), 18) + 40 * MIN, k = koxa(7, t); come(k); ok(!k.kid.visit, 'after 18:30: too late'); }
  { const t = day(7, 'clear', at(2026, 6, 1), 14), k = koxa(7, t); come(k); const v1 = k.kid.visits; watch(k); E.advance(k, k.t + 30 * MIN); come(k);
    ok(v1 === 1 && k.kid.visits === 1 && !k.kid.visit, 'one visit a day'); }
  { const t = day(7, 'clear', at(2026, 6, 1), 14), k = koxa(7, t); k.visit = { id: 'mourek', since: t, until: t + H, gain: 0 }; E.repair(k); come(k);
    ok(k.visit && !k.kid.visit, 'a neighbour cat is here: she does not come'); }
  { const t = day(7, 'clear', at(2026, 6, 1), 14), k = koxa(7, t); come(k); let catCame = false;
    watch(k, (s, e) => { if (e.some(v => v.type === 'visitor') && s.kid.visit) catCame = true; });
    for (let i = 0; i < 40 && !catCame; i++) { const c = koxa(100 + i, t); come(c); watch(c, (s, e) => { if (e.some(v => v.type === 'visitor') && s.kid.visit) catCame = true; }); }
    ok(!catCame, 'no cat comes while she is here (40 watched visits)'); }

  // 4. determinism: one long advance = 2-hour chunks; watched 1-, 5- and 10-minute ticks; a reload; probes
  let longSame = 0, longN = 0;
  for (let s = 1; s <= 12; s++) {
    for (let d = 0; d < 40; d++) {
      const t0 = new Date(2026, 4, 1 + d, 7).getTime(), base = koxa(s, t0);
      const a = clone(base), ea = E.advance(a, t0 + 22 * H).events;
      if (!ea.some(e => e.type === 'kidArrive')) continue;
      const b = clone(base), eb = []; for (let x = t0 + 2 * H; x <= t0 + 22 * H; x += 2 * H) eb.push(...E.advance(b, x).events);
      const kid = ev => JSON.stringify(ev.filter(e => e.type.startsWith('kid')));
      const noWant = x => JSON.stringify(Object.assign({}, x, { want: 0 }));   // st.want follows only at the end of an advance (as before)
      longN++; if (noWant(a) === noWant(b) && kid(ea) === kid(eb)) longSame++;
      break;
    }
  }
  ok(longN >= 10 && longSame === longN, `one 22-hour advance = eleven 2-hour ones, with her visit in it (${longSame}/${longN})`);
  let tickSame = 0, tickN = 0;
  for (let s = 1; s <= 12; s++) {
    const t = day(s, 'rain', at(2026, 6, 1), 12); if (!t) continue;   // rain: no cat comes
    const base = koxa(s, t), runs = [MIN, 5 * MIN, 10 * MIN].map(step => {
      const k = clone(base), list = [];
      for (let x = t + step; x <= t + 7 * H; x += step) for (const e of E.advance(k, x).events) if (e.type === 'kidArrive') list.push(JSON.stringify([k.kid.visit && k.kid.visit.since, k.kid.visit && k.kid.visit.until, e.where]));
      return list.join() + '|' + k.kid.visits;
    });
    if (runs[0].startsWith('|')) continue;
    tickN++; if (runs[0] === runs[1] && runs[1] === runs[2]) tickSame++;
  }
  ok(tickN >= 3 && tickSame === tickN, `watched in 1-, 5- or 10-minute ticks: the same arrival, place and length (${tickSame}/${tickN})`);
  {
    const t = day(3, 'clear', at(2026, 6, 1), 14), k = koxa(3, t, { friend: 2 }); E.act(k, 'goGarden', null, t); come(k);
    E.advance(k, k.t + 10 * MIN);
    const r = clone(k); E.repair(r); const c = clone(k);
    for (let x = k.t + MIN; x <= k.t + 70 * MIN; x += MIN) { E.advance(c, x); E.advance(r, x); }
    ok(JSON.stringify(c) === JSON.stringify(r), 'a reload in the middle of her visit changes nothing');
    const p = koxa(4, day(4, 'rain', at(2026, 6, 1), 12)), T = []; E.act(p, 'opened', null, p.t);
    for (let h = 1.5; h <= 9; h += 0.5) T.push(p.t + h * H);
    const got = new Map(); E.advance(clone(p), T[T.length - 1], { at: T, fn: c2 => got.set(c2.t, JSON.stringify(c2)) });
    let same = 0; for (const x of T) { const c2 = clone(p); E.advance(c2, x); if (got.get(x) === JSON.stringify(c2)) same++; }
    ok(same === T.length, `probes over her afternoon equal their own advances (${same}/${T.length})`);
  }

  // 5. what they do: every act reachable, Koxa asleep = wait, refusals and hiding, the caps
  const kinds = {}, outs = {}, hides = {};
  const record = e => { for (const v of e) if (v.type === 'kidAct') { kinds[v.kind] = (kinds[v.kind] || 0) + 1; if (v.out) outs[v.out] = 1; if (v.hide) hides[v.hide] = 1; } };
  let capOk = 0, capN = 0, gainOk = 0, woke = 0, asleepJoint = 0, waits = 0;
  const caps = E.KID.cap;
  for (let s = 1; s <= 40; s++) {
    const t = day(s, s % 3 ? 'clear' : 'rain', at(2026, 5, 1), 14); if (!t) continue;
    const garden = s % 2 === 0, k = koxa(s, t, { friend: s % 6, temper: E.TEMPERS[s % 3], needs: { energy: s % 4 ? 80 : 45 } });
    if (garden) E.act(k, 'goGarden', null, t);
    if (s % 10 === 9) { friend(k); E.act(k, 'letOut', null, t); }   // out on a walk: she plays alone
    if (s % 5 === 3) Object.assign(k.needs, { fun: 15, love: 15 });   // grumpy
    const f0 = k.kid.friend;
    record(come(k));
    record(watch(k, (x, e) => {
      const V = x.kid.visit;
      if (V) { capN++; if (V.fx.love <= caps.love + 1e-9 && V.fx.fun <= caps.fun + 1e-9 && V.fx.energy <= caps.energy + 1e-9) capOk++; }
      record(e);
      if (!x.yard && garden && !x.out && x.kid.visit && x.kid.visit.where === 'garden' && !(x.yard && x.yard.tree)) E.act(x, 'goGarden', null, x.t);
    }));
    if (k.kid.friend - f0 <= 0.5 + 1e-9) gainOk++;
  }
  // Koxa asleep in the house on a rainy afternoon: she waits, never wakes her
  for (let s = 1; s <= 15; s++) {
    const t = day(s, 'rain', at(2026, 6, 1), 14); if (!t) continue;
    const k = koxa(s, t); k.asleep = true; k.sleepAt = t - 10 * MIN; k.wakeAt = t + 3 * H; k.sleepPlace = 'bed'; E.repair(k);
    record(come(k));
    record(watch(k, (x, e) => {
      if (e.some(v => v.type === 'wake')) woke++;
      const V = x.kid.visit; if (V && V.act.with === 'koxa' && V.act.kind !== 'wait') asleepJoint++;
      if (V && V.act.kind === 'wait') waits++;
    }));
    if (!k.asleep) woke++;
  }
  ok(capN > 500 && capOk === capN, `a visit changes each need at most by its cap (${capOk}/${capN})`);
  ok(gainOk >= 30, `Koxa's liking grows at most ½ a visit (${gainOk})`);
  ok(woke === 0 && asleepJoint === 0 && waits > 50, `Koxa asleep: she waits by her (${waits} min) and never wakes her (woke ${woke}, other acts ${asleepJoint})`);
  // touchy and grumpy: she refuses and hides; playful, happy and fond of her: almost never
  const refusals = (temper, needs, friend0) => {
    let hide = 0, joint = 0;
    for (let s = 1; s <= 25; s++) {
      const t = day(s, 'rain', at(2026, 6, 1), 14); if (!t) continue;
      const k = koxa(s, t, { temper, friend: friend0, needs }); if (needs.fun < 30) k.wet = t + 2 * H;
      record(come(k)); watch(k, (x, e) => { record(e); for (const v of e) if (v.type === 'kidAct' && v.with === 'koxa') { joint++; if (v.kind === 'hide') hide++; } });
    }
    return { hide, joint };
  };
  const tg = refusals('touchy', { fun: 20, love: 20 }, 0), ph = refusals('playful', { fun: 90, love: 95 }, 5);
  console.log(`  hiding: touchy and grumpy ${tg.hide}/${tg.joint}, playful, happy and fond ${ph.hide}/${ph.joint}`);
  ok(tg.hide >= tg.joint * 0.2 && ph.hide <= ph.joint * 0.03, 'a touchy, grumpy Koxa hides from her; a happy, playful one hardly ever');
  { // up the tree in the garden with the player
    let stuck = 0;
    for (let s = 1; s <= 60 && !stuck; s++) {
      const t = day(s, 'clear', at(2026, 6, 1), 14); if (!t) continue;
      const k = koxa(s, t, { temper: 'touchy', needs: { fun: 20, love: 20 } }); k.wet = t + 2 * H; E.act(k, 'goGarden', null, t); come(k);
      if (!k.kid.visit || k.kid.visit.where !== 'garden') continue;
      watch(k, (x, e) => { record(e); if (e.some(v => v.type === 'climbStuck' && v.kid) && x.yard && x.yard.tree) stuck++; });
    }
    ok(stuck > 0, 'hiding in the garden with the player: she is up the tree (climbStuck { kid: true })');
  }
  console.log(`  acts: ${JSON.stringify(kinds)}, carry ${Object.keys(outs)}, hide ${Object.keys(hides)}`);
  ok(Object.keys(E.KID_ACTS).every(a => kinds[a] > 0) && outs.held && outs.wriggle && hides.tree && hides.chair,
    `every act reachable, carry held and wriggled free, hiding up the tree and under the armchair (missing: ${Object.keys(E.KID_ACTS).filter(a => !kinds[a]).join(', ')})`);

  // 6. the player and Anička: talk, the feather, a photo; the album
  {
    const t = day(9, 'rain', at(2026, 6, 1), 14), k = koxa(9, t, { temper: 'playful', friend: 4 });
    ok(E.act(k, 'kidTalk', null, t).events.some(e => e.type === 'refused' && e.reason === 'kidNotHere'), 'not here: kidTalk refused');
    come(k);
    const info = E.kid(k);
    ok(info.here && info.where === 'house' && info.visits === 1 && info.met === k.kid.visit.since, 'kid(st): here, where, visits, met');
    let prev = -1, twice = 0, lines = new Set();
    for (let i = 0; i < 40; i++) { const e = E.act(k, 'kidTalk', null, k.t + 1000).events.find(v => v.type === 'kidTalk'); if (e.line === prev) twice++; prev = e.line; lines.add(e.line); }
    ok(twice === 0 && lines.size >= 4 && [...lines].every(l => l >= 0 && l < E.KID.talk), `kidTalk: lines 0–${E.KID.talk - 1}, never the same twice (${lines.size} different)`);
    const c1 = clone(k), c2 = clone(k);
    ok(JSON.stringify(E.act(c1, 'kidTalk', null, k.t + 5000).events) === JSON.stringify(E.act(c2, 'kidTalk', null, k.t + 5000).events), 'kidTalk: the same moment, the same line');
    ok(E.act(k, 'kidFeather', { toy: 'featherWand' }, k.t + 1000).events.some(e => e.reason === 'toyNotOwned'), 'the feather wand only when owned');
    const fun0 = k.needs.fun, p1 = E.act(k, 'kidFeather', {}, k.t + 1000).events.find(e => e.type === 'kidPlay');
    ok(p1 && p1.toy === 'feather' && p1.koxa && k.needs.fun > fun0, 'the feather: they play together, fun +');
    ok(E.act(k, 'kidFeather', {}, k.t + 2000).events.some(e => e.reason === 'kidResting'), 'one game a minute');
    for (let i = 0; i < 20; i++) E.act(k, 'kidFeather', {}, k.t + MIN + 1000);
    ok(k.kid.visit.fx.fun <= E.KID.cap.fun + 1e-9 && k.kid.visit.fg <= 0.5, `the feather is capped (fun ${k.kid.visit.fx.fun}, liking +${k.kid.visit.fg})`);
    k.owned.flowerHat = true; k.clothes.hat = 'flowerHat'; E.repair(k);
    const environment = { weather: 'rain', temp: null, sunX: 0.6, treeDecor: 'colour', month: 6, day: 1, week: 0, holiday: [] };
    const n0 = k.album.length, ph = E.act(k, 'kidPhoto', { kpose: 'ribbon', environment }, k.t + 1000).events.find(e => e.type === 'photo');
    const p = k.album[k.album.length - 1], al = E.album(k);
    ok(ph && ph.kid && k.album.length === n0 + 1 && p.kid === true && p.kpose === 'ribbon' && p.room === 'living' && !p.nokoxa, 'kidPhoto: a record with kid and kpose in the album');
    ok(JSON.stringify(p.clothes) === JSON.stringify({ hat: 'flowerHat' }), 'photo with Annie saves the outfit');
    ok(JSON.stringify(p.environment) === JSON.stringify(environment), 'photo with Annie saves the environment');
    ok(al.kid && al.kid.photos.length === 1 && al.photos.every(x => !x.kid) && al.kid.visits === 1 && al.kid.met === k.kid.met, 'album(st).kid: her own part; the other photos without hers');
    const r = clone(k); E.repair(r); ok(JSON.stringify(r) === JSON.stringify(k), 'canonical with her photo');
    E.act(k, 'kidPhoto', null, k.t + 2000);
    ok(E.act(k, 'deletePhoto', { id: p.id }, k.t + 3000).events.some(e => e.type === 'photoDeleted') && E.album(k).kid.photos.length === 1, 'deletePhoto removes her photo too');
    const bad = clone(k); bad.album.push({ t: k.t, kid: true, kpose: 7, visitor: 'mourek', nokoxa: true }, { t: k.t, kid: 'yes', nokoxa: true }); E.repair(bad);
    const b1 = bad.album[bad.album.length - 2], b2 = bad.album[bad.album.length - 1];
    ok(!b1.kid && b1.visitor === 'mourek' && !b2.kid && !b2.nokoxa, 'repair: a photo is hers only with kid: true and no cat');
    const away = koxa(9, t, { friend: 4 }); friend(away); E.act(away, 'letOut', null, t); come(away);
    ok(away.kid.visit && E.act(away, 'kidPhoto', {}, away.t).events.find(e => e.type === 'photo') && away.album[away.album.length - 1].nokoxa === true, 'Koxa out: the photo is without her');
  }

  // 7. the Deníček: her first visit, Koxa likes her, she fell asleep on her lap
  {
    const k = koxa(21, at(2026, 6, 1, 12), { temper: 'playful' });
    let lap = 0, likes = 0;
    for (let d = 0; d < 30 && !(k.diary.kidLikes && k.diary.kidLap); d++) {
      const t = new Date(2026, 5, 2 + d, 14).getTime(); E.advance(k, t - 2 * H); careAt(k, k.t); E.advance(k, t);
      if (k.asleep) { k.asleep = false; k.wokeAt = t - H; k.napAt = t + 4 * H; k.wakeAt = 0; E.repair(k); }
      k.needs.energy = d % 2 ? 45 : 80;   // sleepy every other day
      k.wet = 0; E.repair(k);
      if (E.weather(t, k) !== 'rain') E.act(k, 'goGarden', null, t);
      come(k);
      watch(k, (x, e) => { if (x.kid.visit && x.kid.visit.where === 'garden' && !x.yard && !x.out) E.act(x, 'goGarden', null, x.t); });
      if (k.kid.friend >= 3 && !likes) likes = d + 1;
      if (k.diary.kidLap && !lap) lap = d + 1;
      E.advance(k, k.t + 2 * H);
    }
    const dy = E.diary(k), f = id => dy.find(e => e.id === id);
    console.log(`  Deníček: kidLikes after ${likes} visits, kidLap after ${lap}`);
    ok(f('kidFirst').found && ['garden', 'house'].includes(f('kidFirst').info.where), 'kidFirst: found, with where');
    ok(f('kidLikes').found && likes > 0 && f('kidLap').found && ['garden', 'house'].includes(f('kidLap').info.where), 'kidLikes (3 hearts) and kidLap reached');
    invariants(k, 'Anička diary');
  }

  // 7b. review fixes: the bowl ends being together; why Koxa did not join the feather; kidLap only asleep on her lap
  {
    const t0 = at(2026, 6, 1, 15);
    const visitAt = (k, where, kind) => {
      k.kid.visit = { since: k.t - MIN, until: k.t + 40 * MIN, where, act: { kind, since: k.t, with: 'koxa' }, fx: { love: 0, fun: 0, energy: 0 }, fg: 0, play: 0, talk: -1, noticed: k.t };
      k.kid.met = k.t - MIN; k.kid.visits = 1; k.kid.day = 0; E.repair(k); return k;
    };
    // the reviewer's repro: an indoor visit on the lap act, granules poured, food 20
    const m = visitAt(koxa(31, t0, { needs: { energy: 45, food: 20 } }), 'house', 'lap');
    ok(E.kid(m).koxa, 'on Anička\'s lap before the pour');
    E.act(m, 'feed', 'kibble', m.t + 1000);
    let both = 0, ate = 0;
    for (let m0 = m.t, x = m0 + 10000; x <= m0 + 6 * MIN; x += 10000) { E.advance(m, x); const h = E.health(m); if (h.eating || h.drinking) ate++; if (E.kid(m).koxa && (h.eating || h.coming || h.drinking)) both++; }
    ok(ate > 0 && both === 0, `food poured on Anička's lap: she goes to the bowl and is never with Anička meanwhile (${both} steps both, ${ate} eating)`);
    // kidPlay: why she did not play along
    const why = (k, f) => { f(k); return (E.act(k, 'kidFeather', {}, k.t + 1000).events.find(e => e.type === 'kidPlay') || {}).why; };
    const base = () => visitAt(koxa(32, t0), 'house', 'ribbon');
    ok(why(base(), () => {}) === undefined, 'she plays along: no reason');
    ok(why(base(), k => { k.out = { since: k.t, until: k.t + 2 * H, walk: true, byPlayer: true }; }) === 'away', 'out on a walk: away');
    ok(why(visitAt(koxa(32, t0), 'garden', 'ribbon'), () => {}) === 'elsewhere', 'Anička in the garden, Koxa inside: elsewhere');
    ok(why(base(), k => { k.asleep = true; k.sleepAt = k.t; k.wakeAt = k.t + H; k.napAt = 0; }) === 'asleep', 'asleep: asleep');
    ok(why(base(), k => { E.act(k, 'pickUp', null, k.t); }) === 'busy', 'held by the player: busy');
    ok(why(base(), k => { k.tease.kind = 'sulk'; k.tease.until = k.t + 3 * MIN; }) === 'noMood', 'sulking: noMood');
    // kidLap: not while she only lies there awake; found once she sleeps on Anička's lap
    const l = visitAt(koxa(33, t0, { needs: { energy: 80 } }), 'house', 'lap');
    E.advance(l, l.t + 50000);   // a lap lasts at least a minute
    ok(!l.diary.kidLap, 'awake on her lap: not in the Deníček yet');
    if (l.kid.visit && l.kid.visit.act.kind === 'lap') {
      l.asleep = true; l.sleepAt = l.t; l.wakeAt = l.t + H; l.napAt = 0;
      E.advance(l, l.t + 5000);
      ok(l.diary.kidLap && E.diary(l).find(e => e.id === 'kidLap').info.where === 'house', 'asleep on her lap: kidLap (house)');
    } else ok(false, 'the lap act lasted 50 seconds');
  }

  // 7c. a living Anička (2026-12-24): short acts, she lets Koxa be, a lap for an awake Koxa, the end of the act for the page
  {
    const t0 = at(2026, 6, 1, 14), put = (k, kind, o = {}) => {
      k.kid.visit = Object.assign({ since: k.t - MIN, until: k.t + 40 * MIN, where: 'house', act: Object.assign({ kind, since: k.t, with: E.KID_ACTS[kind].with ? 'koxa' : null }, o.act), fx: { love: 0, fun: 0, energy: 0 }, fg: 0, play: 0, talk: -1, noticed: k.t }, o.visit);
      k.kid.met = k.kid.visit.since; k.kid.visits = 1; k.kid.day = 0; E.repair(k); return k;
    };
    const nextAct = k => { const a0 = E.kid(k).actSince; for (let i = 0; i < 900; i++) { E.advance(k, k.t + 1000); const i2 = E.kid(k); if (!i2.here || i2.actSince !== a0) return i2; } return null; };
    let calm = 0, calmLet = 0, bad = 0, wr = 0, wrLet = 0, lapAwake = 0, letNext = 0, letN = 0;
    for (let s = 1; s <= 60; s++) {
      const k = put(koxa(s, t0 + s * 1000, { temper: 'huffy', friend: 1, needs: { energy: 80 } }), 'stroke');
      for (let i = 0; i < 25; i++) {
        const was = E.kid(k), n = nextAct(k); if (!n || !n.here || n.act === 'leave') break;
        if (n.act === 'lap' && k.needs.energy >= 60) lapAwake++;
        if (n.act === 'ribbon' && !n.with && !k.asleep && !k.meal && !k.drink) bad++;
        if (was.act === 'hide' && n.act !== 'letBe' && n.act !== 'wait' && n.act !== 'call') bad++;
        if (n.act === 'letBe') { calm++; if (was.with === 'koxa') calmLet++; }
        if (was.act === 'letBe') { letN++; if (n.with === 'koxa') letNext++; }
      }
      const w = put(koxa(s, t0), 'carry', { act: { out: 'wriggle' } }), n = nextAct(w); wr++;
      if (n.act === 'letBe' && Math.abs(n.actSince - t0 - 12000) <= 1) wrLet++;
    }
    ok(calm > 20 && calmLet > 0 && bad === 0, `Koxa's no: Anička lets her be (${calm}×), the ribbon alone only when Koxa is not there (${bad} wrong)`);
    ok(wrLet === wr, `a wriggle: free after 12 s, then she lets her be (${wrLet}/${wr})`);
    ok(letN > 20 && letNext >= letN * 0.5, `after letting her be she tries again (${letNext}/${letN})`);
    ok(lapAwake > 5, `a lap for a Koxa who is not sleepy too (${lapAwake})`);
    // actUntil is the moment the act changes; the goodbye is 30 s
    let hit = 0, n = 0, bye = 0, byes = 0;
    for (let s = 1; s <= 8; s++) {
      const k = put(koxa(s, t0), 'arrive', { act: { with: null }, visit: { until: t0 + 6 * MIN } });
      for (let g = 0; g < 700; g++) {
        const a = E.kid(k); E.advance(k, k.t + 1000); const b = E.kid(k);
        if (b.here && b.actSince !== a.actSince && a.with === b.with) { n++; if (Math.abs(b.actSince - a.actUntil) < 1) hit++; }
        if (b.act === 'leave' && a.act !== 'leave') { byes++; if (b.until - b.actSince === 30000 && b.actUntil === b.until) bye++; }
        if (!b.here) break;
      }
    }
    ok(n > 5 && hit === n, `actUntil: the act ends exactly then (${hit}/${n})`);
    ok(byes === 8 && bye === byes, `the goodbye takes 30 s (${bye}/${byes})`);
    // almost a whole visit in one advance = ten seconds at a time: the same acts at the same moments; the needs as good as the same
    let same = 0;
    for (let s = 1; s <= 6; s++) {
      const a = put(koxa(s, at(2026, 6, 1, 13), { friend: 2 }), 'arrive', { act: { with: null }, visit: { until: at(2026, 6, 1, 13) + 58 * MIN } }), b = clone(a);
      E.advance(a, a.t + 55 * MIN); for (let i = 0; i < 55 * 6; i++) E.advance(b, b.t + 10000);
      const A = a.kid.visit, B = b.kid.visit, near = (x, y, d) => Object.keys(x).every(n => Math.abs(x[n] - y[n]) <= d);
      if (A && B && JSON.stringify(A.act) === JSON.stringify(B.act) && A.fg === B.fg && near(A.fx, B.fx, 0.5) && near(a.needs, b.needs, 1)) same++;
      else console.log('  ', s, JSON.stringify([A && A.act, B && B.act, A && A.fx, B && B.fx, a.needs, b.needs]));
    }
    ok(same === 6, `an hour of her visit in one advance or in ten-second ones: the same act since the same moment, the same effects (${same}/6)`);
    // a save of 1.0.44 in the middle of a visit: an act older than the new lengths goes on
    const old = put(koxa(3, t0), 'stroke', { visit: { since: t0 - 10 * MIN }, act: { since: t0 - 6 * MIN } });
    E.advance(old, old.t + 1000); ok(old.kid.visit && E.kid(old).actSince > t0 - 6 * MIN, 'an older save with a long act: the next one begins');
    // the photo in the room she is in
    const ph = put(koxa(4, t0), 'stroke'); E.act(ph, 'kidPhoto', { room: 'kitchen' }, ph.t); E.act(ph, 'kidPhoto', { room: 'roof' }, ph.t);
    const L = ph.album.slice(-2).map(p => p.room); E.repair(ph);
    ok(L.join() === 'kitchen,living' && ph.album[ph.album.length - 2].room === 'kitchen', 'her photo is of the room she is in');
  }

  // 7d. what a visit looks like: 100 house visits of an awake Koxa, watched
  {
    const T = {}, C = {}; let all = 0, visits = 0, laps = 0;
    for (let s = 1; s <= 100; s++) {
      const t = at(2026, 6, 1, 14), k = koxa(s, t, { friend: s % 4 });
      k.kid.visit = { since: t, until: t + 45 * MIN, where: 'house', act: { kind: 'arrive', since: t, with: null }, fx: { love: 0, fun: 0, energy: 0 }, fg: 0, play: 0, talk: -1, noticed: t }; k.kid.visits = 1; k.kid.met = t; k.kid.day = 0; E.repair(k);
      let last = 0, lap = false; visits++;
      for (;;) {
        E.advance(k, k.t + 5000); const i = E.kid(k); if (!i.here) break;
        const id = i.act + (i.with ? '+' : ''); T[id] = (T[id] || 0) + 5; all += 5; if (i.actSince !== last) { last = i.actSince; C[id] = (C[id] || 0) + 1; }
        if (i.act === 'lap') lap = true;
      }
      if (lap) laps++;
    }
    const J = ['stroke+', 'ribbon+', 'carry+', 'lap+'], j = J.reduce((a, x) => a + (C[x] || 0), 0), pc = (a, b) => Math.round(a / b * 100);
    console.log(`  a house visit: ${Object.keys(T).sort((a, b) => T[b] - T[a]).map(x => `${x} ${pc(T[x], all)} % (${(C[x] / visits).toFixed(1)}×)`).join(', ')}; a lap in ${laps}/${visits}`);
    ok(C['stroke+'] >= j * 0.32 && T['ribbon+'] <= all * 0.28 && laps > visits * 0.5, `she strokes her most, the ribbon is not the main thing (stroke ${pc(C['stroke+'], j)} % of the acts, ribbon ${pc(T['ribbon+'], all)} % of the time)`);
  }

  // 8. repair, the clock moved back, a long absence
  {
    const t = day(11, 'clear', at(2026, 6, 1), 14), base = koxa(11, t); E.act(base, 'goGarden', null, t); come(base); E.advance(base, base.t + 10 * MIN);
    base.due = { who: 'mourek', at: base.t + 2 * MIN }; base.owe = 0; base.openAt = base.t - H;
    invariants(base, 'Anička repair base');
    ok(!!base.kid.visit, 'the base has her visit');
    const G = [null, 'x', NaN, Infinity, -1, 1e308, [], {}, true, 2 ** 53, { kind: 'x' }];
    const paths = [['kid'], ['due'], ['owe'], ['openAt'], ['kid', 'diary'], ['due', 'who'], ['due', 'at']];
    (function walk(o, p) { for (const k2 of Object.keys(o)) { paths.push(p.concat(k2)); if (o[k2] && typeof o[k2] === 'object') walk(o[k2], p.concat(k2)); } })(base.kid, ['kid']);
    let n = 0;
    for (const p of paths) for (const g of G) {
      const s = clone(base); let o = s; for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
      if (!o || typeof o !== 'object') continue;
      o[p[p.length - 1]] = g;
      try { E.repair(s); invariants(s, `kid repair ${p.join('.')} = ${String(g)}`); E.advance(s, s.t + 20 * MIN); E.act(s, 'kidTalk', null, s.t); E.act(s, 'opened', null, s.t + H); invariants(s, `after kid repair ${p.join('.')}`); n++; }
      catch (e) { ok(false, `kid repair ${p.join('.')} = ${String(g)} threw ${e.stack}`); }
    }
    console.log(`  ${n} broken Anička states repaired`);
    const w = clone(base); w.visit = { id: 'liza', since: w.t, until: w.t + H, gain: 0 }; E.repair(w);
    ok(w.visit && !w.kid.visit, 'repair: her visit next to a cat visit is dropped (never together)');
    const g2 = clone(base); g2.kid.visit.until = g2.kid.visit.since + 3 * H; g2.kid.visit.where = 'roof'; E.repair(g2);
    ok(!g2.kid.visit && g2.kid.visits === base.kid.visits, 'repair: an endless or nowhere visit is dropped, the rest kept');
    const g3 = clone(base); g3.kid.visit.act = { kind: 'carry', since: g3.t, with: 'koxa' }; E.repair(g3);
    ok(g3.kid.visit.act.kind === 'call' && g3.kid.visit.act.with === null, 'repair: carry without its outcome = call alone');
    const g4 = clone(base); g4.due = { who: 'kid', at: g4.t - MIN }; E.repair(g4); ok(g4.due === null, 'repair: a due guest in the past is dropped');
    const g5 = clone(base); g5.due = { who: 'tom', at: g5.t + MIN }; E.repair(g5); ok(g5.due === null, 'repair: an unknown due guest is dropped');
    const g6 = clone(base); g6.kid = 'x'; delete g6.due; delete g6.owe; delete g6.openAt; E.repair(g6);
    ok(JSON.stringify(g6.kid) === JSON.stringify({ visits: 0, friend: 0, met: 0, day: 0, owe: 0, diary: {}, visit: null }) && g6.due === null && g6.owe === 0 && g6.openAt === 0, 'an older save: a fresh st.kid, no due, nothing owed');
    // the clock moves back an hour in the middle of her visit: every moment moves with it
    const cb = clone(base), V0 = clone(cb.kid.visit), d0 = cb.due.at - cb.t;
    E.advance(cb, cb.t - H);
    ok(cb.kid.visit && cb.kid.visit.since === V0.since - H && cb.kid.visit.until === V0.until - H && cb.kid.visit.act.since === V0.act.since - H && cb.due.at - cb.t === d0,
      'the clock back: her visit and the due guest move with it');
    invariants(cb, 'kid clock back');
    E.advance(cb, cb.t + 5 * MIN); ok(!!cb.kid.visit, 'and her visit goes on');
    const aw = clone(base), ea = E.advance(aw, aw.t + 5 * D).events;
    ok(!aw.kid.visit && ea.some(e => e.type === 'kidLeave') && aw.due === null, 'a long absence: she has gone home, nothing due');
  }
}

/* ---------- Phase 4b: a guest when the game is opened; more visits while it is watched ---------- */
section('Visits at an opening');
{
  // the same opening = the same guest at the same moment (also after a reload); at most once in 1.5 hours
  let rolled = 0, due = 0, kidDue = 0, sameOk = 0, n = 0, redrew = 0;
  for (let s = 1; s <= 200; s++) {
    const t = at(2026, 6, 1 + (s % 28), 9 + (s % 9), s % 60), st = E.create(s, t - D, 'Koxa'); E.advance(st, t);
    st.visit = null; st.kid.visit = null; st.guest = null; E.repair(st);
    const a = clone(st), b = JSON.parse(JSON.stringify(st)); E.repair(b);
    E.act(a, 'opened', null, t); E.act(b, 'opened', null, t);
    n++; if (JSON.stringify(a.due) === JSON.stringify(b.due) && a.openAt === b.openAt) sameOk++;
    if (a.openAt === t) rolled++;
    if (a.due) {
      due++; if (a.due.who === 'kid') kidDue++;
      ok(a.due.at >= t + 30000 && a.due.at <= t + 3 * MIN, 'due 30 s – 3 min later');
      const c = clone(a); E.act(c, 'opened', null, t + 20000); ok(JSON.stringify(c.due) === JSON.stringify(a.due), 'a second opening keeps the guest due');
    }
    if (a.openAt === t && !a.due) { const c = clone(a); E.act(c, 'opened', null, t + H); ok(!c.due && c.openAt === t, 'again within 1.5 h: no new draw'); }
    if (a.openAt === t && !a.due) { const c = clone(a); E.act(c, 'opened', null, t + 2 * H); if (c.openAt === t + 2 * H) redrew++; }
  }
  console.log(`  200 openings by day: ${rolled} drew, ${due} guests due (${kidDue} Anička)`);
  ok(sameOk === n, 'the same opening gives the same guest at the same moment, also after a reload');
  ok(redrew > 20, `after 1.5 h an opening draws again (${redrew})`);
  ok(due > rolled * 0.5 && due < rolled * 0.7 && kidDue > 0, `about 60 % of the draws bring a guest (${due}/${rolled})`);
  { // a night opening: nothing; an opening with a visitor here: nothing
    const st = E.create(3, at(2026, 6, 3, 23), 'Koxa'); E.act(st, 'opened', null, st.t); ok(!st.due && !st.openAt, 'at night: no guest is drawn');
    const v = E.create(3, at(2026, 6, 3, 10), 'Koxa'); v.visit = { id: 'mourek', since: v.t, until: v.t + H, gain: 0 }; E.repair(v); E.act(v, 'opened', null, v.t);
    ok(!v.due && !v.openAt, 'a visitor here already: nothing drawn');
  }
  { // the due cat comes exactly then
    let ok1 = 0, tried = 0;
    for (let s = 1; s <= 300 && tried < 15; s++) {
      const t = at(2026, 6, 2 + (s % 20), 9, s % 60), st = E.create(s, t - D, 'Koxa'); E.advance(st, t); st.visit = null; st.kid.visit = null; E.repair(st);
      E.act(st, 'opened', null, t); if (!st.due || st.due.who === 'kid') continue;
      tried++;
      const D0 = st.due; let got = null;
      for (let x = t + MIN; x <= t + 4 * MIN && !got; x += MIN) for (const e of E.advance(st, x).events) if (e.type === 'visitor') got = e;
      if (got && got.id === D0.who && st.visit && st.visit.since === D0.at && st.owe === 0) ok1++;
    }
    ok(tried >= 10 && ok1 === tried, `the due cat comes at its moment (${ok1}/${tried})`);
  }

  // a player who opens the game 3× a day for 10 minutes (watched minute ticks), 10 Koxas × 4 weeks, against the same
  // Koxas nobody watches and nobody opens. 2026-11-25: most visits come while the player is there (×6 while watched,
  // ×0.25 while not, an opening brings a guest with 0.6); before it nobody watching saw 5.45 cats a week (11.25 with the
  // visitors' bowl) and Anička about 1.5 times, and about 30 % of fair openings brought a guest within 5 min
  const BEFORE = { false: { cats: 5.45, kid: 1.52 }, true: { cats: 11.25, kid: 1.45 } };
  const jit = (s, d, h) => (s * 7919 + d * 131 + h * 17) % 41;
  function player(seed, opens, bowl) {
    const st = E.create(seed, at(2026, 4, 1, 7), 'Koxa');
    if (bowl) { st.owned.visitorBowl = true; st.furniture.visitorBowl = { room: 'garden', x: 0.5, y: 0.8 }; }
    const r = { cats: 0, kid: 0, away: 0, eligible: 0, quick: 0 };
    const count = (ev, away) => { for (const e of ev) if (e.type === 'visitor' || e.type === 'kidArrive') { r[e.type === 'visitor' ? 'cats' : 'kid']++; if (away) r.away++; } };
    for (let d = 0; d < 28; d++) for (const h of [8, 13, 19]) {
      const to = new Date(2026, 3, 2 + d, h, jit(seed, d, h)).getTime();
      count(E.advance(st, to).events, true);   // while the player was away
      if (opens) {
        const fair = E.weather(to + 3 * MIN, st) !== 'rain' && E.weather(to, st) !== 'rain', free = !st.visit && !st.guest && !st.kid.visit && !st.due;
        count(E.act(st, 'opened', null, to).events);
        let got = false;
        for (let m = 1; m <= 10; m++) { const ev = E.advance(st, to + m * MIN).events; count(ev); if (m <= 3 && ev.some(e => e.type === 'visitor' || e.type === 'kidArrive')) got = true; }
        if (fair && free) { r.eligible++; if (got) r.quick++; }
      }
      count(E.act(st, 'feed', 'kibble', st.t).events); count(E.act(st, 'water', null, st.t).events); count(E.act(st, 'cleanLitter', null, st.t).events);
    }
    invariants(st, `player ${seed}`);
    return r;
  }
  for (const bowl of [false, true]) {
    const P = { cats: 0, kid: 0, away: 0, eligible: 0, quick: 0 }, B = { cats: 0, kid: 0 };
    for (let s = 1; s <= 10; s++) {
      const p = player(s, true, bowl), b = player(s, false, bowl);
      for (const k of Object.keys(P)) P[k] += p[k];
      B.cats += b.cats; B.kid += b.kid;
    }
    const wk = 40, was = BEFORE[bowl], all = P.cats + P.kid, cr = B.cats / wk / was.cats, kr = B.kid / wk / was.kid, nm = bowl ? 'bowl' : 'no bowl';
    console.log(`  ${bowl ? 'with' : 'without'} the visitors' bowl: a guest within 3 min of ${P.quick}/${P.eligible} fair openings; the player saw ${all - P.away} of ${all} guests (${P.away} came while away); cats ${(P.cats / wk).toFixed(2)} a week, Anička ${(P.kid / wk).toFixed(2)}; nobody watching: cats ${(B.cats / wk).toFixed(2)} (×${cr.toFixed(2)} of before), Anička ${(B.kid / wk).toFixed(2)} (×${kr.toFixed(2)})`);
    ok(P.eligible > 100 && P.quick >= P.eligible * 0.45, `${nm}: about half of the fair openings by day bring a guest within 3 min (${P.quick}/${P.eligible})`);
    ok(cr >= 0.15 && cr <= 0.4, `${nm}: cat visits nobody watches about a quarter of before (×${cr.toFixed(2)})`);
    ok(kr >= 0.1 && kr <= 0.45 && B.kid > 0, `${nm}: Anička's visits nobody watches about a quarter of before (×${kr.toFixed(2)})`);
    ok(P.away * 3 < all, `${nm}: the player misses few guests (${P.away} of ${all} came while away)`);
    ok(P.kid / wk >= 0.7 && P.kid / wk <= 2.5, `${nm}: the player sees Anička about once or twice a week (${(P.kid / wk).toFixed(2)})`);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
