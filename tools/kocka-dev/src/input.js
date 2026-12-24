// KockaInput(): gestures, tilt, microphone, synthesized sounds and vibration for Kočka (SPEC §7).
// One global factory, no DOM access at load time; the DOM is touched only inside the functions it returns.
//
// const I = KockaInput();
//
// Gestures:  const g = I.attach(el, opts)   g() or g.detach() removes it; g.setMode(m), g.mode(), g.cancel(), g.active()
//   The caller sets `touch-action:none` (and user-select:none) on el. Pointer Events; mouse and pen = one finger.
//   Pointers that start on `opts.ignore` elements inside el (default buttons, links, inputs, [data-no-gesture])
//   are left alone, so ordinary buttons in the scene keep working.
//   opts.mode          'care' (default: items, Koxa, taps) | 'laser' (only the dot) | 'drag' (items and taps only) |
//                      'train' (tricks: tap (with region, e.g. paws), swipe, doubleSwipe, circle; no strokes, no
//                      pickup, no items) | 'minigame' (raw pdown / pmove / pup for every pointer, nothing recognized)
//   opts.hitRegion(x,y)   → { id, fur: [dx, dy] } or null; x, y are el's CSS px (the caller maps them to the art)
//   opts.hitCat(x,y)      → bool (default: hitRegion is not null)
//   opts.hitItem(x,y)     → draggable item id or null (checked before Koxa)
//   opts.hitTarget(x,y,item) → drop target id or null; item is 'cat' while carrying Koxa
//   opts.lidZone(x,y,el)  → bool (default: never): may a pull of the player's eyelids start at this point ('care' only);
//                         el: the button of opts.lidOver under it, else undefined
//   opts.lidOver          selector of ignored buttons on which a pull may start too (when lidZone allows it). Until it is
//                         one the finger is the button's: nothing is emitted, the pointer is not captured. From lidStart
//                         on it is, and the caller must drop a click of the button that may still come
//   opts.canFlick(item)   → bool (default true): may this item be flicked
//   opts.catWidth         number or getter: Koxa's drawn width in px; the stroke step is then
//                         clamp(STROKE_STEP_REL × width, STROKE_STEP_MIN, STROKE_STEP) (without it STROKE_STEP)
//   opts.strokeStep       number or getter: overrides that step (px)
//   opts.time(e)          → ms of a pointer event (default e.timeStamp; tests may pass their own clock)
//   opts.on(ev)           receives { type, ... }:
//     tap        { x, y, item, region, cat, t, pat }   released before LONG_MS, moved < SLOP px and did not rub;
//                t = ms of the release (opts.time); pat only in 'care' (the key is absent in other modes): the run of
//                taps on a cat this tap belongs to (Škádlení, SPEC §13.1), { n, ms, cv, region, fast } when the tap is on a cat
//                (cat, a region hit, no item), else null. n = taps in the run including this one; ms, cv = rhythm() of
//                the run's last PAT_WINDOW tap times; region = the hit region's id; fast below. A pat continues the run when it
//                comes ≤ PAT_GAP ms after the previous one and hits the same region id, or the same cat (Koxa: no
//                'v:' prefix; a visitor: the same 'v:<id>:' prefix) ≤ PAT_NEAR px from the previous tap; otherwise a
//                new run starts (n = 1). fast = the quick taps in a row on the same cat, any region, each ≤ PESTER_GAP
//                ms after the one before (pestering; 1 = not quick). The run is cleared by a tap with pat null, every other emitted event, every
//                pointer released (or taken by the browser) without a tap (fingers that were only ignored, a resting
//                thumb or a third finger, do not count), setMode(), cancel() and detach(). Two fingers that overlap in
//                time on Koxa are a scratch (no taps) as before; taps that do not overlap form a run like any taps.
//     longpress  { x, y, id }                      LONG_MS still, not on Koxa and not on an item; then exactly one of:
//     longpressEnd { x, y, moved, id }                 … the finger lifted (moved false) or drifted over HOLD_DRIFT px from
//                                                  where it pressed (moved true; that finger does nothing any more)
//                                                  or cancel { what: 'hold', id }; id = the finger's pointerId
//     pickup     { x, y, region }                  LONG_MS still on Koxa (rubbing over HOLD_PATH px or turning back
//                                                  HOLD_REVERSALS times is not still); region = the one under the
//                                                  finger ({ id, fur } or null); then:
//     carry      { x, y, target }                  … while she is carried
//     drop       { x, y, target }                  … released (target from hitTarget(x, y, 'cat'))
//     stroke     { region, along, speed, rough, x, y, dx, dy }   'care' only, every stroke step of path (and the
//                rest ≥ STROKE_TAIL px on release); region = the one most of the segment went over; speed ≥
//                STROKE_SLOW px/s; along = 'along' | 'against' | 'sideways'; rough = too fast
//     swipe      { dir: 'up'|'down'|'left'|'right', dx, dy, x, y }   a quick straight one-finger move that did not
//                start on Koxa and did not stroke her (tricks)
//     scratchStart { region, fingers }, scratch { region, seconds: 1, fingers, x, y } (once per second), scratchEnd { fingers }
//                two fingers, both on Koxa, moving back and forth (≥ SCRATCH_REVERSALS reversals in SCRATCH_WINDOW
//                ms); region: an ear if a finger is on one, else a finger's region, else their midpoint's. fingers: 1 =
//                one finger that started on Koxa rubbing on the spot (isRub: those reversals within RUB_MAX px; no
//                tap, no pickup, no strokes meanwhile). A stroke segment that went back and forth (straightness <
//                STROKE_STRAIGHT) is never a stroke.
//   Several fingers: a finger that only rests (a thumb holding the phone) is ignored and the next finger runs as a
//   normal gesture; while a gesture runs, another finger is ignored unless both are on Koxa (then a scratch; if one
//   of them rests and the other moves one way it turns back into a stroke). After a scratch the finger left may
//   start a new gesture.
//     dragStart  { item, x, y }, dragMove { item, x, y, target }
//     dragEnd    { item, x, y, target }            a drag ends with exactly one of dragEnd, flick or cancel
//     flick      { item, x, y, vx, vy }            released faster than FLICK_MIN px/s and not over a target
//     laser      { x, y, on }                      'laser' mode: on = true while the finger is down (use follow())
//     doubleSwipe { dir, x, y }                    two swipes the same way, the 2nd starting ≤ DOUBLE_SWIPE_MS after (after the second
//                                                  swipe event; a UI waiting for a single swipe waits that long)
//     circle     { dir: 'cw'|'ccw', radius, x, y }  'train' only: a roughly circular path ≥ TRAIN_CIRCLE_DEG° within
//                                                  TRAIN_CIRCLE_MS, radius CIRCLE_R_MIN…CIRCLE_R_MAX (x, y = its centre)
//     trainMiss  { reason, dx, dy, x, y }          'train' only: a moved gesture that was no cue; reason 'slow' |
//                                                  'short' | 'notStraight' | 'notRound' | 'tooSmall' (dx, dy = net move)
//   In 'train' a swipe may take up to TRAIN_SWIPE_MS (elsewhere SWIPE_MS).
//     pdown / pmove / pup { id, x, y, t }           'minigame' only (pup has cancel: true when the browser took it)
//     lidStart   { id, x, y } (button: true on opts.lidOver)   'care' only: a finger that went down where lidZone() is true, not on a
//                                                  cat or an item, passed SLOP px (on a button LID_BUTTON) mostly downwards (dy ≥ LID_RATIO ×
//                                                  |dx|) before it was held LONG_MS or rubbed; x, y = where it went down,
//                                                  id = its pointerId. Decided once: a stroke never turns into a pull, nor a
//                                                  pull into a stroke. That finger gives no stroke, swipe, tap or long
//                                                  press, and another finger is ignored meanwhile. Then:
//     lid        { id, x, y, dy }                  … at once and on every move; dy = y − the down point (may be negative)
//     lidEnd     { id, x, y, dy }                  … lifted; or cancel { what: 'lid', id }; exactly one of the two
//     cancel     { what: 'drag'|'carry'|'hold'|'lid', item }   the browser took the pointer, or setMode/cancel/detach
//                                                  mid-gesture ('hold' and 'lid' have an id, no item)
//
// Tilt:   I.tilt.start(onTilt, onState), stop(), level(), askPermission() → Promise(state), state()
//   onTilt({ ax, ay }) on every sensor reading: −1…1 in screen axes (x right, y down; the sine of the tilt from the
//   levelled position), corrected for screen.orientation.angle, with a dead zone. onState('off'|'wait'|'ok'|'none'|
//   'ask'): 'ask' = iOS needs askPermission() from a tap; 'none' = no sensor (it still switches to 'ok' if readings
//   come late). The position at start, at level() and on coming back to the page counts as level (like Kulička).
// Microphone:  I.mic.start(onLevel, onCall, onState, { maxMs }), stop(), state(), threshold (0…1, settable)
//   Call it from a tap. Loudness only (RMS of an AnalyserNode), nothing is recorded, stored or sent. onLevel(0…1)
//   every MIC_POLL_MS; onCall() when the level stays ≥ threshold for MIC_CALL_MS (then MIC_COOLDOWN_MS pause).
//   States 'off'|'ask'|'ok'|'denied'|'none'. The tracks are released on stop(), on maxMs and when the page hides.
// Sound:  I.sound.meow(mood) → variant, say(kind, { gain }) → kind|null, purr(on, intensity 0…1, { kind, pulse }), nom(), hiss(),
//   chirp(), fx(name, o) → name|null, fxStop() (cuts the computed effects short), FX, setEnabled(bool), unlock(),
//   KINDS, PURRS, last(), lastCall() (without hiss, nom, purr), purring(), purrKind() ('' = quiet), purrBreath() ({ inn, u } = the breath and how far it is, 0…1), enabled(), hush() (stops every purr and the computed effects), render(kind, rate?, {
//   voice, intensity, pulse, purr (its kind), raw, … the effect's own options }) → Promise({ data, rate, params }) (offline, for
//   tests). meow() picks a variant fitting the mood ('happy'|'calm'|'grumpy'|'sad'|'want'|'offended'),
//   never the call she made last; kinds: mew, meow, demand, plaintive, chirp, trill, question, yowl, hiss, purr, nom,
//   lap and, only in Koxa's voice, greet (mrrau), double (mňa-au), long, sleepy, beg (two
//   or three short rising ones), grumble (mrou), chirrup (mrk-mrk-mrk), mm; every
//   call is randomized (pitch, length, contour, articulation, loudness). purr(true, x) while purring only changes the
//   intensity; with { kind } it melts into another of PURRS: content (default), sleepy (slower, quieter), happy (default
//   with a pulse); pulse = seconds of one swell (kneading: 0.7), without it steady. WebAudio, no files: Koxa's
//   voice is computed sample by sample (the harmonics of a weak-fundamental voice shaped by four moving formants, and
//   breath, fitted to measured real cats, SPEC §12a). I.sound.other is the neighbour cats' voice (the older node synthesis, so a visitor never sounds like Koxa):
//   other.meow(mood or kind, { pitch }) → kind, other.say(kind, { pitch }) → kind|null, other.purr(on, intensity),
//   other.purring(), other.render(kind, rate?, o); its purr runs beside Koxa's. fx(name, o): one effect, FX = sneeze,
//   splash, shake, clink (nodes, SPEC §13.1) and the computed scratch (o.n strokes, 4: claws on sisal), thump (o.n paw
//   beats of a gallop, 6; o.far 0…1: from another room), swish (a curtain), knock (wood), yawn, sniff, tweet, pad (one
//   soft paw step; o.near 0…1: louder and brighter), chatter (o.n clicks of her teeth at a bird, 9), tit (the great
//   tit's two notes; o.far 0…1: behind glass); randomized a little every time; they are not meow kinds (never in
//   KINDS); null when the name is unknown or the
//   sound is silent (the same gates as say). The AudioContext is created on the first user gesture (attach() calls
//   unlock() on taps; call it from your own buttons too). Silent when disabled, before any gesture and while the page
//   is hidden.
// Vibration:  I.vibrate(pattern) (ms, an array or a name from I.BUZZ), I.setVibrate(bool)
// Pure helpers (tests): classifyStroke(fur, dx, dy, dt, path?), reversals(samples), isScratch(samples),
//   flickVelocity(samples) → { vx, vy, speed }, follow(p, target, dtMs, lagMs?), stepToy(b, dtS, w, h),
//   strokeStepFor(catWidth), holdMoved(samples), majorityRegion([region|null]), isRub(samples), isCircle(samples),
//   isDoubleSwipe([{ dir, t }]), classifyCue(samples, t0?) → { type: 'circle'|'swipe'|'miss', dir?, reason?, dx, dy },
//   voiceParams(kind, rnd?) (one randomized call of the older voice), pickKind(mood, last, rnd?, table?), callParams(kind, rnd?)
//   and synthCall(p, rate?, rnd?) → Float32Array (one call of Koxa's voice), synthPurr(rnd?, kind?) →
//   { x: Float32Array at 11025 Hz, seconds, breaths } (a loop), synthHiss(rate?, rnd?) → Float32Array, synthFx(name, rate?, rnd?, o?) → Float32Array
//   (one computed effect),
//   rhythm(times) → { n, ms, cv } (ascending tap times in ms: n = count, ms = the mean interval rounded, cv = its
//   population standard deviation / mean rounded to 0.01; fewer than 2 times → ms 0, cv 0)
//   samples = [{ x, y, t }] with t in ms. I.T = all thresholds.
function KockaInput() {
  'use strict';
  /* SPEC §7 thresholds (px are CSS px, times ms, speeds px/s) */
  const T = {
    SLOP: 10, LONG_MS: 450, HOLD_PATH: 25, HOLD_JITTER: 3, HOLD_REVERSALS: 2, HOLD_DRIFT: 24,
    STROKE_STEP: 40, STROKE_STEP_MIN: 24, STROKE_STEP_REL: 0.12, STROKE_TAIL: 20,
    STROKE_SLOW: 120, STROKE_FAST: 900, ALONG_COS: 0.5,
    SCRATCH_WINDOW: 1200, SCRATCH_REVERSALS: 3, SCRATCH_EMIT_MS: 1000, REVERSAL_MIN: 5, SCRATCH_IDLE_MS: 400,
    RUB_MAX: 50, STROKE_STRAIGHT: 0.6,
    FLICK_MIN: 600, FLICK_WINDOW: 100, SAMPLE_KEEP: 250,
    SWIPE_MIN: 60, SWIPE_MS: 600, SWIPE_STRAIGHT: 0.8, DOUBLE_SWIPE_MS: 1000,
    TRAIN_SWIPE_MS: 1200, TRAIN_CIRCLE_MS: 3000, TRAIN_CIRCLE_DEG: 270, CUE_TURN_DEG: 180,
    CIRCLE_DEG: 300, CIRCLE_MS: 1500, CIRCLE_R_MIN: 40, CIRCLE_R_MAX: 200, CIRCLE_DEV: 0.25, CIRCLE_STEADY: 0.8,
    LASER_LAG_MS: 80,
    TOY_FRICTION: 1.2, TOY_BOUNCE: 0.6,
    TILT_DEAD: 0.025, TILT_WAIT_MS: 1000, TILT_LEVEL_MS: 300, TILT_SMOOTH: 0.4,
    MIC_CALL_LEVEL: 0.6, MIC_CALL_MS: 250, MIC_COOLDOWN_MS: 1500, MIC_POLL_MS: 50, MIC_FLOOR_DB: -60,
    LID_RATIO: 1.2, LID_BUTTON: 20,
    PAT_GAP: 900, PAT_NEAR: 24, PAT_WINDOW: 6, PESTER_GAP: 250,
  };
  const BUZZ = { tap: 10, purr: [6, 60, 6, 60, 6, 60, 6], bite: 70, call: [20, 80, 20], knead: [8, 340, 8, 340, 8],
    step: 8, boop: [14, 50, 22], pounce: 40 };
  const IGNORE = 'button,a,input,select,textarea,label,[data-no-gesture]';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Pure helpers ---------- */
  // direction of a stroke against the region's fur, and its speed
  function classifyStroke(fur, dx, dy, dt, path) {
    const len = Math.hypot(dx, dy), dist = path > 0 ? path : len;
    const speed = dist / (Math.max(1, dt) / 1000);
    const fl = fur ? Math.hypot(fur[0], fur[1]) : 0;
    const cos = len && fl ? (dx * fur[0] + dy * fur[1]) / (len * fl) : 0;
    const along = cos >= T.ALONG_COS ? 'along' : cos <= -T.ALONG_COS ? 'against' : 'sideways';
    return { along, cos, speed, slow: speed < T.STROKE_SLOW, rough: speed > T.STROKE_FAST };
  }
  // how many times a finger turned back along its main axis (jitter under REVERSAL_MIN px ignored)
  function reversals(samples) {
    const n = samples ? samples.length : 0;
    if (n < 3) return 0;
    let mx = 0, my = 0;
    for (const s of samples) { mx += s.x; my += s.y; }
    mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0;
    for (const s of samples) { const a = s.x - mx, b = s.y - my; sxx += a * a; syy += b * b; sxy += a * b; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(ang), uy = Math.sin(ang);
    const proj = s => s.x * ux + s.y * uy;
    let dir = 0, ext = proj(samples[0]), lo = ext, hi = ext, count = 0;
    for (let i = 1; i < n; i++) {
      const p = proj(samples[i]);
      if (!dir) {
        lo = Math.min(lo, p); hi = Math.max(hi, p);
        if (p - lo >= T.REVERSAL_MIN) { dir = 1; ext = p; } else if (hi - p >= T.REVERSAL_MIN) { dir = -1; ext = p; }
      } else if ((p - ext) * dir > 0) ext = p;
      else if ((ext - p) * dir >= T.REVERSAL_MIN) { count++; dir = -dir; ext = p; }
    }
    return count;
  }
  // one finger rubbing on the spot: a scratch (reversals) whose swing stays within RUB_MAX px along its main axis
  function isRub(samples) {
    if (!isScratch(samples)) return false;
    const end = samples[samples.length - 1].t, w = samples.filter(s => s.t >= end - T.SCRATCH_WINDOW);
    let mx = 0, my = 0;
    for (const s of w) { mx += s.x; my += s.y; }
    mx /= w.length; my /= w.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const s of w) { const a = s.x - mx, b = s.y - my; sxx += a * a; syy += b * b; sxy += a * b; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(ang), uy = Math.sin(ang);
    let lo = Infinity, hi = -Infinity;
    for (const s of w) { const p = s.x * ux + s.y * uy; lo = Math.min(lo, p); hi = Math.max(hi, p); }
    return hi - lo <= T.RUB_MAX;
  }
  // a roughly circular path (the last CIRCLE_MS ms): ≥ CIRCLE_DEG degrees around a fitted centre, radius
  // CIRCLE_R_MIN…CIRCLE_R_MAX px, mean distance from the circle ≤ CIRCLE_DEV × radius, turning one way (net turn ≥
  // CIRCLE_STEADY × all turning); → { dir: 'cw'|'ccw' (as seen on the screen), radius, cx, cy, deg } or null
  function isCircle(samples, o = {}) {
    const f = circleFit(samples, o.ms || T.CIRCLE_MS);
    if (!f || f.radius < T.CIRCLE_R_MIN || f.radius > T.CIRCLE_R_MAX) return null;
    if (f.dev > T.CIRCLE_DEV * f.radius || f.deg < (o.deg || T.CIRCLE_DEG) || !f.steady) return null;
    return { dir: f.dir, radius: f.radius, cx: f.cx, cy: f.cy, deg: f.deg };
  }
  // the circle that fits the last ms of a path best: { radius, cx, cy, dev (mean distance from it), deg (turned
  // around its centre), dir, steady (turning one way) } or null
  function circleFit(samples, ms) {
    if (!samples || samples.length < 8) return null;
    const end = samples[samples.length - 1].t, w = samples.filter(s => s.t >= end - ms), n = w.length;
    if (n < 8) return null;
    let mx = 0, my = 0;
    for (const s of w) { mx += s.x; my += s.y; }
    mx /= n; my /= n;
    // Kasa fit: x² + y² + a·x + b·y + c = 0 (least squares, around the mean for precision)
    let xx = 0, yy = 0, xy = 0, sx = 0, sy = 0, xz = 0, yz = 0, sz = 0;
    for (const s of w) {
      const x = s.x - mx, y = s.y - my, z = x * x + y * y;
      xx += x * x; yy += y * y; xy += x * y; sx += x; sy += y; xz += x * z; yz += y * z; sz += z;
    }
    const M = [[xx, xy, sx], [xy, yy, sy], [sx, sy, n]], v = [-xz, -yz, -sz];
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M);
    if (!(Math.abs(D) > 1e-6)) return null;
    const col = k => M.map((row, i) => row.map((x, j) => (j === k ? v[i] : x)));
    const a = det(col(0)) / D, b = det(col(1)) / D, c = det(col(2)) / D;
    const cx = -a / 2, cy = -b / 2, r2 = cx * cx + cy * cy - c;
    if (!(r2 > 0)) return null;
    const radius = Math.sqrt(r2);
    let dev = 0, net = 0, all = 0, prev = null;
    for (const s of w) {
      const x = s.x - mx - cx, y = s.y - my - cy;
      dev += Math.abs(Math.hypot(x, y) - radius);
      const ang = Math.atan2(y, x);
      if (prev !== null) { let d = ang - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; net += d; all += Math.abs(d); }
      prev = ang;
    }
    return { radius, cx: cx + mx, cy: cy + my, dev: dev / n, deg: Math.abs(net) * 180 / Math.PI,
      dir: net > 0 ? 'cw' : 'ccw', steady: Math.abs(net) >= T.CIRCLE_STEADY * all };      // y grows downwards: + = clockwise
  }
  // how far the path's own heading turned (degrees, signed), from points at least 4 px apart
  function headingTurn(samples) {
    let turn = 0, prev = null, last = samples[0];
    for (const s of samples) {
      if (Math.hypot(s.x - last.x, s.y - last.y) < 4) continue;
      const h = Math.atan2(s.y - last.y, s.x - last.x);
      if (prev !== null) { let d = h - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; turn += d; }
      prev = h; last = s;
    }
    return turn * 180 / Math.PI;
  }
  // a training cue from a whole moved path (t0 = when the finger went down): circle (≤ TRAIN_CIRCLE_MS, ≥
  // TRAIN_CIRCLE_DEG), swipe (≤ TRAIN_SWIPE_MS) or a miss with the reason the player can fix:
  // 'slow' | 'short' | 'notStraight' | 'notRound' | 'tooSmall'
  function classifyCue(samples, t0) {
    if (!samples || samples.length < 2) return { type: 'miss', reason: 'short', dx: 0, dy: 0 };
    const a = samples[0], z = samples[samples.length - 1], dur = z.t - (t0 != null ? t0 : a.t);
    const dx = z.x - a.x, dy = z.y - a.y, net = Math.hypot(dx, dy);
    let path = 0;
    for (let i = 1; i < samples.length; i++) path += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
    const c = isCircle(samples, { ms: T.TRAIN_CIRCLE_MS, deg: T.TRAIN_CIRCLE_DEG });
    if (c) return Object.assign({ type: 'circle' }, c);
    const miss = reason => ({ type: 'miss', reason, dx, dy });
    const straight = net >= T.SWIPE_STRAIGHT * path;
    if (net >= T.SWIPE_MIN && straight && dur <= T.TRAIN_SWIPE_MS) {
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      return { type: 'swipe', dir, dx, dy };
    }
    if (Math.abs(headingTurn(samples)) >= T.CUE_TURN_DEG) {            // it was meant as a circle
      const f = circleFit(samples, Infinity);
      if (f && f.radius < T.CIRCLE_R_MIN) return miss('tooSmall');
      if (dur > T.TRAIN_CIRCLE_MS) return miss('slow');
      if (f && f.steady && f.deg < T.TRAIN_CIRCLE_DEG && f.dev <= T.CIRCLE_DEV * f.radius) return miss('short');
      return miss('notRound');
    }
    if (net < T.SWIPE_MIN) return miss(path >= 1.5 * T.SWIPE_MIN ? 'notStraight' : 'short');
    return miss(straight ? 'slow' : 'notStraight');
  }
  // two swipes the same way, the second starting within DOUBLE_SWIPE_MS after the first ended: swipes =
  // [{ dir, t (end), t0 (start, optional) }, …] (the last two count) → dir or null
  function isDoubleSwipe(swipes) {
    if (!swipes || swipes.length < 2) return null;
    const a = swipes[swipes.length - 2], b = swipes[swipes.length - 1];
    const gap = (b && b.t0 != null ? b.t0 : b && b.t) - (a && a.t);
    return a && b && a.dir === b.dir && gap >= 0 && gap <= T.DOUBLE_SWIPE_MS ? b.dir : null;
  }
  function isScratch(samples) {
    if (!samples || samples.length < 3) return false;
    const end = samples[samples.length - 1].t;
    return reversals(samples.filter(s => s.t >= end - T.SCRATCH_WINDOW)) >= T.SCRATCH_REVERSALS;
  }
  // release velocity from the last FLICK_WINDOW ms (a finger that stopped before lifting gives ~0)
  function flickVelocity(samples) {
    const n = samples ? samples.length : 0;
    if (n < 2) return { vx: 0, vy: 0, speed: 0 };
    const last = samples[n - 1];
    let i = n - 1;
    while (i > 0 && last.t - samples[i - 1].t <= T.FLICK_WINDOW) i--;
    if (i === n - 1) i--;                                         // at least two samples
    while (i > 0 && last.t - samples[i].t < 8) i--;               // too short a span is only noise
    const a = samples[i], dt = (last.t - a.t) / 1000;
    if (!(dt > 0)) return { vx: 0, vy: 0, speed: 0 };
    const vx = (last.x - a.x) / dt, vy = (last.y - a.y) / dt;
    return { vx, vy, speed: Math.hypot(vx, vy) };
  }
  // moves p toward target with a lag (laser dot, a chasing cat); frame-rate independent
  function follow(p, target, dtMs, lagMs = T.LASER_LAG_MS) {
    const k = 1 - Math.exp(-Math.max(0, dtMs) / Math.max(1, lagMs));
    p.x += (target.x - p.x) * k; p.y += (target.y - p.y) * k;
    return p;
  }
  // a flicked toy: b = { x, y, vx, vy, r } in px and px/s inside 0…w × 0…h; returns true when it hit a wall
  function stepToy(b, dt, w, h, friction = T.TOY_FRICTION, bounce = T.TOY_BOUNCE) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    const f = Math.exp(-friction * dt); b.vx *= f; b.vy *= f;
    let hit = false;
    const r = b.r || 0;
    if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * bounce; hit = true; }
    if (b.x > w - r) { b.x = w - r; b.vx = -Math.abs(b.vx) * bounce; hit = true; }
    if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy) * bounce; hit = true; }
    if (b.y > h - r) { b.y = h - r; b.vy = -Math.abs(b.vy) * bounce; hit = true; }
    if (Math.hypot(b.vx, b.vy) < 5) b.vx = b.vy = 0;
    return hit;
  }
  // the tempo of a run of taps: times = ascending ms → { n, ms (mean interval), cv (its population standard
  // deviation / mean, to 0.01) }; fewer than 2 times → ms 0, cv 0
  function rhythm(times) {
    const list = Array.isArray(times) ? times : [], n = list.length;
    if (n < 2) return { n, ms: 0, cv: 0 };
    let sum = 0;
    for (let i = 1; i < n; i++) sum += list[i] - list[i - 1];
    const mean = sum / (n - 1);
    let sq = 0;
    for (let i = 1; i < n; i++) { const d = list[i] - list[i - 1] - mean; sq += d * d; }
    const cv = mean ? Math.sqrt(sq / (n - 1)) / mean : 0;
    return { n, ms: Math.round(mean), cv: Math.round(cv * 100) / 100 };
  }

  /* ---------- Gestures ---------- */
  // stroke step for a cat drawn w px wide: short enough for the chin and the ears, at most SPEC's 40 px
  const strokeStepFor = w => (w > 0 ? clamp(T.STROKE_STEP_REL * w, T.STROKE_STEP_MIN, T.STROKE_STEP) : T.STROKE_STEP);
  // a held finger that rubs (wanders over HOLD_PATH px, jitter under HOLD_JITTER ignored, or turns back
  // HOLD_REVERSALS times) is not a long press
  function holdMoved(samples) {
    if (!samples || samples.length < 2) return false;
    let path = 0, ax = samples[0].x, ay = samples[0].y;
    for (const s of samples) {
      const d = Math.hypot(s.x - ax, s.y - ay);
      if (d >= T.HOLD_JITTER) { path += d; ax = s.x; ay = s.y; }
    }
    return path > T.HOLD_PATH || reversals(samples) >= T.HOLD_REVERSALS;
  }
  // the region most of a stroke segment went over; null when it was mostly off Koxa (ties: the earlier one)
  function majorityRegion(regs) {
    const n = {};
    let best = null, bestN = 0, nulls = 0;
    for (const r of regs) {
      if (!r) { nulls++; continue; }
      const c = n[r.id] = (n[r.id] || 0) + 1;
      if (c > bestN) { bestN = c; best = r; }
    }
    return best && regs.length - nulls >= nulls ? best : null;
  }
  function attach(el, opts = {}) {
    let mode = opts.mode || 'care';
    const on = typeof opts.on === 'function' ? opts.on : () => {};
    const time = typeof opts.time === 'function' ? opts.time : (e => e.timeStamp || performance.now());
    const ignore = opts.ignore === undefined ? IGNORE : opts.ignore;
    let run = null;           // the pat run ('care'): { n, times, id, who, x, y, t } of its last tap (SPEC §13.1)
    const emit = (type, d) => { if (type !== 'tap') run = null; on(Object.assign({ type }, d)); };
    const region = (x, y) => (opts.hitRegion && opts.hitRegion(x, y)) || null;
    const onCat = (x, y) => (opts.hitCat ? !!opts.hitCat(x, y) : !!region(x, y));
    const itemAt = (x, y) => (opts.hitItem && opts.hitItem(x, y)) || null;
    const target = (x, y, item) => (opts.hitTarget && opts.hitTarget(x, y, item)) || null;
    const canFlick = item => (opts.canFlick ? !!opts.canFlick(item) : true);
    const val = v => (typeof v === 'function' ? v() : v);
    const stepLen = () => { const s = Number(val(opts.strokeStep)); return s > 0 ? s : strokeStepFor(Number(val(opts.catWidth))); };
    const ptrs = new Map();   // pointerId → P
    let scr = null;           // two-finger scratch: { acc, last, on, region, lastActive }
    let swipes = [];          // the last swipes, for doubleSwipe
    const pos = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const keep = (P, x, y, t) => {
      P.samples.push({ x, y, t });
      while (P.samples.length > 2 && t - P.samples[0].t > T.SAMPLE_KEEP) P.samples.shift();
    };
    // a finger that does nothing yet (or any more): another finger may start a gesture next to it
    const passive = P => P.kind === 'idle' || P.kind === 'held' || P.kind === 'button' || (P.kind === 'pending' && !P.moved);
    const rest = P => { clearTimeout(P.timer); P.timer = 0; P.kind = 'idle'; };
    const wantsScratch = (A, x, y) => mode === 'care' && !A.item && (A.kind === 'pending' || A.kind === 'stroke') &&
      onCat(A.x, A.y) && onCat(x, y);
    // (re)start P as a fresh one-finger gesture at x, y
    function begin(P, x, y, t, again) {
      Object.assign(P, { kind: 'pending', x0: x, y0: y, t0: t, x, y, t, samples: [{ x, y, t }], hold: [{ x, y, t }],
        item: null, cat: false, moved: false, rubbed: false, noTap: !!again, timer: 0, path: 0, seg: null, strokes: 0, pts: [],
        rub: [{ x, y, t }], rs: null, trail: [{ x, y, t }], lidOk: false });
      if (again) { P.cat = mode === 'care' && onCat(x, y); return; }                                    // a finger left over from a scratch: no tap, no long press
      if (mode === 'laser') { P.kind = 'laser'; emit('laser', { x, y, on: true }); return; }
      if (mode === 'train') return;                         // training: taps, swipes and circles only
      P.item = itemAt(x, y);
      if (!P.item) {
        P.cat = mode === 'care' && onCat(x, y);
        P.lidOk = mode === 'care' && !P.cat && !!opts.lidZone && !!opts.lidZone(x, y);
        P.timer = setTimeout(() => longPress(P), T.LONG_MS);
      }
    }

    function down(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (ignore && e.target && e.target.closest) {
        const hit = e.target.closest(ignore);
        if (hit && hit !== el && el.contains(hit)) { buttonDown(e, hit); return; }
      }
      for (const o of ptrs.values()) if (o.kind === 'button') o.kind = 'idle';
      sound.unlock();
      if (ptrs.size >= 5) return;
      const { x, y } = pos(e), t = time(e);
      if (mode === 'minigame') {                             // raw pointers, no recognition
        ptrs.set(e.pointerId, { id: e.pointerId, kind: 'raw', x, y, t, samples: [] });
        capture(e);
        emit('pdown', { id: e.pointerId, x, y, t });
        return;
      }
      const P = { id: e.pointerId };
      begin(P, x, y, t, true);
      ptrs.set(e.pointerId, P);
      capture(e);
      const others = [...ptrs.values()].filter(o => o !== P);
      const busy = others.filter(o => !passive(o)), fresh = others.filter(o => o.kind === 'pending' && !o.moved);
      if (scr) { P.kind = 'idle'; return; }                  // a third finger during a scratch
      if (busy.length) {
        // a gesture is running: a second finger joins it only for a two-finger scratch on Koxa
        if (busy.length === 1 && !fresh.length && wantsScratch(busy[0], x, y)) startScratch(busy[0], P, t);
        else P.kind = 'idle';
        return;
      }
      // the other fingers only rest (a thumb holding the phone): two fresh fingers on Koxa scratch, otherwise the
      // resting ones are ignored from now on and this finger runs as a normal one-finger gesture
      if (fresh.length === 1 && wantsScratch(fresh[0], x, y)) { startScratch(fresh[0], P, t); return; }
      for (const o of fresh) rest(o);
      begin(P, x, y, t, false);
    }
    // a finger on a button that may still become a pull of the eyelids, and nothing else
    function buttonDown(e, over) {
      if (!opts.lidOver || mode !== 'care' || !over.matches(opts.lidOver) || [...ptrs.values()].some(o => o.kind !== 'idle')) return;
      const { x, y } = pos(e), t = time(e);
      if (opts.lidZone && opts.lidZone(x, y, over)) ptrs.set(e.pointerId, { id: e.pointerId, kind: 'button', over, x0: x, y0: y, t0: t, x, y, t, samples: [], trail: [] });
    }
    function buttonMove(P, e) {
      const far = Math.hypot(P.x - P.x0, P.y - P.y0), held = P.t - P.t0 >= T.LONG_MS;
      if (!held && far < T.SLOP) return;
      if (held || P.y - P.y0 < T.LID_RATIO * Math.abs(P.x - P.x0)) { P.kind = 'idle'; return; }
      if (far < T.LID_BUTTON) return;   // a mouse slips more than SLOP in an ordinary click
      run = null; capture(e); lidBegin(P);
    }
    function startScratch(A, B, t) {
      for (const p of [A, B]) {
        endRub(p);
        clearTimeout(p.timer); p.timer = 0;
        p.kind = 'scratch'; p.pts = [{ x: p.x, y: p.y, t }]; p.s0 = { x: p.x, y: p.y };
      }
      scr = { acc: 0, last: t, on: false, region: null, lastActive: t };
    }
    function capture(e) { try { el.setPointerCapture(e.pointerId); } catch (err) {} }
    function longPress(P) {
      if (ptrs.get(P.id) !== P || P.kind !== 'pending' || P.moved || P.rubbed) return;
      if (P.cat) { P.kind = 'carry'; emit('pickup', { x: P.x, y: P.y, region: region(P.x, P.y) }); }
      else { P.kind = 'held'; emit('longpress', { x: P.x, y: P.y, id: P.id }); }
    }
    // a held finger lifted or drifted away: the long press is over (idle first: a cancel() in the handler ends it once)
    function holdEnd(P) {
      P.kind = 'idle';
      emit('longpressEnd', { id: P.id, x: P.x, y: P.y, moved: Math.hypot(P.x - P.x0, P.y - P.y0) > T.HOLD_DRIFT });
    }
    // the finger pulls the player's eyelids down: its first step and the pull so far (the handler may cancel at lidStart)
    function lidBegin(P) {
      P.kind = 'lid';
      emit('lidStart', Object.assign({ id: P.id, x: P.x0, y: P.y0 }, P.over ? { button: true } : null));
      if (P.kind === 'lid') lidMove(P, 'lid');
    }
    function lidMove(P, type) { emit(type, { id: P.id, x: P.x, y: P.y, dy: P.y - P.y0 }); }
    function move(e) {
      const P = ptrs.get(e.pointerId);
      if (!P) return;
      const { x, y } = pos(e), t = time(e), step = Math.hypot(x - P.x, y - P.y);
      P.x = x; P.y = y; P.t = t;
      if (P.kind === 'raw') { emit('pmove', { id: P.id, x, y, t }); return; }
      if (P.kind === 'button') { buttonMove(P, e); return; }
      keep(P, x, y, t);
      P.trail.push({ x, y, t });
      if (mode === 'train') { if (P.trail.length > 1000) P.trail.shift(); }
      else while (P.trail.length > 2 && t - P.trail[0].t > T.CIRCLE_MS) P.trail.shift();
      if (P.kind === 'laser') { emit('laser', { x, y, on: true }); return; }
      if ((P.kind === 'pending' || P.kind === 'stroke') && P.cat && mode === 'care') rubStep(P, x, y, t, step);
      if (P.kind === 'lid') { lidMove(P, 'lid'); return; }
      if (P.kind === 'pending') {
        const rubbed = P.rubbed;                              // before this move: one long first move is no rubbing
        if (P.timer) {
          if (P.hold.length < 400) P.hold.push({ x, y, t });
          if (holdMoved(P.hold)) { clearTimeout(P.timer); P.timer = 0; P.rubbed = true; } // rubbing is not holding
        }
        if (Math.hypot(x - P.x0, y - P.y0) < T.SLOP) return;
        clearTimeout(P.timer); P.timer = 0; P.moved = true;
        if (P.item) { P.kind = 'drag'; emit('dragStart', { item: P.item, x: P.x0, y: P.y0 }); }
        else if (P.lidOk && !rubbed && y - P.y0 >= T.LID_RATIO * Math.abs(x - P.x0)) { lidBegin(P); return; }
        else {
          P.kind = 'stroke'; P.path = Math.hypot(x - P.x0, y - P.y0);
          P.seg = { x: P.x0, y: P.y0, t: P.t0, path: P.path, regs: mode === 'care' ? [region(P.x0, P.y0)] : [] };
        }
      } else if (P.kind === 'stroke') { P.path += step; P.seg.path += step; }
      if (P.kind === 'stroke') {
        if (mode === 'care') P.seg.regs.push(region(x, y));
        if (P.rs) P.seg = { x, y, t, path: 0, regs: [] };   // rubbing: no strokes meanwhile
        else if (P.seg.path >= stepLen()) strokeEnd(P, x, y, t);
      } else if (P.kind === 'held') { if (Math.hypot(x - P.x0, y - P.y0) > T.HOLD_DRIFT) holdEnd(P); }
      else if (P.kind === 'drag') emit('dragMove', { item: P.item, x, y, target: target(x, y, P.item) });
      else if (P.kind === 'carry') emit('carry', { x, y, target: target(x, y, 'cat') });
      else if (P.kind === 'scratch') {
        P.pts.push({ x, y, t });
        while (P.pts.length > 2 && t - P.pts[0].t > T.SCRATCH_WINDOW) P.pts.shift();
        scratchStep(P, t, step);
      }
    }
    // closes the current stroke segment at x, y and emits it; the region is the one most of the segment went over
    function strokeEnd(P, x, y, t) {
      const s = P.seg;
      P.seg = { x, y, t, path: 0, regs: mode === 'care' ? [s.regs[s.regs.length - 1] || null] : [] };
      if (mode !== 'care') return;
      const reg = majorityRegion(s.regs.concat([region((s.x + x) / 2, (s.y + y) / 2)]));
      if (!reg) return;
      if (Math.hypot(x - s.x, y - s.y) < T.STROKE_STRAIGHT * s.path) return; // went back and forth: not a stroke
      const c = classifyStroke(reg.fur, x - s.x, y - s.y, t - s.t, s.path);
      if (c.slow) return;                                     // too slow: nothing (SPEC §7)
      P.strokes++;
      P.rub = [{ x, y, t }];                                  // a rub is looked for from here on
      emit('stroke', { region: reg, along: c.along, speed: Math.round(c.speed), rough: c.rough, x, y, dx: x - s.x, dy: y - s.y });
    }
    // one finger rubbing Koxa on the spot scratches her too (fingers: 1); no tap, no long press, no strokes meanwhile
    function rubStep(P, x, y, t, step) {
      P.rub.push({ x, y, t });
      while (P.rub.length > 2 && t - P.rub[0].t > T.SCRATCH_WINDOW) P.rub.shift();
      // the finger left the spot it rubbed: the rub ends at once and that move may be a stroke
      if (P.rs && Math.hypot(x - P.rs.cx, y - P.rs.cy) > T.RUB_MAX) { endRub(P); P.rub = [{ x, y, t }]; return; }
      const reg = step > 0.5 && isRub(P.rub) ? region(x, y) : null;
      if (reg) {
        if (!P.rs) {
          clearTimeout(P.timer); P.timer = 0; P.rubbed = true;
          P.rs = { acc: 0, last: t, lastActive: t, cx: x, cy: y };
          emit('scratchStart', { region: reg, fingers: 1 });
        }
        P.rs.cx += (x - P.rs.cx) * 0.1; P.rs.cy += (y - P.rs.cy) * 0.1;   // the middle of the rub
        P.rs.lastActive = t;
        P.rs.acc += clamp(t - P.rs.last, 0, 150);
        if (P.rs.acc >= T.SCRATCH_EMIT_MS) { P.rs.acc -= T.SCRATCH_EMIT_MS; emit('scratch', { region: reg, seconds: 1, fingers: 1, x, y }); }
      } else if (P.rs && t - P.rs.lastActive > T.SCRATCH_IDLE_MS) { endRub(P); P.rub = [{ x, y, t }]; }
      if (P.rs) P.rs.last = t;
    }
    function endRub(P) { if (P.rs) { P.rs = null; emit('scratchEnd', { fingers: 1 }); } }
    function scratchStep(P, t, step) {
      if (!scr) return;
      const fingers = [...ptrs.values()].filter(p => p.kind === 'scratch');
      // one finger rests while the other strokes in one direction: that is a stroke, not a scratch
      if (!scr.on && fingers.length === 2) {
        const other = fingers[0] === P ? fingers[1] : fingers[0];
        const net = Math.hypot(P.x - P.s0.x, P.y - P.s0.y);
        if (net >= stepLen() && reversals(P.pts) === 0 && Math.hypot(other.x - other.s0.x, other.y - other.s0.y) < T.SLOP) {
          scr = null; rest(other);
          P.kind = 'stroke'; P.moved = true; P.cat = true; P.noTap = true; P.x0 = P.s0.x; P.y0 = P.s0.y; P.path = 0;
          P.seg = { x: P.x, y: P.y, t, path: 0, regs: [region(P.x, P.y)] };
          return;
        }
      }
      const active = step > 0.5 && fingers.some(p => isScratch(p.pts));
      let reg = null;
      if (active) {
        // the fingers' own regions first (an ear wins: fingers behind both ears are on the ears), the middle last
        const rs = fingers.map(p => region(p.x, p.y));
        reg = rs.find(r => r && r.id === 'ears') || rs.find(Boolean) || null;
        if (!reg && fingers.length === 2) reg = region((fingers[0].x + fingers[1].x) / 2, (fingers[0].y + fingers[1].y) / 2);
      }
      if (active && reg) {
        if (!scr.on) { scr.on = true; scr.acc = 0; emit('scratchStart', { region: reg, fingers: 2 }); }
        scr.region = reg; scr.lastActive = t;
        scr.acc += clamp(t - scr.last, 0, 150);
        if (scr.acc >= T.SCRATCH_EMIT_MS) {
          scr.acc -= T.SCRATCH_EMIT_MS;
          emit('scratch', { region: reg, seconds: 1, fingers: 2, x: P.x, y: P.y });
        }
      } else if (scr.on && t - scr.lastActive > T.SCRATCH_IDLE_MS) { scr.on = false; emit('scratchEnd', { fingers: 2 }); }
      scr.last = t;
    }
    // a scratch ends when a finger lifts; the finger left may start a new gesture (no tap, no long press)
    function endScratch(t) {
      if (scr && scr.on) emit('scratchEnd', { fingers: 2 });
      scr = null;
      for (const p of ptrs.values()) if (p.kind === 'scratch') begin(p, p.x, p.y, t, true);
    }
    function up(e) {
      const P = ptrs.get(e.pointerId);
      if (!P) return;
      const { x, y } = pos(e), t = time(e);
      if (P.kind === 'raw') {
        ptrs.delete(e.pointerId);
        try { el.releasePointerCapture(e.pointerId); } catch (err) {}
        emit('pup', { id: P.id, x, y, t });
        return;
      }
      if (P.kind === 'stroke') { const d = Math.hypot(x - P.x, y - P.y); P.path += d; P.seg.path += d; if (mode === 'care') P.seg.regs.push(region(x, y)); }
      P.x = x; P.y = y; P.t = t; keep(P, x, y, t);
      ptrs.delete(e.pointerId);
      clearTimeout(P.timer);
      try { el.releasePointerCapture(e.pointerId); } catch (err) {}
      sound.unlock();
      endRub(P);
      // any press that did not move, did not rub and was not a long press is a tap; every other release ends a pat run
      // (a finger that was only ignored does not)
      const isTap = P.kind === 'pending' && !P.moved && !P.rubbed && !P.noTap && t - P.t0 < T.LONG_MS;
      if (!isTap && P.kind !== 'idle' && P.kind !== 'button') run = null;
      if (P.kind === 'laser') emit('laser', { x, y, on: false });
      else if (P.kind === 'pending') {
        if (isTap) tapped(P, x, y, t);
      } else if (P.kind === 'stroke') {
        if (P.seg.path >= T.STROKE_TAIL) strokeEnd(P, x, y, t);  // the rest of the stroke counts too
        // tricks: a quick straight move that did not start on Koxa and did not stroke her
        P.trail.push({ x, y, t });
        const dx = x - P.x0, dy = y - P.y0, net = Math.hypot(dx, dy);
        if (mode === 'train') {
          // training: slower cues count, and a miss says why (the UI tells the player what to change)
          const cue = classifyCue(P.trail, P.t0);
          if (cue.type === 'circle') emit('circle', { dir: cue.dir, radius: Math.round(cue.radius), x: cue.cx, y: cue.cy });
          else if (cue.type === 'swipe') swiped(cue.dir, cue.dx, cue.dy, x, y, t, P.t0);
          else emit('trainMiss', { reason: cue.reason, dx: cue.dx, dy: cue.dy, x, y });
        } else if (!P.cat && !P.strokes && net >= T.SWIPE_MIN && t - P.t0 <= T.SWIPE_MS && net >= T.SWIPE_STRAIGHT * Math.max(net, P.path)) {
          swiped(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), dx, dy, x, y, t, P.t0);
        }
      } else if (P.kind === 'drag') {
        const tg = target(x, y, P.item), v = flickVelocity(P.samples);
        if (!tg && v.speed > T.FLICK_MIN && canFlick(P.item)) emit('flick', { item: P.item, x, y, vx: v.vx, vy: v.vy });
        else emit('dragEnd', { item: P.item, x, y, target: tg });
      } else if (P.kind === 'carry') emit('drop', { x, y, target: target(x, y, 'cat') });
      else if (P.kind === 'held') holdEnd(P);
      else if (P.kind === 'lid') { P.kind = 'idle'; lidMove(P, 'lidEnd'); }
      else if (P.kind === 'scratch') endScratch(t);
    }
    function tapped(P, x, y, t) {
      const reg = mode === 'care' || mode === 'train' ? region(x, y) : null;
      const ev = { x, y, item: P.item, region: reg, cat: P.cat, t };
      if (mode === 'care') ev.pat = patOf(P, reg, x, y, t);   // set before the event: a cancel() in the handler wins
      emit('tap', ev);
    }
    // which cat a region id belongs to: '' = Koxa, 'v:<id>:' = a visitor
    const whoOf = id => { const m = /^v:[^:]*:/.exec(id); return m ? m[0] : ''; };
    // the pat of a tap: continues the run or starts a new one; null (and no run) off the cat or on an item
    function patOf(P, reg, x, y, t) {
      if (!P.cat || P.item || !reg || reg.id == null) { run = null; return null; }
      const id = String(reg.id), who = whoOf(id), dt = run ? t - run.t : -1;
      const goOn = run && dt >= 0 && dt <= T.PAT_GAP &&
        (id === run.id || (who === run.who && Math.hypot(x - run.x, y - run.y) <= T.PAT_NEAR));
      // quick taps anywhere on the same cat (pestering): counted across regions, each ≤ PESTER_GAP after the last
      const fast = run && dt >= 0 && dt <= T.PESTER_GAP && who === run.who ? (run.fast || 1) + 1 : 1;
      if (!goOn) run = { n: 0, times: [] };
      run.fast = fast;
      run.n++;
      run.times.push(t);
      if (run.times.length > T.PAT_WINDOW) run.times.shift();
      Object.assign(run, { id, who, x, y, t });
      const r = rhythm(run.times);
      return { n: run.n, ms: r.ms, cv: r.cv, region: reg.id, fast };
    }
    function swiped(dir, dx, dy, x, y, t, t0) {
      emit('swipe', { dir, dx, dy, x, y });
      swipes = swipes.concat([{ dir, t, t0 }]).slice(-2);
      const two = isDoubleSwipe(swipes);
      if (two) { swipes = []; emit('doubleSwipe', { dir: two, x, y }); }
    }
    // the browser took the pointer (a system gesture, a scroll) or the mode changed: nothing is applied
    function drop(P) {
      ptrs.delete(P.id);
      if (P.kind !== 'idle' && P.kind !== 'button') run = null;   // taken without a tap: the pat run ends
      if (P.kind === 'raw') { emit('pup', { id: P.id, x: P.x, y: P.y, t: P.t, cancel: true }); return; }
      clearTimeout(P.timer);
      endRub(P);
      if (P.kind === 'drag') emit('cancel', { what: 'drag', item: P.item });
      else if (P.kind === 'carry') emit('cancel', { what: 'carry', item: 'cat' });
      else if (P.kind === 'held') { P.kind = 'idle'; emit('cancel', { what: 'hold', id: P.id }); }
      else if (P.kind === 'lid') { P.kind = 'idle'; emit('cancel', { what: 'lid', id: P.id }); }
      else if (P.kind === 'laser') emit('laser', { x: P.x, y: P.y, on: false });
      else if (P.kind === 'scratch') endScratch(P.t);
    }
    // a button loses its finger to el when a pull starts on it: that one goes on
    function cancelEv(e) { const P = ptrs.get(e.pointerId); if (P && !(e.type === 'lostpointercapture' && P.over && P.over.contains(e.target))) drop(P); }
    function cancelAll() { for (const P of [...ptrs.values()]) drop(P); ptrs.clear(); scr = null; run = null; }
    const noMenu = e => e.preventDefault();                  // Android shows a menu after a long press
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancelEv);
    el.addEventListener('lostpointercapture', cancelEv);     // after pointerup the pointer is already gone
    el.addEventListener('contextmenu', noMenu);
    function detach() {
      cancelAll();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancelEv);
      el.removeEventListener('lostpointercapture', cancelEv);
      el.removeEventListener('contextmenu', noMenu);
    }
    detach.detach = detach;
    detach.setMode = m => { if (m !== mode) { cancelAll(); mode = m; } run = null; };
    detach.mode = () => mode;
    detach.cancel = cancelAll;                              // also ends the pat run (the next pat is n = 1)
    detach.active = () => ptrs.size > 0;                    // a finger is down (a gesture may be under way)
    detach.strokeStep = stepLen;
    return detach;
  }

  /* ---------- Tilt (after Kulička's sensor code) ---------- */
  const tilt = (() => {
    let state = 'off', onT = null, onS = null, listening = false, waitT = 0, token = 0, bound = false;
    let grav = null, levelR = null, leveling = 0, sum = [0, 0, 0], n = 0;
    const set = s => { if (s !== state) { state = s; if (onS) onS(s); } };
    // Rodrigues: the rotation that turns the unit vector v into (0, 0, -1)
    function rotationToFlat(v) {
      const len = Math.hypot(v[0], v[1], v[2]) || 1, a = v.map(x => x / len);
      const c = -a[2];
      let k = [-a[1], a[0], 0];
      const s = Math.hypot(k[0], k[1]);
      if (s < 1e-6) return c > 0 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : [1, 0, 0, 0, -1, 0, 0, 0, -1];
      k = k.map(x => x / s);
      const t = 1 - c, [x, y, z] = k;
      return [t * x * x + c, t * x * y - s * z, t * x * z + s * y,
              t * x * y + s * z, t * y * y + c, t * y * z - s * x,
              t * x * z - s * y, t * y * z + s * x, t * z * z + c];
    }
    const angle = () => { try { return ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180; } catch (e) { return 0; } };
    const dz = v => clamp(Math.abs(v) < T.TILT_DEAD ? 0 : v - Math.sign(v) * T.TILT_DEAD, -1, 1); // a hand never holds still
    function onOrient(e) {
      if (e.beta == null || e.gamma == null) return;
      const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
      const v = [Math.sin(g) * Math.cos(b), -Math.sin(b), -Math.cos(g) * Math.cos(b)];
      grav = grav ? grav.map((x, i) => x * (1 - T.TILT_SMOOTH) + v[i] * T.TILT_SMOOTH) : v;
      if (state !== 'ok') { clearTimeout(waitT); set('ok'); }
      if (leveling) {
        for (let i = 0; i < 3; i++) sum[i] += v[i];
        n++;
        if (performance.now() >= leveling) { leveling = 0; levelR = rotationToFlat(n ? sum : grav); }
      } else if (!levelR) levelR = rotationToFlat(v);
      if (!onT) return;
      if (leveling || !levelR) { onT({ ax: 0, ay: 0 }); return; }
      const R = levelR, q = grav;
      const dx = R[0] * q[0] + R[1] * q[1] + R[2] * q[2], dy = R[3] * q[0] + R[4] * q[1] + R[5] * q[2];
      const th = angle(), sx = dx * Math.cos(th) - dy * Math.sin(th), sy = dx * Math.sin(th) + dy * Math.cos(th);
      onT({ ax: dz(sx), ay: dz(-sy) });
    }
    function level() { leveling = performance.now() + T.TILT_LEVEL_MS; sum = [0, 0, 0]; n = 0; }
    function listen() {
      listening = true;
      if (!('DeviceOrientationEvent' in window)) { set('none'); return; }
      addEventListener('deviceorientation', onOrient);
      if (state !== 'ok') set('wait');
      clearTimeout(waitT);
      waitT = setTimeout(() => { if (state === 'wait') set('none'); }, T.TILT_WAIT_MS);
      level();
    }
    function bind() {
      if (bound) return;
      bound = true;
      document.addEventListener('visibilitychange', () => { if (!document.hidden && listening) level(); }); // back: level again
    }
    function needsAsk() { return typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function'; }
    function start(onTilt, onState) {
      onT = onTilt || null; onS = onState || null;
      if (listening || state === 'ask') { if (onS) onS(state); return; }
      bind();
      // iOS 13+ (and newer Chrome) have requestPermission: Chrome answers "granted" by itself, iOS refuses without
      // a tap, and then the caller shows a button that calls askPermission()
      if (needsAsk()) {
        const my = ++token;
        set('wait');
        const ask = () => { if (my === token) set('ask'); };
        try { DeviceOrientationEvent.requestPermission().then(r => { if (my !== token) return; if (r === 'granted') listen(); else ask(); }).catch(ask); } catch (e) { ask(); }
        return;
      }
      listen();
    }
    function askPermission() {
      if (!needsAsk()) { if (!listening) listen(); return Promise.resolve(state); }
      const my = ++token;
      const refused = () => { if (my === token) { listening = false; set('none'); } return state; };
      try {
        return DeviceOrientationEvent.requestPermission().then(r => { if (my !== token) return state; if (r === 'granted') { listen(); return state; } return refused(); }).catch(refused);
      } catch (e) { return Promise.resolve(refused()); }
    }
    function stop() {
      token++;
      if (listening) removeEventListener('deviceorientation', onOrient);
      listening = false; clearTimeout(waitT); grav = null; levelR = null; leveling = 0;
      set('off');
      onT = null; onS = null;
    }
    return { start, stop, level, askPermission, state: () => state };
  })();

  /* ---------- Audio context (shared by the sounds and the microphone) ---------- */
  let ctx = null, master = null, noiseBuf = null, ctxBound = false;
  const activated = () => !navigator.userActivation || navigator.userActivation.hasBeenActive;
  // the master gain and a limiter on c (a loud yowl over a purr never clips); render() builds the same offline
  function chain(c) {
    const m = c.createGain(); m.gain.value = 0.8;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.15;
    m.connect(lim); lim.connect(c.destination);
    return m;
  }
  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || !activated()) return null;                  // Chrome warns about a context made before a tap
      try {
        ctx = new AC();
        master = chain(ctx);
      } catch (e) { ctx = null; return null; }
      if (!ctxBound) {
        ctxBound = true;
        document.addEventListener('visibilitychange', () => {
          if (!ctx) return;
          // everything fades out first: suspended in the middle of it, the rest would sound on the return
          if (document.hidden) { sound.hush(); setTimeout(() => { if (document.hidden) ctx.suspend().catch(() => {}); }, 400); }
        });
      }
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
    return ctx;
  }
  function noise(c) {
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    return s;
  }

  /* ---------- Sounds (synthesized, SPEC §12a) ---------- */
  // Two voices, both made in code (no recordings). Koxa's voice (the default) computes every call sample by sample
  // into a buffer: a model fitted to measured real meows (callParams → synthCall, synthPurr, synthHiss). The older
  // formant voice made of WebAudio nodes (VOWEL, VARIANT, voiceParams) stays for the neighbour cats (sound.other), so a
  // visitor never sounds like Koxa.

  /* The older voice (neighbour cats) */
  // Vowels of a cat's "m-i-a-u" (an adult female, voice F0 about 400–700 Hz): F1, F2, F3 in Hz and the cutoff of the
  // "mouth" low-pass (a closed mouth = m / rr is dark, an open a is bright)
  const VOWEL = {
    m: [420, 1500, 2900, 650],
    r: [560, 1550, 2700, 1500],
    i: [720, 2400, 3300, 5200],
    e: [850, 2100, 3100, 5200],
    a: [1100, 1700, 2900, 6500],
    o: [820, 1350, 2700, 3600],
    u: [720, 1150, 2600, 2300],
  };
  // The variants: f0 (Hz), d (s), amp, contour [[time 0…1, pitch factor]], vowels [[time, vowel]], vib [rate Hz, depth],
  // breath (noise), roll [rate Hz, depth, from, to] (the rolled r: amplitude flutter), harsh (rough second voice),
  // waver (slow pitch wobble), cut (ends abruptly, like "mrrp")
  const VARIANT = {
    mew: { f0: 760, d: 0.32, amp: 0.45, contour: [[0, 0.9], [0.35, 1.12], [1, 0.86]],
      vowels: [[0, 'm'], [0.15, 'i'], [0.7, 'e'], [1, 'u']], vib: [6.5, 0.01], breath: 0.04 },
    meow: { f0: 580, d: 0.7, amp: 0.55, contour: [[0, 0.85], [0.35, 1.1], [0.6, 1.04], [1, 0.75]],
      vowels: [[0, 'm'], [0.1, 'i'], [0.3, 'a'], [0.65, 'a'], [0.88, 'o'], [1, 'u']], vib: [5.5, 0.012], breath: 0.05 },
    demand: { f0: 620, d: 1.1, amp: 0.7, contour: [[0, 0.8], [0.25, 1.12], [0.7, 1.08], [1, 0.8]],
      vowels: [[0, 'm'], [0.08, 'r'], [0.17, 'a'], [0.75, 'a'], [0.9, 'o'], [1, 'u']], vib: [6, 0.015], breath: 0.08,
      roll: [28, 0.5, 0.04, 0.16], harsh: 0.15 },
    plaintive: { f0: 600, d: 1.0, amp: 0.45, contour: [[0, 1], [0.2, 1.08], [1, 0.62]],
      vowels: [[0, 'm'], [0.1, 'i'], [0.35, 'a'], [0.7, 'o'], [1, 'u']], vib: [5, 0.02], breath: 0.1 },
    chirp: { f0: 600, d: 0.22, amp: 0.5, contour: [[0, 0.85], [0.6, 1.05], [1, 1.3]],
      vowels: [[0, 'm'], [0.2, 'r'], [0.75, 'e'], [1, 'e']], vib: [6, 0.008], breath: 0.03, roll: [28, 0.7, 0.1, 0.65], cut: true },
    trill: { f0: 560, d: 0.45, amp: 0.45, contour: [[0, 0.85], [0.8, 1.15], [1, 1.25]],
      vowels: [[0, 'm'], [0.15, 'r'], [0.85, 'r'], [1, 'e']], vib: [6, 0.008], breath: 0.03, roll: [30, 0.8, 0.1, 0.95], cut: true },
    question: { f0: 560, d: 0.4, amp: 0.45, contour: [[0, 0.9], [0.5, 0.95], [1, 1.4]],
      vowels: [[0, 'm'], [0.15, 'r'], [0.5, 'r'], [0.8, 'a'], [1, 'e']], vib: [6, 0.01], breath: 0.04, roll: [27, 0.6, 0.1, 0.55] },
    yowl: { f0: 470, d: 1.8, amp: 0.75, contour: [[0, 0.8], [0.15, 1.1], [0.4, 0.95], [0.6, 1.12], [0.85, 0.9], [1, 0.7]],
      vowels: [[0, 'm'], [0.08, 'a'], [0.3, 'o'], [0.45, 'a'], [0.7, 'u'], [0.85, 'a'], [1, 'u']], vib: [4, 0.03],
      breath: 0.12, harsh: 0.35, waver: [2.5, 0.06] },
    lap: { f0: 380, d: 0.45, amp: 0.75, contour: [[0, 0.95], [0.5, 1.05], [1, 0.9]],
      vowels: [[0, 'm'], [0.3, 'r'], [0.6, 'o'], [1, 'm']], vib: [5, 0.01], breath: 0.02, roll: [24, 0.5, 0.2, 0.8] },
  };
  const VOICE_GAIN = 1.6;   // the formant filters swallow much of the source: brings a meow to about −6 dBFS
  const KINDS = ['mew', 'meow', 'demand', 'plaintive', 'chirp', 'trill', 'question', 'yowl', 'hiss', 'purr', 'nom', 'lap',
    'greet', 'double', 'long', 'sleepy', 'beg', 'grumble', 'chirrup', 'mm'];   // the last row: Koxa only
  // which variants fit a mood (weights); never the same one twice in a row. MOOD_KINDS: the neighbour cats, KOXA_MOODS: Koxa
  const MOOD_KINDS = {
    happy: { mew: 3, chirp: 3, trill: 2, question: 2, meow: 2 },
    calm: { meow: 4, question: 2, mew: 2, chirp: 1 },
    grumpy: { demand: 4, meow: 2, yowl: 1 },
    sad: { plaintive: 4, meow: 1, mew: 1 },
    want: { demand: 4, meow: 2, plaintive: 1 },
    offended: { yowl: 2, demand: 1, plaintive: 1 },
  };
  const KOXA_MOODS = {
    happy: { greet: 3, mew: 2, chirp: 2, trill: 2, question: 2, chirrup: 2, meow: 2, double: 1 },
    calm: { meow: 4, question: 2, mew: 2, double: 2, chirp: 1, mm: 1 },
    grumpy: { grumble: 5, demand: 2, meow: 2, yowl: 1 },
    sad: { plaintive: 4, meow: 2, mew: 1, long: 1 },
    want: { beg: 4, demand: 3, long: 2, meow: 2, double: 1, plaintive: 1 },
    offended: { yowl: 2, grumble: 2, demand: 1, plaintive: 1 },
  };
  // the older voice's parameters for one call: the variant randomized (pitch ±15 %, length, contour, loudness); pure (rnd)
  function voiceParams(kind, rnd = Math.random) {
    const v = VARIANT[kind] || VARIANT.meow, r = (a, b) => a + (b - a) * rnd();
    const pitch = r(0.85, 1.15), len = r(0.8, 1.25), size = r(0.95, 1.05);
    const jitter = list => list.map(([t, x], i) => [i === 0 || i === list.length - 1 ? t : clamp(t + r(-0.05, 0.05), 0.02, 0.98), x])
      .sort((a, b) => a[0] - b[0]);
    return {
      kind, f0: v.f0 * pitch, d: v.d * len, amp: v.amp * r(0.8, 1.1),
      contour: jitter(v.contour).map(([t, f]) => [t, f * r(0.95, 1.05)]),
      vowels: jitter(v.vowels).map(([t, k]) => [t, VOWEL[k].slice(0, 3).map(f => f * size).concat(VOWEL[k][3])]),
      vib: [v.vib[0] * r(0.85, 1.15), v.vib[1]], breath: v.breath * r(0.7, 1.3),
      roll: v.roll ? [v.roll[0] * r(0.9, 1.1), v.roll[1], v.roll[2], v.roll[3]] : null,
      harsh: v.harsh || 0, waver: v.waver || null, cut: !!v.cut,
    };
  }
  // picks a variant for a mood: weighted, never the previous one
  function pickKind(mood, last, rnd = Math.random, table = MOOD_KINDS) {
    const w = Object.assign({}, table[mood] || table.calm);
    if (last && Object.keys(w).length > 1) delete w[last];
    let sum = 0;
    for (const k in w) sum += w[k];
    let x = rnd() * sum;
    for (const k in w) { x -= w[k]; if (x < 0) return k; }
    return Object.keys(w)[0];
  }

  /* Koxa's voice: computed sample by sample (pure functions, the same in the game, offline and in Node) */
  // Fitted to recordings of real cats (the numbers are in SPEC §12a; the recordings themselves are not in the project). What
  // makes a cat: the fundamental is weak (about 20 dB under the strongest harmonic) and the harmonics round 1–3.3 kHz
  // carry the call, with more of them up to 10 kHz; the mouth opens fast after the murmured "m"; the pitch moves little
  // (2–5 semitones) and unevenly, without a singer's vibrato; the loudness sinks through the call.
  const TAU = Math.PI * 2;
  // Per articulation: f = F1–F4 (Hz), g = how strong each is, open (0 = lips closed: dark and quiet, 1 = wide open:
  // bright and loud). One cat, one vocal tract: the kinds differ in the mouth, the pitch line, the length and the breath
  const CAT_VOWEL = {
    m: { f: [560, 1350, 2700, 4300], g: [0.5, 0.05, 0.012, 0.004], open: 0.04 },
    n: { f: [700, 1700, 2900, 4500], g: [0.7, 0.2, 0.07, 0.02], open: 0.2 },
    r: { f: [760, 1550, 2800, 4400], g: [0.9, 0.35, 0.12, 0.03], open: 0.3 },
    i: { f: [900, 2750, 3350, 4800], g: [0.32, 1, 0.75, 0.2], open: 0.6 },
    e: { f: [1080, 2350, 3150, 4900], g: [0.5, 1, 0.65, 0.2], open: 0.8 },
    a: { f: [1250, 1950, 3000, 4900], g: [0.75, 1, 0.55, 0.18], open: 1 },
    o: { f: [1080, 1600, 2900, 4700], g: [1, 0.75, 0.2, 0.07], open: 0.68 },
    u: { f: [880, 1280, 2700, 4500], g: [1, 0.45, 0.07, 0.02], open: 0.3 },
  };
  const CAT_BW = [190, 240, 300, 420];       // formant bandwidths (Hz)
  // The calls: f0 (Hz), d (s, the voiced part), amp (relative loudness), contour [[time 0…1, pitch factor]],
  // vowels [[time, articulation or [choices]]], loud [[time, loudness]] (notes of a series are its dips), breath
  // (breathy noise), tilt (Hz: brightness, higher = tenser), rough (the voice doubles
  // for moments), roll [rate Hz, depth, from, to, chance?] (the rolled "rrr": a pulsed voice), att / rel (s; a short rel ends abruptly like "mrrp"), tail (s: breath after the voice),
  // alts: other shapes of the same kind, one is picked for each call
  const SINK = [[0, 0.8], [0.2, 1], [0.6, 0.62], [1, 0.32]];
  const CALL = {
    mew: { f0: 730, d: 0.29, amp: 0.5, contour: [[0, 0.92], [0.3, 1.05], [0.65, 1.02], [1, 0.88]],
      vowels: [[0, 'm'], [0.12, ['i', 'e']], [0.6, 'e'], [1, 'u']], breath: 0.16, tilt: 3600, att: 0.02, rel: 0.07, tail: 0.05 },
    meow: { f0: 620, d: 0.72, amp: 0.6, contour: [[0, 0.9], [0.2, 1.04], [0.5, 1.01], [1, 0.84]],
      vowels: [[0, 'm'], [0.1, 'm'], [0.13, ['i', 'e']], [0.4, 'a'], [0.6, 'a'], [0.82, 'o'], [1, 'u']],
      breath: 0.14, tilt: 4200, roll: [26, 0.5, 0, 0.12, 0.3], att: 0.03, rel: 0.12, tail: 0.08,
      alts: [{}, { contour: [[0, 0.98], [0.12, 1.06], [0.5, 0.95], [1, 0.82]] }, { contour: [[0, 0.88], [0.45, 1.03], [0.7, 1.02], [1, 0.9]], loud: [[0, 0.6], [0.45, 1], [1, 0.5]] }] },
    demand: { f0: 660, d: 1.05, amp: 0.72, contour: [[0, 0.86], [0.16, 0.9], [0.3, 1.06], [0.7, 1.03], [1, 0.88]],
      vowels: [[0, 'm'], [0.15, 'r'], [0.175, 'e'], [0.36, 'a'], [0.74, 'a'], [0.9, 'o'], [1, 'u']], loud: [[0, 0.5], [0.2, 0.9], [0.7, 1], [1, 0.55]],
      breath: 0.17, tilt: 6000, rough: 0.1, roll: [27, 0.5, 0, 0.16], att: 0.03, rel: 0.12, tail: 0.1 },
    plaintive: { f0: 640, d: 1.0, amp: 0.48, contour: [[0, 1.04], [0.12, 1.08], [0.55, 0.92], [1, 0.76]],
      vowels: [[0, 'm'], [0.07, 'i'], [0.3, 'e'], [0.6, 'o'], [1, 'u']], loud: [[0, 0.8], [0.15, 1], [0.5, 0.65], [1, 0.3]],
      breath: 0.26, tilt: 3000, att: 0.05, rel: 0.2, tail: 0.14 },
    chirp: { f0: 600, d: 0.21, amp: 0.6, contour: [[0, 0.86], [0.5, 0.98], [1, 1.3]],
      vowels: [[0, 'm'], [0.2, 'r'], [0.6, 'r'], [0.75, 'e'], [1, 'e']], loud: [[0, 0.6], [0.7, 1], [1, 0.9]], breath: 0.12, tilt: 3800,
      roll: [27, 0.75, 0.05, 0.65], att: 0.015, rel: 0.02, tail: 0.03 },
    trill: { f0: 570, d: 0.46, amp: 0.6, contour: [[0, 0.9], [0.7, 1.06], [1, 1.18]],
      vowels: [[0, 'm'], [0.15, 'r'], [0.84, 'r'], [1, 'e']], loud: [[0, 0.6], [0.5, 1], [1, 0.9]], breath: 0.12, tilt: 3400,
      roll: [27, 0.88, 0.04, 0.92], att: 0.02, rel: 0.03, tail: 0.04 },
    question: { f0: 580, d: 0.44, amp: 0.55, contour: [[0, 0.92], [0.45, 0.94], [1, 1.36]],
      vowels: [[0, 'm'], [0.15, 'r'], [0.42, 'r'], [0.55, 'a'], [1, 'e']], loud: [[0, 0.6], [0.6, 1], [1, 0.7]], breath: 0.13, tilt: 3800,
      roll: [26, 0.65, 0.04, 0.42], att: 0.025, rel: 0.06, tail: 0.05 },
    yowl: { f0: 560, d: 1.45, amp: 0.68, contour: [[0, 0.86], [0.14, 1.08], [0.42, 0.98], [0.62, 1.1], [1, 0.78]],
      vowels: [[0, 'm'], [0.05, 'a'], [0.36, 'o'], [0.56, 'a'], [0.78, 'o'], [1, 'u']], loud: [[0, 0.8], [0.15, 1], [0.4, 0.6], [0.6, 0.9], [1, 0.4]],
      breath: 0.2, tilt: 4600, rough: 0.16, att: 0.06, rel: 0.2, tail: 0.12 },
    lap: { f0: 440, d: 0.5, amp: 0.5, contour: [[0, 0.95], [0.45, 1.05], [1, 0.9]],
      vowels: [[0, 'm'], [0.3, 'r'], [0.62, 'o'], [1, 'm']], breath: 0.14, tilt: 2400,
      roll: [23, 0.55, 0.1, 0.9], att: 0.04, rel: 0.1, tail: 0.08 },
    greet: { f0: 600, d: 0.66, amp: 0.6, contour: [[0, 0.86], [0.4, 0.98], [0.55, 1.12], [1, 0.86]],
      vowels: [[0, 'm'], [0.1, 'r'], [0.42, 'r'], [0.47, 'e'], [0.7, 'a'], [1, 'u']], loud: [[0, 0.6], [0.5, 1], [1, 0.45]],
      breath: 0.13, tilt: 4000, roll: [27, 0.8, 0.03, 0.42], att: 0.02, rel: 0.1, tail: 0.06 },
    double: { f0: 630, d: 0.86, amp: 0.58, contour: [[0, 0.95], [0.18, 1.04], [0.46, 0.88], [0.62, 1.1], [1, 0.82]],
      vowels: [[0, 'm'], [0.06, 'm'], [0.09, 'i'], [0.26, 'a'], [0.45, 'n'], [0.5, 'n'], [0.58, 'a'], [0.8, 'o'], [1, 'u']],
      loud: [[0, 0.8], [0.2, 0.9], [0.47, 0.35], [0.6, 1], [1, 0.4]], breath: 0.15, tilt: 4000, att: 0.03, rel: 0.12, tail: 0.08 },
    long: { f0: 610, d: 1.75, amp: 0.6, contour: [[0, 0.88], [0.1, 1.03], [0.35, 1.05], [0.75, 0.98], [1, 0.82]],
      vowels: [[0, 'm'], [0.055, 'm'], [0.07, 'i'], [0.24, 'a'], [0.66, 'a'], [0.86, 'o'], [1, 'u']], loud: [[0, 0.8], [0.15, 1], [0.6, 0.8], [1, 0.35]],
      breath: 0.17, tilt: 4400, att: 0.04, rel: 0.25, tail: 0.14 },
    sleepy: { f0: 590, d: 1.15, amp: 0.28, contour: [[0, 1], [0.25, 1.08], [0.6, 0.88], [1, 0.66]],
      vowels: [[0, 'e'], [0.3, 'a'], [0.6, 'o'], [0.85, 'u'], [1, 'm']], loud: [[0, 0.35], [0.3, 1], [0.7, 0.5], [1, 0.2]],
      breath: 0.42, tilt: 2200, att: 0.16, rel: 0.3, tail: 0.2 },
    beg: { f0: 690, d: 0.86, amp: 0.55, contour: [[0, 0.9], [0.4, 1.08], [0.5, 0.92], [1, 1.2]],
      vowels: [[0, 'm'], [0.06, 'm'], [0.12, 'i'], [0.4, 'e'], [0.47, 'm'], [0.53, 'm'], [0.6, 'i'], [1, 'e']],
      loud: [[0, 0.7], [0.15, 1], [0.38, 0.7], [0.45, 0.02], [0.53, 0.02], [0.6, 1], [1, 0.7]], breath: 0.13, tilt: 4600, att: 0.03, rel: 0.05, tail: 0.04,
      alts: [{}, { d: 1.2, contour: [[0, 0.9], [0.26, 1.06], [0.34, 0.92], [0.6, 1.1], [0.68, 0.94], [1, 1.22]],
        vowels: [[0, 'm'], [0.04, 'm'], [0.09, 'i'], [0.26, 'e'], [0.31, 'm'], [0.36, 'm'], [0.42, 'i'], [0.6, 'e'], [0.65, 'm'], [0.7, 'm'], [0.76, 'i'], [1, 'e']],
        loud: [[0, 0.7], [0.1, 1], [0.25, 0.7], [0.3, 0.02], [0.36, 0.02], [0.43, 1], [0.59, 0.7], [0.64, 0.02], [0.7, 0.02], [0.77, 1], [1, 0.7]] }] },
    grumble: { f0: 490, d: 0.46, amp: 0.5, contour: [[0, 1.02], [0.35, 1.06], [1, 0.8]],
      vowels: [[0, 'm'], [0.12, 'r'], [0.42, 'r'], [0.6, 'o'], [1, 'u']], loud: [[0, 0.8], [0.5, 1], [1, 0.45]], breath: 0.16, tilt: 2600,
      roll: [24, 0.6, 0.02, 0.45], att: 0.03, rel: 0.1, tail: 0.06 },
    chirrup: { f0: 620, d: 0.62, amp: 0.62, contour: [[0, 0.88], [0.26, 1.12], [0.36, 0.9], [0.62, 1.16], [0.72, 0.92], [1, 1.24]],
      vowels: [[0, 'r'], [0.14, 'r'], [0.26, 'e'], [0.34, 'm'], [0.5, 'r'], [0.62, 'e'], [0.7, 'm'], [0.86, 'r'], [1, 'e']],
      loud: [[0, 0.8], [0.25, 0.9], [0.29, 0.02], [0.35, 0.02], [0.4, 0.8], [0.6, 1], [0.65, 0.02], [0.71, 0.02], [0.76, 0.8], [1, 0.95]],
      breath: 0.1, tilt: 3800, roll: [31, 0.6, 0, 1], att: 0.015, rel: 0.02, tail: 0.03 },
    mm: { f0: 500, d: 0.42, amp: 0.44, contour: [[0, 0.94], [0.35, 1.06], [1, 0.88]],
      vowels: [[0, 'm'], [0.5, 'm'], [1, 'm']], loud: [[0, 0.7], [0.35, 1], [1, 0.4]], breath: 0.08, tilt: 2200, att: 0.05, rel: 0.14, tail: 0.05 },
  };
  // one call of a kind, randomized (pitch, length, loudness, the timing, the pitch line, the articulation); pure (rnd).
  // Unknown kinds give a meow. The pitch stays near her own voice: ±6 %.
  function callParams(kind, rnd = Math.random) {
    const known = Object.prototype.hasOwnProperty.call(CALL, kind), r = (a, b) => a + (b - a) * rnd();
    const pick = k => (Array.isArray(k) ? k[Math.floor(rnd() * k.length) % k.length] : k);
    let v = known ? CALL[kind] : CALL.meow;
    if (v.alts) v = Object.assign({}, v, pick(v.alts));
    // the timing: the same warp for the pitch, the mouth and the loudness, so quick moves stay quick and in order
    const bend = r(0.86, 1.18), warp = t => Math.pow(t, bend), size = r(0.98, 1.02);
    const roll = v.roll && (v.roll[4] == null || rnd() < v.roll[4]) ? v.roll : null;
    return {
      kind: known ? kind : 'meow', f0: v.f0 * r(0.94, 1.06), d: v.d * r(0.85, 1.2), amp: v.amp * r(0.88, 1.05),
      contour: v.contour.map(([t, f]) => [warp(t), f * r(0.97, 1.03)]),
      vowels: v.vowels.map(([t, k]) => { const w = CAT_VOWEL[pick(k)]; return [warp(t), { f: w.f.map(f => f * size * r(0.97, 1.03)), g: w.g.map(g => g * r(0.8, 1.2)), open: w.open }]; }),
      loud: (v.loud || SINK).map(([t, l]) => [warp(t), l < 0.05 ? l : l * r(0.88, 1.1)]),
      breath: v.breath * r(0.75, 1.3), tilt: v.tilt * r(0.85, 1.15), rough: (v.rough || 0) * r(0.4, 1.4),
      roll: roll ? [roll[0] * r(0.92, 1.08), roll[1] * r(0.88, 1.08), warp(roll[2]), warp(roll[3])] : null,
      att: v.att, rel: v.rel, tail: v.tail,
    };
  }
  const ease = x => x * x * (3 - 2 * x);
  // a value along [[t, v]] (sorted by t), eased between the points like a moving tongue
  function track(list, x) {
    if (x <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) {
      if (x <= list[i][0]) { const [t0, a] = list[i - 1], [t1, b] = list[i]; return a + (b - a) * ease(t1 > t0 ? (x - t0) / (t1 - t0) : 1); }
    }
    return list[list.length - 1][1];
  }
  // Biquads (RBJ) for the fixed filters: lowpass | highpass | bandpass (0 dB at the peak)
  function biquad(type, f, q, R) {
    const w = TAU * Math.min(f, 0.45 * R) / R, cw = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const b = type === 'lowpass' ? [(1 - cw) / 2, 1 - cw, (1 - cw) / 2] : type === 'highpass' ? [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2] : [al, 0, -al];
    return [b[0] / a0, b[1] / a0, b[2] / a0, -2 * cw / a0, (1 - al) / a0];
  }
  // filters x and adds gain × the result into `into` (a new array when not given)
  function filt(x, k, gain = 1, into = null) {
    const [b0, b1, b2, a1, a2] = k, y = into || new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] += gain * v;
    }
    return y;
  }
  // soft saturation (tanh) of a signal normalized to 1: tames the peaks of pulses, so it is louder at the same peak
  function soft(x, drive) {
    normalize(x, 1);
    const k = 1 / Math.tanh(drive);
    for (let i = 0; i < x.length; i++) x[i] = Math.tanh(drive * x[i]) * k;
    return x;
  }
  function normalize(x, peak) {
    let m = 0;
    for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; }
    if (m > 0) { const g = peak / m; for (let i = 0; i < x.length; i++) x[i] *= g; }
    return x;
  }
  // synthCall(p, rate, rnd) → Float32Array: one call (p from callParams), peak = p.amp × 1.15 (the limiter follows).
  // Every 32 samples the level of each harmonic of F0 up to 10 kHz is set from the mouth's formants (the sum of their
  // resonances, a little of the chest, two weak ones above 6 kHz) and slides to it, so nothing steps; the whole is
  // brought to the planned loudness. F0 follows the contour with an uneven drift and cycle-by-cycle jitter; the
  // harmonics' balance wavers slowly like in a live throat. The breath is noise through the same formants, stronger
  // while the glottis is open, and goes on a little after the voice. Last, three faint early echoes of a room.
  const ECHO = [[0.0093, 0.13], [0.0171, 0.1], [0.0267, 0.07]];
  const finish = job => { for (;;) { const q = job.next(); if (q.done) return q.value; } };
  function synthCall(p, R, rnd) { return finish(callSteps(p, R, rnd)); }
  // the same in small pieces (0.1 s of sound), so the page can compute it between frames
  function* callSteps(p, R = 22050, rnd = Math.random) {
    const d = p.d, tail = p.tail || 0, n = Math.ceil((d + tail + 0.03) * R), out = new Float32Array(n), B = 32, T = 1 / R;
    const KMAX = 40, a = new Float64Array(KMAX + 1), da = new Float64Array(KMAX + 1), to = new Float64Array(KMAX + 1);
    const fmax = Math.min(0.45 * R, 10200), rough = p.rough || 0, J = 0.012 + rough * 0.03;
    const F = [0, 1, 2, 3].map(k => p.vowels.map(([t, w]) => [t, w.f[k]])), G = [0, 1, 2, 3].map(k => p.vowels.map(([t, w]) => [t, w.g[k]]));
    const OPEN = p.vowels.map(([t, w]) => [t, w.open]), fr = [0, 0, 0, 0], gn = [0, 0, 0, 0];
    const bp = [0, 1, 2].map(() => ({ a: 0, b: 0, c: 0, y1: 0, y2: 0 }));
    const att = Math.max(0.005, p.att || 0.03), rel = Math.max(0.008, Math.min(p.rel || 0.1, d * 0.5));
    const slow = s => { let v = 0; const q = Math.exp(-B / (s * R)), z = Math.sqrt(1 - q * q) * 1.73; return () => (v = v * q + z * (rnd() * 2 - 1)); };   // a wandering value, spread 1
    const drift = slow(0.09), flut = slow(0.012), wob = slow(0.02), rp = [rnd() * TAU, rnd() * TAU], rv = [rnd() * 8 - 4, rnd() * 14 - 7];
    let theta = 0, cyc = 1, shim = 1, flip = 1, dbl = 0, K = 1, f0 = p.f0, rollPh = 0, rollAmp = 1, ns = 0, dns = 0, x1 = 0, x2 = 0, hi = 0;
    for (let i = 0; i < n; i++) {
      if (i % B === 0) {
        if (i % 2208 === 2176) yield;
        const t = i * T, x = clamp(t / d, 0, 1), end = t >= d;
        f0 = p.f0 * track(p.contour, x) * (1 + 0.0085 * drift() + 0.0024 * flut());
        let open = track(OPEN, x), am = 1, br = 1;
        if (p.roll) {
          const [rate, depth, from, till] = p.roll, w = clamp(Math.min((x - from) / 0.05 + 0.4, (till - x) / 0.05), 0, 1);
          rollPh += TAU * rate * B * T * (1 + 0.25 * wob());
          if (rollPh >= TAU) { rollPh -= TAU; rollAmp = 0.75 + 0.5 * rnd(); }
          const u = rollPh / TAU, pulse = (u < 0.3 ? ease(u / 0.3) : Math.pow(1 - ease((u - 0.3) / 0.7), 1.4)) * rollAmp;
          am = 1 - depth * w * (1 - pulse); open *= 1 - 0.35 * w * (1 - pulse); f0 *= 1 - 0.03 * w * (1 - pulse); br = 1 - 0.6 * w * (1 - pulse);
        }
        const env = t < att ? ease(t / att) : t < d - rel ? 1 : t < d ? 1 - ease((t - (d - rel)) / rel) : 0;
        const plan = (0.13 + 0.87 * Math.pow(Math.max(0, open), 0.9)) * track(p.loud, x) * Math.pow(1.2, wob()), lvl = env * am * plan;
        for (let k = 0; k < 4; k++) { fr[k] = track(F[k], x); gn[k] = track(G[k], x); }
        // the harmonics
        const K0 = K, tilt = p.tilt * (0.5 + 0.5 * open), lip = 0.05 * open, dark = 1500 + 2700 * open;
        K = Math.max(1, Math.min(KMAX, Math.floor(fmax / f0)));
        rp[0] += rv[0] * B * T * TAU; rp[1] += rv[1] * B * T * TAU;
        let pow = 0;
        for (let k = 1; k <= K; k++) {
          const f = k * f0, q = f / tilt;
          let s = 0.035 / (1 + f * f / 810000);
          for (let j = 0; j < 4; j++) { const z = (f - fr[j]) / (CAT_BW[j] * 0.5); s += gn[j] / Math.sqrt(1 + z * z); }
          const z4 = f / dark; s /= 1 + z4 * z4 * z4;           // closed lips swallow the highs
          const z5 = (f - 6300) / 700, z6 = (f - 8300) / 900;
          s += lip * (0.9 / (1 + z5 * z5) + 0.5 / (1 + z6 * z6));
          s *= (1 + 0.28 * Math.sin(f / 210 + rp[0]) + 0.2 * Math.sin(f / 530 + rp[1])) / Math.sqrt(1 + 0.25 * q * q);
          if (f > fmax * 0.9) s *= (fmax - f) / (fmax * 0.1);
          to[k] = s; pow += s * s;
        }
        const g = lvl / Math.sqrt(pow / 2 + 1e-9);
        for (let k = 1; k <= K; k++) { if (k > K0) a[k] = 0; da[k] = ((k & 2 ? -g : g) * to[k] - a[k]) / B; }
        for (let k = K + 1; k <= K0; k++) a[k] = 0;
        // the breath: noise with the same formants, unit loudness per band
        const bEnv = t < d - rel ? Math.min(1, t / att) : !end ? 1 - 0.5 * ease((t - (d - rel)) / rel) : tail > 0 ? 0.5 * Math.pow(Math.max(0, 1 - (t - d) / tail), 2) : 0;
        dns = (p.breath * bEnv * br * (0.25 + 0.75 * plan) - ns) / B;
        for (let k = 0; k < 3; k++) {
          const s = bp[k], bw = CAT_BW[k] * 2.2, e = Math.exp(-Math.PI * bw * T);
          s.b = 2 * e * Math.cos(TAU * fr[k] * T); s.c = -e * e; s.a = 0.5 * (1 - e * e) * gn[k] / Math.sqrt(bw * T * 1.6);
        }
        // a rough moment: every other cycle weaker (the pitch seems to fall an octave)
        if (rough) dbl = clamp(dbl + (rnd() < rough * 0.12 ? 1 : -0.12), 0, 1);
      }
      theta += TAU * f0 * cyc * T;
      if (theta >= TAU) { theta -= TAU; cyc = 1 + (rnd() * 2 - 1) * J; shim = 1 + (rnd() * 2 - 1) * 0.09; flip = -flip; }
      const s1 = Math.sin(theta), c2 = 2 * Math.cos(theta);
      let sk = s1, skm = 0, v = 0;
      for (let k = 1; k <= K; k++) { a[k] += da[k]; v += a[k] * sk; const nx = c2 * sk - skm; skm = sk; sk = nx; }
      v *= flip > 0 ? shim : shim * (1 - 0.35 * dbl);
      const w = rnd() * 2 - 1, dif = w - x2;
      ns += dns;
      let u = 0;
      for (let k = 0; k < 3; k++) { const s = bp[k], y = s.a * dif + s.b * s.y1 + s.c * s.y2; s.y2 = s.y1; s.y1 = y; u += y; }
      hi = 0.45 * hi + (w - x1) * 0.05;
      x2 = x1; x1 = w;
      out[i] = v + (u + hi) * ns * (0.55 + 0.45 * s1) * 0.85;
    }
    yield;
    for (const [s, g] of ECHO) { const k = Math.round(s * R); for (let i = n - 1; i > k; i--) out[i] += g * (out[i - k] + out[i - k - 1]) * 0.5; }
    // a short fade at both ends (no click)
    const f = Math.min(n, Math.round(0.008 * R)), f1 = Math.min(n, Math.round(0.002 * R));
    for (let i = 0; i < f; i++) out[n - 1 - i] *= i / f;
    for (let i = 0; i < f1; i++) out[i] *= i / f1;
    return normalize(out, p.amp * 1.15);
  }
  /* Koxa's purr: two recipes the user chose by ear (2026-12-24) */
  // PURR_PULSE: per cat the average purr pulse at a few points of the breath out and of the breath in, as [level (dB), phase
  // (1/64 turn)] of each harmonic of hz (the pulses a second). Numbers measured, averaged, rounded and aligned (changed) from two
  // recordings, no samples of them; these two tables are derived from them and are under the same licence, CC BY-SA 3.0
  // (https://creativecommons.org/licenses/by-sa/3.0/):
  //   calm: "Cat in front of open fire purring" by Parrot of Doom,
  //         https://commons.wikimedia.org/wiki/File:Cat_in_front_of_open_fire_purring.ogg
  //   deep: "Felis silvestris catus purrs" by Tobias Puderer,
  //         https://commons.wikimedia.org/wiki/File:Felis_silvestris_catus_purrs.ogg
  const PURR_PULSE = {
    calm: { hz: 27.8,
      out: [
        [[1, 5, 5, 4, 0, -9, -21, -15, -13, -14, -16, -21, -28, -22, -23, -23, -25, -26, -30, -41, -33, -34, -33, -40, -39, -47, -60, -40, -46, -53, -58, -48, -56, -58, -59, -50, -46, -50, -55, -60, -54, -55, -55, -57],
          [13, 53, 23, 47, 2, 17, 13, 32, 50, 60, 5, 13, 7, 14, 25, 36, 48, 59, 5, 6, 2, 14, 26, 41, 57, 9, 40, 52, 61, 7, 58, 5, 16, 59, 36, 31, 35, 50, 63, 9, 42, 59, 1, 16]],
        [[0, 5, 4, 4, 0, -6, -13, -12, -15, -19, -21, -22, -25, -19, -21, -27, -26, -31, -37, -40, -31, -30, -34, -60, -38, -41, -39, -38, -40, -43, -44, -44, -46, -52, -50, -58, -54, -55, -57, -52, -51, -60, -60, -59],
          [11, 52, 23, 47, 2, 11, 16, 30, 49, 63, 8, 17, 7, 16, 27, 37, 55, 4, 10, 12, 13, 23, 34, 0, 17, 31, 50, 1, 13, 33, 52, 1, 13, 34, 51, 62, 14, 59, 61, 61, 5, 60, 2, 2]],
        [[0, 3, 4, 3, 0, -7, -11, -12, -24, -25, -21, -22, -25, -21, -25, -23, -30, -35, -34, -40, -36, -33, -36, -42, -59, -41, -41, -45, -47, -46, -52, -56, -48, -48, -48, -55, -54, -54, -50, -59, -59, -57, -53, -60],
          [12, 53, 22, 48, 2, 14, 13, 27, 51, 60, 12, 24, 10, 22, 26, 35, 51, 60, 10, 38, 7, 21, 30, 41, 0, 27, 41, 49, 0, 21, 33, 51, 14, 24, 31, 37, 27, 28, 31, 41, 58, 18, 22, 32]]],
      in: [
        [[5, 6, 3, -1, -27, 0, -3, -9, -15, -15, -18, -26, -24, -27, -24, -26, -23, -27, -22, -22, -27, -24, -28, -24, -29, -29, -29, -31, -29, -35, -31, -32, -36, -31, -37, -37, -35, -39, -34, -38, -49, -39, -47, -43],
          [63, 13, 56, 54, 9, 11, 24, 28, 34, 36, 46, 39, 44, 45, 51, 47, 51, 49, 48, 57, 60, 63, 62, 2, 3, 2, 5, 3, 4, 10, 1, 7, 2, 7, 10, 4, 6, 8, 5, 11, 62, 5, 13, 2]],
        [[6, 6, 6, 0, -6, 0, -17, -13, -24, -17, -26, -22, -29, -26, -27, -48, -26, -31, -25, -25, -26, -25, -27, -28, -31, -31, -31, -34, -35, -35, -35, -38, -40, -41, -42, -43, -48, -48, -49, -42, -47, -47, -40, -46],
          [7, 29, 22, 22, 4, 6, 8, 41, 63, 60, 15, 10, 22, 22, 30, 41, 56, 1, 8, 21, 34, 42, 56, 3, 8, 21, 31, 40, 49, 60, 10, 10, 23, 38, 37, 50, 42, 1, 24, 6, 41, 13, 40, 20]]] },
    deep: { hz: 27.8,
      out: [
        [[6, 6, -30, -2, -10, -3, 0, -3, 0, -4, -2, -4, -2, -3, -3, -2, -3, -2, -3, -5, -7, -9, -10, -12, -11, -13, -11, -11, -11, -9, -11, -10, -10, -11, -12, -13, -14, -14, -15, -15, -15, -15, -16, -15, -15, -14, -14, -15, -15, -15, -16, -17, -16, -17, -17, -18, -19, -21, -21, -22, -23, -24, -25, -25, -27, -27, -28, -29],
          [40, 0, 43, 59, 59, 51, 58, 53, 56, 55, 55, 53, 53, 53, 52, 52, 54, 53, 56, 55, 56, 54, 53, 52, 48, 47, 42, 44, 40, 42, 42, 41, 41, 39, 37, 37, 36, 34, 33, 31, 29, 28, 27, 26, 25, 25, 24, 23, 23, 23, 23, 23, 23, 23, 22, 22, 21, 21, 20, 20, 19, 18, 17, 17, 16, 14, 14, 13]],
        [[6, 6, -5, 0, -11, -1, -2, -3, 0, -5, -1, -4, -1, -4, -2, -2, -2, -2, -3, -4, -6, -9, -11, -12, -13, -13, -12, -11, -12, -12, -12, -13, -13, -17, -15, -18, -17, -21, -18, -22, -21, -20, -21, -21, -21, -22, -20, -21, -21, -21, -22, -23, -22, -23, -25, -25, -29, -27, -27, -30, -32, -31, -32, -34, -36, -37, -39, -40],
          [42, 5, 45, 62, 59, 54, 58, 56, 57, 55, 56, 54, 54, 52, 53, 51, 54, 52, 55, 55, 54, 55, 50, 52, 45, 47, 41, 44, 39, 42, 40, 41, 42, 39, 40, 37, 38, 35, 35, 35, 32, 31, 31, 28, 29, 27, 26, 27, 27, 27, 26, 27, 25, 28, 25, 28, 26, 26, 28, 29, 30, 29, 30, 27, 29, 28, 30, 27]],
        [[6, 6, 6, -13, -1, -1, -1, 0, -2, -3, -2, -3, 0, -1, -1, 0, -1, -1, -1, -2, -3, -5, -8, -9, -11, -10, -9, -9, -8, -7, -8, -9, -9, -10, -10, -10, -11, -15, -14, -16, -12, -14, -12, -13, -14, -15, -15, -13, -14, -13, -15, -18, -18, -17, -18, -18, -18, -20, -20, -24, -23, -25, -25, -25, -24, -27, -31, -32],
          [27, 47, 23, 15, 15, 7, 12, 10, 5, 5, 1, 63, 62, 60, 59, 58, 58, 56, 56, 55, 55, 53, 51, 47, 42, 37, 35, 33, 30, 30, 28, 26, 25, 23, 20, 19, 19, 15, 12, 6, 5, 3, 0, 0, 60, 59, 55, 54, 52, 52, 52, 48, 45, 43, 42, 40, 40, 38, 36, 33, 31, 28, 25, 24, 25, 26, 23, 19]]],
      in: [
        [[6, 6, -2, -3, -8, -1, -6, 0, -5, -3, -5, -8, -6, -9, -6, -9, -3, -7, -5, -8, -11, -17, -17, -23, -19, -20, -19, -18, -16, -16, -16, -18, -19, -21, -25, -25, -27, -27, -27, -28, -25, -24, -24, -25, -24, -26, -28, -28, -29, -31, -28, -28, -25, -26, -25, -27, -27, -29, -30, -35, -35, -37, -39, -37, -36, -35, -35, -36],
          [40, 5, 47, 3, 48, 57, 55, 60, 58, 62, 57, 60, 52, 55, 49, 53, 51, 55, 54, 59, 56, 59, 54, 50, 46, 46, 38, 39, 39, 39, 39, 41, 39, 39, 36, 34, 31, 30, 23, 26, 20, 23, 20, 21, 22, 22, 24, 21, 21, 17, 14, 13, 10, 13, 13, 14, 15, 14, 14, 17, 9, 6, 4, 3, 2, 5, 3, 0]],
        [[6, 6, -5, -2, -6, -2, 0, -1, 0, -2, -1, -4, -1, -4, -1, -3, -1, -3, -3, -4, -6, -9, -10, -13, -13, -14, -13, -12, -12, -11, -13, -13, -14, -17, -17, -18, -21, -21, -22, -21, -25, -21, -22, -21, -20, -20, -19, -19, -20, -20, -21, -23, -23, -25, -26, -27, -27, -31, -30, -33, -32, -34, -35, -36, -37, -36, -40, -40],
          [43, 6, 50, 4, 54, 58, 55, 60, 55, 59, 56, 54, 54, 54, 53, 53, 53, 53, 55, 56, 57, 55, 54, 52, 49, 49, 44, 43, 42, 41, 42, 40, 41, 38, 36, 36, 35, 35, 31, 31, 29, 29, 28, 26, 26, 25, 24, 24, 24, 24, 24, 23, 21, 21, 20, 18, 18, 16, 16, 15, 14, 15, 12, 16, 12, 12, 13, 8]]] },
  };
  // The kinds. out / in: the length of a breath (s); hz: pulses a second out, in; low: the breath in against the breath out
  // (dB); dip: how much it thins at the turn of the breath (dB); vary, jit: how uneven the pulses are in loudness (dB) and
  // time; stray: how much the shape of a pulse wanders, out and in; bass (dB) under 110 Hz; air: the breath through the nose
  // (dB); tilt: under 1 = the highs come up; loud: its loudness on a phone's speaker (RMS above 350 Hz at intensity 1).
  // content and happy are the two approved recipes, sleepy is content slower and quieter
  const CALM = { pulse: 'calm', out: [1.2, 1.6], in: [1, 1.4], hz: [27, 28.6], low: -4.5, dip: -3, vary: 2.4, jit: 0.032, stray: [0.42, 0.55], bass: -10, air: -32, tilt: 0.75, loud: 0.062 };
  const PURR = {
    content: CALM,
    sleepy: Object.assign({}, CALM, { out: [1.5, 2], in: [1.3, 1.7], hz: [25.2, 26.4], low: -5.5, loud: 0.045 }),
    happy: { pulse: 'deep', out: [1.5, 2.3], in: [1, 1.5], hz: [27.4, 27.9], low: -6.5, dip: -5, vary: 2.7, jit: 0.032, stray: [0.4, 0.55], bass: -12, air: -30, tilt: 1, loud: 0.062 },
  };
  const PURR_RATE = 11025, PURR_SECS = 22;   // hardly anything in it lies above 3 kHz
  // synthPurr(rnd?, kind?) → { x: Float32Array, seconds, breaths: [{ t0, d, inn }] }: a loop of purring. A purr is a voice, not
  // noise: every pulse is nearly the one before (a knock of the larynx ringing in the chest), about 27 a second, in an uneven,
  // drifting rhythm; it goes on through the breath out and in and only thins where one turns into the other. x is a ring: the
  // filters and the pulses run over its end into its start, so the loop has no seam.
  function synthPurr(rnd, kind) { return finish(purrSteps(rnd, kind)); }
  // the same in small pieces, so the page can compute it between frames
  function* purrSteps(rnd = Math.random, kind = 'content') {
    const P = Object.prototype.hasOwnProperty.call(PURR, kind) ? PURR[kind] : PURR.content, R = PURR_RATE, D = PURR_PULSE[P.pulse];
    const r = (a, b) => a + (b - a) * rnd(), g = () => (rnd() + rnd() + rnd() - 1.5) * 2, dB = v => Math.pow(10, v / 20);   // g: about normal, spread 1
    // the breaths
    const B = [];
    let t = 0;
    while (t < PURR_SECS - 1.5) {
      const o = r(...P.out), i = r(...P.in);
      B.push({ t0: t, d: o, inn: false, lvl: r(-1.2, 1.2), hz: P.hz[0] * r(0.985, 1.015) });
      B.push({ t0: t + o, d: i, inn: true, lvl: P.low + r(-1.5, 1.5), hz: P.hz[1] * r(0.985, 1.015) });
      t += o + i;
    }
    const n = Math.round(t * R), x = new Float32Array(n);
    const at = q => { q = ((q % t) + t) % t; for (const b of B) if (q < b.t0 + b.d) return [b, (q - b.t0) / b.d]; return [B[B.length - 1], 1]; };
    // the loudness (dB): out it starts at once and sinks a little, in it swells
    const level = q => {
      const [b, u] = at(q), s = u * b.d, e = (1 - u) * b.d, before = at(b.t0 - 0.01)[0], after = at(b.t0 + b.d + 0.01)[0];
      const m0 = (before.lvl + b.lvl) / 2, m1 = (after.lvl + b.lvl) / 2;
      let v = b.lvl + (b.inn ? 1.5 * Math.sin(Math.PI * u) - 1 : 0.8 - 3 * u * u);
      if (s < 0.09) v = m0 + (v - m0) * ease(s / 0.09);
      if (e < 0.12) v = m1 + (v - m1) * ease(e / 0.12);
      return v + P.dip * (Math.exp(-Math.pow(s / 0.07, 2)) + Math.exp(-Math.pow(e / 0.09, 2)));
    };
    const side = q => { const [b, u] = at(q), v = clamp(0.5 + Math.min(u, 1 - u) * b.d / 0.12, 0.5, 1); return b.inn ? 1 - v : v; };   // 1 = out, 0 = in
    // when the pulses come and how loud each is
    const marks = [];
    let q = 0, slow = 0, wave = 0;
    while (q < t - 0.02) {
      const [b, u] = at(q);
      slow = 0.93 * slow + 0.37 * g(); wave = 0.55 * wave + 0.83 * g();
      marks.push([q, dB(level(q) + P.vary * 0.75 * wave)]);
      q += (1 / (b.hz * (b.inn ? 0.985 + 0.03 * u : 1.028 - 0.05 * u) * (1 + 0.012 * slow))) * (1 + P.jit * 0.6 * g());
    }
    for (const m of marks) m[0] *= t / q;                      // the last pulse meets the first
    // the pulses: every point of the breath in 12 slightly different versions, two periods long under a window
    const T0 = R / D.hz, W = Math.round(2 * T0), V = 12, bank = [];
    for (const [list, stray] of [[D.out, P.stray[0]], [D.in, P.stray[1]]]) {
      const set = [];
      for (const [db, ph] of list) {
        const end = db.slice(-8).reduce((p, v) => p + v, 0) / 8, takes = [];
        for (let v = 0; v < V; v++) {
          const y = new Float32Array(W);
          for (let k = 1; k <= 130 && k * D.hz < 0.42 * R; k++) {
            const f = k * D.hz, over = k - db.length;          // above the measured harmonics the level just falls on
            let a = over > 0 ? Math.min(-24, end) - 0.45 * over : db[k - 1];
            if (a < 0) a *= P.tilt;
            if (f < 110) a = Math.min(a, 0) + P.bass;
            const amp = dB(a) * (1 + 0.18 * g()), w = TAU * k / T0, c2 = 2 * Math.cos(w);
            const p0 = -ph[over > 0 ? k - 1 - Math.ceil(over / 8) * 8 : k - 1] / 64 * TAU + stray * clamp(f / 500, 0.3, 1) * (f > 1800 ? 1.8 : 1) * g();
            let y1 = amp * Math.cos(p0), y0 = amp * Math.cos(p0 - w);
            for (let i = 0; i < W; i++) { y[i] += y1; const z = c2 * y1 - y0; y0 = y1; y1 = z; }
          }
          for (let i = 0; i < W; i++) y[i] *= 0.5 - 0.5 * Math.cos(TAU * (i + 0.5) / W);
          takes.push(y);
          yield;
        }
        set.push(takes);
      }
      bank.push(set);
    }
    const put = (y, i0, a) => { if (a < 1e-4) return; for (let i = 0; i < W; i++) { let j = i0 + i; if (j >= n) j -= n; else if (j < 0) j += n; x[j] += a * y[i]; } };
    for (let i = 0; i < marks.length; i++) {
      const [m, a] = marks[i], u = at(m)[1], o = side(m), i0 = Math.round(m * R - T0), v = Math.floor(rnd() * V);
      for (const [set, w] of [[bank[0], o], [bank[1], 1 - o]]) {
        const p = u * (set.length - 1), k = Math.min(set.length - 2, Math.floor(p)), z = ease(clamp((p - k - 0.3) / 0.4, 0, 1));
        put(set[k][v], i0, a * w * (1 - z)); put(set[k + 1][v], i0, a * w * z);
      }
      if (i % 25 === 24) yield;
    }
    yield;
    // the breath: soft air through the nose, on and on under the purr
    const air = new Float32Array(n), e = new Float32Array(n);
    let ss = 0;
    for (let i = 0; i < n; i++) { ss += x[i] * x[i]; air[i] = rnd() * 2 - 1; if (i % 32768 === 32767) yield; }
    yield;
    for (let i = 0; i < n; i += 32) {
      const [b, u] = at(i / R), v = b.inn ? Math.pow(Math.sin(Math.PI * Math.pow(u, 1.2)), 0.8) : 0.75 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.6)), 0.8);
      e.fill(0.22 + 0.78 * v, i, i + 32);
      if (i % 65536 === 0) yield;
    }
    yield;
    for (let i = 1; i < n; i++) e[i] = e[i - 1] + (e[i] - e[i - 1]) * 0.01;
    yield;
    const pass = [];
    for (const [bp, q0, lp] of [[950, 0.7, 2200], [1500, 0.8, 2800]]) pass.push(yield* ringFilt(yield* ringFilt(air, biquad('bandpass', bp, q0, R)), biquad('lowpass', lp, 0.7, R)));
    const [lo, hi] = pass;
    let sl = 0;
    for (let i = 0; i < n; i++) sl += lo[i] * lo[i];
    const k = Math.sqrt(ss / sl) * dB(P.air);
    for (let j = 0; j < n; j += 4096) {
      for (let i = j; i < Math.min(n, j + 4096); i++) { const o = side(i / R); x[i] += k * e[i] * (lo[i] * o + hi[i] * (1 - o) * 1.1); }
      yield;
    }
    // under 100 Hz a phone plays nothing and it only costs loudness; then to the loudness of the kind, with a soft ceiling
    const y = yield* ringFilt(x, biquad('highpass', 100, 0.707, R));
    const h = yield* ringFilt(y, biquad('highpass', 350, 0.707, R));
    let sh = 0;
    for (let i = 0; i < n; i++) sh += h[i] * h[i];
    const gain = P.loud / Math.sqrt(sh / n);
    yield;
    for (let i = 0; i < n; i++) { const v = y[i] * gain, a = Math.abs(v); y[i] = a < 0.45 ? v : Math.sign(v) * (0.45 + 0.4 * Math.tanh((a - 0.45) / 0.4)); if (i % 32768 === 32767) yield; }
    return { x: y, seconds: t, breaths: B.map(b => ({ t0: b.t0, d: b.d, inn: b.inn })) };
  }
  // filt() over a loop, in pieces: it runs through the end of x first, so the end meets the start
  function* ringFilt(x, k) {
    const [b0, b1, b2, a1, a2] = k, n = x.length, y = new Float32Array(n);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = -Math.min(n, 3000); i < n; i++) {
      const w = x[i < 0 ? i + n : i], v = b0 * w + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = w; y2 = y1; y1 = v;
      if (i >= 0) { y[i] = v; if (i % 32768 === 32767) yield; }
    }
    yield;
    return y;
  }
  // synthHiss(rate, rnd) → Float32Array: a hiss of 0.6–1 s, about half as loud as a meow: breath, noise above ~2.5 kHz with a
  // peak round 4.5 kHz and softened highs, a soft attack, a short hold and a decay, turbulent; mostly with a short spit (a burst and a
  // pop) at the start
  function synthHiss(R = 22050, rnd = Math.random) {
    const r = (a, b) => a + (b - a) * rnd(), d = r(0.6, 1.0), spit = rnd() < 0.75, t0 = spit ? r(0.02, 0.035) : 0;
    const n = Math.ceil((t0 + d + 0.03) * R), wn = new Float32Array(n);
    for (let i = 0; i < n; i++) wn[i] = rnd() * 2 - 1;
    const hp = filt(wn, biquad('highpass', r(2200, 2800), 0.7, R));
    const h = filt(hp, biquad('bandpass', r(4500, 6500), 1.2, R), 1.4);
    filt(hp, biquad('highpass', 6000, 0.7, R), 0.2, h);
    const soften = biquad('lowpass', 5200, 0.6, R);   // breath, not a jet of steam: she warns, she does not frighten
    const hs = filt(h, soften), out = new Float32Array(n), hold = d * r(0.15, 0.25), tau = d * 0.35;
    let turb = 0;
    const rho = Math.exp(-1 / (0.03 * R));
    for (let i = 0; i < n; i++) {
      const t = i / R - t0;
      if (t < 0) continue;
      turb = turb * rho + (rnd() * 2 - 1) * Math.sqrt(1 - rho * rho) * 1.7;
      const env = (t < 0.05 ? ease(t / 0.05) : t < hold ? 1 : Math.exp(-(t - hold) / tau)) * clamp((d - t) / (0.1 * d), 0, 1);
      out[i] = hs[i] * env * (1 + 0.22 * turb);
    }
    normalize(out, 1);
    if (spit) {
      const bp = filt(wn, biquad('highpass', 700, 0.7, R)), len = Math.round(0.03 * R), f = r(180, 260);
      let m = 0;
      for (let i = 0; i < len; i++) m = Math.max(m, Math.abs(bp[i]));
      for (let i = 0; i < len && i < n; i++) {
        const t = i / R, e = Math.exp(-t / 0.006);
        out[i] += (bp[i] / (m || 1)) * 0.5 * e + 0.25 * Math.sin(TAU * f * t) * Math.exp(-t / 0.008);
      }
    }
    return normalize(soft(out, 2), 0.4);
  }

  /* Computed effects of her things and of the room: short, quiet (their peaks stay below the clink's) */
  // a two-pole band-pass whose centre moves: fAt(seconds) → Hz (0 dB at the peak)
  function sweep(x, fAt, q, R) {
    const y = new Float32Array(x.length);
    let k = null, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      if (i % 16 === 0) k = biquad('bandpass', fAt(i / R), q, R);
      const v = k[0] * x[i] + k[2] * x2 - k[3] * y1 - k[4] * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  }
  const count = (n, d) => clamp(Math.round(Number(n)) || d, 1, 12);
  // each gives the sound at any scale; synthFx() brings it to its peak. r(a, b) = random, noi() = white noise −1…1
  const FX_SYNTH = {
    // claws pulled down a sisal post: every stroke is a run of tiny snags (a claw catches a fibre and slips) over a soft
    // rasp, 2–4 kHz, falling in pitch and loudness as the paw slows; the two paws sound a little different
    scratch(R, r, noi, o) {
      const n = count(o.n, 4), x = new Float32Array(Math.ceil((n * 0.6 - 0.1) * R)), top = [r(3500, 3900), r(3200, 3600)];
      for (let k = 0; k < n; k++) {
        const t0 = k * 0.6, d = 0.45 * r(0.94, 1.04), lvl = r(0.8, 1);
        const env = t => lvl * ease(clamp(t / 0.025, 0, 1)) * (1 - 0.6 * t / d) * ease(clamp((d - t) / 0.06, 0, 1));
        for (let i = 0; i < d * R; i++) x[Math.round(t0 * R) + i] += noi() * 0.09 * env(i / R);
        for (let t = r(0, 0.01); t < d; t += r(0.009, 0.024) * (1 + 0.6 * t / d)) {
          const a = env(t) * r(0.3, 1), tau = r(0.0015, 0.004) * R, i0 = Math.round((t0 + t) * R);
          for (let j = 0; j < tau * 5 && i0 + j < x.length; j++) x[i0 + j] += noi() * a * Math.exp(-j / tau);
        }
      }
      return soft(sweep(x, t => { const k = Math.min(n - 1, Math.floor(t / 0.6)); return top[k % 2] * (1 - 0.4 * Math.min(1, (t - k * 0.6) / 0.45)); }, 1.6, R), 1.6);
    },
    // a gallop on a wooden floor: soft beats in pairs (the second foot of a pair lands early), each a low thud, the
    // boards answering at about 330 Hz (a phone's speaker plays hardly anything lower) and a short dull click
    thump(R, r, noi, o) {
      const n = count(o.n, 6), x = new Float32Array(Math.ceil(((n - 1) * 0.17 + 0.17) * R)), click = new Float32Array(x.length);
      const f0 = r(84, 96), fb = r(310, 350), far = clamp(Number(o.far) || 0, 0, 1);
      for (let k = 0; k < n; k++) {
        const t0 = k * 0.17 - (k % 2 ? 0.045 : 0) + (k ? r(-0.008, 0.008) : 0), a = (k % 2 ? 0.8 : 1) * r(0.88, 1), p = r(0.95, 1.05);
        const i0 = Math.round(t0 * R);
        for (let i = 0; i < 0.16 * R && i0 + i < x.length; i++) {
          const t = i / R, on = ease(Math.min(1, t / 0.003));
          x[i0 + i] += a * on * (0.7 * Math.sin(TAU * p * (f0 * t + 0.5 * (1 - Math.exp(-t / 0.012)))) * Math.exp(-t / 0.032) +
            Math.sin(TAU * p * fb * t) * Math.exp(-t / 0.018));
          click[i0 + i] += a * on * noi() * Math.exp(-t / 0.004);
        }
      }
      filt(click, biquad('bandpass', 1200, 0.8, R), 1.8, x);
      return far ? filt(x, biquad('lowpass', 4000 * Math.pow(0.15, far), 0.7, R)) : x;
    },
    // a curtain pulled along its rod: one soft breath of noise, its band sliding down
    swish(R, r, noi) {
      const d = 0.35 * r(0.92, 1.1), x = new Float32Array(Math.ceil(d * R)), top = r(3200, 3900), pk = r(0.25, 0.35);
      for (let i = 0; i < x.length; i++) { const u = i / x.length; x[i] = noi() * ease(u < pk ? u / pk : (1 - u) / (1 - pk)); }
      return sweep(x, t => top * Math.pow(0.24, t / d), 0.9, R);
    },
    // a knuckle on wood: two damped partials and the tick of the contact
    knock(R, r, noi) {
      const x = new Float32Array(Math.ceil(0.13 * R)), f = r(390, 460), g = f * r(2.55, 2.8), tick = new Float32Array(x.length);
      for (let i = 0; i < x.length; i++) {
        const t = i / R, on = ease(Math.min(1, t / 0.0015));
        x[i] = on * ease(Math.min(1, (0.13 - t) / 0.02)) * (Math.sin(TAU * f * t) * Math.exp(-t / 0.026) + 0.5 * Math.sin(TAU * g * t) * Math.exp(-t / 0.012));
        tick[i] = noi() * Math.exp(-t / 0.0015);
      }
      return filt(tick, biquad('bandpass', 2200, 0.8, R), 0.5, x);
    },
    // a yawn: only breath through her open mouth, "haaa-ou": it opens fast, the vowel falls as it closes
    yawn(R, r, noi) {
      const d = 0.9 * r(0.92, 1.1), size = r(0.95, 1.05), x = new Float32Array(Math.ceil(d * R)), out = new Float32Array(x.length);
      for (let i = 0; i < x.length; i++) { const u = i / x.length; x[i] = noi() * (u < 0.3 ? ease(u / 0.3) : Math.pow(ease((1 - u) / 0.7), 0.8)); }
      const path = ['e', 'a', 'a', 'o', 'u'], at = [0, 0.25, 0.45, 0.75, 1];
      [1, 0.7, 0.12].forEach((g, k) => {
        const F = at.map((u, i) => [u, CAT_VOWEL[path[i]].f[k] * size]), y = sweep(x, t => track(F, t / d), 6, R);
        for (let i = 0; i < y.length; i++) out[i] += g * y[i];
      });
      return out;
    },
    // sniff-sniff: two short puffs of air through the nose, each cut off at its loudest
    sniff(R, r, noi) {
      const x = new Float32Array(Math.ceil(0.25 * R)), f = [r(2300, 2800), r(2600, 3200)], t1 = r(0.14, 0.17);
      [0, t1].forEach((t0, k) => {
        const d = 0.07 * r(0.92, 1.1), a = k ? r(0.75, 0.95) : 1, i0 = Math.round(t0 * R);
        for (let i = 0; i < d * R && i0 + i < x.length; i++) { const u = i / (d * R); x[i0 + i] = a * noi() * ease(u < 0.65 ? u / 0.65 : (1 - u) / 0.35); }
      });
      return sweep(x, t => (t < t1 - 0.02 ? f[0] : f[1]), 1.1, R);
    },
    // a small bird: two whistled chirps, the first up, the second down, 3–5 kHz
    tweet(R, r) {
      const x = new Float32Array(Math.ceil(0.27 * R)), s = r(0.94, 1.06), t1 = r(0.13, 0.15);
      [[0, 0.08, 3300, 4600, 0.85], [t1, 0.1, 4700, 3400, 1]].forEach(([t0, len, fa, fb, a]) => {
        const d = len * r(0.92, 1.1), i0 = Math.round(t0 * R);
        let ph = 0;
        for (let i = 0; i < d * R && i0 + i < x.length; i++) {
          const u = i / (d * R);
          ph += TAU * s * (fa + (fb - fa) * ease(u)) / R;
          x[i0 + i] += a * Math.sin(ph) * ease(u < 0.25 ? u / 0.25 : (1 - u) / 0.75);
        }
      });
      return x;
    },
    // one step of a soft paw: the brush of the pad (all that a phone's speaker plays of it) on a low, short body;
    // o.near 0…1: closer, so brighter
    pad(R, r, noi, o) {
      const near = clamp(Number(o.near) || 0, 0, 1), x = new Float32Array(Math.ceil(0.125 * R)), brush = new Float32Array(x.length);
      const d = r(0.019, 0.025), f = (800 + 550 * near) * r(0.93, 1.07), p = r(0.94, 1.06);
      let ph = 0;
      for (let i = 0; i < x.length; i++) {
        const t = i / R;
        ph += TAU * p * (120 + 70 * Math.exp(-t / 0.02)) / R;
        x[i] = 0.32 * Math.sin(ph) * ease(Math.min(1, t / 0.006)) * Math.exp(-t / 0.03) * ease(clamp((0.12 - t) / 0.05, 0, 1));
        if (t < d) brush[i] = noi() * ease(t < 0.25 * d ? t / (0.25 * d) : (d - t) / (0.75 * d));
      }
      filt(filt(brush, biquad('bandpass', f, 0.9, R), 2.2), biquad('lowpass', 1500 + 900 * near, 0.7, R), 1, x);
      return soft(x, 1.6);
    },
    // her teeth chattering at a bird: dry clicks 85–100 ms apart, each with a scrap of a thin voice ("e-e-e")
    chatter(R, r, noi, o) {
      const n = count(o.n, 9), x = new Float32Array(Math.ceil((n * 0.1 + 0.05) * R)), click = new Float32Array(x.length), buzz = new Float32Array(x.length);
      const f0 = r(620, 760);
      let t0 = 0;
      for (let k = 0; k < n; k++) {
        const a = r(0.75, 1), f = f0 * r(0.95, 1.05), i0 = Math.round(t0 * R), i1 = i0 + Math.round(0.004 * R);
        for (let i = 0; i < 0.006 * R; i++) click[i0 + i] = a * noi() * ease(Math.min(1, i / R / 0.0005)) * Math.exp(-i / R / 0.0013);
        for (let i = 0; i < 0.025 * R; i++) {
          const u = i / (0.025 * R), ph = TAU * f * (i / R) * (1.06 - 0.1 * u);
          let v = 0;
          for (let h = 1; h <= 6; h++) v += Math.sin(h * ph) / h;   // a throat's buzz; the mouth shapes it below
          buzz[i1 + i] = a * v * ease(u < 0.2 ? u / 0.2 : (1 - u) / 0.8);
        }
        t0 += r(0.085, 0.1);
      }
      filt(buzz, biquad('bandpass', 2000 * r(0.94, 1.06), 3, R), 0.55, x);
      return soft(filt(click, biquad('bandpass', 3000, 0.8, R), 1.6, x), 1.8);
    },
    // the great tit's song: two pure notes in turn, high and low, three times; o.far 0…1: outside, behind the glass
    tit(R, r, noi, o) {
      const far = clamp(Number(o.far) || 0, 0, 1), x = new Float32Array(Math.ceil(0.9 * R)), s = r(0.96, 1.04), tempo = r(0.95, 1.05);
      let t0 = 0;
      for (let k = 0; k < 6; k++) {
        const low = k % 2, d = (low ? 0.13 : 0.11) * tempo, f = s * (low ? 3500 : 4400) * r(0.995, 1.005), a = (low ? 1 : 0.85) * r(0.92, 1), i0 = Math.round(t0 * R);
        let ph = 0;
        for (let i = 0; i < d * R && i0 + i < x.length; i++) {
          const t = i / R;
          ph += TAU * f * (1 + 0.02 * Math.exp(-t / 0.012)) / R;
          x[i0 + i] = a * Math.sin(ph) * ease(Math.min(1, t / 0.012)) * ease(clamp((d - t) / 0.035, 0, 1)) * (1 - 0.25 * t / d);
        }
        t0 += d + 0.025 * tempo;
      }
      return far ? filt(x, biquad('lowpass', Math.min(0.45 * R, 9000 * Math.pow(0.33, far)), 0.7, R)) : x;
    },
  };
  const FX_PEAK = { scratch: 0.115, thump: 0.125, swish: 0.075, knock: 0.12, yawn: 0.065, sniff: 0.07, tweet: 0.04, pad: 0.09, chatter: 0.07, tit: 0.04 };
  // synthFx(name, rate, rnd, o) → Float32Array: one computed effect, a little different every time; null for an unknown name
  function synthFx(name, R = 22050, rnd = Math.random, o = {}) {
    if (!Object.prototype.hasOwnProperty.call(FX_SYNTH, name)) return null;
    const r = (a, b) => a + (b - a) * rnd(), x = FX_SYNTH[name](R, r, () => rnd() * 2 - 1, o || {});
    const part = k => clamp(Number(o && o[k]) || 0, 0, 1);
    // far away: also quieter (dB); a pad's peak goes from 0.05 to 0.09 as she comes near
    const db = name === 'thump' ? -12 * part('far') : name === 'tit' ? -8 * part('far') : 0;
    return normalize(x, FX_PEAK[name] * r(0.85, 1) * Math.pow(10, db / 20) * (name === 'pad' ? (5 + 4 * part('near')) / 9 : 1));
  }

  const sound = (() => {
    let enabled = true, lastSaid = null, lastCall = null, otherLast = null;
    const ready = () => { const c = enabled && !document.hidden ? getCtx() : null; if (c) warm(c); return c; };
    const r = (a, b) => a + (b - a) * Math.random();
    // Koxa's sounds are computed at half the device rate (all of them lie below 10.5 kHz; the browser resamples)
    const rateOf = c => { const s = Math.round(c.sampleRate) || 44100; return s >= 44100 ? Math.round(s / 2) : clamp(s, 8000, 48000); };
    const idle = f => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 80));
    // plays a computed buffer at t
    function playBuf(c, data, rate, t, dest = master, gain = 1) {
      const b = c.createBuffer(1, data.length, rate), d = b.getChannelData(0);
      if (data instanceof Int16Array) for (let i = 0; i < d.length; i++) d[i] = data[i] / 32767; else d.set(data);
      const s = c.createBufferSource(), g = c.createGain();
      s.buffer = b; g.gain.value = gain; s.connect(g); g.connect(dest); s.start(t);
      return s;
    }
    // One computed call of every kind waits ready, so a call plays at once; the next one is computed when the page is
    // idle (a call takes a few ms; the first ones also warm up the JIT). They wait as 16-bit samples: half the memory
    const pre = {};
    function* makeSteps(kind, R) {
      const p = kind === 'hiss' ? null : callParams(kind), x = p ? yield* callSteps(p, R) : synthHiss(R), data = new Int16Array(x.length);
      for (let i = 0; i < x.length; i++) data[i] = x[i] * 32767;   // the peaks are under 1
      return { p, data, rate: R };
    }
    const make = (kind, R) => finish(makeSteps(kind, R));
    // runs a job piece by piece in idle time, then calls done(its value)
    const later = (job, done) => idle(function piece() { const q = job.next(); if (q.done) done(q.value); else idle(piece); });
    const refill = (kind, R, then) => idle(() => {
      const have = () => pre[kind] && pre[kind].rate === R;
      if (!enabled || have()) { if (then) then(); return; }
      later(makeSteps(kind, R), x => { if (!have()) pre[kind] = x; if (then) then(); });
    });
    function take(kind, R) {
      let x = pre[kind];
      pre[kind] = null;
      if (!x || x.rate !== R) x = make(kind, R);
      refill(kind, R);
      return x;
    }
    // The purrs in the making: the two kinds heard last stay ready as AudioBuffers (about 1 MB each, shared by every start)
    let purrs = [];
    const purrHas = kind => purrs.find(q => q.kind === kind);
    const purrPack = (c, kind, q) => {
      const loop = c.createBuffer(1, q.x.length, PURR_RATE);
      loop.getChannelData(0).set(q.x);
      return { kind, seconds: q.seconds, breaths: q.breaths, born: c.currentTime, loop };
    };
    // computes a purr in pieces of a few ms, then calls done(buffer); in idle time, or with `now` right away (she is to
    // purr and nothing is ready). One chain of pieces per kind: whoever wants a kind already in the making waits for it, and
    // `now` takes the chain over from the idle time
    const making = {};
    function purrSoon(c, kind, done, now) {
      const old = making[kind], m = old || (making[kind] = { done: [], now: false, turn: 0, job: purrSteps(Math.random, kind) });
      m.done.push(done);
      const next = () => { const mine = ++m.turn, f = () => { if (mine === m.turn) piece(); }; if (m.now) setTimeout(f, 0); else idle(f); };
      const piece = () => {
        const t = performance.now();
        let q;
        do q = m.job.next(); while (!q.done && performance.now() - t < 3);
        if (!q.done) { next(); return; }
        delete making[kind];
        const b = purrPack(c, kind, q.value);
        for (const f of m.done) f(b);
      };
      if (now && !m.now) { m.now = true; next(); } else if (!old) next();
    }
    const purrKeep = q => { purrs = [q].concat(purrs.filter(z => z !== q && z.kind !== q.kind)).slice(0, 2); return q; };
    // the purr's own way out, past the limiter: its deep pulses would pump every other sound. Without the images above
    // 5 kHz that playing a low rate makes; `duck` lowers it while she speaks, so the two never add up to clipping
    let bus = null;
    function purrBus(c) {
      if (bus && bus.c === c) return bus.lp;
      const lp = c.createBiquadFilter(), duck = c.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 5000; lp.Q.value = 0.7; lp.connect(duck); duck.connect(c.destination);
      if (c === ctx) bus = { c, lp, duck };
      return lp;
    }
    let voiceEnd = 0;                                          // when the last call (or bite) that sounds now is over
    function duckPurr(t, at = false) {                         // at: at once, a purr that starts into a call
      const g = bus.duck.gain, end = Math.max(t + 0.06, voiceEnd);
      if (at) { g.cancelScheduledValues(t); g.setValueAtTime(0.35, t); } else rampTo(g, t, 0.35, 0.05);
      g.setValueAtTime(0.35, end); g.linearRampToValueAtTime(1, end + 0.35);
    }
    // a voice of secs s from t: the purr makes room for it, also one that starts before it is over
    function voiced(t, secs) { voiceEnd = Math.max(voiceEnd, t + secs); if (koxaP.on() && bus) duckPurr(t - 0.02); }
    // the calls still sounding: { s, g }, cut short by hush()
    const callsLive = new Set();
    const cutLive = set => { for (const { s, g } of set) { try { const t = ctx.currentTime; rampTo(g.gain, t, 0, 0.05); s.stop(t + 0.06); } catch (e) {} } set.clear(); };
    let warmed = false;
    function warm(c) {
      if (warmed) return;
      warmed = true;
      // the short ones first, they also warm up the JIT; the purr goes in pieces
      const R = rateOf(c), list = ['chirp', 'question', 'purr', 'mew', 'trill', 'greet', 'mm', 'grumble', 'meow', 'hiss', 'double', 'lap', 'beg', 'demand', 'chirrup',
        'plaintive', 'long', 'sleepy', 'yowl'];
      // not in one go: each takes a phone a few frames, and the finger that made the first sound possible is still moving
      setTimeout(function next(i) {
        if (i >= list.length) return;
        const then = () => setTimeout(next, 200, i + 1);
        if (list[i] !== 'purr') refill(list[i], R, then);
        else if (purrs.length) then();
        else purrSoon(c, 'content', b => { if (!purrHas('content')) purrKeep(b); then(); });
      }, 500, 0);
    }
    // Koxa: one call (or her hiss)
    function callAt(c, kind, t, gain = 1) {
      const x = take(kind, rateOf(c)), g = c.createGain(), s = playBuf(c, x.data, x.rate, t, g, gain), live = { s, g };
      g.connect(master); callsLive.add(live); s.onended = () => callsLive.delete(live);
      voiced(t, x.data.length / x.rate);
      return x.p;
    }

    /* the older voice (neighbour cats) */
    // one meow-like call: a sawtooth (+ a little pulse) voice through three formant band-passes and a "mouth" low-pass
    function voice(c, p, t, dest = master) {
      const d = p.d, end = t + d, stopT = end + 0.08, amp = p.amp * VOICE_GAIN;
      const out = c.createGain(), g = out.gain;
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(amp * 0.6, t + Math.min(0.06, d * 0.2));             // the nasal "m" is soft
      g.linearRampToValueAtTime(amp, t + d * 0.3);
      if (p.cut) { g.setValueAtTime(amp, end - 0.02); g.linearRampToValueAtTime(0, end); }
      else { g.setValueAtTime(amp, t + d * 0.7); g.linearRampToValueAtTime(0, end); }
      const src = c.createGain(); src.gain.value = 1;
      const oscs = [], add = (type, gain, detune) => {
        const o = c.createOscillator(), og = c.createGain();
        o.type = type; o.detune.value = detune || 0; og.gain.value = gain;
        o.frequency.setValueAtTime(p.f0 * p.contour[0][1], t);
        for (const [tt, f] of p.contour.slice(1)) o.frequency.exponentialRampToValueAtTime(p.f0 * f, t + tt * d);
        o.connect(og); og.connect(src); oscs.push(o);
        return o;
      };
      add('sawtooth', 1);
      add('square', 0.25);
      if (p.harsh) add('sawtooth', p.harsh, r(18, 30));                              // a rough, slightly off voice
      const lfos = [], mod = (rate, depth) => {
        const l = c.createOscillator(), lg = c.createGain();
        l.frequency.value = rate; lg.gain.value = p.f0 * depth;
        l.connect(lg); for (const o of oscs) lg.connect(o.frequency); lfos.push(l);
      };
      mod(p.vib[0], p.vib[1]);
      if (p.waver) mod(p.waver[0], p.waver[1]);
      // formants F1–F3 (Q = frequency / bandwidth) and a dry part for body
      const mouth = c.createBiquadFilter(); mouth.type = 'lowpass'; mouth.Q.value = 0.7;
      const v0 = p.vowels[0][1];
      mouth.frequency.setValueAtTime(v0[3], t);
      for (const [tt, v] of p.vowels.slice(1)) mouth.frequency.linearRampToValueAtTime(v[3], t + tt * d);
      [[7, 1.1], [10, 0.75], [12, 0.3]].forEach(([q, gain], k) => {
        const bp = c.createBiquadFilter(), bg = c.createGain();
        bp.type = 'bandpass'; bp.Q.value = q; bg.gain.value = gain;
        bp.frequency.setValueAtTime(v0[k], t);
        for (const [tt, v] of p.vowels.slice(1)) bp.frequency.linearRampToValueAtTime(v[k], t + tt * d);
        src.connect(bp); bp.connect(bg); bg.connect(mouth);
      });
      const dry = c.createGain(); dry.gain.value = 0.08; src.connect(dry); dry.connect(mouth);
      // breath: soft noise through the same mouth
      const nz = noise(c), nb = c.createBiquadFilter(), ng = c.createGain();
      nb.type = 'bandpass'; nb.frequency.value = 3000; nb.Q.value = 0.8; ng.gain.value = p.breath;
      nz.connect(nb); nb.connect(ng); ng.connect(mouth);
      // the rolled r: a fast flutter of the loudness between "from" and "to"
      let last = mouth;
      if (p.roll) {
        const [rate, depth, from, to] = p.roll, am = c.createGain(), l = c.createOscillator(), lg = c.createGain();
        am.gain.value = 1 - depth / 2; l.type = 'triangle'; l.frequency.value = rate;
        lg.gain.setValueAtTime(0, t);
        lg.gain.setValueAtTime(depth / 2, t + from * d);
        lg.gain.setValueAtTime(depth / 2, t + to * d);
        lg.gain.linearRampToValueAtTime(0, t + Math.min(1, to + 0.05) * d);
        l.connect(lg); lg.connect(am.gain); mouth.connect(am); last = am; lfos.push(l);
      }
      last.connect(out); out.connect(dest);
      for (const s of [...oscs, ...lfos, nz]) { s.start(t); s.stop(stopT); }
    }
    function hissAt(c, t, dest = master) {
      const d = r(0.6, 1.1), nz = noise(c), hp = c.createBiquadFilter(), bp = c.createBiquadFilter(), g = c.createGain();
      hp.type = 'highpass'; hp.frequency.value = r(1600, 2200);
      bp.type = 'peaking'; bp.frequency.value = r(3500, 5500); bp.Q.value = 1; bp.gain.value = 9;
      const a = r(0.1, 0.14);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a * 1.2, t + 0.04);                               // the spit at the start
      g.gain.linearRampToValueAtTime(a, t + 0.09);
      g.gain.setValueAtTime(a, t + d * 0.6);
      g.gain.linearRampToValueAtTime(0, t + d);
      nz.connect(hp); hp.connect(bp); bp.connect(g); g.connect(dest); nz.start(t); nz.stop(t + d + 0.05);
    }
    function nomAt(c, t0, dest = master) {
      const n = 2 + Math.floor(Math.random() * 3);
      let t = t0;
      for (let i = 0; i < n; i++) {
        // the crunch: a short band of noise; the bite: a low thump
        const nz = noise(c), bp = c.createBiquadFilter(), g = c.createGain(), dk = r(0.04, 0.07);
        bp.type = 'bandpass'; bp.frequency.value = r(1200, 2600); bp.Q.value = 1.5;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(r(0.35, 0.5), t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + dk);
        nz.connect(bp); bp.connect(g); g.connect(dest); nz.start(t); nz.stop(t + dk + 0.02);
        const o = c.createOscillator(), og = c.createGain();
        o.frequency.setValueAtTime(r(130, 160), t); o.frequency.exponentialRampToValueAtTime(70, t + 0.06);
        og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.3, t + 0.005); og.gain.linearRampToValueAtTime(0, t + 0.07);
        o.connect(og); og.connect(dest); o.start(t); o.stop(t + 0.08);
        t += r(0.14, 0.24);
      }
    }
    /* Škádlení effects (SPEC §13.1): short, not loud, a little different every time */
    // a falling exponential envelope on a gain: silent → peak after `attack` s → silent after `decay` more s
    function ping(g, t, peak, attack, decay) {
      g.setValueAtTime(0.0001, t);
      g.exponentialRampToValueAtTime(peak, t + attack);
      g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    }
    // "hapčí" (~0.35 s): a soft breath in, a tiny voiced "a", then a sharp noise burst with a high formant
    function sneezeAt(c, t, dest = master) {
      const inhale = r(0.09, 0.13), tb = t + inhale + r(0.02, 0.04);
      const n1 = noise(c), b1 = c.createBiquadFilter(), g1 = c.createGain();
      b1.type = 'bandpass'; b1.Q.value = 1.2;
      b1.frequency.setValueAtTime(r(900, 1300), t); b1.frequency.linearRampToValueAtTime(r(1600, 2200), t + inhale);
      g1.gain.setValueAtTime(0, t); g1.gain.linearRampToValueAtTime(r(0.05, 0.08), t + inhale); g1.gain.linearRampToValueAtTime(0, t + inhale + 0.03);
      n1.connect(b1); b1.connect(g1); g1.connect(dest); n1.start(t); n1.stop(t + inhale + 0.05);
      const f = r(560, 720), o = c.createOscillator(), vb = c.createBiquadFilter(), og = c.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 1.1, tb - 0.05); o.frequency.exponentialRampToValueAtTime(f * 0.85, tb + 0.01);
      vb.type = 'bandpass'; vb.frequency.value = r(1000, 1250); vb.Q.value = 4;
      og.gain.setValueAtTime(0, tb - 0.05); og.gain.linearRampToValueAtTime(r(0.12, 0.18), tb - 0.035); og.gain.linearRampToValueAtTime(0, tb + 0.005);
      o.connect(vb); vb.connect(og); og.connect(dest); o.start(tb - 0.05); o.stop(tb + 0.02);
      const n2 = noise(c), hp = c.createBiquadFilter(), pk = c.createBiquadFilter(), g2 = c.createGain(), d = r(0.16, 0.22);
      hp.type = 'highpass'; hp.frequency.value = r(1800, 2400);
      pk.type = 'peaking'; pk.frequency.value = r(3800, 5200); pk.Q.value = 2; pk.gain.value = 10;
      ping(g2.gain, tb, r(0.2, 0.28), 0.006, d);
      n2.connect(hp); hp.connect(pk); pk.connect(g2); g2.connect(dest); n2.start(tb); n2.stop(tb + d + 0.03);
    }
    // water poured on fur (~0.5 s): a noise burst getting duller as it decays, a bubbly flutter, droplet ticks
    function splashAt(c, t, dest = master) {
      const d = r(0.4, 0.55), nz = noise(c), lp = c.createBiquadFilter(), am = c.createGain(), g = c.createGain();
      lp.type = 'lowpass'; lp.Q.value = 0.8;
      lp.frequency.setValueAtTime(r(3500, 4500), t); lp.frequency.exponentialRampToValueAtTime(r(700, 1000), t + d);
      const l = c.createOscillator(), lg = c.createGain();
      am.gain.value = 0.75; l.type = 'triangle'; l.frequency.value = r(18, 26); lg.gain.value = 0.25;
      l.connect(lg); lg.connect(am.gain);
      ping(g.gain, t, r(0.22, 0.3), 0.012, d);
      nz.connect(lp); lp.connect(am); am.connect(g); g.connect(dest);
      nz.start(t); nz.stop(t + d + 0.05); l.start(t); l.stop(t + d + 0.05);
      const drops = 5 + Math.floor(Math.random() * 5);
      for (let i = 0; i < drops; i++) {
        const tt = t + r(0.04, d), f = r(700, 1600), o = c.createOscillator(), og = c.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * r(1.6, 2.3), tt + r(0.02, 0.04));
        ping(og.gain, tt, r(0.04, 0.09), 0.003, 0.05);
        o.connect(og); og.connect(dest); o.start(tt); o.stop(tt + 0.07);
      }
    }
    // a quick whole-body shake (~0.6 s): fluttering fur noise, amplitude modulated ~12 Hz and slowing a little, a low flap
    function shakeAt(c, t, dest = master) {
      const d = r(0.5, 0.65), rate = r(11, 13), peak = r(0.18, 0.25);
      const nz = noise(c), bp = c.createBiquadFilter(), low = c.createBiquadFilter(), lowG = c.createGain();
      bp.type = 'bandpass'; bp.frequency.value = r(900, 1500); bp.Q.value = 0.7;
      low.type = 'lowpass'; low.frequency.value = r(250, 350); lowG.gain.value = 1.2;
      const am = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      am.gain.value = 0.5; l.type = 'triangle'; lg.gain.value = 0.5;
      l.frequency.setValueAtTime(rate, t); l.frequency.linearRampToValueAtTime(rate * 0.8, t + d);
      l.connect(lg); lg.connect(am.gain);
      const g = c.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.06);
      g.gain.setValueAtTime(peak, t + d * 0.6); g.gain.linearRampToValueAtTime(0, t + d);
      nz.connect(bp); bp.connect(am); nz.connect(low); low.connect(lowG); lowG.connect(am); am.connect(g); g.connect(dest);
      nz.start(t); nz.stop(t + d + 0.05); l.start(t); l.stop(t + d + 0.05);
    }
    // an enamel mug hitting tiles: a few inharmonic partials (1.2–3.5 kHz) with a fast decay and a click, then a
    // smaller clink ~120 ms later (it bounces)
    function clinkAt(c, t, dest = master) {
      const base = r(1200, 1260);
      const ding = (tt, a, f0) => {
        const out = c.createGain(); out.gain.value = 1; out.connect(dest);
        const parts = [[1, 1, 0.18], [1.47, 0.6, 0.12], [2.09, 0.45, 0.09], [2.76, 0.3, 0.06]];
        for (const [ratio, w, dk] of parts) {
          const o = c.createOscillator(), og = c.createGain(), dec = dk * r(0.8, 1.2);
          o.type = 'sine'; o.frequency.value = Math.min(3500, f0 * ratio * r(0.98, 1.02));
          ping(og.gain, tt, a * w / 2.35, 0.002, dec);
          o.connect(og); og.connect(out); o.start(tt); o.stop(tt + dec + 0.03);
        }
        const nz = noise(c), hp = c.createBiquadFilter(), ng = c.createGain();
        hp.type = 'highpass'; hp.frequency.value = 3000;
        ping(ng.gain, tt, a * 0.4, 0.001, 0.008);
        nz.connect(hp); hp.connect(ng); ng.connect(out); nz.start(tt); nz.stop(tt + 0.02);
      };
      const a = r(0.18, 0.24);
      ding(t, a, base);
      ding(t + r(0.1, 0.14), a * r(0.4, 0.55), base * r(0.97, 1.03));
    }
    const FX_AT = { sneeze: sneezeAt, splash: splashAt, shake: shakeAt, clink: clinkAt };
    const FX = Object.keys(FX_AT).concat(Object.keys(FX_SYNTH));
    const fxLive = new Set();                                 // the computed effects still playing: { s, g }
    // fx(name, o): one effect; returns the name, or null when unknown or silent (off, before a gesture, hidden)
    function fx(name, o = {}) {
      if (!FX.includes(name)) return null;
      const c = ready(); if (!c) return null;
      const t = c.currentTime + 0.02;
      if (FX_AT[name]) { FX_AT[name](c, t); return name; }
      const R = rateOf(c), g = c.createGain(), s = playBuf(c, synthFx(name, R, Math.random, o), R, t, g), live = { s, g };
      g.connect(master); fxLive.add(live); s.onended = () => fxLive.delete(live);
      return name;
    }
    // a scene cut short: scratching or a gallop must not play on without her
    function fxStop() {
      cutLive(fxLive);
    }

    // ramps a param from wherever its automation is at t (also in the middle of a ramp: no click) to val in dur s
    function rampTo(g, t, val, dur) {
      if (typeof g.cancelAndHoldAtTime === 'function') g.cancelAndHoldAtTime(t);
      else { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); }
      g.linearRampToValueAtTime(val, t + dur);
    }
    /* Purring: one controller per voice; build(c, x, dest, offset, pulse, kind, fade) → { kind, level(x, pulse), stop(t?, fade?, on?) } */
    const purrKind = (o, was) => (o && typeof o.kind === 'string' && Object.prototype.hasOwnProperty.call(PURR, o.kind) ? o.kind : was || (o && o.pulse > 0 ? 'happy' : 'content'));
    // kinds: the purr has kinds and its loops are computed (Koxa)
    function purrer(build, way, kinds = false) {
      let nodes = null, want = '';
      function purr(onOff, intensity = 0.6, o = {}) {
        const x = clamp(Number(intensity) || 0, 0, 1), pulse = o && o.pulse > 0 ? clamp(+o.pulse, 0.2, 5) : 0;
        if (!onOff) { if (!nodes) return; const n = nodes; nodes = null; try { n.stop(); } catch (e) {} return; }
        if (nodes) {                                             // already purring: the intensity, the swell, another kind
          nodes.level(x, pulse);
          const was = want;
          if (kinds) { want = purrKind(o, want); if (want !== was) turn(want); }
          return;
        }
        const c = ready(); if (!c) return;
        if (!kinds) { nodes = build(c, x, way(c)); return; }
        want = purrKind(o);
        const near = purrHas(want) || purrs[0];
        nodes = near ? build(c, x, way(c), undefined, pulse, near.kind) : waiting(x, pulse);
        if (near) startInCall(c);
        if (nodes.kind !== want) turn(want);
      }
      function startInCall(c) { if (voiceEnd > c.currentTime) duckPurr(c.currentTime, true); }
      // nothing is ready yet: she purrs a moment later, the page does not wait for it
      function waiting(x, pulse) {
        return { kind: '', now: () => ({ x, pulse, breaths: null }), level(v, p) { x = v; pulse = p; }, stop() {} };
      }
      // one purr melts into another at the same point of the breath, as soon as the other is ready
      function turn(kind) {
        const from = nodes, go = b => {
          if (b && !purrHas(kind)) purrKeep(b);
          if (nodes !== from || want !== kind || from.kind === kind) return;
          const s = from.now(), q = purrHas(kind);
          from.stop(undefined, 0.7, true);
          nodes = build(ctx, s.x, way(ctx), s.breaths ? sameBreath(s, q) : undefined, s.pulse, kind, s.breaths ? 0.7 : 0.35);
          if (!s.breaths) startInCall(ctx);
        };
        if (purrHas(kind)) go(); else purrSoon(ctx, kind, go, !from.kind);
      }
      return { purr, on: () => !!nodes, kind: () => (nodes && nodes.kind) || '', breath: () => (nodes && nodes.kind ? breathOf(nodes.now()) : null) };
    }
    // where in the loop b the breath is as far as in the purr s = { breaths, at } (in stays in, out stays out)
    const breathOf = s => { const i = s.breaths.reduce((k, q, j) => (q.t0 <= s.at ? j : k), 0), q = s.breaths[i]; return { i, inn: q.inn, u: clamp((s.at - q.t0) / q.d, 0, 1) }; };
    function sameBreath(s, b) {
      const { i, inn, u } = breathOf(s);
      const L = b.breaths.filter(z => z.inn === inn), z = L[Math.floor(i / 2) % L.length];
      return z.t0 + u * z.d;
    }
    // Koxa's purr: the loop of synthPurr; the intensity sets the loudness; pulse > 0 (s): the whole purr swells and sinks once per pulse (she kneads to it)
    function koxaPurr(c, x, dest, offset, pulse = 0, kind = 'content', fade = 0.35) {
      const buf = c === ctx ? purrKeep(purrHas(kind)) : purrPack(c, kind, synthPurr(Math.random, kind));   // offline: a new one
      const t0 = c.currentTime, out = c.createGain(), at = offset != null ? offset : Math.random() * buf.seconds;
      out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(1, t0 + fade);
      const swell = c.createGain(); out.connect(swell); swell.connect(dest);
      let lfo = null, depth = null, now = 0, lvl = x;
      function setPulse(p) {
        if (p === now) return;
        const t = c.currentTime;
        if (!lfo) { lfo = c.createOscillator(); depth = c.createGain(); depth.gain.value = 0; lfo.connect(depth); depth.connect(swell.gain); lfo.frequency.value = 1 / p; lfo.start(t); }
        else if (p) lfo.frequency.setValueAtTime(1 / p, t);
        rampTo(depth.gain, t, p ? 0.32 : 0, 0.3); rampTo(swell.gain, t, p ? 0.68 : 1, 0.3);   // between 0.36 and 1
        now = p;
      }
      const src = c.createBufferSource(), g = c.createGain(), gain = v => 0.45 + 0.55 * v;
      src.buffer = buf.loop; src.loop = true; g.gain.value = gain(x); src.connect(g); g.connect(out); src.start(t0, at);
      setPulse(pulse);
      return {
        kind, now: () => ({ x: lvl, pulse: now, breaths: buf.breaths, at: (at + c.currentTime - t0) % buf.seconds }),
        level(v, p = 0) {
          setPulse(p); lvl = v;
          rampTo(g.gain, c.currentTime, gain(v), 0.4);
        },
        stop(t = c.currentTime, f = 0.3, on = false) {
          rampTo(out.gain, t, 0, f);
          src.stop(t + f + 0.05); if (lfo) lfo.stop(t + f + 0.05);
          // the next purr gets new breaths when these have been heard for a while (never when she purrs on in another kind)
          if (c === ctx && !on && t - buf.born > 45 && purrs.includes(buf)) purrSoon(c, kind, b => { const i = purrs.indexOf(buf); if (i >= 0) purrs[i] = b; });
        },
      };
    }
    // the older purr (neighbour cats): a low buzz at ~25 Hz with its harmonics plus a chopped noise layer, breathing
    // in (quieter, slower) and out (louder) about every 2.5 s
    function oldPurr(c, x, dest) {
      const lvlOf = v => 0.25 + 0.75 * v;
      const t0 = c.currentTime;
      const buzz = c.createOscillator(); buzz.type = 'sawtooth'; buzz.frequency.value = 25;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.7;
      const gA = c.createGain(); gA.gain.value = 0.55;
      buzz.connect(lp); lp.connect(gA);
      const nz = noise(c), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 350; bp.Q.value = 0.7;
      const am = c.createGain(); am.gain.value = 0.5;
      const chop = c.createOscillator(); chop.frequency.value = 25;
      const depth = c.createGain(); depth.gain.value = 0.45;
      chop.connect(depth); depth.connect(am.gain);
      const gB = c.createGain(); gB.gain.value = 0.9;
      nz.connect(bp); bp.connect(am); am.connect(gB);
      const breath = c.createGain(); breath.gain.value = 0;
      gA.connect(breath); gB.connect(breath);
      const out = c.createGain();
      out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(lvlOf(x), t0 + 0.4);
      breath.connect(out); out.connect(dest);
      const src = [buzz, nz, chop];
      for (const s of src) s.start(t0);
      let dead = false, timer = 0;
      // one breath at a time, scheduled a little ahead
      (function cycle(t) {
        if (dead) return;
        const tin = r(0.9, 1.2), tout = r(1.1, 1.5), gap1 = 0.1, gap2 = r(0.12, 0.25);
        const b = breath.gain, f = [buzz.frequency, chop.frequency];
        b.setValueAtTime(0.05, t);
        b.linearRampToValueAtTime(0.55, t + 0.25); b.setValueAtTime(0.55, t + tin - 0.2); b.linearRampToValueAtTime(0.05, t + tin);
        const to = t + tin + gap1;
        b.linearRampToValueAtTime(1, to + 0.2); b.setValueAtTime(1, to + tout - 0.25); b.linearRampToValueAtTime(0.05, to + tout);
        for (const p of f) { p.setValueAtTime(r(21, 23), t); p.setValueAtTime(r(25, 28), to); }
        const next = to + tout + gap2;
        timer = setTimeout(() => cycle(next), Math.max(0, (next - c.currentTime - 0.3) * 1000));
      })(t0 + 0.05);
      return {
        level(v) { rampTo(out.gain, c.currentTime, lvlOf(v), 0.4); },
        stop(t = c.currentTime) {
          dead = true; clearTimeout(timer);
          rampTo(out.gain, t, 0, 0.3);
          for (const s of src) s.stop(t + 0.35);
        },
      };
    }
    const koxaP = purrer(koxaPurr, purrBus, true), otherP = purrer(oldPurr, () => master);
    // purr(on, intensity 0…1, { kind, pulse }): Koxa's purr; purr(true, x, o) while purring changes the intensity and the
    // swell, and with o.kind also the kind (a cross-fade)
    const purr = koxaP.purr;

    // say(kind, { gain }): one sound of that variant in Koxa's voice, randomized every time; returns the kind (or null when
    // silent); gain: quieter here (1)
    function say(kind, o = {}) {
      if (!KINDS.includes(kind)) kind = 'meow';
      lastSaid = kind; if (CALL[kind]) lastCall = kind;
      if (kind === 'purr') {                                  // a short purr
        if (!koxaP.on() && ready()) { purr(true, o.intensity, { kind: o.kind }); setTimeout(() => purr(false), (o.seconds || 2.5) * 1000); }
        return koxaP.on() ? kind : null;
      }
      const c = ready(); if (!c) return null;
      const t = c.currentTime + 0.02;
      if (kind === 'nom') { nomAt(c, t); voiced(t, 0.9); }
      else callAt(c, kind, t, o && o.gain > 0 ? Math.min(1, +o.gain) : 1);
      return kind;
    }
    // meow(mood): a variant that fits the mood ('happy'|'calm'|'grumpy'|'sad'|'want'|'offended'), never the call
    // she made last (by meow or by say); returns the variant chosen
    function meow(mood) {
      const kind = pickKind(mood, lastCall, Math.random, KOXA_MOODS);
      say(kind);
      return kind;
    }
    // the neighbour cats' voice (the older synthesis): other.meow(mood or kind, { pitch }), other.say(kind, { pitch,
    // intensity, seconds }), other.purr(on, intensity), other.purring(), other.render(kind, rate, o)
    const other = {
      say(kind, o = {}) {
        if (!KINDS.includes(kind)) kind = 'meow';
        if (kind === 'purr') {
          if (!otherP.on() && ready()) { otherP.purr(true, o.intensity); setTimeout(() => otherP.purr(false), (o.seconds || 2.5) * 1000); }
          return otherP.on() ? kind : null;
        }
        const c = ready(); if (!c) return null;
        const t = c.currentTime + 0.02;
        if (kind === 'hiss') hissAt(c, t);
        else if (kind === 'nom') nomAt(c, t);
        else { const p = voiceParams(kind); if (o.pitch > 0) p.f0 *= clamp(o.pitch, 0.5, 2); voice(c, p, t); voiced(t, p.d); }
        return kind;
      },
      meow(moodOrKind, o = {}) {
        const kind = KINDS.includes(moodOrKind) ? moodOrKind : pickKind(moodOrKind, otherLast);
        otherLast = kind;
        other.say(kind, o);
        return kind;
      },
      purr: otherP.purr,
      purring: () => otherP.on(),
      render: (kind, rate, o = {}) => render(kind, rate, Object.assign({}, o, { voice: 'other' })),
    };

    // tests and tuning: renders one sound offline through the same master and limiter →
    // Promise({ data: Float32Array, rate, params }). kind: a KINDS name or an fx name; o.voice 'other' = the older
    // voice; o.intensity, o.pulse and o.purr (the kind) for 'purr' (4 s); o.raw = without the master and limiter; o goes to a computed effect
    function render(kind, rate = 22050, o = {}) {
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OAC) return Promise.reject(new Error('no OfflineAudioContext'));
      const old = o.voice === 'other';
      const own = synthFx(kind, rate, Math.random, o);
      let p = null, secs = 1.5;
      if (kind === 'purr') secs = 4.5;
      else if (own) secs = own.length / rate + 0.3;
      else if (!FX.includes(kind) && kind !== 'hiss' && kind !== 'nom') { p = old ? voiceParams(kind) : callParams(kind); secs = p.d + 1.3; }
      const oc = new OAC(1, Math.ceil(rate * secs), rate), dest = o.raw ? oc.destination : chain(oc);
      if (own) playBuf(oc, own, rate, 0.01, dest);
      else if (FX.includes(kind)) FX_AT[kind](oc, 0.01, dest);
      else if (kind === 'nom') nomAt(oc, 0.01, dest);
      else if (kind === 'hiss') { if (old) hissAt(oc, 0.01, dest); else playBuf(oc, synthHiss(rate), rate, 0.01, dest); }
      else if (kind === 'purr') {
        const x = o.intensity != null ? clamp(+o.intensity || 0, 0, 1) : 0.6;
        const nd = old ? oldPurr(oc, x, dest) : koxaPurr(oc, x, purrBus(oc), 0, o.pulse > 0 ? clamp(+o.pulse, 0.2, 5) : 0, purrKind({ kind: o.purr, pulse: o.pulse }));
        nd.stop(4.0);
      } else if (old) voice(oc, p, 0.01, dest);
      else playBuf(oc, synthCall(p, rate), rate, 0.01, dest);
      return oc.startRendering().then(b => ({ data: b.getChannelData(0), rate, params: p }));
    }
    const nom = () => say('nom'), hiss = () => say('hiss'), chirp = () => say('chirp');
    // stops both purrs and the computed effects (sound off, the page hidden)
    function hush() { cutLive(callsLive); voiceEnd = 0; koxaP.purr(false); otherP.purr(false); fxStop(); }
    function setEnabled(b) { enabled = !!b; if (!enabled) hush(); }
    function unlock() { if (enabled) ready(); }
    return { meow, say, purr, nom, hiss, chirp, fx, fxStop, FX, setEnabled, unlock, render, KINDS, PURRS: Object.keys(PURR), other, hush,
      enabled: () => enabled, purring: () => koxaP.on(), purrKind: koxaP.kind, purrBreath: koxaP.breath, last: () => lastSaid, lastCall: () => lastCall };
  })();

  /* ---------- Microphone (loudness only) ---------- */
  const mic = (() => {
    let state = 'off', stream = null, src = null, an = null, buf = null, timer = 0, maxT = 0, token = 0, bound = false;
    let over = 0, quietUntil = 0, lastT = 0, cb = {};
    const api = { threshold: T.MIC_CALL_LEVEL };
    const set = s => { if (s !== state) { state = s; if (cb.state) cb.state(s); } };
    function release() {
      clearInterval(timer); clearTimeout(maxT); timer = maxT = 0;
      if (stream) for (const tr of stream.getTracks()) { try { tr.stop(); } catch (e) {} }
      try { if (src) src.disconnect(); } catch (e) {}
      stream = src = an = null;
    }
    function poll() {
      if (!an) return;
      an.getFloatTimeDomainData(buf);
      let s = 0;
      for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
      const rms = Math.sqrt(s / buf.length), db = 20 * Math.log10(rms + 1e-9);
      const lv = clamp((db - T.MIC_FLOOR_DB) / -T.MIC_FLOOR_DB, 0, 1);
      const t = performance.now(), dt = lastT ? t - lastT : T.MIC_POLL_MS;
      lastT = t;
      if (cb.level) cb.level(lv);
      if (lv >= api.threshold) {
        over += dt;
        if (over >= T.MIC_CALL_MS && t >= quietUntil) { over = 0; quietUntil = t + T.MIC_COOLDOWN_MS; if (cb.call) cb.call(); }
      } else over = 0;
    }
    function bind() {
      if (bound) return;
      bound = true;
      const hide = () => { if (state === 'ok' || state === 'ask') api.stop(); };
      document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
      addEventListener('pagehide', hide);
    }
    api.start = (onLevel, onCall, onState, o = {}) => {
      release();
      const my = ++token;
      cb = { level: onLevel, call: onCall, state: onState };
      bind();
      const md = navigator.mediaDevices;
      if (!md || typeof md.getUserMedia !== 'function') { state = ''; set('none'); return; }
      state = ''; set('ask');
      let p;
      try { p = md.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
      catch (e) { set('none'); return; }
      p.then(s => {
        if (my !== token) { for (const tr of s.getTracks()) tr.stop(); return; } // stopped meanwhile
        stream = s;
        const c = getCtx();
        if (!c) { release(); set('none'); return; }
        src = c.createMediaStreamSource(s);
        an = c.createAnalyser(); an.fftSize = 1024;
        buf = new Float32Array(an.fftSize);
        src.connect(an);                                      // never to the speakers: nothing is played back
        over = 0; lastT = 0;
        timer = setInterval(poll, T.MIC_POLL_MS);
        if (o.maxMs > 0) maxT = setTimeout(() => { if (my === token) api.stop(); }, o.maxMs);
        set('ok');
      }).catch(e => {
        if (my !== token) return;
        release();
        set(e && /NotAllowed|Security|PermissionDenied/.test(e.name) ? 'denied' : 'none');
      });
    };
    api.stop = () => {
      token++;
      release();
      set('off');
    };
    api.state = () => state;
    return api;
  })();

  /* ---------- Vibration ---------- */
  let vib = true;
  function vibrate(pattern = 12) {
    // Chrome refuses vibration (with a console error) before the first real tap
    if (!vib || !navigator.vibrate || !activated()) return false;
    const p = typeof pattern === 'string' ? BUZZ[pattern] : pattern;
    if (p == null) return false;
    try { return navigator.vibrate(p); } catch (e) { return false; }
  }
  const setVibrate = b => { vib = !!b; };

  return { attach, tilt, mic, sound, vibrate, setVibrate, BUZZ, T,
    classifyStroke, reversals, isScratch, flickVelocity, follow, stepToy, strokeStepFor, holdMoved, majorityRegion, isRub, isCircle, isDoubleSwipe, classifyCue,
    rhythm, voiceParams, pickKind, KOXA_MOODS, VOWEL, VARIANT, callParams, synthCall, synthPurr, synthHiss, synthFx, CALL, CAT_VOWEL, PURR };
}
