# Kočka — design spec (developer document, not deployed)

The game `games/kocka/` ("Kočka"): Koxa, the user's black tortoiseshell cat, lives in a cottage with a garden on the
phone's real clock. This file is the source of truth for the builders; the lead keeps it current. Player texts are
Czech (informal "ty", gender-neutral about the player; Koxa is "ona": "Koxa má hlad"). Code is English.

## 0. User's decisions (2026-11-12)
- The cat is **Koxa**; renamed at any time (Nastavení → Jméno kočky, 1–20 characters, trimmed, default "Koxa").
  Every text uses the current name (and Czech forms: see §11 `nameForms`).
- **Mild consequences:** thinner, sad, uncooperative, ill (vet cures). Never death, never lost for good.
- **All controls:** stroking, multi-touch, long press, drag, flick, tilt, microphone, sound, timed minigames.
- **Cross-game link** in the launcher's Nastavení, **off by default** (§10).
- The senior rules no longer apply (CLAUDE.md "No senior constraints"); targets may be small where it feels right,
  but the main care actions stay easy to hit (≥ 44 px).

## 1. Code layout
During development every block has its own source file; `node tools/kocka-dev/assemble.js` copies them between the
markers of `games/kocka/index.html` (the shipped single file). Never edit the copied blocks in index.html by hand.

| Source file | Marker in index.html | Global | Owner |
|---|---|---|---|
| `tools/kocka-dev/src/art.js` | `/* ---------- Cat art ---------- */` | `KockaArt()` | Art agent |
| `tools/kocka-dev/src/input.js` | `/* ---------- Input ---------- */` | `KockaInput()` | Input agent |
| `tools/kocka-dev/src/engine.js` | `/* ---------- Life engine ---------- */` | `KockaEngine()` | Engine agent |
| the main `<script>` of index.html | (template blocks + Scenes and UI) | `window.Kocka` | lead / UI agent |

