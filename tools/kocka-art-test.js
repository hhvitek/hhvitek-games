// Tests the Cat art block of Kočka in Node: every pose draws with every option (thin, wet, a kitten, dressed), the regions
// and points stay valid, options of the face leave a back view alone, the "Koxa ožívá" things and CSS are there.
// node tools/kocka-art-test.js [--file X]   (X = an .html with the "Cat art" block or a .js; default tools/kocka-dev/src/art.js)
'use strict';
const fs = require('fs'), path = require('path');
const i = process.argv.indexOf('--file');
const file = i > 0 ? process.argv[i + 1] : path.join(__dirname, 'kocka-dev', 'src', 'art.js');
let src = fs.readFileSync(file, 'utf8');
if (/\.html?$/i.test(file)) {
  const m = src.match(/\/\* -{10} Cat art -{10} \*\/([\s\S]*?)\/\* -{10} Cat art end -{10} \*\//);
  if (!m) { console.error('no Cat art block in ' + file); process.exit(1); }
  src = m[1];
}
const A = new Function(src + '\nreturn KockaArt;')()();
let n = 0, bad = 0;
const ok = (cond, msg) => { n++; if (!cond && ++bad <= 40) console.log('FAIL ' + msg); };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);

// ids are new in every drawing: number them by their order, so two drawings can be compared
const norm = svg => { const seen = {}; let k = 0; return svg.replace(/kx[0-9a-z]{1,3}_[0-9a-z]+/g, id => seen[id] || (seen[id] = 'id' + ++k)); };
const draw = (p, o) => norm(A.cat(p, o));
const wellFormed = svg => {
  const stack = [];
  for (const [, close, tag, self] of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (close) { if (stack.pop() !== tag) return false; } else if (!self) stack.push(tag);
  }
  return !stack.length && !/NaN|undefined|Infinity|null/.test(svg);
};

const dress = { body: { slot: 'body', color: '#2f7d4f', accent: '#fff2db', motif: 'snow', shape: 'sweater' }, hat: { slot: 'hat', color: '#da2440', accent: '#fff2db', motif: 'heart', shape: 'santa' }, mittens: { slot: 'mittens', color: '#da2440', accent: '#fff2db', motif: 'heart', shape: 'mittens' } };
const BASE = { plain: {}, thin: { thin: true }, chubby: { chubby: true }, wet: { wet: true }, kitten: { kit: 1 }, dressed: { clothes: dress } };
const FACE = [{ gaze: [-4, 0] }, { gaze: [3, 2] }, { gaze: [99, -99] }, { tilt: 9 }, { tilt: -90 }, { eyes: 'huge' }, { eyes: 'half' }, { eyes: 'closed' }, { content: true }, { earTurn: 'L' }, { earTurn: 'R' }, { yawn: true }, { blep: true }, { nose: true }];
const BODY = [{ tip: true }, { quiver: true }, { tailUp: true }, { groom: 'lick' }, { groom: 'wipe' }, { groom: 'chest' }, { groom: 'freeze' }, { tailNose: true }, { knead: true }, { pawOver: [60, 160] }, { pawOver: ['x'] }];
const IDS = ['nose', 'chin', 'tail', 'paws', 'head', 'ears', 'tailBase', 'belly', 'back', 'lump'];
const name = (p, b, o) => `${p} ${b} ${JSON.stringify(o)}`;

for (const p of A.poses) for (const [b, base] of Object.entries(BASE)) {
  for (const o of [{}, ...FACE, ...BODY, { gaze: [2, 1], tilt: -8, tip: true, earTurn: 'L' }]) {
    const q = Object.assign({ mood: 'calm' }, base, o), at = name(p, b, o);
    try {
      const svg = A.cat(p, q), R = A.regions(p, q), h = A.headPoint(p, q);
      ok(wellFormed(svg), at + ': a whole SVG');
      ok(R.length && R.every(r => IDS.includes(r.id) && /^M/.test(r.path) && !/NaN|undefined/.test(r.path) && r.fur.every(Number.isFinite)), at + ': regions');
      ok(h ? [h.x, h.y].every(Number.isFinite) && (h.nose ? !h.back : h.back) : /^hide/.test(p), at + ': headPoint');
    } catch (e) { ok(false, at + ': ' + e.message); }
  }
}

