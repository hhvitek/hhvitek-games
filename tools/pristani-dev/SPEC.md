# Přistání — design (game id `pristani`)

The user's wish (2026-11-13): a rocket booster lands on a pad. Gravity pulls it down, the engine slows it, the player
steers left/right. Fiery engine, beautiful graphics, sea around the pad (a miss = splash and sinking), desert (a miss =
explosion). It must stay interesting and habit-forming although it is "always the same thing". 2D or 3D was left to us.
The user liked the video "First Stage Landing Simulator" (an old mobile game: separation, recovery burns, legs, land pad or
drone ship). We make an **original** game in the genre: no real company names, logos or liveries.

Research summary (agent report, 2026-11-13): what keeps landers replayable is a short attempt (< 45 s) with an instant
retry, a score from the touchdown quality with 1–3 stars, levels that each add **one** new variable, a daily challenge
from the date seed, a ghost of your own best run, and the "hoverslam" (light the engine as late as possible) as the
mastery hook. Touch buttons beat phone tilt for precision; rotation must be rate-limited and auto-levelling, never
inverted. Canvas 2D side view with pseudo-3D shading is the right choice (no libraries, readable on a phone).

## 1. Look and feel (the most important part for the user)

Canvas 2D, side view, portrait, with depth by parallax and shading:
- **Rocket**: a slim booster (about 1 : 10), off-white body with a cylinder gradient (light from one side), a dark
  interstage at the top with 4 small grid fins, 4 landing legs folded along the body that swing out (animated,
  about 0.8 s) when the altitude drops below a mission-defined height; a nozzle with a hot glow after burning; the body
  gets visibly **sootier** with each second of burning (a soot gradient from the bottom). Original colours: one thin
  orange band, a small "VH-1" style serial, no real-world logos.
- **Engine flame** (additive blending `lighter`): 3 nested teardrop shapes (outer orange-red, middle yellow, white-blue
  core), length ∝ throttle with per-frame flicker, 3–5 **mach diamonds** in the core, a big pre-rendered glow sprite at
  the nozzle, the plume **widens with altitude** (thin air high up), it bends with the rocket's tilt; ignition flash and
  a short spool-up (≈ 0.25 s), a puff of smoke at shutdown.
- **Smoke and dust**: pooled particles (cap ≈ 300; halve spawning when frames run long). Grey smoke trail high up,
  near the ground radial sheets of dust (desert), white spray/steam (sea), ballistic dust with no smoke (Moon).
  A pool of light on the ground under the flame that grows as the rocket comes down.
- **High speed**: a re-entry glow on the bottom when falling fast, a white vapour cone around the rocket near the speed
  of sound, a soft "boom" (sound + ring) when it drops below it.
- **Scene**: sky gradient per mission (day, sunset, night with stars and moon, black Moon sky with Earth, butterscotch
  Mars sky), 3 parallax layers (far mountains/dunes or horizon, clouds, near details), a **cloud deck** the rocket falls
  through on some missions, rain and lightning in the storm mission. All static layers pre-rendered to offscreen
  canvases and redrawn only on resize.
- **Desert land pad**: concrete circle with a target ring and a cross, edge lights; around it sand, rocks, a few
  cacti/antennas far away. **Touchdown outside the pad = explosion.**
- **Sea barge**: a flat deck with yellow edge stripes, a target circle, lights at the corners, riding the waves
  (heave and pitch from the same wave function as the water). Water is a **row of springs** (dynamic 2D water) with an
  ambient swell, so a splash makes real ripples. **Missing the barge = splash**: crown, droplets, ripples, the rocket
  tips, slides under a translucent water layer drawn over it, bubbles rise and shrink, a hiss of steam.
- **Explosion**: a 60–100 ms freeze, a white flash, a fireball of additive particles (yellow → orange → dark smoke),
  a shockwave ring, 10–20 rotating debris pieces that bounce once, a scorch mark left on the ground, screen shake
  (trauma², decaying), a lingering smoke column.
- **Successful landing**: the engine cuts off, the legs compress a little (suspension), a steam puff, the pad lights turn
  green, a short slow motion (time scale ≈ 0.3 for 0.6 s) and a satisfying thud, then the result card.
- **Camera**: follows the rocket smoothly, **zooms out high up and in near the ground** (about 0.45 → 1.15), a gentle
  shake proportional to throttle; an arrow at the screen edge points to the pad when it is out of view.
- **Sound** (WebAudio, no files; started at the first tap, setting "Zvuk", on): engine roar = looped brown noise →
  lowpass (cutoff rises with throttle) → gain ∝ throttle, plus a quieter crackle band; wind noise ∝ speed; explosion,
  splash with bubble blips, touchdown thud, sonic boom, a soft beep when the legs deploy. Vibration (setting
  "Vibrace", on) for touchdown and crash.
