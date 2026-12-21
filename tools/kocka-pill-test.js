#!/usr/bin/env node
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '../games/kocka/index.html'), 'utf8');
const start = html.indexOf('function startPill()'), end = html.indexOf('function pillFrame()', start);
assert(start >= 0 && end > start);
let handler;
const area = { hidden: true, innerHTML: '', scrollIntoView() {}, getBoundingClientRect: () => ({ width: 300, height: 400 }) };
const button = {}, message = {};
const c = vm.createContext({ area, button, message, $: s => s === '#pillGame' ? area : s === '#btnPill' ? button : message,
  A: { item: () => '' }, I18N: { th: () => '', t: () => '' }, E: { health: () => ({}) }, G: { st: {} },
  I: { attach: (_, options) => { handler = options; return () => {}; } }, perf: () => 0, requestAnimationFrame() {},
  pillFrame() {}, Math, clamp: (v, a, b) => Math.max(a, Math.min(b, v)), buzz() {}, finishPill() {} });
vm.runInContext(`let PG = null; const LIFT = 40; ${html.slice(start, end)}; this.start = startPill; this.pill = () => PG.pill;`, c);
c.start(); handler.on({ type: 'dragStart', x: 70, y: 120 }); handler.on({ type: 'cancel' });
assert.equal(c.pill().x, 150); assert.equal(c.pill().y, 362);
assert.equal(handler.hitItem(150, 362), 'pill', 'cancelled pill can be picked up again');
console.log('Kočka pill: cancelled drag returns the pill home');