// seen from behind the face options change nothing; from the front every one of them does
for (const p of A.poses) {
  const h = A.headPoint(p, 'calm');
  if (h && h.back) for (const o of FACE) eq(draw(p, Object.assign({ mood: 'calm' }, o)) === draw(p, 'calm'), true, name(p, 'from behind', o) + ' unchanged');
}
ok(A.poses.some(p => (A.headPoint(p, 'calm') || {}).back), 'there are back views');
for (const p of ['sit', 'loaf', 'lapLoaf', 'inBox', 'scratch']) for (const mood of ['happy', 'calm']) for (const o of FACE) ok(draw(p, Object.assign({ mood }, o)) !== draw(p, mood), name(p, mood, o) + ' changes the drawing');
for (const o of [{ gaze: [3, 0] }, { eyes: 'huge' }, { content: true }, { yawn: true }, { blep: true }]) ok(draw('sleep', o) === draw('sleep', {}), name('sleep', '', o) + ' leaves a sleeper alone');
ok(draw('sit', { gaze: [99, -99] }) === draw('sit', { gaze: [4, -3] }), 'gaze is clamped');
ok(draw('sit', { tilt: -90 }) === draw('sit', { tilt: -14 }), 'tilt is clamped');
for (const o of [{ meow: true }, { openMouth: true }, { yawn: true }]) ok(draw('sit', Object.assign({ blep: true }, o)) === draw('sit', o), 'no blep with ' + Object.keys(o));
ok(!/M0 13\.6V16\.5/.test(A.cat('sit', { yawn: true })), 'a yawn has no closed mouth under it');
ok(draw('groom', {}) === draw('groom', { groom: 'lick' }), 'licking is the default of groom');
ok(!/kx-(lick|wipe)/.test(A.cat('groom', { groom: 'freeze' })), 'a frozen wash does not move');

// the lap paw
eq(A.lapPaw('sit', {}), null, 'no lap paw in sit');
for (const p of ['lapLoaf', 'lapCurl']) for (const kit of [0, 1]) {
  const rest = A.lapPaw(p, { kit }), far = A.lapPaw(p, { kit, pawOver: [rest[0], rest[1] - 200] }), near = A.lapPaw(p, { kit, pawOver: [rest[0] - 10, rest[1] - 20] });
  ok(Math.abs(Math.hypot(far[0] - rest[0], far[1] - rest[1]) - 46) < 0.2, `${p} kit ${kit}: the reach is 46 units (${far} from ${rest})`);
  ok(Math.hypot(near[0] - rest[0] + 10, near[1] - rest[1] + 20) < 0.2, `${p} kit ${kit}: a near point is reached`);
  // the drawn paw lies there: the middle of one of the 'paws' ovals
  const paws = A.regions(p, { kit, pawOver: near }).find(r => r.id === 'paws').path.split('M').slice(1).map(d => { const v = d.match(/-?\d*\.?\d+/g).map(Number), xs = v.filter((_, k) => k % 2 === 0), ys = v.filter((_, k) => k % 2); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; });
  ok(paws.some(q => Math.hypot(q[0] - near[0], q[1] - near[1]) < 1.5), `${p} kit ${kit}: the paw is drawn at lapPaw (${near}; ${paws.join(' | ')})`);
}