- Performance: devicePixelRatio capped at 2, no `shadowBlur`, sprites pre-rendered, fixed-step physics (120 Hz)
  with an accumulator inside `requestAnimationFrame`, 60 fps on a Xiaomi 13T in Chrome. Adaptive quality (`Q`):
  frames averaging over 20 ms for a second lower the canvas pixel ratio 2 → 1.5 → 1.25 and cut particle spawning;
  it goes back up only after 12 s × (number of drops) of fast frames (no flapping); a fast device stays at 2.

## 2. Controls

Settings section "Ovládání" first. Never inverted: left means the nose (and the rocket) goes left.
- **"Dva palce"** (default, `ctl: 'thumbs'`): the lower part of the screen is split in two halves (subtle
  translucent zones with ◀ / ▶ and a flame mark). Hold the left half = the nose tilts left **and** the engine burns;
  hold the right half = tilt right and burn; hold both = burn straight while the nose returns upright; hold nothing =
  engine off. Multi-touch with pointer events, every pointer tracked.
- **"Tlačítka"** (`ctl: 'buttons'`): ◀ and ▶ on the left (tilt only), a big flame button on the right (burn).
  Lets an expert tilt without burning.
- **"Náklon telefonu"** (`ctl: 'tilt'`): tilting the phone steers (gamma, dead zone ≈ 3°, smoothing, ±25° of phone =
  full tilt), holding anywhere on the scene burns. Copy the permission handling from `games/kulicka/`; when the sensor
  is unavailable it says so and falls back to Dva palce.
- Rotation is rate-limited (≈ 70 °/s), damped, limited to ±40°, and **auto-levels** (≈ 25 °/s) with no tilt input.
- Throttle is on/off with a spool-up of ≈ 0.25 s (it feels heavy). A held engine is capped by the **landing
  governor** (section 11): it never lifts the rocket and never brakes it below a gentle descent, so the player brakes
  in time and then just holds the engine; no pulsing near the ground.

## 3. Rules of a flight

- A flight starts high (mission-defined) with downward and sideways speed, engine off. It lasts 10–35 s (shortened on the user's wish 2026-11-14: the autopilot that
  goes for points lands most missions in 14–19 s, Z výšky and Kráter in about 27 s).
- Limited **fuel** (a bar). Some missions limit **ignitions** ("Zážehy: 3"): every new burn after the engine was off
  for more than 0.3 s uses one; with none left the engine will not light (a click and a toast-like flash on the HUD).
  From chapter 5 the engine's thrust is well above the weight (1.9 g, ≈ 2.4 g nearly empty) and the tank is small:
  a burn held from the start runs out of fuel (tested), so it must be lit late and then held (one ignition each time
  it is let go for more than 0.3 s). Chapter 6 keeps the ordinary Earth engine (1.3 × 9.81 m/s²): on the Moon that is
  ≈ 7.9 local g, on Mars ≈ 3.4; the governor tames it (before 2026-11-14 it threw the rocket back up), so the light
  worlds are about steering: no air means sideways speed never damps.
- Legs deploy by themselves below the mission's leg height (≈ 120 m game altitude); touchdown without legs = crash.
- **Touchdown succeeds** when: vertical speed ≤ 4 m/s, horizontal speed (relative to the pad) ≤ 2 m/s, tilt ≤ 8°
  (relative to the deck on the barge), legs deployed and both feet on the pad. Otherwise:
  - too fast / no legs → explosion on the pad (or splash if the barge was missed),
  - too tilted (up to 25°) → the rocket tips over (animated) and explodes,
  - a foot off the pad → it tips over the edge: explosion (land) / into the sea (barge),
  - anywhere off the pad → explosion (land, Moon, Mars) / splash and sinking (sea),
  - fuel runs out → it just falls (the HUD says so),
  - leaving the scene sideways far away → "Raketa uletěla mimo oblast" (failure).
- The fail card says exactly why with the numbers ("Dosednutí 7,4 m/s, nejvýš 4 m/s").
- **Score** (only for a successful landing, 0–1000; re-weighted 2026-11-14, the game is about hitting the pad):
  precision 0–500 (the distance of the rocket's axis from the pad centre against the room the feet leave, halfWidth −
  8.5 m: 500 on the centre, 0 with a foot on the edge), fuel saved 0–250, uprightness 0–150, softness 0–100 (every held
  landing is soft now). **Stars**: landed ★, ≥ 600 ★★, ≥ 850 ★★★ (tune so that 3 stars are hard but reachable: the
  Node autopilot tuned for score should reach about 900).
