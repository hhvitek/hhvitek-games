#!/usr/bin/env node
// Exercise the actual Kočka storage functions with independent documents sharing localStorage.
'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync('games/kocka/index.html', 'utf8');
const block = (start, end) => { const a = html.indexOf(start), b = html.indexOf(end, a); assert(a >= 0 && b > a); return html.slice(a, b); };
const ownership = block('/* ---------- Save ownership ---------- */', '/* ---------- Save ownership end ---------- */');
const save = block('function save(ahead, restart)', '// Her needs go on');
const treats = block('function takeTreats(', '\nsave(); // claim');
const data = new Map();
let failKey = null;
const localStorage = { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => { if (k === failKey) throw Error('storage full'); data.set(k, String(v)); }, removeItem: k => data.delete(k) };
let sequence = 0;
function tab() {
  const context = vm.createContext({ localStorage, crypto: { getRandomValues(a) { a.fill(++sequence); } }, document: { hidden: false }, location: { reload() { context.reloaded = true; } }, Date, Math, Uint32Array, JSON, Array, Number });
  vm.runInContext(`const KEY = 'games.kocka.state', BADGE = 'games.kocka.inProgress', MOOD = 'games.kocka.mood', TREATS = 'games.kocka.treats';
    let S = {}, G = { st: { name: 'Koxa', balance: 0 } }; const now = () => 0;
    const E = { wants: () => null, health: () => ({ ill: false }), mood: () => 'calm', consumeTreats: (st, n) => { st.balance += n; return { st, events: [] }; } };
    function handle() {} function forecast() { return []; } function wxStop() { globalThis.weatherStopped = true; }
    ${ownership}\n${save}\n${treats}
    this.api = { load, restore: () => { const s = load(); if (s && s.st) G.st = s.st; }, save, saveCurrent, resumeCurrent, storageChanged, takeTreats, balance: () => G.st.balance };`, context);
  return context;
}
const state = 'games.kocka.state', link = 'games.kocka.treats';
const first = tab(); first.api.load(); first.api.save();
const stale = tab(); stale.api.load();
localStorage.removeItem(state); localStorage.removeItem('games.kocka.mood');
localStorage.setItem(link, JSON.stringify({ n: 2, day: 'today', taken: 0 }));
stale.api.save(); stale.api.takeTreats();
assert.strictEqual(localStorage.getItem(state), null, 'deleted life must not return');
assert.strictEqual(stale.api.balance(), 0, 'stale document must not take treats');
assert.strictEqual(JSON.parse(localStorage.getItem(link)).n, 2);
const fresh = tab(); fresh.api.load(); fresh.api.save();
const newSave = localStorage.getItem(state);
stale.api.save(); stale.api.takeTreats();
assert.strictEqual(localStorage.getItem(state), newSave, 'new life must not be overwritten');
assert.strictEqual(stale.api.resumeCurrent(), false); assert(stale.reloaded);
fresh.api.takeTreats(); assert.strictEqual(fresh.api.balance(), 2);
fresh.api.save();
const other = tab(); other.api.load(); fresh.api.save(undefined, true);
assert.strictEqual(other.api.saveCurrent(), false, 'restart invalidates the old life in another tab');
const legacy = tab(); localStorage.setItem(state, JSON.stringify({ st: {} })); legacy.api.load(); legacy.api.save();
assert(JSON.parse(localStorage.getItem(state)).lifeId, 'legacy saves acquire an identity');
const visible = tab(); visible.api.load();
visible.api.storageChanged({ storageArea: localStorage, key: state, newValue: localStorage.getItem(state) });
assert(!visible.reloaded && !visible.weatherStopped, 'ordinary saves in another tab keep the same life');
visible.api.storageChanged({ storageArea: localStorage, key: state, newValue: null });
assert(visible.reloaded && visible.weatherStopped, 'visible stale tab reloads and stops weather');
const hidden = tab(); hidden.api.load(); hidden.document.hidden = true;
hidden.api.storageChanged({ storageArea: localStorage, key: null, newValue: null });
assert(hidden.weatherStopped && !hidden.reloaded, 'hidden stale tab stops weather without creating a game');
hidden.api.save(); assert.strictEqual(hidden.api.resumeCurrent(), false); assert(!hidden.reloaded, 'hidden stale tab must not reload');
hidden.document.hidden = false; assert.strictEqual(hidden.api.resumeCurrent(), false); assert(hidden.reloaded);
// A newer write to the same life invalidates old state and pending weather responses.
data.clear(); const a = tab(); a.api.load(); a.api.save(); const b = tab(); b.api.restore();
a.api.save(); const latest = localStorage.getItem(state);
assert(!b.api.saveCurrent()); b.api.save(); assert.equal(localStorage.getItem(state), latest);
b.api.storageChanged({ storageArea: localStorage, key: state, newValue: latest });
assert(b.weatherStopped && !b.reloaded, 'same-life event stops weather without a reload loop');
assert(!b.api.resumeCurrent() && b.reloaded);
// Both writes can fail; retry after a reload never duplicates or loses the gift.
for (const failed of [state, link]) {
  data.clear(); const owner = tab(); owner.api.load(); owner.api.save();
  localStorage.setItem(link, JSON.stringify({ n: 2, day: 'today', taken: 0 }));
  failKey = failed; owner.api.takeTreats(); failKey = null;
  const resumed = tab(); resumed.api.restore(); resumed.api.takeTreats();
  assert.equal(resumed.api.balance(), 2, `balance after ${failed} failure`);
  assert.equal(JSON.parse(localStorage.getItem(link)).n, 0);
  resumed.api.takeTreats(); assert.equal(resumed.api.balance(), 2, 'retry is idempotent');
}
// Launcher adds another treat while the receipt is awaiting its debit.
data.clear(); const owner = tab(); owner.api.load(); owner.api.save();
localStorage.setItem(link, JSON.stringify({ n: 2, day: 'today', taken: 0 }));
failKey = link; owner.api.takeTreats(); failKey = null;
localStorage.setItem(link, JSON.stringify({ n: 3, day: 'today', taken: 0 }));
const resumed = tab(); resumed.api.restore(); resumed.api.takeTreats(true);
assert.equal(resumed.api.balance(), 2); assert.equal(JSON.parse(localStorage.getItem(link)).n, 1, 'settling before restart leaves new gifts queued');
resumed.api.takeTreats();
assert.equal(resumed.api.balance(), 3); assert.equal(JSON.parse(localStorage.getItem(link)).taken, 3);
// Player controls are intercepted before their handlers when another tab has saved.
{
  const listeners = {}, capture = html.slice(html.lastIndexOf("for (const type of ['pointerdown'"), html.lastIndexOf("document.addEventListener('visibilitychange'"));
  const c = { document: { addEventListener(type, fn, phase) { assert.equal(phase, true); listeners[type] = fn; } }, resumeCurrent: () => false };
  vm.runInNewContext(capture, c);
  for (const type of ['pointerdown', 'click', 'input', 'change', 'keydown']) {
    const e = { preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
    listeners[type](e); assert(e.prevented && e.stopped, `${type} is blocked in stale tab`);
    const home = { target: { closest: s => s === '#btnHome' }, preventDefault() { this.prevented = true; }, stopImmediatePropagation() {} };
    listeners[type](home); assert(!home.prevented, 'home navigation remains available');
  }
}
console.log('Kočka storage: deletion, replacement, treats, restart, legacy save and storage events passed');
