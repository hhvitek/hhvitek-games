// Tests the Cat art block of Kočka in Node: every pose draws with every option (thin, wet, a kitten, dressed), the regions
// and points stay valid, options of the face leave a back view alone, the "Koxa ožívá" and "Zavři oči" things and CSS are there.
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
const FACE = [{ gaze: [-4, 0] }, { gaze: [3, 2] }, { gaze: [99, -99] }, { tilt: 9 }, { tilt: -90 }, { eyes: 'huge' }, { eyes: 'half' }, { eyes: 'closed' }, { content: true }, { earTurn: 'L' }, { earTurn: 'R' }, { yawn: true }, { blep: true }, { nose: true }, { slowBlink: true }];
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
ok(!A.cat('sit', { yawn: true }).includes('M0 13.6V16.5M-8 16.5Q-4 21.5'), 'a yawn has no closed smile under it');
// cute, never weird (user's decision 2026-12-23): what was redrawn for it must not come back
for (const p of A.poses) for (const o of [{ yawn: true }, { chatter: true }, { meow: true }, { openMouth: true }, { achoo: true }, { grab: true }]) for (const kit of [0, 1])
  ok(!/<path[^>]*fill="(#fff|#ffffff|white)"/i.test(A.cat(p, Object.assign({ mood: 'calm', kit }, o))), name(p, 'kit ' + kit, o) + ': no white teeth');
{ const spin = A.css.match(/@keyframes kx-spin\{(.*)\}/)[1], w = [...spin.matchAll(/scaleX\((-?[\d.]+)\)/g)].map(m => Math.abs(m[1]));
  ok(w.length > 1 && Math.min(...w) >= 0.65, 'the spin is never narrower than .65 of her: ' + w);
  ok([...A.css.match(/@keyframes kx-spinS\{(.*)\}/)[1].matchAll(/scaleX\((-?[\d.]+)\)/g)].every(m => Math.abs(m[1]) === 1), 'the side view of the spin is only mirrored');
  const s = A.cat('trickSpin', 'happy'); ok(['kx-spinS', 'kx-spinF', 'kx-spinB'].every(c => s.includes(c)), 'the spin has its three views'); }
for (const p of ['sit', 'loaf', 'sleep', 'walk1', 'belly']) {
  const dots = [...A.cat(p, { ill: 'fleas' }).split('class="kx-fleas"')[1].matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.]+)" fill="([^"]+)"/g)];
  ok(dots.length >= 3 && dots.every(m => m[3] <= 3 && m[4] !== 'none'), p + ': fleas are small full dots, no rings');
  // outside her: in no region of the body
  const inside = (x, y, path) => path.split('M').slice(1).some(d => { const v = d.match(/-?\d*\.?\d+/g).map(Number), q = []; for (let k = 0; k + 1 < v.length; k += 2) q.push([v[k], v[k + 1]]); let c = false; for (let a = 0, b = q.length - 1; a < q.length; b = a++) if ((q[a][1] > y) !== (q[b][1] > y) && x < (q[b][0] - q[a][0]) * (y - q[a][1]) / (q[b][1] - q[a][1]) + q[a][0]) c = !c; return c; });
  ok(dots.every(m => A.regions(p, { ill: 'fleas' }).filter(r => ['head', 'paws', 'tail'].includes(r.id)).every(r => !inside(+m[1], +m[2], r.path))), p + ': no flea on her');
}
{ // the slow blink: the shut eye with its line comes at once and exactly when the lid has stopped half way, so there is never a slit or a dark socket
  const key = k => [...A.css.match(new RegExp(`@keyframes ${k}\\{(.*)\\}`))[1].matchAll(/([\d.%,]+)\{(?:opacity:([\d.]+)|transform:translateY\((-?[\d.]+)(?:px)?\))\}/g)].flatMap(m => m[1].split(',').map(p => [parseFloat(p), Number(m[2] != null ? m[2] : m[3])]));
  const shut = key('kx-sblinkL'), lid = key('kx-sblink'), on = shut.filter(q => q[1] === 1).map(q => q[0]), off = shut.filter(q => q[1] === 0).map(q => q[0]);
  ok(Math.max(...lid.map(q => q[1])) <= 14, 'the sinking lid never reaches the lower rim');
  ok(on.length && on.every(p => off.every(o => Math.abs(o - p) >= 0.099)) && Math.min(...on) - Math.max(...off.filter(o => o < on[0])) < 0.2 && Math.min(...off.filter(o => o > on[1])) - Math.max(...on) < 0.2, 'the shut eye takes over within a frame');
  const s = A.cat('sit', { slowBlink: true }); ok(s.split('class="kx-sbL"><ellipse').length === 3 && s.split('kx-sbS').length === 3, 'the shut eye covers the whole eye and has its line'); }
{ // licking: the regions lie on the body as it is drawn
  const xs = A.regions('lickOther', 'calm').find(r => r.id === 'back').path.match(/-?\d*\.?\d+/g).map(Number).filter((_, k) => k % 2 === 0); ok(Math.min(...xs) < 62, 'lickOther: the back region follows the body'); }