- **Wind**: a steady speed plus gusts (smooth noise from the seed) and optionally shear (different wind high and low);
  it pushes the rocket sideways (drag ∝ relative speed). A wind sock/arrow with the speed in the HUD.
- **Waves**: deck heave and pitch from a sum of two sines (predictable), drift = the barge moves sideways slowly.
- All randomness (gusts, daily mission) comes from a seed; the physics is a pure fixed-step function of
  (mission, seed, inputs), so the same inputs give the same flight.

## 4. Progression

**24 missions in 6 chapters**, each adds one thing; mission N+1 unlocks when N is landed (at least ★). The chapters:
1. **Poušť** (land pad, day): První přistání (low, straight above, slow) · Posun do strany (sideways speed) ·
   Z výšky (fast fall, sonic boom, cloud layer) · Úzká plošina. The pads narrow from chapter to chapter
   (section 9, Difficulty).
2. **Moře** (barge): Loď na moři (calm) · Vlny (heave + pitch) · Unášená loď (drift) · Vlny a drift.
3. **Vítr**: Stálý vítr · Poryvy · Střih větru (direction flips with altitude) · Vítr nad mořem.
4. **Noc a mraky**: Západ slunce · Noc (only the pad lights, the rocket's lights and the flame's light) ·
   Mlha (low cloud deck, pad visible late) · Bouře na moři (night, rain, lightning, waves, gusts).
5. **Zážehy** (few ignitions, a small tank: light the strong engine late, then hold it): 3 zážehy · 2 zážehy ·
   Jediný zážeh (land) · Jediný zážeh na lodi.
6. **Jiné světy** (light gravity, no or thin air: sideways speed never damps, steering onto the pad is the skill;
   limited ignitions):
   Měsíc (1.62 m/s², no air: no drag, no smoke, ballistic dust, black sky with Earth; 3 ignitions) ·
   Kráter (pad in a crater between rims; 2) · Mars (3.71 m/s², thin air, red sky; 2) · Prachová bouře (Mars, gusts, dust
   haze; 2).

Besides the missions: **"Výzva dne"**: a mission generated from the date (same for everybody that day), with its own
best score and a **streak** of days in a row with a landing (a missed day resets it, nothing worse).

**Ghost**: the best successful flight of each mission (sampled at 10 Hz: x, y, angle, throttle, rounded) is drawn as a
faint translucent rocket during the next attempt (setting "Ukazovat nejlepší let", on).

**Aid** (setting "Ukazovat místo dopadu", on): a small marker on the ground where the rocket would hit with the engine
off, coloured green where both feet fit on the pad (|x − pad| ≤ halfWidth − footX), red elsewhere. It makes landing easier, so the best score is kept per mission and
per aid (`bests[missionId + (aid ? '+a' : '')]`); stars count either way.

## 5. Screens and layout (portrait, 393×760–873)

- Top bar (game theme): home (hidden without `?menu`), **"Mise"** button in place of "Nová hra" (opens the mission
  list; like Kočka's Deníček this game has no "Nová hra": a flight is short and "Znovu" restarts it at once, no
  confirmation), `<h1>Přistání</h1>`, "?" and settings.
- Below it a HUD row: mission name, Výška (m), Rychlost ↓ and ↔ (m/s, green / red as described in section 9),
  Palivo (bar), Zážehy (when limited), wind arrow with m/s. Compact, readable, no overlap at 360 px.
- The scene canvas fills the rest down to the bottom safe area; the control zones lie over its lower part.
- **Briefing** (before each flight, small card over the scene, not a paper screen): mission name, one sentence of
  what is new, conditions, the best stars; big "Start" (a tap anywhere also starts; that finger, and one put down in the first 0.5 s, burn only after 0.35 s of holding, two thumbs together, so a tap or a double tap never burns).
- **Result card** (over the scene after the outcome animation): "Přistáno!" with stars and the 4 score lines and the
  points, "Nový rekord" when it is; or the failure reason. Buttons "Znovu" (primary on failure) and "Další mise"
  (primary on success), "Mise".
- **Mission list** (paper screen `#screenMissions`, closed by Back): the 6 chapters with their missions as tiles
  (number, name, stars, locked ones dimmed with a lock), "Výzva dne" on top with today's best and the streak.
- Pause: the physics stops while any screen/dialog is open or the page is hidden; coming back shows a short
  "Pokračuj" card (a tap continues). A small pause button in the HUD row too.
- Settings (paper): Ovládání (3 choices), Ukazovat místo dopadu, Ukazovat nejlepší let, Zvuk, Vibrace, Vzhled
  (themes for the top bar/HUD/cards: "Noc" default dark blue-grey, "Papír" with the launcher's colours (required),
  "Ocel"), "Smazat postup" (asks). Help explains the controls, the touchdown limits, the score, stars, the chapters.

