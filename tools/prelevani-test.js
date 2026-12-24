#!/usr/bin/env node
// Tests the fewest-moves search of Přelévání (minMoves in games/prelevani/index.html, block "Game logic") in Node:
//   node tools/prelevani-test.js [--games N]   N random games for every number of colours (default 30)
//   node tools/prelevani-test.js --file X      test the block in another file
'use strict';
const fs = require('fs'), path = require('path');
const opt = (name, def) => { const i = process.argv.indexOf(name); return i < 0 ? def : process.argv[i + 1]; };
const file = opt('--file', path.join(__dirname, '..', 'games', 'prelevani', 'index.html'));
const games = +opt('--games', 30);

const block = fs.readFileSync(file, 'utf8').match(/\/\* -{10} Game logic [\s\S]*?(?=\/\* -{10} State and saving)/);
if (!block) { console.error('The block "Game logic" was not found in ' + file); process.exit(1); }
const CAP = 4, COLORS = 12;
const L = new Function('CAP', 'EMPTY', 'COLORS', block[0] + '\nreturn { generate, solve, minMoves, isWon };')(CAP, 2, new Array(COLORS));

let failed = 0;
const check = (ok, text) => { if (!ok) { failed++; console.error('FAIL ' + text); } };

// Independent breadth-first search: every legal pour, no pruning, its own rules
function plainMin(start) {
  const key = tubes => tubes.map(tube => tube.join(',')).sort().join('|');
  let level = [start];
  const seen = new Set([key(start)]);
  for (let depth = 0; level.length; depth++) {
    const following = [];
    for (const tubes of level) {
      if (tubes.every(tube => !tube.length || (tube.length === CAP && new Set(tube).size === 1))) return depth;
      tubes.forEach((from, a) => tubes.forEach((to, b) => {
        const c = from[from.length - 1];
        if (a === b || !from.length || (to.length && to[to.length - 1] !== c)) return;
        const src = from.slice(), dst = to.slice();
        while (src.length && src[src.length - 1] === c && dst.length < CAP) dst.push(src.pop());
        if (src.length === from.length) return;
        const next = tubes.slice(); next[a] = src; next[b] = dst;
        const k = key(next);
        if (!seen.has(k)) { seen.add(k); following.push(next); }
      }));
    }
    level = following;
  }
  return null;
}

(async () => {
  check(await L.minMoves([[0, 0, 0, 0], [1, 1, 1, 1], [], []]) === 0, 'a solved layout needs 0 moves');
  check(await L.minMoves([[0, 0, 0], [0], [1, 1, 1, 1], []]) === 1, 'one pour left');
  check(await L.minMoves([[0, 1, 0, 1], [1, 0, 1, 0]]) === null, 'no solution gives null');
  for (let i = 0; i < games; i++) {
    const { tubes } = await L.generate(3 + i % 3);
    for (const layout of [tubes, [...tubes, []]]) {
      const min = await L.minMoves(layout), plain = plainMin(layout);
      check(min === plain, `minMoves ${min}, breadth-first ${plain}: ${JSON.stringify(layout)}`);
    }
  }
  for (let colors = 3; colors <= COLORS; colors++) {
    let slowest = 0, sum = 0;
    for (let i = 0; i < games; i++) {
      const { tubes } = await L.generate(colors);
      const before = performance.now();
      const min = await L.minMoves(tubes), minExtra = await L.minMoves([...tubes, []]);
      slowest = Math.max(slowest, performance.now() - before);
      const found = L.solve(tubes);
      check(min !== null && minExtra !== null, `gave up: ${JSON.stringify(tubes)}`);
      check(!found || min <= found.length, `the solver was shorter (${found && found.length} < ${min})`);
      check(minExtra <= min, `the added tube made it longer (${minExtra} > ${min})`);
      sum += min;
    }
    console.log(`${colors} colours: fewest moves ${(sum / games).toFixed(1)} on average, both searches at most ${slowest.toFixed(0)} ms`);
  }
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
