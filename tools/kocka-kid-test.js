#!/usr/bin/env node
// Tests Anička on the whole page with a fake DOM (SPEC §8c, the director KD in games/kocka/index.html): she goes to Koxa by
// herself and strokes her, never jumps from place to place, lets Koxa eat and be alone, follows her through the rooms, the
// player always wins at once, a short goodbye, and she is where she should be after a gap, a reload or a resize.
//   node tools/kocka-kid-test.js            the game
//   node tools/kocka-kid-test.js --file X   another copy of its index.html
// Only Node's built-in modules. Exit code 1 when a test fails.
'use strict';
const assert = require('assert');
const { open, runTests } = require('./kocka-life-test.js');

const T = new Date(2026, 5, 15, 15, 0).getTime(), KC = 1.06, SPEED = 95;
const kid = p => p.K.kid, her = p => { const k = p.k(); return { x: k.bx + 100 * KC * k.sc, y: k.by + 186 * KC * k.sc }; };
const content = p => { const n = p.st().needs; for (const k of Object.keys(n)) n[k] = Math.max(n[k], 85); };
const food = p => { const n = p.st().needs; for (const k of ['food', 'water', 'litter', 'love', 'fun']) n[k] = 90; };   // nothing wakes her or calls her away
// her nap comes from the engine itself, with its 'sleep' event
function doze(p) {
  const st = p.st(), A = p.K.events.length; st.needs.energy = 15; st.napAt = st.t + 2000; st.playAt = 0; let asleep = false;
  p.frames(70000, () => { food(p); if (!p.K.E.health(p.st()).asleep) p.st().needs.energy = 15; asleep = p.K.E.health(p.st()).asleep; return !asleep; });
  assert(asleep && p.K.events.slice(-20).some(e => e.type === 'sleep'), 'she fell asleep by herself ' + A);
}
// she is here (act kind), Koxa calm on the rug; the engine's sky is dry, so a garden visit stays
function visit(where = 'house', kind = 'arrive', q = {}, out) {
  const p = open({ at: T, ...q }); p.frames(3000); p.calm();
  const st = p.st(); if (q.seed) st.seed = q.seed * 977; st.kid.friend = q.friend === undefined ? 2 : q.friend; st.traits.temper = q.temper || 'playful'; st.napAt = st.t + 5 * 3600000; if (q.nobox) delete st.furniture.box;
  p.K.E.setWx(st, { city: 'praha', at: st.t, h0: Math.floor(st.t / 3600000) * 3600000 - 7200000, w: 'c'.repeat(24), t: Array(24).fill(18) });
  if (where === 'garden') { p.K.go('garden', 1); p.K.state.K.idle = { p: { room: 'garden', pose: 'sit', fx: 170, fy: 490 }, until: p.t + 1e8 }; p.K.settle(); p.K.state.K.idle.until = p.t + 1e8; }
  p.K.life(false); p.K.forceKid(where, kind, out); p.frames(100); return p;
}
// the next act of the visit now
const next = (p, kind, out) => { p.K.forceKid(kid(p).where, kind, out); p.frames(100); };
const until = (p, ms, ok, what) => { const t0 = p.t; let yes = false; p.frames(ms, () => { content(p); yes = !!ok(); return !yes; }); assert(yes, `${what} within ${ms / 1000} s: ${JSON.stringify([kid(p).act, kid(p).beat, kid(p).room, kid(p).pose, kid(p).at, p.K.her, p.k().pose])}`); return p.t - t0; };
const petting = p => until(p, 30000, () => kid(p).pet, 'she strokes her');
const inArms = p => until(p, 30000, () => kid(p).hold && kid(p).pose === 'hold', 'in her arms');
const onHerLap = p => until(p, 40000, () => kid(p).onLap && kid(p).pose === 'sit' && kid(p).beat === 'lap', 'on her lap');
const free = p => { const k = p.k(); assert(!(k.act && k.act.kind === 'kid'), 'Koxa is free'); const o = kid(p).opts; assert(!kid(p).pet && !o.layered && !o.lapCat && !kid(p).hold && !kid(p).onLap, 'her hands are empty ' + JSON.stringify(o)); };
// no jump: between two frames she moves as far as she can walk (a hop onto a seat or off it apart)
function steady(p) {
  let was = null;
  return () => {
    const k = kid(p); if (!k.shown || !k.at) { was = null; return; }
    if (was && was.room === k.room && !was.seat && !k.seat && !/sit|bend/.test(was.pose + k.pose)) { const d = Math.hypot(k.at.x - was.x, k.at.y - was.y); assert(d <= SPEED * 1.6 * 0.05 + 2, `a jump of ${d.toFixed(0)} from ${was.x.toFixed(0)},${was.y.toFixed(0)} (${was.beat} ${was.pose}) to ${JSON.stringify(k.at)} (${k.beat} ${k.pose})`); }
    was = { x: k.at.x, y: k.at.y, room: k.room, pose: k.pose, seat: k.seat, beat: k.beat };
  };
}
const go = (p, to) => { const L = p.K.places(); while (p.K.view !== to) { const i = L.indexOf(p.K.view), d = Math.sign(L.indexOf(to) - i); p.K.go(L[i + d], d); } };