Each source file is plain browser JS that defines exactly one global factory function and nothing else at top level
(no DOM access at load time; Art and Input may touch the DOM only inside functions they export). Engine has **no
DOM at all** and runs in Node (`tools/kocka-test.js` evaluates `src/engine.js`).
Dev pages: `tools/kocka-dev/art.html` (pose and scene sheet), `tools/kocka-dev/feel.html` (gesture lab). They load the
`src/*.js` files directly and are served by `node tools/serve.js` (http://localhost:8765/tools/kocka-dev/…).

## 2. Time model
- All time is real time in ms (`Date.now()`), local time for day phases (`new Date(ms).getHours()`).
- `advance(st, now)`: simulate from `st.t` to `now` in steps of 10 minutes (the last step shorter); at most 14 days
  (older time is skipped: she was at paní Nováková's, §5). If `now < st.t` (clock moved back) nothing happens and
  `st.t = now`. Deterministic: the same state and the same `now` give the same result.
- Day phases (local hours): `night` 22–6, `morning` 6–10, `day` 10–17, `evening` 17–22.
  Koxa sleeps most of the night (energy refills), is hungry in the morning, naps in the afternoon sun patch,
  (superseded by §2a, a cat's sleep, 2026-11-17)
  is playful in the evening (zábava falls faster, play gives more).
- Seasons: spring Mar–May, summer Jun–Aug, autumn Sep–Nov, winter Dec–Feb.
- Holidays (§9) from the date; Easter by the Gregorian computus.

### 2a. A cat's sleep (user's wish 2026-11-17: "a cat, not a scripted human"; numbers: `SLEEP` in src/engine.js)
- **Several short naps through the day** instead of one 13:00 nap: when she wakes (any reason) the engine plans her
  next nap `st.napAt` at least 45 min later (a new cat: not in its first 2 h) by a seeded hazard per local hour: dawn
  5–8 h 0.05/h and dusk 17–20 h 0.1/h (lively), 8–11 and 16–17 h 1/h, 11–16 h 2/h, 20–22 h 0.8/h, the night 22–5 h 3/h
  (she goes to bed); by day ×3 under energy 35, ×1.8 under 55, ×0.8 over 90, with her energy as it will fall. A nap
  lasts 45–120 min (+30 under energy 40; under 25 until about 75): `st.wakeAt`. Played with (stroke, scratch, play,
  pat, the lap, tricks…, `st.playAt`) within the last 15 min while fun or love is under 50: the nap waits 20–40 min.
  Energy under 25: she falls asleep at once. A nap that runs into 22 h becomes the night. Back from out (a walk, alone
  in the garden: home, or the player joins her), where the plan does not run, counts as a wake: the next nap is planned
  from that moment. Hungry at a filled bowl (she would start a meal, §6a) she eats first, then naps.
- **The night**: asleep from 22–23 h until the morning wake 6:00 + 0–40 min (her `wakesEarly` quirk 5:00 + 0–20 min,
  only with energy ≥ 60, `st.day.early`). Rarely a **night stroll** (0.07/h from 23 to 4 h, an hour after bedtime at the
  earliest, twice that when hungry or thirsty; about a quarter of nights): awake 20–40 min (`st.stroll`,
  `wake { stroll: true }`, `health().stroll`), free like any awake cat: she eats from the bowl, drinks, uses the box
  (litter waits while she sleeps), then back to sleep (`sleep { nap: false }`).
- A hungry sleeper still wakes at the pour (§6a), by day also when food or water < 15.
- **Step-free**: every moment is drawn from the seed and the moment it is planned at (never `st.n`), and `advance()`
  ends its steps at `st.napAt`, `st.wakeAt` and `st.callAt` (10-minute grid from the advance's start), so one long
  advance and many short ones put her to sleep at the same moments (tested).
- Measured (`tools/kocka-test.js`, 16 cats × 20 days, care at 8 and 20): 13.2 h of sleep a day (each day 9–16 h),
  4 naps a day of about 83 min (at most 120), asleep 51 % at 11–16 h, 2 % at 7 h, 8 % at 18–20 h, 98 % at 0–5 h, a
  stroll in a quarter of the nights, energy 95 on average (never under 68): the balance tests are unchanged.
- **Dozing on the lap follows the nap plan** (energy is mostly over 90 now): she is sleepy on the lap when her next nap
  is due within 30 min (or overdue) or energy < 60; the doze rate (0.5/min) doubles when the nap is due soon and again when
  overdue, ×1.5 in the evening, ×2 at night, and she also nods off in the evening without the 2-minute stroke window. A doze
  lasts 45–90 min (seeded from its start; 90 under energy 35; `health().wakeAt` while dozing), and `advance()` ends a step
  at its end. A doze of 15 min or more counts as her nap: when it ends (by itself, stroked awake, the player stands up,
  she is carried off) her next nap is planned from then. `lapDoze`, `lapLeave` and `wake { lap: true }` are unchanged.
  Measured: rested (energy 85) with her nap due in 10 min, 31 of 40 cats doze off within 30 min; with it 3 h away, none.
- For the UI: `sleep { place, nap }`, `wake { early, stroll? }`; `health()` has `nap`, `wakeAt`, `stroll`.

## 3. Needs (0–100, 100 = fully satisfied)
| Need | Czech | Falls per hour (day / night) | Refilled by |
|---|---|---|---|
| `food` | hlad (shown as "Sytost") | 6 / 3 | feeding: granule +35, kapsička +45, kuře +50, tuňák +55 |
| `water` | žízeň ("Pití") | 5 / 2.5 | water bowl +60 (drag the jug to the bowl) |
| `energy` | energie | 3 awake / −8 asleep (refills) | sleep (she sleeps by herself when < 25 or at night) |
| `fun` | zábava | 4 (evening 6) / 1 | play (toy +25…+50, minigames +40), garden (+15 an hour together, +8 out alone) |
| `love` | mazlení | 3 / 1 | stroking along the fur +2/stroke, scratching +4/s, carrying +5 if she wants |
| `clean` | čistota | litter: one use every ~8 h dirties it by 30; coat −0.5 | clean litter (=100 litter part), brushing +25 |
`clean` = min(litter, coat). Values never go below 0 or above 100.

**Tuned after the engine review (these numbers win over the table above; source: `RATE` in src/engine.js):**
food 3.5 / 1.75 per hour (70 a day, 2026-11-17: one bowl of granule twice a day feeds her, §6a; before 4 / 2), water
3.5 / 2, fun 1.25 (evening 1.75, resting 0.25; user's decision 2026-12-25: 1 / 1.4 / 0.2 of 1.0.44 felt as if it did not fall), love 2.4 / 0.6 (user's decision 2026-12-21: 1.2× the former 2 / 0.5); food and water rise only while she eats or drinks (§6a);
she grooms herself up to coat 50 unless ill or outside; `wants` is one of food, water, litter, coat, love, fun
(`litter` → "Kočičí záchod potřebuje uklidit", `coat` → "Učeš ji"); a satisfied want gives bond +1 at most once an
hour per need. Weight: average food < 30 → −0.08/day; < 4.2 kg and food ≥ 45 → +0.05 up to 4.2; food > 70 → +0.03
up to 4.5; over 4.5 with ≤ 8 treats → −0.02; > 8 treats → +0.04 up to 5.6. Paní Nováková looks in after 24 h of any
absence and keeps food, water and litter ≥ 20 (a longer absence is never better than a shorter one); the > 72 h
rule (offended, weight penalty, back with 40) is unchanged. A clock outside 2000–2200 is ignored; when the clock is
corrected backwards every stored moment moves with it. The vet's flea cure sets the coat to ≥ 60.
Measured: basic care 2× a day → 87 % happy, 13 % calm, never ill, 4.2–4.5 kg; 1× a day → 23 % sad, never ill;
gone 3+ days → sad, offended, thinner.

**Mood** (−100…100) is a weighted average of the needs minus illness and minus "offended" (§5); shown by poses,
ears, tail and her face, never as a number. Mood names: `happy` (≥ 50), `calm` (≥ 10), `grumpy` (≥ −30), `sad`.
Wants: the lowest need under 40 is what she "wants" (`wants: 'food' | 'water' | 'fun' | 'love' | 'clean' | null`);
the UI hints it (she sits by the bowl, brings a toy, meows at the litter box).

## 4. Consequences (mild) and health
- **Weight** (kg, 3.0–5.6, start 4.2): once a day the average `food` of that day moves it: < 30 → −0.08,
  > 70 → +0.03, too many treats that day (> 8) → +0.04. Under 3.6 she looks **thin** (pose variant `thin`), over 5.0
  **chubby** (fun, not a problem; "Koxa trochu přibrala").
- **Uncooperative:** mood `sad` → ignores toys 50 % of the time, tricks fail, stroking gives half; `grumpy` → belly
  touch always bites (a playful nip, no damage), tail lashes.
- **Illness** (one at a time; signs drawn by Art, told in the hint line):
  - `fleas` (blechy): litter or coat < 15 for 24 h in total → scratches herself, coat dull.
  - `tummy` (bolavé bříško): food or water < 10 for 12 h, or > 12 treats in a day → lies curled, eats little.
  - `cold` (rýma): let out in winter at night, or 5 % a day in winter if energy < 20 → sneezes.
  An ill Koxa loses mood −30 and her needs fall 1.5× faster. She never gets worse than that and never dies.
- **Vet** (Veterinář, a screen): cures any illness for 15 pamlsky; with fewer pamlsky the vet still cures and takes
  what there is ("Zaplatíš příště" — never blocked). The cure = the "give the pill" minigame (§7): win or lose, she is
  cured, a win only spares one extra pill on the next day. Illness without the vet ends by itself after 4 days.
- **Neglect / absence:** away more than 72 h → paní Nováková fed her (the skipped time over 72 h is not simulated):
  she comes back with food 40, water 40, weight −0.1 per day over 3 (at most −0.4), `offended` for 24 h (mood −25,
  turns her back when called once). Postcard if she was allowed out (§8).

## 5. Bond and traits
- **Bond** (přátelství, 0–1000, never falls below a level reached): good care raises it (+1 per satisfied want, tricks
  +3) and so does every day: +5 when the day's average mood is 30 or more, −5 under −30; between them +2 (`DAY_WITH`)
  when the player was with her that day (stroked, played, combed, trained, a minigame, a treat; filling the bowls alone
  is not enough) and she is not ill. Levels (`LEVELS`): 0 Nová, 30 Známá, 190 Kamarádka, 600 Parťačka,
  900 Nejlepší kamarádka (user's decision 2026-12-23, before 100 and 300: the first trick after about a week, walks
  around week 4 for a player who cares normally; a pace test holds it). `syncLevel` raises `lvl` to the bond at the
  start of `advance()` and `act()` with one `levelUp` for the highest level, so a save from the older numbers is told
  about its new level once and nobody ever loses one. Levels unlock tricks, furniture and the cat flap (§8).
- **Traits** (drawn once from the seed at adoption, hidden; discovered into the Deníček):
  `favFood` (kapsička | kuře | tuňák), `spots` (two of brada, za ušima, hlava, záda, kořen ocasu), `bellyOk` (0.15–0.4
  chance a belly rub is welcome), `fear` (vysavač | bouřka | ohňostroj), `quirk` (budí ráno | spí v krabici |
  krade ponožky | pije z kohoutku), `toy` (myška | peříčko | klubíčko | laser), `temper` (2026-11-21, how she takes
  pestering: hravá `playful` | prskavá `huffy` | citlivá `touchy`, `drawTraits` k = 9 from the seed, so an older save
  gets it without an `rnd(st)` draw; §13.5).
- **Deníček** entries (unlock after the condition, then shown with the date found):
  favourite food (fed it 3×, she ate all with a happy face), each favourite spot (stroked there along the fur 10×),
  belly (5 belly rubs), fear (met it once), quirk (seen 2×), toy (played with it 5×), plus "Váží X kg", "Nejdelší
  toulka", "Narozeniny" (adoption day). Every entry must be reachable (tested).

## 6. Care actions (Etapa 1) — engine `act(st, action, arg, now)`
| Action | arg | Effect (before mood/trait modifiers) |
|---|---|---|
| `feed` | food kind | fills the food bowl (§6a); she eats it over time: food rises as she eats, love +2 (favourite +7, bond +1) when the meal ends |
| `water` | — | fills the water dish to 100 (§6a); she drinks by herself; tap quirk: 50 % she drinks from the tap (+30 at once) |
| `stroke` | `{ region, along, speed }` | along & speed ok: love +2 (spot: +4, purr); against: love −1, ears back; belly: bite or +6 |
| `scratch` | `{ region, seconds }` | love +4/s on head/chin/behind ears, purr |
| `pickUp` / `putDown` | place | love +5 if mood ≥ 10 and energy ≥ 20, else she wriggles free (event `wriggle`); asleep she is not picked up; `putDown('box')` see §6b |
| `play` | toy | fun +25…+50 (her toy +10), energy −5; ignored per §4 |
| `brush` | — | coat +25, love +1; fleas → finds a flea, coat +10 only |
| `cleanLitter` | — | litter = 100 |
| `letOut` / `letIn` | — | outdoor state; outside she is not in the room (§8) |
| `treat` | — | food +5, love +3, treats today +1 (pamlsky −1) |
| `vetCure` | `{ won }` | illness cleared, pamlsky −min(15, have) |
Added in Phase 1 (engine): `call` (Zavolat / microphone: offended → `turnBack` once, asleep or outside → `ignore`,
else `come`; since 2026-11-17 see "Coming when called" below), `vacuum` ("Vysát pokoj", the only way to meet the vacuum fear), `pill` (the extra pill the day after a
lost Pilulka minigame), `rename` (the UI calls `E.rename(st, name)` when the name changes; refusals use `st.name`).
`letOut` is refused while she is ill; outside she comes back by herself after 2–8 h (seeded) or when energy < 25.
Added for Škádlení (§13): `pat { region, n, ms, cv, eating }` (a run of taps on her: like, bliss, a warning, then a
blowUp, a loveBite or a trap), `boop` (a single tap on her nose: she squints and sneezes; the third within 60 s = a swat)
and `splash` (the watering can on her in the garden). `pat` and `boop` keep her on the lap; none of the three works
while she is out or up the tree. Sulking (`st.tease.kind`) also changes `stroke`, `scratch`, `treat`, `call`, `play`,
`pickUp` and `lapOn` (§13.3). Added 2026-11-21: `pester` (a run of quick taps anywhere on her, §13.5), `opened` (§8d)
and `kidTalk`, `kidFeather`, `kidPhoto` (Anička, §8c); `goGarden` takes `'carried'` (§12g).

**Settled rules (Phase 1):** she grooms herself, so her coat never falls below 50 unless she is sad, ill or outside
(fleas come in practice from a dirty litter box); paní Nováková helps only after 72 h away, and from hour 12 of the
first 72 h keeps food, water and litter at 40 (she comes back hungry and offended, not ill), bond −20 on return
(never below a reached level); bond −5 for a day with average mood < −30; fun and love fall at the night rate while
she sleeps; how fears and quirks are met: storm (May–Aug, seeded per day) and fireworks (Silvestr) come from
`advance`, vacuum from `vacuum`; quirks count once a day and need two days (budí ráno: the first act within 2 h after
her early wake, §6a; krabice: stroking or playing while she sleeps in her box, watching her fall asleep there, or
putting her into it sleepy (§6b); ponožky: 30 % on `play`; kohoutek:
50 % on `water`); the walk entry is found on her first return, the weight entry at the first weighing, the birthday at
once. Food prices exist (`FOODS[k].price`) but are charged only from Etapa 2 (`CHARGE_FOOD`).

**Coming when called** (user's wish 2026-11-17; `CALL` in src/engine.js): asleep → `ignore` "Koxa spí."; out on a walk →
"Koxa je venku.", alone in the garden → "Koxa je na zahradě."; up the tree, cross and offended as before; on the lap
or held → `come`. Eating (or on her way to the bowl) she finishes first: `callSlow { at, meal: true }` with `at` just
after the meal. Otherwise (seeded, `rnd(st)`): happy with bond level Kamarádka (2) or more `come` 80 %; else
30 % + 7.5 % per bond level + 15 % happy / 10 % calm, at most 60 %. The rest: grumpy or sad 30 % of it `ignore`
("Koxa dělá, že neslyší." / "Koxa na tebe jen smutně koukne a zůstane, kde je."), else `callSlow { at, meal: false }`:
only an ear or the tail turns now, and she comes by herself 10–40 s later (`st.callAt`, `health().callAt`; a second call
never makes it later): `come { late: true }` at that moment (watching only). Asleep, out, on the lap, held, up the
tree or hiding meanwhile, it is forgotten. Measured: happy Kamarádka 80 % at once; calm Nová 41 %; grumpy Nová 30 %
at once, 20 % ignored; grumpy Nejlepší kamarádka 63 % (400 cats each).

### 6a. Bowls, hearing and routine (user's wish 2026-11-17)
The user (a cat owner) found it odd that pouring food raised the hunger at once and that she "knew" about it from
anywhere. Satisfaction comes from eating, the bowl is a real thing and she has a routine (numbers: `BOWL`, `DISH` in
src/engine.js).
- **Food bowl** `st.bowl = { kind, amt, at, wait } | null` (null = empty). `feed` pays as before and fills it with
  `FOODS[kind].gain`; refused while more than 10 is left ("V misce ještě je jídlo."), allowed when she is full.
  The need does not change at the pour. Allowed while she is out (the bowl waits).
- **She hears it** at the pour (event `poured { food, comes, woke }`) when she is at home (not out, not in the garden,
  not hiding after a fright): awake and sytost < 85, or awake and it is her favourite food; asleep only when sytost < 35,
  and then the rustle wakes her with 70 % (seeded). She comes `run` (sytost < 40 or her favourite; 5 s) or `trot` (8 s),
  jumping down when held (the lap ends because `feed` is not a lap action).
- **Meal** `st.meal = { since, kind, gain, f0 }`: starts by itself in `advance` when the bowl has food, she is free
  (awake, at home, not on the lap, not held, not hiding) and sytost < 60 (at a meal time < 80), or after the walk when
  she heard the pour. She eats 60 units a minute (a portion takes 35–55 s), the need rises as she eats (a sore tummy:
  half), stops at 95 and leaves the rest; anything that takes her away (picked up, the lap, the garden, a walk, a
  minigame, sleep) ends the meal. Love +2 (favourite +7, bond +1, the favourite-food count) and the satisfied want
  (bond +1 when she started under 40) come at the end: `mealStart { food }`, `ate { food, gain, left, fav }`. It works
  in big steps too, so she eats a filled bowl while the player is away. A pat while she eats (the engine knows it from
  `st.meal`) ends in `blowUp 'eat'`: she leaves the bowl for 2 minutes (`bowl.wait`).
- **Water dish** `st.dish` 0–100 (a new cat 100; an older save: as full as she was satisfied). `water` fills it to
  100, refused at 90 or more ("Miska s vodou je plná."). She drinks by herself in sessions `st.drink = { since, gain, w0 }`
  when water < 70: up to +30 at 1.5 a second (10–20 s), the dish falls by the same; `drinkStart`, `drank { tap: false }`.
  The fill itself is `dishFilled { tap }`. Out, water falls as before.
- **Routine** `st.mealLog`: `[hour, day key]` of the last 8 logged pours; a pour less than 45 min after the last
  logged one is not logged (a second bowl is the same meal). A learned meal time is the mean of at least 3 logged pours
  within ±45 min on at least 2 different days (`E.mealTimes(st)`, `E.mealTime(st, t)` = the one whose window, 30 min before to 60 min after, holds
  t). In the window, with an empty bowl and sytost < 80, `wants()` is `food` (she waits at the bowl and asks), and a
  bowl is eaten at sytost < 80. That routine want is no real need: an act then gives no satisfied-want bond (only a need
  under 40 does).
- **Litter**: the box is used only when she is awake and free at home; asleep, on the lap, held, at the bowl or up the
  tree it waits 15–30 min; in the garden she digs by a bed (`litter { garden: true }`, the box stays clean).
- **Meows** come only when she is awake, not out and not on the lap; until then `st.want` keeps the old want, so the
  meow comes when she wakes up or comes home. The vacuum while she is out: no event at all.
- **Sleep place** `st.sleepPlace` ('box' only when the box is placed in a room of the house and she is not in the
  garden: always with the box quirk (the night too), else for a nap with the seeded chance `BOX.nap` 0.4 (salt 81, keyed
  on the moment she falls asleep; before 2026-11-21 every nap went to a placed box, which with the gift would have
  emptied the sill and the sun patch); then 'sill' for a nap with the sill cushion; 'sun' for a nap in the morning or
  by day on a clear day (neither in a real heat); else 'bed'), shown as `health().sleepPlace`; the box quirk is seen
  only while she really sleeps in the box. Measured: the quirk 100 % of naps in the box, the other cats 30–50 %.
- **"Dnes ráno tě vzbudila"** (the wakesEarly quirk event) only when she really woke early today (`st.day.early`) and
  the player's first act of the day comes within 2 h of it.
- For the UI: `health()` adds `sleepPlace`, `eating`, `coming`, `drinking`, `bowl` (amount), `bowlKind`, `dish`;
  `E.bowls(st)` gives the bowl, the dish, the meal and the meal times in one object.

`act` returns `{ st, events: [...] }`; events drive the UI (`purr`, `bite`, `wriggle`, `meow`, `ignore`, `found`
(deník entry), `ill`, `cured`, `levelUp`, …). Unknown or impossible actions return an event `refused` with a reason.

### 6b. Her box (user's decision 2026-11-21; numbers: `BOX` in src/engine.js, `E.BOX`)
The Deníček could say "ráda spí v krabici" while she was never seen there (the box was a 10-pamlsky shop item to be
placed first). Now every Koxa has one.
- **The gift:** `create` gives `owned.box` and `furniture.box = { room: 'living', x: 0.24, y: 0.79 }` (`BOX.gift`, clear
  of the bed and the rug) and `st.gift = { box: 1 }`. `repair` gives it once to an older save (`st.gift.box !== 1`):
  without a box it gets one in the obývák, a box it owns already (placed anywhere or not placed) stays as it is; then
  the flag is set and nothing ever puts a box back (sold or put away it stays gone). No `rnd(st)` draw. The shop shows
  it as owned.
- **Nap place:** §6a (the quirk always, the other cats about 40 % of naps).
- **Put into the box** (`putDown('box')`; only when it stands in a room of the house and food and water are ≥ 15,
  else a plain put): **sleepy** = the box quirk, energy < 60 (`BOX.sleepy`), a night hour (22–5) or her nap due within
  30 min (`LAP.napSoon`) → she falls asleep there at once: `put { place: 'box' }`, `sleep { place: 'box', nap, put:
  true }`, the box quirk counts as seen. Otherwise `put { place: 'box', sit }`: she sits in it awake `sit` = 60–180 s
  (salt 82, ms) and then hops out (the UI's `K.place`). Asleep in it she cannot be picked up (as anywhere).
- **What peeks over the rim** while she sleeps in it: `E.boxPeek(st, ms)` → `'head'` (2026-11-25, user's wish "ať jí
  kouká i kus hlavy": the top of her head with closed eyes and both ears over the rim, the tail tip curling up beside
  it) | `'eyes'` (the same, and now and then one eye opens to a slit and closes again) | `'ears'` (ear tips and the
  crown) | `'tail'` (hanging over the front, swaying) | `'paw'` (one paw over the front) | `'back'` (the curve of her
  back, breathing); null when she is not asleep in the box. `BOX.peeks` has 'head' on every even place, so it is every
  other run (about half of the time) and the others about a tenth each. Runs of `BOX.peek` 4 min, each boundary moved
  by ±`BOX.jitter` 30 s (salt 83), so 3–5 min; the variant from salt 84, never the same twice in a row; seeded, so a
  reload shows the same.
- **Effects while she sleeps in it** (CSS in the art block, all off under prefers-reduced-motion, the Zzz then stand
  still): the Zzz rise from the box beside her head (`R.zz`); the flaps rise and fall with her breathing (`kx-flapL` /
  `kx-flapR`, 3.8 s like `kx-breathe`, at rest exactly `BOX_FRONT`) and so does her head (`kx-bxbreath`); the whole box
  wobbles now and then (`kx-bxwob`, every 13 s: she shifts); both ears twitch (`kx-twitch`, `kx-twitchL`); the tail
  sways faster than in other sleep (4.6 s).
- **A tap** (one tap on her or on the box, `onBoxAt`): she peeks out for 1.4 s (`o.peekOut`: the head up, one eye
  open, the ears up, no Zzz; `K.boxPeekUntil`) and ducks back; the sleep tip as before. Quick taps on her still
  pester (§13.5).
- **Art:** poses `inBox` (awake: head, ears and two paws over the rim) and `boxSleep` (`o.peek`, `o.peekOut`); both draw the box
  (the box item's back rim and `BOX_FRONT`) scaled by `o.box` round her feet (100, 186). The box item is 170 room units
  (`itemSize.box`, before 120) so a cat fits in it.
- **UI:** `boxPose(pose, o)` puts her pose exactly on the box item (`o.box` = the item's size), so nothing jumps when
  she gets in; while she is in it in the viewed place (`inBox` / `boxSleep`) the furniture box is hidden
  (`syncFurnBox`), never two boxes. `sleepSpot` gives `boxSleep` with `E.boxPeek` (default `head`), or `peekOut` after a tap; falling asleep there
  shows `inBox` with squinting eyes for 1.8 s first (`sleepShow`). The box is the first carry target (`carryTargets`,
  when it stands in the viewed place); a sleepy put shows her asleep, else `inBox` for `sit` ms (90 s when missing).
  An idle place in her box (`furnitureSpots`) also uses `boxPose('inBox')`.

## 7. Gestures (Input)
Pointer Events on the scene; mouse and pen behave like one finger.
- **tap**: < 250 ms, < 10 px movement. Every tap carries its time `t`; in 'care' a tap on a cat also carries `pat`
  (the run of taps it belongs to: `n`, tempo `ms`, regularity `cv`, `region`) for Škádlení (§13.1).
- **pat run** (Škádlení, §13.1): taps on a cat at most `PAT_GAP` 900 ms apart, in the same region or within
  `PAT_NEAR` 24 px of the previous tap. Two-finger drumming stays what it is (overlapping fingers = scratch).
- **quick taps** (pestering, §13.5): `pat.fast` counts the taps in a row on the same cat, any region, each at most
  `PESTER_GAP` 250 ms after the one before (1 = not quick).
- **long press**: 450 ms still (< 10 px) on Koxa → `pickup`; then drag carries her; release over a place → `drop`;
  held at the screen's edge she goes to the next place (§12g).
- **stroke**: one pointer moving ≥ 40 px over a body region; direction compared with that region's fur vector
  (cos ≥ 0.5 along, ≤ −0.5 against, else `sideways`); speed px/s: < 120 too slow (nothing), 120–900 good,
  > 900 too fast (counts as rough, love −1). Emits per 40 px of path.
- **scratch**: two pointers on head/chin/ears moving back and forth (≥ 3 reversals in 1.2 s) → `scratch` per second.
- **drag**: an item (food bag, jug, toy, furniture, seedling, pill) from its tray to a target; drop targets light up.
- **flick**: release speed > 600 px/s on a toy → it flies with that velocity, friction, bounces off walls.
- **laser**: in laser mode the dot follows the finger with a short lag; Koxa chases it. On the lap, up the tree, hiding or
  frightened she does not: the button says why and the laser stays off.
- **tilt** (opt-in in settings, default on when a sensor exists): rolls the klubíčko; reuse Kulička's sensor code
  (deviceorientation, iOS permission button, auto levelling, no-sensor fallback).
- **microphone** (opt-in, default off): "Zavolat {name}" button → getUserMedia audio → AnalyserNode loudness only,
  nothing recorded or sent; a loud call (> threshold for 250 ms) → she turns her ears and comes (unless asleep or
  offended). Denied permission → toast and the switch turns off.
- **sound** (default on): WebAudio synthesized meow (pitch by mood), purr (low rumble while stroked), soft "nom";
  effects `I.sound.fx('sneeze'|'splash'|'shake'|'clink')` for Škádlení (§13.1), not meow kinds.
- **vibration** (default on): purr = short pulses, bite = one sharp buzz.

## 8. Later stages (outline; detailed before each stage)
- **Minigames (Etapa 2)**, 30 s each, records per game, pamlsky = score-based, at most 30 a day in total:
  *Chyť myšku* (always in the kuchyně, where the wall is free; mice peek from 4 holes in the skirting board, tap them;
  Koxa crouches in front and pounces where you tapped), *Laserová honička* (lead her through
  the checkpoints in the room with the dot), *Peříčko* (swing the feather by dragging, tap when she jumps), *Rybaření*
  (garden pond, timing), *Pilulka* (vet: drag the pill into her mouth while she wriggles, 15 s).
  A hidden page pauses the round. After more than 5 minutes hidden (or sooner, when she would be out or asleep by then)
  the round ends on return, before the engine moves over the gap, and is paid as of the moment the page was hidden.
  Pilulka is only stopped then and can be started again; Výcvik ends when she is out or asleep.
- **Economy:** pamlsky earned: minigames, tricks show (1 per trick a day), selling vegetables (2–6), cross-game link
  (1 per game, ≤ 5 a day). Prices: kapsička 2, kuře 3, tuňák 4 (granule free), toys 10–25, furniture 30–120, seeds
  3–8, vet 15. Care must stay possible with free granule and water only (tested: 30 days, no pamlsky).
- **Tricks (Výcvik):** sedni (bond 30, gesture: swipe up), dej pac (190, tap her paw), otoč se (500, a circle),
  panáček (750, two swipes up); a treat within 1.5 s after she performs; 5 successes learn it.
- **Garden (Etapa 3):** 4 beds (6 with bond 600: the garden then draws 6 narrower beds in the same row, clear of the camera button, `A.bedSpots(n)`), crops from `IMAGE_SETS.produce` drawings (ředkvička 2 days, mrkev 4,
  jahody 5, rajče 6, šanta kočičí 3 → catnip toy: fun +60, wild zoomies; harvested while she sleeps or is out it goes to
  the pantry and the player gives it later with "Dát jí" in Deníček → Poklady, action `catnip`), watering once a day by dragging the can
  (an unwatered day pauses growth, never kills), nothing grows outdoors Dec–Feb ("záhony spí pod sněhem");
  birds from `IMAGE_SETS.birds` visit the feeder and she stalks them; dárky (pírko, lísteček, šiška).
- **Toulky (Etapa 4):** "Pustit ven" starts a walk of 2–8 h (seeded); with the cat flap (bond 190; `install: true`: buying
  it puts it in the předsíň door at once, repair installs it for older saves that own it) she also goes out by
  herself while the player is away; returns with a postcard (`IMAGE_SETS.nachod` item, no repeat until all 42 are
  collected; Czech text "Byla jsem u …"), a dárek or nothing. On a walk she snacks at the neighbours': food falls at
  half the home rate (user's wish 2026-11-17; she never comes back early because of it) and every `back` after a walk
  has `begs: true` when the player sees her come back (an advance of up to an hour; back during a long absence: false,
  2026-11-17 review): she acts starving whatever her hunger, the UI sends her to the bowl to beg ("dělá, že celé dny
  nejedla"); with food in the bowl she eats by the usual rules. Credits screen `#screenCredits` lists photo authors and
  licenses (copy from games/mahjong or games/pexeso).
- **Visitors:** neighbour cats Mourek, Líza, Bivoj, Čiperka, Pacička, Rambo, Šedivka, Fousek (recoloured rig, each a
  trait); they come to the garden when a bowl or cushion is placed there; friendship 0–5 hearts.
- **Album:** photos taken with the in-game camera (stores pose + scene + date, redrawn, not pixels; each with its own
  `id` from the counter `st.photoN`, never its time, which a clock set back makes the same for several), postcards,
  visitors, deník. At most 200 photos; the Deníček shows the newest 24 and "Ukázat starší fotky" adds 24 more each tap.
- **Shop toys:** myška se šantou (base mouse, fun +15), míček s rolničkou (base ball, +10), udice s peříčkem (base
  feather, +10) take the place of their basic toy in the tray once bought; a tap on the tray toy switches between the
  two. They play like the basic toy (her favourite counts for its kind) with the bonus.
- **Room:** furniture by drag (škrabadlo, pelíšek, parapet s polštářem, kočičí strom, krabice, koberec, lampa),
  unlocked by bond + bought with pamlsky; positions saved; the window shows season and day phase.

## 8b. Návštěvy 2 (Phase A, user's decision 2026-11-13)
Visitors live in the garden and do things together with Koxa; Koxa has her own friendship with every cat. Phase B
(below) adds the player's interactions with a visitor; Phase C kittens visiting (no adoption).
- **Programme (engine):** `st.visit.act = { kind, since, with }` (`E.VISIT_ACTS`). Alone (`with: null`): `arrive` (on
  the fence, first minutes), `wander`, `drink` (the pond; never in winter), `bench`, `tree`, `nap`, `bowl` (only with
  the miska pro návštěvy). Together (`with: 'koxa'`, only while she is in the garden, awake, not up the tree, on the lap
  or held): `greet` (always the first one), `standoff` (instead of greet while Bivoj has under 3 of her hearts, Rambo
  under 2; it ends by one of them walking away and then only solo acts follow for that visit), `chase`, `wrestle`
  (playful, curious, bold cats from 1 heart, Čiperka at once), `groom`, `snuggle` (from 3 hearts; snuggle also next to
  her when she sleeps in the garden). An act lasts `min` minutes plus an exponential time (`rate` per minute), drawn
  once from its start (`st.seed` and `since`), and the next act is picked from the same start: the programme gives the
  same acts at the same moments whether `advance()` runs every 10 minutes or every 200 ms while she is stroked, and it
  never draws from `st.n`. The greeting comes about 3 minutes after she could first greet (`st.visit.ready`). Joint
  acts change her mood and needs (`fx`, split at the moments the acts change). Leaving the garden ends a joint act at
  once; the visit ends exactly at `until`.
- **Her hearts (`st.visitors[id].pal`, 0–5 in quarters):** +¼ for each joint act except a standoff, at most +½ a visit;
  `reaction()` uses them. The player's hearts stay `friend`. Feeding or stroking a visitor while she is awake in the
  garden raises hers too.
- **Events:** `visitAct { id, kind, with }` (watching only; always when she leaves the garden), `palUp { id, pal }`,
  `found` for the diary entries palFirst, palGroom, palSnuggle (palFirst whenever she has 3+ hearts at a joint act, so
  an older save with the player's hearts finds it before grooming or snuggling).
- **UI:** the visitor is a mover like Koxa (`#visitors`, one box per cat, the same size; walks, trots and runs with the
  leg cycle matched to the speed, jumps on and off the fence, the bench and the tree; goes round the pond). Each act is a
  small looping scene; joint scenes drive Koxa through a long `visit` act (`K.act`), so carrying, care, the lap or petting
  interrupt them cleanly and the visitor waits for her. Distances from the art's "Pózy pro dva": sniff 172, arch 190,
  lickOther 80 (loaf) / 90 (sideLie) / 100 (sit), sideLie 152, swipe 116 / 150, run 184 (art units). The one with the
  lower feet is drawn in front (the licker when they are level). A toast names each kind of joint act the first time ever (§11a); palUp says "Koxa a Líza:
  ♥♥♥ – jsou kamarádky". Deníček and the visitor's menu show both: "Ty ♥♥♡♡♡" and "S Koxou ♥♥♥♡♡".

- **Only what she perceives** (user's wish 2026-11-17): a visitor's mood effect (`VISIT_MOOD` or the joint act's) applies
  only while she is in the garden (with the player or alone) or awake at home once she noticed it; asleep in the house
  or out on a walk nothing. `st.visit.noticed` (a moment, 0 = not yet): in the garden at once; awake at home at the
  arrival she sees it through the window with 60 % (morning, day), 40 % (evening), 20 % (night) (`visitor { noticed }`),
  else she hears it about 10 min later (exponential from the arrival, `visitorNoticed { id }`, watching only, only while
  awake at home); `health().visitNoticed`. The UI sends her to the window only once noticed. (The engine does not know the
  room, so "likelier in the living room" is left to the UI.) Measured: 43 of 66 daytime arrivals seen at once while awake,
  none while asleep.

### Phase B: the player and the visitor (engine 2026-11-13)
New randomness only from `rndSeed` keyed on the moment (salts 30, 31), never `st.n`; nothing depends on the step of
`advance()` or on how often an action is called.
- **Stroking with a finger:** `strokeVisitor { id, region, along, speed }` (Koxa's region ids). `E.VISITOR_LIKES` /
  `E.visitorLikes(id)` = `{ likes, dislikes, gentle, max, text }`: Mourek head, ears (not the belly); Líza only head and
  chin and only gently (≤ 500 px/s; everything else disliked); Bivoj back (not belly, paws); Čiperka everywhere but the
  tail; Pacička chin (not tail); Rambo the root of the tail (not belly, tail, paws); Šedivka back (not paws, tail);
  Fousek ears and chin (not paws). There is no "cheeks" region: chin and ears stand for them. A stroke slower than
  120 px/s is not noticed; faster than `max`, against the fur or on a disliked spot = `visitorDislike { id, region, why:
  'fast'|'against'|'region', away }` and no friendship; Líza under 2 hearts runs off (`visitorLeave` 'shy'), with 2+ she
  moves away a bit (`away: true`); Rambo under 3 hearts swipes (`visitorHiss { id, region }`, −¼ heart once a visit), and
  under 2 hearts he swipes even at a neutral spot in half of the minutes (the same answer for a whole minute). Liked
  (along the fur) = the trait's gain +¼ and the cap +1½ a visit; neutral = the trait's gain, cap +1. Without a region
  (the menu's Pohladit, or an unknown region) as in Phase 5. **Friendship from strokes counts once a minute** however
  many strokes come (`st.visit.pet`); the other strokes still purr.
- **Treat from the hand:** `treatVisitor { id }`: 1 pamlsek, once a visit (`st.visit.treat`), friendship as food by trait
  (greedy +1, others +½), counts as fed today. "Nemáš žádné pamlsky." / "Pacička už pamlsek dostala."
- **Feather for two:** `playVisitor { id, caught }`: one game a minute ("Čiperka si chvilku oddechne."), +¼ heart (at most
  +½ a visit, `st.visit.play`, `playGain`); when Koxa is with them in the garden she plays too (fun +12 if she caught it,
  else +8, energy −3, +¼ of her hearts within the Phase A cap), otherwise `caught` is always 'visitor'.
- **Jealousy:** after a stroke that counted, a treat, or a game the visitor won, while Koxa is in the garden, awake, not up
  the tree, held or on the lap, from bond level Známá: 40 / 30 / 20 % (her hearts for that cat under 1 / 1–3 / 3+), at
  most once every 20 min (`st.jealousAt`). `st.jealous = { since, id }`, event `jealous`, mood −5 meanwhile; stroking or
  scratching her within 2 min = `jealousOk` (love +4), else at 2 min `jealousEnd` (love −4). When she cannot be
  stroked for it any more (falls asleep, goes or is let out, climbs the tree, leaves the garden) it just passes: no
  event, no dip.
- **Sleepover:** `invite { id }`; `E.canInvite(st, id, now)` = `{ ok, reason }` for the button. Only the cat visiting
  now, 5 of the player's hearts, 3+ of Koxa's, 18–22 h, Koxa not out and not up the tree, one a day (`st.invDay`).
  Invited from the garden, Koxa comes in with the guest (`leaveYard` 'house'), so the night is in the house.
  Refusals: "Pacička ještě není tak velká kamarádka." / "Mourek ještě není tak velký kamarád.", "Koxa a Šedivka ještě
  nejsou kamarádky.", "Pozvat na noc jde jen večer (od 18 do 22 h).", "Dnes už u nás jedna návštěva spala.", "… tu teď
  není.", "Koxa je venku.", "Koxa je na stromě.". The visit ends (`visitorLeave` 'inside'), `st.guest = { id, since,
  until, slept }` with `until` = the next 7:00 (never over 14 h), `guestIn`, the diary entry `sleepover` ("Koxa měla
  poprvé návštěvu na noc: Šedivka."). No garden visits meanwhile; the guest is in the living room (strokes only, no
  hearts; other actions "Šedivka je u nás na noc. To počká do rána."); Koxa's mood +5 while she is in the house (not
  out, not in the garden). When Koxa sleeps in the house (never in the garden) and has
  4+ hearts they sleep together (`guestSleep` once, love +3 and energy +1 an hour). At `until`: `guestOut { id, slept }`
  and +¼ heart of each. A long absence ends it in the morning as usual; the clock moving back moves it along.
- **Photos:** a photo record may have `vpose` (≤ 20), `vx` (0–400, whole), `vflip` (only true) — only with a visitor —
  and `nokoxa` (only true). `visitor` = the visitor when the garden (or the bench lap) is photographed, the guest for
  the living room (never for the lap indoors). A photo on the lap keeps her there. With Koxa out (or `nokoxa: true` from the UI) a photo needs a visitor in that place ("Na fotce nikdo
  není."). Older photos are kept exactly as they were.
- **UI (Phase B):** the Input block takes region ids as they are, so `hitRegion` returns Koxa's region or a visitor's as
  `v:<visitor>:<region>` (`catHit`: the cat in front wins where they overlap; a neighbour's coat size is scaled back).
  A finger stroke (and a scratch, as a gentle stroke) on a visitor goes to `strokeVisitor`; while the player is busy
  with a visitor it stays put (`holdVisitor`, like Koxa's `stay()`) and its scene starts again a moment after the last
  touch. Purring, ears back, a short step away (`away`), Rambo's swipe pose with a hiss, a heart over its head; a
  purr, an eaten treat and a caught feather have no text, what it likes is said once ever per cat, what it does not like
  and a hiss once a day per cat (§11a). The treat tray item also drops on a visitor (the pamlsek only: the tyčinka is Koxa's, "Tyčinka
  je jen pro Koxu."); a shy one (`gentle`, under 2 hearts) comes
  slowly (`creep` gait) to a hand held still near it for 1.5 s (never while the hand is over Koxa: her treat is hers)
  and backs off from a quick hand or a direct drop. The feather waved near a visitor on the ground makes it crouch (one
  up on the fence, a branch or the bench does not play); after 1.1 s both cats (Koxa when free in the garden) pounce and the one
  nearer the feather catches it (`playVisitor`); while the visitor rests (a minute) Koxa's own feather play works as
  before. Jealousy: Koxa trots to the visitor and does `rub` 104 art units from it, in front of it, then waits in
  front of the player (`K.place`) until `jealousOk` / `jealousEnd`. The visitor's menu shows its likes line and
  "Pozvat na noc" (dimmed with the reason from `canInvite`). The guest (`GZ`, its own mover in the obývák): calm things
  on the rug in the evening, sleeps on the křeslo (the rug when the player sits there), lies down beside Koxa (sideLie,
  `PAIR.sideLie`) when she sleeps in the obývák; at 7:00 it walks out toward the předsíň. Photos: `vx` = 200 + half
  the distance to Koxa (Koxa drawn at 400 − vx), or the visitor's own x when Koxa is not there (`nokoxa`).

### Phase C: kittens visiting (engine 2026-11-13; user's decision: kittens only visit, never a second cat at home)
New randomness from `rndDay` / `rndSeed` keyed on the day or the act's start (salts 40–52), never `st.n`; the litter does
not depend on the step of `advance()`.
- **Litters:** at each new local day (`newDay`) a mother — Líza, Čiperka or Pacička (never Šedivka: she is old) — whose
  player's hearts (`friend`) are 3+ may have kittens: from 7 days after `st.born`, 120 days after the previous litter,
  at most 3 a game, 10 % a day (salt 40; usually within two weeks), never on a night she sleeps over. The kittens are born
  at that day's midnight; the mother stays away 2–3 days (`st.litter = { mother, since, back, count }`, kept after the
  litter for the gap and the count) and then comes with 2–4 kittens. One father (a tom) per litter.
- **Kittens** `st.kits = [{ id: 'k1'…'k12' (litter j: k4j-3…k4j), mother, name, named, fem, coat, born, trait, solo }]`:
  `coat` = the mother's id (55 %) or the father's (a neighbour coat the art draws); `trait` = the mother's (30 %) or drawn
  (playful most likely, never old); `name` = a suggestion (Micinka, Packa, Kulička, Mourinka, Bětka, Fifinka, Ťapka, Žofka,
  Kapička, Lilinka, Mína, Čiča / Tygřík, Čertík, Mikeš, Šmudla, Drobek, Bobík, Fíla, Ťapík, Uhlík, Pepík, Mourínek,
  Kulíšek; never a neighbour's, Koxa's or a sibling's) until the player names it (`nameKitten { id, name }`, cleaned like
  her name; "Napiš koťátku jméno.", "Takové koťátko neznáme." for one never seen; a named kitten counts as met, so it
  stays among the neighbours' cats when grown); `solo` = its first visit alone. A litter is its block of ids (one mother,
  one birth; repair never merges two litters); when the clock moves back the kittens' `born` and `solo` move with it
  like the litter plan, so they keep their age. A kitten under 21 days never visits alone, under 60 days is never the
  guest (repair drops such a visit or guest).
- **Growing:** `kit` (the art's size) is 1 up to 2 days, falls to 0.35 at 21 days and to 0 at 60 days. Under 21 days the
  kittens come only with their mother (`st.visit.kits`; she is picked 3× as often then, never while away); from 21 days a
  young cat visits on its own (weight 0.6 each, all of them at most 3, against 1 for each of the eight: the total rate
  does not change); `kitGrown` at its first visit alone. A kitten (under 60 days) cannot be invited ("Micinka je ještě moc
  malá."), neither a mother with small kittens ("Líza má malá koťátka, musí být s nimi.").
- **Programme:** with the small kittens and Koxa awake in the garden, after the greeting: `kitPlay` (they pounce, pull her
  tail; fun up, energy down), `kitFlee` (she escapes up the tree in the picture, `st.yard.tree` stays; mood −4, no hearts;
  more often under 1 / 3 of her hearts with the mother and when she minds belly rubs, `st.traits.bellyOk`), `kitGroom`
  (she licks one, from 3 hearts; love up). `act.kit` / `visitAct.kit` = the kitten partner (kitPlay, kitGroom), which gets
  the same quarter of Koxa's hearts as the mother.
- **The player and a kitten:** strokes, a treat and the feather as for any visitor, each kitten with its own minute,
  treat and caps (`st.visit.kp`); a small kitten likes strokes everywhere and never runs off or swipes; a young cat
  follows its trait (`visitorLikes(id, st)`).
- **API:** `E.visitor(st, id)` = `{ id, name, trait, fem, coat, kit, mother, ageDays, small }` for the eight and the
  kittens (use it instead of `E.VISITORS[id]`), `E.visitorIds(st)`, `E.kitsNew(st)` (unnamed kittens seen: the
  "Koťátka!" dialog), `album().kittens`, grown kittens in `album().visitors`; events `kittens { mother, n, ids }` (a
  litter's first visit with its mother; not `litter`, the litter box; `alone: true`, n 1, ids [itself]: a young cat that
  nobody saw while small comes on its own the first time), `kitNamed { id, name }`, `kitGrown { id }`, `visitor` /
  `visitorLeave` with `kits`. A garden photo with the mother stores her small kittens (`kits`). Deníček: `kittens`
  ("Líza přivedla na zahradu koťátka: Micinka, Tygřík a Packa.", or "Na zahradu poprvé přišla Žofka, koťátko
  Lízy." when the first kitten seen came alone) and `kitGrown` ("Micinka už chodí na návštěvu sama.").
- **UI (Phase C):** every text takes the name and gender from `E.visitor(st, id)` (`VIS`). A mover knows its `coat` and
  `kit`; the box stays the grown cat's size (the art draws a kitten `kitScale(kit)` big round its feet), anchors from
  `kitAnchor`, REACH scaled by its size, the leg cycle quicker by its size, hit regions from `A.regions` with its kit (no
  extra scaling), `v:k1:head` region ids. All cats are ranked by their feet for the z-order (19, 18 … 12 behind Koxa,
  21, 22 … 25 in front, floor toys 10 and drop rings 11 under every cat, the fly 26, the laser dot 27; a kitten beside its mother in front of her; `zf: 'top'` for the kitten she washes). The small kittens
  (`VZ.kids`) each have a little brain (`kidTick`): follow the mother (walk after her one by one, sit at ±64 art units),
  sleep curled against her when she naps on the ground, tumble, pounce at a sibling (it rolls on its back), chase one,
  climb onto the bench to her and sometimes topple off, drink in front of her, wait under the fence or tree when she is up
  there. With them she comes in and goes out through the gate (they cannot jump the fence). Scenes: `kitPlay` (Koxa sits,
  the partner kitten in `tailCatch` 96 art units behind her on her tail side; then she loafs and it pounces at 100; then it
  tumbles beside her; the distances grow with a bigger kitten by how far its paws reach, from its regions), `kitFlee` (she
  runs to the tree, jumps up and lies on the branch; the kittens wait under the tree, one standing up at the trunk; the
  mother sits on the lawn), `kitGroom` (the kitten sits in front of her chest, a little behind, drawn in front; her
  lickOther tongue (`A.mouth`) on the top of its head (`A.regions` head) at its own size; then it lies beside her). The
  "Koťátka!" dialog never opens by itself: while kittens without a name are in the garden the hint line asks for a tap,
  and a tap on one of them opens it for all (after "Později" a tap opens the kitten's menu that day): a drawing,
  a name field (prefilled with the suggestion, 20 characters, an empty one dims Pojmenovat: "Napiš koťátku jméno.") and
  kočička / kocourek for each; "Později" puts it off for the day (`kitAsk` in the save). A kitten's menu: "koťátko Lízy,
  4 dny" (later "dcera / syn Lízy"), both hearts, Pohladit, Dát pamlsek (small ones; Nakrmit for the young), Přejmenovat,
  Pozvat na noc dimmed with the engine's reason. Treats and the feather go to the cat they are dropped / waved at (the
  nearest one on the ground that is not resting); a dragged treat rings every cat, each ring as big as the cat, the one
  under the finger lit. Photos draw the stored `kits` beside the mother (the side away from Koxa
  first) at the size they had then. Deníček: "Koťátka" (kittens still growing), grown ones among "Kočky od sousedů" with
  "dcera Lízy". Test hook: `forceKittens(mother, kind, days, n)`, `visitor.kids`, `movers`, `moverPoint(id)`,
  `visitorStrokePath(region, against, id)`, `holdVisitor(ms, id)`, `kittenDialog()`, `visitorMenu(id)`.

## 8c. Anička (Phase 4, user's decisions 2026-11-21; numbers: `KID`, `KID_ACTS` in src/engine.js)
**Who:** Anička, paní Nováková's granddaughter (about 6–7), comes to see Koxa in the garden and in the house, like the
neighbour cats. She has her **own slot `st.kid`**, never `st.visit`: the cats' visits, their repair, the album rows and
their tests stay as they were. New randomness only from `rndSeed` keyed on the hour or the moment (salts 100–111),
never `rnd(st)`: one long advance, many short ones, a reload and `advance` with a probe give the same visit (tested).
- **State:** `st.kid = { visits, friend (0–5 in quarters: how much Koxa likes her), met (her first visit, ms; 0 = never),
  day (local day key of her last visit), owe (no longer used, 0, §8d), diary { kidFirst?, kidLap? } ('garden' | 'house': where it
  happened), visit }`; `visit = null | { since, until, where: 'garden' | 'house', act: { kind, since, with: 'koxa' |
  null, out? }, fx: { love, fun, energy } (what this visit changed so far, absolute), fg (liking gained this visit),
  play (the last feather game, ms), talk (the last line, −1), noticed (ms, 0 = not yet), carried (when last in her arms, 0 = not this visit) }`.
- **When:** 13:00–18:30 local time (`KID.from`, `last`), home by 19:00 (`home`), at most one visit a day. Every hour
  slot has a seeded moment (salt 100) and a seeded chance `KID.p` 0.042 (salt 101), ×6 while the player is there, ×0.25 while not (§8d). Never
  while a cat visits (also not before a cat that ended in the same step has gone) or a guest sleeps over, and no cat
  comes while she is here. Measured: 0.33 visits a week while nobody watches (80 weeks; 1.27 before 2026-11-25), about 2 a
  week to a player who opens the game 3× a day (§8d); every one in the window, 30–60 min.
- **Where:** rain, a storm, snow or a real frost (§12f): she rings and plays on the rug in the obývák (`'house'`);
  otherwise through the gate into the garden, or inside anyway with `KID.inside` 0.2 (salt 102). Measured: inside on
  20 of 82 fair days.
- **How long:** 30–60 min (salt 103), cut at 19:00; the last 30 s (`KID.leave`) are `leave`, then she goes home
  (`kidLeave 'called'`: "Babička volá – Anička jde domů."). Rain on a garden visit sends her home (`'rain'`); a broken
  save at night ends it (`'called'`); an absence over 72 h ends it (`'away'`) and drops `st.due`.
- **Koxa notices her:** at once when she is where Anička is and awake (in the garden with the player or alone there;
  the bell in the house); awake in the house while Anička is in the garden, an exponential time with a mean of 5 min
  after the arrival (salt 104): `kidNoticed` (watching only).
- **Acts** (`KID_ACTS`, a programme like the cats': each act ends at a moment drawn once from its start, `min` + an
  exponential time with `rate` per minute, salt 107, and the next is picked at that moment; fx = Koxa's needs per hour
  while together, mood = her mood meanwhile):

  | Act | With | min / rate | Mood, fx | What |
  |---|---|---|---|---|
  | `arrive` | — | 0.25 / 6 | | through the gate / at the door |
  | `call` | — | 0.4 / 2 | | "Kočičko!": Koxa is not there |
  | `ribbon` | either | 0.6 / 2 | +6, fun +30, energy −8 | the ribbon on a stick, alone or Koxa chases it |
  | `stroke` | Koxa | 0.5 / 2 | +6, love +12 | she strokes her |
  | `carry` | Koxa | 0.4 / 2.5 | +4, love +10 (`held`); −4, love −4 (`wriggle`) | she holds her; `out` drawn at the start (salt 106): Koxa wriggles free after 12 s |
  | `lap` | Koxa | 1.5 / 0.7 | +8, love +6, energy +12 | Koxa on her lap (the armchair, the bench, the floor), sleepy or not, may fall asleep there |
  | `wait` | Koxa | 4 / 0.15 | | Koxa sleeps: she whispers and waits, **never wakes her** |
  | `hide` | Koxa | 1 / 0.5 | −8, love −4 | Koxa refused her: up the tree (garden) / under the armchair (house) |
  | `letBe` | — | 0.75 / 1.2 | | Koxa said no or wriggled out: Anička leaves her alone |
  | `leave` | — | 0.5 / – | | bye, out through the gate / the předsíň |

  Together (`with: 'koxa'`) only while Koxa is where she is (`koxaPlace`: the garden with the player or alone there,
  the house; on a walk nowhere), not on the player's lap, not held and not hiding (hide and seek, §14.1: she does not start one while Anička is here); `hide` even up the tree, the rest not; `lap` and
  `wait` also asleep; `stroke`, `ribbon`, `carry` only awake and not sulking or cross. When that stops (Koxa went,
  fell asleep …) the act becomes `wait` (she sleeps there) or `call`.
  **The next act:** Koxa not there → `call` or `ribbon` alone (salt 108; never two calls); asleep → `wait`; after a
  `hide` or a wriggle → `letBe`; then Koxa may **refuse** (salt 109): chance `KID.refuse`
  0.05 / 0.15 / 0.3 by temper (playful, huffy, touchy) + 0.25 grumpy / 0.35 sad − 0.04 × liking; sulking or cross
  always. A refusal is `hide` when touchy, grumpy, sad or cross, else `letBe`; after a `letBe` Anička tries again.
  Otherwise a joint act by weight (salt 110): stroke 3, ribbon 1.5 (energy ≥ 20), carry 2 (liking ≥ 1, else 0.7;
  not again within `KID.carryGap` 5 min), lap
  4 (liking ≥ 1, else 1.5) when sleepy (energy < 60 or her nap due within 30 min), else `KID.lapAwake` 0.8 (0.3); never
  the same joint act again. The acts are short since 2026-12-24 (the user: "not machine-like"; before, a stroke took 6
  and a ribbon 8 min). Measured on 45-min house visits: Koxa stroked 24 % of the time (about 11×), the ribbon 19 %, on
  the lap 26 % (about 4×), carried 7 %, let be 12 %, hiding 11 %; a player who watches 10 min sees about two strokes, one
  ribbon or carry and often a lap. Wriggle chance
  `KID.wriggle` 0.15 / 0.35 / 0.6 by temper + 0.3 grumpy or sad − 0.08 × liking.
- **Caps:** each of Koxa's needs changes at most `KID.cap` (love 12, fun 20, energy 10) a visit (`V.fx`, the feather
  included). Her liking +¼ (`KID.step`) for each good act together (stroke, ribbon, carry held, lap, the feather), at
  most +½ a visit (`perVisit`); `kidUp { friend }` at each whole heart. A joint act's mood is in `moodValue()`; her
  payback (§13.3) waits while they are together.
- **Hide up the tree:** in the garden with the player (`st.yard`) she really climbs it: `st.yard.tree` is set and
  `climbStuck { kid: true }` ("… utekla před Aničkou na strom a neumí dolů! Zavolej ji, nebo ji podrž a sundej.").
- **Events:** `kidArrive { where, bell, noticed }` (always; bell = the house), `kidAct { kind, with, out?, hide?:
  'tree' | 'chair' }` (watching only), `kidLeave { reason: 'called' | 'rain' | 'away', where }` (always), `kidNoticed
  { where }`, `kidUp { friend }`, `climbStuck { kid: true }`, and for the player's actions `kidTalk`, `kidPlay`,
  `photo { n, kid: true }`.
- **The player's actions** (whatever Koxa does: on the lap, out, up the tree, nothing of hers ends; refused
  `kidNotHere` "Anička už odešla domů." when she is not here):
  - `kidTalk` → `kidTalk { line (0–5, salt 111, never the same twice in a row), act, koxa, asleep }`; the UI picks the
    line set: with Koxa, alone ("Kočičko, kde jsi?"), or whispered when Koxa sleeps ("Pššt, spinká…").
  - `kidFeather { toy?: 'feather' | 'featherWand' }` → `kidPlay { toy, koxa }`: when Koxa can play along (`ribbon`
    rules, energy ≥ 10) fun +12 (+ the toy's bonus), energy −3, liking +¼, all within the caps; one game a minute, else
    `kidResting` ("Chvilku počkej, s peříčkem si teď hrály."); the wand only when owned (`toyNotOwned`).
  - `kidPhoto { pose?, kpose?, room?, nokoxa? }` → a photo record with `kid: true`, `kpose` (≤ 20 chars, her pose), `room`
    garden or living, `nokoxa` when Koxa is not with her; it shares the album's 200 and `deletePhoto`.
- **Album:** `album(st).photos` leaves her photos out; `album(st).kid = { met, visits, friend, hearts, photos }` (null
  until she first came). **Deníček** (after the cat entries, 25 entries in all): `kidFirst { where }` ("Poprvé přišla
  Anička, vnučka paní Novákové. …"), `kidLikes` (liking ≥ 3, `KID.likes`: "{n} má Aničku ráda."), `kidLap { where }`
  (the first lap act: "{n} usnula Aničce na klíně na lavičce na zahradě / u tebe doma."). Measured: kidLikes
  after about 6 visits, kidLap after 4.
- **Repair:** `fixKidVisit` keeps a visit only with valid times (`since ≤ t < …`, at most 60 min long) and a known
  place; an unknown act or one whose `with`/`out` does not fit becomes `call` alone; `fx`, `fg` clamped to the caps.
  No visit of hers next to a cat's visit or a guest; `visits` ≥ 1 and `met`, `day` consistent with a visit; `owe`
  0; the diary places only for found entries. `shiftTimes` moves her visit, `met`, `day`, `st.due`, `st.openAt`.
  `E.kid(st)` = `{ here, where, act, with, out, since, until, actSince, actUntil (when the act ends), koxa (together now), noticed, friend, hearts,
  visits, met }` for the UI; `E.KID`, `E.KID_ACTS`.
- **Art:** `A.girl(pose, opts)`, side view, the flat style of paní Nováková (two braids with bows, a dotted dress with
  a sash, puffed sleeves), viewBox 240 × 340 (`A.girlBox`), about twice a sitting Koxa, anchor between her soles
  (120, 330). Poses `stand`, `walk` (legs and arms by CSS, `--kx-step` = `A.girlStride` / speed: no gliding), `crouch`,
  `bend` (half-way down, about 130 ms between a standing and a low pose), `back` (from behind, her hands clasped),
  `front` (facing the player: turning round, `hug` = Koxa before her),
  `sit` (the bench; `o.floor` cross-legged on the rug; `o.lapCat` the arm round a cat), `hold`, `ribbon` (fluttering by
  CSS), `wave`, `call`, `whisper`; options `nod` (-20..20°, + down), `tiptoe` (`stand`, `back`: once), `palm`, `grab`
  (both at `reach`, never further than her arm), `rest` (`crouch`), `chair` (`sit`: the shins hang and swing, still with
  `lapCat`), `hold` (`walk`, `bend`) and `hug` (`hold`): both arms round Koxa below her cheeks (plain `hold` puts the arm
  over her face). In-betweens: `bend` `lift` 1, 2 (picking up), `sit` `hug: true` (Koxa upright before her knees), `'low'`
  (just above the lap). `ribbon`: true (`walk`, dragged) or `'hide'` (`stand`, behind her back). `A.room({ open: true })` =
  the hall door / the garden gate open. She sways and nods a little all the time (`--kx-sync`). `o.layer: 'body' | 'arm'` so a cat in her arms or on her lap sits between the two.
  `A.girlPoints(pose, opts)` = `{ anchor, head, mouth, hand, lap, hold, ribbon }`; `A.girlLapCat` = the curled cat's
  size on her lap. In `art.html`.
- **UI: a child, not a machine** (user's wish 2026-12-24; `KZ`, `KD`, `BEATS` in index.html). The engine says that she
  is here, which act runs and whether Koxa is with her; the page makes a **beat** of it: a list of steps (walk, turn,
  crouch, offer the hand …), cancelled as a whole. Nothing of it is saved.
  - **She has a place** (`KD.room`, x, y) also while the player looks at another room; the mover only shows it. In the
    house she walks through all three rooms: in at the předsíň door after the bell, to Koxa, and out the same way.
    After the wave she goes
    to Koxa and offers her hand. `KP` has her points, `KSEAT` the armchair and the bench, `kdFree` where she may stand (not on or behind a thing, not
    at the bowls or the litter box, not under the camera button). She walks behind the cat bed and round Koxa (`kdGo`; planned again when Koxa has moved),
    makes a step or two without turning (`KD.back`: the legs go backwards), and whoever's feet are lower is in front (`kdOrder`).
    The door or the gate is ajar while she comes and goes (`roomOpts().open`).
  - **With Koxa:** Anička finds the distance (`KOXA_D` 110 between their feet, `kdBeside`), Koxa stays as she sits; only
    without room beside her does Koxa go a little further. The hand is held out: Koxa looks, leans to it, smells it and
    blinks; not again within 30 s of having been together (`TOUCH_MS`). **Stroke:** Koxa lies down, the hand goes slowly
    along her back, with rests in which she answers (`PURRS`); after about half a minute Anička only sits by her a while.
    **Ribbon** in turns: Koxa stalks and pounces, Anička hides it behind her back, Koxa holds it; after about half a
    minute they move to another place, the ribbon trailing; after a minute she puts it away and sits down by Koxa. **Carry:** a stroll to the window or a few steps, and again,
    until the engine's next act wants Koxa on the floor (`kdDown`) or on the lap (straight from her arms); `wriggle`: down
    at once, Koxa goes off and washes. **Lap:** the armchair in the obývák, the bench in the garden, else the floor; awake
    Koxa does something small every few seconds (`LAP_LIFE`) and once a minute something bigger (`kdLapBig`); she falls asleep where she lies (`lapSleep`, no
    `sleepShow`), awake she jumps off in front of Anička, in her own size, when the act ends. When the player sits down on
    that seat, Anička gets up and steps aside (`kdAside`); Koxa dropped on it lands beside it.
  - **In her arms nothing slides or pops:** `kdWith(pose, options, ms)` changes her pose and Koxa's place at the same
    moment, both read from `girlPoints`: up `crouch grab` → `bend lift 1` → `bend lift 2` → `hold hug`, turning over
    `front hug`, sitting down over `sit hug` and `sit hug low`; the same backwards.
    **Hide:** Koxa runs to the armchair, Anička is sad for a moment and does not follow. **letBe:** Koxa goes and sits with
    her back to her, Anička keeps 130 units away, or goes to another room.
  - **Around:** she comes after Koxa to another room; while Koxa eats or drinks she crouches in the kitchen far from the
    bowl; by a sleeping Koxa she whispers once in 150 s. **Alone:** the window, the Christmas tree, the rug, the armchair,
    the bench, the pond, the ribbon; never the same twice running, never over Koxa (`kdFar`).
  - **The player always wins:** `kdWatch` (every 250 ms and right after every refresh) sees when Koxa's `kid` act is gone or
    she is not free (`kidKoxaFree`): `kdYield` takes the hand off at once, her eyes follow Koxa, a step back, and she watches until
    Koxa has been free for 4 s. A stroke of the player takes away only the hand; in her arms and on her lap both may stroke her.
  - **Koxa's part** is one `K.act` of kind `kid`; `releaseKidKoxa` is the only way out of it. `d.lift` moves her in
    somebody's hands (`liftTo`: no steps, no jump of hers); `K.napPlace` is where she was laid down asleep.
  - **The goodbye** starts at once (Koxa asleep on her lap: as late as there is time): a last stroke when there is time, one wave, out by the door or the gate; Koxa looks after her or
    (liking ≥ 2, by chance) walks to the door. In the rain she runs. `kidTimer` ticks when an act ends, so nothing is late; the message comes with her wave.
  - **The way in** is always shown to a player who is there, also when the engine's step came up to 30 s late (`kdEnter`; a
    tick at the moment she is due after an opening). During Cukr, káva, limonáda she stays out of the room, or outside.
  - **A gap, a reload, a page hidden for over 20 s:** `kdSettle` puts her at once where the act has her; a shorter look
    elsewhere changes nothing; hidden on her way out: she is gone. A dialog stops her after the
    running step. Reduced motion: she fades from place to place, no walk and no half-way pose.
  - **Not done:** she does not cross from the house to the garden with Koxa, does not carry her to another room, and does
    not walk round the pond.
  - The bell rings twice (`clink`) for a house visit; arrivals are notified wherever the player is; Koxa awake in the house
    who noticed her in the garden goes to the obývák window. Each kind of beat is toasted the first time it is seen
    (§11a, `kidTip`), when it really happens; `kidLeave` and `kidUp` too. A tap on her opens her menu: Koxa's liking as
    hearts, Promluvit si (a bubble; the lines by whether Koxa is with them or asleep), Dát jí peříčko, a bun, Vyfotit. The
    camera button with her in view takes her photo (in the room she is in). Album card "Anička", a help row.
  - **Test hooks:** `forceKid(where, kind, out)` (while she is here: her next act), `kidDemo({ where, kind, out, room, rate,
    manual })`, `kidStep()`, `kidBeat(name)`, `get kid`, `kidPoint()`. Tests: `tools/kocka-kid-test.js`.

## 8d. A visit the player sees (Phase 4b, user's wish 2026-11-21, rebalanced 2026-11-25; numbers: `OPEN`, `VISIT.watch` / `VISIT.away`, `KID.watch` / `KID.away`)
The user wanted a visit to come now and then just when the game is opened, so it is experienced at all, for the cats
and Anička alike. No system notifications: without a push server they cannot work reliably. After playing it the user
complained (2026-11-25) that the game mostly said "X byl na návštěvě" for visits missed while away, so since then the
visits mostly happen while the player is there.
- **`opened`** (the UI: at start, when the page is shown again after more than 10 min hidden (before 30 min), and on a
  `pageshow` from the back-forward cache; always right after `tick()` caught her up to now, and the engine never
  refuses it, whatever she does): nothing when a guest is due already (`st.due`), a cat or Anička is here, a guest
  sleeps over, or the last opening that drew was less than 1.5 h ago (`OPEN.gap`, before 3 h; `st.openAt`). The arrival
  would be 30 s – 3 min later (`OPEN.delay` 30–180 s, before 60–300 s; salt 113); a cat can come when neither now nor
  then is night or rain, Anička when her window allows (§8c). When nobody could come it does not count as a draw. Else
  `st.openAt = t` and with `OPEN.p` 0.6 (before 0.3; salt 112) `st.due = { who, at }`: Anička with 0.3 when both can
  come (salt 114, only her when no cat can), else a cat by `pickVisitor` (salt 115). No event: the guest simply comes.
  A second opening keeps it.
- **The due guest** comes in the step that holds `at` if it still can then (a cat: day, no rain, a valid visitor
  whose weight is not 0 and not a small kitten; no other visit, guest or Anička), else never (`st.due` is cleared in
  that step either way); its stay drawn with salt 105.
- **While the player is there** (`seen`: the steps of an advance of at most `SEEN` 10 min, i.e. the open game's own
  ticks) the hourly chances of a cat and of Anička are ×6 (`VISIT.watch`, `KID.watch`, before ×3); **while nobody is**
  (a longer catch-up advance, also the 10–60 min ones) ×0.25 (`VISIT.away`, `KID.away`), so a visit found on return is
  rare but still possible. The draws are the same as before (one `rnd(st)` per step for the cats, the seeded hour slots
  for Anička), only the rate changed.
- **Owed visits are gone** (2026-11-25): before, every visit while watched made the next unwatched one not come
  (`st.owe`, `st.kid.owe`) to keep the weekly total; with ×0.25 away that is no longer wanted. Both fields stay in the
  state at 0 (`repair` sets them so), so older saves load as they are.
- **Repair:** `st.due` only with `who` 'kid' or a visitor and `at` within the next 3 min; `st.owe` and `st.kid.owe` 0;
  `st.openAt` ≤ t.
- **Measured** (`tools/kocka-test.js`, a player who opens the game 3× a day for 10 min, 10 Koxas × 4 weeks, against the
  same Koxas nobody watches): a guest within 3 min of 56 % of the fair-weather daytime openings (360/641; before 31 %
  within 5 min), with the visitors' bowl 58 % (365/627); of the guests that came, the player was there for 87 % (415 of
  476; with the bowl 78 %); cats 9.82 a week (with the bowl 11.63), Anička 2.08. Nobody watching: cats 1.50 a week
  (before 5.45, ×0.28), with the bowl 3.00 (before 11.25, ×0.27); Anička 0.33 (before 1.52, ×0.21).

## 9. Holidays (date → props, texts)
Advent 1.–23.12 (věnec), Mikuláš 5.12 (punčocha), Vánoce 24.12–6.1 (stromeček; she knocks ornaments down),
Silvestr 31.12 evening (ohňostroj: she hides if `fear` = ohňostroj), Masopust (Easter − 47 days: maska),
Velikonoce Good Friday–Easter Monday (kraslice to bat around), Čarodějnice 30.4 (klobouček), Dušičky 2.11 (svíčka
v okně), Koxa's birthday = adoption day each year (dortík, bond +10).

## 10. Storage and the launcher link
- `games.kocka.state` = `{ v: 1, settings, st }`; settings whitelist `DEFAULTS = { name: 'Koxa', theme, vibrate,
  sound, mic, tilt }`; `st` validated field by field (bad field → default; Koxa herself is never reset by a bad field).
  `lifeId` names this life of hers ("Začít od začátku" makes a new one) and `revision` changes with every save: a window
  whose last save is no longer the stored one never writes again, it loads the new save at the next tap or return.
  `treatTransfer` = `{ n, day, taken }` | null is the receipt of treats already in `st` but maybe not yet taken off
  `games.kocka.treats`; it is settled first at the next opening, so a treat is never counted twice.
- `games.kocka.inProgress` = '1' while she wants something or is ill.
- `games.kocka.mood` = `{ name, mood, wants, ill, ahead }` written on every save (read by the launcher, link on only; the badge always). `ahead` = `[[time, mood, wants, ill], …]` is filled when the page is left: a copy of her moved on up to 48 h, every change of what the launcher shows.
- `games.kocka.treats` = `{ n, day, taken }` written by the launcher (link on): +1 to `n` per other game started from
  the launcher, at most 5 a day counting `n + taken` (a new day starts over); the game moves `n` into pamlsky when it
  opens or comes back (`pageshow`, visible again) and adds it to `taken`.
- `seen` in the state (next to `settings` and `st`, not a part of `st`): the one-time messages already shown, §11a.
- Launcher: Nastavení card "Koxa a ostatní hry" (switch, off by default) in `games.launcher.settings`; when on, a
  line under the header shows Koxa's icon, her name and how she is (a tap opens Kočka). "Smazat uložená data" also removes `.mood` and
  `.treats`. Other games are not changed.

## 12. User's feedback after the first playable version (2026-11-12)
The user played it and asked for: (a) a meow that sounds like a real cat, with many variants, never the same twice
in a row; (b) legs that move when she moves — never gliding or "flying" across the floor; (c) more rooms;
(d) sitting on a chair and having her on your lap to scratch her there — but she sometimes runs off, like a real cat.

### 12a. Sounds (Input)
Synthesized (still no files): a formant-based meow ("m-i-a-u": nasal onset, vowel glide i→a→u, pitch contour with a
rise and fall, slight vibrato and breath noise), and variants chosen by situation and randomized every time (pitch
±15 %, length, contour, loudness; never the same variant twice in a row): `mew` (short, kitten-like), `meow`
(normal), `demand` (long, insistent — hungry/thirsty), `plaintive` (sad, falling), `chirp`/`trill` ("mrrp?" greeting,
rolled r), `question` ("mrr?" rising), `yowl` (offended/scared, rare), `hiss`, `purr` (two-layer rumble with the
breathing rhythm in and out, intensity by mood), `nom` (eating crunch), `lap` (soft content murmur). API stays
`I.sound.meow(mood)` and adds `I.sound.say(kind)`.

Second voice (user's wish 2026-11-19: no recordings of the real cat; rebuilt 2026-12-24 after the user's wish for more
kinds of meow and several purrs that sound like a real cat): Koxa's calls are computed sample by sample into a buffer
(`callParams` → `synthCall`). The model was fitted to numbers measured on 31 calls of real cats and 14 real purrs (free
recordings from Wikimedia Commons, used only for measuring; none is in the project). Still no sound files.

| | real cats (quartiles) | before | now |
|---|---|---|---|
| pitch (median F0) | 516–618 Hz | 644–849 | 608–648 |
| pitch range of a call | 2.9–6.3 semitones | 5.6–8.2 | 3.2–4.5 |
| 500 Hz band (the fundamental) under the strongest | −21 dB | −18 (mew, meow 0…−10) | −22 |
| 5 / 6.3 / 8 kHz bands (full-band recordings) | −22 / −23 / −29 dB | −21 / −42 / −60 | −17 / −20 / −25 |
| harmonics to noise | 13–20 dB | 18–20 | 14–16 |
| loudness roughness (5 ms) | 1.5–1.9 dB | 0.7–1.1 | 1.0–1.3 |
| purr: likeness of neighbouring pulses | 0.4–0.93 | 0.24 (noise) | 0.50–0.80 |

What follows from it, keep it when tuning: the fundamental is weak and the harmonics at 1–3.3 kHz carry the call; a soft
murmured "m", then the mouth opens within some 20 ms; the pitch moves little and unevenly, no regular vibrato; the
loudness sinks through the call; highs up to 10 kHz while the mouth is open, none while it is closed. All kinds are one cat (the same
formants, pitch home about 600 Hz): they differ in the pitch line, the mouth, the length and the breath.

Kinds (17 + hiss, purr, nom; the user listened to them on 2026-12-24 and found each like a cat, so their parameters stay as they are; `mek`, `broken` and `silent` were weird and are gone) and when they are used (`VOX` in the main script picks one that fits the moment, never the call she made last;
how often she speaks did not change): `greet` "mrrau" (the player comes, she comes home), `trill`, `chirp` (picked up, play, birds),
`chirrup` "mrk-mrk-mrk" (birds, coming when called, joy), `question` (a tap), `mew`, `meow`, `double` "mňa-au"
(talking, at the bowl), `long` (hungry, wants in from the garden), `beg` (two or three short rising ones at the bowl), `demand`,
`plaintive`, `sleepy` (now and then instead of an evening yawn, about as loud as the yawn),
`mm` (on the lap; after about one meal in three, quietly), `lap`, `grumble` "mrou" (a mild protest, most of the grumpy ones), `yowl` (offended, rare).

Purrs (`PURR`, `PURR_PULSE`, `purrSteps`; `I.sound.purr(on, intensity, { kind, pulse })`): the user listened to twelve purrs and
found two like a cat (2026-12-24), so only those two are in: `content` (the calm one, default), `happy` (the deep one with a long breath
out: a favourite spot, a reunion, catnip, and with the swell when she kneads) and `sleepy` (the calm one 2 pulses a second slower,
longer breaths, quieter: asleep or ill). Do not add a third recipe and no noise bursts. A purr is a voice, not noise: each pulse is
nearly the one before (likeness 0.8 and 0.5 as in the real cats; the rejected noisy purr had 0.24), about 27 a second and uneven, it
never stops between breaths, only thins for 0.1 s. Each recipe rebuilds its pulses from the levels and phases of the
harmonics of an averaged pulse (`PURR_PULSE`), measured from two recordings on Wikimedia Commons, both CC BY-SA 3.0: "Cat in front of
open fire purring" by Parrot of Doom and "Felis silvestris catus purrs" by Tobias Puderer; credited in Nastavení (`kocka.purr.credit`)
and at the tables, which are under the same licence; no samples of them are in the game. The loop (about 22 s, 1 MB; the two
kinds heard last stay ready) is computed in pieces of a few ms; when nothing is ready yet she purrs a moment later. It leaves past the
limiter (its deep pulses would pump the other sounds) and sinks to a third while she speaks. The game chooses the kind once per purr and
stroking does not change it; it changes only when she falls asleep or wakes, and a calm one may grow into `happy`: at once when she starts to
knead (so kneading is always `happy` with the swell), or after 4 s on a favourite spot; always a cross-fade at the same point of the
breath. `purrWatch()` in the main script is the one place that ends a purr: when its time is over, she is not in view any more, she is cross, or
the player stands up from the lap; a fright, a blow-up, a bite or running off (`PURR_ENDS`) end it at once.

Hiss (`synthHiss`): high noise with a soft attack, often a spit first. Calls are rendered at half the device rate, one ready call per
kind (16 bits) prepared in idle time after the first tap. The neighbour cats keep the first voice as `I.sound.other` (`meow`,
`say(kind, { pitch })`, `purr`), so visitors never sound like Koxa; `I.sound.hush()` stops both purrs.
`tools/kocka-dev/feel.html` §7b plays both voices side by side; `tools/kocka-dev/sound-check.js` (run with Playwright's
`browser_run_code_unsafe`) measures every sound; `tools/kocka-input-test.js` checks every kind (pitch, length, peak, no clicks,
kinds distinct, the pulses of the purrs).

### 12b. Movement (Art + UI)
Walking is a real gait: legs cycle (at least 4 frames or a continuous CSS leg swing), the step rate follows the
speed, a small body bob; she faces the way she goes; moving toward or away from the viewer on the floor is still a
walk (slightly scaled by depth), never a jump. Jumps only up to / down from raised places (window sill, chair,
lap) with a crouch → leap → land sequence (`jumpUp`, `jumpDown` poses or frames), not the mid-air `pounce`.
`pounce` is only for toys. A trot/run for chasing the laser and toys. Where a low screen cuts the top of a room, she is
drawn smaller on the sill, the counter and the cat tree, so that her head is always seen (`raisedSc`). In a scene taller or wider than the 400 × 600 picture the walls, floors, sky,
ground, light and weather go on around it (art.js, comment at `SKY`).

### 12c. Rooms (Art + UI)
Three rooms, side by side; the player switches with arrow buttons at the scene's left/right edges (labelled with the
room's name) — no edge swipe (it would clash with stroking):
- **Obývák** (default): window with the sun patch, rug, **křeslo** (armchair) for the lap, pelíšek, toys.
- **Kuchyně**: food bowl, water bowl, a window, kitchen counter/stove (she may jump on the counter — "Koxo, dolů!").
- **Předsíň**: the door to the garden (cat flap later), the litter box, coat hooks, a shoe she likes to sniff.
She lives in all rooms: the UI decides where she is (wants food → kitchen, litter → předsíň, nap → pelíšek or sun
patch, else wanders), she walks out of one side of the screen and comes in from the other. When she is not in the
room you look at, the hint says where she is ("Koxa je v kuchyni") and the arrow toward her shows her face. Items
from the tray work only where their target is (food/water in the kitchen, scoop in the předsíň); dragging them in
another room says where to go. The current room and her room are saved.

### 12d. Lap (Engine + Art + UI)
In the Obývák tap the **křeslo** to sit down (the hint line and "Vstát" show it). If she is in the room, carry her onto your lap (or call
her: she may come and jump up by herself when her mood is good). The view switches to a **lap close-up** (your knees
from above, Koxa lying on them; regions for stroking/scratching as usual, a bigger cat so strokes feel close). On the
lap stroking and scratching count more (love ×1.5) and she purrs more readily. She stays a while and then, like a
real cat, may jump down and run off — seeded, more likely when she is hungry/thirsty/bored, offended, or after
"against" strokes or belly touches, less likely when sleepy and happy (she may doze off on the lap: then she stays
until woken). Engine actions: `lapOn` (refused/wriggle when she doesn't want it), `lapTick` driven by `advance`
(events `lapLeave {reason}`, `lapDoze`), `lapOff` (the player stands up). "Vstát" button leaves the chair.

### 12e. Outside: the garden is a place (user's wish 2026-11-12: "go outside", "a bit more complex")
The house has four places now: **Obývák, Kuchyně, Předsíň, Zahrada**. From the Předsíň the door leads to the
**Zahrada** (the player goes out too; the arrows include it; carrying her through it: §12g). The garden scene changes with season, day phase and
weather (rain in spring/autumn, snow in winter: she hates rain — comes back wet and grumpy, coat −; snow: paw prints,
she shakes her paws). In the rain she never strolls on the lawn (user's wish 2026-11-17): she runs between two
shelters, the step under the little roof of the back door (lying hunched, or sitting and meowing to be let in, with a
tip) and the tree trunk under its crown, ears back and grumpy, now and then shaking the water off; she naps and sulks
there too, no garden cushion, no birds, no tree climbing (the engine already skips presents and the tree in the rain).
The bench is too small to hide under. Only the picture changes: the engine still soaks her while she is out. In the garden:
- **záhony** (beds) from Etapa 3, pulled forward: dig/sow by dragging a seed packet, water by dragging the can once a
  day, harvest by tapping a ripe plant (crops from `IMAGE_SETS.produce`), **šanta kočičí** makes her wild;
- a **tree** she climbs (and sometimes can't get down: "Koxa je na stromě" → call her / reach up with a long press);
- a **bench** — sit on it and have her on the lap outside, like the armchair (§12d);
- **birds** at a feeder (drawings from `IMAGE_SETS.birds`) she stalks (crouch, tail twitch, chatter) and
  **butterflies** in summer she jumps at; she brings **dárky** (pírko, lísteček, šiška; never dead animals);
- the **garden gate**: she may slip out on a walk (toulky §8, postcards from `IMAGE_SETS.nachod`) when she is
  allowed out — the player decides with "Pustit ji ven" (only when bond ≥ 190 or the cat flap is bought later);
- the neighbour cats (§8 Visitors) come over the fence.
Outside together she gains fun fast and gets a little dirtier (coat −); leaving her alone in the garden is like
letting her out (`letOut`): `st.out = { walk: false }` for 1–3 h. Since 2026-11-17 she is shown **in the garden**, not
away (`health().gardenAlone`; `out` stays true, `walk` false; the `out` event has `garden: true`): the UI draws her
napping, sitting or stalking there (the engine keeps her awake and off the tree meanwhile). She never stays out alone
in the rain: on a rainy day she comes in with the player (`house`), and when it starts to rain while she is out there
alone she comes in by herself (`back { walk: false, rain: true }`). The house door (`letIn`) lets her in; going out to
her (`goGarden`) joins her (`garden { joined: true }`, the time alone is over); a call says "Koxa je na zahradě.". She
sees neighbour cats there (their mood effect applies, reaction never 'away'). Night: the garden is dark with fireflies in summer; she wants to go out at dusk.

### 12f. Počasí: the real weather (opt-in, engine side 2026-11-17)
The weather may mirror the real weather of a chosen city. The UI fetches Open-Meteo
(`hourly=weather_code,temperature_2m&past_days=2&forecast_days=3&timezone=auto&timeformat=unixtime`) and stores
`E.wxParse(json, cityId, fetchedAt)` with `E.setWx(st, wx)` (`setWx(st, null)` switches it off). The engine stays pure:
everything comes from `st` and the time, so `advance` with a probe still equals separate advances.
- **`st.wx`** = `{ city, at, h0, w, t }`: city id, fetch time (ms), the first hour (ms), one char per hour, whole °C per
  hour; 1–144 hours, hour i covers `[h0 + i h, h0 + (i + 1) h)`. Chars from the WMO code (`E.wmoChar`): 0–1 `c` clear,
  2–3 `o` cloudy, 45/48 `f` fog, 51–67 and 80–82 `r` rain, 71–77 and 85–86 `s` snow, 95–99 `x` thunderstorm, any other `o`.
- **Validation:** `wxParse` returns null unless the arrays have equal lengths of 1–144, the times are whole seconds
  exactly 3600 apart, the codes integers and the temperatures finite numbers in −80…60 °C; a null hour takes the
  nearest hour's value (the earlier on a tie) when at most a quarter of the hours are null. `E.wxValid(wx)` checks a
  stored series; `repair` keeps a canonical copy of a valid one and deletes a broken one (never a crash).
- **Fallback:** where the series does not cover the moment (before `h0`, after its last hour, no data, switched off),
  everything is seeded exactly as before (§12e; the same all day). With data the weather can change hour by hour:
  `weather(ms, st)` still answers `clear | cloudy | rain | snow` (`x` → rain, `f` → cloudy), so the behaviour code is
  unchanged. Callers that assumed "the same all day": the beds count as rained on when any covered hour 6–20 of that day
  rains (`x` too); without data the seeded day as before. The rest asks about the moment itself (the garden step, the
  sun-patch nap, coming in from the rain, visitors, the start of an absence).
- **`E.sky(ms, st)`** = `{ w: clear | cloudy | fog | rain | storm | snow, temp: °C | null, real }` for the art and the UI;
  without data the seeded weather, `storm` from 30 min before to 60 min after the seeded storm's thunder.
- **Thunder:** where the series covers the moment, the storm scare (`scared`/`curious { what: 'storm' }`, she leaves the
  garden) comes once per run of `x` hours, at a seeded minute 0–39 of its first hour (any month); the seeded summer
  storm day is ignored there.
- **Temperature effects, only with a known temperature** (no data: today's behaviour and balance): **frost** (≤ −2 °C):
  left alone in the garden she comes in after at most 30 min (`back { cold: true }`; the `out` event's `until` is capped
  when it is freezing already), and with the player in the garden she does not fall asleep there; **heat** (≥ 28 °C):
  water falls ×1.3, and a nap is never in the sun patch or on the window sill (her box or her bed). Constants: `E.WX`.

### 12g. Carrying her (user's report 2026-11-21)
Carried to the door, only the view used to go to the garden, not her; between the rooms she could not be carried.
- **The back door** (předsíň ⇄ zahrada): put her down on the předsíň door → `goGarden`, the view goes to the garden and
  she sits by the garden's door; put her down on the garden's back door → `goHouse`, she sits by the předsíň door
  (before 2026-11-21 this started a walk). Refused (she stays home / in the garden): she stays sitting at the door.
  **A walk starts only at the gate** ("Pustit ji ven"); the old single room's door still lets her out. `decide()` drops
  a `K.place` from the other side of the back door (the engine says where she is).
- **To the next place:** while she is carried, a finger within 12 % of the scene's width from the left or right edge
  (`CARRY_EDGE`; over a drop target other than the door only the outer 6 %) shows a strip (`#carryEdge`) with an arrow
  and the neighbouring place's name, filling up; held there 0.6 s (`CARRY_DWELL`) the view slides to that place (the
  same slide as dragging the room, she stays under the finger) and she stays in the hand. A finger that only passes the
  edge does nothing, and after a switch it has to leave the edge before the next one (one switch per visit to the
  edge). Released during the slide, she is put on the floor of the new place. Předsíň ⇄ zahrada this way calls
  `goGarden('carried')` (the engine keeps `st.held`: she is still in the player's arms) / `goHouse`; refused → a toast
  and no switch. Put down away from a target she stays on the floor of the new place. A tip
  (`kocka.tip.carryEdge`) explains it when she is picked up and there is more than one place.
- **Into her box:** §6b.

## 11. Texts and names
- `nameForms(name)`: Czech cases for the common phrases are avoided by phrasing ("Koxa má hlad", "Zavolat: Koxa",
  "Pohlaď Koxu" only when the accusative is safe: names ending in -a → -u; otherwise "Pohlaď ji").
- Hint line examples: "Koxa má hlad – nasyp granule do misky", "Koxa chce pít", "Koxa se nudí – vezmi hračku",
  "Koxa chce pomazlit", "Kočičí záchod potřebuje uklidit", "Koxa spí, nebuď ji", "Koxa je nemocná – zajdi
  k veterináři", "Koxa je uražená".
- Help explains every gesture with a small drawing (Art) and the needs.

### 11a. When a message is shown (user's wish, asked for twice, 2026-12-21: fewer pop-up messages)
A message comes only when the picture, the sound or the hint line does not already say it. What repeats is said by the
scene alone; an explanation is given once and then not again until it may have been forgotten.
- **Never a message:** a visitor's purr, an eaten treat, a caught feather, a cat that stops being jealous or cross, the
  end of a standoff, a visitor leaving (except in fright), sitting down, she goes to the bowl, sowing, she got wet, a
  night stroll, waiting at a meal time, the laser going off, Anička leaving the scene or playing with Koxa, a missed
  mouse or fish, a trick shown.
- **Once ever** (`tip(key, msg, 'ever')`): what a visitor likes (per cat), jealousy (kept, so the next toast does not
  drop it), each kind of joint act and of Anička's acts, hearing a visitor or Anička from the house, sleeping side by
  side, the flop, carrying over the edge, calling aloud, her favourite food, the tap, the laser and the tray, the
  harvest, catnip, the leaf pile, the start text of each minigame.
- **Once a day** (`'day'`, the local day): what a visitor does not like (per cat and reason), its hiss (per cat), the end
  of jealousy unanswered, against the fur, too rough, the play bite, a tap on a sleeper, the blow-up, leaving the bowl,
  the love bite, the trap, the can, the loud swat, making up, the playful pester, turning her back, full, leftovers, a
  flea, the sock, rain, snow, the worktop, the door in the rain, a photo, too early in a minigame. Also "Nasypáno" and
  "Kočičí záchod je čistý", only when the bowl or the box is not in view or was nearly clean.
- **Always:** a refusal to a tap or a drop, the warning before a bite, illness, gifts, levels, arrivals, wrong drops and
  everything else. While a finger is on its way (something dragged, a stroke, the laser) the same refusal comes at most
  every 8 s; the swat and a tap on a cross cat at most every 20 s.
- **Memory:** `G.seen = { key: day }` (`YYYYMMDD`, 0 = once ever), saved as `seen` next to `st`, at most 200 entries, a
  broken one starts empty; "Začít od začátku" clears it. Older days are dropped. A message that was not shown (a kept
  notification is on screen, a screen is open, another one-time message came the same second) is not used up.
- **Kept notifications** (`notify(…, true)`) are never lost under a toast: a toast that answers a tap covers one, then it
  comes back for the rest of its time. A text already on screen or waiting is not queued again.
- Sounds, poses, hearts and vibration are always there, only the text is rationed. Test: `tools/kocka-tips-test.js`.
- **Only what is true** (user's report 2026-12-21: after hours in the background the first message was that the
  neighbour's tomcat came, and nobody was in the garden). The table `NEWS` in the Messages block has, for every event
  that says how something is, `still(ev)`: it is asked again right before the message is shown, however long it waited,
  and a message that is no longer true is skipped without a word. News that stays true has no `still`. An event that is
  not in the table is only of its moment: its message waits at most a minute. Nothing is said while the page is hidden
  or while her state is older than `GAP` (2 min; a late timer may run before the tick), except the answer to a tap.
- **After a gap** (longer than `GAP`: the page hidden, closed, the computer asleep under it, a paper screen open for long;
  noticed by `tick()` itself) the engine returns the events of all that time at once. `overGap()` collects them together
  with the messages not shown before it, `handle()` meanwhile only takes over what they changed (`gapEvent`: where she
  is, the Deníček's mark, a visitor gone from the picture), with no sound, pose, heart or walk, she is put where she
  belongs, and `tellGap()` says **at most two** messages, by `p` (1 first): she is ill; offended; up the tree, a catch
  waiting for praise; a visitor or Anička who is there; a new level, the anniversary; a trick, frightened; back from a walk (only with a
  gift, or when she was out before the gap), a gift; treats for other games; thinner or heavier, ripe crops (all in one
  message); a new heart; a Deníček entry; well again (only when she was ill before the gap); she is out or alone in the
  garden; the guest for the night went home. The rest stays with the hint line and the Deníček's mark.
  What began and ended in the gap says nothing. A visitor who came in it and stays at least 45 s more is told as being
  there (`kocka.hint.visitGarden`, `kocka.kid.here`), not as coming; the first visit of kittens or of Anička is then only
  marked in the Deníček (the entry reads as if they were still in the garden). Dialogs (`whenFree`) wait too.
- The guests of §8d come after the opening, while the player watches, so they are announced as they come.
- Test: `tools/kocka-return-test.js` (the whole page, 3 min to 80 h, every way of coming back).

## 13. Škádlení (teasing out of love, user's decision 2026-11-13: "co se škádlívá, to se rádo mívá")
Small, funny teasing, nothing complicated: patting (taps in a row), the watering can on her, a tap on her nose, her
payback and making it up. **Rules:** the consequences are mild (a short sulk, making up, nothing is lost); no real fear
(no cucumber, no jump scares, no pulling the tail) and **never claws** (every swat, grab and pounce says "bez drápků" or
shows none); **a sleeping Koxa never blows up** (a single tap only flicks an ear; since 2026-11-21 a run of quick
taps, pestering, wakes her: §13.5). This section is the contract between the three blocks and the UI:
Engine (`src/engine.js` + `tools/kocka-test.js`), Art (`src/art.js` + `art.html`), Input (`src/input.js` +
`feel.html`) are built in parallel without talking to each other; nobody but the UI step runs `assemble.js`. Where the
plan left a detail open, the answer chosen here is marked **Decided:** — follow it, do not choose another.

Player-visible Czech: Koxa is "ona" (vyletěla, plácla); the player is always in the present tense ("když ji
pokropíš", "když ťukneš"), never in a past tense with a gendered ending. `{n}` below = the cat's current name (`nm()`
in the UI, `st.name` in the engine); `{an}` = its accusative from the UI's `acc(n)`.

### 13.1 Input (`src/input.js`)
**`tap` gets two fields:**

| Field | Mode | Value |
|---|---|---|
| `t` | every mode | ms of the release, from `opts.time(e)` (the same clock as the other gesture times) |
| `pat` | `'care'` only (the key is absent in other modes) | `{ n, ms, cv, region, fast }` when the tap is on a cat (`cat: true`, a region was hit, no `item`); otherwise `null` (`fast`: §13.5) |

`pat.n` = the number of taps in the run including this one (1, 2, 3 …, not capped); `pat.ms`, `pat.cv` = `rhythm()` of
the run's last `PAT_WINDOW` tap times; `pat.region` = the hit region's id as `hitRegion` gave it (`'nose'`, `'back'`,
`'v:liza:head'` …).

**The run** (one per `attach()`): new thresholds in `T`: `PAT_GAP: 900`, `PAT_NEAR: 24` (CSS px), `PAT_WINDOW: 6`.
- A tap with a `pat` **continues** the run when `t − last ≤ PAT_GAP` **and** (its region id equals the previous tap's
  **or** both region ids belong to the same cat — no `v:` prefix for Koxa, the same `v:<id>:` prefix for a visitor — and
  the tap is at most `PAT_NEAR` px from the previous tap). Otherwise it **starts a new run** (`n = 1`).
- **The run is cleared** (the next pat tap is `n = 1`) by: a tap whose `pat` is `null`; every emitted event other than
  `tap` (stroke, scratchStart, pickup, longpress, dragStart, swipe, laser, …); every pointer released without a tap
  (moved, rubbed, long press); `setMode()`, `cancel()`, `detach()`.
- **Decided:** `ms`/`cv` look only at the last 6 taps, so a run that slows down is judged by its present tempo.
- **Two fingers:** alternate drumming with two fingers on Koxa stays exactly what Input makes of it today: fingers that
  overlap in time are a scratch (no taps); taps that do not overlap form a pat run like any taps. Nothing new may throw.

**Pure helper** `rhythm(times)` (exported with the other helpers): `times` = ascending ms →
`{ n: times.length, ms, cv }`; fewer than 2 times → `ms: 0, cv: 0`; else over the intervals: `ms = Math.round(mean)`,
`cv = round2(populationStdDev / mean)` (0 when the mean is 0). One interval → `cv: 0`.

**Sounds:** `I.sound.fx(name)` → `name` when started, `null` when the name is unknown, sound is off, before the first
gesture or while the page is hidden (the same gates as `say`). `I.sound.FX = ['sneeze', 'splash', 'shake', 'clink']`.
They are **not** meow kinds: never added to `KINDS` (`say()` silently turns an unknown kind into a meow). Synthesized,
no files: `sneeze` a short "hapčí" (a breath in, then a sharp noise burst with a high formant, ~0.35 s); `splash` water
poured on fur (filtered noise burst with a bubbly decay, ~0.5 s); `shake` a quick whole-body shake (fluttering noise,
amplitude modulated ~12 Hz, ~0.6 s); `clink` an enamel mug hitting tiles (a few inharmonic partials 1.2–3.5 kHz with a
fast decay, then a smaller clink ~120 ms later). Randomized a little each time like the meows.

**feel.html:** a "Škádlení" section: a pad on the cat that prints every tap's `pat` (n, ms, cv, region; the run
visibly continuing or restarting) and a button for each `fx` name.

### 13.2 Art (`src/art.js`)
**Region `nose`** (Koxa, visitors and kittens alike, since they share `head()`):
- in `head()`, only when the face is visible (`!h.back`), a polygon of about 26 × 18 head units round (0, 11) in the
  head's own frame (x −13…13, y 2…20), mapped like the other head regions (kitten head scale and lap zoom included);
  `fur` = `v(0, -1)` (as the head);
- `ORDER = ['nose', 'chin', 'tail', 'paws', 'head', 'ears', 'tailBase', 'belly', 'back']` (the nose wins over chin and
  head). The UI's visitor ids become `v:<id>:nose`; the engine maps `nose` to `head` (§13.3), Input passes it on as is.

**New poses** (both stand on (100, 186), no anchor entry):

| Pose | Picture | Regions | Animation |
|---|---|---|---|
| `rearUp` | "zadeček jako výtah": front low (chest near the floor, front paws flat), the rear and hind legs straight up, tail straight up; side view facing left, happy face | nose, chin, head, ears, paws, tail, tailBase, back (no belly) | front paws tread alternately: class `kx-tread` on them, ~0.6 s cycle, infinite |
| `shake` | standing, shaking her whole body (motion lines at the sides, ears flat); with `o.wet` drops fly off | nose, chin, head, ears, paws, tail, tailBase, back | `kx-shake` on the body group, ~0.4 s side wobble, 3 cycles then still; with `o.wet` the drops `kx-drops` fly out once |

`rearUp`'s `tailBase` centroid lies within 15 art units of the `tailBase` centroid in `loaf` (**Decided:** `loaf` is the
reference; art.html prints the distance to `loaf` and to `sit`), so a tap run on her rear goes on when she lifts it
(`PAT_NEAR` and the same region id cover the rest). After the reviews: `rearUp`'s `tailBase` covers the whole raised
haunch down over the hind legs and comes **before `paws`** in that pose's hit order (`R.order`), so the lower part of
the `tailBase` of `sit`, `loaf`, `belly` and `sideLie` (the UI lines them up horizontally) lands on it, never on `paws`
or on nothing (`tools/kocka-test.js` measures it).

**New options** of `cat()` (and of `regions()`/`mouth()`/`headPoint()` where they move something):

| Option | Effect |
|---|---|
| `o.eyes: 'cross' \| 'squint'` | overrides the eyes **after** the pose chose its own (applied inside `head()` / `faceDetails`, so no pose overrides it); `cross` = cross-eyed, both pupils turned to the nose; `squint` = tightly pinched, contented-annoyed. Ignored when the head faces away |
| `o.achoo` | a one-time sneeze: the head jerks forward and down once (`kx-achoo` on the head group, ~0.5 s, plays once), eyes `squint` unless `o.eyes` says otherwise, mouth open. Not the cold's `h.sneeze` (that one keeps its `kx-sneeze` loop) |
| `o.shakeHead` | the head shakes left–right twice (`kx-shakeHead`, ~0.6 s, once) |
| `o.warn` | the tail tip lashes fast (`kx-warn` on the tail tip, ~0.35 s, infinite), ears `'turned'` unless `o.ears` is given, the skin on the back twitches (`kx-twitch`, a ripple of the back patch, ~0.9 s, infinite). Every pose with a tail; a pose without a visible tail only turns the ears |
| `o.grab` | in `belly` and `lapBelly`: the front legs hug the space just above the belly (the hand), the hind legs kick (`kx-kick`, ~0.4 s, infinite), short legs with the paws apart, wide eyes and a small smile; claws are never drawn |

Also the CSS class **`kx-flick`** on any ancestor: her right ear twitches once (~0.4 s), for taps on a sleeping cat.

**New exports:**
- `A.headPoint(pose, opts)` → `{ x, y, nose, back }` in the cat's 0…200 viewBox (kitten and lap zoom applied as in
  `mouth()`): `x, y` = the middle of the head, `nose` = `{ x, y }` of the nose tip or `null` when she faces away,
  `back` = she faces away; `null` for an unknown pose. **Decided:** it also returns the nose so the UI can put the sneeze
  puff on it.
- `fx('splash')` (a splash of water with drops) and `fx('puff')` (a small sneeze cloud with two droplets): the usual
  40 × 40 effects, listed in `A.fxs`.
- `item('mug')`: the enamel mug (smaltovaný plecháček: cream-white, blue rim and handle, a small chip), standing on
  y≈90; `itemSize.mug = { w: 26, h: 26 }` (room units). **Decided:** one picture; the UI turns it while it falls.
- Every new animation is under the existing `prefers-reduced-motion` rule (no movement, the still picture stays clear).

**art.html:** a "Škádlení" sheet: `rearUp`, `shake` (dry and wet), `cross`/`squint` in `sit`, `loaf` and `lapLoaf`,
`achoo`, `shakeHead`, `warn` in `sit`/`loaf`/`lapLoaf`, `belly` and `lapBelly` with `grab`, the `nose` region outlined on
`sit`, `loaf`, `lapLoaf`, a neighbour and a kitten, `fx('splash')`, `fx('puff')`, `item('mug')`.

### 13.3 Engine (`src/engine.js`)
**State.** The only new field is `st.tease` (create → `STATE_KEYS` → canonical repair → `shiftTimes`):

| Key | Type, range | Default | Meaning |
|---|---|---|---|
| `kind` | `null \| 'sulk' \| 'cross'` | `null` | uražená (sulk) / opravdu se zlobí (cross) |
| `until` | ms | 0 | when `kind` ends (0 when `kind` is null) |
| `heat` | 0…10 | 0 | how teased she is, the value at the moment `at` |
| `at` | ms ≤ t | 0 | the last pat, boop or splash; `heat` was brought up to date then |
| `warnAt` | ms ≤ t | 0 | the warning of the current run (0 = none) |
| `boops` | `[ms]`, ascending, ≤ 2 in a saved state | `[]` | nose taps of the last 60 s (the third makes the swat and empties it) |
| `gain` | 0…12 | 0 | love from pats in the current window (up to 8); 12 = the flop's +4 was given too, the window is full |
| `gainAt` | ms ≤ t | 0 | start of that 10-minute window (0 = none) |
| `pay` | `null \| { kind: 'shelf' \| 'ambush', at: ms }` | `null` | a planned payback: due from `at`, lapses at `at + 120 min` |
| `payDay` | day key or 0 | 0 | the local day of the last payback (one a day) |
| `bondDay` | day key or 0 | 0 | the local day bond +1 was given for a flop or a reconcile (one a day, shared) |
| `splash` | ms or 0 | 0 | **Decided (added):** `st.wet` as the can set it; she is "wet from the can" while `st.wet > t && st.wet === tease.splash` |

`heat` cools analytically, never in steps: `heatNow(t) = max(0, heat − (t − at) / (10 min))`. Before any change of
`heat` (and on every pat, boop and splash) `heat = heatNow(t); at = t`. So the step length of `advance()` never matters.

**Repair (canonical; after `st.wet` and `st.off` are repaired):** not an object → the default.
`kind` stays only when it is `'sulk'`/`'cross'`, `until` is a valid time with `t < until ≤ t + 3 min` (sulk) or
`t + 20 min` (cross), and no long offence is running (`!(st.off && t < st.off.until)`); else `kind: null, until: 0`.
`heat` = number clamped 0…10 (else 0); `at` = a moment ≤ t (else 0); `at` 0 → `heat` 0. `warnAt` = a moment ≤ `at`
(else 0). `boops` = the valid times in `(t − 60 s, t]`, sorted, the last 2. `gain` clamped 0…12, `gainAt` a moment ≤ t;
`gainAt` 0 or `t − gainAt ≥ 10 min` → both 0. `pay` = `{ kind, at }` only with a known kind, a valid `at` in
`(t − 120 min, t + 45 min]` and no long offence; else `null`. `payDay`, `bondDay` = a day key ≤ `dkey(t)`, else 0.
`splash` = a valid time `> t` that equals `st.wet`, else 0. Unknown keys dropped. An older save without `tease` gets
the default; `st.off` is never changed by any of this.

**shiftTimes (the clock moved back by d):** `until` (when `kind`), `at`, `warnAt`, `gainAt`, `splash` (when non-zero),
every `boops` entry and `pay.at` move by d (`st.wet` moves too, so `splash === st.wet` still holds); `payDay`,
`bondDay` = `min(key, dkey(now))`; `heat`, `gain` stay.

**`st.off` is untouched.** It stays the 24 h offence after an absence over 72 h. While it runs (`st.off && t <
st.off.until`) teasing **never starts** a sulk or a cross and **never plans** a payback (the blowUp, the swat and their
love and heat still happen). The absence over 72 h (the `gap > AWAY` branch of `advance`) sets `tease.kind = null,
until = 0, pay = null` (heat cools by itself).

**Teasing active** = `teasing(st) = st.tease.kind && st.t < st.tease.until`. While it is active **`palAwake()` is
false** (**Decided:** so a joint visit act ends at the next step via `apart()`, no joint act or jealousy starts while she
sulks; the visit programme is otherwise unchanged).

**Constants** (exported frozen as `E.TEASE`; copy exactly):
```js
const TEASE = deep({
  fast: 260,           // ms: a mean interval under this is drumming ("fast")
  regular: 0.3,        // cv under this is regular
  warnN: 3,            // irritation paths warn from this tap of the run
  overN: 14,           // every other path warns (over-patting) from this tap
  warnMs: 1800,        // blowUp / loveBite only when the run goes on at least this long after the warning
  runGap: 1500,        // ms: a pat later than this after tease.at belongs to a new run (the engine's own check)
  rearN: 3, flopN: 8, flopClose: 0.4,   // bliss: the rear up from tap 3; the flop exactly at tap 8 when close >= 0.4
  closeSpan: 300,      // close = clamp(1 - |ms - fav| / 300, 0, 1)
  fav: [400, 650],     // her favourite tempo (ms): patTempo(st)
  like: 1, bliss: 1, blissClose: 0.5,   // love per pat: like +1, bliss +1 + 0.5 × close
  gainMax: 8, gainWin: 10,              // love from pats: at most +8 per 10-minute window
  flopLove: 4, bond: 1,                 // the flop: love +4 over the cap (once a window: gain = 12), bond +1 (once a day, shared with reconcile)
  heatMax: 10, cool: 10,                // heat 0..10, −1 per 10 minutes
  heat: { blowUp: 2, eat: 1, loveBite: 1, trap: 1, boop: 1, splash: 2 },
  crossAt: 5,                           // heat >= 5 after adding = cross, else sulk
  sulkMin: 3, crossMin: 20,
  love: { blowUp: -2, eat: -1, loveBite: -1, splash: -3, reconcile: 3 },
  boopN: 3, boopWin: 60000,             // the 3rd nose tap within 60 s = a swat
  wetMin: 30,                           // splash: wet until max(st.wet, t + 30 min)
  pay: { p: 0.5, min: 5, max: 25, lapse: 120, ext: 5 },   // payback: chance for a sulk, delay after the end, lapse, see below
  mood: { sulk: -10, cross: -20 },
  // pestering (§13.5, 2026-11-21): love and heat by the reaction, touchy is cross 10–20 min, woken she loses energy
  pester: { love: { playful: -1, huffy: -2, touchy: -4 }, heat: { playful: 1, huffy: 2, touchy: 3 }, cross: [10, 20], wakeEnergy: 3 },
});
```
**Decided:** `heat.eat 1` and `love.eat −1` (the meal blowUp is the mild one); `heat.boop` is for the boop swat;
`runGap` is the engine's run check (Input's own run uses `PAT_GAP`).

`E.patTempo(st)` = `400 + Math.floor(hash32(st.seed, 0x7A17, 8) / 4294967296 * 251)` (400–650 ms, not stored; `k = 8` is
free in `drawTraits`). `close = clamp(1 − |ms − patTempo(st)| / 300, 0, 1)` (`ms` 0 → close 0).

**New actions** (added to `ACTIONS`); `REGION_ALIAS` gets `nose: 'head'` (so `stroke`, `scratch`, `strokeVisitor` and
the visitors' `v:<id>:nose` count the nose as the head; `REGIONS` and the diary spots do not change). `pat` and `boop`
join the lap-keeping list (`['stroke', 'scratch', 'treat', 'call', 'lapOn', 'lapOff', 'photo', 'pat', 'boop']`, plus
`'pester'` since 2026-11-21: it is not "standing up", her reaction takes her off the lap);
`splash` does not. None of the three is in `home` or `TREE_OK`, so out → "{n} je venku.", up the tree → "{n} je na
stromě." (the existing general refusals).

| Action | Argument (clamped) | Refusals (exact) |
|---|---|---|
| `pat` | `{ region: regionOf(region, 'head'), n: integer 1…999 (else 1), ms: 0…5000 (else 0), cv: 0…3 (else 0), eating: === true }` | only the general ones |
| `boop` | — | "{n} spí, nebuď ji." (asleep, or dozing on the lap) |
| `splash` | — | in this order: "Konví se zalévá na zahradě." (`!st.yard`), "V zimě ne – byla by jí zima." (`season(t) === 'winter'`), "{n} spí. Nech ji spát." (asleep) |

**Helpers used below.**
- *fresh run*: `n ≤ 2 || t − at > runGap` → `warnAt = 0` (evaluated before `at = t`).
- *warn logic* (for a path that has reached its warning tap): `warnAt === 0` → `warnAt = t`, event `pat { stage: 'warn' }`;
  else `t − warnAt ≥ warnMs` → the outcome (blowUp or loveBite); else `pat { stage: 'warn' }` again.
- *offence(t, mins)* (start or prolong sulk/cross): heat was already added. If the long offence runs: nothing. Else if on
  the lap: `leaveLap(st, t, 'annoyed', ev)` first (lapLeave comes before the cause's event — **Decided:** the engine pushes
  the lapLeave event before blowUp/loveBite/boop/splash); `st.held = false`. A cross running or `heatNow ≥ crossAt` → `kind 'cross'`,
  `until = t + 20 min`, event `cross { until }` (a running cross is renewed); else `kind 'sulk'`, `until = max(until, t + 3 min)`, event `sulk { until }`. Then plan the payback.
- *plan payback* (at the start or prolonging of an offence; never for the meal blowUp): if `pay` exists → `pay.at =
  max(pay.at, until + 5 min)`; else if `payDay !== dkey(t)` and (`kind === 'cross'` or `rndSeed(seed, floor(t/1000), 53)
  < 0.5`) → `pay = { kind: rndSeed(…, 55) < 0.5 ? 'shelf' : 'ambush', at: until + (5 + floor(rndSeed(…, 54) × 21)) min }`.
  All three draws keyed on `Math.floor(t / 1000)` of that moment.

**`pat` decision** (the action emits exactly one of `pat`, `swat`, `trap`, `blowUp`, `loveBite`, plus what the table
adds):

| # | Case | Result |
|---|---|---|
| 0 | asleep, or dozing on the lap | taps 1–3 of a run (`n < TEASE.wakeN`): `pat { region, stage: 'tolerate', sleeping: true }`, nothing changes (no heat, no `at`); from tap 4 she wakes up hissing (user's wish 2026-11-19: "she will hiss, but she will be awake"): asleep `wake { early: false, rude: true }`, on the lap `lapLeave 'annoyed'`, then `woken { lap }`, love −2 (`TEASE.love.woken`); no heat, sulk or payback |
| — | (then: fresh-run check, `heat = heatNow(t)`, `at = t`) | |
| 1 | cross running | `swat { why: 'pat' }`; no heat, no love; `warnAt = 0` |
| 2 | `eating` | warn from n ≥ 2 → outcome `blowUp { why: 'eat' }` (mild) |
| 3 | `belly` | `trap`; heat +1; on the lap annoy +2; no love change, no offence; `warnAt = 0` |
| 4 | `head`, `chin`, `ears`, `paws` (the nose is `head`) | path *tolerate* |
| 5 | `tail` | path *irritate* `'tail'` |
| 6 | `back` / `tailBase`, `ms > 0 && ms < 260` | path *irritate* `'fast'` |
| 7 | `back` / `tailBase`, mood sad | path *tolerate* |
| 8 | `back` / `tailBase`, mood grumpy, or sulk running, or the long offence | path *irritate* `'grumpy'` |
| 9 | `back` (calm or happy) | path *like* |
| 10 | `tailBase` (calm or happy), `cv < 0.3` | path *bliss* |
| 11 | `tailBase` (calm or happy), irregular | path *like* |

- *irritate*: n < 3 → `pat { stage: 'tolerate' }`, `warnAt = 0`; n ≥ 3 → warn logic → outcome `blowUp { why }`.
- *tolerate / like / bliss*: n ≥ 14 → warn logic → outcome `loveBite`. Below 14: `warnAt = 0` and
  - tolerate: `pat { stage: 'tolerate' }`, no love;
  - like: love +1 within the window, `pat { stage: 'like' }`;
  - bliss: love `1 + 0.5 × close` within the window, `pat { stage: 'bliss', close, rear: n ≥ 3 }`; at **n === 8 with close ≥
    0.4** also `flop { lap }`: if `gain ≤ 8` → love +4 and `gain = 12` (the window is used up), bond +1 when `bondDay !==
    today` (then `bondDay = today`), Deníček `bliss`. **Decided:** the climax bypasses the per-window cap, because taps 1–7
    already fill the +8 and a flop limited by it would almost never give anything: a run of 8 steady pats in her tempo gives
    about +8 +4, and the full window (`gain = 12`) gives no more love to later pats or flops until it ends.
  - like and bliss also `soothe()` the jealousy and, on the lap, set `st.lap.pet = t`.
- *the love window*: `!gainAt || t − gainAt ≥ 10 min` → `gainAt = t, gain = 0`; then `add = min(amount, 8 − gain)`,
  `gain += add`, love += add.
- **blowUp** `{ why: 'fast' | 'grumpy' | 'tail' | 'eat', lap }`: love −2 (eat −1), heat +2 (eat +1), `warnAt = 0`, then
  offence (sulk 3 min or cross); the payback is planned except for `'eat'`. `lap: true` when she was on the lap.
- **loveBite** `{ lap }`: love −1, heat +1, `warnAt = 0`, **no** offence; on the lap `leaveLap('annoyed')` (pushed first).

**`boop`:** the lap stays. Cross running → `swat { why: 'boop' }` (no heat, `boops` unchanged). Else drop `boops` older
than 60 s, push t, `heat = heatNow(t)`, `at = t`. Three in the list → `boops = []`, heat +1, event `boop { swat: true }`
then offence (sulk or cross; on the lap she leaves it). Otherwise event `boop {}` (she squints, sneezes, shakes her
head), Deníček `boop`. A boop gives no love. (A run of taps on the nose is never a boop: from `n ≥ 2` the UI sends
`pat` with the region `nose` = head.)

**`splash`:** `st.held = false`; `w = t + 30 min`: if `w > (st.wet > t ? st.wet : 0)` → `st.wet = w`, `tease.splash = w`
(else she is already wetter from the rain and `splash` stays as it was); love −3; heat +2 (`at = t`); event `splash {}`
then offence (a running cross is renewed to t + 20 min); Deníček `splash`. **Rain after a splash still soaks her:** the
garden's rain check becomes `if (!(st.wet > t) || st.wet === st.tease.splash) { coat −10; event wet }` and then sets
`st.wet = t + 120 min` as now (so she is no longer "from the can"). Mood: the existing wet −15 applies.

**Making up (reconcile)** — only a **sulk** (never a cross), only while she is awake:
- `stroke` along the fur at a good speed (not belly, not sideways), `scratch` (not belly), `treat` (pamlsek or tyčinka):
  the action does what it always does, then `kind = null, until = 0`, love +3, bond +1 when `bondDay !== today` (then
  `bondDay = today`), event `reconcile { by: 'stroke' | 'scratch' | 'treat', bond }` (bond = whether +1 was given),
  Deníček `reconcile`. No `sulkEnd` after a reconcile.
- a stroke against the fur, too fast, sideways, or on the belly leaves the sulk as it is.

**While cross runs** (and she is awake):

| Action | Result |
|---|---|
| `stroke` (not too slow), `scratch` | `swat { why: 'stroke' \| 'scratch' }` instead of the usual effect; no love, no heat |
| `pat`, `boop` | `swat { why: 'pat' \| 'boop' }` (above) |
| `call` | `ignore { reason: '{n} tě teď schválně neposlouchá.' }` (after the out, asleep and tree checks) |
| `play` | `ignore { reason: '{n} si s tebou teď hrát nechce. Zlobí se.' }` (after `sleeping()`) |
| `treat` | she eats it as always (`treat`), stays cross |
| `pickUp`, `lapOn` | `wriggle` |
| `splash` | as above (the cross is renewed) |

Asleep she behaves as asleep (the sleeping purr), never swats. Training, feeding, brushing and the rest are unchanged.

**Ending:** in `step()`, when `kind` and `t + dt ≥ until`: event `sulkEnd {}` or `crossEnd {}`, `kind = null, until = 0`
(in any advance, watching or not). The moment is exact, so the step length does not matter.

**Payback** (checked in `step()` after the ending, at `te = t + dt`): `pay` and `te ≥ pay.at + 120 min` → `pay = null`
(lapsed, silent); `payDay === dkey(te)` → `pay = null`; else when `te ≥ pay.at`, **the advance is watching**
(**Decided:** never inside a long catch-up, so the player sees it) and she is free — not asleep, not out, not on the lap,
not held, not up the tree, not scared, no joint visit act (`st.visit.act.with`), not jealous, not teasing, no long offence —
event `payback { kind }` with `kind = st.yard ? 'ambush' : pay.kind` (**Decided:** no counter in the garden), `payDay =
dkey(te)`, `pay = null`, Deníček `payback`. Not free → it waits until it lapses.

**Events** (add to the header comment of engine.js):

| Event | Fields | When |
|---|---|---|
| `woken` | `lap` | tapped awake (row 0): the UI arches her back with a hiss (no stretch, no wash) |
| `pat` | `region` (after the alias), `stage: 'like'\|'bliss'\|'tolerate'\|'warn'`, `close?` and `rear?` (bliss), `sleeping?` (true), `eating?` (true while `eating`) | a pat that did nothing bigger |
| `flop` | `lap` | after `pat` bliss at tap 8 |
| `blowUp` | `why: 'fast'\|'grumpy'\|'tail'\|'eat'`, `lap` | the warned run went on 1.8 s |
| `loveBite` | `lap` | over-patting went on 1.8 s after its warning |
| `trap` | — | a pat on the belly |
| `boop` | `swat?` (true on the 3rd within 60 s) | a nose tap |
| `swat` | `why: 'pat'\|'boop'\|'stroke'\|'scratch'` | touched while cross |
| `splash` | — | the can on her |
| `sulk` / `cross` | `until` | an offence starts or is prolonged / a cross starts or is renewed |
| `sulkEnd` / `crossEnd` | — | the time ran out |
| `reconcile` | `by: 'stroke'\|'scratch'\|'treat'`, `bond` | made up after a sulk |
| `payback` | `kind: 'shelf'\|'ambush'` | her revenge, at most once a day |
| `found` | `id`, `text` | as before; the five new diary ids |

Order inside one action: `lapLeave` → the cause (`blowUp`/`loveBite`/`boop`/`splash`/`pester`) → `sulk`/`cross` → `found`.

**`health()` adds:** `sulk` (sulk running), `cross` (cross running), `splashed` (`st.wet > t && st.wet ===
st.tease.splash`), `teaseUntil` (`until` while teasing, else 0). **`moodValue()`:** sulk −10, cross −20 (the wet −15
exists). The launcher's `ahead` follows by itself.

**Deníček:** five new ids, after `birthday` and before the cat entries: `['bliss', 'boop', 'reconcile', 'splash',
'payback']` (in `DIARY_IDS` and in `diary()`; 16 → **21** entries, each reachable, tested with `discover`):

| id | Found at | Text | Hint (not found) |
|---|---|---|---|
| `bliss` | the first flop | "{n} má ráda, když ji poplácáváš u kořene ocasu – svižně. Zvedne zadeček jako výtah a přešlapuje." (`svižně` when `patTempo ≤ 520`, else `pomalu a pravidelně`) | "Co jí udělá radost u kořene ocasu?" |
| `boop` | the first `boop {}` (not the swat) | "Když jí ťukneš do nosu, {n} zašilhá a kýchne." | "Co udělá, když jí ťukneš do nosu?" |
| `reconcile` | the first reconcile | "{n} se po škádlení usmířila: otřela se ti o ruku." | "Jak se usmíříte, když ji naštveš?" |
| `splash` | the first splash | "{n} dostala sprchu z konve. Otřepala se a hodnou chvíli se zlobila." | "Možná se jednou dozvíš…" |
| `payback` | the first payback | "{n} ti to vrátila. Co se škádlívá, to se rádo mívá!" | "Kdo ví, co ji jednou napadne…" |

**Decided:** the boop text avoids the dative of the name ("{Koxe}" breaks for other names, §11).

**Exports:** `TEASE`, `patTempo`. **Tests** (`tools/kocka-test.js`): as in the plan's §5; the existing test at about
line 1564 that expects `'nose'` to be an unknown visitor region uses `'whiskers'` instead, plus a test that a visitor's
`nose` counts as its head.

### 13.4 UI (`games/kocka/index.html`, after the three blocks are assembled)
**Tap routing** in `onTap` (the item and visitor branches stay first; then for a tap on Koxa):
0. (2026-11-21, first) quick taps in a row → `pester` (§13.5).
1. asleep (not on the lap) → today's tip "{n} spí, nebuď ji." and `zzz`, **plus** the class `kx-flick` on her for 450 ms;
   dozing on the lap → `zzz` as now; up the tree → as now. None of them sends `pat` or `boop`.
2. `K.teaseLock > perf()` → the tap is ignored (no meow).
3. cross running: `pat.n === 1` → `tip('cross', '{n} dělá, že tě nevidí.', 20000)` (no meow, no bubble); `n ≥ 2` → `doAct('pat', …)`.
4. `!ev.pat || ev.pat.n === 1` → today's meow and bubble; when the region is `nose` also `doAct('boop')`.
5. `ev.pat.n ≥ 2` and the region is Koxa's (no `v:` prefix) → `doAct('pat', { region: ev.pat.region, n, ms, cv, eating:
   !!(K.act && K.act.kind === 'eat') })` instead of the meow. Never while `K.gone`, carrying, on the tree, asleep or
   dozing (rule 1 already returned).
After an outcome that ends the run (`blowUp`, `loveBite`, `trap`, `swat`, `flop`) the UI calls `gest.cancel()`, so the
next tap starts a new run. **Locks** (`K.teaseLock = perf() + ms`): blowUp 2500, trap 2200, loveBite 1200, swat 1000,
flop 1500, boop 1600 (only against a second boop animation; pats are not locked by a boop).

**`decide()` order:** the jealousy clean-up, `K.act`, out, tree, asleep, scared, then **new: `K.sulkPlace`** (while
`h.sulk || h.cross`; made lazily from `kPos()` when missing, e.g. after a reload; cleared when neither runs, on
`reconcile`, and on `put` when the player carried her somewhere), then `K.place`, the long offence, wants … as now.
`K.sulkPlace = { p: { room: here, pose: 'sulk', fx: k.x < 200 ? 330 : 70, fy: garden ? clamp(k.y, 470, 590) : 560, fast:
true, o: { mood: 'grumpy', ears: 'back' } }, until: perf() + (teaseUntil − now()) }`. The events `blowUp`, `sulk`,
`cross`, `splash` and `swat` clear `K.place` (as `K.jealousPlace`). `rearUp` is played with `busy('rearUp', { room: G.her,
pose: 'rearUp', fx: k.x, fy: k.y, o: { mood: 'happy', purring: true } }, 1600)` from `kPos()` (each bliss pat renews it),
never through `K.place`. When a batch holds `lapLeave` and `blowUp`/`loveBite` with `lap: true`, `lapLeave` is handled
first (`exitLap()`), but its own text, sound and `K.place` are skipped: the blowUp or loveBite says it.

**The watering can:** `ITEMS.can.to = ['beds', 'cat']`. In `hitTarget` for `'can'`, only when `G.view === 'garden'`,
`G.her === 'garden'` and `!K.gone`: `catHit()` (the exact regions, the cat in front wins) → `'cat'` when the front one
is Koxa; a visitor in front is never a target (the check falls through to the beds). Only the beds light up while
dragging (Koxa is not offered as a target). `dropItem`: target `'cat'` → `doAct('splash')`, else `doAct('waterBeds')`.

**Choreography and texts** (each text once a day, the flop once ever, the payback always, unless the table gives a gap; §11a; `{n}` = `nm()`):

| Event | What she does | Text |
|---|---|---|
| `pat` like | purr 1200 ms, intensity 0.6 | — |
| `pat` bliss | purr 1500 ms, intensity `min(1, 0.5 + 0.08 × n)` (it grows); `rear` → `rearUp` (not on the lap) | — |
| `pat` tolerate | `o.eyes 'squint'`, ears back for 900 ms | — |
| `pat` warn | `o.warn` for 1800 ms, `I.sound.meow('grumpy')` | tip('warn', "Pozor! Švihá ocasem a dává uši do stran. Radši přestaň.", 5000) |
| `flop` | `sideLie` 8 s (`o.mood 'happy'`); on the lap `lapBelly` 8 s | "{n} se blahem svalila na bok." (once ever) |
| `blowUp` (not eat) | `arch` + `openMouth` 900 ms, `say('hiss')`, `popFx('bang')`, then runs (`fast`) to `K.sulkPlace`, `sulk` there | "{n} vyletěla, naježila se a utekla. Takové bubnování nemá ráda." (fast) / "… Dnes na poplácávání nemá náladu." (grumpy) / "… Na ocas jí nesahej." (tail) |
| `blowUp` eat | ears back, walks away from the bowl to `K.sulkPlace` (no arch, no hiss) | "{n} odešla od misky. Při jídle ji nech." |
| `loveBite` | `openMouth`, ears back 700 ms, vibrate `bite` | "Kous! {n} tě jemně kousla. Tolik poplácávání už je moc." (on the lap: "Kous! {n} tě jemně kousla a seskočila z klína. Tolik poplácávání už je moc.") |
| `trap` | `belly` with `o.grab` 2200 ms (on the lap `lapBelly` + grab), vibrate `bite` | "Past! Chytila tě za ruku a kope zadníma. Drápky ale nechala schované." |
| `boop` | her current pose: `o.eyes 'cross'` 600 ms → `o.achoo` + `fx('puff')` at `A.headPoint(...).nose` + `I.sound.fx('sneeze')` + bubble "Hapčí!" 500 ms → `o.shakeHead` 600 ms | — |
| `boop` swat / `swat` why boop | `swipe` toward the player 900 ms, vibrate `bite` | "Plác! {n} tě varovně plácla tlapkou. Bez drápků." |
| `swat` (pat, stroke, scratch) | `swipe` 900 ms | tip('swat', "Plác! {n} se pořád zlobí – nech ji chvíli být.", 20000) |
| `splash` | `fx('splash')` at `A.headPoint` + `I.sound.fx('splash')`, `arch` (no hiss) 500 ms, `shake` with `o.wet` 1200 ms + `I.sound.fx('shake')`, then to `K.sulkPlace` | "Šplouch! {n} vyskočila, otřepala se a je celá mokrá. Teď se zlobí." |
| `sulk` | (the cause already moved her) a timer `setTimeout(tick, until − now() + 50)` | — |
| `cross` | as sulk, ears back | — (the cause and the hint line say it) |
| `sulkEnd` | `K.sulkPlace = null` | — |
| `crossEnd` | `K.sulkPlace = null` | — |
| `reconcile` | trots to the front (fx 200, fy 575) and does `rub` 2200 ms, `say('trill')`, two hearts | "{n} se otočila a otřela se ti o ruku. Usmířeno!" |
| `payback` shelf | she goes to the kitchen counter (`counter` spot, jumps up), the mug stands next to her; she looks at the player 1.5 s, pushes it with a paw (`trickPaw`), it falls to the floor (the UI turns `item('mug')` as it falls), `I.sound.fx('clink')`; she jumps down and walks off | "{n} shodila z linky plecháček. Cink! A celou dobu se na tebe dívala." |
| `payback` ambush | `stalk` 2.5 s low at the side of the room, tail twitching, then `pounce` to the bottom edge (the player's ankle), vibrate `bite`, then `run` off | "Útok ze zálohy! {n} ti skočila po kotníku. Drápky nechala schované." |

The mug on the kitchen floor stays until the player leaves the kitchen (not saved).

**Holding the payback.** The UI queues `payback` (and a `found` with id `payback` from the same batch, shown after the
scene) and plays it only when: nothing is open (`nothingOpen()`), no minigame, training or arranging, not carrying, not
on the lap or seated, no drag, no finger down (`!gest.active()`), the page visible, at least 5 s since the welcome (the
page opened or came back: `K.welcomeAt`), no `K.act`, Koxa still free (`health()`: not asleep, out, tree, lap, held,
sulk, cross), **and the player looks at her room** (`G.view === G.her`). Then: ambush → the scene in that room; shelf →
the scene when that room is the kitchen, otherwise she walks off to the kitchen (`K.place` at the counter) and 3 s
later the text "Z kuchyně se ozvalo cink… {n} shodila z linky plecháček." with a quiet clink. **Decided:** when the
conditions are not met within 3 minutes of visible time, it is shown as text only: shelf → that same text (she is put in
the kitchen); ambush → "{n} na tebe chvíli číhala za rohem a pak to vzdala." A reload drops a held payback (the engine
already counted the day).
**After the reviews** (2026-11-13): in the garden (no kitchen counter there) the shelf is played as the ambush, and its
3-minute text is the ambush's. The shelf's 3-minute text moves her to the kitchen (with the mug on its floor) only when
she is free (awake, at home, not held, carried, on the lap, sulking, in a scene or a mode); otherwise only the text.
`K.sulkPlace` remembers its room and is made again when the engine has her elsewhere (the `garden` / `house` events
clear it). Training, showing a trick and the minigames are refused while she is cross ("{n} si s tebou teď hrát nechce.
Zlobí se.", the engine's words for play) and while she sulks ("{n} je uražená. Nejdřív ji usmiř – pohlaď ji nebo jí dej
pamlsek."), and `decide()` skips the sulk spot during a minigame or training. Scratching her while she is cross does
not purr. A tap ignored by `K.teaseLock` and a boop that ends in a swat call `gest.cancel()`, so the next tap is n = 1.

**`hintText()`** (after `h.scared`/`h.asleep`, before the long offence and the wants):
- cross: "{n} se zlobí – nech ji chvíli být."
- sulk: "{n} se urazila – pohlaď ji po srsti nebo jí dej pamlsek."
- the wet line becomes `h.splashed ? '{n} je mokrá od konve a mrzutá.' : '{n} zmokla a je mrzutá.'`

**Help (`renderHelp`)** — four rows in **Mazlení** after "Ťuknutí", one in **Zahrada** after "Záhony" (`${n}` =
`esc(nm())`, `${an}` = `esc(acc(nm()))`):

| Row | Picture | Text |
|---|---|---|
| Poplácání | `rearUp` (fallback `loaf`), happy, a tap ring | "Ťukej na ni lehce prstem pořád dokola. Na zádech má ráda klidné, pravidelné poplácávání a na jednom místě úplně nejradši – zkus ho najít, i správné tempo. Hlavu, bradu, uši a tlapky jen snese, i rychlé bubnování. Ocas nech být a bříško je past: chytí tě za ruku a kope." |
| Než se naštve | `sit` grumpy with `warn` | "Když švihá špičkou ocasu, dává uši do stran a cuká jí kůže na zádech, má toho dost. Přestaň. Rychlé bubnování po zádech, ťukání na ocas a poplácávání, když je mrzutá: pak se naježí, uteče a urazí se. Když ji poplácáváš moc dlouho, jemně tě kousne (z klína seskočí). Při jídle ji nech. Rychlé ťukání kamkoli ji zlobí – podle povahy to vezme jako hru, urazí se, nebo uteče do vedlejší místnosti, a Mazlení klesne. Spící ${n} na jedno ťuknutí jen cukne uchem, rychlé ťukání ji ale vzbudí." |
| Ťuknutí do nosu | `sit` calm with `eyes: 'cross'` | "Ťukni jí jednou do nosu: zašilhá, kýchne a zatřepe hlavou. Třikrát za minutu je ale moc – plácne tě tlapkou (drápky nechá schované) a urazí se." |
| Usmíření | `rub` happy (fallback `sit`) | "Uražená sedí zády k tobě na druhém konci pokoje. Pohlaď ji po srsti, podrbej ji nebo jí dej pamlsek a usmíříte se – otře se ti o ruku. Za pár minut ji to přejde i samo. Když to se škádlením přeženeš, opravdu se zlobí: 20 minut tě neposlouchá, nehraje si a na pohlazení plácne tlapkou. Pak ji nech být. A někdy ti to vrátí…" |
| Konev (Zahrada) | the can + `shake` wet (two) | "Konví zaléváš záhony. Když zaliješ i ${an}, vyskočí, otřepe se a je mokrá a uražená. Návštěvy konví nepokropíš. V zimě a když spí, to nejde." |

**Test hook** (`window.Kocka`): `events` (the last 100 events passed to `handle()`, oldest first, the objects as the
engine gave them), `get tease()` (a copy of `G.st.tease` plus `health()`'s `sulk`, `cross`, `splashed`, `teaseUntil`),
`forcePayback(kind)` (puts `{ type: 'payback', kind }` through `handle()` and skips only the 5 s welcome wait; the other
holding rules apply; returns true when queued). `tools/shots.js` gets a step with a tap on her nose and one with the can
on her in the garden.

### 13.5 Pestering (zlobení rychlým ťukáním, user's decisions 2026-11-21)
Quick taps anywhere on her annoy her: asleep she wakes, then she reacts by her temper and Mazlení (`N.love`) and her
mood drop; **`st.bond` never drops** (user's decision).
- **Input:** `pat.fast` (§13.1) = the quick taps in a row on the same cat, any region, each at most `PESTER_GAP` 250 ms
  after the one before; it is counted across regions (the pat run is not), 1 = not quick.
- **UI detection** (`onTap`, before every other rule for a tap on Koxa): `pat.fast` ≥ 4 (`PESTER_N.awake`), ≥ 3 when
  she is asleep or dozing on the lap (`PESTER_N.asleep`), on Koxa (never a `v:` region), not up the tree, not gone or
  carried, not inside `K.teaseLock` → `gest.cancel()` and `doAct('pester')`. The steady patting at the tail base (bliss,
  400–650 ms) is far slower and stays a pat run; a single tap on a sleeping cat still only flicks an ear.
- **With the slower wake** (§13.3 row 0, released 1.0.32): the pester check comes first on every tap, so one tap is
  never both. A quick run on a sleeper reaches `fast` 3 (pester, she wakes) before its pat run reaches `n` 4; a slower
  run (taps more than 250 ms apart, within `PAT_GAP`) goes to the engine as pats and wakes her hissing at its 4th tap
  (`woken`). Once she is awake the run goes on as for an awake cat. While she hides (§14.1) a tap on her is `seek`, never
  a pester.
- **Engine `pester`** (no argument): refused `outside` on a walk (alone in the garden allowed), up the tree `onTree`;
  kept on the lap's list. Asleep → she wakes with a start (`rouse`: her next nap is planned from now, at least 45 min
  away, `SLEEP.gap`); dozing on the lap → the doze ends and the next nap is planned; woken either way energy −3
  (`wakeEnergy`). Then the **level** = her `temper` (`TEMPERS = ['playful', 'huffy', 'touchy']`, §5), one step up when
  heat is left from teasing (`heatNow > 0`: pestered or teased within about the last 10 min) and one more when grumpy or
  sad (at most touchy). Love `TEASE.pester.love` −1 / −2 / −4, heat +1 / +2 / +3 by the level; eating she leaves the
  bowl (the meal ends, the bowl waits 2 min). Event `pester { temper, level, woke, flee? }` (after `lapLeave`, before
  `sulk`/`cross`):
  - `playful`: a half-play hiss, no sulk; on the lap she jumps off (`leaveLap 'annoyed'`).
  - `huffy`: `offence()` as for a blowUp: a 3-min sulk, or a cross when the heat reaches 5, the payback planned.
  - `touchy`: she runs off (`flee: true`), off the lap, cross for 10–20 min (salt 85; a running cross is kept when
    longer), event `cross`, payback planned.
  While the long offence (`st.off`) runs only the cause is sent (no sulk, cross or flight). Never `rnd(st)`: the same
  state gives the same reaction. Escalation: a playful cat pestered again within 10 min reacts as huffy, a huffy one as
  touchy.
- **Deníček** `temper` (in `TEASE_DIARY` after `payback`; count `cnt.temper`): found at the second reaction:
  "{n} bere zlobení rychlým ťukáním napůl jako hru…" / "… se urazí a odejde na druhý konec místnosti." / "{n} je
  citlivá: … uteče do vedlejší místnosti a dlouho se zlobí."; hint "Jak snese, když ji zlobíš rychlým ťukáním?".
- **UI reaction** (`pesterShow`): `K.place` cleared, `say('hiss')`, ears back, vibrate `bite`, `teaseLock` 1.5 s
  (playful) / 2.5 s. Woken: an arched start first ("{n} se vylekaně probudila."). Playful: a bat at the finger (`swipe`,
  0.7 s), then a hop 90 units aside, sitting there 8 s ("… napůl hravě prskla, plácla po prstu a uskočila. Za chvíli se
  vrátí."). Huffy: `arch` with a hiss, then the sulk spot at the other end of the room ("… odešla se urazit na druhý
  konec místnosti."). Touchy: she runs to a neighbouring room of the house (never out to the garden), cross there
  (`K.sulkPlace` with `fled`, kept until she reaches that room); in the garden to its far end ("{n} zaprskala a utekla do
  kuchyně / do obýváku / do předsíně / na druhý konec zahrady. Teď se zlobí."). The playful
  text comes once a day, the other two always (§11a). Help "Než se naštve" says it (§13.4).

## 14. Play and memories (user's wishes 2026-11-19)

New state (create → `STATE_KEYS` → canonical repair → `shiftTimes`; older saves get the defaults): `hide` (null |
`{ spot, room, since, until }`), `hides` (`{ key, n, at }`: hides that day, the last start), `mem` (`{ today, prev }`, each
`{ birds, cats, toy, fav, walk, food }`), `catch` (null | `{ kind, at, until }`), `catchDay`, `leaves` (when the pile was
last scattered; top level, because `st.yard` exists only while she is in the garden). No `rnd(st)`: every draw is keyed.

**14.1 Hide and seek** (`HIDE`). She hides by herself only in a watched advance: at home for a day already, awake and
free (not on the lap, held, out, in the garden, frightened, at the bowls), 8–21 h, not ill, sulking, cross or offended,
no visitor, guest, Anička (§8c), jealousy, catch, call or payback pending, energy ≥ 30, mood calm or happy, no nap, litter box, meal or
drink due within the hide. One keyed chance 0.3 per 10-minute slot of the clock (salts 12, 13; the spot salt 14), at most
3 a day and 30 min apart: about one hide in two watched hours (measured: 0.45 in 30 min, 1.2 in 2 h, 2 in 4 h). Spots:
`curtain`, `blanket` (living), `wardrobe` (hall), `box` (its room, only in the house: the furniture box, the free one
§6b or a bought one; the UI draws `hideBox` exactly where the box item stands and as big, `boxPose`, and hides the item
meanwhile, so there is never a second box; no box in the house = no box spot). A hide does not split the steps
(the split moved every later draw of a watched advance and changed measured tests): it begins at the end of the step
in which its slot's moment falls and ends at the first step end ≥ `until` (150 s later) with the boo; the UI ticks every
30 s, so it should advance at `health().hiding.until`. `seek { spot }`: right spot → `seekFound` (love +3, fun +6; within
30 s love +5, fun +10), wrong → `seekMiss` (nothing changes). Any other action except buy, sell, deletePhoto, nameKitten,
opened, kidTalk and kidPhoto ends it first (`unhide { by }`), a minigame too; an unwatched advance ends it silently. Schovávaná: the minigame `hide`,
`minigameResult(st, 'hide', { found, secs })`, score `hideScore = max(found, 3·found − ⌊secs/10⌋)`, 1 pamlsek per 2
points, at most 8 a game, inside the shared 30 a day.

**14.2 Dreams.** `mem.today` records minutes at the bird feeder (in the garden, with the player or alone, awake, by day,
not in the rain or up the tree), up to 4 neighbour cats she knew about, the last toy (act, toy minigames, the feather for
two) and whether it was her favourite, a walk, the last treat or favourite food; at a new local day `prev = today`. Also
while nobody watches, so probes stay exact. `dream(st, t)` (pure): null awake; asleep or dozing on the lap a weighted
keyed pick (salts 15, 16) of `bird | cat | toy | walk | food | mouse` (yesterday half weight, always a little mouse and
food), the same for each 15-minute slot from when the sleep began, a repeat of the slot before redrawn once. Deníček `dream` (the last entry, info `{}`): found when a seen advance (at most 10 min) ends with her
asleep or dozing on the lap for 10 minutes (`DREAM_SEEN`), about when the UI shows the first bubble.

**14.3 A catch.** (Picking her up counts as praise; between the garden and the hall she takes the catch along;
during a minigame or Výcvik the catch and its 120 s stand still, `holdCatch` / `returnCatch`; a save made meanwhile has
it with the time it had left.) Back from a walk (also through the cat flap) in a watched advance or by `letIn`: 30 % (salt 17) a catch,
a toy mouse 60 % or a live cricket (salt 18), never a dead animal; `catch` after `back`. `praise`: love +2, bond +1 once a
local day (`catchDay`). Unpraised for 120 s while watched: `catchSnub` + a 3-min sulk (`offence`, no payback); else it
passes silently.

**14.4 The leaf pile.** `leafPile(st, t)`: autumn (Sep–Nov) and not scattered that local day. `leafJump` (in the garden,
awake, not cross): fun +3, scattered until the next day; by herself in the garden with the player, a keyed chance 0.15 per
10-minute slot (salts 19, 20), so at most once a day. Paw prints in the snow are the UI's.


## 15. Šatník (her clothes)

Clothes are bought in the Obchůdek (`SHOP` kind `clothes`, the catalogue `CLOTHES`: slot `body` | `hat` | `mittens`) and
worn from the Šatník; the shop only sells. The rule of the texts: the picture says how she takes it, words only when
something cannot be done or when she ran away.

**15.1 State.** `clothes` = `{ body, hat, mittens }` (an owned item id of that slot or null), `clothesTry` = `{ id: 1 | 2 }`
(escapes in the dressing under way, only for items she dislikes), `wear` = `{ on, done, wait, day }`:

| Key | Type | Meaning |
|---|---|---|
| `on` | `{ body, hat, mittens }`, ms or 0 | when the piece in the slot was put on |
| `done` | `{ id: 0…3 }` | completed wears, saturated; an item is listed from its first wear (= the player knows how she takes it) |
| `wait` | `{ id: ms }` | until when an item is refused after an escape, dropped when it has passed |
| `day` | day key or 0 | the last local day of the loved bonus |

create → `STATE_KEYS` → canonical `repairWear` → `shiftTimes` (`on` and `wait` move, `day` is clamped). A 1.0.36 save gets
an empty wardrobe; a 1.0.37 save keeps what she owns and wears, the wear counts from the load. A broken record never
takes her clothes. Nothing of it changes in `advance` except dropping passed waits, so a probe equals separate advances.

**15.2 Taste** (`clothesTaste(st, id)`, numbers `WEAR`). One draw per item from her seed and a hash of the item's **id**,
so a new item never changes the taste of the others: the lowest 25 % she dislikes, the highest 17 % she loves (about three
of eighteen; the highest draw of all is always loved, so every cat loves one), the rest is neutral. After three completed
wears (kept on at least 10 min, taken off or changed for another piece; the one going on counts from its 10th minute)
a disliked item is neutral for good.

**15.3 Act `dress`** `{ id }` puts on (what was in the slot goes off), `{ slot }` takes off. Nothing happens when the
piece is on already or the slot is empty.
- Refused in the same states both ways, before anything else, so a hide, the lap or her sleep never end by it
  (`dressWhy(st, t)`): `dressOut`, `dressGarden` (alone in the garden, the player in the house), `dressAsleep`, `dressTree`,
  `dressLap`, `dressHeld`, `dressHiding`, `dressScared`, `dressCross`, `dressOffended` (a sulk or the offence after a long
  absence). Illness does not forbid it. A running minigame, training or Zařídit: the UI does not open the screen.
- `dressEscape { id, slot, again }`: only a disliked item, once per dressing from love 80, else twice (`again` = the second
  one); what she wore stays on. The same item is then refused for 60 s (`soonDress { item }`), others are not. She leaves
  the bowls (a meal waits 2 min, as after a pat while eating). Taking off never causes an escape. No draw of `rnd(st)`.
- `dressed { id | null, slot, taste, first? }`. A loved item: love +2 and fun +2, once a local day for the whole wardrobe,
  and the Deníček entry `outfit` (the last one, info `{ ids }` = the loved items she has worn, so the sentence grows; hint
  "Co ráda nosí? Zkoušej jí věci ze šatníku.").

`wardrobe(st)` = `[{ id, slot, owned, worn, taste, known, wait }]` for the UI; the taste is shown only when `known`.

**15.4 The screen** `#screenWardrobe` ("Víc" → Šatník right after Obchůdek, or "Do šatníku" under the clothes in the
shop; the two screens replace each other, so Back always leads to the room). Under the head a large Koxa in `sit` with
her real look and clothes (thin, chubby, ill, asleep; faded when she is out or hiding) stays in sight while the groups
Obleček, Čepice and Rukavičky scroll: owned pieces as picture tiles (`A.outfit(id, item)`, 2–3 columns), a worn one has the
frame and a tick, a loved one she has worn a heart. A tap puts it on or takes it off; "Všechno sundat" while she wears
something. When she cannot be dressed the line at the top says why, the tiles are dimmed and a tap repeats the reason; a
timer redraws them when a sulk or a wait ends. Nothing owned: a sentence and the way to the shop.

**15.5 Reactions.** `dressed`: her picture changes at once; loved = happy eyes, a purr and a heart, neutral = a soft mew
and a calm blink, an item she still dislikes = ears turned. After the screen closes she shows it once in the room when she
is in sight and free: shakes a paw (`shakePaw`) in new mittens, else turns round (`trickSpin`); reduced motion: only a happy
face. `dressEscape`: the screen closes, the view goes to her room, she wriggles (1.1 s, ears back), the piece drops where
she stood (5 s, in the room's picture) and she runs (`run`) to the other end of the room, in the rain under the tree, and
sits there 10 s with her ears back. The only toast of it all: "{n} se vykroutila a utekla. Možná se jí to zalíbí později."
Her clothes are drawn everywhere she is: the scene, the lap, photos, the vet and the pill minigame.

Tests: "Clothes" in `tools/kocka-test.js`, the screen in `tools/kocka-wardrobe-test.js`.

### Drawing the clothes (`src/art.js`, the "clothes" block)

A garment is drawn inside the pose, never over the finished cat, so it moves with the bobbing, the breathing, a head
shake and the thin / chubby body. Without `opts.clothes` the output of every pose is exactly what it was without clothes.

- **Coat:** `coat(R, body, cut)` right after the body it is on, clipped to that body's path; the haunch, the near legs,
  the tail and the head come after it. A cut (`CUT`, `sideCoat()` for the horizontal ellipse bodies) is two curves over
  the body, the collar and the hem, plus the back and belly lines the pattern runs between and the places of the marks.
  Where the front legs start on the chest (sitting from the front, climbing, held up) the coat goes over them
  (`coatOver()`). The rump, the tail and the lower legs stay bare.
- **Sleeves:** `sleeve: 0..1` on a limb = how much of its first curve the sleeve covers (also the collar on a stretched
  neck); `hi` = it starts high on the body, so it takes the coat's upper colour.
- **Mittens:** `front: true` on a limb or `paw()` marks a front paw; the mitten is drawn instead of it, turned with the
  leg. A new pose needs only these flags. A paw that is not drawn has no mitten.
- **Hats:** `HATS` in the head's own frame, drawn last in `head()`, with a view from behind (sulk, window). The brim
  stays above the eyes (y -11 there) and the ears show beside it. `noHat` in the head's options when only
  the ear tips show (hideBlanket).
- **Motifs:** `motif` of a `CLOTHES` entry: marks (`MARK`: few and large, they must read on a cat 5 cm high) and for some
  a pattern of the whole coat (`WEAVE`: the rainbow, the Christmas band, grass blades, waves). `shape` = the kind of hat.
- `outfit(id, entry)` draws one garment alone for the shop and the wardrobe. `art.html` shows every pose dressed.

## 16. Seasonal rooms and Anička's looks

**Seasonal rooms** (redrawn 2026-12-21, art.js `seasonalDecor`): `roomOpts` gives the art the month, day and week of the
month; a scene without a month (old photos) has no decorations. Every thing hangs or stands on something:

| Room | Places |
|---|---|
| obývák | a string on the curtain rod between the curtains (things on short threads from the curve itself); one thing on the small wall shelf right of the window, next to two books |
| kuchyně | three things on the hooks under the shelf; one thing at the left end of the worktop |
| předsíň | a wreath on a ribbon on the garden door, above the cat flap; one thing on the free hook of the coat rack |

- **Motifs** (`MOTIFS`): one motif dresses all three rooms, with other objects in each. `MOTIF_OF[month][week]` gives five
  different ones a month (weeks = days 1–7, 8–14, 15–21, 22–28, the rest). Spring: catkins, primroses, daffodils,
  tulips, cherry blossom (hearts in May), lilac; summer: meadow flowers, cherries, lavender, grain, sunflowers;
  autumn: apples, rowan, corn, chestnut figures, leaves, pumpkins; winter: gingerbread, dried oranges, straw stars,
  spruce and cones, paper snowflakes. Painted eggs from Palm Sunday to Easter Monday.
- **Holidays** (`FEASTS`) replace single places, one holiday at a time, the first that is on: birthday, New Year's Eve,
  Christmas (a wooden nativity), Advent (a wreath with as many burning candles as Advent Sundays have passed), Easter,
  masopust, čarodějnice, Dušičky. St Nicholas' stocking hangs from the shelf beside the Advent wreath.
- The options carry no year: the moving feasts take the last year in which the date has already come (`yearOf`).
- What hangs before the window glass is drawn after the night's light with its colours already multiplied
  (`nightInk`), because `light()` leaves the glass bright.
- **The Christmas tree** (10 December to 6 January, `A.treeUp(month, day)`; coloured or white, lights shining in the evening and at
  night, presents from 24 December) stands in the left corner of the obývák (`TREE`). The free box starts right in
  front of it, so while the tree is up a box still at its first place is moved to `BOX_BY_TREE` and back afterwards
  (`boxByTree` in index.html changes the stored place, so tapping, sleeping in it and Zařídit agree); a box the player put
  elsewhere is never moved.

**Anička's size, food and winter clothes:** she is drawn at 0.9 of `depth()` (`kidDepth`); Koxa always keeps her own size,
also stroked (she lies turned away from her, the hand reaches her back: option `reach`), carried and on the lap. The offered
bun (a vánočka from December to 6 January) goes into the hand that does not hold or stroke Koxa, in any pose (`food`,
`bite`, `eat`, `chew`): three bites, each chewed. In the garden in winter she wears a coat, a hat, a scarf, mittens and
boots (`winter`).

## 17. Koxa ožívá (user's decision 2026-12-23; the page only: `SK`, `MI`, `SKITS`, `HOLD`, `LAPK` in index.html)
Appearance only: no engine act, nothing saved (except "zoomies today" in `G.seen`), almost no message; its own random
numbers (`fxRnd`). Rule for all of it: she shows it, no sentence does, and what the player wants always comes first.
`Kocka.life(false)` switches it off for a test, `Kocka.skit(id)` starts one scene. Tests: `tools/kocka-life-test.js`.

- **Movement:** a new still pose lands (`landPose`: starts as tall as the old one, goes a little past, settles; the tail
  comes after it); a jump up has a wind-up, a pounce a wiggle. `--kx-sync` keeps the tail, blink and breath going through
  a redraw; it is set only together with a redraw.
- **Micro-acts** (`MICRO`, every 5–10 s, `lifeFree()`): an ear, a look aside, a tilt, a blink, a slow blink (§18), the tail tip, a yawn
  (more in the evening and after waking). Washing goes in stages; a tap catches her with the tongue out; sometimes the
  tongue stays forgotten out. Never the same act twice running, a yawn at most once in 45 s. She sleeps curled up tight in
  the cold, on her side in warmth or sun, on her back from 28 °C.
- **Idle spots** last 18–38 s by day (25–55 s at night, under a shelter), never the same place and pose twice running. While the
  player is with her (a touch or an opening in the last 3 min, `watched`) she rarely wanders off and is back in 30–40 s.
- **Skits:** scenes in steps, each one a `K.act`. `decide()` ends a skit when the act was taken from it or she may not go on
  (`skitStill`), and its `end(why)` puts everything back. Soft: a touch, a treat, a toy or the laser ends it; hard (zoomies
  while she runs): of touches only picking her up; `watch`: leaving the room too. Her own ones keep 20 s apart.
- **Furniture:** the scratcher (paws down the post, a look at the armchair, at the player, at the armchair), the tunnel
  (she dives in, her tail, two eyes in the dark; a tap and she shoots out; meanwhile `K.gone`), the lamp (lit in the
  evening and at night, a tap turns it over; near it her huge shadow on the wall, drawn into the room's `kx-wall` group).
- **Taps on things** (`propTap`): the thing moves at once, then she may look or come: picture, curtains, boot (tips over;
  she sniffs and sneezes), feeder (three taps scare the birds), pond, butterfly (one leap after it). The lampshade and the
  butterfly win over what is behind them; bowls, bed, seats and doors work as before.
- **Zoomies:** once an evening (or relieved after the litter box, at most every 2 h): she freezes, coils up, tears across
  the room (the rug in folds until a tap, leaving or a minute), out, thumping next door, back, and washes as if nothing happened.
- **The welcome** (`hello`): opening the game, or coming back after more than 10 min (never after a reload or a minute in
  another app: the player's place stays), shows the room she is in (not while she hides, nor in the garden when she is out there alone). Happy or calm:
  tail up, she trots to the front, sits with a quivering tail, which then comes down, and leans to the glass with her nose, about 4 s. Sad: she only
  comes. In the garden in rain, snow or frost, or wet, she stays where she is and meows at the player. Grumpy, ill or not
  alone: an ear. Asleep: nothing. Anything the player does ends it.
- **A still finger** on an empty place (`longpress` … `longpressEnd` / `cancel hold`): she walks to it, touches it with her
  nose (or looks up from below it) and purrs until it lifts; lifted sooner, she finishes her way and sits there for 8 s.
  In the garden in rain, snow or frost, or wet, she only looks and meows, unless the finger is right beside her. From another
  room she comes by the chance below; up the tree she calls; otherwise an ear.
- **She follows** the player between the rooms of the house (never from the garden) after 3–6 s with the chance
  `FOLLOW_P` by level (15–70 %), at most once in 90 s, and sits with her back turned.
- **The lap:** happy, she kneads (6–10 s, a pulsing purr); stroking the head, ears, chin or back closes her eyes and turns her
  head to the hand; a finger held by her paw, chin or belly gets the paw laid over it. `upset()` (ears back, squint, open
  mouth, the warning tail) drops all of these, so a warning (§13) is never covered.
- **Also:** the chase runs as a circuit in two lanes; kittens are named after a tap on one of them (the hint line asks);
  Anička stands beside Koxa at Výcvik; reduced motion leaves out the moving scenes.

## 18. Zavři oči (user's decision 2026-12-23; the page only: `LID`, `OCI`, `TIT` in index.html)
Appearance only, like §17: no engine act, no bond or need, nothing saved (except "invited today" in `G.seen`), no toast, no score, not
in the Deníček. `Kocka.life(false)` leaves only the lids themselves. Tests: `tools/kocka-eyes-test.js` (`Kocka.lids`,
`Kocka.eyes(c)`, `Kocka.oci`, `Kocka.tit`, `Kocka.titNow()`).

- **The lids:** a pull down from the top `LID_BAND` (30 %) of the picture closes the player's own eyes; let go, they open by
  themselves in `LID_BACK` ms. It may also start in the strip above the picture (`#lidStrip`) and on a place's button (Input's
  `lidOver`): there a tap, a slip under `LID_BUTTON` (20 px, a mouse), a hold and a sideways drag stay the button's, and after a pull no click of it follows; the next press counts at once. Input tells a pull from a stroke (`lidZone`, `lidStart` / `lid` / `lidEnd` / `cancel lid`; decided
  once, within 40° of straight down); a pull never starts on a cat or within `LID_RAY` px above one (in Cukr, káva, limonáda only not on her), in a minigame, at Výcvik,
  with the laser, on Anička, beside a finger that calls her or while she is carried. The art gives two rigid layers (`A.lids`, `A.lidPose`); a frame only
  moves them (`lidPut`: two transforms, one opacity). They are a soft dusky plum dark with a blurred edge: no lashes, no crease, no skin
  colour (nothing in the game may disgust). `c` = 0 open … 1 shut, `LID_SHUT` .985, open again under `LID_OPEN` .72.
  At rest `#lids` is hidden. Behind shut lids there is always the room's own light (`A.lidInside`). Below `LID_SHUT` nothing
  else happens: a pull by mistake costs nothing. Reduced motion: the picture only goes dark. A hidden page or another window opens them.
- **The game moves them too:** `lidCut(fn)` (a blink too quick to see closing hides a cut), `lidAuto(fn)` (the player's
  slow blink), `lidNudge()` (a dip: "try it"; a finger may take it over).
- **The slow blink:** shut for `BLINK_MIN` (0.6 s) or longer. Whoever saw it answers after 0.8–1.5 s, at most once in 6 s: Koxa,
  free or on the lap, blinks slowly, smiles and purrs (washing, she stops first); from behind she pricks her ears;
  sulking she turns round at the third one (the sulk goes on, making up stays with the player); cross, eating or busy only
  an ear; asleep, hiding, elsewhere nothing. Visitors by trait (`BLINK_P`), the shy one always, and she stays for 8 s. She says
  it herself too (`MA.slow`).
- **Cukr, káva, limonáda:** kept shut for `OCI_FIRST` (1.6 s; `OCI_GO` 0.8 s in the game or when she has invited), and only
  when `ociCan()`: happy or calm, free, wanting nothing, alone with the player, no wet lawn. She comes a step
  closer with every closing: 3 or 4 stills (`ociPlan`: far, mid, near, edge; `ociPlace`; `ociFits` drops those a low screen cuts or
  an arrow covers), then an ending, mostly by her temper: pounce (playful), nose to the glass (huffy), rubbing
  (touchy). The near stills show clearly her: her front, or (`tail`) her back with the tail tip flicking; at the glass (`nose`) her face
  is 3.8×, straight, and smiles from the first moment (as in the peek over the edge: no stare), the leap grows gently to 2.6×. In the dark: four steps heard, felt and seen as paw prints that
  grow and come lower, apart from each other, the older ones fade; then a pat or a purr every
  `OCI_PAT` ms. One closing moves her once. The hint line says what to do until the ending has come.
- **A hand on her face:** at a near or edge still a tap or a stroke does not end the game but takes it to the ending "rubbing"
  (`ociTouch`: under `lidCut` she is there and rubs against the hand, a purr, a heart); during the endings nose and rubbing it
  only adds a purr and a heart. Holding her still picks her up, and on the farther stills a touch ends the game as below.
  While she is that close nothing flies in front of her (`#world.close`).
- **The statue rule:** with open eyes she never changes her place, size or pose (`kx-stone` stops her loops). Four things may
  move: the tail tip, an ear (a closing too short, a peek through the lashes), the eyes, and a peek out of a hiding place
  after `OCI_PEEK`. The ending is the only scene seen. A cut happens only at `c` ≥ `LID_SHUT`, always with `update(true)`.
- **Every way out** goes through `skitDone(why)` → `ociEnd(why)`: it is a soft, watched skit with its own `K.act`, so a touch, a
  treat, a toy, the laser, a call, another room, a screen, sleep, the bowl, a hidden page or, while the lids are not quite open, another window (`lidDrop`) end it (`ociWatch` looks every
  200 ms) and what the player did happens at once. A real still: she goes on from there; a hiding place: she comes out. A
  close-up (`OCI_NEAR`) stands nowhere on the floor: she is put at `ociFront()` under `lidCut`, and until then `kPos()` gives
  that place. Left alone for `OCI_WAIT` (40 s) she gives up. After a game, finished or not, she rests `OCI_REST` (8 s); then a long closing starts a new one, and `OCI.last`
  makes it a different one. When she cannot play, a long closing is answered as a slow blink.
- **The invitation** (`ociAsk`): once a day, happy, watched: she crouches far off and stares for `ASK_MS`, the lids dip twice, the hint line
  says what to do; ignored she stretches and washes.
- **The tit:** in the obývák by day, not in rain, first 1–3 min after opening, then every 10–20 min for 25–40 s: a picture of its own
  behind the glass (`#titBox`, cut to it), so the room is never redrawn. It hops, pecks, looks in, only where the glass is seen (`titSpan`: not
  behind an arrow or the curtain). Koxa, when free, watches it once a visit: from the sill with her back to us, or, where the arrows would cover
  her head, from the floor where she is, her face to us: big eyes, the gaze and the head up to the window. She chatters her
  teeth three times (`chatter`: the head trembles a little, from the front the lower lip goes, no teeth; `titMark`: strokes between her and the bird), never
  with `warn`, which means an annoyed cat. It flies off, she looks after it. A tap sends it off and she lays her ears back. Reduced motion: it only appears, and she only looks.