## 6. Contract and storage

- `games.pristani.state` = `{ v: 1, settings, stars: {missionId: 0–3}, bests: {key: score}, ghosts: {missionId: […]},
  daily: { date, best, streak, lastLanded }, last: missionId }`. Everything validated on load (whitelist of settings,
  numbers clamped, ghosts checked, bad data dropped, never a crash).
- A flight in progress is **not** saved (it is short); `games.pristani.inProgress` is always removed. A reload returns
  to the briefing of the last mission.
- All the usual contract parts from the template: error log first script, Back button, visible height, rotate notice,
  persist(), the test hook `window.Pristani = { get state(), … }` with helpers for the screenshot pass.

## 7. Code structure

One file `games/pristani/index.html`. The physics, missions, scoring, wind/wave functions and the autopilot live in one
pure block between `/* ---------- Engine ---------- */` and `/* ---------- Engine end ---------- */` (no DOM), tested
in Node by `tools/pristani-test.js` (rules, every failure mode, determinism, scoring, and an autopilot that must land
**every** mission with a margin, plus one that aims for score to calibrate the stars).

## 8. Engine API

`const E = PristaniEngine();` (the function is global in the page; `tools/pristani-test.js` runs the same block in Node).
Everything is pure and deterministic: the same mission, seed and inputs give the same flight. Units: metres, seconds,
m/s. World coordinates: x to the right, y up, **y = 0 is the mean ground / pad top on land and the mean sea level at
sea**. Angles inside a flight are **radians, positive = nose to the right** (clockwise on screen); missions give degrees.

### Constants
- `E.DT` = 1/120 s: always step with it (accumulator in `requestAnimationFrame`).
- `E.ROCKET` = `{ height: 40, radius: 1.85, hingeY: 3, footX: 8.5, footY: -2, com: 14, legTime: 0.8, legLen, legAngle }`:
  the rocket's base point (`f.x, f.y`) is the bottom of the engine on the axis; the body goes up 40 m; legs hinge on the
  body 3 m up and their feet end at (±8.5, −2) when deployed. `E.footBody(p, side)` gives a foot in body coordinates
  for leg progress `p` (0 folded along the body, 1 out) and `side` −1 / 1; `E.toWorld(x, y, a, bx, by)` turns body
  coordinates into world ones; `E.feet(f)` = both feet in the world now.
- `E.LIMITS` = `{ vDown: 4, vSide: 2, tilt: 8, tipMax: 25 }` (the touchdown limits for the help and the HUD colours).
- `E.CTRL` (turn 70 °/s, levelling 25 °/s, ±40°, spool-up 0.25 s, spool-down 0.1 s, relight grace 0.3 s),
  `E.GOV` = `{ on, base: 1.2, slope: 0.3, top: 45, k: 1.5 }` (the landing governor, section 11), `E.AIR`,
  `E.DECK` (`height` 2.5 m of the deck top above the water, `drift` period 90 s), `E.PLANETS`, `E.STARS` = [600, 850].

### Missions
- `E.CHAPTERS` = `[{ id: 1..6 }]`; the engine holds no text: the names and descriptions are messages `pristani.ch.<id>.name|what` and `pristani.m.<mission id>.name|what` in `games/pristani/texts.js`.
- `E.MISSIONS` = 24 objects (ids `m01`…`m24`, in order; chapter `c` holds `m(4c−3)`…`m(4c)`):
  `{ id, chapter, num (1–4), desc (the daily challenge's kind code only), world: 'earth'|'moon'|'mars',
  g (m/s²), air (density factor, 0 = none), sound (m/s, 0 = none), twr (thrust/weight with a full tank; rises 30 % as it
  empties), fuel (seconds of full thrust), ignitions (null = unlimited, else 1–3), wind { steady, gusts, shear: null |
  { alt, high } } (m/s, + = to the right; above `shear.alt` the wind blends to `shear.high`), surface: 'land'|'sea'|
  'moon'|'mars', pad { kind: 'pad'|'barge', x, halfWidth, waves: null | { heave (m), pitch (°), period (s) }, drift
  (m, signed amplitude of a 90 s sideways sway) }, start { x (from the pad centre), alt (base above the pad), vx, vy,
  angle }, legAlt (m), area (half-width of the allowed area, m), crater: null | { floor, rim, out, h } (use
  `E.ground`), scene { sky: 'day'|'sunset'|'night'|'storm'|'fog'|'moon'|'mars'|'dust', clouds: null | { base, top },
  fog: null | { base, top }, rain, lightning, haze 0–1, terrain: 'desert'|'sea'|'moon'|'crater'|'mars' }, seed, par }`.
  **Start a mission's flight with `mission.seed`** (fixed gusts and waves every attempt, so ghosts and bests are fair).