const TESTS = {
  'a house visit: she comes in, goes to Koxa and strokes her; never frozen, never a jump'() {
    let strokes = 0, beats = new Set();
    for (let s = 1; s <= 12; s++) {
      const p = visit('house', 'arrive', { seed: s * 31 }), ok = steady(p); let near = 1e9, still = p.t, was = '', worst = 0, wb = '';
      p.frames(8 * 60000, () => {
        content(p); ok(); const k = kid(p); if (!k.at) return;
        beats.add(k.beat);
        if (k.room === p.K.her && k.pose !== 'walk') near = Math.min(near, Math.abs(k.at.x - her(p).x)); if (k.pet) strokes++;
        const now = [k.room, k.pose, k.flip, Math.round(k.at.x), Math.round(k.at.y), JSON.stringify(k.opts), k.kNeed && p.key()].join();
        if (now !== was) { was = now; still = p.t; } else if (p.t - still > worst) { worst = p.t - still; wb = k.beat; }
      });
      assert(near < 130, `seed ${s}: she came to Koxa (${near.toFixed(0)})`); assert(worst <= 12000, `seed ${s}: ${worst / 1000} s without a change (${wb})`);
    }
    assert(strokes > 12 * 200, 'she strokes her in the visits'); for (const b of ['arrive', 'stroke', 'ribbon', 'carry', 'lap']) assert(beats.has(b), b + ' of ' + [...beats]);
  },
  'she offers her hand and Koxa smells it before she is stroked'() {
    const p = visit('house', 'stroke'), seen = []; p.frames(20000, () => { const s = kid(p).pose + (kid(p).opts.palm ? '+palm' : '') + ' ' + p.k().pose + (p.k().opts.nose ? '+nose' : ''); if (s !== seen[seen.length - 1]) seen.push(s); return !kid(p).pet; });
    assert(seen.includes('crouch+palm sit+nose'), seen.join(' | ')); assert(!seen.some(x => /walk$/.test(x)), 'Koxa stays where she sits: ' + seen.join(' | ')); assert(kid(p).pet);
  },
  'the arm never hangs in the air: her hand is on Koxa only when Koxa lies there'() {
    for (const w of ['house', 'garden']) { const p = visit(w, 'stroke'); petting(p); p.frames(20000, () => { content(p); if (kid(p).pet) { const d = Math.abs(her(p).x - kid(p).at.x); assert(p.k().pose === 'loaf' && !p.k().walking && d > 60 && d < 130, `${w} ${p.k().pose} ${d}`); } }); }
  },
  // any beat after any other: her pose and Koxa's belong to the beat that runs, not to the one before
  'after the wave she comes to Koxa and holds out her hand within a few seconds'() {
    for (let s = 1; s <= 6; s++) { const p = visit('house', 'arrive', { seed: s * 7 }); let t0 = 0, t1 = 0; p.frames(40000, () => { content(p); const k = kid(p); if (k.pose === 'wave') t0 = p.t; if (t0 && !t1 && k.opts.palm) t1 = p.t; return !t1; }); assert(t1 && t1 - t0 < 4500, `seed ${s}: ${(t1 - t0) / 1000} s`); }
  },
  'every pair of beats: the pose fits the beat'() {
    const KINDS = ['arrive', 'stroke', 'ribbon', 'carry', 'lap', 'letBe', 'hide', 'call'], own = { ribbon: /^(ribbon|ribbonAlone|feather)$/, back: /^(window|apart|carry)$/, wave: /^(arrive|bye|train)$/, call: /^seek$/, whisper: /^peek$/ };
    for (const a of KINDS.filter(x => x !== 'arrive')) for (const b of KINDS.filter(x => x !== 'arrive')) for (const ms of a === b ? [] : [5000, 21000]) {
      const p = visit('house', a), what = `${a} (${ms / 1000} s) then ${b}: `; p.frames(ms, () => content(p)); next(p, b); const t0 = p.t;
      p.frames(22000, () => {
        content(p); if (kid(p).act !== b) return false; const k = kid(p), c = p.k(), say = () => what + JSON.stringify([k.beat, k.pose, k.opts, c.pose, c.act && c.act.kind, (p.t - t0) / 1000]);
        if (p.t - t0 > 1500 && own[k.pose]) assert(own[k.pose].test(k.beat), say());
        if (k.pet || k.opts.palm || k.opts.grab || k.opts.rest) assert.equal(k.pose, 'crouch', say());
        if (k.pet) assert(k.opts.layered && c.pose === 'loaf', say());
        if (k.onLap) assert(k.pose === 'sit' && /^lap/.test(c.pose), say());
        if (k.hold && !/bend|crouch/.test(k.pose)) assert(/^(hold|walk|front)$/.test(k.pose) || k.pose === 'sit', say());
        if (p.t - t0 > 1500 && /^(stalk|pounce)$/.test(c.pose) && !c.walking) assert.equal(k.beat, 'ribbon', say());
      });
      if (b === 'stroke') { until(p, 25000, () => kid(p).pet || kid(p).act !== 'stroke', what + 'she strokes her'); if (kid(p).pet) assert.equal(kid(p).pose, 'crouch'); }
    }
  },
  'into her arms, to the window and down again; Koxa goes with her all the way'() {
    const p = visit('house', 'carry'); p.st().seed = 3; inArms(p); let far = 0;
    p.frames(60000, () => { content(p); const k = kid(p); if (k.hold && k.pose !== 'bend') far = Math.max(far, Math.abs(p.k().bx + 100 * KC * p.k().sc - k.at.x)); return k.act === 'carry'; }); next(p, 'letBe'); until(p, 6000, () => !kid(p).hold, 'put down'); assert(p.K.kid.room === 'living'); assert(far < 190, 'Koxa beside her ' + far);   // the fake page draws the end of a move at once
  },
  'Koxa wriggles free: down at once, she goes off and washes, Anička lets her be'() {
    const p = visit('house', 'carry', {}, 'wriggle'); inArms(p); until(p, 6000, () => p.k().pose === 'wriggle', 'she wriggles'); until(p, 4000, () => !kid(p).hold, 'put down');
    until(p, 6000, () => p.k().pose === 'groom', 'she washes'); free(p); until(p, 6000, () => kid(p).act === 'letBe', 'left alone'); p.frames(8000, () => { content(p); assert(!kid(p).hold, 'not up again'); });
  },
  'letBe: at least 130 from Koxa and never over her, else in another room'() {
    for (let s = 1; s <= 14; s++) {
      const room = ['living', 'kitchen', 'hall'][s % 3], p = s % 2 ? visit('house', 'carry', { seed: s * 13 }, 'wriggle') : visit('house', 'letBe', { seed: s * 13 });
      if (s % 2) until(p, 30000, () => kid(p).act === 'letBe', 'wriggled free'); else { go(p, room); p.K.state.G.her = room; p.k().idle = { p: { room, pose: 'sit', fx: 110 + s * 13, fy: 550 }, until: p.t + 1e8 }; p.K.settle(); p.k().idle.until = p.t + 1e8; p.K.forceKid('house', 'letBe'); }
      let was = '', at = 0, n = 0; p.frames(60000, () => {
        content(p); p.st().kid.visit.act = Object.assign(p.st().kid.visit.act, { kind: 'letBe', with: null, since: p.st().t }); const k = kid(p), h = her(p), w = [h.x.toFixed(), h.y.toFixed(), k.at.x.toFixed(), k.at.y.toFixed(), k.pose].join();
        if (w !== was) { was = w; at = p.t; } if (p.t - at < 5000 || p.k().walking || k.room !== p.K.her || !/^(rest|window|sitRug|sitSeat|apart|lookKoxa|tree)$/.test(k.beat)) return; n++;
        assert(Math.abs(h.x - k.at.x) > 90 && Math.hypot(h.x - k.at.x, h.y - k.at.y) > 120, `seed ${s}: ${k.beat} ${k.pose} at ${JSON.stringify(k.at)}, Koxa ${JSON.stringify(h)}`);
      });
    }
  },
  'no beat of her own stands over Koxa'() {
    for (const [where, room] of [['house', 'living'], ['house', 'kitchen'], ['house', 'hall'], ['garden', 'garden']]) for (let x = 90; x <= 230; x += 35) {
      const p = visit(where, 'call', { seed: x }); if (where === 'house') { go(p, room); p.K.state.G.her = room; } p.k().idle = { p: { room, pose: 'sit', fx: x, fy: room === 'garden' ? 490 : 548 }, until: p.t + 1e8 }; p.K.settle(); p.k().idle.until = p.t + 1e8;
      const E = p.K.E, real = E.kid; E.kid = st => Object.assign(real(st), real(st).here ? { act: 'ribbon', with: null, koxa: false, actSince: 1, actUntil: p.st().t + 60000 } : {});
      let n = 0; p.frames(90000, () => { content(p); const k = kid(p), h = her(p); if (k.room !== p.K.her || k.pose === 'walk' || k.pose === 'bend' || p.k().walking || k.beat === 'yield') return; n++; assert(Math.abs(h.x - k.at.x) > 78, `${room} ${x}: ${k.beat} ${k.pose} at ${JSON.stringify(k.at)}, Koxa ${JSON.stringify(h)}`); });
      assert(n > 100 || where === 'house', room + ' ' + n);
    }
  },
  'the lap: in the armchair in the obývák, on the bench in the garden, on the floor elsewhere; awake Koxa jumps off'() {
    for (const [where, room, seat] of [['house', 'living', true], ['garden', 'garden', true], ['house', 'kitchen', false]]) {
      const p = visit(where, 'call'); if (room === 'kitchen') { go(p, room); p.K.state.G.her = room; p.k().idle = { p: { room, pose: 'sit', fx: 230, fy: 548 }, until: p.t + 1e8 }; p.K.settle(); p.k().idle.until = p.t + 1e8; }
      next(p, 'lap'); onHerLap(p); assert.equal(kid(p).seat, seat, room); assert.equal(kid(p).room, room); assert.equal(p.k().pose, 'lapLoaf');
      next(p, 'letBe'); until(p, 3000, () => p.k().act === null && !p.k().walking, 'Koxa is down'); free(p); assert(her(p).y > 430, 'on the floor');
    }
  },
  'she falls asleep on her lap, there and nowhere else; awake again she sits up; at the goodbye she is laid down and sleeps on'() {
    for (const w of ['house', 'garden']) {
      const p = visit(w, 'lap'); onHerLap(p); doze(p); const x = her(p).x, y = her(p).y;
      p.frames(20000, () => { food(p); assert(kid(p).onLap && Math.abs(her(p).x - x) < 3 && Math.abs(her(p).y - y) < 3, `${w}: she lies on the lap ${p.k().pose}`); }); assert.equal(p.k().pose, 'lapCurl'); assert.equal(kid(p).beat, 'lapSleep'); assert(p.st().diary.kidLap, 'and the Deníček says so');
      p.K.act('wake'); if (!p.K.E.health(p.st()).asleep) { p.frames(1000); assert.notEqual(p.k().pose, 'lapCurl'); }
    }
    const q = visit('house', 'carry'); inArms(q); doze(q); until(q, 4000, () => kid(q).onLap && kid(q).pose === 'sit' && q.k().pose === 'lapCurl', 'out of her arms onto her lap');
    const p = visit('house', 'lap'); onHerLap(p); doze(p); until(p, 5000, () => kid(p).beat === 'lapSleep' && p.k().pose === 'lapCurl', 'asleep on the lap');
    let woke = 0; p.frames(30000, () => { food(p); if (p.k().pose !== 'lapCurl') woke++; }); assert.equal(woke, 0); assert(kid(p).onLap);
    const x = her(p).x; next(p, 'leave'); let walked = 0; p.frames(34000, () => { if (/walk|trot|run/.test(p.k().pose)) walked++; }); assert.equal(walked, 0, 'she never walks in her sleep'); assert.equal(p.k().pose, 'sleep'); assert(Math.abs(her(p).x - x) < 60); assert(!kid(p).here);
  },
  'Koxa goes to eat: Anička follows, crouches far from the bowl and does not touch her'() {
    const p = visit('house', 'stroke'); petting(p); p.st().needs.food = 20; p.K.act('feed', 'kibble');
    const calm = () => { for (const k of ['water', 'love', 'fun']) p.st().needs[k] = 90; };
    let at = 0, crouch = 0, ate = 0; const t0 = p.t;
    p.frames(60000, () => { calm(); const h = p.K.E.health(p.st()), k = kid(p); if (!(h.coming || h.eating)) return ate < 40; if (h.eating) ate++; if (!at && k.beat === 'watchEat') at = p.t - t0; if (!crouch && k.beat === 'watchEat' && k.pose === 'crouch') { crouch = p.t - t0; assert.equal(k.room, 'kitchen'); assert(k.at.x - 64 > 150, 'far from the bowl'); } assert(!(p.k().act && p.k().act.kind === 'kid'), 'she eats alone'); });
    assert(ate > 0, 'she ate'); assert(at && at <= 8000, 'watches after ' + at); assert(crouch && crouch <= 25000, 'crouches after ' + crouch);
  },
  'Koxa goes to another room: she comes after her, but not while she lets her be'() {
    for (const [kind, after] of [['stroke', true], ['ribbon', true], ['letBe', false]]) {
      const p = visit('house', 'arrive'); p.frames(16000); p.K.state.G.her = 'kitchen'; p.k().idle = { p: { room: 'kitchen', pose: 'sit', fx: 210, fy: 548 }, until: p.t + 1e8 }; p.K.settle(); p.k().idle.until = p.t + 1e8; next(p, kind);
      if (after) until(p, 20000, () => kid(p).room === 'kitchen', kind + ': with Koxa'); else p.frames(20000, () => { content(p); p.st().kid.visit.act.since = p.st().t; assert(kid(p).beat !== 'seek'); });
    }
  },
  'the player wins at once: picked up, called to the laser, a game, Výcvik; her hands are empty within a second'() {
    const acts = {
      pickUp: p => { const g = p.K.E.act; let held = 0; p.K.E.act = (st, a, ...q) => { if (a === 'pickUp') held++; return g(st, a, ...q); }; p.finger(1200); assert.equal(held, 1, 'picked up by the finger at once'); },
      game: p => { p.K.startGame('mouse'); },
      training: p => { p.fire('#btnMore', 'click'); p.choose('Výcvik'); p.choose('Sedni'); },
      laser: p => { p.fire('#btnLaser', 'click'); },
      food: p => { p.st().needs.food = 15; p.K.act('feed', 'kibble'); },
    };
    for (const [kind, ready] of [['stroke', petting], ['carry', inArms], ['lap', onHerLap], ['ribbon', p => until(p, 20000, () => kid(p).kNeed === 'hand', 'they play')]]) for (const [name, act] of Object.entries(acts)) {
      const p = visit('house', kind); p.st().bond = 200; ready(p); act(p); p.frames(1000); free(p); p.frames(4000); free(p); assert(!/jump/.test(kid(p).pose || ''), name);
    }
  },
  'a stroke by the player takes the hand away, and Koxa stays under the finger; in her arms and on her lap both may'() {
    const p = visit('house', 'stroke'); petting(p); const x = her(p).x; p.finger(300); p.k().petAt = p.t; p.frames(1000); free(p); p.k().petAt = p.t; p.frames(3000); assert(Math.abs(her(p).x - x) < 4, 'she stays'); 
    const q = visit('house', 'lap'); onHerLap(q); q.k().petAt = q.t; q.frames(1500); assert(kid(q).onLap, 'she stays on the lap');
  },
  'the goodbye: one short wave, out by the door, 30 s in all; Koxa is free'() {
    for (const w of ['house', 'garden']) for (const room of w === 'garden' ? ['garden'] : ['living', 'kitchen', 'hall']) {
      const p = visit(w, 'arrive'); if (w === 'house') { go(p, room); p.K.state.G.her = room; p.k().idle = { p: { room, pose: 'sit', fx: 200, fy: 548 }, until: p.t + 1e8 }; p.K.settle(); p.k().idle.until = p.t + 1e8; }
      p.frames(25000, () => content(p)); next(p, 'leave'); let waves = 0, wave = 0, on = false, end = null; const t0 = p.t, ok = steady(p);
      p.frames(40000, () => { content(p); ok(); const k = kid(p); if (k.here && k.at) end = { room: k.room, ...k.at }; const v = k.pose === 'wave'; if (v && !on) waves++; if (v) wave += 50; on = v; return k.here || k.leaving; });
      assert(p.t - t0 < 34000, `${room}: gone after ${(p.t - t0) / 1000} s`); assert(waves === 1 && wave <= 2200, `${room}: ${waves} waves, ${wave} ms`); assert.equal(end.room, w === 'garden' ? 'garden' : 'hall');
      assert(Math.hypot(end.x - (w === 'garden' ? 278 : 180), end.y - (w === 'garden' ? 406 : 440)) < 30, `${room}: by the way out ${JSON.stringify(end)}`); assert(!kid(p).room && !kid(p).shown); assert(!(p.k().act && p.k().act.kind === 'kid'));
    }
  },
  'every visit has one goodbye message, also one the page did not see begin; hidden it waits, after a gap it is not told'() {
    // how many times the message came: the text is put into #toast anew each time
    const listen = p => { const f = p.frames, t = p.el('#toast'); p.byes = 0; p.frames = (ms, each) => f(ms, () => { if (/jde domů/.test(t.textContent)) { p.byes++; t.textContent = ''; } return each && each(); }); return p; }, bye = p => p.byes;
    const p = listen(visit('house', 'arrive')); p.frames(20000, () => content(p)); next(p, 'leave'); p.frames(45000, () => content(p)); assert(!kid(p).here); assert.equal(bye(p), 1, 'the first visit');
    p.K.forceKid('house', 'stroke'); p.frames(15000, () => content(p)); next(p, 'leave'); p.frames(45000, () => content(p)); assert(!kid(p).here); assert.equal(bye(p), 2, 'a settled one');
    const hide = (q, ms) => { q.hidden = true; q.fire('document', 'visibilitychange'); q.frames(ms); q.hidden = false; q.fire('document', 'visibilitychange'); };
    const q = listen(visit('house', 'arrive')); q.frames(20000, () => content(q)); q.hidden = true; q.fire('document', 'visibilitychange'); q.st().kid.visit.act = { kind: 'leave', since: q.st().t, with: null }; q.st().kid.visit.until = q.st().t + 30000; q.frames(12000); q.hidden = false; q.fire('document', 'visibilitychange'); q.frames(40000); assert(!kid(q).here); assert.equal(bye(q), 1, 'hidden at her wave');
    const r = listen(visit('house', 'arrive')); r.frames(20000, () => content(r)); next(r, 'leave'); hide(r, 100); r.leave(20 * 60000, 3000); assert(!kid(r).here); assert(bye(r) <= 1, 'after a gap nothing more'); const n = bye(r); r.frames(60000); assert.equal(bye(r), n);
  },
  'who is nearer the player is drawn in front, also on the way, and she never walks through Koxa'() {
    let over = 0, walks = 0;
    for (const [where, room, ys] of [['house', 'living', [520, 548, 572]], ['house', 'kitchen', [520, 555]], ['house', 'hall', [520, 555]], ['garden', 'garden', [478, 495]]]) for (const y of ys) for (let x = 80; x <= (where === 'garden' ? 200 : 300); x += 44) {
      const p = visit(where, 'call', { seed: x + y }); if (where === 'house') { go(p, room); p.K.state.G.her = room; } p.k().idle = { p: { room, pose: 'sit', fx: x, fy: y }, until: p.t + 1e8 }; p.K.settle(); p.k().idle.until = p.t + 1e8;
      let since = 0, was = null, order = '';
      p.frames(70000, () => {
        content(p); const k = kid(p), h = her(p); if (!k.shown || k.room !== p.K.her || p.k().walking || k.opts.layered || k.seat || k.kNeed) { was = null; order = ''; return; }
        const dx = k.at.x - h.x, dy = k.at.y - h.y;
        if (Math.abs(dx) < 62 && Math.abs(dy) > 3) { over++; const o = (k.z > 20) === (dy > 0) ? 'ok' : 'bad'; if (o !== order) { order = o; since = p.t; } assert(o === 'ok' || p.t - since < 160, `${room} Koxa ${x},${y}: ${k.beat} ${k.pose} feet ${dy.toFixed(0)} from hers, z ${k.z}`); } else order = '';
        if (was && k.pose === 'walk' && Math.sign(was) !== Math.sign(dx)) { walks++; assert(Math.abs(dy) >= 18, `${room} Koxa ${x},${y}: ${k.beat} walks through her, ${dy.toFixed(0)} apart, ${JSON.stringify(k.seg)}`); } was = k.pose === 'walk' ? dx : null;
      });
    }
    assert(over > 500 && walks > 10, `${over} ${walks}`);
  },
  'waiting by Koxa she does not crouch for long: she sits back on the floor'() {
    const p = visit('house', 'arrive'); let since = 0, max = 0, sat = false;
    p.frames(70000, () => { p.st().kid.visit.act = Object.assign({}, p.st().kid.visit.act, { kind: 'arrive', since: p.st().t }); content(p); const k = kid(p); if (k.pose === 'crouch') { since = since || p.t; max = Math.max(max, p.t - since); } else since = 0; sat = sat || k.pose === 'sit'; });
    assert(sat, 'she sat down'); assert(max < 17000, 'crouched for ' + max);   // the greeting included
  },
  'a step or two is made without turning round'() {
    for (let s = 1; s <= 8; s++) {
      const p = visit('house', 'arrive', { seed: s * 19 }); let turns = [], was = null;
      p.frames(5 * 60000, () => { content(p); const k = kid(p); if (!k.at) return; if (was !== null && k.flip !== was.f) { turns.push({ t: p.t, x: k.at.x }); const n = turns.length; if (n > 1 && turns[n - 1].t - turns[n - 2].t < 1300) assert(Math.abs(turns[n - 1].x - turns[n - 2].x) > 40, `seed ${s}: turned twice for ${Math.abs(turns[n - 1].x - turns[n - 2].x).toFixed(0)} (${k.beat})`); } was = { f: k.flip }; });
    }
  },
  'dropped on Anička Koxa lands beside her'() {
    const p = visit('house', 'lap'); onHerLap(p); p.K.act('pickUp'); p.k().act = null; p.frames(300);
    p.K.drop(345, 380); p.frames(100); assert(Math.abs(her(p).x - kid(p).at.x) > 85, `${JSON.stringify(her(p))} ${JSON.stringify(kid(p).at)}`);
  },
  'the goodbye finds the way out past Koxa wherever she sits'() {
    for (const [room, ys] of [['living', [520, 548, 575]], ['kitchen', [530, 560]], ['hall', [500, 550]]]) for (const y of ys) for (let x = 80; x <= 330; x += 50) {
      const p = visit('house', 'call'); go(p, room); p.K.state.G.her = room; p.k().idle = { p: { room, pose: 'sit', fx: x, fy: y }, until: p.t + 1e8 }; p.K.settle(); p.k().idle.until = p.t + 1e8; p.frames(15000, () => content(p));
      next(p, 'leave'); let at = null; p.frames(33000, () => { content(p); const k = kid(p); if (k.at && k.room) at = { room: k.room, x: k.at.x, y: k.at.y }; return k.here || k.leaving; }); assert(at.room === 'hall' && Math.hypot(at.x - 180, at.y - 440) < 4, `${room}, Koxa at ${x},${y}: she ends at ${JSON.stringify(at)}`); assert(!kid(p).room);
    }
  },
  'elsewhere she is not drawn, but goes on; coming back shows her where she is'() {
    const p = visit('house', 'arrive'); p.frames(16000); go(p, 'hall'); p.frames(300); const k = kid(p); assert(!k.shown && k.room === 'living', JSON.stringify(k)); p.frames(20000, () => content(p)); go(p, kid(p).room); p.frames(100);
    assert(kid(p).shown); assert(kid(p).beat);
  },
  'away for minutes, for hours: she is settled at once, or gone home'() {
    for (const kind of ['stroke', 'carry', 'lap', 'letBe', 'call']) for (const ms of [5 * 60000, 20 * 60000]) {
      const p = visit('house', kind); p.frames(12000); p.leave(ms, 1000); const k = kid(p); assert(k.here, kind + ' still here'); assert(k.shown || k.room !== p.K.view, kind); assert(k.beat, kind + ' goes on'); if (!k.hold && !k.onLap && !k.kNeed) free(p); p.frames(20000);
    }
    for (const kind of ['stroke', 'lap', 'call']) { const p = visit('house', kind); p.frames(12000); p.leave(3 * 3600000, 3000); const k = kid(p); assert(!k.here && !k.room && !k.shown && !k.beat, 'home ' + JSON.stringify(k)); assert(!(p.k().act && p.k().act.kind === 'kid')); }
  },
  'a few seconds elsewhere: she goes on where she was'() {
    for (const [kind, ready, still] of [['stroke', petting, p => kid(p).kNeed === 'hand' && kid(p).pose === 'crouch'], ['carry', inArms, p => kid(p).hold], ['lap', onHerLap, p => kid(p).onLap]]) {
      const p = visit('house', kind); ready(p); const a = kid(p).at; for (const ms of [2000, 9000]) { p.hidden = true; p.fire('document', 'visibilitychange'); p.frames(ms); p.hidden = false; p.fire('document', 'visibilitychange'); p.frames(300); }
      if (kid(p).act === kind) assert(still(p), kind + ' goes on ' + JSON.stringify(kid(p))); if (kind !== 'carry') assert.deepEqual(kid(p).at, a);
      const q = visit('house', kind); ready(q); q.leave(9000, 300); assert(still(q), kind + ' after a sleep of the page'); q.leave(40000, 300); assert(kid(q).beat, 'settled');
    }
  },
  'a resize while she walks with Koxa in her arms: Koxa goes on beside her, not ahead'() {
    const p = visit('house', 'carry'); inArms(p); until(p, 12000, () => kid(p).pose === 'walk', 'walks with her'); p.frames(300); const x = p.k().act.p; p.fire('window', 'resize'); const k = p.k();
    assert(k.walking && k.act && k.act.p === x, 'Koxa is still on her way'); const left = k.walkEnd - p.t; assert(x.lift > 0.2 && Math.abs(left - x.lift * 1000) < 60, `as long as she is: ${x.lift} s, ${left} ms`);
    let end = 0, hers = 0; p.frames(6000, () => { if (!end && !p.k().walking) end = p.t; if (!hers && kid(p).pose !== 'walk') hers = p.t; return !(end && hers); }); assert(Math.abs(end - hers) <= 150, `they arrive together: ${end - hers} ms`);
  },
  'however late the page learns of her, she comes in by the door or the gate'() {
    for (let s = 1; s <= 6; s++) for (const off of [2000, 13000, 27000]) {
      const p = open({ at: T, seed: s }); p.frames(3000); p.calm(); p.K.life(false); const st = p.st(); Object.assign(st, { seed: s * 977, visit: null, guest: null, due: { who: 'kid', at: st.t + off } }); st.kid.visit = null; st.kid.day = 0;
      let first = null; p.frames(45000, () => { content(p); const k = kid(p); if (!first && k.here && k.room) first = k; return !first; }); assert(first, 'she came'); assert(first.beat === 'arrive' && /hall|garden/.test(first.room), JSON.stringify([first.beat, first.room, first.at]));
    }
  },
  'the page hidden while she walks out: she is gone'() {
    const p = visit('garden', 'arrive'); p.frames(16000, () => content(p)); p.st().kid.visit.until = p.st().t + 1000; p.K.act('opened'); p.frames(31500, () => !kid(p).leaving); assert(kid(p).leaving, 'on her way out');
    p.hidden = true; p.fire('document', 'visibilitychange'); p.frames(2000); p.hidden = false; p.fire('document', 'visibilitychange'); p.frames(1000); const k = kid(p); assert(!k.room && !k.leaving && p.K.kidPoint() === null, JSON.stringify(k));
  },
  'the player sits down where she sits: she gets up at once and steps aside'() {
    for (const asleep of [false, true]) {
      const p = visit('house', 'lap'); onHerLap(p); if (asleep) { doze(p); p.frames(3000); } p.K.state.G.seat = 'chair'; p.K.act('opened'); p.frames(1500); assert(!kid(p).seat && !kid(p).onLap, 'up ' + JSON.stringify(kid(p)));
      p.frames(2500); assert(Math.abs(kid(p).at.x - 332) > 90, 'aside ' + JSON.stringify(kid(p).at)); p.frames(20000, () => { food(p); assert(!kid(p).seat, 'the seat is the player\'s'); });
    }
  },
  'Cukr, káva, limonáda while she is in another room: she does not come in and does not end it'() {
    const p = visit('house', 'call'); p.K.life(true); p.K.kidDemo({ where: 'house', kind: 'stroke', room: 'kitchen' }); p.frames(300); assert.equal(kid(p).room, 'kitchen'); p.k().act = null; p.k().petAt = -1e9;
    assert(p.K.oci.start(5), 'the game may start'); p.K.eyes(1); p.frames(1700); p.K.eyes(0); let n = 0; p.frames(30000, () => { content(p); if (!p.K.oci.state.on) return; n++; assert(kid(p).room !== p.K.view, 'she stays away'); }); assert(n > 40, 'the game ran ' + n);
    p.frames(60000, () => { content(p); return p.K.oci.state.on || p.K.oci.state.ask || kid(p).room !== p.K.her; });
  },
  'taken to the garden out of her arms: Koxa is free at once'() {
    const p = visit('house', 'carry'); inArms(p); p.K.act('goGarden'); p.frames(300); free(p);
  },
  'a dialog stops her, afterwards she goes on'() {
    const p = visit('house', 'arrive'); p.frames(16000); p.el('#screenHelp').hidden = false; p.frames(9000); const a = kid(p).at; assert.notEqual(kid(p).pose, 'walk'); p.frames(5000); assert.deepEqual(kid(p).at, a); p.el('#screenHelp').hidden = true; p.frames(12000, () => content(p)); assert(kid(p).beat);
  },
  'reduced motion: no walk, no half-way pose, the same visit'() {
    const p = visit('house', 'arrive', { calm: true }), seen = new Set(); for (const kind of ['stroke', 'carry', 'lap', 'letBe', 'leave']) { p.frames(16000, () => { content(p); seen.add(kid(p).pose); }); next(p, kind); }
    p.frames(40000, () => { seen.add(kid(p).pose); }); assert(!seen.has('walk') && !seen.has('bend'), [...seen].join()); for (const x of ['crouch', 'hold', 'sit', 'wave']) assert(seen.has(x), x); assert(!kid(p).here);
  },
  'furniture in her way: she never stops on it or right behind it'() {
    const p = visit('house', 'call', { nobox: true }), st = p.st(); st.owned.scratcher = true; st.furniture.scratcher = { room: 'living', x: 0.35, y: 0.93 };
    p.frames(120000, () => { content(p); const k = kid(p); if (k.room === 'living' && !k.seat && !/walk|sit|bend/.test(k.pose)) assert(Math.abs(k.at.x - 140) > 40 || k.at.y > 565 || k.at.y < 480, `${k.beat} ${JSON.stringify(k.at)}`); });
  },
  'the feather: Koxa gets down, they play, and she is not picked up again at once'() {
    const p = visit('house', 'lap'); onHerLap(p); p.K.act('kidFeather', {}); until(p, 6000, () => kid(p).pose === 'ribbon', 'the feather'); free(Object.assign({}, p)); p.frames(3000); assert(!kid(p).onLap && !kid(p).hold);
  },
};
runTests(TESTS, 'Kočka: Anička');