// scratch
eq(A.anchors.scratch, [118, 186], 'anchors.scratch');
ok(A.posePoints.scratch.paws.every(Number.isFinite), 'posePoints.scratch.paws');
for (const id of ['head', 'ears', 'nose', 'chin', 'back', 'tailBase', 'paws', 'tail']) ok(A.regions('scratch', 'calm').some(r => r.id === id), 'scratch has the region ' + id);
for (const c of Object.keys(A.neighbours)) for (const kit of [0, 1]) ok(wellFormed(A.neighbour(c, 'scratch', { kit })), c + ' scratches');
{
  // her paws reach the sisal of the post when both stand on the same floor (1.06 = the UI's scale of her box)
  const w = A.itemSize.scratcher.w, up = (186 - A.posePoints.scratch.paws[1]) * 1.06, top = (90 - 21) / 100 * w, bottom = (90 - 80) / 100 * w;
  ok(up < top && up > bottom, `the paws are on the post (${up.toFixed(0)} between ${bottom} and ${top.toFixed(0)})`);
}

// things, effects, rooms
for (const [k, like] of [['lampOn', 'lamp'], ['tunnelEyes', 'tunnel'], ['tunnelTail', 'tunnel']]) {
  ok(A.items.includes(k) && wellFormed(A.item(k)), 'item ' + k); eq(A.itemSize[k], A.itemSize[like], k + ' has the size of ' + like);
}
ok(/kx-eyes/.test(A.item('tunnelEyes')) && /kx-tail/.test(A.item('tunnelTail')), 'the eyes and the tail in the tunnel move');
eq([A.itemPoints.scratcher, A.itemPoints.tunnel, A.itemPoints.lamp], [{ post: { x: 60, y: 44 } }, { mouth: { x: 20, y: 66 }, end: { x: 82, y: 66 } }, { bulb: { x: 50, y: 20 } }], 'item points');
for (const k of ['ripple', 'fibre']) ok(A.fxs.includes(k) && wellFormed(A.fx(k)), 'effect ' + k);
const count = (svg, c) => svg.split(`class="${c}"`).length - 1;
for (const phase of ['day', 'night']) for (const hide of [undefined, 'curtain', 'blanket']) {
  const s = A.room({ id: 'living', phase, season: 'winter', hide });
  ok(wellFormed(s) && ['kx-pic', 'kx-curtL', 'kx-curtR', 'kx-rug', 'kx-rugFolds'].every(c => count(s, c) === 1), `living ${phase} ${hide}: its groups`);
}
ok(count(A.room({ id: 'hall', phase: 'day', season: 'spring' }), 'kx-shoe') === 1, 'the boot in the hall');

// CSS
for (const c of ['kx-yawn', 'kx-yawnM', 'kx-yawnUp', 'kx-warn', 'kx-tip', 'kx-quiver', 'kx-nose', 'kx-lick', 'kx-lickT', 'kx-wipe', 'kx-knead', 'kx-kneadB', 'kx-claw', 'kx-clawB', 'kx-tailW', 'kx-land', 'kx-pic', 'kx-on-pic', 'kx-shoe', 'kx-on-shoe',
  'kx-curtR', 'kx-on-curtR', 'kx-curtL', 'kx-on-curtL', 'kx-rug', 'kx-on-ruff', 'kx-rugFolds']) ok(new RegExp('\\.' + c + '(?![\\w-])').test(A.css), 'css has .' + c);
for (const m of A.css.matchAll(/animation:(kx-[\w-]+)/g)) ok(A.css.includes(`@keyframes ${m[1]}{`), 'keyframes ' + m[1]);
for (const c of ['kx-eyes', 'kx-earR', 'kx-tail', 'kx-breathe']) ok(new RegExp(`\\.${c}\\{animation:[^}]*var\\(--kx-sync`).test(A.css), `.${c} follows --kx-sync`);
ok([...A.css.matchAll(/\.kx-(?:gait|trot|run) [^}]*\}/g)].every(m => !m[0].includes('--kx-sync')), 'the gait does not');
ok(/prefers-reduced-motion:reduce\)\{[^}]*\.kx-fx \*[^}]*animation:none/.test(A.css), 'reduced motion stops the effects');
ok(!/<\/script/i.test(src), 'no closing script tag in the source');

console.log(bad ? `${bad} of ${n} checks FAILED` : `All ${n} checks passed.`);
process.exit(bad ? 1 : 0);