- `E.dailyMission('YYYY-MM-DD')` → a mission like the above with `id: 'daily-YYYY-MM-DD'`, `chapter: 0`,
  `desc: 'calm'|'moon'|'mars'|'sea'|'seaDrift'|'desert'` (the page turns it into a text), its own `seed` and `par`. It is checked by flying it with the autopilot (10–35 s), so it is
  always landable; it takes about 60 ms, so build it once per day, not every frame.

### Flight
- `const f = E.createFlight(mission, mission.seed)`, then every fixed step `E.step(f, input, E.DT)`.
  `input` = `{ left, right, burn }` (booleans; Dva palce: one side = that side + burn, both = burn only; Tlačítka:
  ◀/▶ and the flame separately) or `{ steer: -1..1, burn }` for Náklon telefonu (`steer` wins when it is a number;
  |steer| < 0.001 counts as no input, so the rocket levels itself).
- State the renderer and the HUD read (all kept current after every step):
  - `t` (s), `n` (steps), `x`, `y`, `vx`, `vy`, `a` (rad), `w` (rad/s), `alt` (m from the lowest point of the
    rocket to whatever is under it), `deck` = `{ x, y, a, vx, vy, va }` (pad / barge deck centre, its top and angle,
    positive = right end lower; land pads have zeros), `wind` (m/s at the rocket's height), `mach`, `supersonic`.
  - Engine: `throttle` 0..1 (flame length; spools), `burning` (the input is lighting it), `session` (a burn is on or
    was off for at most 0.3 s), `sinceOff`, `fuel`, `fuel0` (bar = fuel / fuel0), `ignLeft` (null = unlimited),
    `ignUsed`, `burnTime` (s at full thrust so far), `soot` 0..1.
  - Legs: `legs` 0..1 (animated over 0.8 s), `legsOut`.
  - `phase`: `'flying'` → `'landed'` (rides the deck), `'tipping'` (falls over about a foot or the pad edge),
    `'exploded'` (hide the rocket, show the fireball), `'sinking'` (keeps moving down and tipping; `f.sink` = metres
    of the base below the water, draw the water over it), `'gone'` (left the area). `over` becomes true when the
    result card should come (landed 1.6 s, explosion 2.4 s, sinking 3.2 s, away 0.6 s after the event); keep stepping
    after it for the background scene. `post.t` = seconds since the outcome (leg suspension, slow motion, puffs).
  - `outcome` (null while flying) = `{ ok, reason, fate, where, vDown, vSide, tilt (°, absolute), dist (m of the axis
    from the centre), halfWidth, footOff (m beyond the edge), onPad (feet on it), legs, fuelLeft, fuelOut, t, ignUsed }`.
    `reason`: `'landed'`, `'fastDown'`, `'fastSide'`, `'noLegs'`, `'tilt'`, `'edge'`, `'offPad'`, `'away'`.
    `fate`: `'rest'`, `'explode'`, `'tip'` (tilt ≤ 25° or a foot off the edge; it explodes or splashes later),
    `'splash'`, `'gone'`. `where`: `'pad'`, `'ground'`, `'deck'`, `'water'`. Speeds are relative to the deck.
- `E.takeEvents(f)` → the events since the last call (read once per frame; the list keeps at most 200). Each is
  `{ type, t, … }`: `ignition { left }` (a new burn used an ignition), `cutoff` (the burn input was released; a puff),
  `shutdown` (off for more than 0.3 s: the next burn is a new ignition), `noIgnition { why: 'ignitions'|'fuel' }`
  (once per press: a click and a flash on the HUD), `fuelOut`, `legsDeploy` (a soft beep), `legsLocked`,
  `sonicBoom`, `touchdown { ok, reason, vDown, vSide, tilt, where }`, `landed`, `tipStart { dir }`,
  `explode { x, y, where }` (the centre of the rocket), `splash { x, y, v }`, `away`, `over`.
- `E.impact(f)` → `null` or `{ x, y, t, onPad, padX }`: where the rocket would hit with the engine off (the aid
  marker; `onPad` = both feet would fit on the pad: |x − padX| ≤ halfWidth − ROCKET.footX). Cached per step, so calling it every frame is cheap.
- `E.relSpeed(f)` → `{ down, side }`: the rocket's speed relative to the deck point under it, along the deck's normal
  (+ = towards it) and along the deck (signed, + = right); exactly what touchdown judges, so the HUD shows it (on land
  `-vy` and `vx`).
- Scene functions (same ones the physics uses): `E.windAt(f, t, h)`, `E.water(f, x, t)` (the sea surface; the
  renderer's spring water should follow it as its swell), `E.deckAt(f, t)`, `E.ground(f, x)` (land and the crater),
  `E.surfaceY(f, x, t)`, `E.density(f, h)`, `E.thrustAccel(f)`.
- `E.outcomeInfo(f)` → `null` before the end, else `{ reason: 'landed'|'fastDown'|'fastSide'|'noLegs'|'tilt'|'edge'|'offPad'|'away', sea, fuelOut, legAlt, limits, vDown, vSide, tilt, footOff, dist, miss }` (raw numbers; the page turns it into the card's title and detail, `pristani.out.*`).

### Score
- `E.score(f)` → `{ precision 0–500, fuel 0–250, upright 0–150, softness 0–100, total, stars }` (the maxima are
  `E.POINTS`); zeros and 0 stars for a failure. Precision = 500 × (1 − dist / (halfWidth − 8.5)), fuel = 250 when the
  flight used at most the mission's par, falling to 0 at 1.6 × par (`E.parOf(m)`; par = 90 % of the fuel the score
  autopilot uses: braking later than it, as an expert does, gets the full 250), upright = 150 × (1 − (tilt / 8)²),
  softness = 100 × (1 − (vDown / 4)²). Stars: landed ★, ≥ 600 ★★, ≥ 850 ★★★. Measured 2026-11-14
  (`node tools/pristani-test.js`): the score autopilot gets ≈ 915 (★★★ on 22 of 24 missions), the safe one ≈ 935, an
  "average pilot" (aims halfway between the centre and a foot on the edge, 2.5° tilt) ≈ 660 (★★ on 23 of 24).
- `E.bestKey(missionId, aid)` → `'m01'` or `'m01+a'` (bests per mission and per "Ukazovat místo dopadu").

### Autopilot
- `E.autopilot(f, 'safe' | 'score' | { mode, k, hold, aim, lean })` → an input for this step (with `steer`
  and matching `left/right`). It keeps its memory in `f.ap`, which the physics never reads. It brakes along a profile
  (k of the spare thrust) that meets the governor's speed at its top height (14.7 m/s at 45 m) and holds the engine
  below it. `'safe'` (k 0.6) brakes on and off along the profile and lands every mission with a margin (centred);
  `'score'` (k 0.92, `hold`) brakes late and, once it brakes, holds the engine to the ground as a player does (its
  fuel sets the pars). Useful for a demo flight and
  the screenshot pass. `E.fly(mission, seed, pilot)` flies a whole flight at once (pilot = a mode or a function
  `f => input`) and returns the finished flight.

## 9. UI build notes (deviations and choices, 2026-11-13)

- **The scene is full width.** The canvas is the world behind everything, so it runs edge to edge; every control on it
  (the thumb zones, the buttons, the cards, the HUD chips) keeps the 12 px side margin. The scene does not follow the
  theme (it is the mission's sky and ground); the themes colour the top bar, the HUD row, the cards and the control marks.
- **HUD row**: two lines. Line 1: mission label, Zážehy pips, wind, the pause button (it moved here from line 2 so the
  four gauges fit at 360 px). Line 2: Výška m, Dolů m/s, Bokem m/s, Palivo bar. The speeds are neutral high up and turn
  green/red only below about 150 m or once the legs are out (constant red while falling from 3 km was just noise).
  Red says the same as the tips and the help (`redDown(h)`): Dolů is red above `downLimit(h)` (section 10) with the
  engine off and above the governor's descent + 0.5 m/s (at least the touchdown limit) with it on, and whenever
  "Brzdi!" is up, at any height; Bokem is red over 2 m/s only below 30 m, neutral higher up, where the rocket has to
  fly sideways to reach the pad. (Before, both were red above the touchdown limits, so about 10 s of every correct
  descent was red.) On the result card and in the row a value over its limit is rounded up, never to the limit itself.
- **Ghost storage**: `ghosts[missionId] = { s: score, d: [x, y, a, throttle, …] }` (10 Hz, rounded), not a bare array,
  so a better flight replaces it only when its score is higher. Ghosts are kept for the 24 missions, not for the daily.
- **Daily**: `daily = { date, best, stars, streak, lastLanded }` (stars added). Its best is one number for the day,
  with or without the aid.
- **Aid and records**: a flight counts for the `+a` best when the aid was on at any moment of it.
- **Znovu** starts the new flight at once (no briefing); **Další** opens the next mission's briefing.
- **Camera**: besides the altitude zoom it zooms out further when needed so the rocket and the ground under it are both
  in view (the pad never hides under the thumbs); with a card up it frames everything above the card.
- **Engine block unchanged** except the difficulty tuning below (mission values, the chapter 6 engine and one autopilot rule).
- **Difficulty rises through the game** (user's wish 2026-11-13: it must not be easy, the fun is that it does not work
  at first; the orchestrator's decision: it must get harder chapter by chapter). Measured with the beginner bot in
  `tools/pristani-test.js` (a bot that knows the strategy but reacts late and imprecisely, aims ≈ 3.5 m off; real
  first-timers land much less at first). The bot is almost insensitive to wind, gusts, drift and start speeds (it
  corrects them in time); what it feels is gravity × reaction time near the ground and the room beside the feet.
  So the pads narrow through chapters 1–5 (half-widths: m01 30, m02 22, m03 16, m04 12; barges 14 → 13; wind 13.5 →
  12.5; night 12.5 → 12; Zážehy 11.5; the legs are at ±8.5 m, every pad leaves ≥ 3 m beside each foot), Vlny got
  bigger waves (1.8 m, 5°). Chapter 6 got its own skill instead of narrow pads (the orchestrator's decision): the Earth
  engine keeps its thrust in newtons (Měsíc 2 ignitions, Kráter 4, Mars 2, Prachová bouře 3; tanks 14–24 s; the
  crater starts at −300 m, 8 m/s so the flight stays under 45 s). A burn a little too early stops the rocket high and
  costs an ignition, a little late crashes. The autopilot's sideways correction burn leans up to 40° and pushes only
  while falling when the engine would lift the rocket back up. Daily: pads 12.5–16 m, barge 13 m, Moon 4 ignitions,
  Mars 2 (dailies ≈ 34 % for the bot, Moon/Mars ≈ 20 %). Bot landing rate (150 tries each): ch1 42 % (m04 32 %),
  ch2 37 %, ch3 35 %, ch4 28 %, ch5 27 %, ch6 17 % (Měsíc 28, Kráter 19, Mars 10, Prachová bouře 12). The test asserts
  m01 in 30–70 %, each chapter at most 5 points above the one before and ch6 at least 15 points below ch1.
- **Shorter missions** (user's wish 2026-11-14, "mise jsou moc dlouhé"): the starts moved down and closer (Earth
  missions from 250–360 m instead of 450–900 m, Zážehy from 550–600 m instead of 1500–1800 m, Moon/Mars from 280–700 m,
  Z výšky from 2000 m at −360 m/s), the tanks and the pars were scaled to them, the dailies the same way. The sideways
  offsets shrank with the square of the time (the same steering effort) and the start speeds with the time. Shorter
  flights changed the difficulty, so it was measured again and retuned: the barge's drift is slower (period 90 s,
  amplitude 12 / −10 / 7 m: the beginner cannot match a deck moving at 1.5 m/s in the shorter time), Jediný zážeh
  starts further aside, Měsíc got 3 ignitions (2 was 10 %), Kráter 2 and Prachová bouře 2 (they had become the easy
  ones). The braking itself (thrust/weight 1.3) was not changed: about 10 s of every Earth flight is the burn. Bot
  landing rate (80 tries): ch1 39 %, ch2 33 %, ch3 27 %, ch4 28 %, ch5 28 %, ch6 20 % (Měsíc 25, Kráter 13, Mars 20,
  Prachová bouře 23). The autopilot times in total: safe 760 → 513 s, score 642 → 403 s.

## 10. Tips during the flight (user's wish 2026-11-14)

The user could not land and found the help hard to follow, so the help was rewritten in plain words with a "Jak
přistát" section, and a setting **"Rady během letu"** (`tips`, on by default) was added:
- the briefing card shows "Jak přistát:" with the strategy for the mission (since 2026-11-14: Earth: hold the engine
  from "Brzdi!" to the ground, aim at the pad; limited ignitions: let it fall, light at "Brzdi!", never let go;
  Moon/Mars: stop the sideways speed high up, light late, hold);
- during the flight one line on top of the scene (`#tip`, under a flash of `#msg`) says what to do now, the first that
  applies: "Brzdi! Drž motor" (engine off and faster down than `downLimit(h)`: the engine's braking with room for a
  late reaction, `sqrt(c × brake × h) + 1` with c = 0.8, or 1.2 with limited ignitions where a burn started that early
  would empty the small tank, capped at 1 + h/4 near the ground; the "Dolů" box blinks; once the engine is held it
  stays until the governor has the rocket on its gentle descent, or within the touchdown limit; it comes back when a held
  engine cannot follow that descent, because the braking started too late), "Narovnej raketu" (below 15 m, tilted over 6° to
  the deck), "Letíš doprava – nakloň raketu doleva" (below 30 m, sideways over 1.6 m/s), "Plošina je vpravo –
  nakloň raketu doprava" (above 50 m, the no-engine impact more than 1.5 pad half-widths off), "Drž motor až na zem,
  raketa dosedne sama" (calm: the engine held below 45 m). "Stoupáš – pusť motor" is gone with the governor (a held
  engine cannot climb). A tip stays at least 0.8 s unless a more urgent one comes. Display only, like the impact
  marker, but the records are not split by it (it changes nothing in the flight).
- Measured with a simulated player who burns only while "Brzdi!" is up (before the governor): it landed about 2 of 3
  Earth missions with a 0.25–0.35 s reaction. With the governor (2026-11-14) a player who starts holding the engine a
  reaction time after "Brzdi!" and holds it to the ground (autopilot steering) lands all 24 missions (6 seeds each)
  with a reaction of 0.3–1 s; with the earlier tip (c = 0.8) on the limited-ignition missions the tank ran dry.

## 11. The landing governor and the pad game (user's wish 2026-11-14)

The user: "the whole game happens 5 m above the ground where I have to try terribly hard to get under 4 m/s; it
should be about hitting the pad, make it more human". The on/off engine (thrust/weight 1.3, 0.25 s spool-up) made
every landing a fight of pulsing the engine just above the ground.
- **Governor** (`GOV` in `step()`): while the engine is held, the throttle is capped so the speed down relative to
  the deck never falls below `vT = base + slope × min(alt, top)` = 1.2 m/s at the surface + 0.3 m/s per metre, up to
  14.7 m/s at 45 m and above, and never makes the rocket climb (`throttle = (g + k (down − vT)) / cos(tilt) / thrust`,
  clamped to 0–1, k = 1.5); faster than `vT` it is plain full thrust. Holding the engine down to the ground lands at
  ≈ 1.4–2 m/s (the score autopilot's mean 1.6) when the braking started early enough; held too late it still crashes.
  Letting go saves fuel. A strong engine (chapters 5 and 6) is tamed the same way.
- **What is left to master**: when to start braking (later = less fuel and more points; too late = crash), hitting
  the pad (the pad widths, offsets, sideways speeds, wind, gusts, the barge's drift and waves, no air on the Moon) and
  the fuel/ignitions of chapter 5. Near the ground there is nothing to balance: the side-speed (2 m/s) and tilt (8°)
  limits stayed, because the measurements showed few failures from them (without braking errors the beginner's
  failures are over 80 % "a foot off the pad"; only on the airless Moon and Mars sideways speed matters, which is the
  chapter's point).
- **Pads retuned for targeting**: m02 20 (was 22), m04 13 (12), chapter 5 12.5 / 12.5 / 12 / 12.5 (all 11.5),
  chapter 6 13 / 12.5 / 12.5 / 12.5 (all were 30 m), the Moon and Mars dailies 13–16; m17's tank 16 (19: a burn held
  from the start no longer runs out). The Moon and Mars dailies pick their pad, so those dailies changed.
- **Beginner bot** (`beginner()` in the test): now plays the new way (once it brakes it holds the engine to the
  ground) and does not know yet how late is too late: its braking moment is the autopilot's profile with k drawn from
  0.7–2.0 (on Earth above ≈ 1.4 the engine cannot make it up). A second pass with k = 1 (it always brakes in time, as
  the tip tells) measures only the targeting; both must get harder chapter by chapter. Measured (40 tries, 200 on m01):

  | chapter | beginner | brakes in time (targeting only) | before the rework (old engine, old bot) |
  |---|---|---|---|
  | 1 Poušť | 40 % (m01 49 %) | 92 % | 39 % (m01 40 %) |
  | 2 Moře | 32 % | 77 % | 33 % |
  | 3 Vítr | 30 % | 71 % | 27 % |
  | 4 Noc a mraky | 26 % | 60 % | 28 % |
  | 5 Zážehy | 23 % | 53 % | 28 % |
  | 6 Jiné světy | 22 % (Měsíc 48, Kráter 8, Mars 8, Prachová bouře 28) | 41 % | 20 % |

  The bot's braking errors are most of its failures; a real player who follows "Brzdi!" avoids them, so for people
  the targeting column is closer to how the chapters feel. The Moon is the easiest to brake on (a slow fall, a strong
  engine) and the hardest to stop sideways on; Kráter and Mars fall fast, so braking there is the hardest.
- **Autopilots**: both land all 24 missions on 4 seeds; flights 15–30 s; the score autopilot ≈ 915 points (★★★ on
  22 of 24), the pars re-measured (PAR_SHARE 0.9).