for (const p of ['carried', 'climb', 'tailCatch']) ok(/stroke="url\(#/.test(A.neighbour('mourek', p, {})), 'a tabby keeps her stripes at the roots of the legs: ' + p);
ok((A.cat('trickSpin', { ill: 'fleas' }).match(/class="kx-fleas"/g) || []).length === 3, 'the fleas are placed anew in every view of the spin');
ok(!/a9d8f2/.test(A.cat('sit', { ill: 'cold' })), 'a cold has no drip under the nose');
{ const L = A.lids({ w: 369, h: 440 }); ok(![L.upper, L.lower].some(s => /fill="#0c0504"|#6b3524|#4a2418/.test(s)), 'the lids have no lashes, no crease and no skin colour'); }
ok(draw('groom', {}) === draw('groom', { groom: 'lick' }), 'licking is the default of groom');
ok(!/kx-(lick|wipe)/.test(A.cat('groom', { groom: 'freeze' })), 'a frozen wash does not move');

// the lap paw
eq(A.lapPaw('sit', {}), null, 'no lap paw in sit');
for (const p of ['lapLoaf', 'lapCurl']) for (const kit of [0, 1]) {
  const rest = A.lapPaw(p, { kit }), far = A.lapPaw(p, { kit, pawOver: [rest[0] + 200, rest[1]] }), near = A.lapPaw(p, { kit, pawOver: [rest[0] + 32, rest[1] - 10] });
  ok(Math.abs(Math.hypot(far[0] - rest[0], far[1] - rest[1]) - 46) < 0.2, `${p} kit ${kit}: the reach is 46 units (${far} from ${rest})`);
  ok(Math.hypot(near[0] - rest[0] - 32, near[1] - rest[1] + 10) < 0.2, `${p} kit ${kit}: a near point is reached`);
  // a finger on her face: the paw stays below the mouth (only grown cats lie on the lap)
  if (!kit) for (let u = 20; u <= 110; u += 10) for (let v = 80; v <= 180; v += 10) { const q = A.lapPaw(p, { kit, pawOver: [u, v] }), m = A.mouth(p, { kit }), e = A.headPoint(p, { kit }); ok(Math.hypot((q[0] - m.x) / 26, (q[1] - m.y) / 14) > 1 && Math.hypot((q[0] - e.x) / 34, (q[1] - e.y) / 24) > 1, `${p} kit ${kit}: the paw at ${q} is off the face (${u}, ${v})`); }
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

// "Zavři oči": the player's lids
for (const [w, h] of [[369, 553], [369, 440], [336, 332]]) {
  const L = A.lids({ w, h }), g = L.geo, at = `lids ${w} × ${h}`, P = c => A.lidPose(g, c);
  ok(wellFormed(L.upper) && wellFormed(L.lower) && /^<svg/.test(L.upper) && /^<svg/.test(L.lower), at + ': two whole SVGs');
  ok([L.top, L.lashTop, g.u0, g.l0, g.sagU, g.sagL, g.lash, g.yM].every(Number.isFinite), at + ': numbers');
  // the lowest point of the upper layer is the soft edge at a corner, the highest of the lower one the soft edge at a corner
  ok(P(0).u + g.sagU + g.lash < 0 && P(0).l - g.sagL - g.lash > h && P(0).dim === 0 && !P(0).inside, at + ': open, both are outside');
  ok(Math.abs(P(A.LID_SHUT).u - g.yM) <= 1 && Math.abs(P(A.LID_SHUT).l - g.yM) <= 1 && P(A.LID_SHUT).inside === 1, at + ': the edges meet at yM');
  ok(P(1).u > P(1).l && P(0.89).u < P(0.89).l && !P(0.89).inside, at + ': shut, they overlap');
  ok(P(1).u - L.top <= 0 && P(1).l - L.lashTop + Number(L.lower.match(/height="([\d.]+)"/)[1]) >= h, at + ': shut, they cover the scene');
  for (let c = 0.02; c <= 1.001; c += 0.02) ok(P(c).u > P(c - 0.02).u && P(c).l < P(c - 0.02).l && P(c).dim >= P(c - 0.02).dim, `${at}: monotonic at ${c.toFixed(2)}`);
}
for (const id of ['living', 'kitchen', 'hall', 'garden']) for (const phase of ['morning', 'day', 'evening', 'night']) for (const more of [{}, { tree: true }, { lamp: { x: 70, y: 420 } }]) {
  const s = A.lidInside(Object.assign({ id, phase, season: 'winter' }, more)), n = c => s.split(`class="${c}"`).length - 1, at = `lidInside ${id} ${phase} ${Object.keys(more)}`;
  ok(wellFormed(s) && n('kx-lg') >= 1 && n('kx-lg') <= 2 && n('kx-ls') >= 3 && n('kx-ls') <= 6, at + ': its glows and spots');
  ok(Number(s.match(/rgba\([\d,]+,([\d.]+)\)/)[1]) * 0.8 >= 0.25, at + ': never dark');
}
ok(wellFormed(A.lidInside({})), 'lidInside without anything');

// the slow blink, the statue, walkPaw, the chatter, the tit
const crypto = require('crypto'), hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
// the drawings of 1.0.40: an option nobody asked for changes nothing. A pose redrawn on purpose gets a new hash here (2026-12-23: the rosier cheeks, the patches on the back of the head)
const GOLD = {sit: '8854ea6ea6ff', loaf: '562e3f22a963', sleep: '4f00b0ddfcba', window: '0752441fd1ef', crouch: '38a324b03cbb', walk1: 'beb1dcc34cd6', trot: 'e1ee5cc00946', lapLoaf: 'b6c2495551fd', stalk: '5bd6a1d10864', trickSit: '495b039c4c7f'};
for (const [p, h] of Object.entries(GOLD)) eq(hash(['calm', 'happy'].map(mood => draw(p, { mood, gaze: [2, 1] }) + norm(A.neighbour('liza', p, { mood, kit: 1 }))).join('')), h, p + ' as in 1.0.40');
for (const p of ['sit', 'loaf', 'lapLoaf', 'crouch', 'inBox', 'trickSit', 'walkPaw']) for (const mood of ['happy', 'calm', 'grumpy', 'sad']) for (const kit of [0, 1]) {
  const s = A.cat(p, { mood, kit, slowBlink: true }), at = `${p} ${mood} kit ${kit} slowBlink`;
  ok(wellFormed(s) && s.split('kx-sbU').length === 3 && s.split('kx-sbL').length === 3 && !s.includes('class="kx-eyes"'), at + ': two lids on both eyes, no ordinary blink');
}
for (const k of Object.keys(A.neighbours)) ok(/kx-sbU/.test(A.neighbour(k, 'sit', { slowBlink: true })), k + ' blinks slowly');
for (const [p, o] of [['sulk', {}], ['window', {}], ['sleep', {}], ['loaf', { asleep: true }], ['sit', { eyes: 'closed' }], ['sit', { eyes: 'squint' }], ['sit', { eyes: 'cross' }], ['sit', { yawn: true }]])
  ok(draw(p, Object.assign({ slowBlink: true }, o)) === draw(p, o), name(p, 'slowBlink', o) + ' is ignored');
ok(A.poses.includes('walkPaw') && A.headPoint('walkPaw', 'calm').nose, 'walkPaw has a face');
for (const id of ['nose', 'chin', 'tail', 'paws', 'head', 'ears', 'tailBase', 'back']) ok(A.regions('walkPaw', 'calm').some(r => r.id === id), 'walkPaw has the region ' + id);
eq(A.regions('walkPaw', 'calm').map(r => r.id), A.regions('walk1', 'calm').map(r => r.id), 'walkPaw has the regions of walk1');
ok(!/kx-(leg|knee|gait|bobber)/.test(A.cat('walkPaw', 'calm')), 'walkPaw stands still');
for (const [p, face] of [['window', false], ['sit', true], ['loaf', true], ['crouch', true]]) for (const kit of [0, 1]) for (const mood of ['happy', 'grumpy']) {
  const s = A.cat(p, { chatter: true, kit, mood, gaze: [-3, -3] }); ok(wellFormed(s) && /kx-chatter/.test(s) && /kx-jaw/.test(s) === face && !s.includes('class="kx-eyes"'), `${p} ${mood} kit ${kit} chatter: the head shivers${face ? ', the jaw beats' : ''}`);
}
for (const [p, o] of [['window', { asleep: true }], ['loaf', { asleep: true }], ['sit', { yawn: true }], ['sit', { meow: true }]]) ok(draw(p, Object.assign({ chatter: true }, o)) === draw(p, o), name(p, 'chatter', o) + ' is ignored');
ok(A.fxs.includes('chat') && wellFormed(A.fx('chat')), 'effect chat');
eq(new Set(['sit', 'peck', 'look', 'fly'].map(pose => A.tit({ pose }))).size, 4, 'four poses of the tit');
for (const o of [{ pose: 'sit' }, { pose: 'peck' }, { pose: 'look' }, { pose: 'fly' }, { pose: 'toString' }, undefined]) ok(wellFormed(A.tit(o)) && /class="kx-tit" viewBox="0 0 40 40"/.test(A.tit(o)), 'tit ' + JSON.stringify(o));
ok(A.titSize > 0 && ['sill', 'bar', 'away'].every(k => Number.isFinite(A.titSpots.living[k].x + A.titSpots.living[k].y)), 'the places of the tit');
ok(A.pawPrint().includes('#a9bccb') && A.pawPrint('#f0a860').includes('#f0a860'), 'the colour of a paw print');
for (const k of ['kx-sblink', 'kx-sblinkL', 'kx-sbnod', 'kx-chatter', 'kx-jaw', 'kx-lidglow', 'kx-lidspot', 'kx-lidswell', 'kx-tithop', 'kx-titflap']) {
  const m = A.css.match(new RegExp(`@keyframes ${k}\\{(.*)\\}`));
  ok(m && [...m[1].matchAll(/([\w-]+):/g)].every(q => ['opacity', 'transform'].includes(q[1])), k + ' animates only opacity and transform');
}
ok(/\.kx-stone \.koxa \*\{animation:none!important\}/.test(A.css), 'kx-stone stops every loop');
// what still moves on a statue is !important too, so it must not reach reduced motion
{ const i = A.css.indexOf('@media (prefers-reduced-motion:no-preference){'), j = A.css.indexOf('\n}\n', i); ok(i > 0 && j > i && !/\.kx-stone[^}]*infinite!important|\.kx-stone[^}]*1!important/.test(A.css.slice(0, i) + A.css.slice(j)), 'the exceptions of kx-stone only without reduced motion'); }
for (const c of ['.kx-lg', '.kx-ls', '.kx-tit', '.kx-tit *']) ok(A.css.slice(A.css.lastIndexOf('prefers-reduced-motion:reduce')).split('{')[1].split(',').includes(c), 'reduced motion stops ' + c);

// Anička: every pose with every option is a whole drawing, its points are numbers, the options that belong elsewhere do nothing
const girl = (p, o) => norm(A.girl(p, Object.assign({ mood: 'happy' }, o)));
for (const p of ['bend', 'back', 'front']) ok(A.girlPoses.includes(p), 'girl pose ' + p);
const GOPTS = [{}, { nod: 14 }, { nod: -14 }, { tiptoe: true }, { palm: true }, { palm: true, reach: { x: 300, y: 300 } }, { grab: true }, { rest: true, nod: 8 }, { chair: true }, { chair: true, lapCat: true }, { floor: true }, { hug: true }, { hold: true }, { hug: 'low', chair: true }, { hug: true, floor: true }, { hold: true, lift: 1 }, { hold: true, lift: 2 }, { ribbon: true }, { ribbon: 'hide' }];
for (const p of A.girlPoses) for (const o of GOPTS) for (const w of [{}, { winter: true, flip: true }, { layer: 'body' }, { layer: 'arm' }, { food: 'bun', eat: true }]) {
  const q = Object.assign({}, o, w), at = name('girl ' + p, '', q), P = A.girlPoints(p, q);
  ok(wellFormed(girl(p, q)), at + ': a whole SVG');
  ok(P.anchor && P.head && P.hand && !P.mouth === (p === 'back') && Object.values(P).every(v => !v || Number.isFinite(v.x + v.y)), at + ': points');
}
for (const [p, o] of [['stand', { nod: 9 }], ['stand', { tiptoe: true }], ['back', { tiptoe: true }], ['back', { nod: 9 }], ['crouch', { palm: true }], ['crouch', { grab: true }], ['crouch', { rest: true }], ['sit', { chair: true }], ['hold', { hug: true }], ['walk', { hold: true }], ['bend', { hold: true }]])
  ok(girl(p, o) !== girl(p, {}), name('girl ' + p, '', o) + ' changes the drawing');
for (const [p, o] of [['stand', { palm: true }], ['crouch', { tiptoe: true }], ['stand', { chair: true }], ['stand', { hug: true }]]) ok(girl(p, o) === girl(p, {}), name('girl ' + p, '', o) + ' is ignored');
ok(girl('stand', { nod: 90 }) === girl('stand', { nod: 20 }), 'the nod is clamped');
for (const k of ['palm', 'grab']) { const h = A.girlPoints('crouch', { [k]: true, reach: { x: 400, y: 300 } }).hand; ok(h.x < 235, k + ': the arm is never stretched'); }
for (const [p, o] of [['hold', { hug: true }], ['walk', { hold: true }], ['bend', { hold: true }], ['hold', {}]]) ok(A.girlPoints(p, o).hold, 'girl ' + p + ' has a place for Koxa');
eq(A.girlPoints('walk', { hold: true }).hold, A.girlPoints('hold', { hug: true }).hold, 'she carries Koxa at one height');
// the in-betweens with Koxa: the lift goes up and towards her in one direction, sitting down lowers Koxa to the lap
{ const at = (p, o) => A.girlPoints(p, Object.assign({ mood: 'happy' }, o)), L = [at('bend', { lift: 1 }), at('bend', { lift: 2 }), at('hold', { hug: true })].map(P => P.hold);
  ok(L[0].x > L[1].x && L[1].x > L[2].x && L[0].y > L[1].y && L[1].y > L[2].y, 'the lift: ' + JSON.stringify(L));
  eq(at('front', { hug: true }).hold, { x: 120, y: 153 }, 'turning round, Koxa hangs before her middle');
  eq(at('front', { hug: true, flip: true }).hold, { x: 120, y: 153 }, 'the same mirrored');
  for (const o of [{ chair: true }, { floor: true }, {}]) {
    ok(at('sit', Object.assign({ hug: true }, o)).hold && !at('sit', Object.assign({ lapCat: true }, o)).hold, 'sit hug has a place for an upright Koxa');
    ok(at('sit', Object.assign({ hug: 'low' }, o)).lap.y < at('sit', Object.assign({ lapCat: true }, o)).lap.y, 'sit hug low is above the lap');
  }
  ok(girl('walk', { ribbon: true }) !== girl('walk', {}) && girl('stand', { ribbon: 'hide' }) !== girl('stand', {}), 'the ribbon dragged and hidden');
  ok(!/kx-gdangle/.test(girl('sit', { chair: true, hug: true })), 'no swinging legs under Koxa');
}
// the hall door and the garden gate open: off by default, nothing in the other rooms
for (const id of ['living', 'kitchen', 'hall', 'garden']) for (const phase of ['day', 'night']) for (const season of ['summer', 'winter']) {
  const q = { id, phase, season, month: 12, day: 12, flap: true }, s = norm(A.room(Object.assign({ open: true }, q)));
  ok(wellFormed(s) && (s !== norm(A.room(q))) === (id === 'hall' || id === 'garden'), 'room open ' + id + ' ' + phase + ' ' + season);
}
ok(!/kx-geyes|kx-gm-undefined/.test(girl('back', {})), 'no face from behind');
for (const p of A.girlPoses) ok(/kx-gidle/.test(girl(p, {})) === ['stand', 'back', 'front', 'hold', 'wave', 'call'].includes(p) && /kx-gnodl/.test(girl(p, {})) === (p !== 'walk'), 'girl ' + p + ': the idle motion');
ok(/kx-gdangle/.test(girl('sit', { chair: true })) && !/kx-gdangle/.test(girl('sit', { chair: true, lapCat: true })), 'the legs swing only without a cat on her lap');
ok(!/kx-gbob|kx-garm/.test(girl('walk', { hold: true })) && /kx-gleg/.test(girl('walk', { hold: true })), 'carrying: only the legs move');
for (const k of ['kx-gidle', 'kx-gidleh', 'kx-gnodl', 'kx-gdangle', 'kx-gtip', 'kx-gtips', 'kx-gtipb', 'kx-gtrail']) {
  const m = A.css.match(new RegExp(`@keyframes ${k}\\{(.*)\\}`));
  ok(m && [...m[1].matchAll(/([\w-]+):/g)].every(q => q[1] === 'transform'), k + ' animates only transform');
}

// CSS
for (const c of ['kx-yawn', 'kx-yawnM', 'kx-yawnUp', 'kx-warn', 'kx-tip', 'kx-quiver', 'kx-nose', 'kx-lick', 'kx-lickT', 'kx-wipe', 'kx-knead', 'kx-kneadB', 'kx-sbU', 'kx-sbL', 'kx-stone', 'kx-chatter', 'kx-jaw', 'kx-lg', 'kx-ls', 'kx-swell', 'kx-tit', 'kx-claw', 'kx-clawB', 'kx-tailW', 'kx-land', 'kx-pic', 'kx-on-pic', 'kx-shoe', 'kx-on-shoe',
  'kx-curtR', 'kx-on-curtR', 'kx-curtL', 'kx-on-curtL', 'kx-rug', 'kx-on-ruff', 'kx-rugFolds']) ok(new RegExp('\\.' + c + '(?![\\w-])').test(A.css), 'css has .' + c);
for (const m of A.css.matchAll(/animation:(kx-[\w-]+)/g)) ok(A.css.includes(`@keyframes ${m[1]}{`), 'keyframes ' + m[1]);
for (const c of ['kx-eyes', 'kx-earR', 'kx-tail', 'kx-breathe']) ok(new RegExp(`\\.${c}\\{animation:[^}]*var\\(--kx-sync`).test(A.css), `.${c} follows --kx-sync`);
ok([...A.css.matchAll(/\.kx-(?:gait|trot|run) [^}]*\}/g)].every(m => !m[0].includes('--kx-sync')), 'the gait does not');
ok(/prefers-reduced-motion:reduce\)\{[^}]*\.kx-fx \*[^}]*animation:none/.test(A.css), 'reduced motion stops the effects');
{ // no two things in the page share an id, however long it is open: her pupil was cut by the window's clip (`${id}c`)
  const B = new Function(src + '\nreturn KockaArt;')()(), seen = new Set(), twice = new Set();
  const take = svg => { for (const [, id] of svg.matchAll(/ id="([^"]+)"/g)) { if (seen.has(id)) twice.add(id); seen.add(id); } };
  for (const phase of ['day', 'night']) for (const id of ['living', 'kitchen', 'hall', 'garden']) take(B.room({ id, phase, season: 'summer' }));
  const rooms = seen.size;
  for (let k = 0; k < 1500; k++) take(B.cat('sit', { mood: 'calm', eyes: 'huge', gaze: [-3, -3] }));
  ok(rooms > 5 && seen.size > 5000 && !twice.size, `ids are used once: ${rooms} in the rooms, ${seen.size} in all, twice ${[...twice].slice(0, 5)}`);
}
ok(!/<\/script/i.test(src), 'no closing script tag in the source');

console.log(bad ? `${bad} of ${n} checks FAILED` : `All ${n} checks passed.`);
process.exit(bad ? 1 : 0);
