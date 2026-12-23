#!/usr/bin/env node
// Regression tests for UI minigame clocks and input in the assembled game; Node's built-in modules only.
'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../games/kocka/index.html'), 'utf8');
function functionSource(name) {
  const match = src.match(new RegExp(`function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?\\n\\}`));
  assert(match, `missing ${name}`);
  return match[0];
}
const elements = {};
const c = {
  t: 1000, document: { hidden: false }, open: true,
  MODE: { game: null }, PG: null,
  laser: { on: true, dot: { x: 300, y: 500 }, finger: null, until: 2000, chaseMs: 0 },
  K: { chase: true, bx: 0, by: 0, sc: 1 }, G: { st: {}, her: 'living', view: 'living' },
  $: selector => elements[selector] || (elements[selector] = { hidden: true, style: {}, textContent: '' }),
  perf() { return c.t; }, nothingOpen() { return c.open; },
  where: (x, y) => ({ inScene: x >= 0 && y >= 0, r: { x, y } }),
  toPx: (x, y) => ({ x, y }), E: { health: () => ({}) }, depth: () => 1, clamp: x => x,
  KC: 1, SPEED: { trot: 100, walk: 50 }, moves: 0, setBox() { c.moves++; },
  drawCat() {}, pose: () => 'walk', baseOpts: () => ({}),
  HG: { round: 45, rounds: 5 }, I18N: { t: key => key }, nm: () => 'Koxa',
  roundsStarted: 0, hideRound() { c.roundsStarted++; }, jumpOut() {}, update() {}, toast() {},
};
vm.createContext(c);
vm.runInContext(['syncGamePause', 'laserRefusal', 'stepLaser', 'hideGameStep', 'gameInput'].map(functionSource).join('\n'), c);

// A hidden page may produce no animation frames at all. All active deadlines move by the full hidden time.
const g = c.MODE.game = { id: 'hide', t0: 500, timer: 900, jump: 1100, cool: 1200, until: 1800, holes: [{ t: 700 }] };
c.document.hidden = true; c.syncGamePause();
c.t = 11000; c.open = false; c.document.hidden = false; c.syncGamePause();
assert.equal(g.pausedAt, 1000, 'a visible but covered game remains paused');
c.t = 13000; c.open = true; c.syncGamePause();
assert.deepEqual([g.t0, g.timer, g.jump, g.cool, g.until, g.holes[0].t], [12500, 12900, 13100, 13200, 13800, 12700]);
assert.equal(g.pausedAt, null);

// The inter-round pause uses the same deadline, so neither hiding nor an open layer skips the next round.
g.state = 'out'; g.round = 1; g.found = 1; g.until = 14000;
c.t = 13500; c.open = false; c.syncGamePause();
c.t = 23500; c.open = true; c.syncGamePause();
c.hideGameStep(g, 23999); assert.equal(c.roundsStarted, 0);
c.hideGameStep(g, 24000); assert.equal(c.roundsStarted, 1);

// Pill game runs inside the vet screen but pauses for the topmost dialog and on a hidden page.
c.MODE.game = null; c.PG = { t0: 20000 }; c.t = 25000; elements['#modal'] = { hidden: false };
c.syncGamePause(); c.t = 30000; c.document.hidden = true; elements['#modal'].hidden = true; c.syncGamePause();
c.t = 35000; c.document.hidden = false; c.syncGamePause();
assert.equal(c.PG.t0, 30000, 'pill clock excludes the entire overlapping pause');
c.PG = null;

// The laser chase must not move Koxa in a paused minigame, while an ordinary laser keeps its usual behaviour.
c.t = 40000; c.MODE.game = { id: 'laserRun', t0: 39000, holes: [] }; c.laser.until = 41000;
c.open = false; c.stepLaser(.05); assert.equal(c.moves, 0);
c.t = 50000; c.stepLaser(.05); assert.equal(c.moves, 0);
c.open = true; c.stepLaser(.05); assert.equal(c.moves, 1); assert.equal(c.laser.until, 51000);
c.MODE.game = null; c.open = false; c.stepLaser(.05); assert.equal(c.moves, 2);

// No animation frame occurs while the browser is hidden.
c.MODE.game = { id: 'laserRun', t0: 49000, holes: [] }; c.open = true;
c.laser.finger = { x: 20, y: 30 }; c.document.hidden = true; c.syncGamePause();
c.document.hidden = false; c.syncGamePause();
assert.equal(c.laser.finger, null, 'entering pause releases the laser without animation frames');

// A captured pointer can be released outside the scene; it must stop holding the laser there too.
c.MODE.game = { id: 'laserRun', t0: 49000 };
c.gameInput({ type: 'pdown', x: 20, y: 30 });
assert.deepEqual({ ...c.laser.finger }, { x: 20, y: 30 });
c.gameInput({ type: 'pmove', x: -1, y: 30 });
assert.deepEqual({ ...c.laser.finger }, { x: 20, y: 30 }, 'outside movement does not move the laser');
c.gameInput({ type: 'pup', x: -1, y: 30 });
assert.equal(c.laser.finger, null, 'outside release clears the laser');
c.gameInput({ type: 'pdown', x: -1, y: 30 });
assert.equal(c.laser.finger, null, 'outside press does not start the laser');
c.gameInput({ type: 'pdown', x: 40, y: 50 });
c.gameInput({ type: 'pup', x: 40, y: 50 });
assert.equal(c.laser.finger, null, 'inside release still clears the laser');
c.MODE.game.t0 = 51000;
c.laser.finger = { x: 1, y: 2 };
c.gameInput({ type: 'pup', x: -1, y: 30 });
assert.equal(c.laser.finger, null, 'release clears the laser even before the countdown ends');
console.log('Kočka UI timer regressions passed');
