// Kočka: all the drawing of Koxa (the user's black tortoiseshell cat), her places and the items. Pure SVG strings + CSS.
// One global factory; nothing touches the DOM. Copied into games/kocka/index.html by tools/kocka-dev/assemble.js.
//
// API of KockaArt():
//   css                      keyframes and classes (blink, ear twitch, tail sway by mood, sleep breathing, purr shiver,
//                            sneeze, wriggle, Zzz, fleas, gait, weather and lightning, Škádlení); prefers-reduced-motion
//                            turns it off (the lightning then never shows).
//                            Inject once. The class kx-flick on any ancestor of a cat (or on the svg): her right ear twitches
//                            once (~.4 s; for a tap on a sleeping cat: add it, remove it after ~450 ms).
//   cat(pose, opts)          <svg class="koxa"> viewBox 0 0 200 200, the cat stands on y≈186 (centre x 100; see anchors).
//                            opts = { mood: 'happy'|'calm'|'grumpy'|'sad', thin, chubby, ill: null|'fleas'|'tummy'|'cold',
//                            ears: 'up'|'back'|'turned', purring, asleep, meow, openMouth, wet, noProp } (a mood string
//                            works as opts too). Škádlení options (applied after the pose chose its face, so no pose
//                            overrides them; the face ones are ignored when she faces away):
//                              eyes: 'cross' (cross-eyed, both pupils turned to the nose) | 'squint' (pinched tight "><",
//                                contented-annoyed);
//                              achoo: a one-time sneeze: the head jerks forward and down once (kx-achoo .5 s), eyes squint
//                                unless opts.eyes, mouth open (not the cold's looping kx-sneeze; put fx('puff') on
//                                headPoint().nose);
//                              shakeHead: the head shakes left–right twice (kx-shakeHead .6 s, once);
//                              warn: the tail tip lashes fast (kx-warn .35 s), ears 'turned' unless opts.ears, the skin on
//                                the back twitches (kx-twitch .9 s: a ginger ripple with ticks above it); a pose without a
//                                tail only turns the ears;
//                              grab (belly, lapBelly): the front paws hug the hand just above the belly (round about
//                                (118, 114); lapBelly zoomed) with short legs, the paws apart, the hind legs bunny-kick (kx-kick
//                                .4 s), wide eyes, a small smile; soft paws with beans, never claws.
//                            "Koxa ožívá" options (the face ones are ignored when she faces away or sleeps):
//                              gaze: [gx, gy]: where she looks, gx −4…4 (+ = the viewer's right in the unflipped art), gy
//                                −3…3; happy arcs open for it, closed, squinting and crossed eyes ignore it;
//                              tilt: degrees added to the head's rotation (±14); earTurn: 'L' | 'R': that ear (the viewer's
//                                left / right) turned aside;
//                              eyes: also 'huge' (round black pupils), 'half' (calm, half shut), 'closed'; content: true =
//                                half + the cat smile;
//                              yawn: once, 1.7 s (kx-yawn on the head, kx-yawnM on the mouth; in the box she stretches up
//                                out of it); blep: the tongue tip forgotten out of a closed mouth; nose: the head leans to
//                                the glass once (kx-nose .5 s);
//                              tip: only the tail tip flicks (kx-warn kx-tip); quiver: the tail trembles (kx-quiver; a number below 1: still, that much of the way up; sit
//                                holds it straight up); tailUp (walk, trot, walk1..walk4): the tail up with a hooked tip;
//                              groom: 'lick' (default, a small tongue on the paw below the chin) | 'wipe' (the paw over the cheek
//                                and the ear) | 'chest' (the head bowed) | 'freeze' (caught: eyes wide, the tongue out, nothing moves);
//                              tailNose (sleep, lapCurl): the tail round her, its tip over the nose;
//                              knead (loaf, lapLoaf): only the two small front paws press in turn (kx-knead .7 s);
//                              pawOver: [u, v] (lapLoaf, lapCurl): the near front paw lies over that point of the cat's
//                                viewBox, within 46 units of its rest and never over her face (it stops below the chin); see lapPaw.
//                            "Zavři oči" options:
//                              slowBlink: true: a slow, tender blink once (1.7 s: kx-sbU, the upper lid of both
//                                eyes, kx-sbL the whole shut eye, kx-sbS its line, and a small nod kx-sbnod); smiling eyes open for it; without animation the
//                                eyes stay shut (take the option away after 1.7 s). Ignored from behind, asleep and with
//                                closed, squinting or crossed eyes;
//                              chatter: true: the teeth chatter at a bird: the ears up, the whiskers fanned forward, the head
//                                trembles a little (kx-chatter, .9 s of every 2.2 s); from the front also the chin up and a small
//                                mouth without teeth, its lower lip going in the same time (kx-jaw), and no blink. Not asleep,
//                                yawning or meowing. Put fx('chat') beside the head.
//                            The class kx-stone on an ancestor of a cat: she is a statue, every loop stops but the tail tip of
//                            tip: true, kx-flick, the slow blink, nose and chatter.
//                            The class kx-land on an ancestor of a cat: her tail swings in after a landing (kx-tailLand on
//                            kx-tailW, the group round every tail). --kx-sync on an ancestor (minus the page time in
//                            seconds) keeps the tail, blink, ear and breath loops going through a redraw.
//                            Poses (side views face left: flip the box with scaleX(-1)):
//                            sit, loaf, sleep, stretch, pounce (toys only), eat, drink, groom, sulk (back turned), belly,
//                            carried, wriggle, window (from behind), walk and trot (legs swing by CSS; the step time is
//                            the CSS variable --kx-step on any ancestor: walk .8s, trot .42s by default), walk1..walk4
//                            (still frames a quarter step apart), walkPaw (a walk frozen with the near front paw high), crouch → jumpUp → jumpDown (up to and down from the
//                            sill, chair, counter, lap), climb (on the trunk), onBranch, stalk, shakePaw, and the bigger
//                            lap poses lapLoaf, lapCurl (dozing), lapBelly. Two cats together (the other one in its own
//                            box, flipped to face this one): sniff (standing, the head low and forward: nose to nose),
//                            arch (standoff: arched back, fur on end, puffed tail, ears back; openMouth = hissing with
//                            hiss marks), lickOther (sitting, the head forward and down, eyes shut, a small tongue: licks a loaf / sideLie /
//                            sit in front of it), sideLie (lying on the side, legs to the front; asleep breathes, Zzz),
//                            swipe (play-fight: on the haunches, one paw raised high; pairs with belly or swipe), run (a
//                            gallop by CSS, step --kx-step .34 s by default), rub (standing, leaning forward, the cheek
//                            pushed against whatever is in front: a leg, a hand, another cat; eyes shut, tail straight up
//                            with a hooked tip; sways by CSS). Škádlení: rearUp ("zadeček jako výtah": the chest and the
//                            front paws low on the floor treading in turn by CSS (kx-tread .6 s), the rear up on straight
//                            hind legs, the tail straight up, a happy face; its tailBase lies on the haunch within 15 units
//                            of loaf's, so a pat run there goes on when she lifts it) and shake (standing, shaking herself
//                            off: kx-shake .4 s × 3 then still, fur on end, ears flat, eyes squeezed, motion lines; with
//                            opts.wet the drops fly off once, kx-drops). scratch: up on the hind legs, both front paws clawing a post at her left (kx-claw .6 s),
//                            stands on (118, 186). The others stand on (100, 186).
//   poses                    the list of pose names.
//   posePoints               { scratch: { paws: [x, y] } }: where the right edge of the post must be, at the paws.
//   lapPaw(pose, opts)       [u, v] in the cat's viewBox: where the near front paw lies with opts.pawOver (clamped to her
//                            reach), or rests without it; null for a pose other than lapLoaf and lapCurl.
//   anchors                  { pose: [x, y] } for poses that do not stand on (100, 186): put that point on the spot.
//                            opts.clothes = { body, hat, mittens }: entries of the engine's CLOTHES ({ slot, color, accent,
//                            motif, shape }) or null, any of them missing; drawn inside the pose, see "clothes" below.
//   outfit(id, entry)        <svg> viewBox 0 0 100 100: that garment alone (the shop and the wardrobe), the shapes and the
//                            motif she wears.
//   regions(pose, opts)      [{ id, path, fur: [dx, dy] }] in the cat's 0..200 viewBox, ids from
//                            'nose'|'chin'|'tail'|'paws'|'head'|'ears'|'tailBase'|'belly'|'back' (nose = about 26 × 18
//                            head units round the nose, only when the face is visible, neighbours and kittens too; tailBase = kořen ocasu,
//                            the back just in front of the tail root, in every pose that has 'back'). The list is in
//                            hit-test order: the first region whose path contains the point wins (nose before chin, chin before head, head
//                            before ears, so 'ears' is only the visible ear above the head plus a small margin; rearUp puts
//                            tailBase before paws: its kořen ocasu covers the raised haunch down over the hind legs). Paths
//                            may hold several subpaths (both ears, every paw): use the nonzero rule. `fur` is the unit
//                            vector of stroking along the fur (head → tail; on the head from the forehead over the top,
//                            on the chin and throat downwards). Pass the same opts as cat() (the tail follows the mood).
//   mouth(pose, opts)        {x, y} of her mouth in the cat's viewBox, or null when she faces away.
//   headPoint(pose, opts)    { x, y, nose, back } in the cat's viewBox (kitten and lap zoom applied as in mouth()): x, y =
//                            the middle of the head, nose = {x, y} of the nose tip or null when she faces away (back: true);
//                            null for an unknown pose. For fx('puff') on the nose and fx('splash') on her.
//   room(o) / room(phase, season)  <svg> viewBox 0 0 400 600, preserveAspectRatio xMidYMid slice.
//                            o = { id: 'living'|'kitchen'|'hall'|'garden', phase: 'morning'|'day'|'evening'|'night',
//                            season: 'spring'|'summer'|'autumn'|'winter', sunX: 0..1, holiday: null | id | [ids],
//                            flap: bool (cat flap in the hall door), open: bool (the hall's door, the garden's gate
//                            stand open while somebody walks through), weather, temp, beds: 4|6 (garden: how many beds,
//                            see bedSpots), month: 1–12, day, week: 0–4 (of the month), year (optional), treeDecor:
//                            'colour'|'white' }. Without a month the rooms have no seasonal decorations. Holiday ids: advent,
//                            mikulas, vanoce, silvestr, masopust, velikonoce, carodejnice, dusicky, narozeniny.
//                            weather: 'clear'|'cloudy'|'fog'|'rain'|'storm'|'snow' (null or anything else = clear) in
//                            the garden and every window view: clear = sun / moon and stars, sun patches on the floor;
//                            cloudy = a grey overcast sky with heavy clouds, no sun, moon, stars or sun patches, a
//                            flatter light; fog = a pale veil, the far things (hills, castle, fence, gate, tree) fading,
//                            no sun; rain = overcast, falling rain, puddles; storm = darker, heavier rain and a lightning
//                            flash every 9 s (CSS kx-bolt; none under prefers-reduced-motion); snow = overcast, falling
//                            snow. temp: °C or null: ≤ −2 frost ferns on the window glass, a frosty lawn and a frozen
//                            pond; ≥ 28 a stronger sun, a warm haze and a heat shimmer in the garden (not at night).
//   rooms                    { id: { spots: { name: {x, y} } } } for the four places (room coordinates,
//                            where an item or Koxa stands): living (Obývák: rug, bed, window, chair = armchair seat, sun,
//                            curtain, blanket), kitchen (Kuchyně: bowl, water, counter, window), hall (Předsíň: litter,
//                            door, shoe, mat, wardrobe), garden (Zahrada: door, gate, tree, branch, branch2, bench, feeder,
//                            yard, bed1..bed4, porch, pond, fence, leaves).
//   bedSpots(n)              the garden beds in one row along the bottom: n = 4 (wide, = bed1..bed4) or 6 (narrower,
//                            from bond level Parťačka): [{ x, y, w }] (x = middle, y = the spot's foot, w = width).
//   spots                    the old single-room spots { bowl, water, litter, bed, window, door }, kept for old code.
//   sunPatch(sunX)           {x, y}: the middle of the living-room sun patch on the floor (x 95…235), for a sun nap.
//   lap({ phase, season, place: 'chair'|'bench', weather, temp })  the lap close-up (400×600, slice); weather and temp
//                            as in room(): on the bench the rain, snow, fog, frosty grass and heat are drawn over the
//                            scene (the cat's box goes on top, so it falls behind her); in the armchair only the light
//                            (flatter when grey, the storm's faint flash). lapSpot = { x, y, size }: her
//                            box is size × size, its point (100, 186) at (x, y).
//   crop(name, stage 0..3)   a plant in a bed (viewBox 0 0 100 100, standing on y≈90); crops = names (plant, radish,
//                            carrot, strawberry, tomato, catnip); cropSlot = where a produce drawing can sit on 'plant'.
//   item(name), itemHeld(name)  <svg class="kx-item"> viewBox 0 0 100 100, standing on y≈90; items = the names.
//   icon(name), fx(name), face(mood), vet(), vetSpots  UI icons (24×24, currentColor), effects (40 × 40: heart, zzz,
//                            bang, note, splash = water from the can with drops, puff = a sneeze cloud with two droplets,
//                            sparkle, ripple = rings on the pond, fibre = a curl of sisal, chat = three strokes of chattering teeth), the small head, the vet. item('mug') = the enamel mug (cream, blue rim and handle, a
//                            chip; itemSize 26), one picture: the UI turns it while it falls.
//   Tricks and more poses: trickSit, trickPaw (dej pac), trickSpin (turns round in four small hops: side, front, side, back), trickBeg (panáček), inBox, boxSleep
//                            (asleep in the box, opts.peek: head | eyes | ears | tail | paw | back, opts.peekOut: one eye open
//                            for a moment; both take opts.box = the box's scale), onFence.
//   itemSize[name] = { w, h }  the item's 100 × 100 box in room units; itemPoints: rod / wand tip, cat-tree platforms, the
//                            scratcher's post, the tunnel's mouth and end, the lamp's bulb. Items lampOn (lit), tunnelEyes and
//                            tunnelTail (she is in it) are drawn in the same boxes as lamp and tunnel.
//   <g class="kx-wall">      in the house rooms, empty: on the wall, behind the furniture and the floor (the UI's shadow).
//   Room state classes on the room's container: kx-on-pic (the picture hangs crooked), kx-on-shoe (the boot tipped over),
//                            kx-on-curtR / kx-on-curtL (that curtain swings once, 1.2 s), kx-on-ruff (the rug in folds), kx-on-tree (the
//                            Christmas tree sways once).
//   mouseHole(), mousePeek(phase 0..1), fish(kind) (fishes: goldfish, carp, perch), marker(done)  minigame pieces.
//   shop(sign), shopSpots   Obchůdek (400×600 slice; sign = the text on its sign, from the UI) and where goods go on the counter.
//   postcardFrame(caption), postcardHole (viewBox 300×200), photoFrame(), photoHole (200×236)  frames over a photo.
//   neighbour(id, pose, opts), neighbours = { id: { size } }  the visitors (mourek, liza, bivoj, ciperka, pacicka,
//                            rambo, sedivka, fousek) in any pose; usually sit, walk, loaf, onFence (rooms.garden.spots.fence).
//                            opts.coat = a neighbour id whose coat to wear (neighbour('k1', 'sit', { coat: 'liza', kit: 1 })).
//   girl(pose, opts), girlPoses, girlBox, girlPoints(pose, opts), girlStride, girlLapCat  Anička, paní Nováková's
//                            granddaughter, from the side (viewBox 0 0 240 340, feet at (120, 330); see "Anička" below).
//   Kittens: opts.kit 0..1 in cat(), neighbour(), regions(), mouth() (0 or missing = a grown cat, exactly as without it;
//                            1 ≈ 5–6 weeks, .35 a young cat): the whole cat kitScale(kit) big round her feet (100, 186)
//                            (inside the same 200 box; the coat's size is not used), a bigger round head, big eyes, a
//                            shorter body on shorter thinner legs, a short thin tail. regions() and mouth() with the same
//                            opts already include all of it (do not scale them by kitScale again). kitAnchor(pose, kit) =
//                            the anchor of a kitten (anchors mapped). Kitten play poses (any cat can): tumble (on her back,
//                            paws up; hops and somersaults by CSS) and tailCatch (up on the hind legs, both paws up and
//                            forward batting at something above, e.g. Koxa's raised tail; the near paw bats by CSS).
//   Hiding (schovávaná): hideCurtain, hideBlanket, hideWardrobe draw only what shows of her; the room draws the cover
//                            with room({ hide: 'curtain' | 'blanket' (living) | 'wardrobe' (hall) }): the right curtain
//                            tented over her on the sill (ear points in the fabric), a lump under the armchair blanket, the
//                            wardrobe door ajar with a dark gap. hides[pose] = { room, spot, hide, sc }: put the pose's
//                            point (100, 186) on rooms[room].spots[spot] at depth scale sc (box 212 · sc room units), never
//                            flipped, over room({ hide }). hideBox (hides.hideBox = { box: true }) draws its own box front (opts.box)
//                            like inBox and goes where inBox goes. opts.peek: a little more (curtain: one eye and ear round
//                            the window side; blanket: the head half out; box: the head up to the nose; wardrobe: her
//                            whole head out of the gap); hideBox opts.tailOnly: only the tail tip curling out of the box.
//                            Their regions: 'tail', 'ears', 'head', 'paws' (only what shows) and 'lump' (the cover itself,
//                            last in hit-test order).
//   opts.dreaming (asleep: sleep, lapCurl, loaf / lapLoaf with asleep): the svg gets kx-dream, the paws (kx-dpaw,
//                            kx-dpawB) twitch and the whiskers (kx-whisk, kx-whiskR) flick now and then.
//   dream(kind, opts)        <svg class="kx-bubble"> viewBox 0 0 120 100: a thought bubble whose two small circles lead
//                            down-left to (8, 98) (put that just above her head); dreams = the kinds: bird, cat (opts.id
//                            = a neighbour id or 'koxa': the head), toy (opts.id = an item name, yarn by default), walk,
//                            food (a full bowl; opts.id 'fish' = a goldfish), mouse. The picture bobs (kx-dpic).
//   pawPrint(col)            <svg class="kx-print"> viewBox 0 0 20 20: one paw print in the snow (or in the colour col), toes up.
//   lids({ w, h })           the player's own eyelids for a scene w × h px: { upper, lower (two <svg>, a soft dusky dark, no lashes; put in the page once:
//                            their gradient ids are fixed), top, lashTop (the layers' CSS top is minus that), geo }.
//   lidPose(geo, c)          c 0 (open, both layers outside the scene) … LID_SHUT (.9: the edges meet at geo.yM) … 1 (overlap) →
//                            { u, l } translateY px of the two layers, dim (the opacity of a dark layer below them), inside 0|1.
//   lidInside({ id, phase, season, tree, lamp: { x, y } })  what is seen through shut lids: absolutely placed <i> (kx-lg glows,
//                            kx-ls spots) in % of the room's 400 × 600 box. kx-swell on a kx-lg: it swells once (.7 s).
//   tit({ pose })            <svg class="kx-tit"> viewBox 0 0 40 40: a great tit standing on (20, 36), facing left; sit, peck,
//                            look (at the viewer), fly (flaps). kx-hop on the svg: one hop (.25 s). titSize = its box in room
//                            units, titSpots.living = { sill, bar, away }: where its feet go.
//   Room options: leafPile (garden: the autumn leaf heap at spots.leaves), pawTrail: false (garden winter without the
//                            static trail of paw prints). Items: cricket, bird, leafPile (the heap as an item) and leafBurst
//                            (the heap bursting, leaves flying up and falling once, kx-burst 1.3 s; same size and spot).
function KockaArt() {
  'use strict';
  const C = {
    fur: '#1d1916', fur2: '#28211c', edge: '#54463c', ol: '#f1e2c4',
    patch: '#77441f', patch2: '#b8722f', blaze: '#c98c42',
    eye: '#c8d24a', pupil: '#0e0b09', earIn: '#6e4a40', nose: '#c47c72',
    lid: '#ecdcbf', tongue: '#e48880', bean: '#cf8a80', blush: '#f08c8c',
  };
  const KOXA_C = Object.assign({}, C);
  let COAT = { pattern: 'tortie', blaze: true };   // Koxa; withCoat() swaps it for a neighbour cat
  // a kitten (opts.kit 0..1, see kitParams); null = a grown cat, nothing changes. Set by build() for one pose.
  let KIT = null;
  const OLW = 5;                       // outline stroke (half of it shows outside the silhouette)
  const MOODS = ['happy', 'calm', 'grumpy', 'sad'];
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  let uid = 0;
  // ids unique in the page even when several KockaArt() instances draw into one document
  const tag = 'kx' + Math.floor(Math.random() * 46656).toString(36) + '_';
  // a decimal number: in base 36 an id with a letter added (`${id}c`, 7 + c) was also id number 7c, and her pupil got the window's clip
  const nid = () => tag + (++uid);

  /* ---------- geometry ---------- */
  // a cubic path from a flat list [x0, y0, c1x, c1y, c2x, c2y, x1, y1, …]
  function cub(p) { let d = `M${p[0]} ${p[1]}`; for (let i = 2; i + 6 <= p.length; i += 6) d += 'C' + p.slice(i, i + 6).join(' '); return d; }
  const line = (x0, y0, x1, y1) => [x0, y0, x0 + (x1 - x0) / 3, y0 + (y1 - y0) / 3, x0 + 2 * (x1 - x0) / 3, y0 + 2 * (y1 - y0) / 3, x1, y1];
  const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
  const poly = pts => 'M' + pts.map(q => r1(q[0]) + ' ' + r1(q[1])).join('L') + 'Z';
  const unit = (dx, dy) => { const l = Math.hypot(dx, dy) || 1; return [r2(dx / l), r2(dy / l)]; };
  function sample(p, n = 6) {
    const out = [[p[0], p[1]]];
    for (let i = 2; i + 6 <= p.length; i += 6) {
      const x0 = p[i - 2], y0 = p[i - 1];
      for (let k = 1; k <= n; k++) {
        const t = k / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
        out.push([a * x0 + b * p[i] + c * p[i + 2] + d * p[i + 4], a * y0 + b * p[i + 1] + c * p[i + 3] + d * p[i + 5]]);
      }
    }
    return out;
  }
  // the area of a stroke of width w along a cubic list, as a polygon (for regions)
  function ribbon(p, w) {
    const s = sample(p), L = [], R = [];
    s.forEach((q, i) => {
      const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)], [dx, dy] = unit(b[0] - a[0], b[1] - a[1]);
      L.push([q[0] - dy * w / 2, q[1] + dx * w / 2]); R.push([q[0] + dy * w / 2, q[1] - dx * w / 2]);
    });
    return poly(L.concat(R.reverse()));
  }
  function ellPoly(cx, cy, rx, ry, rot = 0) {
    const a = rot * Math.PI / 180, pts = [];
    for (let i = 0; i < 18; i++) { const t = i / 18 * 2 * Math.PI, x = Math.cos(t) * rx, y = Math.sin(t) * ry; pts.push([cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]); }
    return poly(pts);
  }
  // an irregular soft blob (tortie mottling), deterministic from its seed
  function blob(cx, cy, r, seed) {
    let s = (Math.round(seed) * 7919 + 13) % 233280;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280, n = 9, pts = [];
    const rot = rnd() * Math.PI, ca = Math.cos(rot), sa = Math.sin(rot);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, rr = r * (0.5 + 0.7 * rnd()), x = Math.cos(a) * rr * 1.25, y = Math.sin(a) * rr * 0.7;
      pts.push([cx + x * ca - y * sa, cy + x * sa + y * ca]);
    }
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], z = pts[n - 1];
      if (!i) d += `M${r1((z[0] + a[0]) / 2)} ${r1((z[1] + a[1]) / 2)}`;
      d += `Q${r1(a[0])} ${r1(a[1])} ${r1((a[0] + b[0]) / 2)} ${r1((a[1] + b[1]) / 2)}`;
    }
    return d + 'Z';
  }
  // [x, y, r, kind] → tortie mottling: a dark ginger patch, kind 1 with a brighter core
  const spots = list => COAT.pattern === 'none' ? '' : COAT.pattern === 'tabby' ? tabby() : list.map(([x, y, r, c], i) => {
    const sd = i * 31 + x * 3 + y;
    return `<path d="${blob(x, y, r, sd)}" fill="${C.patch}"/>` + (c ? `<path d="${blob(x + r * 0.2, y - r * 0.15, r * 0.5, sd + 5)}" fill="${C.patch2}"/>` : '');
  }).join('');

  // tabby stripes for a neighbour's coat (in the part's own frame, clipped to it like the patches)
  const tabbyDef = id => `<pattern id="${id}" width="10" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(8)"><path d="M3 0Q6.5 10 3 20T3 40" stroke="${C.patch}" stroke-width="3.6" fill="none"/></pattern>`;
  function tabby() {
    const id = nid();
    return `<defs>${tabbyDef(id)}</defs><rect x="-400" y="-400" width="1000" height="1000" fill="url(#${id})"/>`;
  }

  /* ---------- rig ---------- */
  // Two layers: every part's cream outline first (one sticker-like outline around the whole silhouette, so the black
  // cat never vanishes on a dark page), then the fills and details. Animated groups are opened in both layers with
  // the same class, so their animations stay in step.
  function Rig(o) {
    const R = { ol: [], fi: [], top: [], defs: [], reg: [], o, wear: worn(o), wrap: null, shadow: [100, 186, 60, 5] };
    R.open = (tf, cls, ox = 0, oy = 0, outer = '') => {
      const g = (tf ? `<g transform="${tf}">` : outer ? `<g class="${outer}" style="transform-origin:${ox}px ${oy}px">` : '<g>') + (cls ? `<g class="${cls}" style="transform-origin:${ox}px ${oy}px">` : '<g>');
      R.ol.push(g); R.fi.push(g);
    };
    R.close = () => { R.ol.push('</g></g>'); R.fi.push('</g></g>'); };
    R.part = (d, p = {}) => {
      R.ol.push(`<path d="${d}" fill="${C.ol}" stroke="${C.ol}" stroke-width="${OLW}" stroke-linejoin="round"/>`);
      let s = `<path d="${d}" fill="${p.fill || C.fur}"${p.edge ? ` stroke="${C.edge}" stroke-width="1.4"` : ''}/>`;
      if (p.patches) { const id = nid(); R.defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`); s += `<g clip-path="url(#${id})">${p.patches}</g>`; }
      R.fi.push(s);
    };
    // a leg or tail: a thick round-capped stroke along a cubic list, optional paw at its end
    R.limb = (p, w, q = {}) => {
      const d = cub(p);
      R.ol.push(`<path d="${d}" fill="none" stroke="${C.ol}" stroke-width="${w + OLW}" stroke-linecap="round" stroke-linejoin="round"/>`);
      let s = q.edge ? `<path d="${d}" fill="none" stroke="${C.edge}" stroke-width="${w + 2.6}" stroke-linecap="round" stroke-linejoin="round"/>` : '';
      s += `<path d="${d}" fill="none" stroke="${q.fill || C.fur}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
      for (const [at, len, c] of q.bands || []) s += `<path d="${d}" fill="none" stroke="${c ? C.patch2 : C.patch}" stroke-width="${r1(w * 0.62)}" stroke-linecap="round" stroke-dasharray="${len} 999" stroke-dashoffset="${-at}"/>`;
      // q.blend: the first part of the limb without its edge, so it grows out of the body instead of ending in a disc on it
      // (a tabby keeps her stripes there)
      if (q.blend && !R.wear.body) {
        const root = c => `<path d="${cub(subCub(p.slice(0, 8), 0.001, q.blend))}" fill="none" stroke="${c}" stroke-width="${r1(w + 3.8)}" stroke-linecap="round"/>`;
        s += root(q.fill || C.fur);
        if (COAT.pattern === 'tabby') { const id = nid(); R.defs.push(tabbyDef(id)); s += root(`url(#${id})`); }
      }
      R.fi.push(s);
      if (q.sleeve) sleeve(R, p, w, q.sleeve, q.fill, q.hi);
      if (q.paw) paw(R, p[p.length - 2], p[p.length - 1], q.paw[0], q.paw[1], q.front ? Object.assign({ from: armDir(p), lw: w }, q) : q);
    };
    R.raw = s => R.fi.push(s);
    R.region = (id, path, fur) => R.reg.push({ id, path, fur });
    return R;
  }
  function paw(R, x, y, rx, ry, q = {}) {
    if (q.front && R.wear.mittens) {
      mitten(R, x, y, rx, ry, q);
      return R.region('paws', ellPoly(x, y, rx + 4, ry + 4), [0, 1]);
    }
    R.part(ell(x, y, rx, ry), { edge: true, fill: COAT.socks || q.fill });
    R.region('paws', ellPoly(x, y, rx + 4, ry + 4), [0, 1]);
    if (q.toes) R.raw(`<path d="M${r1(x - rx * 0.32)} ${r1(y + ry * 0.15)}v${r1(ry * 0.75)}M${r1(x + rx * 0.32)} ${r1(y + ry * 0.15)}v${r1(ry * 0.75)}" stroke="${C.edge}" stroke-width="1.3" stroke-linecap="round"/>`);
    if (q.beans) R.raw(`<g fill="${C.bean}"><ellipse cx="${x}" cy="${r1(y + ry * 0.2)}" rx="${r1(rx * 0.42)}" ry="${r1(ry * 0.36)}"/><circle cx="${r1(x - rx * 0.5)}" cy="${r1(y - ry * 0.42)}" r="${r1(rx * 0.17)}"/><circle cx="${x}" cy="${r1(y - ry * 0.6)}" r="${r1(rx * 0.17)}"/><circle cx="${r1(x + rx * 0.5)}" cy="${r1(y - ry * 0.42)}" r="${r1(rx * 0.17)}"/></g>`);
  }
  function tail(R, p, w = 13, cls = '', full = false) {
    if (KIT) { if (!full) p = p.map((v, i) => r1(p[i & 1] + (v - p[i & 1]) * KIT.tl)); w = r1(w * KIT.tw); }   // a kitten: short and thin
    R.tailRoot = [p[0], p[1]];
    R.open('', 'kx-tail' + (cls ? ' ' + cls : '') + (R.o && R.o.quiver && !(R.o.quiver < 1) ? ' kx-quiver' : ''), p[0], p[1], 'kx-tailW');
    const bands = COAT.pattern === 'none' ? [] : [[30, 11, 0]];   // no ginger band on a plain coat
    if (R.o && (R.o.warn || R.o.tip)) {
      // a warning, or only the tip flicking (o.tip): the tip (the second half of the last curve) is its own group and lashes fast (kx-warn)
      const n = p.length, a = p.slice(n - 8), m = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
      const P0 = [a[0], a[1]], P1 = [a[2], a[3]], P2 = [a[4], a[5]], P3 = [a[6], a[7]];
      const q1 = m(P0, P1), q2 = m(P1, P2), q3 = m(P2, P3), s1 = m(q1, q2), s2 = m(q2, q3), mid = m(s1, s2).map(r1);
      R.limb(p.slice(0, n - 6).concat(q1.map(r1), s1.map(r1), mid), w, { edge: true, bands });
      R.open('', R.o.warn ? 'kx-warn' : 'kx-warn kx-tip', mid[0], mid[1]);
      R.limb(mid.concat(s2.map(r1), q3.map(r1), P3), w, { edge: true });
      R.close();
      R.warnTip = P3;
    } else R.limb(p, w, { edge: true, bands });
    R.close();
    R.region('tail', ribbon(p, w + 6), unit(p[p.length - 2] - p[0], p[p.length - 1] - p[1]));
  }
  // thin / chubby: the body (not the head or legs) narrower or wider around x = cx (or y = cy for lying poses)
  const bw = o => (o.thin ? 0.84 : o.chubby ? 1.16 : 1);
  const btfX = (o, cx) => bw(o) === 1 ? '' : `translate(${cx} 0) scale(${bw(o)} 1) translate(${-cx} 0)`;
  const btfY = (o, cy) => bw(o) === 1 ? '' : `translate(0 ${cy}) scale(1 ${r2(1 - (1 - bw(o)) * 0.7)}) translate(0 ${-cy})`;

  /* ---------- clothes (opts.clothes = { body, hat, mittens }: CLOTHES entries of the engine) ---------- */
  // Every garment is drawn inside the pose: the coat right after the body it is on (clipped to it), a sleeve on every
  // front leg, a mitten instead of every front paw, the hat last in the head's own group. So they move with it.
  const INK = '#2e2118';
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const LOW = { rainbow: '#3b8fdc', ocean: '#1c6fa8', grass: '#2c8a37' };   // the colour of these coats where a leg starts
  const garment = it => {
    const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
    return { c: hex(it.color, '#da2440'), a: hex(it.accent, '#fff2db'), motif: String(it.motif), shape: String(it.shape), sleeve: has(LOW, it.motif) ? LOW[it.motif] : null };
  };
  function worn(o) {
    const w = {};
    if (o && o.clothes && typeof o.clothes === 'object') for (const s of ['body', 'hat', 'mittens']) { const it = o.clothes[s]; if (it && it.slot === s) w[s] = garment(it); }
    return w;
  }
  const darker = (c, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  // quadratic curves [x0, y0, cx, cy, x1, y1]
  const mixQ = (a, b, t) => a.map((v, i) => r1(v + (b[i] - v) * t));
  const quadD = (q, m = 'M') => `${m}${q[0]} ${q[1]}Q${q[2]} ${q[3]} ${q[4]} ${q[5]}`;
  const between = (a, b) => quadD(a) + quadD([b[4], b[5], b[2], b[3], b[0], b[1]], 'L') + 'Z';
  const onQ = (q, u) => [0, 1].map(i => r1((1 - u) * (1 - u) * q[i] + 2 * u * (1 - u) * q[i + 2] + u * u * q[i + 4]));
  // the part a..b of a cubic
  function subCub(p, a, b) {
    const m = (u, v, t) => u + (v - u) * t;
    const left = (q, t) => {
      const l = [[], []];
      for (const i of [0, 1]) { const [A, B, D, E] = [q[i], q[i + 2], q[i + 4], q[i + 6]], x = m(A, B, t), y = m(B, D, t), z = m(D, E, t), s = m(x, y, t); l[i] = [A, x, s, m(s, m(y, z, t), t)]; }
      return [0, 1, 2, 3].flatMap(k => [l[0][k], l[1][k]]);
    };
    const flip = q => [6, 7, 4, 5, 2, 3, 0, 1].map(k => q[k]);
    return flip(left(flip(left(p, b)), 1 - a / b)).map(r1);
  }

  // the motifs' marks, about 10 units in radius; w = the garment, i = which mark of the drawing (for its variety)
  const petals = (n, r, d) => Array.from({ length: n }, (_, i) => { const t = (i / n - 0.25) * 2 * Math.PI; return ell(r1(d * Math.cos(t)), r1(d * Math.sin(t)), r, r); }).join('');
  const STAR = poly(Array.from({ length: 10 }, (_, i) => { const t = (i / 10 - 0.25) * 2 * Math.PI, r = i % 2 ? 4.4 : 10; return [r * Math.cos(t), r * Math.sin(t)]; }));
  const BLOSSOM = petals(5, 4.6, 5.4), CLOVER = [0, 120, 240].map(a => {   // three heart-shaped leaves
    const c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180);
    return cub([0, 0, -10, -3, -7, -13, 0, -9.5, 7, -13, 10, -3, 0, 0].map((v, i, p) => (i % 2 ? r1(p[i - 1] * n + v * c) : r1(v * c - p[i + 1] * n)))) + 'Z';
  }).join('');
  const MARK = {
    snow: w => `<path d="M0-10V10M-8.7-5L8.7 5M-8.7 5L8.7-5M-3.4-8.6L0-5.6L3.4-8.6M-3.4 8.6L0 5.6L3.4 8.6" fill="none" stroke="${w.a}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
    christmas: () => '<path d="M0-11L5.4-3.4H3L7.6 3H4L9.4 9.6H1.8V12.4H-1.8V9.6H-9.4L-4 3H-7.6L-3-3.4H-5.4Z" fill="#23774a"/>',
    grass: w => `<path d="M0 0Q0 7 3.5 11" fill="none" stroke="#e9f7a6" stroke-width="2.2" stroke-linecap="round"/><path d="${CLOVER}" fill="#e9f7a6"/>`,
    flower: (w, i) => `<path d="${BLOSSOM}" fill="${i % 3 === 1 ? '#fff' : w.a}"/><circle r="3.6" fill="${i % 3 === 1 ? '#f2b632' : '#e0567f'}"/>`,
    autumn: (w, i) => `<path d="M0-11L2.6-6L6.4-7.6L5.8-2.8L10.6-2L6.8 2L7.8 5.4L1.2 4.6V11H-1.2V4.6L-7.8 5.4L-6.8 2L-10.6-2L-5.8-2.8L-6.4-7.6L-2.6-6Z" fill="${[w.a, '#a3281d', '#ffe9b8'][i % 3]}"/>`,
    star: (w, i) => (i === 1 ? `<path d="M3.5-9.5A9.6 9.6 0 1 0 9 5A8 8 0 0 1 3.5-9.5Z" fill="${w.a}"/>` : `<path d="${STAR}" fill="${w.a}"/>`),
    ocean: (w, i) => (i ? `<circle r="4" fill="none" stroke="${w.a}" stroke-width="2.2"/>` : '<path d="M-11 0C-6.5-7.4 3-7 7 0L12.4-5.4V5.4L7 0C3 7-6.5 7.4-11 0Z" fill="#ffa63d"/><path d="M-3.4-5Q-.6 0-3.4 5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="-6.6" cy="-1.2" r="1.3" fill="#2e2118"/>'),
    heart: w => `<path d="M0 9C-15-1-8-11 0-4.6C8-11 15-1 0 9Z" fill="${w.a}"/>`,
  };
  // marks = [x, y, scale, turn]
  const marked = (w, marks) => (has(MARK, w.motif) ? marks.map(([x, y, s, a], i) => `<g transform="translate(${r1(x)} ${r1(y)})${a ? ` rotate(${a})` : ''} scale(${s})">${MARK[w.motif](w, i)}</g>`).join('') : '');

  // A coat's cut on one body: N the collar and H the hem (curves over the whole body, the ends outside it); T and B the
  // back and the belly line, between which the pattern runs along the body (upright bodies: the collar and the hem);
  // at = where the marks go; fold = the creases.
  const LEVEL = k => cut => mixQ(cut.T || cut.N, cut.B || cut.H, k);
  const RAINBOW = ['#e8414f', '#f58b2e', '#f8d13c', '#52b957', '#3b8fdc', '#8b57c4'];
  const WEAVE = {
    rainbow: (w, cut) => RAINBOW.map((c, i) => `<path d="${between(LEVEL(i / 6)(cut), LEVEL((i + 1.1) / 6)(cut))}" fill="${c}"/>`).join(''),
    christmas: (w, cut) => { const a = LEVEL(0.3)(cut), b = LEVEL(0.72)(cut); return `<path d="${between(a, b)}" fill="${w.a}"/><path d="${quadD(LEVEL(0.22)(cut))}${quadD(LEVEL(0.8)(cut))}" fill="none" stroke="${w.a}" stroke-width="2.6" stroke-dasharray="2.6 4"/>`; },
    grass: (w, cut) => {
      const lo = LEVEL(1)(cut), hi = LEVEL(0.56)(cut), n = 9; let d = quadD(lo);
      for (let i = n; i >= 0; i--) { const u = i / n; d += `L${onQ(lo, u).map((v, k) => r1(v + (onQ(hi, u)[k] - v) * 0.3)).join(' ')}`; if (i) d += `L${onQ(hi, u - 0.4 / n).join(' ')}`; }
      return `<path d="${d}Z" fill="#2c8a37"/>`;
    },
    ocean: (w, cut) => {
      const q = LEVEL(0.56)(cut), lo = LEVEL(1.1)(cut), n = 5; let d = `M${onQ(q, 0).join(' ')}`;
      for (let i = 0; i < n; i++) { const [mx, my] = onQ(q, (i + 0.5) / n); d += `Q${mx} ${r1(my + (i % 2 ? 8 : -8))} ${onQ(q, (i + 1) / n).join(' ')}`; }
      return `<path d="${d}${quadD([lo[4], lo[5], lo[2], lo[3], lo[0], lo[1]], 'L')}Z" fill="#1c6fa8"/><path d="${d}" fill="none" stroke="${w.a}" stroke-width="3"/>`;
    },
  };
  // the coat on the body path d: put it right after that part, in the same group
  function coat(R, d, cut) {
    const w = R.wear.body;
    if (!w) return;
    const { N, H } = cut, [a, b] = [nid(), nid()], g = between(N, H);
    const len = Math.hypot(...onQ(N, 0.5).map((v, i) => onQ(H, 0.5)[i] - v)), n1 = mixQ(N, H, 6 / len), h1 = mixQ(N, H, 1 - 5.5 / len);
    R.defs.push(`<clipPath id="${a}"><path d="${d}"/></clipPath><clipPath id="${b}"><path d="${g}"/></clipPath>`);
    R.raw(`<g clip-path="url(#${b})"><g clip-path="url(#${a})"><path d="${g}" fill="${w.c}"/>${has(WEAVE, w.motif) ? WEAVE[w.motif](w, cut) : ''}${marked(w, w.motif === 'christmas' ? cut.trees || [0.22, 0.5, 0.78].map(u => [...onQ(LEVEL(0.5)(cut), u), 0.8]) : w.motif === 'rainbow' ? [] : cut.at)}` +
      `${cut.fold ? `<path d="${cut.fold}" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" opacity=".45"/>` : ''}` +
      `<path d="${between(N, n1)}${between(h1, H)}" fill="${w.a}"/><path d="${quadD(n1)}${quadD(h1)}" fill="none" stroke="${INK}" stroke-width="1.2" opacity=".6"/><path d="${quadD(N)}${quadD(H)}" fill="none" stroke="${INK}" stroke-width="3.4"/></g>` +
      `<path d="${d}" fill="none" stroke="${INK}" stroke-width="3"/></g>`);
  }
  // the cut on a horizontal body, an ellipse: the collar at x = a, the hem at x = b
  function sideCoat(R, cx, cy, rx, ry, a, b, neck) {
    if (!R.wear.body) return;
    // neck: stretched forward, the collar is on it (sleeve()) and a lies in front of the body
    const t = r1(cy - ry - 3), l = r1(cy + ry + 3);
    coat(R, ell(cx, cy, rx, ry), { N: [a + 8, t, a - 8, cy, a, l], H: [b, t, b + 10, cy, b - 6, l], T: [cx - rx, cy, cx, r1(cy - ry * 2.1), cx + rx, cy], B: [cx - rx, r1(cy + ry * 0.4), cx, r1(cy + ry * 1.7), cx + rx, r1(cy + ry * 0.4)],
      at: [[b - 22, cy - 5, 0.95, -8], [b - 42, cy - 5, 0.75, 10], [b - 35, cy + 12, 0.6, 14], [b - 9, cy + 10, 0.6, -14]].filter((_, i) => !(neck && i === 1)), fold: `M${b - 28} ${l - 3}q3 -8 1 -13M${b - 4} ${cy - 12}q3 5 3 10` });
  }
  const CUT = {
    sit: { N: [64, 96, 100, 113, 136, 96], H: [44, 138, 100, 156, 156, 138], at: [[100, 124, 1.15], [75, 123, 0.85, -12], [125, 123, 0.85, 14]], fold: 'M80 128Q78 134 79 141M120 128Q122 134 121 141', trees: [[100, 126, 0.85], [79, 123, 0.7], [121, 123, 0.7]] },
    sitBack: { N: [62, 98, 100, 122, 138, 98], H: [36, 148, 100, 172, 164, 148], at: [[100, 133, 1.2], [75, 131, 0.85, -12], [125, 131, 0.85, 14]], fold: 'M70 134Q76 140 84 142M130 134Q124 140 116 142' },
    beg: { N: [64, 88, 100, 106, 136, 88], H: [46, 142, 100, 160, 154, 142], at: [[100, 121, 1.1], [78, 134, 0.7, -12], [122, 134, 0.7, 14], [100, 142, 0.55]], fold: 'M72 138q8 -1 12 -5M128 138q-8 -1 -12 -5' },
    hang: { N: [64, 82, 100, 100, 136, 82], H: [50, 138, 100, 156, 150, 138], at: [[100, 114, 1.05], [84, 131, 0.7, -12], [115, 132, 0.7, 14]], fold: 'M76 122q6 0 9 -4M124 122q-6 0 -9 -4' },
    climb: { N: [64, 86, 100, 104, 136, 86], H: [50, 138, 100, 156, 150, 138], at: [[100, 116, 1.05], [84, 133, 0.7, -12], [115, 134, 0.7, 14]], fold: 'M76 124q6 0 9 -4M124 124q-6 0 -9 -4' },
    tailCatch: { N: [64, 90, 102, 112, 134, 88], H: [46, 142, 104, 162, 160, 142], at: [[106, 124, 1.05], [86, 136, 0.7, -12], [125, 138, 0.7, 14]], fold: 'M128 126q-6 0 -9 -4' },
    loaf: { N: [116, 104, 120, 168, 40, 170], H: [144, 104, 152, 196, 60, 206], T: [50, 150, 100, 78, 190, 160], B: [40, 188, 110, 192, 190, 188], at: [[126, 136, 1], [112, 156, 0.75, 12], [74, 173, 0.55, -10], [122, 172, 0.6, -12]], fold: 'M112 176q8 -3 12 -9', trees: [[118, 144, 0.75], [104, 161, 0.7], [131, 156, 0.7]] },
    sleep: { N: [104, 112, 114, 178, 40, 184], H: [140, 112, 152, 200, 60, 210], T: [28, 160, 100, 88, 186, 166], B: [30, 188, 100, 192, 190, 188], at: [[122, 143, 1], [106, 160, 0.7, 12], [108, 176, 0.5, -12]], fold: 'M100 176q8 -3 12 -9', trees: [[122, 145, 0.75], [106, 159, 0.65]] },
    drink: { N: [96, 122, 94, 170, 64, 196], H: [138, 124, 146, 176, 118, 200], T: [66, 166, 118, 108, 180, 170], B: [66, 188, 118, 190, 180, 188], at: [[118, 154, 0.95], [102, 168, 0.65, 12], [124, 174, 0.55, -12]], fold: 'M104 182q7 -3 9 -8' },
    crouch: { N: [104, 118, 108, 166, 50, 170], H: [142, 120, 150, 176, 112, 204], T: [64, 162, 118, 104, 180, 166], B: [64, 188, 118, 190, 180, 188], at: [[122, 150, 1], [108, 167, 0.65, 12], [126, 172, 0.55, -12]], fold: 'M104 182q7 -3 9 -8' },
    stalk: { N: [88, 138, 92, 176, 66, 198], H: [136, 136, 146, 176, 124, 198], T: [52, 172, 115, 128, 178, 172], B: [52, 188, 115, 190, 178, 188], at: [[114, 167, 0.9], [96, 170, 0.6, 12], [130, 174, 0.55, -12]], fold: 'M104 183q5 -3 6 -7' },
    sideLie: { N: [84, 124, 90, 172, 56, 196], H: [138, 122, 148, 170, 128, 198], T: [48, 162, 118, 106, 186, 160], B: [48, 188, 118, 190, 186, 188], at: [[112, 153, 1], [94, 163, 0.65, 12], [126, 170, 0.6, -12]], fold: 'M106 182q6 -4 7 -9' },
    belly: { N: [80, 126, 94, 160, 78, 196], H: [130, 126, 144, 160, 130, 196], T: [44, 160, 112, 116, 178, 160], B: [44, 188, 112, 190, 178, 188], at: [[114, 160, 1, -60], [96, 170, 0.65, -40], [128, 174, 0.55, -70]], fold: 'M122 146q-2 5 -6 6' },
    stretch: { N: [50, 128, 72, 156, 70, 194], H: [112, 92, 140, 124, 146, 162], T: [50, 156, 90, 118, 150, 98], B: [56, 184, 100, 168, 160, 134], at: [[114, 133, 0.95, -20], [94, 148, 0.7], [124, 146, 0.5, -30]], fold: 'M100 162q-1 -7 -5 -11' },
    rearUp: { N: [92, 126, 98, 166, 56, 184], H: [128, 90, 144, 130, 148, 170], T: [58, 166, 110, 118, 160, 92], B: [66, 190, 110, 184, 170, 146], at: [[121, 145, 0.95, -20], [103, 160, 0.65], [131, 155, 0.5, -30]], fold: 'M108 176q-1 -7 -5 -11' },
    arch: { N: [58, 60, 62, 90, 52, 150], H: [146, 46, 142, 84, 152, 116], T: [64, 110, 116, 18, 172, 110], B: [82, 134, 118, 74, 154, 132], at: [[122, 80, 0.95], [98, 84, 0.7, -14], [138, 92, 0.55, 14]], fold: 'M108 100q0 -7 -4 -11' },
    // sitting from the side with the neck stretched forward: the collar is on the neck
    sitNeck: { N: [40, 80, 80, 74, 122, 50], H: [56, 146, 112, 160, 168, 130], T: [58, 100, 92, 122, 122, 84], at: [[116, 124, 1, 8], [98, 137, 0.7, -10], [134, 136, 0.65, 16]], fold: 'M142 130q-6 2 -8 7' },
    sitSide: { N: [58, 100, 92, 122, 122, 84], H: [56, 146, 112, 160, 168, 130], at: [[112, 126, 1, 8], [92, 134, 0.7, -10], [130, 135, 0.65, 16]], fold: 'M140 128q-6 2 -8 7' },
    scratch: { N: [74, 104, 106, 104, 134, 62], H: [90, 148, 134, 152, 172, 112], T: [112, 56, 160, 88, 170, 160], B: [78, 80, 88, 132, 120, 176], at: [[126, 116, 1, 30], [108, 112, 0.65, 10], [143, 118, 0.55, 40]], fold: 'M100 128q5 0 8 -5' },
    tumble: { N: [84, 108, 104, 150, 84, 196], H: [128, 106, 142, 150, 130, 196], T: [80, 146, 118, 90, 156, 146], B: [80, 170, 118, 206, 156, 170], at: [[116, 148, 0.95, -40], [100, 160, 0.6, -30], [120, 170, 0.6, -60]], fold: 'M126 128q-2 5 -6 6' },
  };
  // a coat over the starts of the front legs: drawn after them, in the body's own thin / chubby scaling
  function coatOver(R, d, cut) {
    if (!R.wear.body) return;
    R.open(btfX(R.o, 100)); coat(R, d, cut); R.close();
  }
  // the sitting cat from the front: her legs come out of two short sleeves
  function sitCoat(R, both) {
    if (!R.wear.body) return;
    coatOver(R, SIT, CUT.sit);
    sleeve(R, line(88, 142, 87.4, 157), 15, 1);
    if (both) sleeve(R, line(112, 142, 112.6, 157), 15, 1);
  }
  // a sleeve over the start of a limb (the part 0..t of its first curve), with a cuff; also the collar on a stretched
  // neck. hi: it starts high on the body, where a coat patterned from the back to the belly has its upper colour
  function sleeve(R, p, w, t, fill, hi, ink = 5) {
    const g = R.wear.body;
    if (!g) return;
    const q = p.slice(0, 8), s = sample(q), len = s.reduce((l, v, i) => (i ? l + Math.hypot(v[0] - s[i - 1][0], v[1] - s[i - 1][1]) : 0), 0);
    const c = fill === C.fur2 ? 0.78 : 1, col = darker(hi || !g.sleeve ? g.c : g.sleeve, c), st = (a, b, s1, sw) => `<path d="${cub(subCub(q, a, b))}" stroke="${s1}" stroke-width="${sw}"/>`;
    R.raw(`<circle cx="${p[0]}" cy="${p[1]}" r="${r1(w / 2 + 1)}" fill="${col}" stroke="${INK}" stroke-width="1.6" stroke-opacity=".4"/><g fill="none">` + st(0.02, Math.min(1, t + 1.6 / len), INK, w + ink) + st(0.001, t, col, w + 2) + st(t - 6 / len, t - 5 / len, INK, w + 2) + st(t - 5 / len, t, darker(g.a, c), w + 2) + '</g>');
  }
  // the direction from the paw at the end of a limb back up the limb
  const armDir = p => { const s = sample(p.slice(-8), 4); return unit(s[2][0] - s[4][0], s[2][1] - s[4][1]); };
  // a mitten on a front paw: q.from = the direction of the leg from the paw (none: the leg is hidden behind something),
  // q.lw = the leg's width there; a knitted cuff and one mark
  function mitten(R, x, y, rx, ry, q) {
    const w = R.wear.mittens, far = q.fill === C.fur2 ? 0.78 : 1, foot = ell(x, y, r1(rx + 1.2), r1(ry + 1.4)) + (q.thumb ? ell(x + q.thumb, y - 5, 5, 6.5) : '');
    const at = (l, h) => `${r1(x + ux * l - uy * h)} ${r1(y + uy * l + ux * h)}`, [ux, uy] = q.from ? unit(...q.from) : [0, 0], h = q.lw / 2 + 1, l = q.long || 11;
    const d = foot + (q.from ? `M${at(0, h)}L${at(l, h)}L${at(l, -h)}L${at(0, -h)}Z` : '');
    R.ol.push(`<path d="${d}" fill="${C.ol}" stroke="${C.ol}" stroke-width="6" stroke-linejoin="round"/>`);
    R.raw(`<path d="${d}" fill="${darker(w.c, far)}" stroke="${INK}" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/>` +
      (q.from ? `<path d="M${at(l - 1, h + 1)}L${at(l + q.lw / 3.6, h + 1)}L${at(l + q.lw / 3.6, -h - 1)}L${at(l - 1, -h - 1)}Z" fill="${darker(w.a, far)}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>` : '') +
      (far === 1 ? marked(w, [[x + ux * 2, y + uy * 2.4 - (q.from ? 0 : 0.4), r2(Math.min(0.62, (ry + 1) / 13))]]) : ''));
  }

  // the hats in the head's own frame (the crown at y ≈ -32, the ears at x ±21, the eyes below y -11), from the front or
  // from behind: { d: the outline, s: the drawing }
  const HATS = {
    santa(w, back) {
      const cone = 'M-16-29C-15-44-9-61 4-64C17-66 27-63 33-56L29-51C23-55 17-55 13-52C16-45 16-36 16-29Z', bob = ell(32, -52, 5, 5), brim = 'M-18-33Q0-39 18-33Q22-29 19-24Q0-29-19-24Q-22-29-18-33Z';
      return { d: cone + bob + brim, s: `<path d="${cone}" fill="${w.c}"/><path d="M13-52Q8-55 4-54M-7-38Q-5-49 1-55" fill="none" stroke-width="1.4" opacity=".5"/><path d="${brim}${bob}" fill="${w.a}"/>`, flip: back };
    },
    beanie(w, back) {
      const dome = 'M-17-29C-18-47-10-57 0-57C10-57 18-47 17-29Z', bob = ell(0, -61, 6.5, 6.5), brim = 'M-18-34Q0-40 18-34L20-23Q0-29-20-23Z';
      return { d: dome + bob + brim, s: `<path d="${dome}" fill="${w.c}"/>${marked(w, back ? [] : [[0, -45, 0.62]])}${back ? '<path d="M-10-37Q-10-48-4-55M10-37Q10-48 4-55M0-38V-55" fill="none" stroke-width="1.3" opacity=".45"/>' : ''}<path d="${brim}${bob}" fill="${w.a}"/><path d="M-11-35L-12-26M-4-36.5L-4.5-27M4-36.5L4.5-27M11-35L12-26" stroke-width="1.3" opacity=".45"/>` };
    },
    wreath(w, back) {
      const spots0 = [[-28, -17], [-16, -28], [0, -32], [16, -28], [28, -17]], leaves = 'M-23-20Q-34-25-33-34Q-22-34-20-23ZM-7-28Q-14-36-10-44Q-2-39-4-30ZM23-20Q34-25 33-34Q22-34 20-23ZM7-28Q14-36 10-44Q2-39 4-30ZM-30-12Q-40-10-40-2Q-30-2-27-11ZM30-12Q40-10 40-2Q30-2 27-11Z';
      const fl = spots0.map(([x, y], i) => `<g transform="translate(${x} ${y}) scale(${i % 2 ? 0.72 : 0.84})"><path d="${BLOSSOM}" fill="${i % 2 ? '#fff' : w.c}" stroke-width="4" paint-order="stroke"/><circle r="3.8" fill="${i % 2 ? '#f2b632' : w.a}" stroke="none"/></g>`).join('');
      return { d: leaves + spots0.map(([x, y], i) => ell(x, y, i % 2 ? 7.2 : 8.4, i % 2 ? 7.2 : 8.4)).join(''), s: `<path d="${leaves}" fill="#3f9a45"/>${fl}${back ? `<path d="M-2-24Q-8-12-13-4L-6-6L-3 1Q0-12 0-22Q2-12 5 1L8-6L14-4Q8-14 2-24Z" fill="${w.a}"/>` : ''}` };
    },
    straw(w, back) {
      const dome = 'M-17-29C-18-46-11-55 0-55C11-55 18-46 17-29Z', brim = 'M-34-24C-30-33-14-35 0-35C14-35 30-33 34-24C24-20 12-22 0-22C-12-22-24-20-34-24Z';
      return { d: dome + brim, s: `<path d="${dome}" fill="${w.c}"/><path d="M-10-41Q0-45 10-41M-8-49Q0-52 8-49" fill="none" stroke-width="1.3" opacity=".45"/><path d="M-17.5-33Q0-39 17.5-33L17.5-39Q0-45-17.5-39Z" fill="${w.a}"/><path d="${brim}" fill="${w.c}"/><path d="M-26-26Q0-31 26-26" fill="none" stroke-width="1.3" opacity=".45"/>${back ? `<path d="M-2-37L-9-16L-3-19L0-14L4-19L9-17L2-37Z" fill="${w.a}"/>` : `<path d="M7-38Q4-50 7-58Q12-49 11-39ZM11-39Q14-49 21-53Q20-44 14-37Z" fill="#7cc142" stroke-width="1.8"/><path transform="translate(10 -36) scale(.8)" d="${CLOVER}" fill="#2c8a37" stroke-width="2.2"/>`}` };
    },
    wizard(w, back) {
      const cone = 'M-17-29C-12-44-6-56 5-67Q12-71 18-66Q12-64 11-58C14-47 16-38 17-29Z', brim = 'M-33-23C-29-32-14-34 0-34C14-34 29-32 33-23C22-19 12-21 0-21C-12-21-22-19-33-23Z';
      return { d: cone + brim, s: `<path d="${cone}" fill="${w.c}"/><path d="M11-58Q6-57 3-59" fill="none" stroke-width="1.4" opacity=".5"/><path d="M-16-32Q0-38 16.5-32L15.5-38Q0-44-14-38Z" fill="${w.a}"/><path d="${brim}" fill="${w.c}"/><g stroke="none">${marked(w, back ? [[-3, -46, 0.36]] : [[1, -49, 0.62], [22, -27, 0.01], [-20, -27, 0.32]])}</g>` };
    },
  };
  function hat(R, back) {
    const w = R.wear.hat, h = HATS[has(HATS, w.shape) ? w.shape : 'beanie'](w, back), tf = h.flip ? ' transform="scale(-1 1)"' : '';
    R.ol.push(`<path${tf} d="${h.d}" fill="${C.ol}" stroke="${C.ol}" stroke-width="7" stroke-linejoin="round"/>`);
    R.raw(`<g${tf} stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${h.s}</g>`);
  }
  // one garment alone for the shop and the wardrobe (viewBox 0 0 100 100), with the shapes she wears; it = its CLOTHES entry
  function outfit(id, it) {
    const R = Rig({ clothes: it ? { [it.slot]: it } : {} }), w = R.wear;
    let s = '';
    if (w.hat) { hat(R, false); s = `<g transform="translate(${w.hat.shape === 'santa' ? 45 : 50} ${w.hat.shape === 'wreath' ? 78 : 104}) scale(${w.hat.shape === 'wreath' ? 1.15 : 1.42})">${R.fi.join('')}</g>`; }
    if (w.mittens) {
      for (const [x, a] of [[31, -0.1], [69, 0.1]]) mitten(R, x, 63, 12, 12, { from: [a, -1], lw: 17, long: 24, thumb: x < 50 ? 13 : -13 });
      s = `<g transform="translate(50 50) scale(1.3) translate(-50 -54.5)">${R.fi.join('')}</g>`;
    }
    if (w.body) {
      const arm = [[27, 30, 20, 38, 15, 46, 12, 55], [73, 30, 80, 38, 85, 46, 88, 55]];
      for (const p of arm) sleeve(R, p, 17, 0.97, null, false, 8);
      coat(R, 'M32 14Q50 24 68 14L82 26Q78 44 80 62Q82 76 80 88Q50 94 20 88Q18 76 20 62Q22 44 18 26Z', { N: [20, 10, 50, 28, 80, 10], H: [10, 86, 50, 98, 90, 86], at: [[50, 48, 1.4], [32, 36, 0.75, -12], [68, 36, 0.75, 12], [33, 70, 0.8, 10], [67, 70, 0.8, -10]], fold: 'M24 46Q29 50 28 56M76 46Q71 50 72 56' });
      s = `<g>${R.fi.join('')}</g>`;
    }
    return `<svg class="kx-item" viewBox="0 0 100 100" aria-hidden="true"><defs>${R.defs.join('')}</defs>${s}</svg>`;
  }

  /* ---------- head ---------- */
  const HEAD = 'M0 -32C24 -32 38 -20 38 -1L44 9L36 14C30 26 16 31 0 31C-16 31 -30 26 -36 14L-44 9L-38 -1C-38 -20 -24 -32 0 -32Z';
  const EAR_TORN = 'M-14 4L-3.5 -25Q0 -30 3.5 -25L6.5 -15L2 -12L9 -7L14 4Z';
  const EAR = 'M-14 4L-3.5 -25Q0 -30 3.5 -25L14 4Z', EAR_IN = 'M-8 2L-2 -17Q0 -20 2 -17L8 2Z';
  // the head's outline as a polygon (1 unit outside it), for the head region
  const HEAD_PTS = (() => {
    const half = sample([0, -32, 24, -32, 38, -20, 38, -1]).concat([[44, 9], [36, 14]], sample([36, 14, 30, 26, 16, 31, 0, 31]).slice(1));
    const grow = q => { const l = Math.hypot(q[0], q[1]) || 1; return [q[0] * (l + 1) / l, q[1] * (l + 1) / l]; };
    return half.map(grow).concat(half.slice(1, -1).reverse().map(q => grow([-q[0], q[1]])));
  })();
  const BLAZE = 'M-8 -36Q0 -38 8 -36Q3 -14 1.5 7L-1.5 7Q-3 -14 -8 -36Z';
  const EAR_ROT = { up: 12, turned: 34, back: 64, droop: 76 };
  const MOUTH = { cat: 'M-8 16.5Q-4 21.5 0 16.5Q4 21.5 8 16.5', frown: 'M-6 19.5Q0 15.5 6 19.5', flat: 'M-6 18.5Q0 17 6 18.5', wavy: 'M-8 18q2-2 4 0t4 0t4 0t4 0' };
  // the face for opts: which eyes, mouth and ears
  function expr(o) {
    let eyes = o.asleep ? 'closed' : { happy: 'happy', grumpy: 'grumpy', sad: 'sad' }[o.mood] || 'open';
    if (!o.asleep && o.ill) eyes = 'tired';
    if (COAT.old && eyes === 'open') eyes = 'tired';
    const mouth = o.openMouth ? 'open' : o.meow ? 'meow' : o.ill === 'tummy' ? 'wavy' : { grumpy: 'flat', sad: 'frown' }[o.mood] || 'cat';
    const ears = o.ears || (o.asleep ? 'turned' : { grumpy: 'back', sad: 'droop' }[o.mood] || 'up');
    return { eyes, mouth, ears, ill: o.ill, sneeze: o.ill === 'cold' && !o.asleep, blush: o.ill ? o.ill === 'cold' : o.mood === 'happy' };   // a cold: a pink nose and warm cheeks, never a drip
  }
  // gz = [dx, dy]: where she looks (the pupils shifted, kept inside the eye)
  // sb = { defs }: the slow blink's two lids over the open eye (opts.slowBlink), shut unless the CSS moves them
  function eye(sd, kind, gz, sb) {
    const cx = sd * 15, cy = -1;
    if (kind === 'happy') return `<path d="M${cx - 8} ${cy + 2.5}Q${cx} ${cy - 7} ${cx + 8} ${cy + 2.5}" fill="none" stroke="${C.eye}" stroke-width="3.2" stroke-linecap="round"/>`;
    if (kind === 'closed') return `<path d="M${cx - 8} ${cy}Q${cx} ${cy + 5.5} ${cx + 8} ${cy}" fill="none" stroke="${C.lid}" stroke-width="2.4" stroke-linecap="round"/>`;
    // squint: pinched tight, a ">" / "<" pointing at the nose, with a small crease above it
    if (kind === 'squint') {
      const o = cx + sd * 8.5, n = cx - sd * 6.5, ky = KIT ? cy + 2 * KIT.k : cy;
      return `<path d="M${o} ${ky - 4.8}L${n} ${ky + 0.6}L${o} ${ky + 5}" fill="none" stroke="${C.lid}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M${cx + sd * 2} ${ky - 9.5}Q${cx - sd * 3} ${ky - 8} ${cx - sd * 6} ${ky - 5}" fill="none" stroke="${C.lid}" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>`;
    }
    const big = kind === 'sad' || kind === 'wide' || kind === 'huge' || !!KIT;
    const pr = ({ grumpy: [1.7, 6.6], sad: [5.2, 6.6], wide: [5.8, 7.2], huge: [8, 8.4], tired: [4.4, 6.8], half: [4.6, 7] }[kind] || [3.3, 7.3]).slice();
    let tf = `translate(${cx} ${cy}) rotate(${-sd * 10})`;
    if (KIT) {   // a kitten: bigger, rounder eyes with round pupils, set a little lower and wider
      tf = `translate(${r1(cx * (1 + 0.06 * KIT.k))} ${r1(cy + 2.5 * KIT.k)}) rotate(${-sd * 10}) scale(${KIT.ek})`;
      if (kind !== 'grumpy' && kind !== 'huge') pr[0] = r1(pr[0] + (6 - pr[0]) * 0.6 * KIT.k);
    }
    // cross: both pupils, round and big, pushed into the inner corners towards the nose (and a little down)
    const cross = kind === 'cross';
    let gx = 0, gy = 0, clip = '', hx = 2.8, hy = -3.6;
    if (gz && !cross) {
      const id = nid(), a = sd * 10 * Math.PI / 180;   // back from the eye's own tilt, so both pupils go the same way
      gx = r1(gz[0] * Math.cos(a) - gz[1] * Math.sin(a)); gy = r1(gz[0] * Math.sin(a) + gz[1] * Math.cos(a));
      hx = r1(hx + gx * 0.5); hy = r1(hy + gy * 0.4);
      clip = ` clip-path="url(#${id})"`;
      gz.defs += `<clipPath id="${id}"><ellipse rx="10" ry="${big ? 9.8 : 9}"/></clipPath>`;
    }
    let s = cross
      ? `<g transform="${tf}"><ellipse rx="10" ry="9.8" fill="${C.eye}"/><ellipse cx="${-sd * 5.4}" cy="2.6" rx="4.4" ry="5.2" fill="${C.pupil}"/><circle cx="${r1(-sd * 5.4 + 1.6)}" cy="0.4" r="1.5" fill="#fff"/>`
      : `<g transform="${tf}"><ellipse rx="10" ry="${big ? 9.8 : 9}" fill="${C.eye}"/>${clip ? `<g${clip}>` : ''}<ellipse cx="${clip ? r1(sd * -0.6 + gx) : sd * -0.6}" cy="${(kind === 'sad' ? 1.5 : 0) + gy}" rx="${pr[0]}" ry="${pr[1]}" fill="${C.pupil}"/>${clip ? '</g>' : ''}<circle cx="${hx}" cy="${hy}" r="2.2" fill="#fff"/>`;
    if (big && !cross) s += '<circle cx="-3" cy="3" r="1.2" fill="#fff"/>';
    const lid = { grumpy: [-5.5, 0.5], sad: [1.5, -8.5] }[kind]; // [outer y, inner y]; inner = towards the nose
    if (lid) s += `<path d="M${sd * 12} -12L${-sd * 11} -12L${-sd * 11} ${lid[1]}L${sd * 12} ${lid[0]}Z" fill="${C.fur}"/><path d="M${sd * 10.5} ${lid[0] + 0.3}L${-sd * 10} ${lid[1] + 0.3}" stroke="${C.edge}" stroke-width="1.2"/>`;
    // tired (ill, old): a heavy lid that hangs at the outer corner, so she is sleepy and a little sad, never cross
    if (kind === 'tired') s += `<path d="M${sd * 12} -12H${-sd * 11}V-6.4Q${sd * 1} -6 ${sd * 12} 4Z" fill="${C.fur}"/><path d="M${-sd * 9} -6Q${sd * 1} -5.6 ${sd * 10.5} 2.8" fill="none" stroke="${C.edge}" stroke-width="1.4" stroke-linecap="round"/>`;
    // half: a soft arched lid lower at the outer corner and the lower lid a little up: calm, never the frown of 'grumpy'
    if (kind === 'half') s += `<path d="M${sd * 12} -12H${-sd * 10.6}V-2Q${-sd * 1} -8.5 ${sd * 12} 3.4Z" fill="${C.fur}"/><path d="M${-sd * 10.6} 12H${sd * 12}V6Q0 5.6 ${-sd * 10.6} 7.6Z" fill="${C.fur}"/><path d="M${-sd * 9.6} -2.6Q${-sd * 1} -8 ${sd * 11.5} 3" fill="none" stroke="${C.lid}" stroke-width="2" stroke-linecap="round"/>`;
    if (sb) {
      const id = nid();
      sb.defs += `<clipPath id="${id}"><ellipse rx="10.6" ry="10.4"/></clipPath>`;
      // the upper lid (kx-sbU, an arch lower at the outer corner) sinks only over a third of the eye; then the shut eye (kx-sbL: the
      // whole eye covered, on it the sleeper's soft line kx-sbS) takes over at once, so no frame shows a slit or an empty socket
      s += `<g clip-path="url(#${id})"><g transform="rotate(${sd * 19})"><path class="kx-sbU" d="M-15 -44H15V-11Q0 -23 -15 -11Z" fill="${C.fur}" stroke="${C.edge}" stroke-width="1.4"/></g></g>` +
        `<g class="kx-sbL"><ellipse rx="10.7" ry="10.5" fill="${C.fur}"/><g transform="rotate(${sd * 10})"><path class="kx-sbS" d="M-8 1Q0 6.8 8 1" fill="none" stroke="${C.lid}" stroke-width="2.4" stroke-linecap="round"/></g></g>`;
    }
    return s + '</g>';
  }
  const CLOSED = ['happy', 'closed', 'squint'];
  // An open mouth is small, round and soft: a warm rose inside, a tongue, no teeth and no black hole (user's report
  // 2026-12-23: the wide yawn with fangs and the row of chattering teeth were repulsive).
  const IN_MOUTH = '#9c4a48';
  // the yawn's mouth in the head's frame, inside the head's outline (no separate jaw)
  const lip = d => `<path d="${d}" fill="none" stroke="${C.lid}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
  const yawnMouth = () => `<path d="M-6.8 18.2Q-3.4 19.4 0 16.5Q3.4 19.4 6.8 18.2C7.8 24.4 4.8 29.4 0 29.4C-4.8 29.4 -7.8 24.4 -6.8 18.2Z" fill="${IN_MOUTH}"/>` +
    `<path d="M-5.4 25.8C-4 22.8 4 22.8 5.4 25.8C4.2 28.4 2.4 29.4 0 29.4C-2.4 29.4 -4.2 28.4 -5.4 25.8Z" fill="${C.tongue}"/>`;
  const yawnLip = () => lip('M0 13.6V16.5M-8 17Q-3.8 20.4 0 16.5Q3.8 20.4 8 17');   // stays still over it, so a mouth just opening is never a flat red line
  // chattering at a bird: a small mouth, the lower lip (kx-jaw) goes softly up and down
  const chatMouth = () => `<g class="kx-jaw"><path d="M-4.4 18Q0 15 4.4 18C4.6 22 2.8 24 0 24C-2.8 24 -4.6 22 -4.4 18Z" fill="${IN_MOUTH}"/><path d="M-3 22Q0 19.8 3 22Q0 25.4 -3 22Z" fill="${C.tongue}"/></g>` + lip('M0 13.6V16.5' + MOUTH.cat);
  function faceDetails(h) {
    const gz = h.gaze ? Object.assign(h.gaze.slice(), { defs: '' }) : null;
    const open = !CLOSED.includes(h.eyes), sb = h.slow ? { defs: '' } : null;
    // h.eyeR: the right eye (viewer's) of another kind, one eye open (the box); h.eyeAnim: it opens now and then
    // (kx-peekO over the closed one, kx-peekC) and closes again
    const eR = !h.eyeR ? eye(1, h.eyes) : h.eyeAnim ? `<g class="kx-peekC">${eye(1, h.eyes)}</g><g class="kx-peekO">${eye(1, h.eyeR)}</g>` : eye(1, h.eyeR);
    let s = sb ? `<g>${eye(-1, h.eyes, gz, sb)}${eye(1, h.eyes, gz, sb)}</g>` : open ? `<g${h.chatter ? '' : ' class="kx-eyes"'} style="transform-origin:0px -1px">${eye(-1, h.eyes, gz)}${gz ? eye(1, h.eyes, gz) : eR}</g>` : eye(-1, h.eyes) + eR;
    if (gz || sb) s = `<defs>${gz ? gz.defs : ''}${sb ? sb.defs : ''}</defs>${s}`;
    if (h.eyes === 'sad') s += `<path d="M-19 8q2.6 4.4 0 6.4q-2.6-2 0-6.4z" fill="#a9d8f2"/>`;
    if (h.blush) s += `<g fill="${C.blush}" opacity=".72"><ellipse cx="-26" cy="11.5" rx="4.6" ry="2.7"/><ellipse cx="26" cy="11.5" rx="4.6" ry="2.7"/></g>`;
    s += `<path d="M-4.5 9Q0 7.6 4.5 9L0.9 13.4Q0 14.2 -0.9 13.4Z" fill="${h.ill === 'cold' ? '#d8645a' : C.nose}"/>`;
    if (h.mouth === 'yawn') { /* drawn by head() under the nose */ }
    else if (h.mouth === 'chat') s += chatMouth();
    else if (h.mouth === 'meow' || h.mouth === 'open') s += `<g transform="translate(0 16) scale(${h.mouth === 'open' ? 1.45 : 1}) translate(0 -16)"><path d="M-6.5 16Q0 29 6.5 16Q0 18.5 -6.5 16Z" fill="${IN_MOUTH}" stroke="${C.lid}" stroke-width="1.3" stroke-linejoin="round"/><path d="M-3.4 22.4Q0 26.4 3.4 22.4Q0 20.6 -3.4 22.4Z" fill="${C.tongue}"/></g>`;
    else s += `<path d="M0 13.6V16.5${MOUTH[h.mouth] || MOUTH.cat}" fill="none" stroke="${C.lid}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
    if (h.lick) s += '<g class="kx-lickT" style="transform-origin:0px 16.4px">';
    if (h.tongue === 2) s += `<path d="M-3.6 17.8Q-1.8 19 0 17Q1.8 19 3.6 17.8C4 22 2.2 24 0 24C-2.2 24 -4 22 -3.6 17.8Z" fill="${C.tongue}"/>`;   // licking: a short plain tongue
    else if (h.tongue) s += `<path d="M-2.8 18Q0 25 2.8 18Z" fill="${C.tongue}"/>`;
    if (h.lick) s += '</g>';
    if (h.blep) s += `<path d="M-3.2 18.6Q-1.6 19.2 0 17.4Q1.6 19.2 3.2 18.6C3.5 22.4 2 24 0 24C-2 24 -3.5 22.4 -3.2 18.6Z" fill="${C.tongue}"/>`;   // the forgotten tip
    const wk = `${COAT.whisk ? ` transform="scale(${COAT.whisk} 1)"` : ''} stroke="${C.lid}" stroke-width="1.2" stroke-linecap="round" opacity=".75"`;
    if (h.dream) s += `<g class="kx-whisk" style="transform-origin:-16px 15px"><path d="M-17 12L-50 6M-17 15L-51 15.5M-16 18L-47 25"${wk}/></g><g class="kx-whisk kx-whiskR" style="transform-origin:16px 15px"><path d="M17 12L50 6M17 15L51 15.5M16 18L47 25"${wk}/></g>`;
    else if (h.mouth === 'yawn') s += `<path d="M-19 11L-49 -5M-20 14L-53 4M-20 17L-51 13M19 11L49 -5M20 14L53 4M20 17L51 13"${wk}/>`;   // laid back
    else if (h.chatter) s += `<path d="M-17 11L-50 -5M-18 14L-54 3M-18 17L-52 12M17 11L50 -5M18 14L54 3M18 17L52 12"${wk}/>`;   // fanned forward
    else s += `<path d="M-17 12L-50 6M-17 15L-51 15.5M-16 18L-47 25M17 12L50 6M17 15L51 15.5M16 18L47 25"${wk}/>`;
    if (h.ill === 'tummy') s += `<path d="M35 -27q4.5 6.5 0 9.4q-4.5-2.9 0-9.4z" fill="#a9d8f2" stroke="${C.ol}" stroke-width=".8"/>`;
    return s;
  }
  const clamp = (v, m) => Math.max(-m, Math.min(m, Number(v) || 0));
  // the options that change the face after the pose chose it: o.eyes, o.achoo (squint, mouth open), o.warn (ears
  // turned), o.gaze, o.content, o.yawn, o.blep, o.earTurn, o.slowBlink, o.chatter; of them only o.warn and o.chatter when she faces away
  function faceOpts(o, h) {
    if (h.back) return h.chatter ? H(h, { ears: 'up' }) : o.warn && !o.ears ? H(h, { ears: 'turned' }) : h;
    const q = {}, mouthFree = !(o.meow || o.openMouth || o.achoo);
    if (!o.asleep) {
      if (o.content) { q.eyes = 'half'; if (mouthFree) q.mouth = 'cat'; }
      if (['huge', 'half', 'closed'].includes(o.eyes)) q.eyes = o.eyes;
      if (o.yawn) Object.assign(q, { eyes: q.eyes && !o.content ? q.eyes : 'closed', mouth: 'yawn', tongue: 0, lick: false, blush: false }, o.ears ? null : { ears: 'turned' });
      else if (o.blep && mouthFree && !h.tongue) q.blep = true;
    }
    if (o.earTurn === 'L' || o.earTurn === 'R') q['ear' + o.earTurn] = 'turned';
    if (o.achoo) { q.eyes = 'squint'; q.mouth = 'open'; q.blush = false; }
    if (o.eyes === 'cross' || o.eyes === 'squint') q.eyes = o.eyes;
    if (o.warn && !o.ears) q.ears = 'turned';
    if (o.chatter && !o.asleep && mouthFree && !o.yawn) Object.assign(q, { chatter: true, mouth: 'chat', tongue: 0, blep: false, lick: false, blush: false, ears: 'up' });
    if (Array.isArray(o.gaze) && !o.asleep) {
      const k = q.eyes || h.eyes, at = k === 'happy' ? 'open' : k;   // to look somewhere she opens her smiling eyes
      if (!CLOSED.includes(at) && at !== 'cross') Object.assign(q, { eyes: at, gaze: [clamp(o.gaze[0], 4), clamp(o.gaze[1], 3)] });
    }
    if (o.slowBlink && !o.asleep) {   // the lids need an open eye under them, as the gaze does
      const k = q.eyes || h.eyes, at = k === 'happy' ? 'open' : k;
      if (!CLOSED.includes(at) && at !== 'cross') Object.assign(q, { eyes: at, slow: true });
    }
    return H(h, q);
  }
  // head at (x, y), scale s, rotation rot; h from expr() plus { back, tongue, edge }; also adds the head regions
  function head(R, x, y, s, rot, h) {
    h = faceOpts(R.o || {}, h);
    if (R.o && R.o.dreaming && R.o.asleep && !h.back) h = H(h, { dream: true });   // the whiskers flick in a dream
    // a kitten: the whole drawing is squashed by (KIT.sx, KIT.sy) around the feet (cat()); the head undoes that, so it
    // stays round, and is KIT.hk times bigger
    const K = KIT, hs = K ? r2(s * K.hk) : s, ek = K ? K.ear : 1, o = R.o || {};
    if (o.tilt && !h.back) rot = r1(rot + clamp(o.tilt, 14));
    // one class on the head group: the one-time ones first, then licking, else the cold's sneeze loop
    const nose = o.nose && !h.back;
    const hcls = h.mouth === 'yawn' ? 'kx-yawn' : o.achoo && !h.back ? 'kx-achoo' : nose ? 'kx-nose' : o.shakeHead ? 'kx-shakeHead' : h.lick ? 'kx-lick' : h.sneeze ? 'kx-sneeze' : h.slow ? 'kx-sbnod' : h.chatter ? 'kx-chatter' : '';
    R.open(K ? `translate(${x} ${y}) scale(${r2(1 / K.sx)} ${r2(1 / K.sy)}) rotate(${rot}) scale(${hs})` : `translate(${x} ${y}) rotate(${rot}) scale(${s})`, hcls, 0, hcls === 'kx-nose' ? 11 : 30);
    const earOf = sd => { const k = (sd < 0 ? h.earL : h.earR) || h.ears; return [EAR_ROT[k] != null ? EAR_ROT[k] : 12, k === 'droop' ? 5 : k === 'back' ? 3 : 0]; };
    for (const sd of [-1, 1]) {
      const [ea, dy] = earOf(sd);
      R.open(`translate(${sd * 21} ${-22 + dy}) rotate(${sd * ea})${K ? ` scale(${ek})` : ''}`, sd > 0 ? 'kx-ear kx-earR' : 'kx-ear', 0, 0);
      R.part(sd > 0 && COAT.torn ? EAR_TORN : EAR, { patches: sd > 0 ? spots([[4, -3, 10, 0]]) : '', edge: !!h.back });
      if (!h.back) R.raw(`<path d="${EAR_IN}" fill="${C.earIn}"/>`);
      R.close();
    }
    R.part(HEAD, { edge: h.edge !== false, patches: h.back ? spots([[25, -22, 12, 0], [-8, 27, 10, 0]]) : (COAT.blaze ? `<path d="${BLAZE}" fill="${C.blaze}"/>` : '') + spots([[-31, 13, 10, 0], [27, -22, 9, 0], [-24, -25, 5, 1]]) });
    if (h.mouth === 'yawn') {
      R.open('', 'kx-yawnM', 0, 15);
      R.raw(yawnMouth());
      R.close();
      R.raw(yawnLip());
    }
    if (!h.back) R.raw(h.chatter ? `<g transform="translate(0 -4)">${faceDetails(h)}</g>` : faceDetails(h));   // the chin up
    else R.raw(`<path d="${h.chatter ? 'M-37 9L-54 0M-37 13L-56 10M37 9L54 0M37 13L56 10' : 'M-37 11L-51 8M-37 15L-50 18M37 11L51 8M37 15L50 18'}" stroke="${C.lid}" stroke-width="1.2" stroke-linecap="round" opacity=".75"/>`);
    if (R.wear.hat && !h.noHat) hat(R, h.back);
    R.close();
    // regions: points of the head's own frame mapped into the cat's viewBox
    const a = rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const ux = K ? r2(1 / K.sx) : 1, uy = K ? r2(1 / K.sy) : 1;
    const m = (px, py) => [x + ux * hs * (px * ca - py * sa), y + uy * hs * (px * sa + py * ca)];
    const P = pts => poly(pts.map(q => m(q[0], q[1])));
    const v = (dx, dy) => unit(dx * ca - dy * sa, dx * sa + dy * ca);
    const earPts = sd => [[-14, -5], [-6, -31], [0, -36], [6, -31], [14, -5]].map(([ex, ey]) => {
      const [ea, dy] = earOf(sd);
      const b = sd * ea * Math.PI / 180;
      ex *= ek; ey *= ek;
      return [sd * 21 + ex * Math.cos(b) - ey * Math.sin(b), -22 + dy + ex * Math.sin(b) + ey * Math.cos(b)];
    });
    R.region('ears', P(earPts(-1)) + P(earPts(1)), v(0, -1));
    R.headPt = m(0, 0).map(r1);
    if (!h.back) R.mouthPt = m(0, h.mouth === 'yawn' ? 24 : h.mouth === 'open' ? 21 : h.mouth === 'meow' ? 20 : 17).map(r1);
    if (!h.back) R.nosePt = m(0, 11).map(r1);
    // the nose (a tap on it is a boop): about 26 × 18 head units round the nose, before the chin and the head
    if (!h.back) R.region('nose', P(Array.from({ length: 14 }, (_, i) => { const t = i / 14 * 2 * Math.PI; return [13 * Math.cos(t), 11 + 9 * Math.sin(t)]; })), v(0, -1));
    if (!h.back) R.region('chin', P([[-20, 22], [20, 22], [24, 27], [23, 40], [15, 50], [0, 53], [-15, 50], [-23, 40], [-24, 27]]), v(0, 1));
    R.region('head', P(HEAD_PTS), h.back ? v(0, 1) : v(0, -1));
  }
  const H = (e, more) => Object.assign({}, e, more);

  /* ---------- poses ---------- */
  const TAIL_SIT = {
    happy: [140, 172, 166, 170, 176, 146, 170, 124, 166, 108, 172, 96, 184, 100],
    calm: [138, 180, 124, 192, 82, 192, 64, 185],
    grumpy: [140, 178, 160, 186, 180, 182, 194, 164],
    sad: [140, 182, 156, 187, 172, 187, 188, 186],
  };
  const TAIL_UP = [140, 172, 164, 172, 168, 146, 167, 122, 166, 104, 168, 86, 172, 68];   // sit with o.quiver: straight up, trembling
  const SIT = 'M80 90C65 106 57 134 57 160C57 178 70 186 100 186C130 186 143 178 143 160C143 134 135 106 120 90Z';
  // the sitting body seen from the front (sit, groom) or from behind (sulk, window)
  function sitBody(R, o, back) {
    const BODY = SIT;
    R.open(btfX(o, 100));
    R.part(ell(60, 182, 12, 5)); R.part(ell(140, 182, 12, 5));
    R.part(BODY, { patches: spots(back ? [[78, 118, 14, 0], [124, 140, 16, 0], [96, 162, 8, 1], [112, 106, 7, 1], [70, 168, 9, 0]] : [[119, 136, 12, 0], [79, 148, 10, 1], [92, 108, 6, 0], [104, 150, 4, 1]]) });
    if (back) coat(R, SIT, CUT.sitBack);
    R.part(ell(69, 164, 16, 20), { edge: true, patches: spots([[64, 172, 9, 0]]) });
    R.part(ell(131, 164, 16, 20), { edge: true, patches: spots([[136, 154, 7, 1]]) });
    R.close();
    R.region('back', BODY, [0, 1]);
    R.mid = [100, 140];
    R.skin = back ? [112, 118] : [126, 118];   // where the skin twitches (o.warn)
  }
  const LEG = { paw: [10, 6.5], toes: true, front: true };
  function frontLegs(R, both) {
    R.limb(line(88, 112, 87, 177), 15, LEG);
    if (both) { R.limb(line(112, 112, 113, 177), 15, LEG); R.raw(`<path d="M100 132V174" stroke="${C.edge}" stroke-width="1.4" stroke-linecap="round"/>`); }
    else R.raw(`<path d="M95.5 132V174" stroke="${C.edge}" stroke-width="1.4" stroke-linecap="round"/>`);
    sitCoat(R, both);
  }
  // a front paw flat on the floor, its leg tucked under the body behind it
  const TUCKED = { toes: true, front: true, from: [1, -0.35], lw: 11 };
  // a paw that twitches in a dream (opts.dreaming while asleep: kx-dpaw on the paw, kx-dpawB = the other rhythm)
  function dpaw(R, k, x, y, fn) {
    const o = R.o || {};
    if (!(o.dreaming && o.asleep)) return fn();
    R.open('', k ? 'kx-dpaw kx-dpawB' : 'kx-dpaw', x, y); fn(); R.close();
  }
  const POSES = {
    sit(R, o, e) {
      sitBody(R, o, false);
      // o.quiver below 1: the tail on its way down again
      const q = o.quiver ? Math.min(1, Number(o.quiver)) : 0, low = TAIL_SIT[o.mood] || TAIL_SIT.calm, from = low.length === TAIL_UP.length ? low : TAIL_SIT.happy;
      const t = q ? TAIL_UP.map((v, i) => r1(from[i] + (v - from[i]) * q)) : low, wrap = t === TAIL_SIT.calm;
      if (!wrap) tail(R, t);
      frontLegs(R, true);
      if (wrap) tail(R, t);
      const hp = { happy: [100, 70, -7], grumpy: [100, 72, 0], sad: [100, 76, 6] }[o.mood] || [100, 70, 0];
      head(R, hp[0], hp[1], 1, hp[2], e);
    },
    // o.groom: 'lick' (the default) the raised paw, 'wipe' the paw over the near ear, 'chest' the head down on the chest,
    // 'freeze' caught in the middle of a lick
    groom(R, o, e) {
      const how = ['wipe', 'chest', 'freeze'].includes(o.groom) ? o.groom : 'lick';
      sitBody(R, o, false);
      frontLegs(R, how === 'chest');
      tail(R, TAIL_SIT.calm);
      const f = { eyes: 'closed', mouth: 'cat', blush: false };
      if (how === 'chest') {   // the head bowed onto the chest
        return head(R, 98, 95, 1, 9, H(e, H(f, { tongue: 2, lick: true })));
      }
      if (how === 'wipe') {   // a short arm from the shoulder, the elbow out, the paw on the cheek below the ear
        const k = KIT ? KIT.k : 0;
        head(R, 100, 72, 1, 10, H(e, H(f, { earR: 'back' })));
        R.open('', 'kx-wipe', 122, 122);
        R.limb([118, 124, 130, 122, 142 + 4 * k, 116, 140 + 6 * k, 102, 139 + 6 * k, 92, 134 + 8 * k, 84 - 4 * k, 129 + 10 * k, 76 - 6 * k], 13, { edge: true, blend: 0.55, sleeve: 0.5 });
        paw(R, 127 + 10 * k, 72 - 6 * k, 10, 8.5, { toes: true, front: true, from: [0.45, 1], lw: 13 });
        R.close();
        return;
      }
      // the paw is held just under the chin and a little aside: the whole small tongue shows and its tip touches the paw
      head(R, 100, 70, 1, -8, H(e, H(f, how === 'freeze' ? { eyes: 'wide', ears: o.ears || 'up', tongue: 2 } : { tongue: 2, lick: true })));
      R.limb([121, 127, 130, 122, 124, 112, 112, 106], 13, { edge: true, blend: 0.4, sleeve: 0.5 });
      paw(R, 107, 102, 10, 8, { toes: true, front: true, from: [0.7, 0.7], lw: 13 });
    },
    sulk(R, o, e) {
      sitBody(R, o, true);
      tail(R, [100, 183, 130, 192, 168, 190, 192, 172]);
      head(R, 100, 77, 1, 0, H(e, { back: true, ears: o.ears || 'back' }));
    },
    window(R, o, e) {
      sitBody(R, o, true);
      tail(R, [100, 183, 130, 190, 156, 182, 160, 158, 163, 140, 172, 131, 183, 135]);
      head(R, 100, 70, 1, -7, H(e, { back: true, ears: o.ears || 'turned', chatter: !!o.chatter && !o.asleep }));
    },
    loaf(R, o, e) {
      const BODY = 'M50 186C40 160 62 121 106 119C150 117 177 142 179 172C180 182 173 186 160 186Z';
      R.open(btfY(o, 186));
      R.part(BODY, { patches: spots([[122, 133, 16, 0], [150, 160, 12, 1], [98, 152, 10, 0], [165, 140, 7, 0], [62, 170, 8, 1]]) });
      coat(R, BODY, CUT.loaf);
      R.part(ell(150, 165, 24, 19), { edge: true, patches: spots([[156, 158, 9, 0]]) });
      R.close();
      tail(R, [174, 180, 162, 190, 128, 190, 110, 185]);
      const over = o.lap && overPoint(R, o);
      if (o.knead && !o.asleep) { kneadPaw(R, 0, 62, 181); if (!over) kneadPaw(R, 1, 88, 182); }
      else { dpaw(R, 0, 64, 183, () => paw(R, 64, 183, 10, 5.5, TUCKED)); if (!over) dpaw(R, 1, 87, 184, () => paw(R, 87, 184, 10, 5.5, TUCKED)); }
      head(R, 72, 130, 0.95, -4, e);
      if (over) overPaw(R, 104, 166, over);
      R.region('back', BODY, [1, 0]);
      R.mid = [125, 150];
      R.skin = [140, 128];
    },
    sleep(R, o, e) {
      R.wrap = { cls: 'kx-breathe', ox: 100, oy: 186 };
      const BODY = 'M28 184C22 152 54 128 104 127C154 126 184 148 183 174C182 184 172 186 152 186L46 186C34 186 29 186 28 184Z';
      R.open(btfY(o, 186));
      R.part(BODY, { patches: spots([[118, 140, 16, 0], [150, 150, 9, 1], [92, 160, 10, 0], [170, 170, 7, 0]]) });
      coat(R, BODY, CUT.sleep);
      R.part(ell(146, 162, 28, 21), { edge: true, patches: spots([[140, 170, 10, 1]]) });
      R.close();
      const over = o.lap && overPoint(R, o);
      dpaw(R, 0, 62, 182, () => paw(R, 62, 182, 11, 5.5, TUCKED)); if (!over) dpaw(R, 1, 84, 184, () => paw(R, 84, 184, 11, 5.5, TUCKED));
      head(R, 64, 152, 0.86, -12, H(e, { eyes: 'closed', mouth: 'cat', ears: o.ears || 'turned', blush: false }));
      if (o.tailNose) tail(R, [178, 176, 174, 190, 128, 188, 98, 187, 74, 186, 49, 187, 55, 166], 14, '', true);   // round her, the tip over the nose
      else tail(R, [178, 176, 170, 190, 124, 191, 102, 186]);
      if (over) overPaw(R, 104, 168, over);
      R.region('back', BODY, [1, 0]);
      R.mid = [125, 150];
    },
    stretch(R, o, e) {
      R.limb(line(70, 170, 32, 184), 11, { fill: C.fur2, paw: [8, 4.5], front: true, sleeve: 0.4 });
      R.limb(line(152, 128, 160, 182), 13, { fill: C.fur2, paw: [9, 4.5] });
      const BODY = 'M50 160C56 146 80 131 110 115C128 105 150 99 161 111C170 123 160 140 140 147C118 155 90 172 66 177C55 179 47 171 50 160Z';
      R.part(BODY, { patches: spots([[110, 128, 12, 0], [140, 116, 9, 1], [80, 158, 8, 0]]) });
      R.part(ell(146, 124, 17, 22), { edge: true, patches: spots([[150, 132, 8, 0]]) });
      coat(R, BODY, CUT.stretch);
      tail(R, [160, 110, 176, 94, 172, 64, 186, 50]);
      R.limb(line(140, 136, 142, 183), 13, { edge: true, paw: [9, 4.5], toes: true });
      R.limb(line(64, 168, 22, 183), 12, { edge: true, paw: [9, 4.5], toes: true, front: true, sleeve: 0.4 });
      head(R, 50, 138, 0.86, -8, e);
      R.region('back', BODY, unit(90, -55));
      R.mid = [110, 130];
    },
    pounce(R, o, e) {
      R.shadow = [106, 186, 44, 4.5];
      R.limb([82, 114, 68, 124, 54, 132, 40, 138], 11, { fill: C.fur2, paw: [8, 6], front: true, sleeve: 0.45 });
      R.limb([146, 126, 158, 136, 168, 142, 180, 146], 12, { fill: C.fur2, paw: [8, 6] });
      R.open('rotate(16 108 110)');
      R.part(ell(108, 110, 52, 21), { patches: spots([[110, 100, 13, 0], [136, 116, 9, 1], [84, 118, 8, 0]]) });
      sideCoat(R, 108, 110, 52, 21, 70, 140);
      R.close();
      R.limb([150, 122, 164, 128, 176, 132, 188, 132], 12, { edge: true, paw: [8, 6], toes: true });
      tail(R, [158, 112, 168, 100, 180, 90, 191, 93]);
      R.limb([76, 108, 60, 116, 44, 124, 28, 128], 11, { edge: true, paw: [8, 6], toes: true, front: true, sleeve: 0.45 });
      head(R, 56, 82, 0.86, -12, H(e, { eyes: o.asleep || o.ill ? e.eyes : 'wide', ears: o.ears || 'up' }));
      R.region('back', ellPoly(108, 110, 52, 21, 16), unit(1, 0.29));
      R.mid = [110, 110];
    },
    eat(R, o, e) {
      R.limb(line(94, 140, 92, 182), 13, { fill: C.fur2, paw: [9, 4.5], front: true, sleeve: 0.45 });
      R.limb(line(162, 138, 168, 181), 13, { fill: C.fur2, paw: [9, 4.5] });
      R.open(btfY(o, 132)); R.open('rotate(-6 126 132)');
      R.part(ell(126, 132, 46, 22), { patches: spots([[120, 122, 13, 0], [146, 140, 9, 1], [100, 142, 8, 0]]) });
      sideCoat(R, 126, 132, 46, 22, 88, 146);
      R.close(); R.close();
      R.part(ell(152, 140, 17, 20), { edge: true, patches: spots([[156, 148, 8, 0]]) });
      R.limb(line(150, 148, 150, 183), 13, { edge: true, paw: [9, 4.5], toes: true });
      R.limb(line(104, 144, 102, 183), 13, { edge: true, paw: [9, 4.5], toes: true, front: true, sleeve: 0.4 });
      tail(R, [168, 126, 184, 112, 184, 88, 194, 78]);
      head(R, 66, 148, 0.88, -22, H(e, { eyes: o.mood === 'happy' ? 'happy' : 'closed', mouth: 'cat' }));
      if (!o.noProp) R.top.push(`<g transform="translate(28 134) scale(.6)">${ITEMS.bowlFull()}</g>`);
      R.region('back', ellPoly(126, 132, 46, 22, -6), [1, 0]);
      R.mid = [126, 128];
    },
    drink(R, o, e) {
      const BODY = 'M66 178C66 152 98 136 132 138C164 140 182 160 177 180C176 186 162 186 150 186L80 186C70 186 66 184 66 178Z';
      R.open(btfY(o, 186));
      R.part(BODY, { patches: spots([[130, 148, 13, 0], [158, 162, 9, 1], [100, 160, 8, 0]]) });
      coat(R, BODY, CUT.drink);
      R.part(ell(152, 166, 22, 18), { edge: true, patches: spots([[148, 172, 8, 0]]) });
      R.close();
      tail(R, [174, 180, 186, 188, 196, 184, 199, 172]);
      paw(R, 80, 184, 10, 4.5, TUCKED); paw(R, 98, 185, 10, 4.5, TUCKED);
      head(R, 58, 158, 0.84, -16, H(e, { eyes: 'closed', mouth: 'cat', blush: false }));
      if (!o.noProp) R.top.push(`<g transform="translate(20 140) scale(.54)">${ITEMS.waterBowl()}</g>`);
      R.region('back', BODY, [1, 0]);
      R.mid = [130, 160];
    },
    belly(R, o, e) {
      const BODY = 'M44 170C44 146 80 136 116 138C152 140 178 150 178 170C178 182 160 186 116 186L72 186C54 186 44 182 44 170Z';
      R.open(btfY(o, 186));
      R.part(BODY, { patches: spots([[110, 154, 20, 1], [138, 162, 12, 0], [86, 162, 10, 1], [150, 148, 7, 1]]) });
      coat(R, BODY, CUT.belly);
      R.close();
      if (o.grab) {
        // the trap: four short legs round the hand just above the belly (about (118, 114)), the paws apart; the hind ones
        // bunny-kick it (kx-kick); soft round paws, never claws
        R.open('', 'kx-kick kx-kickB', 154, 150);   // the far hind leg
        R.limb([154, 152, 158, 140, 154, 128, 144, 120], 13, { edge: true, blend: 0.4, paw: [9, 8], beans: true });
        R.close();
        R.limb([92, 150, 88, 138, 88, 126, 97, 117], 12, { edge: true, blend: 0.4, paw: [8.5, 7.5], beans: true, front: true, sleeve: 0.45, hi: true });   // the near front leg
        R.limb([106, 152, 106, 148, 107, 145, 109, 142], 12, { edge: true, blend: 0.5, paw: [8.5, 7.5], beans: true, front: true, sleeve: 0.5, hi: true });   // the other one
        R.open('', 'kx-kick', 146, 158);
        R.limb([146, 160, 146, 154, 142, 149, 137, 146], 13, { edge: true, blend: 0.5, paw: [9, 8], beans: true });  // the near hind leg
        R.close();
        R.raw(outlined('M100 96l-4 -7M117 91v-8M134 96l4 -7', 1.6));
      } else {
        R.limb([92, 148, 90, 138, 91, 130, 95, 121], 12, { edge: true, blend: 0.4, paw: [8.5, 7.5], beans: true, front: true, sleeve: 0.45, hi: true });
        R.limb([112, 146, 112, 138, 114, 130, 119, 123], 12, { edge: true, blend: 0.4, paw: [8.5, 7.5], beans: true, front: true, sleeve: 0.45, hi: true });
        R.limb([138, 148, 140, 128, 148, 118, 157, 118], 13, { edge: true, paw: [9, 8], beans: true });
        R.limb([158, 152, 166, 136, 176, 128, 185, 132], 13, { edge: true, paw: [9, 8], beans: true });
      }
      tail(R, [176, 176, 186, 180, 192, 186, 199, 181]);
      head(R, 54, 150, 0.84, -44, o.grab ? H(e, { eyes: o.asleep || o.ill ? e.eyes : 'wide', ears: o.ears || 'turned', mouth: o.meow || o.openMouth ? 'meow' : 'cat', blush: false }) : e);
      R.region('belly', ellPoly(118, 160, 50, 20), [1, 0]);
      R.region('back', BODY, [1, 0]);
      R.mid = [118, 160];
    },
    walk(R, o, e) { gait(R, o, e, 'walk'); },
    walk1(R, o, e) { gait(R, o, e, 'walk', 0); },
    walk2(R, o, e) { gait(R, o, e, 'walk', 0.25); },
    walk3(R, o, e) { gait(R, o, e, 'walk', 0.5); },
    walk4(R, o, e) { gait(R, o, e, 'walk', 0.75); },
    // caught in mid-step, the near front paw high: [far front, far hind, near hind, near front]
    walkPaw(R, o, e) { gait(R, o, e, 'walk', [{ swing: -5, knee: 0 }, { swing: 12, knee: -6 }, { swing: -10, knee: 0 }, { swing: 82, knee: -90 }]); },
    trot(R, o, e) { gait(R, o, e, 'trot'); },
    crouch(R, o, e) { crouch(R, o, e); },
    jumpUp(R, o, e) { jump(R, o, e, true); },
    jumpDown(R, o, e) { jump(R, o, e, false); },
    climb(R, o, e) { climb(R, o, e); },
    onBranch(R, o, e) { onBranch(R, o, e); },
    stalk(R, o, e) { stalk(R, o, e); },
    shakePaw(R, o, e) { shakePaw(R, o, e); },
    lapLoaf(R, o, e) { POSES.loaf(R, H(o, { lap: 'lapLoaf' }), e); },
    lapCurl(R, o, e) { POSES.sleep(R, H(o, { lap: 'lapCurl' }), e); },
    lapBelly(R, o, e) { POSES.belly(R, o, e); },
    trickSit(R, o, e) {
      sitBody(R, o, false); frontLegs(R, true); tail(R, TAIL_SIT.calm);
      head(R, 100, 69, 1, 0, H(e, { eyes: e.eyes === 'closed' || o.ill ? e.eyes : 'open', ears: o.ears || 'up', blush: false }));
    },
    trickPaw(R, o, e) {
      sitBody(R, o, false); frontLegs(R, false); tail(R, TAIL_SIT.calm);
      R.limb([112, 112, 118, 116, 124, 118, 128, 120], 16, { sleeve: 0.4, hi: true });
      paw(R, 130, 120, 14, 13, { beans: true, front: true, from: [-1, -0.45], lw: 18 });
      head(R, 100, 70, 1, -6, H(e, { eyes: e.eyes === 'closed' || o.ill ? e.eyes : e.eyes === 'grumpy' ? 'grumpy' : 'open', ears: o.ears || 'up' }));
    },
    // turns round in four small hops (kx-spin): from the side, the front, the other side, the back. The views change at the
    // narrowest moment (.8 of her width), so she is never squeezed to a needle. Without animation: the side view
    trickSpin(R, o, e) {
      R.open('', 'kx-spinS', 118, 186); gait(R, o, e, 'walk'); if (o.ill === 'fleas') R.fi.push(fleas(R)); R.close();   // every view has its own
      spinView(R, o, e, false); spinView(R, o, e, true);
      R.wrap = { cls: 'kx-spin', ox: 118, oy: 186 };
    },
    trickBeg(R, o, e) {
      R.part(ell(64, 183, 13, 5), { edge: true }); R.part(ell(136, 183, 13, 5), { edge: true });
      const BODY = 'M78 84C66 110 64 150 70 174C78 188 122 188 130 174C136 150 134 110 122 84Z';
      R.open(btfX(o, 100));
      R.part(BODY, { patches: spots([[114, 120, 13, 0], [86, 150, 11, 1], [110, 166, 7, 0]]) });
      coat(R, BODY, CUT.beg);
      R.part(ell(74, 168, 15, 18), { edge: true, patches: spots([[70, 174, 8, 0]]) });
      R.part(ell(126, 168, 15, 18), { edge: true });
      R.close();
      tail(R, [132, 180, 152, 188, 174, 186, 186, 176]);
      R.limb([90, 108, 84, 116, 84, 124, 90, 128], 12, { edge: true, paw: [8, 7], beans: true, front: true, sleeve: 0.45, hi: true });
      R.limb([110, 108, 116, 116, 116, 124, 110, 128], 12, { edge: true, paw: [8, 7], beans: true, front: true, sleeve: 0.45, hi: true });
      head(R, 100, 58, 0.94, 0, H(e, { eyes: e.eyes === 'closed' || o.ill ? e.eyes : e.eyes === 'grumpy' ? 'grumpy' : 'wide', ears: o.ears || 'up' }));
      R.region('back', BODY, [0, 1]);
      R.mid = [100, 130];
    },
    // in a cardboard box: only her head, ears and two paws on the rim show. opts.box = the box's scale around her feet
    // (100, 186), so the UI can make it exactly the size of the box item standing in the room (default 1)
    // her mouth is behind the rim: for a yawn she stretches up out of the box and sinks back, a forgotten tongue shows
    // over the edge with the head a little higher
    inBox(R, o, e) {
      const k = boxK(o), rim = 186 - 66 * k, yawn = o.yawn && !o.asleep, blep = !yawn && o.blep && !o.asleep;
      R.shadow = [100, 186, r1(66 * k), 5];
      boxBack(R, k);
      if (yawn) { R.open('', 'kx-yawnUp', 100, r1(rim)); R.part(`M76 ${r1(rim - 30)}H124L132 ${r1(rim + 26)}H68Z`); }
      head(R, 100, r1(rim - (yawn ? 50 : blep ? 32 : 18)), 1, 0, e);
      if (yawn) R.close();
      R.reg = R.reg.filter(g => g.id !== 'chin');
      boxFront(R, k);
      paw(R, 82, r1(rim + 2), 10, 6, { toes: true, front: true }); paw(R, 118, r1(rim + 2), 10, 6, { toes: true, front: true });
      R.mid = [100, r1(rim - 10)];
    },
    // asleep in her box: only a bit of her peeks over the rim (opts.peek): 'head' (the default: the top of her head with
    // closed eyes and both ears over the rim, the tail tip curling up behind it), 'eyes' (the same, one eye opens to a
    // slit now and then and closes again), 'ears' (the ear tips and the crown), 'tail' (hanging over the front, swaying
    // slowly), 'paw' (one paw over the front), 'back' (the curve of her back, breathing); opts.peekOut: a tap woke her a
    // little: the head up, one eye open, the ears up (the UI shows it for a moment). Effects (CSS, none under
    // prefers-reduced-motion): the Zzz rise from the box, the flaps and her head rise and fall with her breathing, the box
    // wobbles now and then (she shifts), the ears twitch, the tail sways. The box as in inBox (opts.box)
    boxSleep(R, o, e) {
      const k = boxK(o), rim = 186 - 66 * k, out = !!o.peekOut;
      const peek = out ? 'out' : ['head', 'eyes', 'ears', 'tail', 'paw', 'back'].includes(o.peek) ? o.peek : 'head';
      R.shadow = [100, 186, r1(66 * k), 5];
      boxBack(R, k);
      if (peek === 'head' || peek === 'eyes' || peek === 'out') {
        tail(R, [136, r1(rim + 14), 141, r1(rim - 4), 147, r1(rim - 17), 154, r1(rim - 15)], 11);
        R.tailRoot = null;   // only the tip shows: no tailBase region on the box front
        R.open('', out ? '' : 'kx-bxbreath', 100, r1(rim));
        const look = out ? { eyes: 'closed', eyeR: 'open', ears: o.ears || 'up' } : peek === 'eyes' ? { eyes: 'closed', eyeR: 'tired', eyeAnim: true, ears: o.ears || 'turned' } : { eyes: 'closed', ears: o.ears || 'turned' };
        head(R, 100, r1(rim - (out ? 12 : 5)), 0.96, out ? 4 : -5, H(e, Object.assign({ mouth: 'cat', blush: false }, look)));
        R.close();
        noFace(R);
        for (const g of R.reg) if (g.id === 'head') g.path = kitPath((x, y) => [x, Math.min(y, rim + 1)], g.path);   // only above the rim
        R.zz = [134, r1(rim - 26)];
      } else if (peek === 'ears') { head(R, 100, r1(rim + 9), 1, 0, H(e, { eyes: 'closed', mouth: 'cat', ears: o.ears || 'up', blush: false })); R.zz = [118, r1(rim - 22)]; }
      else { R.headPt = [100, r1(rim - 6)]; R.zz = [104, r1(rim - 16)]; }
      if (peek === 'back') {
        const BACK = ell(100, r1(rim + 6), r1(46 * k), 28);
        R.open('', 'kx-breathe', 100, r1(rim + 20));
        R.part(BACK, { patches: spots([[86, rim - 4, 12, 0], [118, rim + 2, 9, 1]]) });
        sideCoat(R, 100, rim + 6, 46 * k, 28, 62, 126);
        R.close();
        R.region('back', BACK, [1, 0]);
      }
      boxFrontSleep(R, k);
      // what hangs over the front is drawn above the box, with its own outline
      if (peek === 'tail' || peek === 'paw') {
        const Q = Rig(o);
        if (peek === 'tail') tail(Q, [124, r1(rim - 8), 134, r1(rim - 6), 140, r1(rim + 14), 132, r1(rim + 40)]);
        else Q.limb([84, r1(rim - 10), 82, r1(rim - 4), 79, r1(rim + 2), 77, r1(rim + 9)], 15, { edge: true, paw: [10.5, 7.5], toes: true, front: true });
        R.top.push(`<g>${Q.ol.join('')}</g><g>${Q.fi.join('')}</g>`);
        R.defs.push(...Q.defs); R.reg.push(...Q.reg);
      }
      R.region('back', ell(100, r1(rim - 2), r1(58 * k), 12), [1, 0]);   // the opening: a tap there is a tap on her
      R.mid = [100, r1(rim - 6)];
      if (!out) R.wrap = { cls: 'kx-bxwob', ox: 100, oy: 186 };   // the whole box wobbles now and then
    },
    // hiding (see "hiding"): only a little of her shows
    hideCurtain(R, o, e) { hideCurtain(R, o, e); },
    hideBlanket(R, o, e) { hideBlanket(R, o, e); },
    hideBox(R, o, e) { hideBox(R, o, e); },
    hideWardrobe(R, o, e) { hideWardrobe(R, o, e); },
    // a visitor sitting on the fence top, tail hanging down
    onFence(R, o, e) {
      R.shadow = null;
      sitBody(R, o, false); frontLegs(R, true);
      tail(R, [140, 176, 158, 178, 160, 192, 158, 208]);   // over the edge beside her hip
      head(R, 100, 70, 1, -6, e);
    },
    carried(R, o, e) { hang(R, o, e, false); },
    wriggle(R, o, e) { hang(R, o, e, true); },
    // two cats together (see "two-cat poses")
    sniff(R, o, e) { sniff(R, o, e); },
    arch(R, o, e) { arch(R, o, e); },
    lickOther(R, o, e) { lickOther(R, o, e); },
    sideLie(R, o, e) { sideLie(R, o, e); },
    swipe(R, o, e) { swipe(R, o, e); },
    run(R, o, e) { run(R, o, e); },
    rub(R, o, e) { rub(R, o, e); },
    // Škádlení
    rearUp(R, o, e) { rearUp(R, o, e); },
    shake(R, o, e) { shake(R, o, e); },
    scratch(R, o, e) { scratch(R, o, e); },
    // kitten play (any cat can, meant for kittens: opts.kit)
    tumble(R, o, e) { tumble(R, o, e); },
    tailCatch(R, o, e) { tailCatch(R, o, e); },
  };
  /* ---------- gait: walk, trot, jumps (side view, facing left; flip the box with scaleX(-1) to go right) ---------- */
  // One leg: the upper part swings at the shoulder / hip (px, py), the lower part bends at the knee. Animated legs get
  // the classes kx-leg / kx-knee and a phase class (kx-phA or kx-phB, half a step apart); still frames get angles.
  function leg(R, px, py, l1, l2, w, q) {
    const fill = q.far ? C.fur2 : undefined, ky = py + l1;
    R.open(q.swing ? `rotate(${r1(q.swing)} ${px} ${py})` : '', q.ph ? `kx-leg ${q.ph}` : '', px, py);
    R.limb(line(px, py, px, ky), w, { fill, edge: !q.far, sleeve: q.front ? 0.76 : 0 });
    R.open(q.knee ? `rotate(${r1(q.knee)} ${px} ${ky})` : '', q.ph ? `kx-knee ${q.ph}` : '', px, ky);
    R.limb(line(px, ky, px, ky + l2), w - 1, { fill, edge: !q.far, paw: [w * 0.68, 4.5], toes: !q.far, front: q.front });
    R.close(); R.close();
  }
  // the same curves as the CSS keyframes (kx-stride / kx-bend and the trot ones), for still frames: t = 0..1 of a step
  const STRIDE = { walk: [18, 0.6, 50], trot: [28, 0.5, 70] };   // [swing degrees, stance part, knee degrees]
  function legAngles(mode, t) {
    const [a, stance, kn] = STRIDE[mode];
    t = ((t % 1) + 1) % 1;
    const swing = t < stance ? a - 2 * a * t / stance : t < stance + 0.2 ? -a + a * (t - stance) / 0.2 : a * (t - stance - 0.2) / (0.8 - stance);
    const k1 = stance - 0.02, k2 = stance + 0.15, k3 = 0.95;
    const knee = t < k1 || t > k3 ? 0 : t < k2 ? -kn * (t - k1) / (k2 - k1) : -kn + kn * (t - k2) / (k3 - k2);
    return { swing, knee };
  }
  // mode 'walk' / 'trot' (animated by CSS, step time = --kx-step) or a still frame of the walk: t = 0..1, or the
  // four legs' angles in the order they are drawn
  function gait(R, o, e, mode, t) {
    const trot = mode === 'trot', still = t != null;
    R.cls = still ? '' : trot ? 'kx-gait kx-trot' : 'kx-gait';
    R.shadow = [118, 186, 56, 5];
    let nth = 0;
    const ph = k => (Array.isArray(t) ? Object.assign({}, t[nth++]) : still ? Object.assign({}, legAngles('walk', t + (k ? 0.5 : 0))) : { ph: k ? 'kx-phB' : 'kx-phA' });
    const sh = trot ? [92, 126] : [96, 128], hip = trot ? [148, 124] : [146, 128];
    // far legs (behind the body): front B, hind A; near legs: front A, hind B (diagonal pairs move together)
    leg(R, sh[0] + 4, sh[1] + 4, 25, 28, 12, Object.assign({ far: true, front: true }, ph(1)));
    leg(R, hip[0] - 3, hip[1] + 4, 23, 30, 13, Object.assign({ far: true }, ph(0)));
    R.open('', still ? '' : 'kx-bobber', 118, 186);
    R.open(btfY(o, 128));
    R.part(trot ? ell(120, 124, 52, 19) : ell(120, 128, 48, 21), { patches: spots([[118, 120, 13, 1], [146, 132, 9, 0], [96, 136, 8, 0]]) });
    if (trot) sideCoat(R, 120, 124, 52, 19, 78, 142); else sideCoat(R, 120, 128, 48, 21, 80, 142);
    R.close();
    R.part(ell(hip[0] + 2, hip[1] + 4, 17, 19), { edge: true, patches: spots([[152, 140, 8, 0]]) });
    tail(R, o.tailUp ? [164, 120, 174, 100, 170, 74, 174, 56, 178, 42, 190, 40, 194, 48] : trot ? [166, 118, 182, 114, 192, 112, 199, 102] : [164, 120, 182, 106, 182, 82, 192, 72]);
    R.close();
    leg(R, hip[0] + 2, hip[1] + 8, 22, 30, 13, ph(1));
    leg(R, sh[0], sh[1] + 6, 24, 27, 12, Object.assign({ front: true }, ph(0)));
    head(R, trot ? 62 : 66, (trot ? 112 : 110) - (o.tailUp ? 6 : 0), 0.88, trot ? -2 : -6, trot ? H(e, { eyes: o.asleep || o.ill ? e.eyes : 'wide', ears: o.ears || 'up' }) : e);
    R.region('back', trot ? ellPoly(120, 124, 52, 19) : ellPoly(120, 128, 48, 21), [1, 0]);
    R.mid = [120, 126];
    R.skin = [128, trot ? 109 : 111];
  }
  // the turn (trickSpin): standing seen from the front or from the back, over the same spot and as tall as the side view
  function spinView(R, o, e, back) {
    const Q = Rig(o), BODY = back ? ell(118, 142, 29, 26) : ell(118, 138, 26, 25), legs = (x, w, q) => { for (const sd of [-1, 1]) Q.limb(line(118 + sd * x, 148, 118 + sd * (x + 1), 183), w, Object.assign({ paw: [8.8, 4.8] }, q)); };
    legs(back ? 8 : 15, 12, { fill: C.fur2, front: back });
    if (back) head(Q, 118, 107, 0.88, 0, H(e, { back: true })); else tail(Q, [124, 146, 150, 138, 156, 108, 148, 84]);
    Q.open(btfX(o, 118));
    Q.part(BODY, { edge: back, patches: spots(back ? [[106, 132, 12, 0], [132, 148, 10, 1]] : [[130, 134, 11, 0], [104, 146, 8, 1]]) });
    coat(Q, BODY, { N: [84, 118, 118, back ? 116 : 134, 152, 118], H: [84, 154, 118, 168, 152, 154], at: [[118, back ? 138 : 146, 0.85], [101, 138, 0.55, -10], [135, 138, 0.55, 10]] });
    Q.close();
    legs(back ? 15 : 8.5, 12, { edge: true, blend: 0.3, toes: true, front: !back, sleeve: back ? 0 : 0.35 });
    if (back) tail(Q, [134, 152, 156, 160, 178, 146, 172, 116]); else head(Q, 118, 107, 0.88, 0, e);
    Q.region('back', ellPoly(118, 141, 29, 26), [0, 1]); Q.mid = [118, 138];
    if (o.ill === 'fleas') Q.fi.push(fleas(Q));
    R.defs.push(...Q.defs);
    R.fi.push(`<g class="${back ? 'kx-spinB' : 'kx-spinF'}"><g>${Q.ol.join('')}</g><g>${Q.fi.join('')}</g></g>`);
  }
  // a crouch before a jump, looking up
  function crouch(R, o, e) {
    const BODY = 'M64 178C62 150 96 132 132 134C164 136 182 156 178 178C177 186 162 186 150 186L78 186C68 186 64 184 64 178Z';
    R.open(btfY(o, 186));
    R.part(BODY, { patches: spots([[128, 146, 13, 0], [158, 160, 9, 1], [100, 160, 8, 0]]) });
    coat(R, BODY, CUT.crouch);
    R.part(ell(152, 160, 22, 20), { edge: true, patches: spots([[148, 168, 8, 0]]) });
    R.close();
    tail(R, [176, 178, 188, 184, 196, 180, 199, 170]);
    paw(R, 80, 184, 10, 4.5, TUCKED); paw(R, 98, 185, 10, 4.5, TUCKED);
    head(R, 66, 130, 0.88, -14, H(e, { eyes: e.eyes === 'happy' ? 'open' : e.eyes, ears: o.ears || 'up' }));
    R.region('back', BODY, [1, 0]);
    R.mid = [130, 160];
  }
  // in the air: up (the front paws reaching ahead below the chin, the hind legs pushing off) or down (the front legs
  // reaching for the ground, the hind ones trailing behind)
  function jump(R, o, e, up) {
    const rot = up ? 36 : -24, cx = 112, cy = up ? 110 : 112;
    R.shadow = up ? [124, 186, 40, 4] : [96, 186, 44, 4.5];
    if (up) {
      R.limb([140, 136, 144, 148, 146, 158, 148, 170], 12, { fill: C.fur2, paw: [8.5, 5.5] });
      R.limb([94, 104, 82, 104, 70, 104, 57, 101], 11, { fill: C.fur2, paw: [8.5, 6.5], front: true, sleeve: 0.5, hi: true });
    } else {
      R.limb(line(96, 128, 88, 177), 11, { fill: C.fur2, paw: [8.5, 5], front: true, sleeve: 0.42 });
      R.limb([144, 98, 158, 102, 172, 102, 184, 96], 12, { fill: C.fur2, paw: [9, 6.5] });
    }
    R.open(`rotate(${rot} ${cx} ${cy})`);
    R.part(ell(cx, cy, 43, 21), { patches: spots([[cx, cy - 8, 13, 1], [cx + 26, cy + 4, 9, 0], [cx - 22, cy + 6, 8, 0]]) });
    sideCoat(R, cx, cy, 43, 21, 76, 136);
    R.close();
    if (up) {
      tail(R, [146, 128, 162, 122, 172, 134, 186, 126]);
      R.part(ell(138, 131, 18, 17), { edge: true });
      R.limb([142, 136, 152, 146, 158, 158, 164, 172], 13, { edge: true, blend: 0.45, paw: [9, 5.5], toes: true });
      R.limb([94, 110, 82, 116, 66, 120, 48, 117], 12, { edge: true, blend: 0.45, paw: [9, 6.5], toes: true, front: true, sleeve: 0.5, hi: true });
      head(R, 70, 66, 0.86, -14, H(e, { ears: o.ears || 'up' }));
    } else {
      tail(R, [142, 90, 152, 76, 148, 58, 160, 48]);
      R.part(ell(144, 99, 18, 17), { edge: true });
      R.limb([146, 104, 160, 116, 176, 120, 191, 115], 13, { edge: true, blend: 0.45, paw: [9, 6.5], toes: true });
      R.limb(line(84, 128, 70, 180), 12, { edge: true, blend: 0.4, paw: [9.5, 5], toes: true, front: true, sleeve: 0.42 });
      head(R, 60, 106, 0.88, 4, e);
    }
    const a = rot * Math.PI / 180;
    R.region('back', ellPoly(cx, cy, 43, 21, rot), [r2(Math.cos(a)), r2(Math.sin(a))]);
    R.mid = [cx, cy];
  }

  /* ---------- outdoor poses ---------- */
  // clinging to the tree trunk, seen from behind, looking back at you; place (100, 112) on the trunk
  function climb(R, o, e) {
    R.shadow = null;
    const BODY = 'M82 80C70 102 66 138 76 158C84 174 116 174 124 158C134 138 130 102 118 80Z';
    tail(R, [112, 160, 134, 178, 158, 180, 160, 158]);   // to the side: straight down it read as a third leg
    for (const l of [[86, 154, 78, 160, 72, 164, 66, 166], [114, 154, 122, 160, 128, 164, 134, 166]]) R.limb(l, 14, { edge: true, paw: [9, 7] });
    R.open(btfX(o, 100));
    R.part(BODY, { patches: spots([[110, 110, 13, 0], [88, 136, 11, 1], [112, 154, 8, 0]]) });
    R.close();
    // the front paws hug the trunk well below her cheeks
    for (const l of [[86, 110, 78, 112, 72, 112, 64, 107], [114, 110, 122, 112, 128, 112, 136, 107]]) R.limb(l, 13, { edge: true, blend: 0.5, paw: [9, 7.5], front: true, sleeve: 0.5, hi: true });
    coatOver(R, BODY, CUT.climb);
    head(R, 100, 60, 0.88, 0, e);
    R.region('back', BODY, [0, 1]);
    R.mid = [100, 120];
  }
  // lying along a branch, legs and tail hanging down; place (100, 150) on the branch
  function onBranch(R, o, e) {
    R.shadow = null;
    R.limb([82, 140, 84, 154, 82, 166, 84, 178], 11, { fill: C.fur2, paw: [7.5, 5], front: true, sleeve: 0.5 });
    R.open(btfY(o, 150));
    R.part(ell(112, 132, 56, 19), { patches: spots([[120, 124, 14, 1], [150, 134, 10, 0], [90, 140, 8, 0]]) });
    sideCoat(R, 112, 132, 56, 19, 62, 138);
    R.close();
    R.limb([150, 140, 150, 154, 150, 166, 152, 178], 12, { edge: true, paw: [8, 5], toes: true });
    tail(R, [166, 136, 178, 152, 174, 172, 182, 190]);
    R.limb([72, 140, 72, 154, 70, 166, 72, 180], 11, { edge: true, paw: [8, 5], toes: true, front: true, sleeve: 0.45 });
    head(R, 58, 124, 0.86, -4, e);
    R.region('back', ellPoly(112, 132, 56, 19), [1, 0]);
    R.mid = [112, 132];
  }
  // stalking a bird: very low, eyes on the prey, the tail tip twitching
  function stalk(R, o, e) {
    const BODY = 'M52 176C56 156 92 148 128 148C160 148 178 158 178 174C178 184 166 186 150 186L68 186C56 186 50 184 52 176Z';
    R.open(btfY(o, 186));
    R.part(BODY, { patches: spots([[122, 158, 13, 0], [154, 166, 9, 1], [92, 168, 8, 0]]) });
    coat(R, BODY, CUT.stalk);
    R.part(ell(152, 158, 22, 19), { edge: true, patches: spots([[150, 166, 8, 0]]) });
    R.close();
    tail(R, [176, 172, 188, 176, 196, 178, 199, 168], 13, 'kx-tw');
    paw(R, 46, 184, 10, 4.5, TUCKED); paw(R, 66, 185, 10, 4.5, TUCKED);
    head(R, 54, 158, 0.84, -4, H(e, { eyes: o.asleep || o.ill ? e.eyes : 'wide', ears: o.ears || 'up', mouth: 'flat', blush: false }));
    R.region('back', BODY, [1, 0]);
    R.mid = [126, 166];
    R.skin = [126, 152];
  }
  // sitting, one front paw lifted and shaken (snow or rain on it)
  function shakePaw(R, o, e) {
    sitBody(R, o, false);
    tail(R, TAIL_SIT.calm);
    R.limb(line(88, 112, 87, 177), 15, { paw: [10, 6.5], toes: true, front: true });
    sitCoat(R, false);
    R.open('', 'kx-shakep', 116, 120);   // held out to the side, bent at the wrist
    R.limb([116, 122, 132, 134, 150, 128, 153, 109], 14, { edge: true, blend: 0.5, paw: [9.5, 8.5], beans: true, front: true, sleeve: 0.45, hi: true });
    R.close();
    head(R, 100, 70, 1, 6, H(e, { ears: o.ears || 'back', eyes: e.eyes === 'happy' ? 'open' : e.eyes }));
    const drop = (x, y) => o.wet ? `<path d="M${x} ${y}q2.4 4 0 5.8q-2.4-1.8 0-5.8z" fill="#a9d8f2" stroke="#2e2118" stroke-width=".8"/>` : `<circle cx="${x}" cy="${y}" r="2.6" fill="#fff" stroke="#2e2118" stroke-width=".8"/>`;
    R.top.push(`<g class="kx-flash">${drop(168, 100) + drop(171, 114) + drop(164, 127) + drop(158, 91)}</g>`);
    R.mid = [100, 140];
  }
  // held under the front legs (carried) or twisting to get down (wriggle: eyes squeezed and a wavy mouth, unhappy, not angry)
  function hang(R, o, e, wr) {
    R.shadow = null;
    R.wrap = wr ? { cls: 'kx-wrig', ox: 100, oy: 60 } : { cls: 'kx-swing', ox: 100, oy: 60 };
    const BODY = 'M84 66C70 92 71 140 81 164C87 178 113 178 119 164C129 140 130 92 116 66Z';
    const legs = wr
      ? [[90, 158, 80, 168, 70, 176, 60, 180], [110, 154, 124, 158, 136, 156, 148, 147]]
      : [[88, 160, 86, 168, 84, 174, 83, 181], [112, 160, 114, 168, 116, 174, 117, 181]];
    // the tail to the side: between the legs it read as a third one
    tail(R, wr ? [108, 168, 122, 188, 144, 196, 158, 184] : [112, 162, 130, 176, 150, 180, 152, 160], wr ? 16 : 13);
    for (const l of legs) R.limb(l, 14, { edge: true, paw: [9, 7], beans: wr });
    R.open(btfX(o, 100));
    R.part(BODY, { patches: spots([[110, 110, 12, 0], [88, 140, 10, 1], [112, 156, 7, 0]]) });
    R.close();
    const arms = wr
      ? [[86, 102, 76, 104, 66, 104, 56, 98], [114, 102, 124, 106, 134, 112, 142, 120]]
      : [[87, 102, 78, 104, 70, 108, 65, 116], [113, 102, 122, 104, 130, 108, 135, 116]];   // clear of her cheeks
    for (const l of arms) R.limb(l, 12, { edge: true, blend: 0.5, paw: [8.5, 7.5], beans: true, front: true, sleeve: 0.5, hi: true });
    coatOver(R, BODY, CUT.hang);
    head(R, 100, 54, 0.9, wr ? -8 : 0, wr ? H(e, { eyes: o.mood === 'happy' ? 'open' : 'squint', ears: o.ears || 'back', mouth: o.meow || o.openMouth ? 'meow' : 'wavy', blush: false }) : e);
    if (wr) R.top.push(`<path d="M44 116q-8 14 0 28M36 110q-10 20 0 40M156 116q8 14 0 28M164 110q10 20 0 40" fill="none" stroke="#2e2118" stroke-width="5" stroke-linecap="round"/><path d="M44 116q-8 14 0 28M36 110q-10 20 0 40M156 116q8 14 0 28M164 110q10 20 0 40" fill="none" stroke="${C.ol}" stroke-width="2.4" stroke-linecap="round"/>`);
    R.region('back', BODY, [0, 1]);
    R.mid = [100, 120];
  }

  /* ---------- two-cat poses (side views facing left; the other cat is a second box, flipped by the UI) ---------- */
  const wide = (o, e) => (o.asleep || o.ill ? e.eyes : 'wide');
  // standing still on four straight legs (sniff); the body, haunch and tail between the far and the near legs
  function stand(R, o, tl) {
    R.shadow = [116, 186, 58, 5];
    leg(R, 106, 132, 25, 28, 12, { far: true, front: true });
    leg(R, 149, 132, 23, 30, 13, { far: true });
    R.open(btfY(o, 130));
    R.part(ell(126, 130, 46, 20), { patches: spots([[124, 122, 13, 1], [152, 134, 9, 0], [102, 138, 8, 0]]) });
    sideCoat(R, 126, 130, 46, 20, 62, 148, true);
    R.close();
    R.part(ell(154, 132, 17, 19), { edge: true, patches: spots([[158, 140, 8, 0]]) });
    tail(R, tl);
    leg(R, 154, 136, 22, 30, 13, {});
    leg(R, 100, 136, 24, 27, 12, { front: true });
    R.region('back', ellPoly(126, 130, 46, 20), [1, 0]);
    R.mid = [126, 130];
    R.skin = [134, 114];
  }
  // nose-to-nose greeting: standing, the neck stretched forward and a little down, the tail up
  function sniff(R, o, e) {
    stand(R, o, [170, 122, 184, 110, 186, 88, 194, 74]);
    R.limb([98, 124, 84, 126, 70, 132, 58, 140], 25, { sleeve: 0.35, hi: true });
    head(R, 42, 146, 0.8, -14, H(e, { eyes: o.asleep || o.ill || e.eyes === 'grumpy' ? e.eyes : 'open', ears: o.ears || 'up', mouth: 'cat', blush: false }));
  }
  // a standoff: the back arched high, legs straight, the fur on end (spiky outline), the tail puffed up, ears back;
  // openMouth = hissing (hiss marks, no fangs)
  function arch(R, o, e) {
    R.shadow = [116, 186, 56, 5];
    R.fluff = 6;
    const BODY = 'M64 132C60 90 88 62 120 62C152 62 174 90 170 130C169 140 158 142 154 132C150 112 138 100 120 100C102 100 90 112 82 134C79 142 66 142 64 132Z';
    R.limb(line(88, 120, 90, 182), 12, { fill: C.fur2, paw: [8, 4.5], front: true, sleeve: 0.45 });
    R.limb(line(148, 120, 150, 182), 13, { fill: C.fur2, paw: [8.5, 4.5] });
    R.open(btfX(o, 118));
    R.part(BODY, { patches: spots([[118, 74, 14, 1], [148, 92, 10, 0], [88, 92, 9, 0], [160, 120, 6, 1]]) });
    coat(R, BODY, CUT.arch);
    R.part(ell(156, 124, 15, 19), { edge: true, patches: spots([[160, 130, 7, 0]]) });
    R.close();
    tail(R, [166, 104, 186, 92, 190, 66, 182, 42], 22);
    R.limb(line(162, 126, 164, 182), 14, { edge: true, paw: [9, 4.5], toes: true });
    R.limb(line(74, 126, 72, 182), 13, { edge: true, paw: [9, 4.5], toes: true, front: true, sleeve: 0.4 });
    const hiss = o.openMouth && !o.asleep;
    head(R, 56, 112, 0.88, -6, H(e, { eyes: o.asleep || o.ill ? e.eyes : e.eyes === 'grumpy' ? 'grumpy' : 'wide', ears: o.ears || 'back', blush: false }));
    if (hiss) R.top.push(outlined('M22 120l-9 -3M20 129h-10M22 138l-9 3', 2));
    R.region('back', BODY, [1, 0]);
    R.mid = [118, 96];
    R.skin = [120, 70];
  }
  // sitting seen from the side (lickOther, swipe): an upright chest, the haunch behind, the tail round the front paws
  function sitSide(R, o, neck) {
    const BODY = 'M70 124C66 100 82 86 102 90C130 96 156 124 160 156C163 178 156 186 138 186L92 186C78 186 72 178 72 160Z';
    R.open(btfX(o, 116));
    R.part(BODY, { patches: spots([[110, 106, 12, 1], [134, 140, 13, 0], [92, 150, 8, 0], [150, 168, 7, 1]]) });
    coat(R, BODY, neck ? CUT.sitNeck : CUT.sitSide);
    R.part(ell(136, 162, 26, 22), { edge: true, patches: spots([[140, 156, 9, 0]]) });
    R.close();
    R.region('back', BODY, unit(1, 1.2));
    R.mid = [116, 140];
    R.skin = [136, 117];
  }
  // licking the other cat's head: sitting, the head leaning forward and down, eyes shut and content in every mood, a small tongue
  function lickOther(R, o, e) {
    R.shadow = [106, 186, 54, 5];
    R.limb(line(90, 128, 90, 180), 13, { fill: C.fur2, paw: [9, 4.5], front: true, sleeve: 0.45 });
    R.open('translate(-8 0)');
    sitSide(R, o, true);
    R.close();
    for (const g of R.reg) if (g.id === 'back') g.path = kitPath((x, y) => [x - 8, y], g.path);   // the body is drawn 8 further left
    R.mid = [108, 140]; R.skin = [128, 117];
    R.limb(line(74, 124, 72, 180), 14, { edge: true, blend: 0.4, paw: [9.5, 5], toes: true, front: true, sleeve: 0.45 });
    tail(R, [148, 180, 142, 194, 104, 195, 84, 188]);
    R.limb([88, 108, 80, 100, 72, 94, 62, 90], 34, { sleeve: 0.35, hi: true });
    head(R, 54, 82, 0.92, -14, H(e, { eyes: o.mood === 'happy' && !o.asleep ? 'happy' : 'closed', mouth: 'cat', tongue: 2, ears: o.ears || 'turned' }));
  }
  // play-fight: crouched on the haunches, one front paw raised high for a swipe, ears forward
  function swipe(R, o, e) {
    R.shadow = [112, 186, 54, 5];
    sitSide(R, o);
    R.limb(line(88, 130, 86, 180), 14, { edge: true, blend: 0.4, paw: [9.5, 5], toes: true, front: true, sleeve: 0.45 });   // she stands on the other one
    tail(R, [158, 170, 176, 164, 186, 150, 196, 146], 13, 'kx-tw');
    head(R, 84, 78, 0.88, 6, H(e, { eyes: o.asleep || o.ill ? e.eyes : e.eyes === 'grumpy' ? 'grumpy' : 'wide', ears: o.ears || 'up' }));
    R.limb([90, 118, 66, 124, 44, 110, 36, 78], 14, { edge: true, blend: 0.45, paw: [10, 9.5], beans: true, front: true, sleeve: 0.4, hi: true });
    R.mid = [116, 140];
  }
  // lying on the side, relaxed: the back away from us, all four legs stretched to the front, the tail round them;
  // with asleep it breathes and the Zzz rise above the head
  function sideLie(R, o, e) {
    R.wrap = { cls: 'kx-breathe', ox: 100, oy: 186 };
    R.shadow = [112, 186, 74, 5];
    const BODY = 'M48 168C46 146 82 134 120 134C158 134 186 146 186 166C186 180 170 186 140 186L76 186C58 186 48 182 48 168Z';
    R.limb([94, 172, 84, 178, 72, 182, 60, 184], 11, { fill: C.fur2, paw: [8, 4.5], front: true, sleeve: 0.4 });
    R.limb([156, 172, 146, 180, 134, 184, 122, 186], 12, { fill: C.fur2, paw: [8.5, 4.5] });
    R.open(btfY(o, 186));
    R.part(BODY, { patches: spots([[120, 146, 15, 1], [154, 156, 10, 0], [92, 152, 9, 0], [170, 172, 6, 1]]) });
    coat(R, BODY, CUT.sideLie);
    R.part(ell(156, 164, 24, 19), { edge: true, patches: spots([[160, 158, 8, 0]]) });
    R.close();
    tail(R, [184, 170, 196, 182, 184, 194, 150, 193]);
    R.limb([150, 176, 140, 184, 126, 189, 112, 190], 13, { edge: true, paw: [9, 5], toes: true });
    R.limb([86, 174, 76, 182, 62, 187, 48, 188], 12, { edge: true, paw: [8.5, 5], toes: true, front: true, sleeve: 0.4 });
    head(R, 50, 154, 0.84, -24, H(e, { ears: o.ears || (o.asleep ? 'turned' : 'up'), blush: o.asleep ? false : e.blush }));
    R.region('belly', ellPoly(118, 174, 46, 10), [1, 0]);
    R.region('back', BODY, [1, 0]);
    R.mid = [120, 160];
    R.skin = [124, 139];
    R.zz = [58, 102];
  }
  // a gallop (animated by CSS like walk and trot, step time --kx-step, .34 s by default): the front and the hind legs
  // swing in pairs, the body rocks, the tail streams behind, ears turned back
  function run(R, o, e) {
    R.cls = 'kx-gait kx-run';
    R.shadow = [116, 186, 62, 5];
    leg(R, 92, 126, 25, 29, 12, { far: true, front: true, ph: 'kx-phC' });
    leg(R, 146, 124, 24, 31, 13, { far: true, ph: 'kx-phE' });
    R.open('', 'kx-rocker', 118, 124);
    R.open(btfY(o, 122));
    R.part(ell(118, 120, 58, 17), { patches: spots([[118, 112, 13, 1], [148, 124, 9, 0], [90, 126, 8, 0]]) });
    sideCoat(R, 118, 120, 58, 17, 72, 142);
    R.close();
    R.part(ell(152, 124, 17, 18), { edge: true, patches: spots([[156, 130, 8, 0]]) });
    tail(R, [170, 114, 184, 110, 194, 104, 199, 92]);
    R.close();
    leg(R, 154, 128, 23, 31, 13, { ph: 'kx-phD' });
    leg(R, 86, 128, 25, 29, 12, { front: true, ph: 'kx-phA' });
    head(R, 54, 108, 0.84, 2, H(e, { eyes: wide(o, e), ears: o.ears || 'turned', blush: false }));
    R.region('back', ellPoly(118, 120, 58, 17), [1, 0]);
    R.mid = [118, 120];
  }

  // rubbing the cheek and side against something in front of her (a leg, a hand, another cat): standing, leaning
  // forward with the paws a little behind, the head low and tilted so the cheek leads, eyes shut (happy: smiling,
  // grumpy: half closed and jealous), ears turned, the tail straight up with a hooked tip; the body rocks forward and
  // the head nuzzles by CSS (kx-rub, kx-nuzzle)
  function rub(R, o, e) {
    R.shadow = [118, 186, 58, 5];
    R.wrap = { cls: 'kx-rub', ox: 124, oy: 186 };
    leg(R, 104, 134, 25, 28, 12, { far: true, front: true, swing: -6 });
    leg(R, 149, 132, 24, 31, 13, { far: true, swing: -10 });
    R.open(btfY(o, 132)); R.open('rotate(-9 126 132)');
    R.part(ell(126, 132, 46, 20), { patches: spots([[124, 122, 13, 1], [152, 132, 9, 0], [100, 138, 8, 0]]) });
    sideCoat(R, 126, 132, 46, 20, 62, 148, true);
    R.close(); R.close();
    R.part(ell(155, 127, 17, 19), { edge: true, patches: spots([[158, 135, 8, 0]]) });
    tail(R, [168, 120, 176, 96, 170, 68, 173, 50, 175, 38, 170, 28, 159, 32]);
    leg(R, 155, 135, 22, 31, 13, { swing: -10 });
    leg(R, 98, 138, 24, 26, 12, { front: true, swing: -6 });
    R.limb([98, 128, 88, 132, 78, 138, 70, 146], 25, { sleeve: 0.35, hi: true });
    const eyes = o.asleep ? 'closed' : o.mood === 'grumpy' ? 'grumpy' : o.mood === 'sad' || o.ill ? 'tired' : o.mood === 'happy' ? 'happy' : 'closed';
    R.open('', 'kx-nuzzle', 78, 138);
    head(R, 52, 146, 0.84, -34, H(e, { eyes, ears: o.ears || 'turned' }));
    R.close();
    R.region('back', ellPoly(126, 132, 46, 20, -9), unit(1, -0.16));
    R.mid = [126, 132];
  }

  /* ---------- Škádlení: the rear up, the shake-off ---------- */
  // "zadeček jako výtah": patted just right at the tail root she lifts her rear on straight hind legs, the chest and the
  // front paws low on the floor treading in turn (kx-tread), the tail straight up with a hooked tip, a happy face. The
  // kořen ocasu (tailBase) lies on the haunch, within 15 units of where it is in loaf, so a tap run there goes on.
  function rearUp(R, o, e) {
    R.shadow = [112, 186, 64, 5];
    const BODY = 'M58 172C56 152 72 142 94 138C116 132 134 102 156 94C176 88 190 102 186 122C182 140 168 148 154 150C132 154 106 176 88 184C70 189 59 184 58 172Z';
    R.limb(line(154, 136, 149, 183), 12, { fill: C.fur2, paw: [8.5, 4.5] });          // the far hind leg, straight
    R.open('', 'kx-tread kx-treadB', 90, 180);                                          // the far front paw
    R.limb([90, 180, 80, 182, 70, 183, 60, 183], 11, { fill: C.fur2, paw: [9.5, 4.5], front: true, sleeve: 0.35 });
    R.close();
    R.open(btfY(o, 160));
    R.part(BODY, { patches: spots([[150, 110, 13, 1], [120, 140, 11, 0], [86, 160, 9, 0], [174, 114, 6, 0]]) });
    coat(R, BODY, CUT.rearUp);
    R.part(ell(163, 126, 18, 26), { edge: true, patches: spots([[168, 120, 8, 0]]) });
    R.close();
    tail(R, [178, 104, 184, 82, 176, 58, 180, 38, 182, 26, 176, 18, 168, 21]);
    R.limb(line(166, 140, 168, 183), 13, { edge: true, paw: [9, 4.5], toes: true });   // the near hind leg, straight
    R.open('', 'kx-tread', 100, 182);                                                   // the near front paw
    R.limb([100, 182, 92, 184, 84, 185, 76, 185], 12, { edge: true, paw: [10, 4.8], toes: true, front: true, sleeve: 0.35 });
    R.close();
    head(R, 60, 140, 0.9, -8, H(e, { eyes: o.asleep || o.ill ? e.eyes : e.eyes === 'grumpy' ? 'grumpy' : 'happy', blush: !o.ill, ears: o.ears || 'turned' }));
    R.region('back', BODY, unit(1, -0.7));
    // the kořen ocasu covers the whole raised haunch down over the hind legs, and wins over the hind paws here: a tap run
    // from the lower part of loaf's, belly's or sideLie's tailBase lands on it and goes on (never on 'paws' or nothing)
    R.tailBaseAt = [159, 164, 28, 28, -20, unit(1, -0.8)];
    R.order = ['nose', 'chin', 'tail', 'tailBase', 'paws', 'head', 'ears', 'belly', 'back'];
    R.mid = [120, 146];
    R.skin = [124, 120];
  }
  // shaking herself off (after the can or the rain): standing, the whole body wobbles from side to side three times
  // (kx-shake on the body group, then still), fur on end, ears flat, eyes squeezed shut, motion lines at the sides;
  // with o.wet drops fly off once (kx-drops)
  function shake(R, o, e) {
    R.wrap = { cls: 'kx-shake', ox: 120, oy: 176 };
    R.fluff = 5;
    stand(R, o, [170, 122, 186, 112, 188, 90, 196, 80]);
    R.limb([98, 124, 88, 120, 80, 116, 74, 112], 26, { sleeve: 0.35, hi: true });
    head(R, 64, 104, 0.88, -4, H(e, { eyes: o.asleep ? 'closed' : 'squint', ears: o.ears || 'back', blush: false }));
    R.top.push(outlined('M22 96q-8 13 0 26M12 90q-11 19 0 38M186 132q8 12 0 24M196 126q10 18 0 36', 2.4));
    if (o.wet) {
      const drop = (x, y, dx, dy) => `<path d="M${x} ${y}q4 6.6 0 9.6q-4-3.1 0-9.6z" fill="#a9d8f2" stroke="#2e2118" stroke-width=".8" style="--dx:${dx}px;--dy:${dy}px"/>`;
      R.top.push(`<g class="kx-drops">${[[34, 70, -14, -12], [16, 140, -16, 4], [42, 160, -10, 8], [100, 80, -2, -16], [136, 88, 4, -16], [170, 60, 10, -12], [198, 108, 14, -4], [192, 168, 14, 8], [120, 104, 0, -10]].map(d => drop(...d)).join('')}</g>`);
    }
    R.skin = [132, 112];
  }

  /* ---------- "Koxa ožívá": the paws on the lap, the scratching post ---------- */
  // kneading: only the small front paw at the edge of her chest, pressing down and coming up in turn by CSS
  function kneadPaw(R, k, x, y) {
    R.open('', k ? 'kx-knead kx-kneadB' : 'kx-knead', x, y);
    paw(R, x, y, 11, 6.5, TUCKED);
    R.close();
  }
  // o.pawOver in the lap: the near front paw lies over the finger. Rest = where the paw is otherwise; the reach is
  // LAP_REACH in the units of the cat's box (0..200, after the lap zoom)
  const LAP_PAW = { lapLoaf: [87, 184], lapCurl: [84, 184] }, LAP_REACH = 46;
  const LAP_HEAD = { lapLoaf: [72, 130, 0.95], lapCurl: [64, 152, 0.86] };   // where loaf and sleep draw the head: x, y, scale
  function lapPawBox(pose, o, K) {
    const f = kitMap({ kit: K, zoom: LAPZ[pose] }), rest = f(...LAP_PAW[pose]), q = o.pawOver;
    if (!Array.isArray(q) || !q.every(Number.isFinite)) return rest;
    const dx = q[0] - rest[0], dy = q[1] - rest[1], d = Math.hypot(dx, dy), k = d > LAP_REACH ? LAP_REACH / d : 1;
    // never over her eyes or mouth: a finger on the face gets the paw just under the chin
    const [hx, hy, s] = LAP_HEAD[pose], c = f(hx, hy), u = LAPZ[pose][0] * s * (K ? K.ks * K.hk : 1), px = 8 * LAPZ[pose][0] * (K ? K.ks : 1);
    const x = rest[0] + dx * k, y = rest[1] + dy * k, q1 = (x - c[0]) / (40 * u + px);
    return [r1(x), r1(Math.abs(q1) < 1 ? Math.max(y, Math.min(rest[1], c[1] + (31 * u + px) * Math.sqrt(1 - q1 * q1))) : y)];
  }
  // the same point in the pose's own drawing
  function overPoint(R, o) {
    if (!Array.isArray(o.pawOver) || !o.pawOver.every(Number.isFinite)) return null;
    const [u, v] = lapPawBox(o.lap, o, KIT), K = KIT, z = LAPZ[o.lap], a = K ? [100 + (u - 100) / K.ks, 186 + (v - 186) / K.ks] : [u, v];
    const p = [z[1] + (a[0] - z[3]) / z[0], z[2] + (a[1] - z[4]) / z[0]];
    return (K ? [100 + (p[0] - 100) / K.sx, 186 + (p[1] - 186) / K.sy] : p).map(r1);
  }
  function overPaw(R, sx, sy, [x, y]) {
    const p = [sx, sy, r1(sx + (x - sx) * 0.3), r1(sy + (y - sy) * 0.1 + 3), r1(sx + (x - sx) * 0.7), r1(y - 7), x, y];
    R.limb(p, 14, { edge: true, blend: 0.4, sleeve: 0.4, paw: [11.5, 8], toes: true, front: true });
  }
  // at the scratching post: up on the hind legs from the side, both front paws on a post at her left (its right edge at
  // POSE_POINTS.scratch.paws, at the height of the scratcher's sisal), clawing down it in turn by CSS (kx-claw); stands on (118, 186)
  const POSE_POINTS = { scratch: { paws: [44, 117] } };
  function scratch(R, o, e) {
    R.shadow = [126, 186, 44, 5];
    const k = KIT ? KIT.k : 0;
    R.open('', 'kx-claw kx-clawB', 104, 80);   // the far front paw, higher
    R.limb([106, 84, 90, 96, 64, 100, 43, 103], 12, { edge: true, paw: [8.5, 7.5], front: true, sleeve: 0.5, hi: true });
    R.close();
    R.limb([128, 146, 134, 160, 122, 172, 116, 181], 14, { fill: C.fur2, paw: [12, 5] });   // the far hind leg
    const BODY = 'M85 74C91 58 116 59 127 79C139 101 161 126 161 150C161 172 139 179 122 168C108 158 99 138 93 116C89 100 80 88 85 74Z';
    R.open(btfX(o, 122));
    R.part(BODY, { patches: spots([[130, 104, 13, 0], [106, 122, 10, 1], [151, 146, 9, 0], [122, 146, 6, 1]]) });
    coat(R, BODY, CUT.scratch);
    R.part(ell(141, 153, 20, 24), { edge: true, patches: spots([[146, 145, 9, 1]]) });
    R.close();
    tail(R, [156, 166, 176, 172, 190, 154, 185, 130, 181, 114, 188, 101, 197, 104]);
    R.limb([146, 160, 156, 170, 150, 178, 142, 182], 14, { edge: true, paw: [12.5, 5], toes: true });
    head(R, 102 + 12 * k, 56 + 8 * k, 0.84, -10, e);
    R.open('', 'kx-claw', 98, 94);   // the near front paw
    R.limb([104, 98, 88, 118, 66, 126, 41, 126], 13, { edge: true, blend: 0.55, paw: [9, 8], toes: true, front: true, sleeve: 0.42, hi: true });
    R.close();
    R.region('back', BODY, unit(0.5, 1));
    R.mid = [122, 122];
    R.skin = [138, 102];
    R.zz = [128, 20];
  }

  /* ---------- kitten play ---------- */
  // a playful roll: curled into a ball on her back, paws in the air, the head tucked; by CSS (kx-tumble) she hops and
  // somersaults round the ball's middle (108, 150), then lies still a moment
  function tumble(R, o, e) {
    const k = KIT ? KIT.k : 0, hx = 70 - 8 * k;   // a kitten's big head a little further out
    R.shadow = [112, 186, 42, 4.5];
    R.wrap = { cls: 'kx-tumble', ox: 116, oy: 152 };
    R.limb([116, 128, 116, 120, 118, 114, 122, 107], 11, { edge: true, paw: [7.5, 7], beans: true, front: true, sleeve: 0.5, hi: true });   // far front paw
    R.part(ell(118, 152, 38, 34), { patches: spots([[124, 140, 14, 1], [140, 162, 10, 0], [100, 170, 9, 0]]) });
    R.part('M88 140C96 124 128 118 146 128C138 142 108 152 88 140Z', { fill: C.fur2 });   // the belly turned up
    coat(R, ell(118, 152, 38, 34), CUT.tumble);
    R.part(ell(146, 154, 18, 20), { edge: true, patches: spots([[150, 160, 8, 0]]) });
    tail(R, [154, 172, 174, 178, 190, 166, 186, 148]);
    R.limb([140, 136, 146, 124, 150, 116, 158, 108], 13, { edge: true, paw: [8.5, 8], beans: true });   // hind paw
    R.limb([98, 136, 94, 124, 92, 114, 94, 104], 12, { edge: true, paw: [8, 7.5], beans: true, front: true, sleeve: 0.45, hi: true });      // near front paw
    head(R, hx, 156, 0.84, -28, H(e, { eyes: o.asleep ? 'closed' : o.mood === 'grumpy' ? 'grumpy' : o.mood === 'sad' || o.ill ? e.eyes : 'happy', mouth: o.openMouth || o.meow ? e.mouth : 'cat', ears: o.ears || 'turned' }));
    R.region('belly', 'M86 142C92 120 130 112 150 126C140 146 106 156 86 142Z', [1, 0]);
    R.region('back', ellPoly(118, 152, 38, 34), [1, 0]);
    R.mid = [118, 152];
    R.zz = [110, 84];
  }
  // sitting up on the hind legs, both front paws up and forward (left) batting at something above her (a tail tip),
  // ears forward, big eyes; the near paw bats by CSS (kx-bat), the tail twitches; reach = the paws, about (44, 34)
  function tailCatch(R, o, e) {
    R.shadow = [106, 186, 44, 5];
    const k = KIT ? KIT.k : 0, hx = 114 + 8 * k, hy = 70 + 8 * k;   // a kitten's big head sits lower and further back
    R.limb([96, 108, 78, 100, 66 - 6 * k, 74, 58 - 14 * k, 44 + 4 * k], 14, { paw: [8, 7.5], beans: true, front: true, sleeve: 0.3, hi: true });   // the far paw, higher
    R.part(ell(92, 183, 14, 5), { edge: true }); R.part(ell(122, 184, 13, 5), { edge: true });
    tail(R, [138, 180, 158, 190, 180, 186, 192, 172], 13, 'kx-tw');
    const BODY = 'M84 90C70 112 70 150 76 172C84 188 126 188 134 172C140 150 134 112 114 88Z';
    R.open(btfX(o, 104));
    R.part(BODY, { patches: spots([[112, 116, 13, 0], [86, 146, 11, 1], [118, 166, 7, 0]]) });
    coat(R, BODY, CUT.tailCatch);
    R.part(ell(124, 166, 17, 19), { edge: true, patches: spots([[128, 160, 8, 0]]) });
    R.part(ell(84, 168, 14, 17), { edge: true });
    R.close();
    R.open('', 'kx-bat', 88, 108);
    R.limb([92, 114, 74, 112, 52 - 4 * k, 96, 40 - 12 * k, 70], 15, { edge: true, blend: 0.45, paw: [9.5, 9], beans: true, front: true, sleeve: 0.35, hi: true });   // the near paw, batting
    R.close();
    head(R, hx, hy, 0.94, -24, H(e, { eyes: o.asleep || o.ill ? e.eyes : e.eyes === 'grumpy' ? 'grumpy' : 'wide', ears: o.ears || 'up', mouth: o.openMouth || o.meow ? e.mouth : 'cat', blush: false }));
    R.region('back', BODY, [0, 1]);
    R.mid = [104, 132];
    R.zz = [128, 30];
  }

  /* ---------- hiding (schovávaná): the room draws the cover (room option hide), the pose only what shows of her ---------- */
  // The cover shapes are in room units and shared by room() and the poses, so the two always line up when the pose's
  // point (100, 186) is put on the spot `at` at the depth scale sc (the UI draws her 200-unit box 212 · sc room units
  // big, CAT / 200 = UI_KC), never flipped. hideBox draws its own box front like inBox and goes where inBox goes.
  const UI_KC = 1.06;
  const HIDE_ROOM = {
    // the right living-room curtain tented over her on the sill: two ear points, the hem lifted forward
    curtain: { room: 'living', spot: 'curtain', at: { x: 198, y: 268 }, sc: 0.9,
      edge: 'M189 118Q186 150 180 166Q174 178 172 192Q162 204 160 226Q156 252 158 284Q200 318 242 290Q246 256 240 226Q236 204 228 192Q226 178 220 165Q216 150 223 118' },
    // a dome under the armchair blanket; the cover for clipping also takes the blanket hanging over the seat front
    blanket: { room: 'living', spot: 'blanket', at: { x: 326, y: 404 }, sc: 0.9, edge: 'M292 420C287 396 294 368 315 366C330 365 334 377 346 379C362 381 372 400 370 420' },
    // the hall wardrobe's door ajar: the dark gap [x0, y0, x1, y1]
    wardrobe: { room: 'hall', spot: 'wardrobe', at: { x: 96, y: 406 }, sc: 0.82, gap: [85, 148, 108, 384] },
  };
  const hideTf = k => { const h = HIDE_ROOM[k], u = UI_KC * h.sc; return (x, y) => [r1(100 + (x - h.at.x) / u), r1(186 + (y - h.at.y) / u)]; };
  const hidePath = (k, d) => kitPath(hideTf(k), d);
  const hidePts = (k, p) => { const f = hideTf(k), q = []; for (let i = 0; i + 1 < p.length; i += 2) q.push(...f(p[i], p[i + 1])); return q; };
  // draw fn's parts only outside the cover (a closed path in the cat's units)
  function clipOut(R, cover, fn) {
    const id = nid(), g = `<g clip-path="url(#${id})">`;
    R.defs.push(`<clipPath id="${id}"><path clip-rule="evenodd" d="M-300 -300H500V500H-300Z${cover}"/></clipPath>`);
    R.ol.push(g); R.fi.push(g);
    fn();
    R.ol.push('</g>'); R.fi.push('</g>');
  }
  const noFace = R => { R.reg = R.reg.filter(g => g.id !== 'nose' && g.id !== 'chin'); };
  const peekEyes = (o, e) => (o.asleep ? 'closed' : e.eyes === 'happy' || e.eyes === 'closed' ? 'open' : e.eyes);
  // behind the curtain on the sill: the tail tip hangs out under the hem; peek: one eye and ear round its window side
  function hideCurtain(R, o, e) {
    R.shadow = null;
    const cover = hidePath('curtain', HIDE_ROOM.curtain.edge + 'Z');
    clipOut(R, cover, () => {
      tail(R, hidePts('curtain', [229, 288, 231, 312, 240, 324, 237, 338, 235, 350, 224, 353, 222, 344]), 13);
      if (o.peek) { const [x, y] = hidePts('curtain', [163, 232]); head(R, x, y, 0.8, -18, H(e, { eyes: peekEyes(o, e), ears: o.ears || 'up', blush: false })); }
    });
    noFace(R);
    R.region('lump', cover, [0, 1]);
    R.order = ['tail', 'ears', 'head', 'lump'];
    R.mid = hidePts('curtain', [200, 236]); R.zz = hidePts('curtain', [212, 150]);
  }
  // a lump under the armchair blanket: the ear tips out of its window side, the tail tip under the fringe; peek: the head
  // half out, lying on its side
  function hideBlanket(R, o, e) {
    R.shadow = null;
    const cover = hidePath('blanket', HIDE_ROOM.blanket.edge + 'L370 459L292 459Z');
    clipOut(R, cover, () => {
      tail(R, hidePts('blanket', [345, 452, 346, 464, 347, 474, 343, 482, 339, 490, 329, 491, 328, 483]), 12);
      const [x, y] = hidePts('blanket', o.peek ? [300, 400] : [318, 396]);
      head(R, x, y, 0.78, o.peek ? -50 : -40, H(e, { eyes: peekEyes(o, e), ears: o.ears || 'up', blush: false, noHat: !o.peek }));
    });
    noFace(R);
    if (!o.peek) R.reg = R.reg.filter(g => g.id !== 'head');   // only the ear tips show
    R.region('lump', hidePath('blanket', HIDE_ROOM.blanket.edge + 'Z'), [1, 0]);
    R.order = ['tail', 'ears', 'head', 'lump'];
    R.mid = hidePts('blanket', [330, 392]); R.zz = hidePts('blanket', [338, 340]);
  }
  // in the cardboard box: the ear tips and the eyes over the front edge; peek: the head up to the nose;
  // tailOnly: only the tail tip curling up out of it. opts.box = the box's scale as in inBox / boxSleep (the UI makes it
  // the box item standing in the room, so there is never a second box)
  function hideBox(R, o, e) {
    const k = boxK(o), dy = r1(66 - 66 * k), rim = 120 + dy, sc = ([x, y]) => [r1(100 + (x - 100) * k), r1(186 + (y - 186) * k)];
    R.shadow = [100, 186, r1(66 * k), 5];
    boxBack(R, k);
    if (o.tailOnly) tail(R, [122, 134, 124, 112, 130, 94, 144, 86, 156, 80, 162, 90, 154, 96].map((v, i) => (i % 2 ? r1(v + dy) : v)), 12);
    else head(R, 100, r1((o.peek ? 106 : 119) + dy), 1, o.peek ? 0 : -4, H(e, { eyes: o.peek ? peekEyes(o, e) : o.asleep ? 'closed' : e.eyes === 'happy' ? 'open' : e.eyes, ears: o.ears || 'up', blush: false }));
    noFace(R);
    for (const g of R.reg) if (g.id === 'head') g.path = kitPath((x, y) => [x, Math.min(y, rim + 1)], g.path);   // only above the rim
    boxFront(R, k);
    R.region('lump', poly([[38, 120], [162, 120], [156, 186], [44, 186]].map(sc)), [0, 1]);
    R.order = ['tail', 'ears', 'head', 'lump'];
    R.mid = [100, r1(110 + dy)]; R.zz = [130, r1(60 + dy)];
  }
  // in the hall wardrobe: she sits inside and her whole face looks out round the door (two eyes in the dark with a loose tail and
  // paw were uncanny); peek: she leans out further
  function hideWardrobe(R, o, e) {
    R.shadow = null;
    const g = HIDE_ROOM.wardrobe.gap, [x0, y0] = hideTf('wardrobe')(g[0], g[1]), [x1, y1] = hideTf('wardrobe')(g[2], g[3]), k = 0.8;
    // fn drawn in the sitting cat's units with her middle at x, only inside the box [x0, y0, right, y1]
    const inGap = (x, right, fn) => {
      const id = nid(), c = `<g clip-path="url(#${id})">`;
      R.defs.push(`<clipPath id="${id}"><path d="M${x0} ${y0}H${right}V${y1}H${x0}Z"/></clipPath>`);
      R.ol.push(c); R.fi.push(c); R.open(`translate(${r1(x - 100 * k)} ${r1(y1 - 193 * k)}) scale(${k})`);
      fn();
      R.close(); R.ol.push('</g>'); R.fi.push('</g>');
    };
    const x = x0 + (o.peek ? 40 : 34), hy = 72, face = H(e, { eyes: peekEyes(o, e), ears: o.ears || 'up', blush: false });
    inGap(x0 + 16, x1, () => { sitBody(R, o, false); frontLegs(R, true); tail(R, TAIL_SIT.calm); });
    inGap(x, x1 + 80, () => head(R, 100, hy, 1, o.peek ? 9 : 3, face));
    R.reg = []; R.tailRoot = R.headPt = R.mouthPt = R.nosePt = R.skin = null;   // they are in the sitting cat's units
    const ey = r1(y1 + (hy - 193) * k), hx = r1(x);
    R.region('head', ellPoly(hx, ey, 33, 27), [0, -1]);
    R.region('paws', poly([[x0, y1 - 14], [x1, y1 - 14], [x1, y1], [x0, y1]]), [0, 1]);
    R.region('lump', poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), [0, 1]);
    R.order = ['paws', 'head', 'lump'];
    R.mid = [r1((x0 + x1) / 2), r1(ey + 40)]; R.zz = [r1(x1 + 8), r1(ey - 40)];
  }
  const HIDES = { hideBox: { box: true } };
  for (const [p, k] of [['hideCurtain', 'curtain'], ['hideBlanket', 'blanket'], ['hideWardrobe', 'wardrobe']]) {
    const h = HIDE_ROOM[k];
    HIDES[p] = { room: h.room, spot: h.spot, hide: k, sc: h.sc };
  }

  /* ---------- the cat ---------- */
  function opts(x) {
    const o = typeof x === 'string' ? { mood: x } : Object.assign({}, x);
    if (!MOODS.includes(o.mood)) o.mood = 'calm';
    return o;
  }
  // the lap poses are loaf / sleep / belly drawn bigger: [scale, centre x, y, new centre x, y]
  const LAPZ = { lapLoaf: [1.25, 108, 137, 100, 122], lapCurl: [1.2, 102, 146, 100, 128], lapBelly: [1.05, 104, 150, 100, 132] };
  // a kitten (opts.kit 0..1; 0 or missing = a grown cat): the whole cat ks times smaller around her feet (100, 186);
  // inside that the body squashed by sx × sy (shorter, lower, thinner legs) while the head is hk times bigger and stays
  // round; eyes ek bigger, ears smaller on the head, the tail tl as long and tw as thick. 1 ≈ a kitten of 5–6 weeks.
  function kitParams(kit) {
    const k = Math.min(1, +kit);
    if (!(k > 0)) return null;
    return { k, ks: r2(1 - 0.5 * k), sx: r2(1 - 0.16 * k), sy: r2(1 - 0.14 * k), hk: r2(1 + 0.35 * k), ek: r2(1 + 0.22 * k),
      ear: r2(1 - 0.1 * k), tl: r2(1 - 0.42 * k), tw: r2(1 - 0.3 * k) };
  }
  const kitScale = kit => { const K = kitParams(kit); return K ? K.ks : 1; };
  // the anchor (see ANCHORS; [100, 186] for the rest) of a kitten in that pose: the point of its box to put on the spot
  const kitAnchor = (pose, kit) => { const K = kitParams(kit), a = ANCHORS[pose] || [100, 186]; return K ? kitOut(K, ...kitIn(K, a[0], a[1])) : a.slice(); };
  function build(pose, o) {
    if (!POSES[pose]) pose = 'sit';
    if (pose === 'sleep' || pose === 'lapCurl') o.asleep = true;
    const R = Rig(o);
    KIT = kitParams(o.kit);
    try { POSES[pose](R, o, expr(o)); } finally { R.kit = KIT; KIT = null; }
    if (LAPZ[pose]) { R.zoom = LAPZ[pose]; R.shadow = null; }
    return { R, pose };
  }
  const zoomPt = (z, x, y) => [r1(z[3] + z[0] * (x - z[1])), r1(z[4] + z[0] * (y - z[2]))];
  // region paths use only absolute M/L/C/Z, so every pair of numbers is a point
  const zoomPath = (z, d) => { let i = 0; return d.replace(/-?\d*\.?\d+/g, m => String(i++ % 2 ? r1(z[4] + z[0] * (m - z[2])) : r1(z[3] + z[0] * (m - z[1])))); };
  // the kitten's two scalings around the feet (100, 186): the squash of the body (inner) and the size (outer)
  const kitIn = (K, x, y) => [100 + K.sx * (x - 100), 186 + K.sy * (y - 186)];
  const kitOut = (K, x, y) => [r1(100 + K.ks * (x - 100)), r1(186 + K.ks * (y - 186))];
  const kitPath = (f, d) => {
    const n = (d.match(/-?\d*\.?\d+/g) || []).map(Number), q = [];
    for (let i = 0; i + 1 < n.length; i += 2) q.push(...f(n[i], n[i + 1]));
    let i = 0;
    return d.replace(/-?\d*\.?\d+/g, () => String(r1(q[i++])));
  };
  const kitTf = (K, sx, sy) => `translate(100 186) scale(${sx} ${sy}) translate(-100 -186)`;
  const outlined = (s, w) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${s}" stroke="#2e2118" stroke-width="${w + 2.6}"/><path d="${s}" stroke="${C.ol}" stroke-width="${w}"/></g>`;
  // the point 9 units outside her silhouette (the union of her regions) in the direction deg from the middle of her body
  function rimPt(R, deg) {
    const [mx, my] = R.mid || [100, 140], a = deg * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), polys = [];
    for (const g of R.reg) if (/^(back|head|ears|paws|tail|belly)$/.test(g.id)) for (const d of g.path.split('M').slice(1)) {
      const v = (d.match(/-?\d*\.?\d+/g) || []).map(Number);
      polys.push(d.includes('C') ? sample(v, 5) : v.reduce((q, n, i) => (i % 2 ? q[q.length - 1].push(n) : q.push([n]), q), []));
    }
    const inside = (x, y) => polys.some(q => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; });
    let far = 20;
    for (let r = 0; r < 130; r += 3) if (inside(mx + ux * r, my + uy * r)) far = r;
    return [r1(mx + ux * (far + 9)), r1(Math.min(182, my + uy * (far + 9)))];
  }
  // three tiny dots hopping just outside her silhouette (on the coat they looked like sores), brown with a light rim
  const fleas = R => `<g class="kx-fleas">${[[-150, 0], [-36, 0.5], [-6, 0.9]].map(([a, d]) => { const [x, y] = rimPt(R, a); return `<circle cx="${x}" cy="${y}" r="2.7" fill="#8a5a34" stroke="${C.ol}" stroke-width="1.2" style="animation-delay:-${d}s"/>`; }).join('')}</g>`;
  function cat(pose, x) {
    const o = opts(x), { R, pose: p } = build(pose, o);
    if (o.asleep) {
      const [mx] = R.mid || [100, 140], curl = p === 'sleep' || p === 'lapCurl', [zx, zy] = R.zz || (curl ? [92, 112] : [mx - 6, 40]);
      R.top.push([[0, 0, 1, 0], [10, -12, 1.25, 1], [22, -26, 1.5, 2]].map(([dx, dy, k, d]) =>
        `<g class="kx-z" style="animation-delay:${d}s">${outlined(`M${zx + dx} ${zy + dy}h${7 * k}l${-7 * k} ${8 * k}h${7 * k}`, 2.2)}</g>`).join(''));
    }
    if (o.ill === 'fleas' && p !== 'trickSpin') R.top.push(fleas(R));
    if (o.warn && R.tailRoot) {   // a warning: the skin on the back twitches (a ginger ripple and two ticks above it)
      const M = R.mid || [100, 140], [sx, sy] = R.skin || [r1(M[0] + (R.tailRoot[0] - M[0]) * 0.45), r1(M[1] + (R.tailRoot[1] - M[1]) * 0.45 - 16)];
      R.top.push(`<g class="kx-twitch" style="transform-origin:${sx}px ${sy}px"><path d="M${sx - 16} ${sy}q4 -5 8 0t8 0t8 0t8 0" fill="none" stroke="${C.patch2}" stroke-width="3" stroke-linecap="round"/>` +
        outlined(`M${sx - 9} ${sy - 8}l-3 -7.5M${sx} ${sy - 9.5}v-8M${sx + 9} ${sy - 8}l3 -7.5`, 2) + '</g>');
    }
    let olF = '', fiF = '';
    if (o.wet) {   // wet: the outline turns spiky, the coat darker, drops fall off her
      const f = nid(), g = nid(), [mx, my] = R.mid || [100, 140];
      R.defs.push(`<filter id="${f}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="1" seed="4"/><feDisplacementMap in="SourceGraphic" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter>` +
        `<filter id="${g}"><feColorMatrix type="matrix" values=".72 0 0 0 0 0 .76 0 0 0 0 0 .86 0 0 0 0 0 1 0"/></filter>`);
      olF = ` filter="url(#${f})"`; fiF = ` filter="url(#${g})"`;
      R.top.push(`<g class="kx-drip">${[[-30, 24, 0], [6, 30, 0.6], [34, 22, 1.1]].map(([dx, dy, d]) => `<path d="M${mx + dx} ${my + dy}q2.6 4.4 0 6.4q-2.6-2 0-6.4z" fill="#a9d8f2" stroke="#2e2118" stroke-width=".8" style="animation-delay:${d}s"/>`).join('')}</g>`);
    }
    const fluff = Math.max(COAT.fluff || 0, R.fluff || 0);   // a shaggy coat, or the fur on end (arch)
    if (fluff && !o.wet) {
      const f = nid();
      R.defs.push(`<filter id="${f}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="1" seed="7"/><feDisplacementMap in="SourceGraphic" scale="${fluff}" xChannelSelector="R" yChannelSelector="G"/></filter>`);
      olF = ` filter="url(#${f})"`;
    }
    let inner = `<g${olF}>${R.ol.join('')}</g><g${fiF}>${R.fi.join('')}</g>${R.top.join('')}`;
    const K = R.kit;
    if (K) inner = `<g transform="${kitTf(K, K.sx, K.sy)}">${inner}</g>`;
    if (R.wrap) {
      const [ox, oy] = K ? kitIn(K, R.wrap.ox, R.wrap.oy).map(r1) : [R.wrap.ox, R.wrap.oy];
      inner = `<g class="${R.wrap.cls}" style="transform-origin:${ox}px ${oy}px">${inner}</g>`;
    }
    if (R.zoom) inner = `<g transform="translate(${R.zoom[3]} ${R.zoom[4]}) scale(${R.zoom[0]}) translate(${-R.zoom[1]} ${-R.zoom[2]})">${inner}</g>`;
    if (COAT.size) inner = `<g transform="translate(100 186) scale(${COAT.size}) translate(-100 -186)">${inner}</g>`;
    if (K) inner = `<g transform="${kitTf(K, K.ks, K.ks)}">${inner}</g>`;
    if (o.purring) inner = `<g class="kx-purr">${inner}</g>`;
    let sh = '';
    if (R.shadow) {
      const s = R.shadow, [sx, sy] = K ? kitOut(K, ...kitIn(K, s[0], s[1])) : s, f = K ? K.ks * K.sx : 1;
      sh = `<ellipse cx="${sx}" cy="${sy}" rx="${K ? r1(s[2] * f) : s[2]}" ry="${K ? r1(s[3] * K.ks) : s[3]}" fill="#000" opacity=".18"/>`;
    }
    const cls = ['koxa', 'kx-m-' + o.mood, 'kx-p-' + p, K ? 'kx-kit' : '', o.asleep ? 'kx-asleep' : '', o.asleep && o.dreaming ? 'kx-dream' : '', o.wet ? 'kx-wet' : '', R.cls || ''].filter(Boolean).join(' ');
    return `<svg class="${cls}" viewBox="0 0 200 200" aria-hidden="true"><defs>${R.defs.join('')}</defs>${sh}${inner}</svg>`;
  }
  // poses that do not stand on (100, 186): the point of her box to put on the spot
  const ANCHORS = { onBranch: [100, 150], climb: [100, 112], carried: [100, 60], wriggle: [100, 60], scratch: [118, 186] };
  const ORDER = ['nose', 'chin', 'tail', 'paws', 'head', 'ears', 'tailBase', 'belly', 'back'];
  function regions(pose, x) {
    const { R } = build(pose, opts(x)), by = {};
    // tailBase (kořen ocasu): an oval on the body just in front of the tail root, fur from the body's middle to the root
    if (R.tailBaseAt) { const [cx, cy, rx, ry, rot, fur] = R.tailBaseAt; R.region('tailBase', ellPoly(cx, cy, rx, ry, rot), fur); }
    else if (R.tailRoot && R.mid && R.reg.some(g => g.id === 'back')) {
      const [tx, ty] = R.tailRoot, [dx, dy] = unit(tx - R.mid[0], ty - R.mid[1]);
      R.region('tailBase', ellPoly(tx - dx * 22, ty - dy * 22, 25, 15, Math.atan2(dy, dx) * 180 / Math.PI), [dx, dy]);
    }
    const K = R.kit, kf = K && kitMap(R);
    for (const g of R.reg) {
      const path = K ? kitPath(kf, g.path) : R.zoom ? zoomPath(R.zoom, g.path) : g.path;
      // a kitten's fur directions: the squash turns them a little
      const fur = K ? unit(g.fur[0] * K.sx, g.fur[1] * K.sy) : g.fur;
      if (by[g.id]) by[g.id].path += path; else by[g.id] = { id: g.id, path, fur };
    }
    return (R.order || ORDER).filter(id => by[id]).map(id => by[id]);
  }
  // a point of the pose's drawing → the kitten's box: squash, the lap zoom, size
  function kitMap(R) {
    const K = R.kit, z = R.zoom;
    if (!K) return (x, y) => zoomPt(z, x, y);
    return (x, y) => { let [u, v] = kitIn(K, x, y); if (z) { u = z[3] + z[0] * (u - z[1]); v = z[4] + z[0] * (v - z[2]); } return kitOut(K, u, v); };
  }
  // where her mouth is (the middle of the open mouth) in the cat's viewBox, or null when she faces away
  function mouth(pose, x) {
    const { R } = build(pose, opts(x));
    if (!R.mouthPt) return null;
    const [x0, y0] = R.kit ? kitMap(R)(R.mouthPt[0], R.mouthPt[1]) : R.zoom ? zoomPt(R.zoom, R.mouthPt[0], R.mouthPt[1]) : R.mouthPt;
    return { x: x0, y: y0 };
  }
  // the middle of her head and the tip of her nose (null when she faces away) in the cat's viewBox; null for an unknown
  // pose. For the sneeze puff (fx('puff')) on the nose and the splash (fx('splash')) on her head.
  function headPoint(pose, x) {
    if (!POSES[pose]) return null;
    const { R } = build(pose, opts(x));
    if (!R.headPt) return null;
    const f = R.kit ? kitMap(R) : R.zoom ? (u, v) => zoomPt(R.zoom, u, v) : (u, v) => [u, v];
    const [hx, hy] = f(R.headPt[0], R.headPt[1]), n = R.nosePt ? f(R.nosePt[0], R.nosePt[1]) : null;
    return { x: hx, y: hy, nose: n ? { x: n[0], y: n[1] } : null, back: !n };
  }
  // where her near front paw lies with opts.pawOver (clamped to her reach), or where it rests without it: [u, v] in the
  // cat's viewBox; null for a pose that has no such paw
  function lapPaw(pose, x) {
    const o = opts(x);
    return has(LAP_PAW, pose) ? lapPawBox(pose, o, kitParams(o.kit)) : null;
  }
  function face(mood) {
    const o = opts(mood), R = Rig(o);
    head(R, 32, 37, 0.6, 0, expr(o));
    return `<svg class="koxa kx-face kx-m-${o.mood}" viewBox="0 0 64 64" aria-hidden="true"><defs>${R.defs.join('')}</defs><g>${R.ol.join('')}</g><g>${R.fi.join('')}</g></svg>`;
  }

  /* ---------- items (viewBox 0 0 100 100, standing on y≈90) ---------- */
  const IO = '#2e2118', st = (w = 3) => ` stroke="${IO}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  let held = false;   // itemHeld(): no shadow on the ground
  const groundShadow = (rx = 36) => held ? '' : `<ellipse cx="50" cy="90" rx="${rx}" ry="4.5" fill="#000" opacity=".16"/>`;
  const quiet = fn => { const h = held; held = true; try { return fn(); } finally { held = h; } };   // an item without its ground shadow
  const PAWMARK = (x, y, k, col) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${col}"><ellipse cx="0" cy="3" rx="6" ry="5"/><ellipse cx="-7.5" cy="-4" rx="2.6" ry="3.3"/><ellipse cx="-2.6" cy="-8.5" rx="2.6" ry="3.3"/><ellipse cx="2.6" cy="-8.5" rx="2.6" ry="3.3"/><ellipse cx="7.5" cy="-4" rx="2.6" ry="3.3"/></g>`;
  const FEATHERS = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">` + [[-18, '#3fa3a0'], [0, '#e8892b'], [18, '#e05a7a']].map(([a, col]) =>
    `<g transform="rotate(${a})"><path d="M0 0C10 8 12 26 4 42C-4 28 -6 12 0 0Z" fill="${col}" stroke="${IO}" stroke-width="2"/><path d="M1 4Q4 22 4 40" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/></g>`).join('') + '</g>';
  const BOX_PANEL = `<path d="M38 120H162L156 186H44Z" fill="#c99a5e"${st()}/>`, BOX_TAPE = '<path d="M60 152H140" stroke="#a8783e" stroke-width="3"/><path d="M96 121V142" stroke="#e8c88a" stroke-width="7"/>';
  const BOX_FLAP_L = `<path d="M38 120L14 102L22 94L46 112Z" fill="#d8ab6c"${st(2.5)}/>`, BOX_FLAP_R = `<path d="M162 120L186 102L178 94L154 112Z" fill="#d8ab6c"${st(2.5)}/>`;
  const BOX_FRONT = BOX_PANEL + BOX_FLAP_L + BOX_FLAP_R + BOX_TAPE;
  // the box in her inBox / boxSleep poses: the box item's back rim and BOX_FRONT, scaled by k around her feet (100, 186)
  const boxK = o => (typeof o.box === 'number' && o.box > 0.3 && o.box < 2 ? o.box : 1);
  const boxTf = k => `translate(100 186) scale(${r2(k)}) translate(-100 -186)`;
  const boxBack = (R, k) => R.raw(`<g transform="${boxTf(k)}"><path d="M44 120L32 88H168L156 120Z" fill="#a8783e"${st(2.5)}/></g>`);
  const boxFront = (R, k) => R.raw(`<g transform="${boxTf(k)}">${BOX_FRONT}</g>`);
  // the same front while she sleeps in it: the flaps rise and fall with her breathing (kx-flapL / kx-flapR, at rest
  // exactly BOX_FRONT, so the pose's box still matches the box item)
  const boxFrontSleep = (R, k) => R.raw(`<g transform="${boxTf(k)}">${BOX_PANEL}<g class="kx-flapL" style="transform-origin:38px 120px">${BOX_FLAP_L}</g>` +
    `<g class="kx-flapR" style="transform-origin:162px 120px">${BOX_FLAP_R}</g>${BOX_TAPE}</g>`);
  function bowl(c, inner, fill = '') {
    return groundShadow() + `<path d="M12 60H88L80 86Q50 92 20 86Z" fill="${c}"${st()}/><ellipse cx="50" cy="60" rx="38" ry="9" fill="${inner}"${st()}/>${fill || empty(inner)}` +
      `<path d="M24 73Q50 79 76 73" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none"/><path d="M45 79l2-3 2 3 2-3" stroke="#fff" stroke-opacity=".55" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  }
  // the bare bottom of an empty bowl: a lighter floor inside the rim
  const empty = inner => `<ellipse cx="50" cy="62.5" rx="26" ry="5" fill="#fff" opacity=".22"/><ellipse cx="50" cy="62.5" rx="26" ry="5" fill="none" stroke="${inner}" stroke-width="1.5"/>`;
  const kibble = '<g fill="#7d4a1e"><circle cx="34" cy="54" r="3"/><circle cx="46" cy="49" r="3"/><circle cx="58" cy="52" r="3"/><circle cx="68" cy="56" r="3"/><circle cx="52" cy="57" r="3"/></g><g fill="#d39a58"><circle cx="40" cy="56" r="2.6"/><circle cx="62" cy="47" r="2.6"/><circle cx="54" cy="43" r="2.4"/></g>';
  function litterBox(dirty) {
    return groundShadow(46) + `<path d="M4 58H96L90 88H10Z" fill="#5c8fa3"${st()}/><ellipse cx="50" cy="58" rx="46" ry="10" fill="#e5d29f"${st()}/>` +
      '<g fill="#c9b07a"><circle cx="30" cy="57" r="1.6"/><circle cx="62" cy="55" r="1.6"/><circle cx="72" cy="60" r="1.6"/><circle cx="42" cy="61" r="1.6"/></g>' +
      `<path d="M10 74H90" stroke="#4a7688" stroke-width="3"/>` +
      (dirty ? `<g fill="#8a6239"${st(2)}><ellipse cx="38" cy="57" rx="8" ry="4"/><ellipse cx="62" cy="58" rx="7" ry="3.6"/></g><g fill="none" stroke="#7d9150" stroke-width="3.2" stroke-linecap="round"><path d="M36 44q-6-7 0-13t0-13"/><path d="M52 42q-6-7 0-13t0-13"/><path d="M68 44q-6-7 0-13t0-13"/></g>` : '');
  }
  function toyMouse(body, ear, extra = '') {
    return groundShadow(28) + `<path d="M24 78Q6 76 8 62Q10 50 22 52" fill="none" stroke="#6f6f6f" stroke-width="3" stroke-linecap="round"/><path d="M22 80Q20 56 46 54Q70 54 78 80Z" fill="${body}"${st()}/>` +
      `<circle cx="58" cy="54" r="9" fill="${ear}"${st(2.5)}/><circle cx="58" cy="54" r="4.5" fill="#e6a2a8"/><circle cx="68" cy="66" r="2.6" fill="${IO}"/><circle cx="78" cy="78" r="3" fill="#e6a2a8"${st(1.5)}/><path d="M76 74l12-4M76 78l12 1" stroke="${IO}" stroke-width="1.4"/>` + extra;
  }
  // a small fish sign (food labels), centre (x, y), size k
  const fishMark = (x, y, k, c) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${c}"><path d="M-14 0Q-4 -9 9 0Q-4 9 -14 0Z"/><path d="M8 0L16 -6V6Z"/></g>`;
  const ITEMS = {
    bowl: () => bowl('#b5452c', '#6e2618'),
    bowlEmpty: () => bowl('#b5452c', '#6e2618', empty('#6e2618') + '<g fill="#a8692f"><circle cx="40" cy="62" r="1.8"/><circle cx="58" cy="63.5" r="1.6"/></g>'),
    waterBowlEmpty: () => bowl('#3f78a8', '#2c5a80', empty('#2c5a80') + '<path d="M60 60.5q1.6 2.6 0 3.8q-1.6-1.2 0-3.8z" fill="#9fd4f2"/>'),
    bowlFull: () => bowl('#b5452c', '#6e2618', `<path d="M17 60Q24 44 50 42Q76 44 83 60Q50 68 17 60Z" fill="#a8692f"${st(2.5)}/>` + kibble),
    waterBowl: () => bowl('#3f78a8', '#2c5a80', '<ellipse cx="50" cy="61" rx="33" ry="6.5" fill="#9fd4f2"/><path d="M34 60q8-3 16 0M58 63q6-2 10 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>'),
    litter: () => litterBox(false),
    litterDirty: () => litterBox(true),
    bed: () => groundShadow(46) + `<ellipse cx="50" cy="72" rx="46" ry="18" fill="#b07a3a"${st()}/><ellipse cx="50" cy="66" rx="36" ry="11" fill="#c8574a"${st(2.5)}/><path d="M30 62q20-6 40 0" stroke="#e8897a" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      `<path d="M6 74Q50 98 94 74" fill="none"${st(5)}/><path d="M6 74Q50 98 94 74" fill="none" stroke="#c99052" stroke-width="2.5" stroke-dasharray="5 4"/>`,
    mouse: () => toyMouse('#9b9b9b', '#b9b9b9'),
    catnipMouse: () => toyMouse('#77b35c', '#9dd07f', `<path d="M36 56Q30 40 44 34Q48 48 36 56Z" fill="#3f8a3a"${st(2)}/><path d="M37 54Q40 44 44 36" stroke="#cfe8b8" stroke-width="1.4" fill="none"/>`),
    feather: () => `<path d="M8 94L56 18" stroke="#8a5a32" stroke-width="5" stroke-linecap="round"/><path d="M56 18Q78 22 76 44" fill="none" stroke="#555" stroke-width="1.6"/>` +
      `<path d="M76 44C90 54 92 74 80 92C68 76 66 58 76 44Z" fill="#3fa3a0"${st(2.5)}/><path d="M77 48Q80 70 80 90" stroke="#e8f4f2" stroke-width="1.6" fill="none"/><path d="M76 46C64 54 60 68 64 80C72 70 76 58 76 46Z" fill="#e8892b"${st(2)}/>`,
    yarn: () => groundShadow(26) + `<path d="M72 80Q86 92 97 84" fill="none" stroke="#c8423a" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="62" r="27" fill="#c8423a"${st()}/>` +
      '<g fill="none" stroke="#ec7a68" stroke-width="2.4" stroke-linecap="round"><path d="M30 48Q50 62 46 88"/><path d="M38 40Q62 58 62 86"/><path d="M26 66Q48 58 74 70"/><path d="M58 38Q66 50 76 54"/></g>',
    laserDot: () => '<g class="kx-laser" style="transform-origin:50px 50px"><circle cx="50" cy="50" r="24" fill="#ff2a2a" opacity=".18"/><circle cx="50" cy="50" r="14" fill="#ff2a2a" opacity=".4"/><circle cx="50" cy="50" r="7" fill="#ff3b2f"/><circle cx="50" cy="50" r="3" fill="#fff"/></g>',
    treat: () => `<path d="M64 56L84 42V70Z" fill="#d88f3f"${st()}/><path d="M14 56Q38 34 66 56Q38 78 14 56Z" fill="#e7a752"${st()}/><circle cx="26" cy="53" r="2.6" fill="${IO}"/><path d="M40 48q4 8 0 16M50 49q4 7 0 14" stroke="#b97a32" stroke-width="2" fill="none"/>`,
    foodBag: () => groundShadow(34) + `<path d="M22 30L28 14H72L78 30L83 90H17Z" fill="#d98b2b"${st()}/><path d="M22 30H78" stroke="${IO}" stroke-width="3"/><path d="M28 14L32 30M72 14L68 30" stroke="#b56f1f" stroke-width="2"/>` +
      `<circle cx="50" cy="60" r="18" fill="#f4e6c8"${st(2.5)}/><path d="M60 60L70 53V67Z" fill="#3f78a8"/><path d="M34 60Q46 50 61 60Q46 70 34 60Z" fill="#3f78a8"/><circle cx="40" cy="58" r="1.6" fill="#fff"/>`,
    jug: () => groundShadow(26) + `<path d="M70 40Q92 46 70 74" fill="none"${st(8)}/><path d="M70 40Q92 46 70 74" fill="none" stroke="#e9eef2" stroke-width="4"/>` +
      `<path d="M32 26L16 20L28 36Q24 62 30 88H70Q76 62 70 26Z" fill="#e9eef2"${st()}/><path d="M28 44H71M27 70H72" stroke="#3f78a8" stroke-width="5"/><ellipse cx="51" cy="26" rx="19" ry="4" fill="#9fd4f2"${st(2.5)}/>`,
    brush: () => `<rect x="6" y="44" width="46" height="13" rx="6.5" fill="#a8692f"${st()}/><rect x="46" y="32" width="48" height="28" rx="9" fill="#8a5426"${st()}/>` +
      `<path d="M52 60v14M58 60v16M64 60v14M70 60v16M76 60v14M82 60v16M88 60v14" stroke="#efe2c4" stroke-width="2.6" stroke-linecap="round"/><path d="M52 60v14M64 60v14M76 60v14M88 60v14" stroke="${IO}" stroke-width=".8" opacity=".4"/>`,
    scoop: () => `<path d="M12 90L44 58" stroke="${IO}" stroke-width="13" stroke-linecap="round"/><path d="M12 90L44 58" stroke="#3f8f7a" stroke-width="8" stroke-linecap="round"/>` +
      `<path d="M38 56L62 24Q70 16 80 22L90 32Q96 42 86 48L52 70Z" fill="#4fae94"${st()}/><path d="M60 36L78 48M56 44L72 56M68 28L84 40" stroke="#2c6e5c" stroke-width="3.4" stroke-linecap="round"/>`,
    pouch: () => groundShadow(30) + `<path d="M26 22H74L78 86Q50 91 22 86Z" fill="#8fb6cf"${st()}/><path d="M26 22L27 12H73L74 22Z" fill="#6f98b4"${st()}/><path d="M30 12v10M38 12v10M46 12v10M54 12v10M62 12v10M70 12v10" stroke="#4f7894" stroke-width="1.6"/>` +
      `<rect x="32" y="42" width="36" height="28" rx="6" fill="#f4e6c8"${st(2.5)}/>${fishMark(48, 56, 0.9, '#c8574a')}<path d="M34 30q16-6 32 0" stroke="#fff" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    chicken: () => groundShadow(40) + `<ellipse cx="50" cy="80" rx="42" ry="10" fill="#f4f1ea"${st()}/><ellipse cx="50" cy="79" rx="30" ry="6" fill="none" stroke="#d9d2c4" stroke-width="2"/>` +
      `<path d="M58 60L76 46" stroke="${IO}" stroke-width="10" stroke-linecap="round"/><path d="M58 60L76 46" stroke="#f6efe0" stroke-width="5.5" stroke-linecap="round"/><g fill="#f6efe0"${st(2.5)}><circle cx="76" cy="40" r="5.5"/><circle cx="83" cy="47" r="5.5"/></g>` +
      `<path d="M24 74Q14 54 36 44Q58 36 64 56Q68 72 46 77Q32 80 24 74Z" fill="#cf8a45"${st()}/><path d="M32 54q8-8 18-6" stroke="#e8b07a" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
    tuna: () => groundShadow(36) + `<path d="M16 50V82Q50 92 84 82V50" fill="#c5d0d8"${st()}/><path d="M16 60Q50 70 84 60V74Q50 84 16 74Z" fill="#3f78a8"/>${fishMark(50, 70, 1, '#fff')}` +
      `<ellipse cx="50" cy="50" rx="34" ry="9" fill="#dfe6eb"${st()}/><ellipse cx="50" cy="50" rx="27" ry="6" fill="#e6a08f"/><path d="M36 49q6-3 12 0M54 51q6-3 12 0" stroke="#c9786a" stroke-width="2" fill="none" stroke-linecap="round"/>`,
    vacuum: () => groundShadow(40) + `<path d="M46 34L56 6" stroke="${IO}" stroke-width="7" stroke-linecap="round"/><path d="M46 34L56 6" stroke="#9aa4aa" stroke-width="3.5" stroke-linecap="round"/><rect x="50" y="2" width="16" height="8" rx="4" fill="#3a3f44"${st(2)}/>` +
      `<path d="M30 64Q12 60 14 80" fill="none" stroke="${IO}" stroke-width="7" stroke-linecap="round"/><path d="M30 64Q12 60 14 80" fill="none" stroke="#6f7a80" stroke-width="3.5" stroke-linecap="round"/>` +
      `<rect x="30" y="30" width="32" height="50" rx="12" fill="#c8423a"${st()}/><rect x="36" y="40" width="20" height="22" rx="6" fill="#9aa4aa"${st(2)}/>` +
      `<path d="M10 80H78Q86 80 86 88H10Z" fill="#3a3f44"${st()}/><circle cx="22" cy="89" r="4" fill="#6f7a80"${st(2)}/><circle cx="74" cy="89" r="4" fill="#6f7a80"${st(2)}/>`,
    seedPacket: () => `<path d="M24 14H76V86H24Z" fill="#f4e6c8"${st()}/><path d="M24 14H76V26H24Z" fill="#d9b24a"${st(2.5)}/><path d="M28 14l4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4" fill="none"${st(2)}/>` +
      `<rect x="32" y="34" width="36" height="34" rx="4" fill="#bfe0f0"${st(2)}/><path d="M50 66V48" stroke="#4c8c38" stroke-width="3"/><path d="M50 52Q38 44 40 38Q50 40 50 52ZM50 50Q62 40 62 34Q52 36 50 50Z" fill="#6fb04a"${st(1.6)}/><path d="M34 76h32" stroke="#a8743f" stroke-width="3" stroke-linecap="round"/>`,
    wateringCan: () => groundShadow(34) + `<path d="M64 52L92 30" stroke="${IO}" stroke-width="9" stroke-linecap="round"/><path d="M64 52L92 30" stroke="#4f9a6a" stroke-width="5" stroke-linecap="round"/><ellipse cx="93" cy="29" rx="5" ry="7" transform="rotate(-38 93 29)" fill="#3f7a54"${st(2)}/>` +
      `<path d="M30 40Q22 22 46 22Q66 22 60 40" fill="none"${st(7)}/><path d="M30 40Q22 22 46 22Q66 22 60 40" fill="none" stroke="#4f9a6a" stroke-width="3"/><path d="M20 40H68L64 88H24Z" fill="#5fae7a"${st()}/><path d="M24 54H64" stroke="#3f7a54" stroke-width="3"/>`,
    trowel: () => `<path d="M20 86L46 60" stroke="${IO}" stroke-width="12" stroke-linecap="round"/><path d="M20 86L46 60" stroke="#a8692f" stroke-width="7" stroke-linecap="round"/><path d="M44 62L50 56" stroke="${IO}" stroke-width="4"/>` +
      `<path d="M48 58Q50 34 76 18Q86 14 84 26Q70 52 48 58Z" fill="#b9c4c9"${st()}/><path d="M56 48Q66 34 78 24" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`,
    pouchPack: () => groundShadow(40) + [[-22, 4], [22, 4], [0, 0]].map(([dx, dy]) => `<g transform="translate(${50 + dx} ${dy}) scale(.72) translate(-50 0)">${quiet(ITEMS.pouch)}</g>`).join('') + `<rect x="12" y="62" width="76" height="22" rx="3" fill="#e9d6b0"${st(2.5)}/><path d="M24 73H76" stroke="#c8574a" stroke-width="4" stroke-linecap="round"/>`,
    chickenPack: () => groundShadow(40) + `<path d="M8 58H92L86 86H14Z" fill="#f4f6f8"${st()}/><g transform="translate(14 8) scale(.72)">${quiet(ITEMS.chicken).replace(/<ellipse cx="50" cy="80"[^>]*\/><ellipse[^>]*\/>/, '')}</g><path d="M8 58Q50 44 92 58" fill="#cfe6f2" fill-opacity=".45"${st(2)}/><path d="M20 54Q34 48 46 50" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/><rect x="58" y="70" width="24" height="10" rx="2" fill="#c8574a"/>`,
    tunaPack: () => groundShadow(40) + [[-20, 10, 0.62], [20, 10, 0.62], [0, -18, 0.62]].map(([dx, dy, k]) => `<g transform="translate(${50 + dx} ${50 + dy}) scale(${k}) translate(-50 -50)">${quiet(ITEMS.tuna)}</g>`).join(''),
    treatBag: () => groundShadow(28) + `<path d="M28 30L32 16H68L72 30L76 90H24Z" fill="#7a5ab0"${st()}/><path d="M28 30H72" stroke="${IO}" stroke-width="3"/><path d="M32 16L36 30M68 16L64 30" stroke="#5a3a8a" stroke-width="2"/><g transform="translate(16 26) scale(.68)">${quiet(ITEMS.treat)}</g><g fill="#f4e6c8"><circle cx="38" cy="78" r="2"/><circle cx="62" cy="80" r="2"/><circle cx="50" cy="76" r="2"/></g>`,
    ballBell: () => groundShadow(22) + `<circle cx="50" cy="66" r="22" fill="#e85a4a"${st()}/><path d="M28 66Q50 56 72 66M50 44Q40 66 50 88" stroke="#ffd04a" stroke-width="4" fill="none"/><g fill="#7a1e14"><circle cx="40" cy="58" r="3.4"/><circle cx="60" cy="58" r="3.4"/><circle cx="50" cy="74" r="3.4"/></g><circle cx="50" cy="66" r="5" fill="#e6b040"${st(1.6)}/><path d="M38 52q4-4 10-4" stroke="#fff" stroke-width="2.4" fill="none" opacity=".7" stroke-linecap="round"/>`,
    box: () => groundShadow(46) + `<path d="M22 50L16 34H84L78 50Z" fill="#a8783e"${st(2.5)}/>` + `<g transform="translate(50 50) scale(.5) translate(-100 -120)">${BOX_FRONT}</g>`,
    tunnel: () => groundShadow(46) + `<path d="M24 50Q50 42 80 50L84 82Q50 90 20 82Z" fill="#3f9a8a"${st()}/><path d="M36 46Q34 66 34 86M50 44Q50 66 50 88M64 46Q66 66 66 86" stroke="#2c7a6c" stroke-width="2.4" fill="none"/>` +
      `<ellipse cx="20" cy="66" rx="12" ry="18" fill="#3f9a8a"${st()}/><ellipse cx="20" cy="66" rx="8" ry="13" fill="#163a34"/><ellipse cx="82" cy="66" rx="6" ry="16" fill="#2c7a6c"${st(2.5)}/>`,
    // she is in it: two eyes that blink in the dark mouth, or the tip of her tail out of the far end
    tunnelEyes: () => ITEMS.tunnel() + '<g class="kx-eyes" style="transform-origin:20px 63px"><g fill="#c8d24a"><ellipse cx="16.4" cy="63" rx="3" ry="3.4"/><ellipse cx="23.6" cy="63" rx="3" ry="3.4"/></g><g fill="#0e0b09"><ellipse cx="16.5" cy="63" rx="1.3" ry="2.6"/><ellipse cx="23.5" cy="63" rx="1.3" ry="2.6"/></g><g fill="#fff"><circle cx="17.3" cy="61.7" r=".8"/><circle cx="24.3" cy="61.7" r=".8"/></g></g>',
    tunnelTail: () => {
      const d = 'M76 68C87 73 91 67 90 59C89 52 90 47 94 47', id = nid();   // cut off in the middle of the dark hole
      return ITEMS.tunnel() + `<ellipse cx="82" cy="66" rx="4" ry="12.5" fill="#163a34"/><clipPath id="${id}"><path d="M81.5 0H140V110H81.5Z"/></clipPath><g clip-path="url(#${id})">` + '<g class="kx-tail" style="transform-origin:82px 69px"><g fill="none" stroke-linecap="round" stroke-linejoin="round">' +
        [[C.ol, 9.6], [C.edge, 7.8], [C.fur, 6.6]].map(([c, w]) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`).join('') + `<path d="${d}" stroke="${C.patch}" stroke-width="4" stroke-dasharray="5 99" stroke-dashoffset="-19"/></g></g></g>`;
    },
    scratcher: () => groundShadow(36) + `<rect x="16" y="80" width="68" height="10" rx="3" fill="#c49a62"${st()}/><rect x="40" y="18" width="20" height="64" fill="#d9c08a"${st()}/>` +
      `<path d="${Array.from({ length: 15 }, (_, i) => `M40 ${22 + i * 4}H60`).join('')}" stroke="#b39a62" stroke-width="1.6"/><rect x="34" y="12" width="32" height="9" rx="3" fill="#c49a62"${st(2.5)}/><path d="M64 21Q72 30 70 42" fill="none" stroke="${IO}" stroke-width="1.4"/><circle cx="70" cy="46" r="5" fill="#e85a4a"${st(1.6)}/>`,
    catTree: () => groundShadow(40) + `<rect x="14" y="84" width="72" height="8" rx="3" fill="#c49a62"${st()}/>` +
      '<g fill="#d9c08a" stroke="#2e2118" stroke-width="2.5"><rect x="44" y="14" width="10" height="72"/><rect x="62" y="42" width="8" height="44"/></g>' +
      `<g fill="#8fae94"${st(2.5)}><rect x="14" y="58" width="36" height="7" rx="3"/><rect x="54" y="36" width="34" height="7" rx="3"/><rect x="28" y="8" width="38" height="7" rx="3"/></g>` +
      `<path d="M18 58V44Q18 34 30 34Q42 34 42 44V58Z" fill="#c49a62"${st(2.5)}/><ellipse cx="30" cy="48" rx="6" ry="7" fill="#3a2a1a"/><path d="M74 43Q80 52 78 60" fill="none" stroke="${IO}" stroke-width="1.3"/><circle cx="78" cy="63" r="3.6" fill="#ffd04a"${st(1.2)}/>`,
    sillCushion: () => `<rect x="4" y="70" width="92" height="16" rx="8" fill="#cf6a55"${st()}/><path d="M10 76H90" stroke="#f3e6d2" stroke-width="3" stroke-dasharray="6 6"/><path d="M12 74Q30 70 40 72" stroke="#fff" stroke-width="2" fill="none" opacity=".5" stroke-linecap="round"/>`,
    bedDeluxe: () => groundShadow(46) + `<ellipse cx="50" cy="70" rx="46" ry="20" fill="#5f8fb4"${st()}/><ellipse cx="50" cy="64" rx="34" ry="11" fill="#f4e6c8"${st(2.5)}/><path d="M4 70Q6 52 20 52Q50 46 80 52Q94 52 96 70" fill="none" stroke="#7fa8c8" stroke-width="7"/>` +
      `<path d="M4 70Q6 52 20 52Q50 46 80 52Q94 52 96 70" fill="none"${st(2)}/><ellipse cx="66" cy="60" rx="12" ry="5" fill="#e8a8b0"${st(1.8)}/><path d="M24 62q12-4 22-2" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".7"/>`,
    rugRound: () => `<ellipse cx="50" cy="70" rx="47" ry="18" fill="#b5452c"${st(2.5)}/><g fill="none"><ellipse cx="50" cy="70" rx="38" ry="14" stroke="#e6b040" stroke-width="3"/><ellipse cx="50" cy="70" rx="27" ry="10" stroke="#f3e6d2" stroke-width="3"/><ellipse cx="50" cy="70" rx="16" ry="6" stroke="#5f8fb4" stroke-width="3"/></g>`,
    // lit: a soft halo of two ellipses round the shade
    lampOn: () => {
      const id = nid();
      return `<defs><radialGradient id="${id}"><stop offset=".25" stop-color="#ffe2a0" stop-opacity=".62"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs>` + groundShadow(18) + `<ellipse cx="50" cy="26" rx="49" ry="26" fill="url(#${id})"/><ellipse cx="50" cy="25" rx="34" ry="19" fill="url(#${id})"/>` +
        `<ellipse cx="50" cy="88" rx="16" ry="4" fill="#5a3a20"${st(2)}/><path d="M50 86V24" stroke="#5a3a20" stroke-width="4"/><path d="M34 6H66L74 28H26Z" fill="#ffe9a8"${st(2.5)}/><path d="M42 9H58L62 24H38Z" fill="#fffbe6"/><path d="M27 25H73" stroke="#e8b24a" stroke-width="2.4"/><circle cx="56" cy="40" r="2" fill="#5a3a20"/><path d="M56 40V30" stroke="#5a3a20" stroke-width="1.4"/>`;
    },
    lamp: () => groundShadow(18) + `<ellipse cx="50" cy="88" rx="16" ry="4" fill="#5a3a20"${st(2)}/><path d="M50 86V24" stroke="#5a3a20" stroke-width="4"/><path d="M34 6H66L74 28H26Z" fill="#f6c766"${st(2.5)}/><path d="M27 25H73" stroke="#c4902e" stroke-width="2.4"/><circle cx="56" cy="40" r="2" fill="#5a3a20"/><path d="M56 40V30" stroke="#5a3a20" stroke-width="1.4"/>`,
    birdFeeder: () => groundShadow(20) + `<path d="M50 90V40" stroke="#6b4a2e" stroke-width="5"/><path d="M24 26L50 6L76 26Z" fill="#a8513a"${st(2.5)}/><rect x="30" y="26" width="40" height="20" fill="#e9d6b0"${st(2.5)}/><rect x="24" y="44" width="52" height="6" rx="2" fill="#8a5a32"${st(2)}/><g fill="#d9b24a"><circle cx="40" cy="42" r="1.8"/><circle cx="50" cy="43" r="1.8"/><circle cx="58" cy="41" r="1.8"/></g>`,
    catFlap: () => `<rect x="18" y="20" width="64" height="66" rx="12" fill="#5e3a1f"${st()}/><rect x="26" y="28" width="48" height="50" rx="8" fill="#c9a87a"${st(2)}/><path d="M28 34H72" stroke="#5e3a1f" stroke-width="3"/><path d="M36 50q14-6 28 0" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>${PAWMARK(50, 64, 0.8, '#7a5530')}`,
    fishingRod: () => `<path d="M8 94L70 10" stroke="${IO}" stroke-width="6" stroke-linecap="round"/><path d="M8 94L70 10" stroke="#a8692f" stroke-width="3" stroke-linecap="round"/><path d="M14 86l8-11" stroke="#3a3f44" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M70 10Q92 24 86 58" fill="none" stroke="#555" stroke-width="1.4"/>${FEATHERS(86, 58, 0.7)}`,
    featherWand: () => `<path d="M10 94L60 14" stroke="${IO}" stroke-width="6" stroke-linecap="round"/><path d="M10 94L60 14" stroke="#c8574a" stroke-width="3" stroke-linecap="round"/><path d="M60 14Q96 10 88 60" fill="none" stroke="#555" stroke-width="1.4"/>${FEATHERS(88, 60, 0.8)}`,
    featherBunch: () => FEATHERS(50, 20, 1.3),
    // the enamel mug (smaltovaný plecháček): cream white, blue rim, handle and base line, a small chip by the rim
    mug: () => groundShadow(30) + `<path d="M64 38Q88 36 88 56Q88 76 64 76" fill="none"${st(11)}/><path d="M64 38Q88 36 88 56Q88 76 64 76" fill="none" stroke="#2f5fa8" stroke-width="6"/>` +
      `<path d="M14 26H68L66 86Q41 93 16 86Z" fill="#f4efe2"${st()}/><path d="M16.5 80Q41 87 65.5 80" stroke="#2f5fa8" stroke-width="4" fill="none"/>` +
      `<path d="M24 36V74" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85"/><path d="M58 34V78" stroke="#ddd3bd" stroke-width="5" stroke-linecap="round" opacity=".7"/>` +
      `<ellipse cx="41" cy="26" rx="27" ry="7" fill="#2f5fa8"${st()}/><ellipse cx="41" cy="27" rx="21.5" ry="4.2" fill="#e9e1cf"/>` +
      `<path d="M50 33.5l3 1.5 2.5 -1 1 3.5 -2.5 3 -3.5 -.5 -1.5 -3z" fill="#2b2b33" stroke="#7a8a9a" stroke-width="1"/>`,
    // a small friendly cricket (cvrček) she caught: big eye, a smile, the long jumping leg
    cricket: () => groundShadow(30) + `<path d="M58 64L74 40L90 84" fill="none"${st(8)}/><path d="M58 64L74 40L90 84" fill="none" stroke="#6f9a34" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>` +
      `<path d="M28 74L22 88M40 76L38 89M52 76L56 89" fill="none"${st(5)}/><path d="M28 74L22 88M40 76L38 89M52 76L56 89" stroke="#8a6a3a" stroke-width="2.4" stroke-linecap="round"/>` +
      `<ellipse cx="50" cy="66" rx="27" ry="13" fill="#86b84a"${st(2.5)}/><path d="M34 70Q50 78 72 70" stroke="#c9dc8a" stroke-width="2.6" fill="none" stroke-linecap="round"/>` +
      `<path d="M30 58Q52 46 80 62Q56 68 30 58Z" fill="#8a7a3a"${st(2)}/><path d="M40 57Q56 54 70 60" stroke="#b8a45a" stroke-width="1.6" fill="none"/>` +
      `<path d="M18 52Q8 30 28 16M22 51Q22 30 44 22" fill="none" stroke="${IO}" stroke-width="1.8" stroke-linecap="round"/>` +
      `<circle cx="24" cy="63" r="13" fill="#97c95a"${st(2.5)}/><circle cx="20" cy="59" r="5.4" fill="#fff"${st(1.4)}/><circle cx="19" cy="59.5" r="3" fill="${IO}"/><circle cx="17.8" cy="58" r="1.1" fill="#fff"/>` +
      `<ellipse cx="25" cy="69" rx="3" ry="1.8" fill="#e8908a" opacity=".7"/><path d="M13 68Q16 72 20 70" fill="none" stroke="${IO}" stroke-width="1.6" stroke-linecap="round"/>`,
    // a small round songbird (sýkorka koňadra) for the dreams: yellow belly with the black stripe, white cheek, black cap
    bird: () => groundShadow(24) + `<path d="M46 80L44 90M56 80L58 90" stroke="#8a6a5a" stroke-width="2.4" stroke-linecap="round"/><path d="M70 56L94 46L93 62Z" fill="#6f8fb0"${st(2)}/>` +
      `<ellipse cx="52" cy="60" rx="27" ry="23" fill="#f2cf45"${st(2.5)}/><path d="M44 40Q72 34 80 56Q68 72 48 62Z" fill="#8aa04e"${st(2)}/><path d="M52 52Q68 50 76 60Q62 68 52 60Z" fill="#6f8fb0"${st(1.8)}/><path d="M56 56Q64 55 70 59" stroke="#fff" stroke-width="2" fill="none"/>` +
      `<path d="M31 52Q37 50 41 55L46 79Q42 83 39 78Z" fill="#22201e"/><circle cx="33" cy="40" r="16" fill="#fff"${st(2.5)}/><path d="M17 41Q18 23 35 23Q50 25 49 40Q41 34 33 38Q25 42 17 41Z" fill="#22201e"/>` +
      `<path d="M47 44Q42 54 30 54" fill="none" stroke="#22201e" stroke-width="3"/><circle cx="27" cy="37" r="2.6" fill="${IO}"/><circle cx="26" cy="36" r=".9" fill="#fff"/><path d="M18 40L9 43L18 46Z" fill="#3a3330"${st(1.2)}/>`,
    // the autumn leaf pile on the lawn and the same pile bursting (leaves flying up and falling, once: kx-burst ~1.3 s)
    leafPile: () => leafHeap(50, 90, 1, 11),
    leafBurst: () => {
      let sd = 4711;
      const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
      let s = Array.from({ length: 9 }, (_, i) => leafShape(22 + i * 7 + rnd() * 4, 88 - rnd() * 4, 0.85, rnd() * 180, LEAF_COL[i % LEAF_COL.length])).join('');
      s += '<g class="kx-burst">' + Array.from({ length: 22 }, (_, i) => {
        const a = (-160 + i / 21 * 140) * Math.PI / 180, r = 22 + rnd() * 30, x = 50 + Math.cos(a) * r * 0.85, y = 80 + Math.sin(a) * r * 1.3;
        return leafShape(x, y, 0.9 + rnd() * 0.4, rnd() * 180, LEAF_COL[(i * 5) % LEAF_COL.length]).replace(/^/, `<g style="--bx:${r1(50 - x)}px;--by:${r1(84 - y)}px;--br:${Math.round(rnd() * 240 - 120)}deg;animation-delay:${r2(rnd() * 0.12)}s">`) + '</g>';
      }).join('') + '</g>';
      return s;
    },
    pill: () => `<g transform="rotate(-30 50 55)"><path d="M50 45H30A10 10 0 0 0 30 65H50Z" fill="#fff"/><path d="M50 45H70A10 10 0 0 1 70 65H50Z" fill="#e0727a"/><rect x="20" y="45" width="60" height="20" rx="10" fill="none"${st()}/><path d="M50 45V65" stroke="${IO}" stroke-width="2"/><path d="M28 50H44" stroke="#fff" stroke-opacity=".8" stroke-width="2.4" stroke-linecap="round"/></g>`,
  };
  function item(name) {
    const f = ITEMS[name];
    return f ? `<svg class="kx-item" viewBox="0 0 100 100" aria-hidden="true">${f()}</svg>` : '';
  }
  // the same item while a finger carries it: no ground shadow, slightly tilted and bigger
  function itemHeld(name) {
    const f = ITEMS[name];
    if (!f) return '';
    held = true;
    try { return `<svg class="kx-item kx-held" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-10 50 55) translate(50 55) scale(1.08) translate(-50 -55)">${f()}</g></svg>`; } finally { held = false; }
  }

  /* ---------- UI icons (viewBox 0 0 24 24, line style in currentColor, so they follow the theme's ink) ---------- */
  const DOT = (x, y, r = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
  const PAW = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="currentColor" stroke="none"><ellipse cx="0" cy="3" rx="4.6" ry="3.8"/><ellipse cx="-6.4" cy="-2.4" rx="2" ry="2.5"/><ellipse cx="-2.6" cy="-6.4" rx="2" ry="2.6"/><ellipse cx="2.6" cy="-6.4" rx="2" ry="2.6"/><ellipse cx="6.4" cy="-2.4" rx="2" ry="2.5"/></g>`;
  const ICONS = {
    food: `<path d="M3 12h18l-1.5 6.4a2 2 0 0 1-2 1.6h-11a2 2 0 0 1-2-1.6z"/><path d="M6.5 12c.5-2.6 2.8-4 5.5-4s5 1.4 5.5 4"/>${DOT(10, 10)}${DOT(13.6, 9.8)}`,
    water: '<path d="M12 3.5c3.8 4.6 6 7.8 6 10.7a6 6 0 0 1-12 0c0-2.9 2.2-6.1 6-10.7z"/><path d="M9.2 14.5a3 3 0 0 0 2.3 2.8"/>',
    litter: '<path d="M2.5 11h19l-1.8 7.2a1.5 1.5 0 0 1-1.5 1.1H5.8a1.5 1.5 0 0 1-1.5-1.1z"/><path d="M5 11c1.5-2 3-2 4.5 0s3 2 4.5 0 3-2 4.5 0"/>',
    coat: '<rect x="3" y="5.5" width="18" height="5" rx="1.5"/><path d="M5.5 10.5v8M9 10.5v8M12.5 10.5v8M16 10.5v8M19.5 10.5v6"/>',
    love: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    fun: '<circle cx="11" cy="11.5" r="7.5"/><path d="M4.6 8.6c3.6.2 7 3 8.4 10.2M8 4.8c3 1.6 5.4 5 6 11M3.7 13.5c3-1.8 7.5-2 11.6 0"/><path d="M17 16.8c1.6 1.6 3.2 2 4.5 1.4"/>',
    energy: '<path d="M13.5 2.5 5.5 13.5h6l-1 8 8-11h-6z"/>',
    weight: '<path d="M9 8.5a3 3 0 1 1 6 0"/><path d="M6.5 9h11l2.5 11h-16z"/><path d="M10 15.5h4"/>',
    bond: PAW(12, 12.5, 1),
    pamlsky: `<path d="M2.5 12c3.5-4.5 9.5-5 13.5 0-4 5-10 4.5-13.5 0z"/><path d="M16 12l5-3.5v7z"/>${DOT(6.8, 11.2, 1.1)}`,
    vet: '<rect x="3" y="3" width="18" height="18" rx="4.5"/><path d="M12 7.5v9M7.5 12h9" stroke-width="2.8"/>',
    diary: `<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H18v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H18v-3"/>${PAW(11.5, 10.5, 0.55)}`,
    call: '<path d="M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-9l-5 3.5v-3.5H4A1.5 1.5 0 0 1 2.5 15V6A1.5 1.5 0 0 1 4 4.5z"/><path d="M6.5 10.5c1.2-1.6 2.4-1.6 3.6 0s2.4 1.6 3.6 0 2.4-1.6 3.6 0"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    laser: `<path d="M4 20l8.5-8.5" stroke-width="4"/><path d="M14.5 9.5l2.5-2.5" stroke-dasharray="1.5 2"/>${DOT(19.5, 4.5, 2.4)}`,
    tilt: '<rect x="7.5" y="3" width="9" height="16" rx="2" transform="rotate(20 12 11)"/><path d="M3 17c.8 2 2.4 3.4 4.6 4M21 8c-.6-2-2-3.5-4-4.3"/>',
    door: `<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3.5 21h17"/>${DOT(15, 12.5)}`,
    bed: '<path d="M2.5 12.5c0 4.2 4.3 7 9.5 7s9.5-2.8 9.5-7"/><ellipse cx="12" cy="11.5" rx="7" ry="3"/>',
    window: '<rect x="4" y="3.5" width="16" height="17" rx="1.5"/><path d="M12 3.5v17M4 12h16"/>',
    scoop: '<path d="M3.5 20.5l6-6"/><path d="M8.5 12 15 5.5a2.5 2.5 0 0 1 3.5 0l0 0a2.5 2.5 0 0 1 0 3.5L12 15.5z"/><path d="M13 9l2 2M15.4 7.4l1.2 1.2"/>',
    brush: '<rect x="2.5" y="10" width="7" height="3" rx="1.5"/><rect x="9.5" y="6.5" width="12" height="6.5" rx="2"/><path d="M11.5 13v4M14 13v5M16.5 13v4M19 13v5"/>',
  };
  function icon(name) {
    const s = ICONS[name];
    return s ? `<svg class="kx-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s}</svg>` : '';
  }

  /* ---------- effects above her head (viewBox 0 0 40 40; the class kx-fx-float makes one rise and fade) ---------- */
  const FX = {
    heart: () => `<path d="M20 34S5 25 5 14.5A7.5 7.5 0 0 1 20 10.5 7.5 7.5 0 0 1 35 14.5C35 25 20 34 20 34Z" fill="#e0566a"${st(2.5)}/><path d="M10.5 14a4 4 0 0 1 4.2-3.2" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>`,
    zzz: () => outlined('M6 26h8l-8 9h8M17 14h10l-10 11h10M27 3h8l-8 8h8', 2.4),
    bang: () => `<path d="${poly(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 2 * Math.PI - Math.PI / 2, r = i % 2 ? 11 : 18; return [20 + Math.cos(a) * r, 20 + Math.sin(a) * r]; }))}" fill="#ffd04a"${st(2.5)}/><path d="M20 11.5v10" stroke="${IO}" stroke-width="4.5" stroke-linecap="round"/><circle cx="20" cy="28" r="2.6" fill="${IO}"/>`,
    note: () => outlined('M15 29V10l15-4v17', 2.6) + `<g fill="${C.ol}"${st(2.2)}><ellipse cx="11.5" cy="29.5" rx="4.6" ry="3.6" transform="rotate(-20 11.5 29.5)"/><ellipse cx="26.5" cy="23.5" rx="4.6" ry="3.6" transform="rotate(-20 26.5 23.5)"/></g>`,
    // the watering can on her: a splash with drops flying up
    splash: () => `<path d="M3 34Q8 25 13 29Q12 17 17 11Q22 17 21 27Q25 19 29 15Q33 22 28 30Q33 27 37 34Q30 39 20 38Q10 39 3 34Z" fill="#8fcdf0"${st(2.2)}/>` +
      `<path d="M10 33Q20 29 31 33" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/><path d="M17 15Q18 21 18 25" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/>` +
      [[6, 14, 1], [33, 6, 1.1], [24, 2, 0.8], [38, 20, 0.8], [2, 24, 0.7]].map(([x, y, k]) => `<path d="M${x} ${y}q${r1(2.6 * k)} ${r1(4.4 * k)} 0 ${r1(6.4 * k)}q${r1(-2.6 * k)} ${r1(-2 * k)} 0 ${r1(-6.4 * k)}z" fill="#8fcdf0"${st(1.4)}/>`).join(''),
    // chattering teeth: three short curved strokes fanning out from the mouth (at its left edge)
    chat: () => outlined('M9 13Q16 11 20 5M12 20Q21 21 29 17M9 27Q16 30 19 36', 2.8),
    // a sneeze: a small white cloud with two droplets
    puff: () => `<path d="M9 30A6 6 0 0 1 8 18.5A7.5 7.5 0 0 1 20 11A7 7 0 0 1 32.5 16A6.5 6.5 0 0 1 31 30Z" fill="#fff"${st(2.2)}/><path d="M13 22q3-3 6-1" stroke="#c9d7e0" stroke-width="1.8" fill="none" stroke-linecap="round"/>` +
      [[8, 33, 1], [17, 35, 0.8]].map(([x, y, k]) => `<path d="M${x} ${y}q${r1(2.2 * k)} ${r1(3.6 * k)} 0 ${r1(5.2 * k)}q${r1(-2.2 * k)} ${r1(-1.6 * k)} 0 ${r1(-5.2 * k)}z" fill="#a9d8f2"${st(1.2)}/>`).join(''),
    // a tap on the pond: two rings, one after the other
    ripple: () => '<g fill="none" stroke-linecap="round">' + ['', ' kx-ringB'].map(c => `<g class="kx-ring${c}" style="transform-origin:20px 22px"><ellipse cx="20" cy="22" rx="${c ? 9 : 17}" ry="${c ? 4.4 : 8.4}" stroke="#4a86a8" stroke-width="3.4"/><ellipse cx="20" cy="22" rx="${c ? 9 : 17}" ry="${c ? 4.4 : 8.4}" stroke="#f2fbff" stroke-width="1.8"/></g>`).join('') + '</g>',
    // a curl of sisal torn off the post
    fibre: () => ['#5a3a20', '#ecd9a6'].map((c, i) => `<path d="M8 25C10 13 20 12 20 20C20 28 30 28 32 15" fill="none" stroke="${c}" stroke-width="${i ? 3 : 5.6}" stroke-linecap="round"/>`).join(''),
    sparkle: () => `<path d="M17 3Q19 15 31 17Q19 19 17 31Q15 19 3 17Q15 15 17 3Z" fill="#ffe27a"${st(2)}/><path d="M31 26Q32 31 37 32Q32 33 31 38Q30 33 25 32Q30 31 31 26Z" fill="#ffe27a"${st(1.6)}/>`,
  };
  function fx(name) {
    const f = FX[name];
    return f ? `<svg class="kx-fx" viewBox="0 0 40 40" aria-hidden="true">${f()}</svg>` : '';
  }

  /* ---------- dreams: a thought bubble above her head (viewBox 0 0 120 100; the two small circles at the bottom left lead
     down to her head, so put about (8, 98) of it just above and right of headPoint) ---------- */
  const BUB = [[64, 42, 30], [38, 46, 19], [90, 46, 20], [50, 26, 18], [78, 24, 20], [60, 62, 20], [84, 64, 15], [38, 62, 13]];
  const DREAMS = ['bird', 'cat', 'toy', 'walk', 'food', 'mouse'];
  // the walk: a path up a green hill to a round tree, a butterfly (100 × 100 like an item)
  const walkPic = () => `<path d="M2 92Q50 50 98 92Z" fill="#86bd5c"${st(2.5)}/><path d="M24 92Q40 80 50 82Q62 84 64 72Q66 66 70 64" fill="none" stroke="#e3c98f" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M74 70V48" stroke="#6b4a2e" stroke-width="5" stroke-linecap="round"/><g fill="#4c8c38"${st(2)}><circle cx="74" cy="40" r="14"/></g><circle cx="69" cy="35" r="4" fill="#6fb04a"/>` +
    `<g transform="translate(30 38) rotate(-12)"><path d="M0 0Q-12 -14 -14 -2Q-12 6 0 0Q-8 10 -2 12Q2 10 0 0ZM0 0Q12 -14 14 -2Q12 6 0 0Q8 10 2 12Q-2 10 0 0Z" fill="#f08a2a"${st(1.6)}/><circle cx="-8" cy="-4" r="1.6" fill="#fff"/><circle cx="8" cy="-4" r="1.6" fill="#fff"/><path d="M0 -4V8M0 -4l-3 -6M0 -4l3 -6" stroke="${IO}" stroke-width="1.6" stroke-linecap="round" fill="none"/></g>`;
  // a neighbour's head (or Koxa's), centred on (0, 0)
  function dreamHead(id) {
    const draw = () => { const R = Rig({ mood: 'calm' }); head(R, 0, 0, 1, 0, expr({ mood: 'calm' })); return `<defs>${R.defs.join('')}</defs><g>${R.ol.join('')}</g><g>${R.fi.join('')}</g>`; };
    return id === 'koxa' ? draw() : withCoat(NEIGHBOURS[id] || NEIGHBOURS.mourek, draw);
  }
  // dream(kind, opts): kind 'bird' | 'cat' (opts.id = a neighbour id, or 'koxa') | 'toy' (opts.id = an item name, yarn
  // by default) | 'walk' | 'food' (a full bowl; opts.id 'fish' = a goldfish) | 'mouse'; anything else = 'bird'
  function dream(kind, o) {
    o = o || {};
    if (!DREAMS.includes(kind)) kind = 'bird';
    // an item-like drawing (100 × 100) scaled by k, its point (50, cy) in the middle of the cloud
    const pic = (fn, k, cy) => `<g transform="translate(64 44) scale(${k}) translate(-50 ${-cy})">${quiet(fn)}</g>`;
    const TOYK = { ballBell: [1.15, 66], mouse: [0.95, 68], catnipMouse: [0.95, 66], yarn: [1, 62], featherBunch: [0.85, 48], treat: [1, 56], laserDot: [1.1, 50] };
    let inner;
    if (kind === 'cat') inner = `<g transform="translate(64 47) scale(.58)">${dreamHead(o.id)}</g>`;
    else if (kind === 'toy') { const id = ITEMS[o.id] && o.id !== 'leafBurst' ? o.id : 'yarn', [k, cy] = TOYK[id] || [0.8, 60]; inner = pic(ITEMS[id], k, cy); }
    else if (kind === 'walk') inner = pic(walkPic, 0.8, 58);
    else if (kind === 'food') inner = o.id === 'fish' ? pic(() => fishInner('goldfish'), 0.82, 50) : pic(ITEMS.bowlFull, 0.86, 67);
    else if (kind === 'mouse') inner = pic(ITEMS.mouse, 0.95, 68);
    else inner = pic(ITEMS.bird, 0.74, 56);
    return `<svg class="kx-bubble" viewBox="0 0 120 100" aria-hidden="true"><g fill="${IO}">${BUB.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 2.5}"/>`).join('')}</g>` +
      `<g fill="#fffdf6">${BUB.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M42 28Q48 18 60 17" stroke="#fff" stroke-width="3" fill="none" opacity=".9" stroke-linecap="round"/>` +
      `<circle cx="20" cy="84" r="6" fill="#fffdf6"${st(2.4)}/><circle cx="9" cy="95" r="3.6" fill="#fffdf6"${st(2)}/><g class="kx-dpic">${inner}</g></svg>`;
  }
  // one cat paw print in the snow (viewBox 0 0 20 20, toes up; the UI turns and fades it), or in another colour
  const pawPrint = (col = '#a9bccb') => `<svg class="kx-print" viewBox="0 0 20 20" aria-hidden="true">${PAWMARK(10, 11.5, 0.78, col)}</svg>`;

  /* ---------- the vet's room (viewBox 0 0 400 600, like room()) ---------- */
  const vetSpots = { table: { x: 200, y: 428 } };   // where she sits: the middle of the table top
  function vet() {
    let s = '<rect width="400" height="404" fill="#dcebe5"/><rect y="290" width="400" height="114" fill="#f1f6f3"/><path d="';
    for (let x = 0; x <= 400; x += 25) s += `M${x} 290V404`;
    for (let y = 315; y < 404; y += 25) s += `M0 ${y}H400`;
    s += '" stroke="#c8d9d2" stroke-width="2"/><rect y="286" width="400" height="6" fill="#9fbab2"/>';
    // window with blinds, a sign with a green cross, the cabinet, the lamp
    s += '<rect x="252" y="70" width="120" height="150" rx="4" fill="#8aa6a0"/><rect x="260" y="78" width="104" height="134" fill="#cfe6f2"/><path d="' +
      Array.from({ length: 10 }, (_, i) => `M260 ${86 + i * 13}H364`).join('') + '" stroke="#f4f8f8" stroke-width="7"/>';
    s += '<rect x="40" y="70" width="80" height="80" rx="14" fill="#fff" stroke="#9fbab2" stroke-width="3"/><path d="M80 88v44M58 110h44" stroke="#3fa37a" stroke-width="14" stroke-linecap="round"/>';
    s += '<rect x="18" y="186" width="112" height="218" rx="6" fill="#f7faf9" stroke="#8aa6a0" stroke-width="3"/><rect x="28" y="198" width="42" height="96" rx="3" fill="#cfe3ea"/><rect x="78" y="198" width="42" height="96" rx="3" fill="#cfe3ea"/>' +
      '<path d="M28 246H70M78 246H120" stroke="#8aa6a0" stroke-width="2.5"/><g stroke="#4a5a58" stroke-width="1.2"><rect x="34" y="226" width="9" height="18" rx="2" fill="#e6b040"/><rect x="48" y="230" width="8" height="14" rx="2" fill="#3f78a8"/><rect x="86" y="222" width="10" height="22" rx="2" fill="#f4f8f8"/><rect x="100" y="230" width="9" height="14" rx="2" fill="#c8574a"/><rect x="38" y="272" width="12" height="20" rx="2" fill="#7fbf9a"/><rect x="92" y="276" width="16" height="16" rx="3" fill="#e9d6b0"/></g>' +
      '<path d="M18 316H130M18 360H130" stroke="#8aa6a0" stroke-width="2.5"/><path d="M62 336h24M62 380h24" stroke="#8aa6a0" stroke-width="4" stroke-linecap="round"/>';
    s += '<path d="M200 0V38" stroke="#4a5a58" stroke-width="3"/><path d="M80 430L170 66H230L320 430Z" fill="#fffbe6" opacity=".22"/><path d="M168 66Q200 28 232 66Z" fill="#e6efec" stroke="#7a9a92" stroke-width="2.5"/><ellipse cx="200" cy="66" rx="32" ry="5" fill="#fff8d8"/>';
    // floor tiles
    s += '<rect y="400" width="400" height="200" fill="#e3ebe8"/><path d="';
    for (let y = 400, r = 0; y < 600; y += 40, r++) for (let x = (r % 2) * 40; x < 400; x += 80) s += `M${x} ${y}h40v40h-40z`;
    s += '" fill="#cbd8d4"/><rect y="398" width="400" height="8" fill="#8aa6a0"/>';
    // the table with a towel, a scale
    s += '<ellipse cx="200" cy="566" rx="140" ry="10" fill="#000" opacity=".14"/><g fill="#9aa8ad" stroke="#5f6e72" stroke-width="2.5"><rect x="112" y="444" width="14" height="120" rx="3"/><rect x="274" y="444" width="14" height="120" rx="3"/><rect x="126" y="528" width="148" height="8"/><rect x="84" y="426" width="232" height="20" rx="6" fill="#c3ced3"/></g>' +
      '<path d="M116 427Q200 419 284 427V441H116Z" fill="#9fd0c8" stroke="#5f8f88" stroke-width="2"/><path d="M116 434H284" stroke="#e8f4f2" stroke-width="2.5"/>';
    s += '<rect x="316" y="536" width="66" height="16" rx="5" fill="#f4f8f8" stroke="#7a9a92" stroke-width="2.5"/><rect x="336" y="540" width="26" height="8" rx="2" fill="#2f3a3a"/><path d="M341 544h16" stroke="#7fe0a0" stroke-width="2"/>';
    return `<svg class="kx-room" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
  }

  /* ---------- places: Obývák, Kuchyně, Předsíň, Zahrada (viewBox 0 0 400 600, preserveAspectRatio xMidYMid slice) ---------- */
  // A scene taller or wider than the picture shows it in the middle of the bottom with the svg's overflow visible: every
  // wall, floor, sky, ground, light and weather layer therefore goes on 400 units above it and 800 to each side (x -800 to
  // 1200, y -400); a layer that began at 0 would end there with a sharp edge
  const SKY = { morning: ['#bfe0f0', '#fbd9a6'], day: ['#7fc0e8', '#cdeaf6'], evening: ['#5f5590', '#f0905e'], night: ['#0b1634', '#24365e'] };
  const HILL = { spring: '#a6cf86', summer: '#79ad5e', autumn: '#c7a25a', winter: '#dbe6ee' };
  const GROUND = { spring: '#86bd5c', summer: '#5f9e3e', autumn: '#b88d44', winter: '#f2f6f9' };
  const GX = 68, GY = 88, GW = 124, GH = 174;   // the living-room window glass; outside() draws for it, view() maps it elsewhere
  // the weather of a scene from the options: wx = one of WEATHERS (anything else = clear), frost (temp ≤ −2 °C), heat (≥ 28 °C)
  const WEATHERS = ['clear', 'cloudy', 'fog', 'rain', 'storm', 'snow'];
  function wxOf(o) {
    const t = Number.isFinite(o.temp) ? o.temp : null;
    return { wx: WEATHERS.includes(o.weather) ? o.weather : 'clear', frost: t !== null && t <= -2, heat: t !== null && t >= 28 };
  }
  // an overcast sky: the veil's colour by weather (in the evening and at night by the phase), its opacity and the two
  // cloud tones (top, underside) by weather
  const OVC = { veil: { cloudy: '#b2bac2', snow: '#c3cad1', rain: '#8e99a4', storm: '#5c6672', evening: '#6c6478', night: '#1e2636' }, op: { cloudy: 0.78, snow: 0.74, rain: 0.82, storm: 0.88 },
    cl: { cloudy: ['#c9cfd5', '#a9b2ba'], snow: ['#dde2e7', '#c2cad1'], rain: ['#a3adb7', '#8995a0'], storm: ['#6d7884', '#525c68'] } };
  const MIST = { morning: '#eee6dc', day: '#e3e7ea', evening: '#b8a8b2', night: '#56607a' };   // fog by day phase
  const FLAT = { cloudy: 0.08, snow: 0.04, rain: 0.18, storm: 0.28 };   // the flatter light over a landscape (#5c6670)
  const veil = (x, y, w, h, col, op) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}" opacity="${op}"/>`;
  // the grey sky with heavy clouds: lumps = [[cx, cy, rx, ry]] (each a darker underside, a top and a bump)
  function overcast(c, x, y, w, h, lumps) {
    const { ph, wx } = c, night = ph === 'night', ev = ph === 'evening';
    const [top, low] = night ? (wx === 'storm' ? ['#1f2735', '#171d29'] : ['#2c3546', '#222a38']) : ev ? (wx === 'storm' ? ['#5a5468', '#47425a'] : ['#8f8498', '#726a80']) : OVC.cl[wx] || OVC.cl.cloudy;
    return veil(x, y, w, h, OVC.veil[night || ev ? ph : wx] || OVC.veil.cloudy, OVC.op[wx] || 0.78) + `<g fill="${low}">${lumps.map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${r1(cy + ry * 0.4)}" rx="${rx}" ry="${r1(ry * 0.8)}"/>`).join('')}</g>` +
      `<g fill="${top}">${lumps.map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${r1(rx * 0.9)}" ry="${ry}"/><ellipse cx="${r1(cx - rx * 0.3)}" cy="${r1(cy - ry * 0.5)}" rx="${r1(rx * 0.45)}" ry="${r1(ry * 0.8)}"/>`).join('')}</g>`;
  }
  // a lightning flash: invisible (opacity 0) unless the CSS animates it (kx-bolt, a double flash every 9 s), so
  // prefers-reduced-motion never flashes; inner = what lights up (with its own fill-opacity)
  const bolt = inner => `<g class="kx-bolt" opacity="0">${inner}</g>`;
  const boltPath = d => `<path d="${d}" fill="none" stroke="#fffbe0" stroke-width="7" stroke-linejoin="round" opacity=".35"/><path d="${d}" fill="none" stroke="#fffbe0" stroke-width="2.4" stroke-linejoin="round"/>`;
  // frost ferns growing from the corners of a glass box (clipped by its caller)
  function ferns(x, y, w, h) {
    const k = Math.min(w, h) / 124, sprig = (x0, y0, a, len) => {
      const q = a * Math.PI / 180, dx = Math.cos(q), dy = Math.sin(q);
      let d = `M${r1(x0)} ${r1(y0)}l${r1(dx * len)} ${r1(dy * len)}`;
      for (let i = 1; i <= 3; i++) {
        const t = i / 4, px = x0 + dx * len * t, py = y0 + dy * len * t, l = len * (1 - t) * 0.6;
        for (const sg of [-1, 1]) { const q2 = q + sg * 0.75; d += `M${r1(px)} ${r1(py)}l${r1(Math.cos(q2) * l)} ${r1(Math.sin(q2) * l)}`; }
      }
      return d;
    };
    const L = 50 * k, b = y + h, R = x + w, sw = Math.max(1, 2 * k);
    const d = [[x, b, -25, L], [x, b, -55, L * 0.85], [x + 6 * k, b, -85, L * 0.6], [R, b, -155, L], [R, b, -125, L * 0.85], [R - 6 * k, b, -95, L * 0.55],
      [x, y, 35, L * 0.5], [x, y, 70, L * 0.4], [R, y, 145, L * 0.5], [R, y, 110, L * 0.4]].map(a => sprig(...a)).join('');
    return `<g fill="#f4fbff" opacity=".7"><circle cx="${x}" cy="${b}" r="${r1(36 * k)}"/><circle cx="${R}" cy="${b}" r="${r1(36 * k)}"/><circle cx="${x}" cy="${y}" r="${r1(16 * k)}"/><circle cx="${R}" cy="${y}" r="${r1(16 * k)}"/></g>` +
      `<g fill="none" stroke-linecap="round"><path d="${d}" stroke="#8fb2cc" stroke-width="${r1(sw + 1.4 * k)}" opacity=".5"/><path d="${d}" stroke="#fff" stroke-width="${r1(sw)}"/></g>`;
  }
  // falling rain, storm rain or snow over a box: a tiled pattern that the CSS moves down by exactly one tile (seamless)
  function weatherFx(weather, x, y, w, h) {
    if (weather !== 'rain' && weather !== 'snow' && weather !== 'storm') return '';
    const id = nid(), cls = { rain: 'kx-rain', storm: 'kx-storm', snow: 'kx-snow' }[weather], snow = weather === 'snow', tw = snow ? 60 : 40, th = snow ? 80 : 60;
    const tile = weather === 'rain' ? '<path d="M30 0l-6 18M12 30l-6 18M36 40l-5 15" stroke="#d6e8f4" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>'
      : weather === 'storm' ? '<path d="M30 0l-9 26M12 30l-9 26M36 38l-8 22M22 6l-7 19M4 8l-6 16M20 44l-6 16" stroke="#d6e8f4" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>'
        : '<g fill="#fff"><circle cx="10" cy="12" r="2.4"/><circle cx="40" cy="30" r="1.8"/><circle cx="24" cy="56" r="2.2"/><circle cx="52" cy="70" r="1.6"/></g>';
    return `<defs><pattern id="${id}" width="${tw}" height="${th}" patternUnits="userSpaceOnUse">${tile}</pattern><clipPath id="${id}c"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath></defs>` +
      `<g clip-path="url(#${id}c)"><rect class="${cls}" x="${x - tw}" y="${y - th}" width="${w + 2 * tw}" height="${h + 2 * th}" fill="url(#${id})"/></g>`;
  }
  function outside(c, id) {
    const { ph, se, hol, wx } = c, clear = wx === 'clear', sun = clear && ph !== 'night';
    let s = `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[ph][0]}"/><stop offset="1" stop-color="${SKY[ph][1]}"/></linearGradient>`;
    s = `<defs>${s}<clipPath id="${id}c"><rect x="${GX}" y="${GY}" width="${GW}" height="${GH}"/></clipPath></defs><g clip-path="url(#${id}c)"><rect x="${GX}" y="${GY}" width="${GW}" height="${GH}" fill="url(#${id}s)"/>`;
    if (ph === 'day' && clear) s += '<g fill="#fff" opacity=".9"><ellipse cx="102" cy="122" rx="18" ry="7"/><ellipse cx="112" cy="116" rx="11" ry="8"/><ellipse cx="168" cy="146" rx="15" ry="6"/></g>';
    if (ph === 'morning' && sun) s += (c.heat ? '<circle cx="168" cy="196" r="24" fill="#fff0c0" opacity=".35"/>' : '') + '<circle cx="168" cy="196" r="13" fill="#fff0c0"/>';
    if (ph === 'evening' && sun) s += '<circle cx="104" cy="212" r="22" fill="#ffb066" opacity=".5"/><circle cx="104" cy="212" r="14" fill="#ffc77a"/>';
    if (wx === 'fog') s += veil(GX, GY, GW, GH, MIST[ph], 0.55);
    else if (!clear) s += overcast(c, GX, GY, GW, 130, [[96, 108, 34, 10], [158, 98, 42, 12], [186, 132, 28, 9], [112, 142, 34, 9]]);
    s += `<path d="M68 214Q100 194 136 205T192 199V262H68Z" fill="${HILL[se]}"/>`;
    s += '<g fill="#d9ccb0"><rect x="146" y="191" width="20" height="11"/><rect x="157" y="181" width="5" height="12"/></g><g fill="#a8513a"><path d="M144 192h24l-4-5h-16z"/><path d="M156 182h7l-3.5-6z"/></g>';
    if (wx === 'fog') s += veil(GX, GY, GW, GH, MIST[ph], 0.55);
    s += `<path d="M68 238Q118 227 192 235V262H68Z" fill="${GROUND[se]}"/>`;
    s += '<path d="M96 242V200M96 214L84 200M96 208L108 194" stroke="#6b4a2e" stroke-width="5" stroke-linecap="round" fill="none"/>';
    s += crown(se, 96, 186, 1);
    if (wx === 'snow') s += '<g fill="#fff"><circle cx="80" cy="110" r="2"/><circle cx="120" cy="132" r="1.6"/><circle cx="150" cy="104" r="2"/><circle cx="176" cy="160" r="1.6"/><circle cx="100" cy="160" r="1.8"/><circle cx="140" cy="176" r="1.6"/><circle cx="182" cy="122" r="1.8"/></g><path d="M68 262V253Q90 246 112 252T152 250T192 253V262Z" fill="#fff"/>';
    if (c.frost && se !== 'winter') s += '<path d="M68 262V246Q118 236 192 243V262Z" fill="#eef4f8" opacity=".5"/>';
    if (wx === 'fog') s += veil(GX, GY, GW, GH, MIST[ph], 0.3);
    else if (!clear) s += veil(GX, GY, GW, GH, '#5c6670', FLAT[wx]);
    s += weatherFx(wx, GX, GY, GW, GH);
    if (c.heat && ph !== 'night') s += veil(GX, GY, GW, GH, '#ffb84a', 0.1);
    if (ph === 'evening') s += `<rect x="${GX}" y="180" width="${GW}" height="90" fill="#ff7a3a" opacity=".16"/>`;
    if (ph === 'night') s += `<rect x="${GX}" y="156" width="${GW}" height="110" fill="#0a1430" opacity=".66"/>`;
    if (ph === 'night' && clear) s += '<g fill="#fff"><circle cx="82" cy="102" r="1.3"/><circle cx="104" cy="96" r="1"/><circle cx="126" cy="112" r="1.4"/><circle cx="96" cy="128" r="1"/><circle cx="140" cy="140" r="1.1"/><circle cx="182" cy="150" r="1.2"/><circle cx="118" cy="150" r="1"/></g><circle cx="165" cy="116" r="12" fill="#f4ecc8"/><circle cx="171" cy="111" r="11" fill="#0d1838"/>';
    if (hol.includes('silvestr') && (ph === 'evening' || ph === 'night')) s += [[104, 120, '#ffd04a'], [158, 146, '#ff6a8a'], [130, 104, '#7ad0ff']].map(([x, y, col]) => burst(x, y, 13, col)).join('');
    if (hol.includes('carodejnice') && (ph === 'evening' || ph === 'night')) s += '<ellipse cx="120" cy="206" rx="12" ry="7" fill="#ffb347" opacity=".55"/><path d="M114 210l6-12 6 12z" fill="#ff8a2a"/>';
    if (wx === 'storm') s += bolt(`<rect x="${GX}" y="${GY}" width="${GW}" height="${GH}" fill="#eef3ff" fill-opacity=".55"/>${boltPath('M162 100L152 132L160 134L146 172L156 174L144 204')}`);
    if (c.frost) s += ferns(GX, GY, GW, GH);
    return s + '</g>';
  }
  const burst = (x, y, r, col) => `<g stroke="${col}" stroke-width="2" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => { const q = a * Math.PI / 180; return `<path d="M${r1(x + Math.cos(q) * r * 0.3)} ${r1(y + Math.sin(q) * r * 0.3)}L${r1(x + Math.cos(q) * r)} ${r1(y + Math.sin(q) * r)}"/>`; }).join('')}</g>`;
  // a tree crown for the season, centre (x, y), size k (the window's little tree and the garden tree)
  function crown(se, x, y, k) {
    const C3 = (list, col) => `<g fill="${col}">${list.map(([dx, dy, r]) => `<circle cx="${r1(x + dx * k)}" cy="${r1(y + dy * k)}" r="${r1(r * k)}"/>`).join('')}</g>`;
    if (se === 'spring') return C3([[0, -2, 20], [-14, 8, 13], [14, 8, 13]], '#9ccc65') + C3([[-8, -8, 2.6], [6, -12, 2.6], [12, 2, 2.6], [-12, 8, 2.6], [0, 4, 2.6], [18, 12, 2.2], [-4, -16, 2.2]], '#f7b6c8');
    if (se === 'summer') return C3([[0, -4, 22], [-16, 8, 15], [16, 8, 15]], '#4c8c38') + C3([[8, 4, 9], [-10, 0, 7]], '#3d7a2c');
    if (se === 'autumn') return C3([[0, -2, 19], [-14, 9, 12]], '#d98a2b') + C3([[14, 8, 12], [-4, -10, 8]], '#c0552c') + C3([[6, 4, 7]], '#e6b040');
    return `<path d="M${x} ${r1(y + 14 * k)}L${r1(x - 10 * k)} ${r1(y - 2 * k)}M${x} ${r1(y + 20 * k)}L${r1(x + 16 * k)} ${r1(y + 2 * k)}M${r1(x + 12 * k)} ${r1(y + 8 * k)}L${r1(x + 18 * k)} ${r1(y - 4 * k)}M${r1(x - 8 * k)} ${r1(y + 2 * k)}L${r1(x - 16 * k)} ${r1(y - 4 * k)}" stroke="#6b4a2e" stroke-width="${r1(3 * k)}" stroke-linecap="round" fill="none"/>` +
      `<path d="M${r1(x - 12 * k)} ${r1(y + 13 * k)}l${r1(10 * k)} ${r1(-12 * k)}M${r1(x + 4 * k)} ${r1(y + 17 * k)}l${r1(10 * k)} ${r1(-11 * k)}" stroke="#fff" stroke-width="${r1(2 * k)}" stroke-linecap="round"/>`;
  }
  // the view outside mapped into any glass box, which also stays bright at night
  function view(c, x, y, w, h) {
    c.holes.push([x, y, w, h]);
    return `<g transform="translate(${x} ${y}) scale(${r2(w / GW)} ${r2(h / GH)}) translate(${-GX} ${-GY})">${outside(c, nid())}</g>`;
  }
  // a window: wooden frame, the view, a cross of bars, the sill
  function frameWin(c, x, y, w, h, wood = '#7c4f2c') {
    return `<rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" rx="4" fill="${wood}"/>${view(c, x, y, w, h)}` +
      `<rect x="${x + w / 2 - 3}" y="${y}" width="6" height="${h}" fill="${wood}"/><rect x="${x}" y="${y + h / 2 - 3}" width="${w}" height="6" fill="${wood}"/>` +
      `<rect x="${x - 20}" y="${y + h + 6}" width="${w + 40}" height="14" rx="3" fill="#a06e3e"/><rect x="${x - 14}" y="${y + h + 20}" width="${w + 28}" height="5" fill="#6f4626"/>`;
  }
  const gingham = id => `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#f3e6d2"/><rect width="6" height="12" fill="#cf6a55" opacity=".5"/><rect width="12" height="6" fill="#cf6a55" opacity=".5"/></pattern>`;
  const wallFill = col => `<rect x="-800" y="-400" width="2000" height="804" fill="${col}"/><g fill="#000" opacity=".04"><circle cx="40" cy="40" r="2"/><circle cx="300" cy="64" r="2"/><circle cx="360" cy="30" r="2"/><circle cx="250" cy="250" r="2"/><circle cx="20" cy="200" r="2"/></g>`;
  const panelling = () => '<rect x="-800" y="300" width="2000" height="100" fill="#b88654"/><path d="' + Array.from({ length: 74 }, (_, i) => `M${13 + (i - 30) * 27} 306V398`).join('') + '" stroke="#a37444" stroke-width="2"/><rect x="-800" y="296" width="2000" height="9" fill="#8f6038"/>';
  function planks() {
    const ys = [406, 420, 438, 460, 486, 516, 552, 600];
    let pl = '';
    ys.forEach((y, i) => { if (i) pl += `M-800 ${y}H1200`; if (i < ys.length - 1) for (let x = (i * 71) % 130 + 30; x < 400; x += 130 + i * 6) pl += `M${x} ${y}V${ys[i + 1]}`; });
    return `<rect x="-800" y="400" width="2000" height="200" fill="#a87442"/><rect x="-800" y="396" width="2000" height="10" fill="#6e4a2c"/><path d="${pl}" stroke="#8e5f34" stroke-width="2"/>`;
  }
  const hangLamp = (x, lit) => `<path d="M${x} -400V38" stroke="#3a2a1e" stroke-width="2"/><circle cx="${x}" cy="64" r="6" fill="${lit ? '#fff6d0' : '#efe2c0'}"/><path d="M${x - 18} 38H${x + 18}L${x + 30} 62H${x - 30}Z" fill="${lit ? '#f6c766' : '#d99a3e'}" stroke="#8a5a22" stroke-width="1.5" stroke-linejoin="round"/><path d="M${x - 29} 58H${x + 29}" stroke="#8a5a22" stroke-width="3"/>`;
  // the light of the day phase over a whole place; the lamp glows in the evening; glass (c.holes) stays bright at night;
  // a grey day makes the light flatter, a hot one warmer, and a storm's lightning lights the room up faintly
  function light(c, lx, ly) {
    const id = nid(), dim = { cloudy: 0.06, fog: 0.04, rain: 0.09, storm: 0.15, snow: 0.03 }[c.wx];
    let s = '';
    if (c.ph === 'morning') s = '<rect x="-800" y="-400" width="2000" height="1000" fill="#ffb36b" opacity=".06"/>';
    if (c.ph === 'evening') s = `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#ffd27a" stop-opacity=".62"/><stop offset=".45" stop-color="#ffc060" stop-opacity=".22"/><stop offset="1" stop-color="#ffb050" stop-opacity="0"/></radialGradient></defs>` +
      `<rect x="-800" y="-400" width="2000" height="1000" fill="#3a1a08" opacity="${c.wx === 'storm' ? 0.3 : 0.2}"/><circle cx="${lx}" cy="${ly}" r="320" fill="url(#${id})"/><ellipse cx="${lx}" cy="500" rx="180" ry="56" fill="#ffcf80" opacity=".14"/>`;
    if (c.ph === 'night') s = `<path d="M-800 -400H1200V600H-800Z${c.holes.map(([x, y, w, h]) => `M${x} ${y}V${y + h}H${x + w}V${y}Z`).join('')}" fill="#3e4c86" style="mix-blend-mode:multiply" fill-rule="evenodd"/>`;
    if ((c.ph === 'morning' || c.ph === 'day') && dim) s += `<rect x="-800" y="-400" width="2000" height="1000" fill="#5c6670" opacity="${dim}"/>`;
    if ((c.ph === 'morning' || c.ph === 'day') && c.heat && c.wx === 'clear') s += '<rect x="-800" y="-400" width="2000" height="1000" fill="#ffb84a" opacity=".05"/>';
    if (c.wx === 'storm') s += bolt('<rect x="-800" y="-400" width="2000" height="1000" fill="#eef3ff" fill-opacity=".16"/>');
    return s;
  }
  const sunX0 = x => 20 + Math.min(1, Math.max(0, Number(x) || 0)) * 140;
  // the middle of the sun patch on the living-room floor for sunX (room units): where a sun nap belongs
  const sunPatch = x => ({ x: sunX0(x) + 75, y: 458 });
  function panes(x0, col, op) {   // the window's light on the floor, four panes
    const A = [x0 + 20, 420], B = [x0 + 110, 420], D = [x0 + 40, 496];
    const P = (u, v) => [A[0] + u * (B[0] - A[0]) + v * (D[0] - A[0]), A[1] + v * (D[1] - A[1])];
    let s = '';
    for (const [u0, u1] of [[0, 0.47], [0.53, 1]]) for (const [v0, v1] of [[0, 0.46], [0.54, 1]]) s += poly([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]);
    return `<path d="${s}" fill="${col}" opacity="${op}"/>`;
  }
  /* ---------- seasonal decorations of the rooms (SPEC "Wardrobe and seasonal rooms") ---------- */
  // A motif (MOTIFS, chosen by month and week in MOTIF_OF) dresses six fixed places: living = a string on the curtain
  // rod and one thing on the wall shelf, kitchen = three things on the hooks under the shelf and one thing on the
  // worktop, hall = the wreath on the garden door and one thing on the free hook of the coat rack. A holiday replaces
  // single places of the motif (FEASTS), one holiday at a time. Same date, same picture.
  const ink = (line, w = 1) => ` stroke="${line}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const put = (x, y, s, k = 1, a = 0) => `<g transform="translate(${r1(x)} ${r1(y)})${a ? ` rotate(${r1(a)})` : ''}${k !== 1 ? ` scale(${r2(k)})` : ''}">${s}</g>`;
  // n equal shapes round the centre
  const around = (n, d, a0 = 0) => Array.from({ length: n }, (_, i) => `<path d="${d}" transform="rotate(${r1(a0 + i * 360 / n)})"/>`).join('');
  const petal = (r0, r, w) => `M0 ${-r0}Q${-w} ${r1(-r0 - (r - r0) * 0.55)} 0 ${-r}Q${w} ${r1(-r0 - (r - r0) * 0.55)} 0 ${-r0}Z`;
  const roundPetal = (r, w) => `M0 0C${-w} ${r1(-r * 0.35)} ${-w} ${-r} 0 ${-r}C${w} ${-r} ${w} ${r1(-r * 0.35)} 0 0Z`;
  const GREEN = '#6a9a4a', GREEN2 = '#4c7a38', GREENL = '#2f5226', TWIG = '#8a5f38', TWIGL = '#5a3a20';
  const blade = (x, y, len, a, col = GREEN, w = 0.3) => `<path d="M0 0Q${r1(len / 2)} ${r1(-len * w)} ${len} 0Q${r1(len / 2)} ${r1(len * w)} 0 0Z" transform="translate(${x} ${y}) rotate(${a})" fill="${col}"${ink(GREENL, 0.8)}/>`;
  // small things about 18 units big, centred on (0, 0); top = where the thread or the hook holds them (default −9)
  const SYM = {
    catkin: () => `<path d="M0 10Q1 0 0 -9M0 5L-5 -1M0 1L5 -5" fill="none"${ink('#7a4a2a', 1.7)}/><g fill="#f3f0e8"${ink('#9a9080', 0.9)}><ellipse cx="0" cy="-7" rx="2.9" ry="4.4"/><ellipse cx="-6" cy="-3" rx="2.7" ry="4" transform="rotate(-32 -6 -3)"/><ellipse cx="6" cy="-7" rx="2.7" ry="4" transform="rotate(28 6 -7)"/></g>` +
      `<path d="M-1 -4.4q1 1.4 2 0M-4.6 0q1 1 2 -.4M3.4 -4.2q1 1.4 2.2 .4" fill="none"${ink('#7a4a2a', 1.3)}/>`,
    primrose: (c = '#f6df6a') => `<g fill="${c}"${ink('#b98f22', 0.9)}>${around(5, roundPetal(9, 5.6))}</g><circle r="2.9" fill="#ef9a2c"/><circle r="1.1" fill="#8a4a12"/>`,
    daffodil: () => `<g fill="#f9e06a"${ink('#bb9424', 0.9)}>${around(6, petal(0, 10.5, 5.2))}</g><circle r="4.4" fill="#f29a2e"${ink('#a85a16', 1)}/><circle r="2.2" fill="#c46a18"/>`,
    tulip: (c = '#d8443e', d = '#8e231f') => `<path d="M-6 -5Q-4 -4 -3 -8Q-1 -7 0 -9Q1 -7 3 -8Q4 -4 6 -5Q8.5 5 0 8Q-8.5 5 -6 -5Z" fill="${c}"${ink(d, 1)}/><path d="M0 -8.5Q-3.6 -1 0 7.6Q3.6 -1 0 -8.5Z" fill="#ffffff" fill-opacity=".22"${ink(d, 0.7)}/>`,
    blossom: () => `<g fill="#fde6ec"${ink('#d48ba0', 0.9)}>${around(5, roundPetal(9, 5.4))}</g><g${ink('#c65f7c', 0.9)}>${around(5, 'M0 0V-4', 36)}</g><circle r="1.9" fill="#d5647f"/>`,
    heart: (c = '#d2465a', d = '#8a2436') => `<path d="M0 6c-14-9-6-18 0-11c6-7 14 2 0 11Z" fill="${c}"${ink(d, 1.1)}/><path d="M-5.6 -3.4Q-5 -6.4 -2.6 -6" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>`,
    lilac: () => `<path d="M0 12V4" fill="none"${ink(GREENL, 1.4)}/><g fill="#a583cc"${ink('#6d4a96', 0.7)}>${[[0, -9], [-2.6, -5.6], [2.8, -5], [-4.6, -1.4], [.2, -1.8], [4.8, -.8], [-5.6, 3], [-1.8, 2.8], [2.4, 3.2], [5.8, 3.6], [-3, 6.4], [1.6, 7]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5"/>`).join('')}</g><g fill="#e9dcf6"><circle cx="0" cy="-9" r=".8"/><circle cx="-4.6" cy="-1.4" r=".8"/><circle cx="2.4" cy="3.2" r=".8"/><circle cx="4.8" cy="-.8" r=".8"/></g>`,
    poppy: () => `<g fill="#dc4636"${ink('#8a1f16', 0.9)}>${around(4, roundPetal(9.5, 8))}</g><circle r="3" fill="#2c2226"/><g fill="#2c2226">${around(8, 'M-.6 -4h1.2v1.6h-1.2Z')}</g>`,
    cornflower: () => `<g fill="#4a72c4"${ink('#28427e', 0.8)}>${around(8, 'M0 0L-3.2 -7.6L-1.2 -6.8L0 -9.6L1.2 -6.8L3.2 -7.6Z')}</g><circle r="2.8" fill="#6a4a9c"${ink('#3e2a66', 0.7)}/>`,
    daisy: () => `<g fill="#fffdf4"${ink('#b0a78e', 0.8)}>${around(10, petal(1, 9.4, 2.7))}</g><circle r="3.2" fill="#f2b92e"${ink('#a87414', 0.8)}/>`,
    cherry: () => `<path d="M0 -10Q-2 -4 -5 1M0 -10Q3 -4 5 3" fill="none"${ink('#5f7a38', 1.4)}/>${blade(0, -9.6, 9, 14)}<g fill="#cc2f3d"${ink('#6e1420', 1)}><circle cx="-5" cy="5" r="4.7"/><circle cx="5" cy="6.6" r="4.7"/></g><g fill="#ffffff" opacity=".75"><circle cx="-6.5" cy="3.4" r="1.2"/><circle cx="3.5" cy="5" r="1.2"/></g>`,
    lavender: () => `<path d="M0 12V-4" fill="none"${ink('#6d8a5a', 1.4)}/><g fill="#8f74c4"${ink('#553f86', 0.7)}>${[-10, -6.6, -3.2, .2].map((y, i) => `<ellipse cx="${-1.7 - i * .3}" cy="${y}" rx="2.2" ry="2.5"/><ellipse cx="${1.7 + i * .3}" cy="${y + .8}" rx="2.2" ry="2.5"/>`).join('')}<ellipse cx="0" cy="-12.4" rx="1.7" ry="2.3"/></g>`,
    grain: () => `<path d="M0 13V-8" fill="none"${ink('#b08a34', 1.4)}/><path d="M-3 -9L-5 -17M0 -11V-19M3 -9L5 -17M-4 -3L-8 -11M4 -3L8 -11" fill="none"${ink('#c9a244', 0.9)}/><g fill="#e6bd55"${ink('#96701e', 0.8)}><ellipse cx="0" cy="-10" rx="2" ry="3.6"/>${[-6.4, -2, 2.4].map(y => `<ellipse cx="-3" cy="${y}" rx="2" ry="3.6" transform="rotate(-24 -3 ${y})"/><ellipse cx="3" cy="${y}" rx="2" ry="3.6" transform="rotate(24 3 ${y})"/>`).join('')}</g>`,
    sunflower: () => `<g fill="#f3b52c"${ink('#a8701a', 0.8)}>${around(14, petal(3, 10.6, 2.9))}</g><circle r="4.8" fill="#6b3f1e"${ink('#3e2210', 0.9)}/><g fill="#a0692e"><circle cx="-1.6" cy="-1.4" r=".8"/><circle cx="1.8" cy="-1" r=".8"/><circle cx="0" cy="1.9" r=".8"/></g>`,
    apple: (c = '#d8483a', d = '#84221a') => `<path d="M0 -5Q1 -8 3 -10" fill="none"${ink(TWIGL, 1.6)}/>${blade(1, -7, 7, -8)}<path d="M0 -5Q-4 -8 -7.4 -4Q-10 1 -6 6.6Q-3 9.6 0 7.8Q3 9.6 6 6.6Q10 1 7.4 -4Q4 -8 0 -5Z" fill="${c}"${ink(d, 1)}/><path d="M-5.6 -2.4Q-7 .6 -5.4 3.4" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>`,
    maple: (c = '#d8742a', d = '#8a3c12') => `<path d="M0 5V12" fill="none"${ink(d, 1.4)}/><path d="M0 5L-6.4 7L-5.2 3.6L-10.4 0L-7.6 -1.4L-8.8 -5.8L-4.6 -4.2L-4.2 -7.4L0 -12L4.2 -7.4L4.6 -4.2L8.8 -5.8L7.6 -1.4L10.4 0L5.2 3.6L6.4 7Z" fill="${c}"${ink(d, 1)}/><path d="M0 5V-7M0 2L-6 -2.4M0 2L6 -2.4" fill="none"${ink(d, 0.7)}/>`,
    beech: (c = '#c79a2e', d = '#7c5a14') => `<path d="M0 12V7" fill="none"${ink(d, 1.4)}/><path d="M0 8C-8.5 4 -6.5 -6 0 -11C6.5 -6 8.5 4 0 8Z" fill="${c}"${ink(d, 1)}/><path d="M0 8V-7M0 4L-4 1M0 4L4 1M0 -.4L-3.6 -3.4M0 -.4L3.6 -3.4" fill="none"${ink(d, 0.7)}/>`,
    rowan: () => `<path d="M0 -10V-3M0 -5L-5 -1M0 -5L5 -1" fill="none"${ink(TWIGL, 1.2)}/>${blade(0, -8.4, 9, -172, '#b0802c')}${blade(0, -8.4, 9, -8, '#c0562c')}<g fill="#e0502a"${ink('#8a2410', 0.8)}>${[[-6, 1], [-2, -.6], [2.4, -.8], [6.2, 1.2], [-4, 4.8], [0, 3.6], [4.2, 5], [-1.6, 7.8], [2.4, 8.4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.7"/>`).join('')}</g><g fill="#ffffff" opacity=".7"><circle cx="-6.8" cy=".2" r=".7"/><circle cx="-.8" cy="2.8" r=".7"/><circle cx="3.4" cy="4.2" r=".7"/></g>`,
    corn: () => `<path d="M-5 -5C-6.6 3 -4 10 0 13C4 10 6.6 3 5 -5C3 -9 -3 -9 -5 -5Z" fill="#f0bf3e"${ink('#97701a', 1)}/><path d="M-5.4 -1H5.4M-5.4 3H5.4M-4.2 7H4.2M-1.8 -7.6Q-3 3 -1 12M1.8 -7.6Q3 3 1 12" fill="none"${ink('#c4922a', 0.8)}/><path d="M0 -10C-4 -12 -10 -6 -9 2C-6 1 -3 -4 0 -9C3 -4 6 1 9 2C10 -6 4 -12 0 -10Z" fill="#d9c98a"${ink('#8c7a3c', 1)}/>`,
    chestnut: () => `<path d="M-8 0C-8 -6 -3 -8 0 -8.4C4 -8 8 -5 8 0C8 5 4 7.6 0 7.6C-4 7.6 -8 5 -8 0Z" fill="#7a3d1c"${ink('#3e1c0a', 1)}/><path d="M-5 4.4Q0 1.4 5 4.4Q3 7.4 0 7.4Q-3 7.4 -5 4.4Z" fill="#dcc09a"/><path d="M-4.8 -2.6Q-3 -5.6 .4 -5.8" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>`,
    mushroom: () => `<path d="M-3 0Q-3.6 6 -4 8Q0 10 4 8Q3.6 6 3 0Z" fill="#f0e4cc"${ink('#8a7450', 0.9)}/><path d="M-9 1Q-8 -8 0 -8.4Q8 -8 9 1Q0 4 -9 1Z" fill="#a0622e"${ink('#5a3214', 1)}/><path d="M-5 -3Q-3 -5.6 0 -6" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".45"/>`,
    pumpkin: () => `<path d="M1 -6Q0 -9 3 -11" fill="none"${ink('#4f6a2c', 2.6)}/><g fill="#e8842a"${ink('#94460e', 1)}><ellipse cx="-6" cy="1" rx="5" ry="7"/><ellipse cx="6" cy="1" rx="5" ry="7"/><ellipse cx="-2.6" cy="1" rx="4.6" ry="7.6"/><ellipse cx="2.6" cy="1" rx="4.6" ry="7.6"/><ellipse cx="0" cy="1" rx="3" ry="7.8"/></g><path d="M-7 -2.6Q-6 -4.6 -4.4 -4.8" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".55"/>`,
    // a paper snowflake: white paper with a blue-grey edge, so it is seen on the cream wall and on the sky
    flake: () => { const d = 'M0 0V-10M0 -5.4L-3 -8.4M0 -5.4L3 -8.4M0 -3L-2 -5M0 -3L2 -5'; return `<g fill="none"${ink('#7f9db4', 3.8)}>${around(6, d)}</g><g fill="none"${ink('#ffffff', 2)}>${around(6, d)}</g><circle r="1.5" fill="#7f9db4"/>`; },
    orange: () => `<circle r="9" fill="#d9731e"${ink('#8a420c', 1)}/><circle r="7.4" fill="#fbe0a4"/><g fill="#ef9a30"${ink('#d57a1c', 0.5)}>${around(8, 'M0 -1.2L-2.4 -6Q0 -7.6 2.4 -6Z')}</g>`,
    spruce: () => `<path d="M0 -9V11" fill="none"${ink('#6a4426', 1.7)}/><path d="${[-8, -5, -2, 1, 4, 7].map((y, i) => `M0 ${y + 3}l${-4.4 - i * 0.7} ${-3.4}M0 ${y + 3}l${4.4 + i * 0.7} ${-3.4}`).join('')}M0 -9V-12" fill="none"${ink('#2f5e38', 2.5)}/><path d="${[-5, -2, 1, 4, 7].map((y, i) => `M0 ${y + 2}l${r1(-3.6 - i * 0.6)} -2.8M0 ${y + 2}l${r1(3.6 + i * 0.6)} -2.8`).join('')}" fill="none"${ink('#5d9460', 0.9)}/>`,
    cone: () => `<path d="M0 -9C-5.6 -7 -6.6 3 0 10C6.6 3 5.6 -7 0 -9Z" fill="#8a5a30"${ink('#4a2c14', 1)}/><path d="M-4.4 -4Q-2 -1.4 0 -4Q2 -1.4 4.4 -4M-5.4 0Q-2.6 2.8 0 0Q2.6 2.8 5.4 0M-4.2 4Q-2 6.4 0 4Q2 6.4 4.2 4" fill="none"${ink('#d0a068', 1.2)}/>`,
    gingerHeart: () => `<path d="M0 9C-13 0 -9 -9 -4 -8.6Q-1 -8.2 0 -5.4Q1 -8.2 4 -8.6C9 -9 13 0 0 9Z" fill="#a5622c"${ink('#5e3212', 1.1)}/><path d="M0 6.2C-9 0 -7 -6 -4 -6Q-1 -5.8 0 -2.8Q1 -5.8 4 -6C7 -6 9 0 0 6.2Z" fill="none"${ink('#fff6e4', 1.2)} stroke-dasharray=".2 2.2"/><circle r="1.4" cy="-.4" fill="#d2465a"/>`,
    gingerStar: () => `<path d="${starPath(10, 5.4, 6)}" fill="#a5622c"${ink('#5e3212', 1.1)}/><path d="${starPath(6.6, 3.4, 6)}" fill="none"${ink('#fff6e4', 1.1)}/><circle r="1.3" fill="#fff6e4"/>`,
    straw: () => `<g fill="none"${ink('#8f6a1e', 3.4)}>${around(8, 'M0 0V-10')}</g><g fill="none"${ink('#f0cf72', 1.9)}>${around(8, 'M0 0V-10')}</g><circle r="4.6" fill="none"${ink('#c23a34', 1.3)}/><circle r="1.5" fill="#c23a34"/>`,
    ball: (c = '#c0392b', d = '#6e1a12') => `<rect x="-2" y="-9.6" width="4" height="3.4" rx=".8" fill="#e6bf5a"${ink('#8a6414', 0.8)}/><circle r="7.2" fill="${c}"${ink(d, 1)}/><path d="M-6.8 1.6Q0 5 6.8 1.6" fill="none" stroke="#fff3d2" stroke-width="1.3" opacity=".75"/><path d="M-4.4 -2Q-3.4 -4.6 -.8 -5" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity=".75"/>`,
    egg: (c = '#cf4a42', d = '#7a201a', k = 0) => `<path d="M0 -9.4C-5 -9.4 -7.4 -1.6 -7.2 1.8C-7 6.4 -3.6 8.8 0 8.8C3.6 8.8 7 6.4 7.2 1.8C7.4 -1.6 5 -9.4 0 -9.4Z" fill="${c}"${ink(d, 1)}/>` +
      ['<path d="M-6.6 -2L-4.4 -4.4L-2.2 -2L0 -4.4L2.2 -2L4.4 -4.4L6.6 -2M-6.8 3.8Q0 6 6.8 3.8" fill="none" stroke="#fff6e4" stroke-width="1.2" stroke-linejoin="round"/>',
        '<g fill="#fff6e4"><circle cx="0" cy="0" r="1.4"/><circle cx="0" cy="-3.4" r="1.4"/><circle cx="3.2" cy="-1" r="1.4"/><circle cx="2" cy="2.8" r="1.4"/><circle cx="-2" cy="2.8" r="1.4"/><circle cx="-3.2" cy="-1" r="1.4"/></g>',
        '<path d="M-6.4 -3Q0 -.6 6.4 -3M-7 1.6Q0 4.2 7 1.6" fill="none" stroke="#fff6e4" stroke-width="1.3"/><path d="M-4.6 0h.2M-1.6 .9h.2M1.6 .9h.2M4.6 0h.2" stroke="#fff6e4" stroke-width="1.7" stroke-linecap="round"/>'][k % 3],
    flag: (c = '#c0392b') => `<path d="M-8 -9H8L0 9Z" fill="${c}"${ink('#4a2a1a', 0.9)}/><path d="M-4 -5.6H4" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>`,
    streamer: (c = '#e6b040') => `<path d="M0 -9Q-6 -6 0 -3Q6 0 0 3Q-6 6 0 9" fill="none"${ink('#4a2a1a', 3.6)}/><path d="M0 -9Q-6 -6 0 -3Q6 0 0 3Q-6 6 0 9" fill="none"${ink(c, 2.4)}/>`,
  };
  function starPath(R, r, n = 5) { return poly(Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; })); }
  // an entry of a motif: 'name' or ['name', arguments…]
  const symOf = q => { const [n, ...a] = [].concat(q); return SYM[n](...a); };
  const EGGS = [['egg', '#cf4a42', '#7a201a', 0], ['egg', '#e3ae35', '#87610e', 1], ['egg', '#3f8f86', '#1c4c46', 2], ['egg', '#5a78b8', '#2c4274', 0]];
  const TULIPS = [['tulip', '#d8443e', '#8e231f'], ['tulip', '#f0b83a', '#96660e'], ['tulip', '#e58aa6', '#96405c']];
  const bowTie = (c, d, k = 1) => put(0, 0, `<path d="M0 0L-3 9M0 0L4 8.4" fill="none"${ink(d, 3.2)}/><path d="M0 0L-3 9M0 0L4 8.4" fill="none"${ink(c, 1.8)}/><g fill="${c}"${ink(d, 0.9)}><path d="M0 0Q-9 -7 -9 0Q-9 5 0 0Z"/><path d="M0 0Q9 -7 9 0Q9 5 0 0Z"/><circle r="2"/></g>`, k);

  // a string between two nails: the things hang on the curve itself, each on its own short thread
  function garland(x0, y0, x1, y1, sag, list, o = {}) {
    const fir = o.fir, n = list.length, k = o.k || 1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + 2 * sag;
    const P = t => [(1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * cy + t * t * y1];
    const d = `M${x0} ${y0}Q${r1(cx)} ${r1(cy)} ${x1} ${y1}`;
    let s = '';
    if (fir) {   // a spruce garland: needles both ways along the curve
      let a = '', b = '';
      for (let i = 0; i <= 26; i++) { const [x, y] = P(i / 26), h = 4.6 + (i * 7 % 5) * 0.5; a += `M${r1(x)} ${r1(y)}l${r1(-h * 0.8)} ${r1(-h * 0.8)}M${r1(x)} ${r1(y)}l${r1(-h * 0.7)} ${r1(h)}`; b += `M${r1(x + 1)} ${r1(y)}l${r1(-h * 0.5)} ${r1(-h * 0.6)}M${r1(x + 1)} ${r1(y)}l${r1(-h * 0.45)} ${r1(h * 0.7)}`; }
      s += `<path d="${d}" fill="none"${ink('#234a2c', 4)}/><path d="${a}" fill="none"${ink('#2f5e38', 2.6)}/><path d="${b}" fill="none"${ink('#5d9460', 1)}/>`;
    } else s += `<path d="${d}" fill="none"${ink('#6b4a26', 2.2)}/><path d="${d}" fill="none"${ink('#c9a566', 1.1)}/>`;
    list.forEach((q, i) => {
      const [x, y] = P((i + 0.5) / n), len = 10 + (fir ? 2 : 0) + i % 2 * 4, top = 9 * k;
      s += `<path d="M${r1(x)} ${r1(y)}V${r1(y + len + 2)}" fill="none"${ink('#6b4a26', 1)}/>` + put(x, y + len + top, symOf(q), k);
    });
    for (const [x, y] of [[x0, y0], [x1, y1]]) s += `<circle cx="${x}" cy="${y}" r="2.2" fill="#8a7a62"${ink('#3e2c1a', 0.9)}/>`;
    return s;
  }
  // a wreath on the garden door: a ribbon from a nail in the rail under the glass, the ring, the motif round it, a bow
  function wreath(q) {
    const x = 180, y = 318, R = 17, base = { twig: ['#8a5f38', '#5a3a20', '#b98a58'], straw: ['#dcb65c', '#93701f', '#f3dc98'], green: ['#3a6b42', '#1e3f26', '#6a9f6c'], leaf: ['#6a9a4a', '#2f5226', '#9cc478'] }[q.base];
    let s = `<path d="M${x} 270L${x - 3.4} ${y - R}M${x} 270L${x + 3.4} ${y - R}" fill="none"${ink(q.bow[1], 3)}/><path d="M${x} 270L${x - 3.4} ${y - R}M${x} 270L${x + 3.4} ${y - R}" fill="none"${ink(q.bow[0], 1.7)}/><circle cx="${x}" cy="269" r="2.2" fill="#d9b24a"${ink('#5a3a1a', 0.9)}/>`;
    let g = '', hi = '';
    if (q.base === 'green' || q.base === 'leaf') {
      for (let i = 0; i < 30; i++) {
        const a = i / 30 * 2 * Math.PI, c = Math.cos(a), n = Math.sin(a), l = 6 + i * 5 % 3;
        for (const b of [0.9, -0.9]) g += `M${r1(c * R)} ${r1(n * R)}l${r1(l * Math.cos(a + b))} ${r1(l * Math.sin(a + b))}M${r1(c * R)} ${r1(n * R)}l${r1(-l * 0.8 * Math.cos(a + b))} ${r1(-l * 0.8 * Math.sin(a + b))}`;
        hi += `M${r1(c * (R + 1))} ${r1(n * (R + 1))}l${r1(4 * Math.cos(a + 1))} ${r1(4 * Math.sin(a + 1))}`;
      }
      const w = q.base === 'leaf' ? 3.4 : 2.4;
      g = `<circle r="${R}" fill="none"${ink(base[1], 7)}/><path d="${g}" fill="none"${ink(base[1], w + 1.4)}/><path d="${g}" fill="none"${ink(base[0], w)}/><path d="${hi}" fill="none"${ink(base[2], 1.1)}/>`;
    } else {
      for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI, b = a + 0.5; hi += `M${r1(Math.cos(a) * (R - 3.4))} ${r1(Math.sin(a) * (R - 3.4))}Q${r1(Math.cos(a + 0.3) * R)} ${r1(Math.sin(a + 0.3) * R)} ${r1(Math.cos(b) * (R + 3.4))} ${r1(Math.sin(b) * (R + 3.4))}`; }
      g = `<circle r="${R}" fill="none"${ink(base[1], 10)}/><circle r="${R}" fill="none"${ink(base[0], 7.6)}/><path d="${hi}" fill="none"${ink(base[1], 1.1)} opacity=".7"/><circle r="${R + 1.6}" fill="none"${ink(base[2], 1)} opacity=".8"/>`;
    }
    const n = q.n || 7;   // the motif round the ring, the bow at the bottom
    for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i + 1) / (n + 1) * 2 * Math.PI; g += put(Math.cos(a) * R, Math.sin(a) * R, symOf(q.on[i % q.on.length]), q.k || 0.62, q.turn === false ? 0 : a * 180 / Math.PI + 90); }
    return s + put(x, y, g + put(0, R, bowTie(q.bow[0], q.bow[1], 0.85)));
  }

  /* things standing at (0, 0), going up */
  const footShade = (rx, op = 0.16) => `<ellipse cx="0" cy="0" rx="${rx}" ry="2.4" fill="#000000" opacity="${op}"/>`;
  const VASES = {
    jug: '<path d="M8 -20Q17 -20 15 -11Q13 -6 8 -7" fill="none" stroke="#6f7f92" stroke-width="4.4"/><path d="M8 -20Q17 -20 15 -11Q13 -6 8 -7" fill="none" stroke="#f6f2e8" stroke-width="2.2"/><path d="M-7 -25H8Q6 -21 9 -16Q12 -6 7 0H-7Q-12 -6 -9 -16Q-6 -21 -7 -25Z" fill="#f6f2e8" stroke="#6f7f92" stroke-width="1.5" stroke-linejoin="round"/><path d="M-9.6 -13H9.8M-10.4 -6H10.4" stroke="#3f6ea6" stroke-width="1.6"/><path d="M-3 -9.6q1.5 -2 3 0q1.5 2 3 0" fill="none" stroke="#3f6ea6" stroke-width="1.2"/>',
    clay: '<path d="M-6 -25H6Q5 -21 9 -16Q13 -7 7 0H-7Q-13 -7 -9 -16Q-5 -21 -6 -25Z" fill="#b8683c" stroke="#5e2c14" stroke-width="1.5" stroke-linejoin="round"/><path d="M-10 -11Q0 -8 10 -11" fill="none" stroke="#e6b48a" stroke-width="1.6"/><path d="M-6.6 -14Q-8.6 -9 -7 -5" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity=".35"/>',
    glass: '<path d="M-7 -25H7L9 -3Q9 0 6 0H-6Q-9 0 -9 -3Z" fill="#d7eaf0" stroke="#6d8b98" stroke-width="1.4" stroke-linejoin="round"/><path d="M-7.8 -15H7.8L9 -3Q9 -.6 6 -.6H-6Q-9 -.6 -9 -3Z" fill="#a9d2e2"/><path d="M-5 -20L-6 -6" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>',
    blue: '<path d="M-5 -26H5Q4 -20 9 -14Q12 -5 6 0H-6Q-12 -5 -9 -14Q-4 -20 -5 -26Z" fill="#4f7fa8" stroke="#22405c" stroke-width="1.5" stroke-linejoin="round"/><path d="M-7 -12Q-8.4 -8 -7 -4" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>',
  };
  // a bunch in a vase: [thing, dx, height over the rim, size, turn]; every stem starts at the rim
  function vase(kind, list, green = 3) {
    const Y = -25;
    let s = footShade(12), st0 = '', lv = '';
    for (const [, dx, h] of list) st0 += `M${r1(dx * 0.2)} ${Y + 3}Q${r1(dx * 0.4)} ${r1(Y - h * 0.5)} ${dx} ${Y - h}`;
    for (let i = 0; i < green; i++) lv += blade(r1((i - (green - 1) / 2) * 3), Y + 1, 15 + i % 2 * 4, [-125, -58, -90, -148, -32][i], i % 2 ? GREEN2 : GREEN, 0.24);
    s += (kind === 'glass' ? VASES.glass : '') + lv + `<path d="${st0}" fill="none"${ink(GREEN2, 1.7)}/>` + (kind === 'glass' ? '' : VASES[kind]);
    return s + list.map(([q, dx, h, k = 0.8, a = 0]) => put(dx, Y - h, symOf(q), k, a)).join('');
  }
  // a glazed bowl heaped with things [thing, x, y over the rim, size, turn]
  const bowlOf = (list, c = '#f6f2e8', d = '#6f7f92', band = '#3f6ea6') => footShade(15) + list.map(([q, x, y, k = 0.7, a = 0]) => put(x, -12 - y, symOf(q), k, a)).join('') +
    `<path d="M-19 -13H19Q17 -1 7 0H-7Q-17 -1 -19 -13Z" fill="${c}"${ink(d, 1.5)}/><path d="M-16.8 -8Q0 -4.6 16.8 -8" fill="none" stroke="${band}" stroke-width="1.7"/>`;
  const plateOf = inner => footShade(18) + `<path d="M-20 -4H20Q16 0 10 0H-10Q-16 0 -20 -4Z" fill="#f6f2e8"${ink('#6f7f92', 1.4)}/><path d="M-14 -1.8H14" stroke="#3f6ea6" stroke-width="1"/>` + inner;
  const potOf = inner => footShade(12) + inner + `<path d="M-10 -14H10L8 0H-8Z" fill="#b8683c"${ink('#5e2c14', 1.5)}/><rect x="-12" y="-17" width="24" height="5.4" rx="1.6" fill="#cc7c4c"${ink('#5e2c14', 1.4)}/>`;
  const wicker = (w, h) => `<path d="M${-w} ${-h}H${w}L${w - 4} 0H${4 - w}Z" fill="#c1904e"${ink('#6a4218', 1.5)}/><path d="${[0.33, 0.66].map(t => `M${r1(-w + 4 * t)} ${r1(-h * (1 - t))}H${r1(w - 4 * t)}`).join('')}${[-0.5, 0, 0.5].map(t => `M${r1(t * w)} ${-h}L${r1(t * (w - 4))} 0`).join('')}" fill="none"${ink('#8a5c26', 1.1)}/><path d="M${-w - 1} ${-h}H${w + 1}" fill="none"${ink('#6a4218', 4.4)}/><path d="M${-w - 1} ${-h}H${w + 1}" fill="none"${ink('#d9ad6a', 2.4)}/>`;
  const candle = (x, y, h, c = '#c0392b', d = '#6e1a12') => `<rect x="${x - 3}" y="${y - h}" width="6" height="${h}" rx="1" fill="${c}"${ink(d, 1)}/><path d="M${x} ${y - h}v-3" fill="none"${ink('#3a2a1a', 1.1)}/>`;

  /* things hanging from (0, 0), going down */
  // a bunch tied head down
  const bunch = (list, bow, len = 26) => `<path d="M0 0V6" fill="none"${ink('#6b4a26', 1.6)}/><path d="${list.map(([, dx, dy]) => `M${r1(-dx * 0.3)} 6L0 14L${dx} ${dy}`).join('')}" fill="none"${ink(bow[2] || GREEN2, 1.6)}/>` +
    list.map(([q, dx, dy, k = 0.85, a = 0]) => put(dx, dy, symOf(q), k, a)).join('') + put(0, 13, bowTie(bow[0], bow[1], 0.7));
  // a small wicker basket hung by its handle
  const hungBasket = (list, bow) => `<path d="M-13 38Q-13 2 0 2Q13 2 13 38" fill="none"${ink('#6a4218', 4)}/><path d="M-13 38Q-13 2 0 2Q13 2 13 38" fill="none"${ink('#d9ad6a', 2)}/>` +
    list.map(([q, x, y, k = 0.62, a = 0]) => put(x, 38 - y, symOf(q), k, a)).join('') + put(0, 56, wicker(15, 18)) + (bow ? put(-11, 27, bowTie(bow[0], bow[1], 0.55)) : '');
  const strawHat = (c, sy) => `<path d="M0 0V5" fill="none"${ink('#6b4a26', 1.6)}/><ellipse cx="0" cy="25" rx="17" ry="20" fill="#e8c878"${ink('#93701f', 1.5)}/><ellipse cx="0" cy="25" rx="13.6" ry="16.4" fill="none"${ink('#c9a24c', 1)}/><ellipse cx="0" cy="24" rx="10" ry="12" fill="#f0d68e"${ink('#93701f', 1.2)}/><path d="M-10 26Q0 34 10 26L9.4 30.4Q0 38 -9.4 30.4Z" fill="${c}"${ink('#5a2a1a', 1)}/>` + sy;
  const mushroomString = () => `<path d="M0 0V60" fill="none"${ink('#8a6a42', 1.4)}/>` + [10, 22, 34, 46, 57].map((y, i) => put(i % 2 ? 2 : -2, y, `<path d="M-9 1Q-8 -5 0 -5Q8 -5 9 1Q5 3 0 2Q-5 3 -9 1Z" fill="${i % 2 ? '#b98a56' : '#a0703e'}"${ink('#5a3818', 1)}/><path d="M-3 2L-2 6H2L3 2" fill="#ead9b8"${ink('#8a7450', 0.9)}/>`, 1, i % 2 ? 9 : -8)).join('');
  const mittens = () => `<path d="M0 0Q-9 12 -8 22M0 0Q9 10 8 28" fill="none"${ink('#8a2a22', 1.6)}/>` + [[-8, 22, 8], [8, 28, -6]].map(([x, y, a]) => put(x, y, '<path d="M-6 6V18Q-6 26 1 26Q7 26 7 18V6Z" fill="#c8483e" stroke="#6e1f18" stroke-width="1.3" stroke-linejoin="round"/><path d="M7 11Q13 10 12 16Q11 20 6.6 18.6" fill="#c8483e" stroke="#6e1f18" stroke-width="1.3" stroke-linejoin="round"/><rect x="-7" y="0" width="15" height="7" rx="2.6" fill="#f6efe2" stroke="#8a7a62" stroke-width="1.2"/><path d="M.5 12V21M-3 14.4L4 18.6M4 14.4L-3 18.6" stroke="#f6efe2" stroke-width="1.3" stroke-linecap="round"/>', 0.95, a)).join('');
  const skates = () => `<path d="M0 0Q-8 8 -6 18M0 0Q9 10 8 26" fill="none"${ink('#5a4632', 1.5)}/>` + [[-7, 17, 6], [8, 26, -4]].map(([x, y, a]) => put(x, y, '<path d="M-5 28H12M-2 24V28M7 24V28" fill="none" stroke="#6f7f8a" stroke-width="2.2" stroke-linecap="round"/><path d="M-5 0H4V12Q10 13 11 18Q11.4 23 9 24H-6Q-7 12 -5 0Z" fill="#f4f0e6" stroke="#5a4632" stroke-width="1.3" stroke-linejoin="round"/><path d="M0 4L4 5M0 8L4 9M1 12L5 13" stroke="#b5452c" stroke-width="1.2" stroke-linecap="round"/><path d="M-6 21H10" stroke="#8a6a4a" stroke-width="1.8"/>', 0.86, a)).join('');
  const hatOn = () => '<path d="M-22 0Q-12 -5 -9 -6L-3 -33Q0 -38 6 -34L9 -6Q12 -5 22 0Q0 5 -22 0Z" fill="#3a3048" stroke="#191322" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9.4 -8Q0 -4 9.4 -8L9 -13Q0 -9.6 -8.4 -13Z" fill="#8a5ab0"/><rect x="-3.4" y="-13.4" width="6.8" height="6.4" rx="1" fill="none" stroke="#e6b040" stroke-width="1.5"/><path d="M-3 -29Q-1 -24 -4 -18" fill="none" stroke="#6a5c80" stroke-width="1.4" stroke-linecap="round"/>';
  const broom = () => `<path d="M0 0V30" fill="none"${ink('#5a3a20', 4)}/><path d="M0 0V30" fill="none"${ink('#a87442', 2)}/><path d="M-3 28L-9 62Q0 66 9 62L3 28Z" fill="#c9a04c"${ink('#6a4a18', 1.4)}/><path d="M-2 36L-5 61M0 36V63M2 36L5 61" fill="none"${ink('#8a6620', 1)}/><path d="M-4 33H4" fill="none"${ink('#b5452c', 2.6)}/>`;
  const pomlazka = () => `<path d="M0 0V6" fill="none"${ink('#6b4a26', 1.6)}/><path d="M0 6V48" fill="none"${ink('#6a4a1c', 7)}/><path d="M0 6V48" fill="none"${ink('#c79a4e', 5)}/><path d="${Array.from({ length: 7 }, (_, i) => `M-2.4 ${9 + i * 6}L2.4 ${12 + i * 6}L-2.4 ${15 + i * 6}`).join('')}" fill="none"${ink('#7a5624', 1.1)}/><path d="M0 48L-4 60M0 48V62M0 48L4 60" fill="none"${ink('#9a7436', 1.6)}/>${put(0, 47, '<path d="M0 0L-8 15M0 0L-3 18M0 0L4 17M0 0L9 13" fill="none" stroke-width="2.6" stroke-linecap="round" stroke="#cf4a42"/><path d="M0 0L-3 18M0 0L9 13" fill="none" stroke-width="2.6" stroke-linecap="round" stroke="#e3ae35"/>')}${put(0, 47, bowTie('#3f8f86', '#1c4c46', 0.7))}`;
  // balloons for the birthday, tied to the hook and floating over the rack
  const balloons = () => `<path d="M0 0Q-4 -22 -13 -40M0 0Q3 -28 1 -56M0 0Q6 -20 15 -36" fill="none"${ink('#6b5a48', 1.1)}/>` + [[1, -72, '#e6b040', '#8a6414'], [-14, -55, '#c8483e', '#6e1f18'], [16, -51, '#4f7fa8', '#22405c']].map(([x, y, c, d]) => put(x, y, `<path d="M0 15L-2.4 18.4H2.4Z" fill="${c}"${ink(d, 1)}/><ellipse rx="11.4" ry="14.6" fill="${c}"${ink(d, 1.4)}/><path d="M-6 -6Q-4 -10.4 0 -10.8" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".65"/>`)).join('');

  /* the bigger things on the shelf and the worktop */
  const loafOfBread = () => footShade(20) + '<path d="M-22 0V-4H22V0Z" fill="#a87442" stroke="#5a3a1e" stroke-width="1.4"/><path d="M-19 -4Q-21 -20 0 -21Q21 -20 19 -4Z" fill="#b5702f" stroke="#5e3212" stroke-width="1.5" stroke-linejoin="round"/><path d="M-11 -16Q-8 -12 -9 -8M-2 -18.4Q1 -14 0 -9M7 -17Q10 -13 9 -8" fill="none" stroke="#f0d6a0" stroke-width="2.4" stroke-linecap="round"/>';
  const babovka = () => plateOf('<path d="M-15 -4Q-17 -13 -11 -18Q-6 -23 0 -23Q6 -23 11 -18Q17 -13 15 -4Z" fill="#b0682c" stroke="#5e3212" stroke-width="1.4" stroke-linejoin="round"/><path d="M-9 -5Q-10 -14 -5 -20M0 -5V-21M9 -5Q10 -14 5 -20" fill="none" stroke="#7a4218" stroke-width="1.4" stroke-linecap="round"/><path d="M-12 -16Q-8 -23 0 -23Q8 -23 12 -16Q9 -14 7 -17Q4 -13 0 -17Q-4 -13 -7 -17Q-9 -14 -12 -16Z" fill="#fffaf0" stroke="#c9b796" stroke-width=".9"/>');
  const honeyJar = () => footShade(11) + '<path d="M-10 -20H10Q12 -18 12 -14V-3Q12 0 9 0H-9Q-12 0 -12 -3V-14Q-12 -18 -10 -20Z" fill="#eaa92e" stroke="#8a5a10" stroke-width="1.4"/><path d="M-13 -26Q0 -30 13 -26L10 -19H-10Z" fill="#f6f2e8" stroke="#8a7a62" stroke-width="1.2" stroke-linejoin="round"/><path d="M-10 -20H10" stroke="#8f74c4" stroke-width="2"/><rect x="-7" y="-15" width="14" height="9" rx="1.5" fill="#fff6dc" stroke="#a87c2a" stroke-width=".9"/><path d="M-4 -10.6H4" stroke="#b5702f" stroke-width="1.4"/><path d="M-9.4 -15V-6" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>';
  const jamJars = () => footShade(18) + [[-9, '#b5283a', '#5e1018'], [9, '#d06a2a', '#7a3410']].map(([x, c, d]) => put(x, 0, `<path d="M-7 -16H7Q8.4 -14 8.4 -11V-2Q8.4 0 6.4 0H-6.4Q-8.4 0 -8.4 -2V-11Q-8.4 -14 -7 -16Z" fill="${c}"${ink(d, 1.3)}/><rect x="-7.6" y="-21" width="15.2" height="5.4" rx="1.6" fill="#f0e2c2"${ink('#7a5a34', 1.2)}/><rect x="-5" y="-11.4" width="10" height="6.4" rx="1" fill="#fff6e4"/><path d="M-6 -12V-4" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".4"/>`)).join('');
  const cressBowl = () => footShade(15) + `<path d="${Array.from({ length: 15 }, (_, i) => `M${-15 + i * 2.15} -11Q${-15.6 + i * 2.2} -20 ${r1(-17 + i * 2.45)} ${-25 - i * 5 % 4}`).join('')}" fill="none"${ink('#4c7a38', 2.2)}/><path d="${Array.from({ length: 14 }, (_, i) => `M${-14 + i * 2.15} -11Q${-14.4 + i * 2.2} -18 ${r1(-15 + i * 2.35)} ${-23 - i * 3 % 4}`).join('')}" fill="none"${ink('#8cbc5e', 1.3)}/>` + bowlOf([]).replace(/^<ellipse[^>]*>/, '');
  const pumpkinBig = () => footShade(22) + put(0, -14, symOf('pumpkin'), 1.75) + put(21, -5, symOf('chestnut'), 0.6, 20);
  // chestnut and match figures: a deer and a little man
  const figures = () => footShade(22, 0.12) + '<path d="M-17 -9L-19 0M-13 -8L-12 0M-5 -8L-6 0M-2 -9L1 0M-1 -13L4 -19" fill="none" stroke="#5a3a20" stroke-width="1.9" stroke-linecap="round"/><path d="M4 -25L1 -33M2.4 -29.4L-2 -31M7 -25L10 -33M8.6 -29.4L13 -31" fill="none" stroke="#5a3a20" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="-9" cy="-11.6" rx="10.4" ry="6.4" fill="#7a3d1c" stroke="#3e1c0a" stroke-width="1.2"/><path d="M-14 -14Q-10 -16.6 -5 -15.4" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".45"/><ellipse cx="7" cy="-21.4" rx="6" ry="4.6" fill="#8a4a22" stroke="#3e1c0a" stroke-width="1.2" transform="rotate(14 7 -21.4)"/><circle cx="7.4" cy="-22.6" r="1" fill="#ffffff"/><circle cx="12.4" cy="-19.8" r="1.1" fill="#2b1a0e"/>' +
    '<path d="M20 -9L17 0M23 -9L26 0M17 -13L12 -9M26 -13L31 -17" fill="none" stroke="#5a3a20" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="21.6" cy="-12" rx="5.4" ry="6" fill="#7a3d1c" stroke="#3e1c0a" stroke-width="1.2"/><circle cx="21.6" cy="-21.6" r="4.6" fill="#c08a50" stroke="#5a3a1a" stroke-width="1.2"/><path d="M16 -24Q21.6 -33 27.2 -24Z" fill="#8a7a3c" stroke="#4a3e18" stroke-width="1.2" stroke-linejoin="round"/><path d="M21.6 -29V-32" stroke="#4a3e18" stroke-width="1.4" stroke-linecap="round"/><path d="M20 -21.8h.1M23.4 -21.8h.1" stroke="#2b1a0e" stroke-width="1.5" stroke-linecap="round"/><path d="M20 -19.4Q21.8 -18 23.4 -19.4" fill="none" stroke="#2b1a0e" stroke-width=".9" stroke-linecap="round"/>';
  const snowGlobe = () => footShade(14) + '<circle cx="0" cy="-22" r="16" fill="#cfe4f0" stroke="#5f7f94" stroke-width="1.5"/><path d="M-14.4 -15Q-6 -20 2 -17T14.4 -15Q9 -6.4 0 -6Q-9 -6.4 -14.4 -15Z" fill="#ffffff"/><path d="M-4 -17L1 -31L6 -17Z" fill="#3a6b42" stroke="#1e3f26" stroke-width="1" stroke-linejoin="round"/><path d="M-10 -16V-22L-6.6 -25L-3.4 -22V-16Z" fill="#f0dcb4" stroke="#6a4a2a" stroke-width="1" stroke-linejoin="round"/><path d="M-11 -21.6L-6.6 -26L-2.4 -21.6" fill="none" stroke="#a8513a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><g fill="#ffffff"><circle cx="-8" cy="-31" r="1.1"/><circle cx="8" cy="-29" r="1.1"/><circle cx="-1" cy="-34" r="1"/><circle cx="10" cy="-22" r="1"/></g><path d="M-11 -27Q-8 -34 -2 -35.6" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".8"/><path d="M-12 -8H12L14 0H-14Z" fill="#8a5a32" stroke="#4a2c14" stroke-width="1.5" stroke-linejoin="round"/>';
  const gingerHouse = () => footShade(20) + '<path d="M-14 0V-17L0 -31L14 -17V0Z" fill="#b06a30" stroke="#5e3212" stroke-width="1.5" stroke-linejoin="round"/><path d="M-18 -14L0 -33L18 -14" fill="none" stroke="#5e3212" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M-18 -14L0 -33L18 -14" fill="none" stroke="#fffaf0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M-15 -17v4M-9 -23.6v4M9 -23.6v4M15 -17v4" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round"/><path d="M-4 0V-9Q0 -13.6 4 -9V0Z" fill="#7a4218" stroke="#fffaf0" stroke-width="1.3"/><path d="M-11.6 -11h5v5h-5ZM6.6 -11h5v5h-5Z" fill="#f6d06a" stroke="#fffaf0" stroke-width="1.2"/><circle cx="0" cy="-19" r="2.6" fill="#d2465a" stroke="#fffaf0" stroke-width="1"/>';
  const cookies = () => plateOf(put(-10, -8, symOf('gingerStar'), 0.62) + put(9, -8, symOf('gingerHeart'), 0.66) + '<path d="M-5 -8A5 5 0 1 0 4 -9A6 6 0 0 1 -5 -8Z" fill="#f3e3c0" stroke="#a88a5a" stroke-width="1"/>' + put(-3, -14, '<circle r="5" fill="#e8c890" stroke="#96703a" stroke-width="1"/><circle r="2" fill="#b5283a"/>') + put(6, -15, '<circle r="4.8" fill="#6b3d1e" stroke="#38200c" stroke-width="1"/><circle cy="-1" r="1.6" fill="#f0d6a0"/>'));
  const teaMug = () => footShade(13) + '<path d="M9 -17Q18 -18 17 -10Q16 -4 9 -5" fill="none" stroke="#6e1f18" stroke-width="4.6"/><path d="M9 -17Q18 -18 17 -10Q16 -4 9 -5" fill="none" stroke="#c8483e" stroke-width="2.4"/><path d="M-10 -21H10V-3Q10 0 7 0H-7Q-10 0 -10 -3Z" fill="#c8483e" stroke="#6e1f18" stroke-width="1.5"/><ellipse cx="0" cy="-21" rx="10" ry="2.8" fill="#a8622c" stroke="#6e1f18" stroke-width="1.3"/>' + put(0, -10, symOf('flake'), 0.5) + '<path d="M-3 -27Q-6 -31 -3 -35T-3 -42M4 -27Q1 -31 4 -35" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".7"/>' + put(-10, -22, '<circle r="4.4" fill="#f4d75a" stroke="#a8871e" stroke-width="1"/><path d="M0 -3.6V3.6M-3.4 -1.4L3.4 1.4M3.4 -1.4L-3.4 1.4" stroke="#fff6c8" stroke-width=".9"/>');
  // the Easter lamb: a sponge cake lying on its plate, its wool in sugar icing, a ribbon with a bell
  const lambCake = () => plateOf('<path d="M-15 -4Q-18 -12 -12 -17Q-5 -21 3 -18L6 -26Q11 -32 17 -27Q21 -23 17.6 -19.4L13 -17Q16 -9 12 -4Z" fill="#c58846" stroke="#5e3212" stroke-width="1.4" stroke-linejoin="round"/><path d="M-13 -7a3.4 3.4 0 0 1 -1.6 -5.4a3.6 3.6 0 0 1 3.6 -4.6a3.8 3.8 0 0 1 6 -2.2a3.8 3.8 0 0 1 5.8 .2a3.4 3.4 0 0 1 3.2 -4.2a3.6 3.6 0 0 1 3.4 -4.6a3.8 3.8 0 0 1 5.2 .4q-1.8 2.2 -1.4 4.4q-2.6 1.4 -3 4.6a3.4 3.4 0 0 1 -1.2 5a3.6 3.6 0 0 1 -5 2.8a3.8 3.8 0 0 1 -6 1.6a3.8 3.8 0 0 1 -5.6 .8a3.4 3.4 0 0 1 -3.4 1.2Z" fill="#fffaf0" stroke="#c9b796" stroke-width=".9"/><path d="M-9 -12q2 -2 3.6 0M-2 -14q2 -2 3.6 0M-4 -9q2 -2 3.6 0M4 -12q1.6 -2 3 -.4" fill="none" stroke="#d9c8a6" stroke-width="1.1" stroke-linecap="round"/><path d="M9 -24Q3 -25 3.4 -20Q7.6 -18.8 9 -24Z" fill="#a5682e" stroke="#5e3212" stroke-width="1.1" stroke-linejoin="round"/><circle cx="14" cy="-24.6" r="1.1" fill="#2b1a0e"/><path d="M17.4 -21.6q-1.6 1 -3 .4" fill="none" stroke="#5e3212" stroke-width="1" stroke-linecap="round"/><path d="M6.4 -15.6Q10 -13.6 13.4 -16" fill="none" stroke="#cf4a42" stroke-width="2.6" stroke-linecap="round"/><circle cx="11" cy="-12.6" r="1.8" fill="#e6bf5a" stroke="#8a6414" stroke-width=".8"/><path d="M-18 -4q2 -5 4 0q2 -5 4 0" fill="#6a9a4a" stroke="#2f5226" stroke-width=".9"/>');
  const doughnuts = () => plateOf([[-10, -8], [10, -8], [0, -8.4], [-5, -16], [6, -16]].map(([x, y]) => put(x, y, '<ellipse rx="7" ry="5.2" fill="#c07a34" stroke="#5e3212" stroke-width="1.2"/><path d="M-6.8 .4H6.8" stroke="#f0d6a0" stroke-width="1.7"/><path d="M-5 -2.6Q0 -5.6 5 -2.6" fill="none" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round"/>')).join(''));
  const eggBasket = () => footShade(18) + '<path d="M-15 -14Q-14 -38 0 -38Q14 -38 15 -14" fill="none" stroke="#6a4218" stroke-width="4"/><path d="M-15 -14Q-14 -38 0 -38Q14 -38 15 -14" fill="none" stroke="#d9ad6a" stroke-width="2"/>' + [[EGGS[0], -9, -17, 0.8, -14], [EGGS[2], 9, -17, 0.8, 14], [EGGS[1], 0, -19, 0.85]].map(([q, x, y, k, a = 0]) => put(x, y, symOf(q), k, a)).join('') + `<path d="M-14 -13q2.5 -4 5 0q2.5 -4 5 0q2.5 -4 5 0q2.5 -4 5 0q2.5 -4 5 0" fill="none"${ink('#6a9a4a', 2)}/>` + wicker(16, 13) + put(13, -26, bowTie('#cf4a42', '#7a201a', 0.6));
  const mask = () => footShade(16) + '<path d="M-16 -31Q-20 -41 -26 -39M16 -31Q20 -41 26 -39M0 -31V-43" fill="none" stroke="#8a2a22" stroke-width="3.2" stroke-linecap="round"/><g stroke="#4a2a1a" stroke-width="1"><circle cx="-26.4" cy="-39" r="3" fill="#e6b040"/><circle cx="26.4" cy="-39" r="3" fill="#3f8f86"/><circle cx="0" cy="-44" r="3" fill="#4f7fa8"/></g><path d="M-19 -31Q0 -38 19 -31Q21 -8 0 0Q-21 -8 -19 -31Z" fill="#f0c04a" stroke="#7a4a10" stroke-width="1.6" stroke-linejoin="round"/><path d="M-13 -23Q-8 -28 -3 -22Q-8 -18 -13 -23ZM13 -23Q8 -28 3 -22Q8 -18 13 -23Z" fill="#2b1a0e"/><circle cx="0" cy="-16" r="3.6" fill="#d2463a" stroke="#7a1f16" stroke-width="1.1"/><path d="M-9 -11Q0 -3 9 -11" fill="none" stroke="#7a1f16" stroke-width="2.2" stroke-linecap="round"/><g fill="#d2463a" opacity=".55"><circle cx="-12.6" cy="-14.6" r="3"/><circle cx="12.6" cy="-14.6" r="3"/></g>';
  const cake = () => footShade(20) + '<path d="M-20 -3H20V0H-20Z" fill="#f6f2e8" stroke="#6f7f92" stroke-width="1.3"/><rect x="-16" y="-19" width="32" height="16" rx="2.4" fill="#f4e2bc" stroke="#7a4a28" stroke-width="1.5"/><path d="M-15.4 -10.6H15.4" stroke="#d2465a" stroke-width="2.6"/><path d="M-16.4 -17Q-16.4 -21 -13 -21H13Q16.4 -21 16.4 -17Q14 -12.6 11.4 -17Q8.6 -11.6 5.6 -17Q2.8 -12.6 0 -17Q-2.8 -11.6 -5.6 -17Q-8.6 -12.6 -11.4 -17Q-14 -12.6 -16.4 -17Z" fill="#e58aa6" stroke="#96405c" stroke-width="1.2" stroke-linejoin="round"/>' + candle(-8, -20, 9, '#4f7fa8', '#22405c').replace(/width="6"/, 'width="4"') + candle(0, -20, 10, '#e6b040', '#8a6414').replace(/width="6"/, 'width="4"') + candle(8, -20, 9, '#3f8f86', '#1c4c46').replace(/width="6"/, 'width="4"');
  const graveCandle = () => footShade(17) + put(-9, 0, '<path d="M-8 -20H8L7 0H-7Z" fill="#b8342c" stroke="#5a1410" stroke-width="1.5" stroke-linejoin="round"/><path d="M-9 -20H9L6 -25H-6Z" fill="#d9b24a" stroke="#7a5a1a" stroke-width="1.3" stroke-linejoin="round"/><path d="M-4 -16V-5" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" opacity=".5"/>') + put(11, 0, `<path d="M-8 -10H8L6 0H-6Z" fill="#b8683c"${ink('#5e2c14', 1.4)}/>` + [[-5, -14], [5, -14], [0, -19]].map(([x, y]) => put(x, y, `<g fill="#e9c9dc"${ink('#9a5c80', 0.9)}>${around(9, petal(0, 9.6, 2.8))}</g><circle r="2.4" fill="#f0d070"/>`, 0.72)).join(''));
  const toast = () => footShade(20) + '<path d="M-7 -40H1V-28Q6 -24 6 -17V-3Q6 0 3 0H-9Q-12 0 -12 -3V-17Q-12 -24 -7 -28Z" fill="#3f6b48" stroke="#1c3a24" stroke-width="1.5" stroke-linejoin="round"/><path d="M-7.6 -41H1.6V-30H-7.6Z" fill="#e6bf5a" stroke="#8a6414" stroke-width="1.2"/><rect x="-10.6" y="-17" width="15" height="10" fill="#f6eed6" stroke="#8a7a52" stroke-width="1"/>' + [12, 21].map(x => put(x, 0, '<path d="M-4 -22H4Q4 -12 0 -11Q-4 -12 -4 -22Z" fill="#f6e6a8" stroke="#8a9aa4" stroke-width="1.2" stroke-linejoin="round"/><path d="M0 -11V-1M-3.6 0H3.6" stroke="#8a9aa4" stroke-width="1.6" stroke-linecap="round"/><path d="M-1 -15v.1M1.4 -18v.1" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>')).join('');
  // a small wooden nativity: the stable, the family round the crib, a star
  const nativity = () => footShade(24) + '<path d="M-21 0V-20H21V0Z" fill="#5e3f26" stroke="#3a2412" stroke-width="1.4"/><path d="M-26 -18L0 -34L26 -18" fill="none" stroke="#3a2412" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M-26 -18L0 -34L26 -18" fill="none" stroke="#b98a4e" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M-21 -17V0M21 -17V0" stroke="#8a5f34" stroke-width="3"/>' +
    '<path d="M-15 0Q-16 -12 -10.6 -13Q-5.4 -12 -6 0Z" fill="#4f7fa8" stroke="#22405c" stroke-width="1.1"/><circle cx="-10.4" cy="-14" r="3.2" fill="#f2c9a8" stroke="#22405c" stroke-width="1.2"/><path d="M15 0Q16 -13 10.6 -14Q5.4 -13 6 0Z" fill="#a8693a" stroke="#4a2a14" stroke-width="1.1"/><circle cx="10.4" cy="-15.4" r="3.2" fill="#f2c9a8" stroke="#4a2a14" stroke-width="1.2"/><path d="M7.6 -14Q10.4 -9 13.2 -14Z" fill="#6a4426"/><path d="M-5 -5H5L3 0H-3Z" fill="#c99a56" stroke="#5a3a1a" stroke-width="1"/><path d="M-4.4 -5Q0 -9 4.4 -5Z" fill="#fffaf0" stroke="#8a7a62" stroke-width=".9"/><circle cx="1.6" cy="-7" r="1.7" fill="#f2c9a8" stroke="#8a5a3a" stroke-width=".7"/>' + put(0, -37, `<path d="${starPath(6.4, 2.8)}" fill="#ffd45a"${ink('#a8781e', 1)}/>`);
  // the advent wreath: lit = how many of its four candles burn
  const adventWreath = lit => ({ s: footShade(23) + candle(-7, -7, 15) + candle(8, -7, 15) + `<ellipse cx="0" cy="-5" rx="20" ry="4.6" fill="none"${ink('#1e3f26', 8)}/><path d="${Array.from({ length: 26 }, (_, i) => { const a = i / 26 * 2 * Math.PI, x = Math.cos(a) * 20, y = -5 + Math.sin(a) * 4.6; return `M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * 3 - 3)} -4M${r1(x)} ${r1(y)}l${r1(Math.cos(a) * 3 + 3)} -3`; }).join('')}" fill="none"${ink('#3a6b42', 2.4)}/>` +
    candle(-17, -4, 15) + candle(17, -4, 15) + put(-9, -1.6, symOf('orange'), 0.36) + put(9, -1.6, symOf('orange'), 0.36) + put(0, -1, bowTie('#c0392b', '#6e1a12', 0.6)) + `<g fill="#d9b24a"${ink('#7a5a1a', 0.6)}><circle cx="-14" cy="-3" r="1.6"/><circle cx="14" cy="-3" r="1.6"/></g>`,
    glow: [[-17, -22], [17, -22], [-7, -25], [8, -25]].slice(0, lit) });

  /* The motifs. str: the string in the living room; shelf, counter: things standing there; hooks: under the kitchen shelf;
     ring: the wreath (base twig | straw | green | leaf, on, bow [colour, outline]); hook: hanging on the coat rack */
  const RIB = { red: ['#c8483e', '#6e1f18'], yellow: ['#e8bc42', '#8a6414'], blue: ['#5a86b4', '#22405c'], pink: ['#e58aa6', '#96405c'], violet: ['#8f74c4', '#553f86'], green: ['#6a9a4a', '#2f5226'], brown: ['#a8693a', '#5a3214'], cream: ['#f6efe2', '#8a7a62'] };
  const APPLE2 = ['apple', '#e0b53c', '#8a640e'], MAPLES = [['maple', '#d8742a', '#8a3c12'], ['maple', '#c04a2c', '#6e2010'], ['maple', '#e3ae35', '#8a640e']];
  const MOTIFS = {
    catkins: () => ({ str: ['catkin', 'primrose', 'catkin', 'primrose', 'catkin'], shelf: vase('jug', [['catkin', -13, 15, 1, -22], ['catkin', -4, 24, 1, -6], ['catkin', 6, 22, 1, 8], ['catkin', 14, 12, 1, 24]], 0),
      hooks: ['catkin', ['heart', '#8fb36a', '#486a2c'], 'catkin'], counter: cressBowl(), ring: { base: 'twig', on: ['catkin'], n: 7, k: 0.72, bow: RIB.green }, hook: hungBasket([['catkin', -6, 6, 0.8, -14], ['catkin', 6, 6, 0.8, 14], ['primrose', 0, 2, 0.7]], RIB.yellow) }),
    primrose: () => ({ str: ['primrose', ['primrose', '#e9a0b8'], 'primrose', ['primrose', '#c9a6e0'], 'primrose'], shelf: potOf([-150, -30, -115, -65].map((a, i) => blade(0, -16, 17, a, i % 2 ? GREEN2 : GREEN, 0.34)).join('') + [[-7, -22, '#f6df6a'], [7, -22, '#e9a0b8'], [0, -28, '#f6df6a']].map(([x, y, c]) => put(x, y, symOf(['primrose', c]), 0.78)).join('')),
      hooks: ['primrose', 'daisy', 'primrose'], counter: babovka(), ring: { base: 'leaf', on: ['primrose', ['primrose', '#e9a0b8']], n: 7, k: 0.62, bow: RIB.yellow }, hook: hungBasket([['primrose', -8, 3, 0.7], [['primrose', '#e9a0b8'], 0, 6, 0.75], ['primrose', 8, 3, 0.7]], RIB.pink) }),
    daffodil: () => ({ str: ['daffodil', 'primrose', 'daffodil', 'primrose', 'daffodil'], shelf: vase('blue', [['daffodil', -11, 10, 0.95, -14], ['daffodil', 0, 19, 1], ['daffodil', 11, 9, 0.95, 14]], 5),
      hooks: ['daffodil', 'catkin', 'daffodil'], counter: vase('glass', [['daffodil', -6, 9, 0.8, -10], ['daffodil', 6, 13, 0.8, 8]], 3), ring: { base: 'twig', on: ['daffodil', 'daffodil', 'catkin'], n: 7, k: 0.66, bow: RIB.yellow }, hook: strawHat('#5a86b4', put(6, 31, symOf('daffodil'), 0.62)) }),
    tulip: () => ({ str: [TULIPS[0], TULIPS[1], TULIPS[2], TULIPS[1], TULIPS[0]], shelf: vase('jug', [[TULIPS[1], -12, 8, 1, -16], [TULIPS[0], -4, 17, 1.05, -5], [TULIPS[2], 6, 15, 1.05, 6], [TULIPS[0], 14, 6, 1, 18]], 5),
      hooks: [TULIPS[0], 'daisy', TULIPS[1]], counter: vase('glass', [[TULIPS[2], -6, 8, 0.9, -10], [TULIPS[1], 5, 12, 0.9, 7]], 3), ring: { base: 'leaf', on: [TULIPS[0], TULIPS[1], TULIPS[2]], n: 7, k: 0.66, bow: RIB.red }, hook: hungBasket([[TULIPS[0], -8, 6, 0.8, -14], [TULIPS[1], 0, 9, 0.85], [TULIPS[2], 8, 6, 0.8, 14]], RIB.green) }),
    // the cherry in flower: 1 May is the day of love in Czechia
    blossom: c => { const H = c.month === 5 ? 'heart' : 'blossom'; return { str: ['blossom', H, 'blossom', H, 'blossom'], shelf: vase('clay', [['blossom', -14, 9, 0.8], ['blossom', -7, 20, 0.85], ['blossom', 3, 13, 0.75], ['blossom', 8, 24, 0.85], ['blossom', 15, 12, 0.8]], 2),
      hooks: ['blossom', H, 'blossom'], counter: babovka(), ring: { base: 'twig', on: ['blossom'], n: 7, k: 0.68, bow: RIB.pink }, hook: c.month === 5 ? `<path d="M0 0V16" fill="none"${ink('#8a2436', 1.6)}/>${put(0, 32, symOf('heart'), 2.3)}${put(0, 17, bowTie('#f6efe2', '#8a7a62', 0.7))}` : hungBasket([['blossom', -8, 3, 0.75], ['blossom', 0, 7, 0.8], ['blossom', 8, 3, 0.75]], RIB.pink) }; },
    lilac: () => ({ str: ['lilac', 'daisy', 'lilac', 'daisy', 'lilac'], shelf: vase('glass', [['lilac', -12, 10, 1.1, -22], ['lilac', 0, 18, 1.2], ['lilac', 12, 10, 1.1, 22]], 5),
      hooks: ['lilac', 'daisy', 'lilac'], counter: honeyJar(), ring: { base: 'leaf', on: ['lilac'], n: 6, k: 0.7, bow: RIB.violet }, hook: bunch([['lilac', -9, 36, 1, 200], ['lilac', 9, 36, 1, 160], ['lilac', 0, 44, 1.05, 180]], RIB.violet) }),
    meadow: () => ({ str: ['poppy', 'daisy', 'cornflower', 'daisy', 'poppy'], shelf: vase('jug', [['cornflower', -15, 7, 0.85], ['daisy', -8, 18, 0.95], ['poppy', 1, 11, 0.95], ['cornflower', 8, 22, 0.85], ['daisy', 15, 9, 0.9]], 4),
      hooks: ['cornflower', 'poppy', 'daisy'], counter: vase('glass', [['daisy', -6, 9, 0.8], ['poppy', 5, 13, 0.75]], 3), ring: { base: 'leaf', on: ['poppy', 'daisy', 'cornflower'], n: 7, k: 0.62, bow: RIB.red }, hook: strawHat('#c8483e', put(6, 31, symOf('daisy'), 0.6) + put(-3, 33, symOf('poppy'), 0.55)) }),
    cherry: () => ({ str: ['cherry', 'cherry', 'cherry', 'cherry', 'cherry'], shelf: bowlOf([['cherry', -10, 4, 0.8, -12], ['cherry', 10, 4, 0.8, 14], ['cherry', 0, 8, 0.9]], '#5a86b4', '#22405c', '#f6f2e8'),
      hooks: ['cherry', 'daisy', 'cherry'], counter: jamJars(), ring: { base: 'leaf', on: ['cherry', 'daisy'], n: 6, k: 0.68, turn: false, bow: RIB.red }, hook: hungBasket([['cherry', -8, 3, 0.75, -10], ['cherry', 0, 7, 0.8], ['cherry', 8, 3, 0.75, 10]], RIB.red) }),
    lavender: () => ({ str: ['lavender', ['heart', '#a583cc', '#5a3c86'], 'lavender', ['heart', '#a583cc', '#5a3c86'], 'lavender'], shelf: vase('clay', [['lavender', -15, 10, 1, -26], ['lavender', -8, 18, 1.05, -14], ['lavender', 0, 22, 1.1], ['lavender', 8, 18, 1.05, 14], ['lavender', 15, 10, 1, 26]], 0),
      hooks: ['lavender', 'lavender', 'lavender'], counter: honeyJar(), ring: { base: 'twig', on: ['lavender'], n: 9, k: 0.66, bow: RIB.violet }, hook: bunch([['lavender', -11, 34, 1, 205], ['lavender', -4, 41, 1.05, 188], ['lavender', 4, 41, 1.05, 172], ['lavender', 11, 34, 1, 155]], RIB.violet) }),
    grain: () => ({ str: ['grain', 'poppy', 'grain', 'cornflower', 'grain'], shelf: vase('clay', [['grain', -15, 14, 0.95, -26], ['grain', -7, 22, 1, -12], ['poppy', 0, 9, 0.8], ['grain', 5, 25, 1, 5], ['grain', 14, 16, 0.95, 24]], 0),
      hooks: ['grain', 'grain', 'grain'], counter: loafOfBread(), ring: { base: 'straw', on: ['grain', 'poppy'], n: 7, k: 0.62, bow: RIB.red }, hook: bunch([['grain', -11, 36, 1, 205], ['grain', -4, 43, 1.05, 188], ['grain', 4, 43, 1.05, 172], ['grain', 11, 36, 1, 155]], ['#c8483e', '#6e1f18', '#b08a34']) }),
    sunflower: () => ({ str: ['sunflower', 'daisy', 'sunflower', 'daisy', 'sunflower'], shelf: vase('blue', [['sunflower', -12, 9, 1.05], ['sunflower', 1, 22, 1.25], ['sunflower', 13, 8, 1.05]], 4),
      hooks: ['sunflower', 'grain', 'sunflower'], counter: jamJars(), ring: { base: 'straw', on: ['sunflower', 'grain'], n: 7, k: 0.66, bow: RIB.green }, hook: strawHat('#6a9a4a', put(6, 31, symOf('sunflower'), 0.72)) }),
    apples: () => ({ str: ['apple', 'beech', APPLE2, 'beech', 'apple'], shelf: bowlOf([['apple', -10, 5, 0.85, -8], [APPLE2, 10, 5, 0.85, 8], ['apple', 0, 11, 0.9]]),
      hooks: ['apple', 'beech', APPLE2], counter: plateOf('<path d="M-17 -4Q-18 -13 -10 -14H11Q18 -13 17 -4Z" fill="#c98a42" stroke="#5e3212" stroke-width="1.4" stroke-linejoin="round"/><path d="M-10 -12L-6 -6M-3 -12.6L1 -6M4 -12.6L8 -6" stroke="#7a4218" stroke-width="1.6" stroke-linecap="round"/><path d="M-13 -11Q-4 -15 12 -12" fill="none" stroke="#fffaf0" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 3.4"/>'), ring: { base: 'twig', on: ['apple', 'beech'], n: 7, k: 0.56, turn: false, bow: RIB.green }, hook: hungBasket([['apple', -8, 4, 0.7], [APPLE2, 1, 8, 0.72], ['apple', 9, 4, 0.7]], RIB.green) }),
    leaves: () => ({ str: [MAPLES[0], 'beech', MAPLES[1], 'beech', MAPLES[2]], shelf: vase('clay', [[MAPLES[2], -14, 9, 1, -22], [MAPLES[1], -5, 20, 1.05, -6], ['beech', 4, 11, 0.95, 10], [MAPLES[0], 9, 23, 1.05, 8], [MAPLES[1], 16, 9, 0.95, 26]], 0),
      hooks: [MAPLES[1], 'beech', MAPLES[0]], counter: bowlOf([['mushroom', -10, 5, 0.85, -10], ['mushroom', 9, 5, 0.85, 12], ['mushroom', 0, 9, 1]], '#b8683c', '#5e2c14', '#e6b48a'), ring: { base: 'twig', on: [...MAPLES, 'beech'], n: 8, k: 0.7, bow: RIB.brown }, hook: mushroomString() }),
    rowan: () => ({ str: ['rowan', 'beech', 'rowan', 'beech', 'rowan'], shelf: vase('jug', [['rowan', -13, 9, 1, -20], ['rowan', 0, 18, 1.1], ['rowan', 13, 9, 1, 20], [MAPLES[2], 7, 23, 0.75, 12]], 2),
      hooks: ['rowan', MAPLES[2], 'rowan'], counter: jamJars(), ring: { base: 'twig', on: ['rowan'], n: 7, k: 0.7, turn: false, bow: RIB.cream }, hook: bunch([['rowan', -9, 34, 0.95, 24], ['rowan', 9, 34, 0.95, -24], ['rowan', 0, 44, 1.05]], RIB.brown) }),
    corn: () => ({ str: ['corn', MAPLES[1], 'corn', MAPLES[1], 'corn'], shelf: footShade(20) + put(-14, -13, symOf('corn'), 1.05, -10) + put(13, -13, symOf('corn'), 1.05, 10) + put(0, -11, symOf('pumpkin'), 1.2),
      hooks: ['corn', 'corn', 'corn'], counter: plateOf(put(-7, -9, symOf('corn'), 0.8, 78) + put(6, -12, symOf('corn'), 0.8, 100)), ring: { base: 'straw', on: ['corn', 'beech'], n: 7, k: 0.62, bow: RIB.brown }, hook: bunch([['corn', -9, 33, 1, 10], ['corn', 9, 33, 1, -10], ['corn', 0, 42, 1.05]], ['#a8693a', '#5a3214', '#b9a25e']) }),
    pumpkin: () => ({ str: ['pumpkin', MAPLES[2], 'pumpkin', MAPLES[2], 'pumpkin'], shelf: pumpkinBig(),
      hooks: ['grain', 'pumpkin', 'grain'], counter: footShade(20) + put(-9, -9, symOf('pumpkin'), 1.1) + put(11, -6.4, symOf('pumpkin'), 0.8), ring: { base: 'leaf', on: ['pumpkin', 'beech'], n: 7, k: 0.58, turn: false, bow: RIB.brown }, hook: hungBasket([['pumpkin', -6, 5, 0.75, -6], ['pumpkin', 7, 5, 0.75, 8]], RIB.brown) }),
    chestnut: () => ({ str: ['chestnut', 'beech', 'chestnut', 'beech', 'chestnut'], shelf: figures(),
      hooks: ['mushroom', 'chestnut', 'mushroom'], counter: bowlOf([['chestnut', -11, 3, 0.62], ['chestnut', 0, 4, 0.66, 20], ['chestnut', 11, 3, 0.62, -14], ['chestnut', -5, 10, 0.62, 8], ['chestnut', 6, 10, 0.62, -20]], '#5a86b4', '#22405c', '#f6f2e8'), ring: { base: 'twig', on: ['chestnut', 'beech'], n: 8, k: 0.56, bow: RIB.brown }, hook: mushroomString() }),
    gingerbread: c => { const love = c.month === 2; return { str: love ? ['gingerHeart', 'gingerHeart', 'gingerHeart', 'gingerHeart', 'gingerHeart'] : ['gingerHeart', 'gingerStar', 'gingerHeart', 'gingerStar', 'gingerHeart'], shelf: gingerHouse(),
      hooks: ['gingerHeart', 'spruce', love ? 'gingerHeart' : 'gingerStar'], counter: cookies(), ring: { base: 'green', on: ['gingerHeart', 'gingerStar'], n: 6, k: 0.62, turn: false, bow: RIB.red }, hook: mittens() }; },
    orange: () => ({ str: ['orange', 'spruce', 'orange', 'spruce', 'orange'], shelf: footShade(18) + candle(0, 0, 22, '#f4ead2', '#8a7a5a') + put(-11, -8, symOf('orange'), 0.85) + put(12, -7, symOf('cone'), 0.8, 14) + put(-3, -3, symOf('spruce'), 0.7, 96),
      hooks: ['orange', 'cone', 'orange'], counter: teaMug(), ring: { base: 'green', on: ['orange', 'cone'], n: 7, k: 0.56, turn: false, bow: RIB.cream }, hook: skates(), candle: [0, -22] }),
    straw: () => ({ str: ['straw', ['ball', '#c0392b'], 'straw', ['ball', '#c0392b'], 'straw'], shelf: vase('clay', [['spruce', -12, 9, 1.1, -30], ['spruce', 0, 17, 1.25], ['spruce', 12, 9, 1.1, 30], ['straw', -4, 9, 0.62], ['straw', 8, 17, 0.62]], 0),
      hooks: ['straw', 'straw', 'straw'], counter: bowlOf([['apple', -10, 5, 0.8, -8], ['apple', 10, 5, 0.8, 8], ['apple', 0, 10, 0.85]], '#b8683c', '#5e2c14', '#e6b48a'), ring: { base: 'green', on: ['straw', ['ball', '#c0392b']], n: 6, k: 0.6, turn: false, bow: RIB.red }, hook: mittens() }),
    spruce: () => ({ str: ['cone', ['ball', '#e6b040', '#8a6414'], 'cone', ['ball', '#c0392b'], 'cone'], shelf: vase('jug', [['spruce', -13, 9, 1.15, -34], ['spruce', 0, 18, 1.3], ['spruce', 13, 9, 1.15, 34], ['cone', -3, 5, 0.75], [['ball', '#c0392b'], 9, 9, 0.6]], 0),
      hooks: ['cone', 'spruce', 'cone'], counter: bowlOf([['cone', -10, 4, 0.75, -30], ['cone', 10, 4, 0.75, 30], ['cone', 0, 8, 0.85, 8]], '#6a8a5a', '#2f4a26', '#f6f2e8'), ring: { base: 'green', on: ['cone', ['ball', '#c0392b']], n: 6, k: 0.56, turn: false, bow: RIB.red }, hook: skates() }),
    snowflake: () => ({ str: ['flake', 'flake', 'flake', 'flake', 'flake'], shelf: snowGlobe(),
      hooks: ['flake', 'flake', 'flake'], counter: teaMug(), ring: { base: 'green', on: ['flake', 'cone'], n: 6, k: 0.62, turn: false, bow: RIB.blue }, hook: mittens() }),
    eggs: () => ({ str: [EGGS[0], EGGS[1], EGGS[2], EGGS[3], EGGS[0]], shelf: eggBasket(),
      hooks: [EGGS[1], 'catkin', EGGS[2]], counter: lambCake(), ring: { base: 'twig', on: [EGGS[0], 'catkin', EGGS[1], EGGS[2]], n: 7, k: 0.62, bow: RIB.yellow }, hook: pomlazka() }),
  };
  // the motif of each month's weeks (days 1–7, 8–14, 15–21, 22–28, the rest): five different ones in a month, and the
  // first week of a month never repeats the last days of the one before
  const MOTIF_OF = [null,
    ['straw', 'snowflake', 'orange', 'spruce', 'gingerbread'], ['snowflake', 'gingerbread', 'spruce', 'orange', 'catkins'],
    ['catkins', 'primrose', 'daffodil', 'tulip', 'blossom'], ['primrose', 'daffodil', 'catkins', 'tulip', 'blossom'], ['blossom', 'lilac', 'tulip', 'meadow', 'cherry'],
    ['meadow', 'cherry', 'lavender', 'grain', 'sunflower'], ['meadow', 'cherry', 'grain', 'lavender', 'sunflower'], ['grain', 'sunflower', 'lavender', 'meadow', 'apples'],
    ['rowan', 'apples', 'corn', 'chestnut', 'leaves'], ['pumpkin', 'leaves', 'chestnut', 'rowan', 'corn'], ['pumpkin', 'rowan', 'chestnut', 'corn', 'leaves'],
    ['gingerbread', 'orange', 'straw', 'spruce', 'snowflake']];
  // the last year in which this date has already come (a room and its photos carry no year): for the moving feasts
  function yearOf(c) {
    if (c.year) return c.year;
    const d = new Date(), y = d.getFullYear();
    return c.month > d.getMonth() + 1 || (c.month === d.getMonth() + 1 && c.day > d.getDate()) ? y - 1 : y;
  }
  const dayIn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 86400000);
  // Easter Sunday (Gauss, Gregorian) as a day number
  function easterDay(y) {
    const a = y % 19, b = Math.floor(y / 100), e = y % 100, f = Math.floor((b + 8) / 25), h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - f + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(e / 4) - h - e % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return dayIn(y, Math.floor(n / 31), n % 31 + 1);
  }
  // how many advent candles burn: the fourth Sunday of Advent is the last one before 25 December
  function adventLit(c) {
    const y = yearOf(c), eve = dayIn(y, 12, 24), fourth = eve - (eve + 4) % 7, t = dayIn(y, 12, c.day);   // day 0 was a Thursday
    return Math.max(0, Math.min(4, 4 + Math.floor((t - fourth) / 7)));
  }
  // what a holiday puts in place of the motif's things, the first one of the list that is on
  const FEASTS = [
    ['narozeniny', () => ({ str: ['#c0392b', '#e6b040', '#4f7fa8', '#3f8f86', '#e58aa6', '#c0392b'].map(c => ['flag', c]), shelf: cake(), glow: [[-8, -31], [0, -32], [8, -31]], counter: babovka(), hook: balloons() })],
    ['silvestr', () => ({ str: ['#e6b040', '#c0392b', '#4f7fa8', '#e6b040', '#3f8f86'].map(c => ['streamer', c]), shelf: toast(), counter: cookies() })],
    ['vanoce', () => ({ shelf: nativity(), counter: cookies() })],
    ['advent', c => { const w = adventWreath(adventLit(c)); return { shelf: w.s, glow: w.glow }; }],
    ['velikonoce', () => MOTIFS.eggs()],
    ['masopust', () => ({ str: ['#c0392b', '#e6b040', '#3f8f86', '#4f7fa8', '#c0392b'].map(c => ['streamer', c]), shelf: mask(), counter: doughnuts() })],
    ['carodejnice', () => ({ shelf: hatOn(), hook: broom() })],
    ['dusicky', () => ({ shelf: graveCandle(), glow: [[-9, -26]] })],
  ];
  const xmasTime = c => c.month === 12 || (c.month === 1 && c.day <= 6);
  function decorOf(c) {
    if (!c.month) return null;   // a scene without a date (an old photo, the help): the bare room
    let q = (MOTIFS[(MOTIF_OF[c.month] || [])[c.week]] || MOTIFS.catkins)(c);
    if (c.month === 3 || c.month === 4) { const d = easterDay(yearOf(c)) - dayIn(yearOf(c), c.month, c.day); if (d <= 7 && d >= -1) q = MOTIFS.eggs(); }   // from Palm Sunday
    if (q.candle) q.glow = [q.candle];
    const f = FEASTS.find(([id]) => c.hol.includes(id));
    if (f) q = Object.assign(q, { glow: null }, f[1](c));
    return q;
  }
  // a night scene leaves the window glass bright (light()), so what hangs before the glass is drawn after the light with
  // its colours multiplied by the night's blue here
  const NIGHT = [62, 76, 134];
  const nightInk = s => s.replace(/"#([0-9a-f]{6}|[0-9a-f]{3})"/gi, (_, h) => { const x = h.length === 3 ? h.replace(/./g, '$&$&') : h; return '"#' + NIGHT.map((n, i) => Math.round(parseInt(x.slice(i * 2, i * 2 + 2), 16) * n / 255).toString(16).padStart(2, '0')).join('') + '"'; });
  const lit = (c, dec, lamp) => c.ph === 'night' ? lamp + nightInk(dec) : dec + lamp;
  const SHELF = { x: 352, y: 236 }, COUNTER = { x: 238, y: 323 };
  // the small wall shelf right of the window with two books: the living room's place for one seasonal thing
  const wallShelf = () => '<path d="M306 240V252Q312 250 316 240M382 240V252Q376 250 372 240" fill="#6b4426" stroke="#4a2e18" stroke-width="1.4" stroke-linejoin="round"/><rect x="298" y="235" width="94" height="7" rx="1.6" fill="#9a6a3a" stroke="#4a2e18" stroke-width="1.6"/>' +
    '<g stroke="#4a2e18" stroke-width="1.3" stroke-linejoin="round"><rect x="303" y="207" width="8" height="28" rx="1" fill="#5f8580"/><rect x="311" y="211" width="7" height="24" rx="1" fill="#b5553c"/><path d="M319.4 212L325 210.4L330.6 234L325 235Z" fill="#d9b24a"/></g><path d="M305 213H309M305 228H309M312.6 216.4H316.6" stroke="#f3e6d2" stroke-width="1.4"/>';
  // the decorations of a place: s = the drawing, glow = the flames over it
  function seasonalDecor(c, place) {
    const q = decorOf(c);
    if (!q) return { s: '', glow: '' };
    if (place === 'living') return { s: garland(79, 68, 181, 68, 11, q.str, { fir: xmasTime(c), k: 0.95 }) + put(SHELF.x + 6, SHELF.y, q.shelf) + (c.hol.includes('mikulas') ? stocking() : ''),
      glow: (q.glow || []).map(([x, y]) => halo(SHELF.x + 6 + x, SHELF.y + y, c)).join('') };
    if (place === 'kitchen') return { s: [262, 312, 362].map((x, i) => `<path d="M${x} 193v3a3 3 0 1 0 3 3" fill="none"${ink('#3e3a36', 1.7)}/><path d="M${x} 201.6V207" fill="none"${ink('#6b4a26', 1.1)}/>${put(x, 218, symOf(q.hooks[i]), 1.32)}`).join('') + put(COUNTER.x, COUNTER.y, q.counter), glow: '' };
    return { s: (c.open ? '' : wreath(q.ring)) + put(314, 170, q.hook), glow: '' };
  }
  // a candle's flame at (x, y), with a soft shine in the evening and at night
  const halo = (x, y, c) => (c.ph === 'evening' || c.ph === 'night' ? `<circle cx="${r1(x)}" cy="${r1(y - 4)}" r="15" fill="#ffc94a" opacity=".22"/>` : '') + `<path d="M${r1(x)} ${r1(y + 1)}q-4-5.4 0-11q4 5.6 0 11z" fill="#ffb52e"/><path d="M${r1(x)} ${r1(y)}q-1.8-3 0-6q1.8 3 0 6z" fill="#fff0b0"/>`;
  // St Nicholas' stocking (5 December) hanging from the shelf's edge
  const stocking = () => put(384, 246, '<path d="M0 -4V2" fill="none" stroke="#6b4a26" stroke-width="1.4"/><path d="M-6 4H7V22L14 28Q16 35 8 36L-4 30Q-7 28 -6 24Z" fill="#c0392b" stroke="#6a1a10" stroke-width="1.5" stroke-linejoin="round" transform="scale(-1 1)"/><rect x="-9" y="0" width="17" height="7" rx="2.6" fill="#f6f1e6" stroke="#8a7a62" stroke-width="1.2"/>', 0.9);

  /* ---------- the Christmas tree (10 December – 6 January) in the corner left of the window, its pot on the floor ---------- */
  // drawn round (41, 402) = the foot of the pot, then put at TREE.x, TREE.y in the size TREE.k
  const TREE = { x: 62, y: 448, k: 1.6, w: 118 };
  const treeUp = (month, day) => (month === 12 && day >= 10) || (month === 1 && day <= 6);
  // the balls [x, y, colour index]; the lights
  const TREE_BALLS = [[30, 350, 0], [54, 372, 1], [44, 326, 2], [20, 378, 1], [58, 347, 0], [36, 375, 2], [67, 384, 0], [41, 352, 1], [32, 329, 1], [51, 334, 0], [46, 390, 0]];
  const TREE_LIGHTS = [[41, 306], [33, 320], [50, 318], [27, 341], [47, 343], [58, 357], [20, 363], [44, 364], [30, 366], [12, 385], [28, 388], [57, 385], [65, 375]];
  function xmasTree(c) {
    const white = c.treeDecor === 'white', cols = white ? ['#fff9e8', '#f0e2b8', '#e8eef2'] : ['#c0392b', '#e6b040', '#3f78a8'], line = white ? '#b39a62' : '#5a2a1a';
    // a tier: the core triangle, then the boughs with drooping tips over its hem, needles and a shade under the tier above
    const tier = (ay, by, w, core, n, col) => {
      let hem = '', nd = '', hi = '';
      const B = by + 3, W = w + 3;
      for (let i = 0; i < n; i++) { const x1 = 41 + W - 2 * W * (i + 1) / n, xm = 41 + W - 2 * W * (i + 0.5) / n, low = B + 3 - Math.abs(xm - 41) / W * 4; hem += `Q${r1(xm + 1.6)} ${r1(low + 1.6)} ${r1(xm)} ${r1(low + 2.4)}Q${r1(xm - 1.4)} ${r1(low - 1)} ${r1(x1)} ${r1(B - 3 - (i === n - 1 ? -1.6 : 1))}`; }
      for (let r = 0; r < 4; r++) for (let i = 0; i <= r + n - 3; i++) {
        const t = (r + 0.9) / 4.4, m = r + n - 3 || 1, u = i / m * 2 - 1, x = 41 + u * W * t * 0.84, y = ay + (by - ay) * t + 2 + Math.abs(u) * 1.5;
        nd += `M${r1(x)} ${r1(y)}l${r1(-2.2 + u * 1.6)} 5M${r1(x)} ${r1(y)}l${r1(2.2 + u * 1.6)} 5`; if ((i + r) % 2) hi += `M${r1(x + u)} ${r1(y + 1)}l${r1(u * 3.6)} 3.6`;
      }
      return `<path d="${core}" fill="#2a5a34" stroke="#1b3f24" stroke-width="1.4" stroke-linejoin="round"/><path d="M41 ${ay}Q${r1(41 + W * 0.42)} ${r1(ay + (by - ay) * 0.62)} ${r1(41 + W)} ${r1(B - 1)}${hem}Q${r1(41 - W * 0.42)} ${r1(ay + (by - ay) * 0.62)} 41 ${ay}Z" fill="${col}" stroke="#1b3f24" stroke-width="1.4" stroke-linejoin="round"/>` +
        `<path d="${nd}" fill="none" stroke="#24502e" stroke-width="1.1" stroke-linecap="round"/><path d="${hi}" fill="none" stroke="#6fa874" stroke-width="1.1" stroke-linecap="round"/>`;
    };
    let s = '<ellipse cx="42" cy="401" rx="25" ry="4" fill="#000000" opacity=".18"/><rect x="37.6" y="382" width="6.8" height="10" fill="#6a4426" stroke="#3a2412" stroke-width="1.2"/><path d="M29 389H53L49.6 402H32.4Z" fill="#b8683c" stroke="#5e2c14" stroke-width="1.3" stroke-linejoin="round"/><rect x="27" y="386" width="28" height="5" rx="1.4" fill="#cc7c4c" stroke="#5e2c14" stroke-width="1.2"/><path d="M34 394L35 400" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".35"/>';
    s += tier(338, 384, 34, 'M41 338L75 384H7Z', 7, '#33693d') + tier(314, 358, 29, 'M41 314L70 358H12Z', 6, '#397244') + tier(290, 334, 22, 'M41 290L66 334H16Z', 5, '#407c4b');
    // the bead chains follow the boughs across the tree
    const bead = 'M30 314Q41 323 52 314M23 342Q41 355 59 342M18 367Q41 384 64 367';
    s += `<path d="${bead}" fill="none" stroke="${line}" stroke-width="2.6" stroke-linecap="round" opacity=".55"/><path d="${bead}" fill="none" stroke="${white ? '#fffaf0' : '#f0cc62'}" stroke-width="1.9" stroke-linecap="round" stroke-dasharray=".1 2.7"/>`;
    s += TREE_BALLS.map(([x, y, i]) => `<path d="M${x} ${y - 6}v2" stroke="${line}" stroke-width=".9"/><circle cx="${x}" cy="${y}" r="4" fill="${cols[i]}" stroke="${line}" stroke-width=".8"/><path d="M${x - 2.4} ${y - 1}q.6 -1.8 2.2 -2" fill="none" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity=".8"/>`).join('');
    s += TREE_LIGHTS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#ffe9a0" stroke="#a8781e" stroke-width=".5"/>`).join('');
    s += `<g transform="translate(41 285)"><path d="${starPath(8.4, 3.7)}" fill="#ffd45a" stroke="#a8781e" stroke-width="1.1" stroke-linejoin="round"/><path d="M0 -5.4L-1.4 -1.6" stroke="#fff6cc" stroke-width="1.1" stroke-linecap="round"/></g>`;
    const T = q => `<g transform="translate(${r1(TREE.x - 41 * TREE.k)} ${r1(TREE.y - 402 * TREE.k)}) scale(${TREE.k})">${q}</g>`;
    const sway = q => `<g class="kx-tree" style="transform-origin:${TREE.x}px ${TREE.y}px">${q}</g>`;   // kx-on-tree: a tap sways it once
    s = sway(T(s));
    // the presents, from Christmas Eve
    if (c.month === 1 || c.day >= 24) {
      const gift = (x, y, w, h, col, ln, rib) => put(x, y, `<ellipse cx="0" cy="0" rx="${w * 0.56}" ry="3" fill="#000000" opacity=".16"/><rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" rx="1.6" fill="${col}" stroke="${ln}" stroke-width="1.6" stroke-linejoin="round"/><path d="M0 0V${-h}M${-w / 2} ${r1(-h * 0.52)}H${w / 2}" stroke="${rib}" stroke-width="3.6"/>`) + put(x, y - h - 1, bowTie(rib, ln, 0.72));
      s += gift(97, 447, 27, 21, '#4f7fa8', '#22405c', '#f3e6d2') + gift(23, 453, 25, 17, '#c8483e', '#6e1f18', '#f0cc62') + gift(76, 459, 20, 13, '#6a9a4a', '#2f5226', '#f3e6d2');
    }
    const lit = c.ph === 'evening' || c.ph === 'night';
    return { s, glow: lit ? sway(T(TREE_LIGHTS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#ffd27a" opacity=".3"/><circle cx="${x}" cy="${y}" r="1.7" fill="#fff0b8"/>`).join(''))) + `<circle cx="${TREE.x}" cy="${r1(TREE.y - 117 * TREE.k)}" r="24" fill="#ffd27a" opacity=".16"/>` : '' };
  }
  const AC = { fab: '#c9973e', dark: '#a87a2c', light: '#ddb25e', line: '#6a4a1e' };   // the armchair's mustard fabric
  const armchair = () => `<g stroke="${AC.line}" stroke-width="2.5" stroke-linejoin="round"><rect x="282" y="464" width="10" height="18" fill="#5a3a1e"/><rect x="378" y="464" width="10" height="18" fill="#5a3a1e"/>` +
    `<path d="M290 406V314Q290 288 332 288Q374 288 374 314V406Z" fill="${AC.dark}"/><rect x="270" y="404" width="128" height="64" rx="10" fill="${AC.fab}"/>` +
    `<path d="M286 406Q286 392 300 392H364Q378 392 378 406V418H286Z" fill="${AC.light}"/>` +
    `<path d="M262 470V368Q262 350 279 350Q296 350 296 368V470Z" fill="${AC.fab}"/><path d="M368 470V368Q368 350 384 350Q400 350 400 368V470Z" fill="${AC.fab}"/></g>` +
    `<g fill="${AC.line}"><circle cx="314" cy="324" r="2.4"/><circle cx="350" cy="324" r="2.4"/><circle cx="332" cy="352" r="2.4"/><circle cx="314" cy="376" r="2.4"/><circle cx="350" cy="376" r="2.4"/></g>`;
  // the right curtain tented over her (room option hide: 'curtain'): the same gingham (pattern id g, room units, so the
  // checks run on), folds pulled from the ear points, a shadow on the far side and under the lifted hem
  function curtainTent(g) {
    const e = HIDE_ROOM.curtain.edge;
    return `<path d="M162 292Q200 324 240 296" fill="none" stroke="#000" stroke-width="5" opacity=".1" stroke-linecap="round"/><path d="${e}Z" fill="url(#${g})"/>` +
      '<path d="M226 194Q244 236 240 290Q232 296 224 299Q234 244 218 196Z" fill="#6a2a1a" opacity=".16"/><path d="M168 214Q160 250 164 286" stroke="#fff" stroke-width="4" fill="none" opacity=".25" stroke-linecap="round"/>' +
      '<g fill="none" stroke="#9a4a3a" stroke-linecap="round"><path d="M181 165Q186 142 190 122M219 164Q216 142 214 122M187 174Q200 186 213 174M178 196Q186 230 182 280M222 196Q216 236 222 286" stroke-width="1.4" opacity=".55"/>' +
      `<path d="${e}" stroke-width="1.5"/></g>`;
  }
  // the knitted throw over the armchair (always there): over the back, the seat and the seat front, a fringe; hide:
  // a dome on the seat where she lies under it (HIDE_ROOM.blanket)
  const BL = { fab: '#8fa9c6', top: '#a5bdd6', low: '#7891b0', line: '#4f6688', stripe: '#f3e6d2', thin: '#c8574a' };
  function blanket(hide) {
    const band = (x0, x1, y, w) => `<path d="M${x0} ${y}H${x1}" stroke="${BL.stripe}" stroke-width="${w}"/><path d="M${x0} ${y + w / 2 + 1.5}H${x1}" stroke="${BL.thin}" stroke-width="1.4"/>`;
    let s = `<g stroke="${BL.line}" stroke-width="2" stroke-linejoin="round"><path d="M298 396L301 304Q302 285 332 284Q362 285 363 304L366 396Z" fill="${BL.fab}"/>` +
      `<path d="M296 394L368 394L371 420L293 420Z" fill="${BL.top}"/><path d="M293 420L371 420L370 448Q352 451 334 454Q314 459 296 462Z" fill="${BL.low}"/>` +
      `<path d="M301 304Q302 285 332 284Q362 285 363 304Q348 300 332 312Q316 300 301 304Z" fill="${BL.low}"/></g>`;
    s += `<g>${band(301, 363, 326, 5)}${band(300, 365, 360, 5)}${band(295, 369, 406, 3)}</g><path d="M294 434L370 430" stroke="${BL.stripe}" stroke-width="4"/><path d="M294 437.5L370 433.5" stroke="${BL.thin}" stroke-width="1.4"/>` +
      `<path d="M306 292Q332 286 358 292" stroke="#fff" stroke-width="2.5" fill="none" opacity=".35" stroke-linecap="round"/><path d="M318 318Q314 350 318 390M346 318Q350 352 346 390M312 424Q310 440 314 456" stroke="${BL.line}" stroke-width="1.3" fill="none" opacity=".45" stroke-linecap="round"/>` +
      `<path d="${Array.from({ length: 15 }, (_, i) => { const x = 298 + i * 5, y = 462 - (x - 296) * 0.2; return `M${x} ${r1(y - 0.5)}l${i % 2 ? 1 : -1} 7`; }).join('')}" stroke="${BL.line}" stroke-width="2.2" stroke-linecap="round"/>`;
    if (!hide) return s;
    const e = HIDE_ROOM.blanket.edge;
    const id = nid();
    return s + `<defs><clipPath id="${id}"><path d="${e}Z"/></clipPath></defs><path d="${e}Z" fill="${BL.fab}"/><g clip-path="url(#${id})">` +
      `<path d="M350 380C364 384 372 402 370 420H352C356 402 356 390 350 380Z" fill="${BL.line}" opacity=".22"/><path d="M286 404Q330 386 376 404" fill="none" stroke="${BL.stripe}" stroke-width="5"/><path d="M286 408Q330 390 376 408" fill="none" stroke="${BL.thin}" stroke-width="1.4"/>` +
      `<path d="M298 392Q302 372 316 370M334 380Q342 384 350 384" stroke="#fff" stroke-width="3" fill="none" opacity=".35" stroke-linecap="round"/></g><path d="${e}" fill="none" stroke="${BL.line}" stroke-width="2"/>` +
      `<path d="M330 376Q326 396 330 418" stroke="${BL.line}" stroke-width="1.3" fill="none" opacity=".4" stroke-linecap="round"/>`;
  }
  // the hall's garden door standing open: the garden in the doorway, the leaf seen nearly from its edge at the hinges
  function hallOpen(c) {
    return `<rect x="124" y="148" width="112" height="256" fill="#5a3a20"/>${view(c, 152, 156, 76, 242)}<g stroke="#3f5a3e" stroke-width="2" stroke-linejoin="round"><path d="M132 156L152 164V404H132Z" fill="#5d7f5a"/><path d="M136 178L147 182V262L136 260ZM136 276L147 278V388L136 384Z" fill="none"/><circle cx="148" cy="296" r="3" fill="#d9b24a" stroke="#7a5a1a"/></g><rect x="118" y="398" width="124" height="8" fill="#9a958a"/>`;
  }
  // the tall wardrobe in the hall, left of the door (one door hinged on the left, a hat box on top); ajar: the door
  // swung a little towards you and the dark gap HIDE_ROOM.wardrobe.gap open by its free edge
  function wardrobe(ajar) {
    const [gx0, gy0, gx1, gy1] = HIDE_ROOM.wardrobe.gap;
    let s = '<g stroke="#4a2e18" stroke-width="2.5" stroke-linejoin="round"><path d="M40 126V112Q40 106 60 106Q80 106 80 112V126Z" fill="#c0503a"/><path d="M38 112Q60 104 82 112" fill="none"/>' +
      '<rect x="22" y="136" width="94" height="258" fill="#9a6a3a"/><rect x="16" y="124" width="106" height="14" rx="3" fill="#b07c46"/><rect x="20" y="392" width="98" height="14" fill="#7a4f2a"/></g>' +
      '<path d="M60 108V126" stroke="#e6b040" stroke-width="3"/>';
    if (!ajar) return s + '<g stroke="#4a2e18" stroke-linejoin="round"><rect x="30" y="148" width="78" height="236" rx="2" fill="#b07c46" stroke-width="2.5"/>' +
      '<rect x="38" y="158" width="62" height="96" rx="3" fill="#a87442" stroke="#7a4f2a" stroke-width="2"/><rect x="38" y="266" width="62" height="108" rx="3" fill="#a87442" stroke="#7a4f2a" stroke-width="2"/></g>' +
      '<circle cx="101" cy="262" r="3.6" fill="#d9b24a" stroke="#7a5a1a" stroke-width="1.2"/><path d="M44 164V246" stroke="#c99252" stroke-width="3" opacity=".6"/>';
    return s + `<rect x="30" y="${gy0}" width="${gx1 - 30}" height="${gy1 - gy0}" fill="#120c08"/><path d="M${gx0} ${gy0 + 8}H${gx1}" stroke="#3a2a1e" stroke-width="2"/>` +
      `<path d="M96 156l6 6M100 162Q104 200 102 250L${gx1} 252V162Z" fill="#2a2630" stroke="#1a1612" stroke-width="1.5"/><path d="M${gx0} ${gy1 - 6}H${gx1}" stroke="#2a1c12" stroke-width="3"/>` +
      '<g stroke="#4a2e18" stroke-linejoin="round"><path d="M30 148L80 141L80 391L30 384Z" fill="#b07c46" stroke-width="2.5"/><path d="M80 141L85 142L85 390L80 391Z" fill="#c99252" stroke-width="2"/>' +
      '<path d="M37 158L73 153L73 253L37 254Z" fill="#a87442" stroke="#7a4f2a" stroke-width="2"/><path d="M37 266L73 265L73 378L37 374Z" fill="#a87442" stroke="#7a4f2a" stroke-width="2"/></g>' +
      '<circle cx="75" cy="262" r="3.6" fill="#d9b24a" stroke="#7a5a1a" stroke-width="1.2"/><path d="M42 164V246" stroke="#c99252" stroke-width="3" opacity=".6"/>';
  }
  // a heap of autumn leaves, its foot (x, y), size k (88 · k wide, 34 · k tall), the same leaves for the same seed
  const LEAF_COL = ['#d98a2b', '#c0552c', '#e6b040', '#b5631c', '#a8432a', '#d9a03a'];
  const leafShape = (x, y, k, a, col) => `<path d="M-7 0Q0 -5 7 0Q0 5 -7 0Z" transform="translate(${r1(x)} ${r1(y)}) rotate(${Math.round(a)}) scale(${r2(k)})" fill="${col}" stroke="${IO}" stroke-width="${r2(1.1 / k)}"/>`;
  function leafHeap(x, y, k, seed) {
    let sd = seed * 7919 + 13;
    const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280, L = [];
    for (let i = 0; i < 58; i++) {
      const u = rnd() * 2 - 1, top = 32 * (1 - u * u), v = Math.sqrt(rnd());
      L.push([x + u * 42 * k, y - 4 * k - (1 - v) * top * k, (1.4 + rnd() * 0.7) * k, rnd() * 180, LEAF_COL[i % LEAF_COL.length]]);
    }
    L.sort((a, b) => a[1] - b[1]);
    return `<ellipse cx="${x}" cy="${y}" rx="${r1(46 * k)}" ry="${r1(5 * k)}" fill="#000" opacity=".14"/><path d="M${r1(x - 44 * k)} ${y}Q${r1(x - 30 * k)} ${r1(y - 38 * k)} ${x} ${r1(y - 36 * k)}Q${r1(x + 30 * k)} ${r1(y - 38 * k)} ${r1(x + 44 * k)} ${y}Z" fill="#8f4f1f" stroke="${IO}" stroke-width="1.6"/>` +
      L.map(q => leafShape(...q)).join('');
  }
  // a thing of the room that the UI can move by a class on the room's container (see the CSS: kx-on-…)
  const grp = (cls, ox, oy, inner) => `<g class="${cls}" style="transform-origin:${ox}px ${oy}px">${inner}</g>`;
  // three folds across the rug after she ran over it (class kx-on-ruff), each a light and a dark strip clipped to it
  function rugFolds() {
    const id = nid(), strip = (x, a, b, bow) => `M${x + a} 474Q${x + a + bow} 534 ${x + a - 4} 594H${x + b - 4}Q${x + b + bow} 534 ${x + b} 474Z`;
    const folds = [[236, 15], [282, 13], [322, 10]], edge = x => 46 * Math.sqrt(1 - ((x - 200) / 172) ** 2);
    // the rug's edge pushed up and out where a fold ends
    const bumps = folds.map(([x, w]) => [-1, 1].map(k => { const a = x - w * 1.2, b = x + w * 1.2, y = v => r1(534 + k * (edge(v) - 1)); return `M${a} ${y(a)}Q${x} ${r1(y(x) + k * (k < 0 ? 17 : 10))} ${b} ${y(b)}Z`; }).join('')).join('');
    return `<g class="kx-rugFolds" opacity="0"><path d="${bumps}" fill="#5f8580" stroke="#4d6e6a" stroke-width="2"/><clipPath id="${id}"><ellipse cx="200" cy="534" rx="172" ry="46"/><path d="${bumps}"/></clipPath><g clip-path="url(#${id})">` +
      folds.map(([x, w]) => `<path d="${strip(x, -w, 0, 11)}" fill="#fff" opacity=".26"/><path d="${strip(x, 0, w * 1.2, 11)}" fill="#1d2f2c" opacity=".4"/><path d="M${x} 474Q${x + 11} 534 ${x - 4} 594" fill="none" stroke="#35504c" stroke-width="2" opacity=".8"/>`).join('') + '</g></g>';
  }
  const rug = () => '<ellipse cx="200" cy="534" rx="172" ry="46" fill="#5f8580"/><g fill="none"><ellipse cx="200" cy="534" rx="154" ry="39" stroke="#7fa39d" stroke-width="7"/><ellipse cx="200" cy="534" rx="122" ry="29" stroke="#c9b38a" stroke-width="5"/><ellipse cx="200" cy="534" rx="88" ry="19" stroke="#7fa39d" stroke-width="6"/><ellipse cx="200" cy="534" rx="172" ry="46" stroke="#4d6e6a" stroke-width="2"/></g>';
  // the garden beds in one row along the bottom (y 508–580): 4 wide ones, or 6 narrower ones that end at x 330, so the
  // camera button in the scene's bottom right corner covers none of them
  function bedSpots(n) {
    const six = n === 6, w = six ? 48 : 86, gap = six ? 6 : 10, x0 = six ? 12 : 16;
    return Array.from({ length: six ? 6 : 4 }, (_, i) => ({ x: x0 + i * (w + gap) + w / 2, y: 566, w }));
  }
  // an empty group right on the wall, behind everything that stands before it: the UI draws her shadow into it
  // (never on the window glass, whose outline is given)
  const wallOf = glass => { const id = nid(); return `<clipPath id="${id}"><path clip-rule="evenodd" d="M-800 -800H1200V900H-800Z${glass}"/></clipPath><g clip-path="url(#${id})"><g class="kx-wall"></g></g>`; };
  const PLACES = {
    living: {
      spots: { rug: { x: 200, y: 534 }, bed: { x: 316, y: 562 }, window: { x: 130, y: 268 }, chair: { x: 332, y: 396 }, sun: sunPatch(0.5),
        curtain: { x: 198, y: 268 },   // on the sill behind the right curtain (hideCurtain)
        blanket: { x: 326, y: 404 } }, // under the armchair blanket (hideBlanket)
      draw(c) {
        const g = nid();
        let s = `<defs>${gingham(g)}</defs>` + wallFill('#ead7b6') + panelling() + frameWin(c, GX, GY, GW, GH);
        s += `<path d="M34 66H226" stroke="#5a3a20" stroke-width="5" stroke-linecap="round"/><g fill="url(#${g})" stroke="#9a4a3a" stroke-width="1.5">${grp('kx-curtL', 57, 66, '<path d="M38 66H76C72 120 66 170 70 218C74 250 68 288 60 300H40C36 230 34 150 38 66Z"/>')}${grp('kx-curtR', 203, 66, '<path d="M222 66H184C188 120 194 170 190 218C186 250 192 288 200 300H220C224 230 226 150 222 66Z"/>')}</g>`;
        if (c.hide === 'curtain') s += curtainTent(g);
        s += grp('kx-pic', 261, 96, '<rect x="234" y="96" width="54" height="46" fill="#6b4426"/><rect x="239" y="101" width="44" height="36" fill="#bfe0f0"/><path d="M239 128q20-10 44-4v13h-44z" fill="#79ad5e"/><g fill="#efe4cc"><rect x="252" y="114" width="20" height="10"/><rect x="263" y="105" width="5" height="11"/></g><path d="M250 115h24l-3-4h-18zM262 106h7l-3.5-5z" fill="#a8513a"/>');
        s += wallOf(`M76 ${GY}C72 120 66 170 70 218C73 242 71 262 66 ${GY + GH}H194C189 262 187 242 190 218C194 170 188 120 184 ${GY}Z`) + wallShelf() + hangLamp(232, c.ph === 'evening') + planks() + grp('kx-rug', 200, 534, rug() + rugFolds());
        // the sun patch only under a clear sky (stronger on a hot day), the moonlight only on a clear night
        if ((c.ph === 'day' || c.ph === 'morning') && c.wx === 'clear') s += panes(sunX0(c.sunX), c.ph === 'morning' ? '#ffd79a' : '#fff1b8', (c.ph === 'morning' ? 0.42 : 0.5) + (c.heat ? 0.14 : 0));
        s += armchair() + blanket(c.hide === 'blanket');
        const tree = c.tree ? xmasTree(c) : { s: '', glow: '' }, dec = seasonalDecor(c, 'living');
        s += lit(c, tree.s + dec.s, light(c, 232, 66));
        if (c.ph === 'night' && c.wx === 'clear') s += panes(150, '#bcd0ff', 0.12);
        return s + tree.glow + dec.glow;
      },
    },
    kitchen: {
      spots: { bowl: { x: 64, y: 472 }, water: { x: 44, y: 566 }, counter: { x: 282, y: 322 }, window: { x: 116, y: 254 } },
      draw(c) {
        const g = nid();
        let s = `<defs>${gingham(g)}</defs>` + wallFill('#efe1c0');
        s += '<rect x="214" y="246" width="186" height="78" fill="#f4f1ea"/><path d="' + Array.from({ length: 8 }, (_, i) => `M${222 + i * 24} 246V322`).join('') + 'M214 270H400M214 296H400" stroke="#c9d6dc" stroke-width="2"/><g fill="#5f8fb4">' +
          Array.from({ length: 7 }, (_, i) => `<circle cx="${234 + i * 24}" cy="258" r="2.4"/><circle cx="${234 + i * 24}" cy="309" r="2.4"/>`).join('') + '</g>';
        s += frameWin(c, 56, 96, 120, 148);
        s += `<path d="M48 176H184" stroke="#5a3a20" stroke-width="4" stroke-linecap="round"/><path d="M52 176H180V240Q170 248 160 240Q150 248 140 240Q130 248 120 240Q110 248 100 240Q90 248 80 240Q70 248 60 240Q56 244 52 240Z" fill="url(#${g})" stroke="#9a4a3a" stroke-width="1.5"/>`;
        s += wallOf('M56 96H176V176H56Z') + '<rect x="230" y="184" width="164" height="9" rx="2" fill="#8a5a32"/><g stroke="#4a3a2a" stroke-width="1.5"><rect x="240" y="156" width="20" height="28" rx="4" fill="#e9d6b0"/><rect x="240" y="152" width="20" height="6" rx="2" fill="#c0503a"/><rect x="266" y="162" width="18" height="22" rx="4" fill="#cfe3ea"/><rect x="266" y="158" width="18" height="6" rx="2" fill="#3f78a8"/><rect x="290" y="150" width="22" height="34" rx="5" fill="#f4e6c8"/><rect x="290" y="146" width="22" height="6" rx="2" fill="#7fbf9a"/></g>' +
          '<g fill="#f6f2ea" stroke="#9aa8ad" stroke-width="2"><circle cx="336" cy="166" r="17"/><circle cx="366" cy="168" r="15"/></g><g fill="none" stroke="#5f8fb4" stroke-width="1.6"><circle cx="336" cy="166" r="11"/><circle cx="366" cy="168" r="9"/></g>';
        s += hangLamp(306, c.ph === 'evening');
        s += '<rect x="-800" y="400" width="2000" height="200" fill="#c4744c"/><path d="';
        for (let y = 400, r = 0; y < 600; y += 50, r++) for (let x = (r % 2) * 50 - 800; x < 1200; x += 100) s += `M${x} ${y}h50v50h-50z`;
        s += '" fill="#b0623e"/><path d="' + Array.from({ length: 41 }, (_, i) => `M${i * 50 - 800} 400V600`).join('') + Array.from({ length: 4 }, (_, i) => `M-800 ${450 + i * 50}H1200`).join('') + '" stroke="#8a4a2e" stroke-width="2"/><rect x="-800" y="396" width="2000" height="10" fill="#7a4a2e"/>';
        // the counter: cabinets, worktop, stove with a pot
        s += '<g stroke="#4f6a52" stroke-width="2.5" stroke-linejoin="round"><rect x="222" y="336" width="98" height="68" fill="#8fae94"/><rect x="230" y="344" width="38" height="52" rx="3" fill="#9dbca2"/><rect x="274" y="344" width="38" height="52" rx="3" fill="#9dbca2"/></g><g fill="#d9b24a"><circle cx="262" cy="370" r="3"/><circle cx="280" cy="370" r="3"/></g>' +
          '<rect x="320" y="336" width="80" height="68" fill="#e9e4da" stroke="#6f7a80" stroke-width="2.5"/><rect x="328" y="352" width="64" height="44" rx="4" fill="#3a3f44"/><rect x="336" y="360" width="48" height="22" rx="3" fill="#6f7a80"/><g fill="#3a3f44"><circle cx="336" cy="344" r="3"/><circle cx="352" cy="344" r="3"/><circle cx="368" cy="344" r="3"/><circle cx="384" cy="344" r="3"/></g>' +
          '<rect x="214" y="322" width="186" height="15" rx="3" fill="#b98552" stroke="#6b4426" stroke-width="2"/><ellipse cx="344" cy="321" rx="14" ry="3" fill="#2f3438"/><ellipse cx="380" cy="321" rx="14" ry="3" fill="#2f3438"/>' +
          '<path d="M364 318V292H398V318Z" fill="#c0503a" stroke="#6a1a10" stroke-width="2"/><path d="M362 292H400" stroke="#6a1a10" stroke-width="4" stroke-linecap="round"/><path d="M381 288v-4" stroke="#3a3f44" stroke-width="4" stroke-linecap="round"/>';
        s += '<ellipse cx="68" cy="478" rx="54" ry="12" fill="#3f78a8" opacity=".5"/><ellipse cx="48" cy="570" rx="44" ry="11" fill="#3f78a8" opacity=".5"/>';
        return s + lit(c, seasonalDecor(c, 'kitchen').s, light(c, 306, 66));
      },
    },
    hall: {
      spots: { litter: { x: 330, y: 500 }, door: { x: 180, y: 404 }, shoe: { x: 84, y: 548 }, mat: { x: 180, y: 432 },
        wardrobe: { x: 96, y: 406 } },   // the floor in front of the wardrobe's door gap (hideWardrobe)
      draw(c) {
        let s = wallFill('#e6d4b4') + panelling();
        // the garden door with a glass pane, a cat flap when there is one
        if (c.open) s += hallOpen(c);
        else s += `<rect x="124" y="148" width="112" height="256" fill="#5a3a20"/><rect x="132" y="156" width="96" height="248" fill="#5d7f5a"/>${view(c, 146, 174, 68, 84)}` +
          '<rect x="178" y="174" width="4" height="84" fill="#5d7f5a"/><rect x="146" y="214" width="68" height="4" fill="#5d7f5a"/><rect x="146" y="174" width="68" height="84" fill="none" stroke="#3f5a3e" stroke-width="3"/>' +
          '<rect x="146" y="276" width="68" height="104" rx="3" fill="none" stroke="#3f5a3e" stroke-width="3"/><circle cx="216" cy="292" r="5" fill="#d9b24a" stroke="#7a5a1a" stroke-width="1.5"/><rect x="118" y="398" width="124" height="8" fill="#9a958a"/>';
        if (c.flap && !c.open) s += '<rect x="162" y="356" width="36" height="40" rx="9" fill="#3f5a3e" stroke="#2a3a28" stroke-width="2"/><rect x="167" y="362" width="26" height="30" rx="6" fill="#a8b8a0" opacity=".6"/>';
        // coat rack with a coat, a scarf and a hat; a wall lamp; an umbrella
        s += wallOf(c.open ? 'M152 156H228V398H152Z' : 'M146 174H214V258H146Z') + '<rect x="262" y="148" width="126" height="12" rx="3" fill="#8a5a32" stroke="#5a3a20" stroke-width="2"/><g fill="#5a3a20"><circle cx="282" cy="166" r="4"/><circle cx="314" cy="166" r="4"/><circle cx="346" cy="166" r="4"/><circle cx="374" cy="166" r="4"/></g>' +
          '<path d="M282 166L266 190L262 300H304L300 190Z" fill="#8a3a2a" stroke="#4a1a10" stroke-width="2" stroke-linejoin="round"/><path d="M282 170V298M274 200l8 12 8-12" stroke="#4a1a10" stroke-width="2" fill="none"/>' +
          '<path d="M346 166Q336 220 340 262H352Q350 220 346 166Z" fill="#3f78a8" stroke="#1f3a58" stroke-width="2"/><path d="M341 236h10M340 248h12" stroke="#f3e6d2" stroke-width="3"/>' +
          '<path d="M360 182Q362 162 374 162Q386 162 388 182Z" fill="#6b5a3a" stroke="#3a2a1a" stroke-width="2"/><path d="M354 184H394" stroke="#3a2a1a" stroke-width="3" stroke-linecap="round"/>';
        // the wall lamp above the door, the umbrella stand under the coat rack, the wardrobe left of the door
        s += `<rect x="180" y="116" width="12" height="20" rx="3" fill="#8a5a32"/><path d="M172 112H200L194 94H178Z" fill="${c.ph === 'evening' || c.ph === 'night' ? '#f6c766' : '#d99a3e'}" stroke="#8a5a22" stroke-width="1.5"/>`;
        s += '<rect x="352" y="336" width="34" height="66" rx="5" fill="#9a958a" stroke="#5a564e" stroke-width="2"/><path d="M369 336V270" stroke="#3a2a1a" stroke-width="3"/><path d="M369 270q-6-4-6-10" stroke="#3a2a1a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M358 336Q362 296 369 286Q376 296 380 336Z" fill="#c0503a" stroke="#6a1a10" stroke-width="2"/>';
        s += wardrobe(c.hide === 'wardrobe');
        s += planks() + '<ellipse cx="180" cy="432" rx="66" ry="14" fill="#9a7040" stroke="#6a4a24" stroke-width="2"/><ellipse cx="180" cy="432" rx="52" ry="9" fill="none" stroke="#b88a54" stroke-width="2" stroke-dasharray="4 3"/>';
        s += grp('kx-shoe', 62, 548, '<path d="M62 548V524Q62 516 70 516H84Q90 516 90 524V534Q104 536 108 544V548Z" fill="#7a4a28" stroke="#3a2210" stroke-width="2.5" stroke-linejoin="round"/><path d="M62 548H110" stroke="#3a2210" stroke-width="4" stroke-linecap="round"/><path d="M70 526h12M72 532h10" stroke="#c9a070" stroke-width="1.6"/>');
        return s + lit(c, seasonalDecor(c, 'hall').s, light(c, 186, 104));
      },
    },
    garden: {
      spots: {
        door: { x: 44, y: 404 }, gate: { x: 278, y: 390 }, tree: { x: 344, y: 444 }, branch: { x: 278, y: 226 }, branch2: { x: 360, y: 186 },
        bench: { x: 184, y: 420 }, feeder: { x: 108, y: 266 }, yard: { x: 200, y: 470 },
        porch: { x: 52, y: 414 },   // her shelter from the rain: the step under the little roof of the back door
        leaves: { x: 124, y: 476 },   // the foot of the autumn leaf pile (room option leafPile, items leafPile / leafBurst)
        bed1: { x: 59, y: 566 }, bed2: { x: 155, y: 566 }, bed3: { x: 251, y: 566 }, bed4: { x: 347, y: 566 }, pond: { x: 280, y: 478 }, fence: { x: 120, y: 308 },
      },
      draw(c) {
        const { ph, se, wx } = c, id = nid(), snow = se === 'winter', dusk = ph === 'evening' || ph === 'night', clear = wx === 'clear', fog = wx === 'fog';
        let s = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[ph][0]}"/><stop offset="1" stop-color="${SKY[ph][1]}"/></linearGradient></defs><rect x="-800" width="2000" height="400" fill="url(#${id})"/><rect x="-800" y="-400" width="2000" height="401" fill="${SKY[ph][0]}"/>`;
        // sun, moon, clouds (only under a clear sky; a grey one hides them), hills with the castle far away
        const sx = r1(40 + Math.min(1, Math.max(0, Number(c.sunX) || 0)) * 320), sy = ph === 'morning' ? 190 : 80;
        if ((ph === 'day' || ph === 'morning') && clear) s += (c.heat ? `<circle cx="${sx}" cy="${sy}" r="50" fill="#fff3c0" opacity=".22"/>` : '') + `<circle cx="${sx}" cy="${sy}" r="20" fill="#fff3c0"/><circle cx="${sx}" cy="${sy}" r="30" fill="#fff3c0" opacity=".3"/>`;
        if (ph === 'evening' && clear) s += '<circle cx="330" cy="250" r="26" fill="#ffc77a"/><circle cx="330" cy="250" r="40" fill="#ffb066" opacity=".35"/>';
        if (ph === 'night' && clear) s += '<g fill="#fff"><circle cx="40" cy="40" r="1.4"/><circle cx="120" cy="70" r="1.2"/><circle cx="190" cy="30" r="1.5"/><circle cx="250" cy="90" r="1.1"/><circle cx="90" cy="130" r="1.2"/><circle cx="210" cy="150" r="1"/><circle cx="160" cy="100" r="1.1"/></g><circle cx="230" cy="60" r="16" fill="#f4ecc8"/><circle cx="238" cy="54" r="15" fill="#0d1838"/>';
        if (ph === 'day' && clear) s += '<g fill="#fff" opacity=".9"><ellipse cx="150" cy="90" rx="30" ry="10"/><ellipse cx="166" cy="80" rx="18" ry="12"/><ellipse cx="60" cy="150" rx="22" ry="8"/></g>';
        if (fog) s += veil(-800, -400, 2000, 800, MIST[ph], 0.55);
        else if (!clear) s += overcast(c, -800, -400, 2000, 800, [[90, 58, 84, 24], [240, 38, 104, 28], [372, 76, 72, 22], [160, 120, 92, 22], [322, 146, 82, 20], [36, 156, 62, 18]]);
        s += `<path d="M-800 300H0Q80 240 170 268T400 250H1200V400H-800Z" fill="${HILL[se]}"/><g fill="#d9ccb0"><rect x="212" y="246" width="30" height="16"/><rect x="228" y="232" width="7" height="16"/></g><path d="M209 248h36l-6-7h-24zM227 233h10l-5-8z" fill="#a8513a"/>`;
        if (fog) s += veil(-800, -400, 2000, 800, MIST[ph], 0.6);   // the hills and the castle all but gone
        // the fence with the gate
        const posts = [8, 60, 112, 164, 216, 320, 372].concat(...Array.from({ length: 15 }, (_, i) => [-44 - i * 52, 424 + i * 52]));
        s += `<g fill="#b08a5a" stroke="#6b4a2e" stroke-width="2"><rect x="-800" y="322" width="2000" height="9"/><rect x="-800" y="356" width="2000" height="9"/>${posts.map(x => `<rect x="${x}" y="300" width="14" height="92" rx="2"/>`).join('')}` +
          `<path d="${Array.from({ length: 100 }, (_, i) => i * 20 - 790).filter(x => x < 238 || x > 316).map(x => `M${x} 392V312l6-8 6 8V392Z`).join('')}"/></g>`;
        if (c.open) s += `<rect x="250" y="306" width="56" height="84" fill="${HILL[se]}"/><g stroke="#5a3a20" stroke-width="2.5" stroke-linejoin="round"><path d="M250 316L264 322V396L250 388Z" fill="#c49a62"/><path d="M250 350L264 358" fill="none"/><rect x="240" y="306" width="10" height="88" fill="#8a5a32"/><rect x="306" y="306" width="10" height="88" fill="#8a5a32"/></g>`;
        else s += '<g stroke="#5a3a20" stroke-width="2.5" stroke-linejoin="round"><rect x="240" y="306" width="10" height="88" fill="#8a5a32"/><rect x="306" y="306" width="10" height="88" fill="#8a5a32"/><rect x="252" y="316" width="52" height="72" fill="#c49a62"/><path d="M252 384L304 320M252 316H304M252 352H304M252 388H304" fill="none"/></g><circle cx="298" cy="352" r="3.5" fill="#3a3f44"/>';
        if (snow) s += `<path d="${c.open ? 'M-800 320H250v4H-800ZM306 320H1200v4H306Z' : 'M-800 320H1200v4H-800Z'}" fill="#fff"/>` + posts.map(x => `<ellipse cx="${x + 7}" cy="300" rx="9" ry="4" fill="#fff"/>`).join('');
        if (fog) s += veil(-800, -400, 2000, 800, MIST[ph], 0.35);   // the fence and the gate softer
        // the house with the back door and a window
        s += `<rect x="0" y="118" width="88" height="292" fill="#efe2c8" stroke="#a8946a" stroke-width="2"/><path d="M-6 120L96 104V124L-6 136Z" fill="#a8513a" stroke="#6a2a1a" stroke-width="2"/>${snow ? '<path d="M-6 118L96 102V108L-6 124Z" fill="#fff"/>' : ''}` +
          `<rect x="22" y="146" width="44" height="50" fill="#7c4f2c"/><rect x="27" y="151" width="34" height="40" fill="${dusk ? '#ffd27a' : '#9fc6dc'}"/><path d="M44 151V191M27 171H61" stroke="#7c4f2c" stroke-width="3"/>` +
          '<rect x="16" y="246" width="56" height="158" fill="#5a3a20"/><rect x="21" y="251" width="46" height="153" fill="#8e5d35"/><rect x="29" y="262" width="30" height="30" fill="#9fc6dc" stroke="#5a3a20" stroke-width="3"/><circle cx="60" cy="334" r="3.5" fill="#d9b24a"/><rect x="8" y="402" width="72" height="9" fill="#9a958a"/>';
        if (dusk) s += '<circle cx="44" cy="171" r="40" fill="#ffd27a" opacity=".22"/>';
        // a little roof over the back door (where she hides from the rain)
        s += '<path d="M18 238l12 14M70 238l-12 14" stroke="#5a3a20" stroke-width="3" stroke-linecap="round"/><path d="M4 224H84L78 240H10Z" fill="#a8513a" stroke="#6a2a1a" stroke-width="2" stroke-linejoin="round"/>' + (snow ? '<path d="M3 225Q44 214 85 225Z" fill="#fff"/>' : '');
        // grass, stepping stones
        s += `<rect x="-800" y="386" width="2000" height="214" fill="${GROUND[se]}"/>`;
        if (!snow) s += `<g stroke="${se === 'autumn' ? '#8f6e30' : '#3f7a2c'}" stroke-width="2" stroke-linecap="round" opacity=".55">${[[30, 440], [120, 452], [228, 446], [320, 470], [70, 488], [180, 482], [370, 432], [260, 492]].map(([x, y]) => `<path d="M${x} ${y}l-3-8M${x + 4} ${y}l1-9M${x + 8} ${y}l4-7"/>`).join('')}</g>`;
        // hoarfrost on the lawn: a pale icy tint with glints
        if (c.frost && !snow) s += `<rect x="-800" y="386" width="2000" height="214" fill="#e8f1f7" opacity=".5"/><g fill="#fff">${[[40, 432], [96, 470], [168, 444], [214, 490], [284, 438], [350, 486], [130, 520], [310, 530], [24, 506], [380, 446]].map(([x, y]) => `<path d="M${x - 3} ${y}h6M${x} ${y - 3}v6" stroke="#fff" stroke-width="1.4"/>`).join('')}</g>`;
        s += `<g fill="${snow ? '#dfe7ee' : '#b8b2a4'}" stroke="${snow ? '#b8c6d2' : '#8a8478'}" stroke-width="2">${[[50, 424, 18], [100, 418, 16], [150, 412, 15], [206, 406, 14], [254, 400, 13]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r1(r * 0.42)}"/>`).join('')}</g>`;
        if (se === 'spring' || se === 'summer') s += `<g>${[[24, 470, '#f4d03f'], [140, 476, '#f7b6c8'], [214, 466, '#fff'], [300, 478, '#f4d03f'], [380, 462, '#f7b6c8'], [90, 456, '#fff']].map(([x, y, col]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${col}" stroke="#2e2118" stroke-width=".8"/>`).join('')}</g>`;
        if (se === 'autumn') s += `<g>${[[40, 450, '#d98a2b'], [150, 470, '#c0552c'], [230, 460, '#e6b040'], [300, 486, '#d98a2b'], [372, 470, '#c0552c'], [100, 480, '#e6b040']].map(([x, y, col], i) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="2.6" fill="${col}" transform="rotate(${i * 37} ${x} ${y})"/>`).join('')}</g>`;
        if (c.leafPile) s += leafHeap(124, 476, 1, 11);
        if (snow && c.pawTrail) s += `<g fill="#b8c6d2">${Array.from({ length: 9 }, (_, i) => { const x = 74 + i * 22, y = 430 + Math.sin(i * 1.3) * 8 + i * 2; return `<circle cx="${r1(x)}" cy="${r1(y)}" r="2.2"/><circle cx="${r1(x - 3)}" cy="${r1(y - 4)}" r="1.1"/><circle cx="${r1(x + 1)}" cy="${r1(y - 5)}" r="1.1"/><circle cx="${r1(x + 4)}" cy="${r1(y - 3)}" r="1.1"/>`; }).join('')}</g>`;
        // the pond (Rybaření): stones round the water, a lily pad and reeds; frozen in winter
        const ice = snow || c.frost;   // the pond freezes in winter and on a frosty day
        s += `<ellipse cx="280" cy="478" rx="50" ry="17" fill="#9a958a" stroke="#6a665e" stroke-width="2"/><ellipse cx="280" cy="478" rx="42" ry="12" fill="${ice ? '#d8eaf4' : '#4f8fb8'}"/>` +
          (ice ? '<path d="M256 474l10 4 8-5M292 480l12-3" stroke="#fff" stroke-width="2" fill="none"/>' : '<path d="M254 474q10-3 20 0M286 482q8-3 16 0" stroke="#bfe0f0" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M296 470a8 4 0 1 0 12 2l-6 0z" fill="#5f9e3e" stroke="#2e5a20" stroke-width="1.2"/>') +
          (snow ? '' : '<g stroke="#4c7a3a" stroke-width="2.4" stroke-linecap="round"><path d="M318 476l-2-20M322 476l2-16M326 478l6-14"/></g><g fill="#6b4a2e"><ellipse cx="316" cy="455" rx="2.4" ry="5"/><ellipse cx="324" cy="459" rx="2.4" ry="5"/></g>');
        // the bird feeder
        s += `<path d="M108 412V292" stroke="#6b4a2e" stroke-width="6"/><path d="M84 276L108 258L132 276Z" fill="#a8513a" stroke="#6a2a1a" stroke-width="2"/><rect x="90" y="276" width="36" height="20" fill="#e9d6b0" stroke="#6b4a2e" stroke-width="2"/><rect x="84" y="294" width="48" height="6" rx="2" fill="#8a5a32"/>${snow ? '<path d="M82 274L108 256L134 274" stroke="#fff" stroke-width="4" fill="none"/>' : ''}`;
        // the bench
        s += `<g stroke="#5a3a20" stroke-width="2.5" stroke-linejoin="round"><rect x="138" y="424" width="8" height="30" fill="#5a3a20"/><rect x="222" y="424" width="8" height="30" fill="#5a3a20"/><rect x="140" y="378" width="88" height="10" rx="3" fill="#9a6a3a"/><rect x="140" y="394" width="88" height="10" rx="3" fill="#9a6a3a"/><path d="M146 404V420M222 404V420" /><rect x="130" y="414" width="108" height="12" rx="3" fill="#b07a42"/></g>${snow ? '<rect x="132" y="410" width="104" height="5" rx="2" fill="#fff"/>' : ''}`;
        // the tree with two branches to sit on
        s += '<path d="M326 446C330 380 334 300 330 196L352 190C356 300 360 380 366 446Z" fill="#6b4a2e" stroke="#3e2a18" stroke-width="2.5"/><path d="M334 400q6-14 2-30M346 330q-6-16 0-34M340 250q6-12 2-24" stroke="#4e3420" stroke-width="2" fill="none"/>' +
          '<path d="M334 248Q300 236 262 230" stroke="#6b4a2e" stroke-width="12" stroke-linecap="round"/><path d="M350 204Q370 192 396 182" stroke="#6b4a2e" stroke-width="10" stroke-linecap="round"/>';
        if (snow) s += '<path d="M262 226Q300 232 330 242M354 198Q372 188 394 178" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>' + crown('winter', 340, 140, 3.2);
        else s += `<g opacity="${se === 'autumn' ? 0.95 : 1}">${crown(se, 336, 132, 3.4)}</g>`;
        // fog: a veil thinning towards the front, so the tree, the house and the fence stay softer than the beds
        if (fog) s += `<defs><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${MIST[ph]}" stop-opacity=".45"/><stop offset=".62" stop-color="${MIST[ph]}" stop-opacity=".3"/><stop offset="1" stop-color="${MIST[ph]}" stop-opacity=".04"/></linearGradient></defs><rect x="-800" width="2000" height="600" fill="url(#${id}f)"/><rect x="-800" y="-400" width="2000" height="400" fill="${MIST[ph]}" opacity=".45"/>`;
        // the beds (záhony): wooden edges, soil, snow in winter
        for (const b of bedSpots(c.beds)) {
          const x = b.x - b.w / 2, w = b.w;
          s += `<rect x="${x}" y="508" width="${w}" height="72" rx="6" fill="#8a5a32" stroke="#4a2e18" stroke-width="2.5"/><rect x="${x + 7}" y="515" width="${w - 14}" height="58" rx="4" fill="${snow ? '#f2f6f9' : '#5a3a22'}"/>` +
            (snow ? '' : `<path d="M${x + 12} 530H${x + w - 12}M${x + 12} 546H${x + w - 12}M${x + 12} 562H${x + w - 12}" stroke="#46301c" stroke-width="2"/>`);
        }
        // the weather's light: flatter under a grey sky, a warm haze with a heat shimmer on a hot day
        if (!clear && !fog) s += veil(-800, -400, 2000, 1000, '#5c6670', FLAT[wx]);
        if (c.heat && ph !== 'night') s += `<rect x="-800" y="-400" width="2000" height="1000" fill="#ffb84a" opacity=".1"/><g class="kx-shimmer" fill="none" stroke="#fff4d6" stroke-width="2" stroke-linecap="round" opacity=".35">` +
          [262, 290, 380].map((y, i) => `<path d="M${-10 + i * 14} ${y}${'q12-5 24 0t24 0'.repeat(9)}"/>`).join('') + '</g>';
        // the light of the day phase; fireflies on summer nights; the weather
        if (ph === 'morning') s += '<rect x="-800" y="-400" width="2000" height="1000" fill="#ffb36b" opacity=".08"/>';
        if (ph === 'evening') s += '<rect x="-800" y="-400" width="2000" height="1000" fill="#ff8a3a" opacity=".12"/><rect x="-800" y="-400" width="2000" height="1000" fill="#3a1a08" opacity=".14"/>';
        if (ph === 'night') s += '<path d="M-800 -400H1200V600H-800ZM27 151V191H61V151Z" fill="#33407a" style="mix-blend-mode:multiply" fill-rule="evenodd"/>';
        if (ph === 'night' && se === 'summer') s += `<g class="kx-flies">${[[60, 440, 0], [150, 360, 0.7], [240, 470, 1.4], [320, 380, 0.4], [370, 500, 1.1], [110, 520, 1.8], [210, 300, 2.2]].map(([x, y, d]) =>
          `<g style="animation-delay:${d}s"><circle cx="${x}" cy="${y}" r="7" fill="#f6f08a" opacity=".3"/><circle cx="${x}" cy="${y}" r="2.4" fill="#fbf7b0"/></g>`).join('')}</g>`;
        if (wx === 'rain' || wx === 'storm') s += `<g fill="#9fb4c6" opacity=".55"><ellipse cx="120" cy="450" rx="30" ry="6"/><ellipse cx="300" cy="500" rx="24" ry="5"/>${wx === 'storm' ? '<ellipse cx="200" cy="530" rx="34" ry="6"/><ellipse cx="40" cy="482" rx="20" ry="4"/>' : ''}</g>`;
        s += weatherFx(wx, -800, -400, 2000, 1000);
        if (wx === 'storm') s += bolt(`<rect x="-800" y="-400" width="2000" height="1000" fill="#eef3ff" fill-opacity=".22"/><rect x="-800" y="-400" width="2000" height="700" fill="#eef3ff" fill-opacity=".3"/>${boltPath('M262 66L246 118L258 122L236 176L249 180L228 238')}`);
        return s;
      },
    },
  };
  // room({ id, phase, season, sunX, holiday, flap, weather, temp, beds, month, day, week, year, treeDecor }) or the old room(phase, season) = the living room
  function room(a, b) {
    const o = typeof a === 'string' ? { phase: a, season: b } : Object.assign({}, a);
    const P = PLACES[o.id] || PLACES.living;
    const c = Object.assign({ ph: SKY[o.phase] ? o.phase : 'day', se: HILL[o.season] ? o.season : 'summer', sunX: Number.isFinite(o.sunX) ? Math.min(1, Math.max(0, o.sunX)) : 0.5,
      hol: [].concat(o.holiday || []), flap: !!o.flap, beds: o.beds === 6 ? 6 : 4, holes: [],
      month: Number(o.month) || 0, day: Number(o.day) || 1, year: Number(o.year) || 0, week: Math.max(0, Math.min(4, Number(o.week) || 0)), treeDecor: o.treeDecor === 'white' ? 'white' : 'colour',
      tree: Number(o.month) ? treeUp(o.month, o.day) : [].concat(o.holiday || []).includes('vanoce'),
      open: !!o.open, hide: HIDE_ROOM[o.hide] && HIDE_ROOM[o.hide].room === (PLACES[o.id] ? o.id : 'living') ? o.hide : null, leafPile: !!o.leafPile, pawTrail: o.pawTrail !== false }, wxOf(o));
    return `<svg class="kx-room" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${P.draw(c)}</svg>`;
  }
  const rooms = {};
  for (const k of Object.keys(PLACES)) rooms[k] = { spots: JSON.parse(JSON.stringify(PLACES[k].spots)) };
  // the old single-room spots (the living room with the bowls, the litter box and the door where they used to be)
  const spotsAt = { bowl: { x: 64, y: 472 }, water: { x: 44, y: 566 }, litter: { x: 340, y: 474 }, bed: { x: 316, y: 562 }, window: { x: 130, y: 268 }, door: { x: 342, y: 402 } };

  /* ---------- the lap close-up: your knees from above in the armchair (or on the garden bench) ---------- */
  const lapSpot = { x: 200, y: 452, size: 380 };   // her box is size × size scene units, its point (100, 186) at (x, y)
  function lap(o) {
    o = Object.assign({}, o);
    const c = Object.assign({ ph: SKY[o.phase] ? o.phase : 'day', se: HILL[o.season] ? o.season : 'summer', hol: [], holes: [] }, wxOf(o)), bench = o.place === 'bench', id = nid();
    let s = '';
    if (bench) {
      s += `<rect x="-800" y="-400" width="2000" height="1000" fill="${GROUND[c.se]}"/><g stroke="#3f7a2c" stroke-width="2.4" opacity=".5" stroke-linecap="round">${[[30, 60], [360, 90], [50, 300], [370, 330], [20, 520], [380, 560]].map(([x, y]) => `<path d="M${x} ${y}l-4-10M${x + 5} ${y}l1-11M${x + 10} ${y}l5-9"/>`).join('')}</g>` +
        (c.frost && c.se !== 'winter' ? '<rect x="-800" y="-400" width="2000" height="1000" fill="#e8f1f7" opacity=".5"/>' : '') +
        '<g fill="#b07a42" stroke="#5a3a20" stroke-width="3">' + [150, 250, 350, 450, 550].map(y => `<rect x="-800" y="${y}" width="2000" height="80" rx="6"/>`).join('') + '</g>';
    } else {
      s += `<rect x="-800" y="-400" width="2000" height="1000" fill="#a87442"/><path d="M-800 -60H1200M-800 -10H1200M-800 40H1200M-800 90H1200M-800 140H1200" stroke="#8e5f34" stroke-width="3"/><rect y="150" width="400" height="450" fill="${AC.fab}"/>` +
        `<path d="M0 150H400" stroke="${AC.line}" stroke-width="3"/><g fill="${AC.dark}" stroke="${AC.line}" stroke-width="3"><path d="M-800 120H-10Q60 120 70 170V600H-800Z"/><path d="M1200 120H410Q340 120 330 170V600H1200Z"/></g>` +
        `<path d="M58 180V600M342 180V600" stroke="${AC.light}" stroke-width="4" opacity=".7"/>`;
    }
    // the thighs in trousers, knees towards the top
    s += '<g fill="#4f6f91" stroke="#2e4560" stroke-width="3" stroke-linejoin="round"><path d="M84 600L80 214Q82 136 140 132Q196 132 198 210L200 600Z"/><path d="M316 600L320 214Q318 136 260 132Q204 132 202 210L200 600Z"/></g>' +
      '<g fill="#6f8fb1" opacity=".55"><ellipse cx="140" cy="172" rx="34" ry="22"/><ellipse cx="260" cy="172" rx="34" ry="22"/></g><path d="M200 210V600" stroke="#2e4560" stroke-width="4"/><path d="M96 260Q100 420 96 600M304 260Q300 420 304 600" stroke="#c9a85a" stroke-width="2" stroke-dasharray="6 5" fill="none" opacity=".8"/>';
    if (c.se === 'winter') s += `<defs>${gingham(id)}</defs><path d="M70 380Q200 360 330 380V600H70Z" fill="url(#${id})" stroke="#9a4a3a" stroke-width="2"/><path d="M70 380Q200 360 330 380" stroke="#c0503a" stroke-width="6" fill="none"/>`;
    if (bench) {   // outside: the weather's light, then the day phase, then what falls and flashes
      if (c.wx === 'fog') s += veil(-800, -400, 2000, 1000, MIST[c.ph], 0.3);
      else if (c.wx !== 'clear') s += veil(-800, -400, 2000, 1000, '#5c6670', FLAT[c.wx]);
      if (c.heat && c.ph !== 'night') s += '<rect x="-800" y="-400" width="2000" height="1000" fill="#ffb84a" opacity=".1"/>';
      s += c.ph === 'night' ? '<rect x="-800" y="-400" width="2000" height="1000" fill="#33407a" style="mix-blend-mode:multiply"/>' : c.ph === 'evening' ? '<rect x="-800" y="-400" width="2000" height="1000" fill="#ff8a3a" opacity=".14"/>' : '';
      s += weatherFx(c.wx, -800, -400, 2000, 1000);
      if (c.wx === 'storm') s += bolt('<rect x="-800" y="-400" width="2000" height="1000" fill="#eef3ff" fill-opacity=".25"/>');
    } else s += light(c, 200, -40);
    return `<svg class="kx-room" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
  }

  /* ---------- crops for the garden beds: crop(name, stage 0..3), viewBox 0 0 100 100, standing on y≈90 ---------- */
  const CROPS = ['plant', 'radish', 'carrot', 'strawberry', 'tomato', 'catnip'];
  const cropSlot = { x: 50, y: 40, size: 36 };     // where a produce drawing can sit on a ripe 'plant'
  const leaf = (x, y, len, ang, col, wid = 0.36) => `<path d="M0 0Q${r1(len / 2)} ${r1(-len * wid)} ${len} 0Q${r1(len / 2)} ${r1(len * wid)} 0 0Z" transform="translate(${x} ${y}) rotate(${ang})" fill="${col}" stroke="${IO}" stroke-width="1.6"/>`;
  function crop(name, stage) {
    if (!CROPS.includes(name)) name = 'plant';
    const n = Math.max(0, Math.min(3, Math.round(Number(stage) || 0)));
    let s = `<ellipse cx="50" cy="88" rx="32" ry="7" fill="#5a3a22" stroke="${IO}" stroke-width="2"/>`;
    const G1 = '#6fb04a', G2 = '#4c8c38', NIP = '#8fb39a';
    if (n === 0) return wrap(s + '<g fill="#d9b24a" stroke="#2e2118" stroke-width=".8"><ellipse cx="40" cy="86" rx="2.4" ry="1.6"/><ellipse cx="52" cy="88" rx="2.4" ry="1.6"/><ellipse cx="62" cy="85" rx="2.4" ry="1.6"/></g>');
    if (n === 1) return wrap(s + `<path d="M50 87V74" stroke="${G2}" stroke-width="2.6"/>` + leaf(50, 75, 13, -150, name === 'catnip' ? NIP : G1) + leaf(50, 75, 13, -30, name === 'catnip' ? NIP : G1));
    if (name === 'catnip') {
      s += '<path d="M42 87V40M50 87V30M58 87V44" stroke="#5f8a5a" stroke-width="2.6"/>';
      for (const [x, y0] of [[42, 40], [50, 30], [58, 44]]) for (let y = y0 + 8; y < 84; y += 14) s += leaf(x, y, 12, -160, NIP, 0.5) + leaf(x, y, 12, -20, NIP, 0.5);
      if (n === 3) s += '<g fill="#b9a2d8" stroke="#5a4a7a" stroke-width="1">' + [[42, 40], [50, 30], [58, 44]].map(([x, y]) => `<ellipse cx="${x}" cy="${y - 4}" rx="3.4" ry="8"/>`).join('') + '</g>';
      return wrap(s);
    }
    if (name === 'tomato' && n === 3) s += '<path d="M72 88V22" stroke="#a8743f" stroke-width="3.4"/>';
    const tall = name === 'tomato' ? 34 : name === 'carrot' ? 44 : 50;
    s += `<path d="M50 87V${n === 2 ? 64 : tall}" stroke="${G2}" stroke-width="3"/>`;
    const lv = name === 'carrot' ? [[50, 72, 22, -120], [50, 72, 22, -60], [50, 64, 20, -100], [50, 64, 20, -80]] : n === 2 ? [[50, 76, 16, -160], [50, 76, 16, -20], [50, 68, 14, -130], [50, 68, 14, -50]]
      : [[50, 78, 20, -165], [50, 78, 20, -15], [50, 66, 18, -140], [50, 66, 18, -40], [50, tall + 8, 16, -115], [50, tall + 8, 16, -65]];
    s += lv.map(([x, y, l, a]) => leaf(x, y, l, a, name === 'carrot' ? G1 : G2, name === 'carrot' ? 0.18 : 0.36)).join('');
    if (n === 3) {
      if (name === 'radish') s += `<circle cx="50" cy="84" r="9" fill="#d9465a" stroke="${IO}" stroke-width="2"/><path d="M46 80q2-3 5-3" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7"/>`;
      if (name === 'carrot') s += `<path d="M42 86Q50 78 58 86L54 90H46Z" fill="#e8892b" stroke="${IO}" stroke-width="2"/>`;
      if (name === 'strawberry') s += [[34, 74], [64, 78], [56, 62]].map(([x, y]) => `<path d="M${x - 6} ${y - 4}Q${x} ${y - 8} ${x + 6} ${y - 4}Q${x + 4} ${y + 6} ${x} ${y + 8}Q${x - 4} ${y + 6} ${x - 6} ${y - 4}Z" fill="#d9324a" stroke="${IO}" stroke-width="1.6"/><path d="M${x - 4} ${y - 5}l4 2 4-2" stroke="${G1}" stroke-width="2" fill="none"/>`).join('');
      if (name === 'tomato') s += [[62, 46, 7], [70, 62, 8], [60, 74, 6.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e0402e" stroke="${IO}" stroke-width="1.8"/><path d="M${x - 3} ${y - r + 1}l3 2 3-2" stroke="${G2}" stroke-width="1.8" fill="none"/>`).join('');
    }
    return wrap(s);
  }
  const wrap = s => `<svg class="kx-item" viewBox="0 0 100 100" aria-hidden="true">${s}</svg>`;


  /* ---------- items' natural size and the hot points of some items ---------- */
  // the size of each item's 100 × 100 box in room units (the drawing stands on y≈90 of its box)
  const itemSize = {};
  for (const [k, v] of Object.entries({ bowl: 58, bowlEmpty: 58, bowlFull: 58, waterBowl: 52, waterBowlEmpty: 52, litter: 104, litterDirty: 104, bed: 150, mouse: 34, catnipMouse: 34,
    feather: 70, yarn: 40, laserDot: 30, treat: 30, foodBag: 60, jug: 56, brush: 50, scoop: 50, pouch: 40, chicken: 56, tuna: 44, vacuum: 140, seedPacket: 40, wateringCan: 70, trowel: 44,
    pill: 24, pouchPack: 70, chickenPack: 70, tunaPack: 64, treatBag: 50, ballBell: 34, box: 170, tunnel: 190, scratcher: 130, catTree: 240, sillCushion: 140, bedDeluxe: 160,
    rugRound: 280, lamp: 170, birdFeeder: 150, catFlap: 60, fishingRod: 120, featherWand: 120, featherBunch: 40, mug: 26,
    lampOn: 170, tunnelEyes: 190, tunnelTail: 190, cricket: 26, bird: 30, leafPile: 100, leafBurst: 100 })) itemSize[k] = { w: v, h: v };
  // in the item's own 100 × 100 box: the rod / wand tip (where the UI hangs its own string), the cat tree's platforms
  const itemPoints = { fishingRod: { tip: { x: 70, y: 10 } }, featherWand: { tip: { x: 60, y: 14 } }, catTree: { platforms: [{ x: 32, y: 58 }, { x: 71, y: 36 }, { x: 47, y: 8 }] },
    scratcher: { post: { x: 60, y: 44 } }, tunnel: { mouth: { x: 20, y: 66 }, end: { x: 82, y: 66 } }, lamp: { bulb: { x: 50, y: 20 } } };

  /* ---------- minigames ---------- */
  // the hole in the skirting board (Chyť myšku); mousePeek(phase 0..1): the same hole with a toy-grey mouse coming out
  const HOLE = 'M30 90V68Q30 50 50 50Q70 50 70 68V90Z';
  const skirting = `<rect x="0" y="62" width="100" height="30" fill="#6e4a2c"/><path d="M0 64H100" stroke="#8f6038" stroke-width="3"/><path d="${HOLE}" fill="#1a120c"${st(2.5)}/>`;
  function mouseHole() { return wrap(skirting); }
  function mousePeek(phase) {
    const t = Math.max(0, Math.min(1, Number(phase) || 0)), y = r1(104 - 34 * t), id = nid();
    return wrap(skirting + `<defs><clipPath id="${id}"><path d="${HOLE}"/></clipPath></defs><g clip-path="url(#${id})"><g transform="translate(50 ${y})">` +
      `<circle cx="-10" cy="-10" r="7" fill="#b9b9b9"${st(2)}/><circle cx="10" cy="-10" r="7" fill="#b9b9b9"${st(2)}/><circle cx="-10" cy="-10" r="3.4" fill="#e6a2a8"/><circle cx="10" cy="-10" r="3.4" fill="#e6a2a8"/>` +
      `<ellipse cx="0" cy="2" rx="12" ry="11" fill="#9b9b9b"${st(2)}/><circle cx="-4.5" cy="0" r="2" fill="${IO}"/><circle cx="4.5" cy="0" r="2" fill="${IO}"/><circle cx="0" cy="7" r="2.2" fill="#e6a2a8"/>` +
      `<path d="M-3 7l-11-2M-3 8l-11 3M3 7l11-2M3 8l11 3" stroke="#eee" stroke-width=".9"/></g></g>`);
  }
  // fish for the pond (Rybaření): goldfish, carp, perch
  const FISH = { goldfish: ['#ef8a2b', '#f6b45a', null], carp: ['#9a8a5a', '#c4b27a', null], perch: ['#7a9a4a', '#c8d48a', '#3e5a2a'] };
  function fish(kind) { return wrap(fishInner(kind)); }
  function fishInner(kind) {
    const [body, belly, stripe] = FISH[kind] || FISH.goldfish;
    return (`<path d="M74 50L94 36V64Z" fill="${body}"${st(2.5)}/><path d="M8 50Q30 26 62 34Q80 42 78 50Q80 58 62 66Q30 74 8 50Z" fill="${body}"${st(2.5)}/>` +
      `<path d="M16 54Q40 66 70 56" fill="none" stroke="${belly}" stroke-width="5" stroke-linecap="round"/><path d="M40 34Q46 24 56 30" fill="${body}"${st(2)}/>` +
      (stripe ? `<path d="M34 34V64M46 32V66M58 34V62" stroke="${stripe}" stroke-width="3.4"/>` : '') + `<circle cx="22" cy="46" r="3.4" fill="#fff"${st(1.4)}/><circle cx="22.6" cy="46" r="1.6" fill="${IO}"/><path d="M28 40Q32 50 28 60" stroke="${IO}" stroke-width="1.6" fill="none"/>`);
  }
  // a laser-run checkpoint on the floor; done = green with a tick
  function marker(done) {
    const c = done ? '#4fae6a' : '#e85a4a';
    return wrap(`<ellipse cx="50" cy="70" rx="40" ry="15" fill="${c}" opacity=".18"/><ellipse cx="50" cy="70" rx="32" ry="12" fill="none" stroke="${c}" stroke-width="5"/><ellipse cx="50" cy="70" rx="32" ry="12" fill="none"${st(1.6)}/>` +
      (done ? `<path d="M36 68l10 8 18-14" fill="none" stroke="#2e7a44" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : `<g transform="translate(50 70) scale(1 .45)">${PAWMARK(0, 0, 1.4, c)}</g>`));
  }

  /* ---------- Obchůdek paní Novákové (400 × 600, slice): shelves of cat things, the counter, only her apron and hands ---------- */
  const shopSpots = { counter: { x: 200, y: 382 } };   // the middle of the counter top, where goods are put down
  function shop(sign) {
    const it = (name, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${quiet(ITEMS[name])}</g>`;
    let s = wallFill('#eadcc0') + '<rect x="120" y="14" width="160" height="44" rx="8" fill="#7a4520" stroke="#3f220e" stroke-width="3"/><text x="200" y="45" text-anchor="middle" font-family="Georgia,serif" font-size="25" font-weight="700" fill="#f4e6c8">' + escXml(sign) + '</text>';
    for (const y of [138, 228, 318]) s += `<rect x="14" y="${y}" width="372" height="10" rx="2" fill="#8a5a32" stroke="#5a3a20" stroke-width="2"/>`;
    s += it('foodBag', 20, 78, 0.6) + it('foodBag', 70, 78, 0.6) + it('tunaPack', 128, 84, 0.56) + it('pouchPack', 186, 84, 0.56) + it('treatBag', 248, 80, 0.6) + it('treatBag', 296, 80, 0.6) + it('chickenPack', 336, 88, 0.52);
    s += it('mouse', 22, 178, 0.5) + it('catnipMouse', 66, 178, 0.5) + it('yarn', 112, 172, 0.56) + it('ballBell', 164, 176, 0.52) + it('featherWand', 210, 166, 0.62) + it('bowl', 268, 180, 0.5) + it('waterBowl', 322, 180, 0.5);
    s += it('box', 18, 264, 0.6) + it('tunnel', 86, 266, 0.6) + it('scratcher', 160, 258, 0.62) + it('bedDeluxe', 226, 268, 0.6) + it('lamp', 312, 254, 0.66);
    // the shopkeeper, drawn simply: grey bun, round glasses, a smile, a flowered apron, hands on the counter
    s += '<path d="M146 400V302Q146 268 200 264Q254 268 254 302V400Z" fill="#7fa8c8" stroke="#3f5a74" stroke-width="2.5"/><rect x="190" y="240" width="20" height="26" fill="#f2c9a8" stroke="#8a5a3a" stroke-width="2"/>' +
      '<circle cx="200" cy="168" r="13" fill="#d9d9d9" stroke="#8a8a8a" stroke-width="2"/><circle cx="200" cy="214" r="32" fill="#f2c9a8" stroke="#8a5a3a" stroke-width="2.5"/><path d="M168 208Q170 180 200 180Q230 180 232 208Q222 192 200 192Q178 192 168 208Z" fill="#d9d9d9" stroke="#8a8a8a" stroke-width="2"/>' +
      '<g fill="none" stroke="#5a4a3a" stroke-width="2"><circle cx="188" cy="214" r="8"/><circle cx="212" cy="214" r="8"/><path d="M196 214h8"/></g><g fill="#3a2a1e"><circle cx="188" cy="214" r="2.4"/><circle cx="212" cy="214" r="2.4"/></g>' +
      '<g fill="#e8908a" opacity=".5"><ellipse cx="180" cy="228" rx="6" ry="3.5"/><ellipse cx="220" cy="228" rx="6" ry="3.5"/></g><path d="M190 232Q200 240 210 232" fill="none" stroke="#8a3a2a" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M156 284Q146 330 166 374M244 284Q254 330 234 374" fill="none" stroke="#3f5a74" stroke-width="19" stroke-linecap="round"/><path d="M156 284Q146 330 166 374M244 284Q254 330 234 374" fill="none" stroke="#7fa8c8" stroke-width="14" stroke-linecap="round"/><path d="M164 400V306Q200 292 236 306V400Z" fill="#f4e6c8" stroke="#8a6a3a" stroke-width="2"/>' +
      '<path d="M174 306Q200 280 226 306" fill="none" stroke="#8a6a3a" stroke-width="2"/><g fill="#e05a7a">' + [[180, 330], [214, 324], [196, 352], [222, 362], [178, 372]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join('') + '</g><g fill="#6fb04a">' + [[186, 336], [208, 330], [190, 358]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join('') + '</g>';
    // the counter with an old till, a bell and a jar of treats
    s += '<rect y="386" width="400" height="214" fill="#9a6a3a"/><path d="M0 430H400M0 500H400M0 570H400" stroke="#7a4f28" stroke-width="3"/><rect y="374" width="400" height="16" rx="3" fill="#b98552" stroke="#6b4426" stroke-width="2.5"/>';
    s += '<g stroke="#3a3f44" stroke-width="2.5"><path d="M286 374V336Q286 326 296 326H354Q364 326 364 336V374Z" fill="#9aa4aa"/><rect x="298" y="306" width="54" height="22" rx="3" fill="#cfd6da"/></g><g fill="#3a3f44">' +
      [0, 1, 2, 3].map(i => `<rect x="${296 + i * 14}" y="344" width="9" height="7" rx="1.5"/><rect x="${296 + i * 14}" y="356" width="9" height="7" rx="1.5"/>`).join('') + '</g>';
    s += '<path d="M60 374Q60 356 74 356Q88 356 88 374Z" fill="#e6b040" stroke="#7a5a1a" stroke-width="2"/><circle cx="74" cy="352" r="3" fill="#7a5a1a"/>' +
      '<path d="M108 374V340Q108 334 114 334H142Q148 334 148 340V374Z" fill="#cfe6f2" fill-opacity=".7" stroke="#5f8fb4" stroke-width="2.5"/><rect x="110" y="326" width="36" height="9" rx="3" fill="#c8574a" stroke="#6a1a10" stroke-width="2"/>' +
      [[118, 360], [130, 352], [138, 364], [124, 368]].map(([x, y]) => `<g transform="translate(${x - 8} ${y - 6}) scale(.16)">${quiet(ITEMS.treat)}</g>`).join('');
    s += '<g fill="#f2c9a8" stroke="#8a5a3a" stroke-width="2"><path d="M160 384Q156 370 168 368Q182 368 184 380Z"/><path d="M240 384Q244 370 232 368Q218 368 216 380Z"/></g>';
    return `<svg class="kx-room" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
  }

  /* ---------- album frames (drawn over the photo; the hole is transparent) ---------- */
  const postcardHole = { x: 12, y: 12, w: 276, h: 158 };   // in the postcard's viewBox 0 0 300 200
  const photoHole = { x: 12, y: 12, w: 176, h: 176 };      // in the photo's viewBox 0 0 200 236
  const escXml = t => String(t == null ? '' : t).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const holeRect = (W, H, h) => `M0 0H${W}V${H}H0Z M${h.x} ${h.y}V${h.y + h.h}H${h.x + h.w}V${h.y}Z`;
  function postcardFrame(caption) {
    const P = postcardHole;
    const stamp = '<g transform="rotate(4 258 44)"><rect x="232" y="16" width="52" height="60" fill="#fff" stroke="#c9b38a" stroke-width="5" stroke-dasharray="3 3"/><rect x="238" y="22" width="40" height="48" fill="#bfe0f0"/>' +
      '<path d="M238 58q20-10 40-4v16h-40z" fill="#79ad5e"/><g fill="#efe4cc"><rect x="248" y="40" width="20" height="10"/><rect x="259" y="31" width="5" height="11"/></g><path d="M246 41h24l-3-4h-18zM258 32h7l-3.5-5z" fill="#a8513a"/></g>' +
      '<g fill="none" stroke="#5a4a6a" stroke-width="1.6" opacity=".7"><circle cx="232" cy="74" r="16"/><circle cx="232" cy="74" r="11"/><path d="M252 70q8-4 16 0t16 0M252 78q8-4 16 0t16 0"/></g>';
    return `<svg class="kx-card" viewBox="0 0 300 200" aria-hidden="true"><path d="${holeRect(300, 200, P)}" fill="#f6efe0" fill-rule="evenodd" stroke="#c9b38a" stroke-width="2"/>` +
      `<rect x="${P.x}" y="${P.y}" width="${P.w}" height="${P.h}" fill="none" stroke="#c9b38a" stroke-width="2"/>${stamp}` +
      `<text x="150" y="190" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="15" fill="#5a3a20">${escXml(caption)}</text></svg>`;
  }
  function photoFrame() {
    return `<svg class="kx-card" viewBox="0 0 200 236" aria-hidden="true"><path d="${holeRect(200, 236, photoHole)}" fill="#fbfaf6" fill-rule="evenodd" stroke="#d9d2c4" stroke-width="2"/>` +
      `<rect x="${photoHole.x}" y="${photoHole.y}" width="${photoHole.w}" height="${photoHole.h}" fill="none" stroke="#d9d2c4" stroke-width="1.5"/></svg>`;
  }

  /* ---------- neighbour cats: the same rig in other coats ---------- */
  // a coat changes the palette (C) and these: pattern 'tortie'|'tabby'|'patches'|'none', blaze, socks (paw colour),
  // torn (a notch in the right ear), size, fluff (shaggy outline), whisk (whisker length), old (heavy lids)
  const NEIGHBOURS = {
    mourek: { pattern: 'tabby', c: { fur: '#7d7f82', fur2: '#6a6c6f', edge: '#4a4c4f', patch: '#4a4b4e', patch2: '#5a5b5e', eye: '#9cc56a', earIn: '#c49a96' } },
    liza: { pattern: 'patches', c: { fur: '#f4f1ec', fur2: '#e2ddd5', edge: '#bdb5aa', ol: '#5a4d44', patch: '#8d8f94', patch2: '#a9abb0', eye: '#7cc0e8', earIn: '#e8b4b0', lid: '#6a5a50', nose: '#e8a0a0' } },
    bivoj: { pattern: 'tabby', torn: true, size: 1.12, c: { fur: '#d9822b', fur2: '#c47424', edge: '#9a5a1e', patch: '#b5631c', patch2: '#c97424', eye: '#e8b64a', earIn: '#e8a08a', lid: '#5a3a20', nose: '#c46a5a' } },
    ciperka: { pattern: 'patches', size: 0.84, c: { fur: '#f6f1e8', fur2: '#e6dfd2', edge: '#c0b6a8', ol: '#5a4d44', patch: '#2a2420', patch2: '#d9822b', eye: '#c8d24a', earIn: '#e8b4b0', lid: '#6a5a50', nose: '#e8a0a0' } },
    pacicka: { pattern: 'none', socks: '#f6f1e8', c: { eye: '#e6c84a' } },
    rambo: { pattern: 'tabby', fluff: 7, c: { fur: '#6e5236', fur2: '#5e452c', edge: '#4a3420', patch: '#3e2a18', patch2: '#4a3420', eye: '#d9a43a', earIn: '#b07a6a' } },
    sedivka: { pattern: 'patches', old: true, c: { fur: '#a7a9ad', fur2: '#96989c', edge: '#6a6c70', patch: '#c4c6ca', patch2: '#d4d6da', eye: '#b8d48a', earIn: '#c9a6a2', lid: '#3e3e42' } },
    fousek: { pattern: 'none', fluff: 4, whisk: 1.45, c: { fur: '#f7f4ef', fur2: '#e8e3db', edge: '#c6bdb0', ol: '#5a4d44', eye: '#86b8e8', earIn: '#ecb8b4', lid: '#5a4d44', nose: '#eaa2a2' } },
  };
  function withCoat(coat, fn) {
    const save = COAT;
    Object.assign(C, KOXA_C, coat.c); COAT = coat;
    try { return fn(); } finally { Object.assign(C, KOXA_C); COAT = save; }
  }
  // neighbour(id, pose, opts): a visitor drawn like cat() (every pose works; sit, walk, loaf and onFence are the usual ones).
  // opts.coat = a neighbour id whose coat to wear (a kitten 'k1' in Mourek's coat); otherwise the id's own coat, Mourek's
  // when unknown. With opts.kit > 0 the coat's size is not used (a kitten is kitScale(kit) big), and a kitten (kit ≥ .5)
  // has neither heavy old lids nor a torn ear.
  function neighbour(id, pose, x) {
    const cid = x && typeof x === 'object' && NEIGHBOURS[x.coat] ? x.coat : NEIGHBOURS[id] ? id : 'mourek';
    let nb = NEIGHBOURS[cid];
    const k = x && typeof x === 'object' ? Math.min(1, +x.kit) : 0;
    if (k > 0) nb = Object.assign({}, nb, { size: 0 }, k >= 0.5 ? { old: false, torn: false } : {});
    return withCoat(nb, () => cat(pose, x)).replace('class="koxa ', `class="koxa kx-nb kx-nb-${cid} `);
  }
  const neighbours = {};
  for (const k of Object.keys(NEIGHBOURS)) neighbours[k] = { size: NEIGHBOURS[k].size || 1 };

  /* ---------- Anička: paní Nováková's granddaughter (6–7 years), seen from the side ---------- */
  // girl(pose, opts) → <svg class="kx-girl kx-g-<pose>"> viewBox 0 0 240 340 = GIRL_BOX. 1 unit = 1 room unit at scale 1
  // (the cat's box is 212 room units, so she stands ~305 tall, about twice a sitting Koxa; the head is ~1/5 of that).
  // She faces right; opts.flip mirrors her round x = 120, so the anchor stays put. The anchor (GIRL_BOX.ax, .ay) =
  // (120, 330) is the point between her soles: put it on the floor spot; 'sit' (bench) has its own anchor, the seat
  // under her bottom (girlPoints(pose, opts).anchor), to put on the bench's seat top (rooms.garden.spots.bench).
  // Poses (GIRL_POSES): stand, walk (legs and arms swing by CSS, the step time --kx-step on any ancestor, 1.2 s by
  // default; set it to GIRL_STRIDE × her scale / speed so the feet never glide), crouch (squatting, the near hand
  // reaching forward low: points.hand), sit (on the bench; opts.floor = cross-legged on the rug; points.lap = where a
  // curled cat lies; opts.lapCat = the near arm round a cat lying there), hold (standing, both arms forward at chest
  // height: put Koxa's 'carried' anchor (ANCHORS.carried) on points.hold), ribbon (a short stick with a fluttering
  // ribbon, the arm sweeping, by CSS; points.ribbon = the ribbon's end), wave (the near hand waving by her head),
  // call (hands cupped round the open mouth: "Kočičko!"), whisper (crouched, a finger on her lips), bend (half-way down:
  // shown about 130 ms between a standing and a low pose), back (seen from behind, her hands clasped: at a window; no
  // food, no mouth point), front (facing the player, no food: the moment she turns round; with hug Koxa hangs before her).
  // In-betweens with Koxa ('carried' at points.hold): bend + lift 1 (just off the floor, beside her face), bend + lift 2
  // (half-way up), then hold + hug; sit + hug true (seated, Koxa upright before her knees), sit + hug 'low' (Koxa in her
  // lap pose at points.lap, a little above the lap), then lapCat. ribbon: true (walk: dragged behind her on the floor) or
  // 'hide' (stand: behind her back, its end peeking out).
  // More options: nod = -20..20 degrees added to the head (+ down; 'back': half of it, a tilt), tiptoe (stand, back: up
  // on her toes once, 1.6 s), palm (crouch: the near hand offered, the palm up), grab (crouch: both hands forward, before
  // the lift), both at reach, moved nearer when it is further than her arm; rest (crouch: the forearms on her knees),
  // chair (sit: the shins hang down and swing, still with lapCat), hug (hold: both arms round the cat BELOW her cheeks,
  // points.hold lower; without it the arm crosses her face), hold (walk, bend: the same arms, the legs walk).
  // She is never frozen: standing she sways round her soles (kx-gidle), her head nods (kx-gnodl), both from --kx-sync.
  // opts = { mood: 'happy'|'calm'|'sad' (the mouth and brows), flip, floor (sit), lapCat (sit), layer, winter, food }.
  // winter: a coat with fur, a knitted hat, a scarf, mittens and boots over the same poses (outdoors in winter).
  // food: 'bun' | 'braid' in her far hand in any pose, so the near one keeps holding or stroking the cat; bite = how much
  // is eaten (0–3, 3 = all of it), eat: the food at her open mouth, chew: a full cheek, chewing by CSS (kx-gchew).
  // reach (crouch) = { x, y }: where her near hand strokes, in her viewBox (unflipped).
  // layer: 'body' = everything but the near arm, 'arm' = only the near arm (with the stick in 'ribbon'); draw a cat in
  // her arms or on her lap between the two (hold, sit with lapCat), so her hand lies over the cat.
  // girlPoints(pose, opts) → { anchor, head, mouth, hand, lap, hold, ribbon } ({x, y} in her viewBox, flip applied;
  // null where the pose has none): hand = the near hand, lap = the top of her thighs (a cat's box point (100, 186)
  // goes there, see GIRL_LAP_CAT for the box size), hold = where the carried cat's anchor goes. The values (facing right):
  //   crouch hand (204, 284) = 46 above the floor, 84 ahead of the anchor: a loafing cat's back (her box ~ (198, 330));
  //   sit lap (146, 278), anchor = the seat (110, 300); sit floor lap (144, 292), anchor (120, 330);
  //   hold (168, 142), with hug or walking (173, 153), bend (184, 182); palm (193, 277), grab (194, 266); ribbon end (256, 298); mouth (150, 77) standing.
  const GIRL_BOX = { w: 240, h: 340, ax: 120, ay: 330 };
  const GIRL_POSES = ['stand', 'walk', 'crouch', 'sit', 'hold', 'ribbon', 'wave', 'call', 'whisper', 'bend', 'back', 'front'];
  const GIRL_STRIDE = 144;                 // room units she moves per leg cycle at scale 1 (kx-gstride ±20°, hip to sole 126)
  const GIRL_LAP_CAT = 130;                // a small cat's box (room units) for lapCurl on her lap (the dev sheet); the game keeps Koxa's own size
  const GC = {
    skin: '#f2c9a8', skin2: '#e2b28c', skinOl: '#8a5a3a', hair: '#8a5228', hair2: '#704020', hairHi: '#a86a38', hairOl: '#3e2412',
    dress: '#e0574a', dress2: '#c94a3f', dressOl: '#7a2a22', dot: '#fff1e0', collar: '#fff8ee', collarOl: '#9a7a5a',
    tights: '#5b72b0', tights2: '#4a5e96', tightsOl: '#26305a', shoe: '#8f2f25', shoeOl: '#3e140e',
    bow: '#f2c230', bow2: '#d9a820', bowOl: '#7a5a10', eye: '#2e2118', blush: '#ec8a84', mouth: '#8a3a2a', inMouth: '#a8403a',
    stick: '#9a6a3a', stickOl: '#4a2e18',
    coat: '#3f8f86', coat2: '#347a72', coatOl: '#1c4640', fur: '#fbf3e4', furOl: '#8f7f66', wool: '#d9483c', wool2: '#b93a30', woolOl: '#6e1f18', boot: '#8a5a32', bootOl: '#3e2412',
  };
  const GOLW = 5;   // the outline stroke, as the cats' (half of it shows outside)
  // groups of parts: in each group all outlines first, then the fills (one outline round the group's silhouette, thin
  // edges inside); groups drawn later get their own outline over the earlier ones (an arm over the dress)
  function GRig() {
    const out = [];
    let ol = [], fi = [];
    const G = {
      defs: [],
      part(d, fill, olc, edge = true) {
        ol.push(`<path d="${d}" fill="${olc}" stroke="${olc}" stroke-width="${GOLW}" stroke-linejoin="round"/>`);
        fi.push(`<path d="${d}" fill="${fill}"${edge ? ` stroke="${olc}" stroke-width="1.3" stroke-linejoin="round"` : ''}/>`);
      },
      // a limb: a thick round stroke through the points (a bend at each middle point)
      limb(pts, w, fill, olc) {
        const d = 'M' + pts.map(q => r1(q[0]) + ' ' + r1(q[1])).join('L');
        ol.push(`<path d="${d}" fill="none" stroke="${olc}" stroke-width="${w + GOLW}" stroke-linecap="round" stroke-linejoin="round"/>`);
        fi.push(`<path d="${d}" fill="none" stroke="${olc}" stroke-width="${w + 2.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`);
      },
      raw(s) { fi.push(s); },
      open(tf, cls, ox = 0, oy = 0) {
        const g = (tf ? `<g transform="${tf}">` : '<g>') + (cls ? `<g class="${cls}" style="transform-origin:${r1(ox)}px ${r1(oy)}px">` : '<g>');
        ol.push(g); fi.push(g);
      },
      close() { ol.push('</g></g>'); fi.push('</g></g>'); },
      flush() { if (ol.length) out.push(`<g>${ol.join('')}</g><g>${fi.join('')}</g>`); ol = []; fi = []; },
      svg() { G.flush(); return out.join(''); },
    };
    return G;
  }
  // an ellipse path turned by rot degrees (arcs, so it stays smooth)
  function ellR(cx, cy, rx, ry, rot = 0) {
    const a = rot * Math.PI / 180, dx = r2(rx * Math.cos(a)), dy = r2(rx * Math.sin(a));
    return `M${r2(cx - dx)} ${r2(cy - dy)}a${rx} ${ry} ${rot} 1 0 ${r2(2 * dx)} ${r2(2 * dy)}a${rx} ${ry} ${rot} 1 0 ${r2(-2 * dx)} ${r2(-2 * dy)}Z`;
  }
  // two-bone reach: the middle joint (elbow, knee) between a and b; side 1 bends it to the left of a → b (for her, facing
  // right: an elbow down or back), -1 to the right (a knee forward)
  function ik(a, b, l1, l2, side) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, d = Math.min(l1 + l2 - 0.01, L);
    const ux = dx / L, uy = dy / L, p = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - p * p));
    return [a[0] + p * ux + side * h * uy, a[1] + p * uy - side * h * ux];
  }
  const gTurn = (p, c, deg) => { const a = deg * Math.PI / 180, x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)]; };
  const G_WAIST = [122, 164], G_NECK = [122, 96], G_ARM = [40, 36], G_LEG = [58, 56];
  // every pose as a spec: hip joint H, torso lean a (degrees, + = forward), head nod hr, legs (knee k, ankle f, shoe turn
  // s), arms (hand h, side, hand kind), skirt, mouth; the drawing and girlPoints() both read it
  function girlSpec(pose, o) {
    const S = { H: [122, 204], a: 0, hr: 0, skirt: 'stand', legs: null, arms: null, mouth: null, anchor: [120, 330] };
    const standLegs = { near: { k: [124, 262], f: [124, 318] }, far: { k: [114, 262], f: [112, 318] } };
    if (pose === 'stand' || pose === 'walk' || pose === 'hold' || pose === 'ribbon' || pose === 'wave' || pose === 'call') S.legs = standLegs;
    if (pose === 'walk') S.walk = true;
    if (pose === 'bend') {   // half-way down, both ways: the knees give, the back leans
      S.H = [106, 240]; S.a = 24; S.hr = -10; S.skirt = 'bend';
      S.legs = { near: { k: [150, 274], f: [126, 317], s: 0 }, far: { k: [142, 270], f: [115, 317], s: 0 } };
      S.arms = { near: { h: [168, 236], side: 1 }, far: { h: [162, 228], side: 1 } };
      if (o.lift === 1) { S.hold = [233, 182]; S.arms = { near: { h: [201, 206], side: -1 }, far: { h: [208, 200], side: -1 } }; }   // Koxa just off the floor, beside her face
      else if (o.lift === 2) {   // half-way up with her
        S.H = [117, 216]; S.a = 13; S.hr = -2; S.hold = [206, 166];
        S.legs = { near: { k: [144, 266], f: [125, 318], s: 0 }, far: { k: [135, 264], f: [114, 318], s: 0 } };
        S.arms = { near: { h: [180, 191], side: -1 }, far: { h: [188, 186], side: -1 } };
      } else if (o.hold) { S.hold = [184, 182]; S.arms = { near: { h: [160, 215], side: -1 }, far: { h: [170, 210], side: -1 } }; }
    }
    if (pose === 'back') {
      S.legs = { near: { k: [129, 262], f: [129, 318] }, far: { k: [111, 262], f: [111, 318] } };
      S.arms = { near: { h: [125, 183], side: 1 }, far: { h: [115, 181], side: -1 } };
    }
    if (pose === 'front') {
      S.legs = { near: { k: [129, 262], f: [129, 318] }, far: { k: [111, 262], f: [111, 318] } };
      S.arms = o.hug ? { near: { h: [155, 187], side: -1 }, far: { h: [85, 187], side: 1 } } : { near: { h: [150, 182], side: 1 }, far: { h: [90, 182], side: -1 } };
      if (o.hug) S.hold = [120, 153];
    }
    if (pose === 'stand' || pose === 'walk') S.arms = { near: { h: [126, 184], side: 1 }, far: { h: [112, 184], side: 1 } };
    if (pose === 'walk' && o.ribbon && !o.hold) {   // the ribbon dragged behind her along the floor
      S.arms.near = { h: [92, 174], side: -1, stick: [52, 238], trail: true }; S.ribbon = [[52, 238], [36, 284], [8, 322], [-38, 325]];
    }
    if (pose === 'stand' && o.ribbon === 'hide') { S.arms.near = { h: [94, 172], side: -1 }; S.ribbon = [[90, 176], [79, 188], [75, 202], [79, 216], [75, 230], [66, 240]]; }   // behind her back
    if (pose === 'hold') {
      S.hold = [168, 142];
      S.arms = { near: { h: [152, 174], side: 1 }, far: { h: [166, 166], side: 1 } };
      S.hr = 8;
    }
    if (pose === 'hold' && o.hug || pose === 'walk' && o.hold) {   // both arms round a big cat, below her cheeks
      S.still = true; S.hold = [173, 153]; S.hr = 10;
      S.arms = { near: { h: [150, 184], side: -1 }, far: { h: [160, 180], side: -1 } };
    }
    if (pose === 'wave') S.arms = { near: { h: [174, 66], side: -1, kind: 'open', wave: true }, far: { h: [112, 184], side: 1 } };
    if (pose === 'call') { S.hr = -8; S.mouth = 'call'; S.arms = { near: { h: [163, 84], side: -1, kind: 'cup' }, far: { h: [166, 74], side: -1, kind: 'cup' } }; }
    if (pose === 'ribbon') {
      S.hr = 10;
      S.arms = { near: { h: [168, 168], side: 1, kind: 'grip', stick: [232, 228] }, far: { h: [116, 184], side: 1 } };
      S.ribbon = [[232, 228], [238, 252], [250, 272], [256, 298]];
    }
    if (pose === 'crouch' || pose === 'whisper') {
      S.H = [100, 292]; S.a = 30; S.hr = -18; S.skirt = 'crouch';
      S.legs = { near: { k: [152, 266], f: [128, 316], s: -12 }, far: { k: [144, 262], f: [118, 316], s: -12 } };
      if (pose === 'crouch' && o.rest) S.arms = { near: { h: [167, 264], side: -1 }, far: { h: [173, 258], side: -1 } };   // the forearms on her knees
      else if (pose === 'crouch') S.arms = { near: { h: o.reach ? [o.reach.x, o.reach.y] : [186, 272], side: 1 }, far: { h: [158, 252], side: 1 } };
      else { S.hr = -8; S.mouth = 'whisper'; S.arms = { near: { h: [0, 0], side: -1, kind: 'finger', toMouth: true }, far: { h: [158, 252], side: 1 } }; }
    }
    if (pose === 'crouch' && o.palm) { S.arms.near = { h: o.reach ? S.arms.near.h : [193, 277], side: -1, kind: 'palm' }; if (!o.rest) S.arms.far = { h: [170, 260], side: -1 }; }
    if (pose === 'crouch' && o.grab) { const h = o.reach ? S.arms.near.h : [194, 266]; S.arms = { near: { h, side: -1 }, far: { h: [h[0] + 7, h[1] - 6], side: -1 } }; }
    if (pose === 'sit') {
      S.hr = 12;
      if (o.floor) {
        S.H = [108, 312]; S.a = -2; S.skirt = 'floor';
        S.legs = { near: { k: [168, 302], f: [146, 318], s: 0 }, far: { k: [160, 294], f: [128, 314], s: 0 } };
        S.lap = [144, 292];
      } else {
        S.H = [110, 290]; S.a = -4; S.skirt = 'sit'; S.anchor = [110, 300];
        S.legs = { near: { k: [168, 288], f: [200, 328], s: -10 }, far: { k: [160, 284], f: [190, 326], s: -10 } };
        S.lap = [146, 278];
        if (o.chair) S.legs = { near: { k: [166, 289], f: [167, 340], dangle: true }, far: { k: [158, 286], f: [157, 337], dangle: true } };   // the shins hang down
      }
      if (o.hug === 'low') { S.lap = [S.lap[0] + 8, S.lap[1] - 15]; S.hr = 8; }          // Koxa just above her lap, already lying
      else if (o.hug) { S.hold = o.floor ? [201, 184] : [186, 226]; S.hr = 4; }            // Koxa still upright, in front of her knees
      S.arms = S.hold ? { near: { h: [S.hold[0] - 30, S.hold[1] + (o.floor ? 62 : 30)], side: -1 }, far: { h: [S.hold[0] - 24, S.hold[1] + (o.floor ? 56 : 26)], side: -1 } } : o.lapCat || o.hug
        ? { near: { h: [S.lap[0] + 22, S.lap[1] - 30], side: 1 }, far: { h: [S.lap[0] + 16, S.lap[1] - 40], side: 1 } }
        : { near: { h: [S.lap[0] - 2, S.lap[1] - 12], side: 1 }, far: { h: [S.lap[0] + 2, S.lap[1] - 10], side: 1 } };
    }
    if (!S.legs) S.legs = standLegs;
    if (!S.arms) S.arms = { near: { h: [126, 184], side: 1 }, far: { h: [112, 184], side: 1 } };
    if (o.food) {   // both hands off her mouth: the far one brings the food
      S.mouth = o.eat ? 'eat' : o.chew ? 'chew' : null;
      if (S.arms.near.toMouth) S.arms.near = { h: [160, 262], side: 1 };
      if (S.arms.near.kind === 'cup') { S.arms.near = { h: [126, 184], side: 1 }; S.hr = 0; }
      // the near hand when it is free, over the dress; else the far one, reaching round from behind
      const A0 = o.layered || o.lapCat || S.hold || pose === 'ribbon' || o.layer ? 'far' : 'near';
      S.arms[A0] = { h: [0, 0], side: -1, food: true }; S.eats = A0;
    }
    if (+o.nod) S.hr += Math.max(-20, Math.min(20, +o.nod)) * (pose === 'back' || pose === 'front' ? 0.5 : 1);
    // the transforms: standing coordinates → the pose (torso round the waist, head round the neck)
    S.W = gTurn([S.H[0], S.H[1] - 40], S.H, S.a);
    S.body = p => { const q = gTurn(p, G_WAIST, S.a); return [q[0] - G_WAIST[0] + S.W[0], q[1] - G_WAIST[1] + S.W[1]]; };
    S.head = p => S.body(gTurn(p, G_NECK, S.hr));
    S.bodyTf = `translate(${r1(S.W[0] - G_WAIST[0])} ${r1(S.W[1] - G_WAIST[1])}) rotate(${S.a} ${G_WAIST[0]} ${G_WAIST[1]})`;
    S.headTf = S.bodyTf + ` rotate(${S.hr} ${G_NECK[0]} ${G_NECK[1]})`;
    S.mouthPt = S.head(pose === 'front' ? [120, 78] : [150, 77]);
    if (pose === 'crouch' && (o.palm || o.grab)) for (const [A, sh] of [[S.arms.near, [121, 115]], [S.arms.far, [114, 114]]]) {   // never a stretched arm
      const c = S.body(sh), dx = A.h[0] - c[0], dy = A.h[1] - c[1], d = Math.hypot(dx, dy), m = G_ARM[0] + G_ARM[1] - 1;
      if (d > m) A.h = [c[0] + dx * m / d, c[1] + dy * m / d];
    }
    S.idle = ['stand', 'back', 'front', 'hold', 'wave', 'call'].includes(pose);
    S.tip = !!o.tiptoe && (pose === 'stand' || pose === 'back');
    if (o.food) S.arms[S.eats].h = o.eat ? [S.mouthPt[0] + 17, S.mouthPt[1] + 7] : [S.mouthPt[0] + 21, S.mouthPt[1] + (S.hold ? 10 : 24)];
    if (S.arms.near.toMouth) { const m = S.mouthPt; S.arms.near.h = [m[0] + 3, m[1] + 21]; }
    return S;
  }
  function shoe(G, x, y, s) {
    // y = the ankle; the sole 12 lower; toes to the right; s = turned by s degrees round the ankle
    G.open(s ? `rotate(${s} ${x} ${y})` : '');
    if (G.winter) {   // a boot with a fur cuff
      G.part(`M${x - 9} ${y - 17}Q${x - 8} ${y - 4} ${x - 10} ${y + 4}Q${x - 11} ${y + 12} ${x - 6} ${y + 12}H${x + 18}Q${x + 24} ${y + 12} ${x + 22} ${y + 4}Q${x + 18} ${y - 3} ${x + 10} ${y - 4}L${x + 9} ${y - 17}Z`, GC.boot, GC.bootOl);
      G.raw(`<path d="M${x - 9} ${y + 8.6}H${x + 21}" stroke="${GC.bootOl}" stroke-width="2" opacity=".55"/>`);
      G.part(`M${x - 11} ${y - 21}Q${x} ${y - 24} ${x + 11} ${y - 21}Q${x + 13} ${y - 17} ${x + 11} ${y - 13}Q${x} ${y - 10} ${x - 11} ${y - 13}Q${x - 13} ${y - 17} ${x - 11} ${y - 21}Z`, GC.fur, GC.furOl);
      G.close();
      return;
    }
    G.part(`M${x - 9} ${y - 2}Q${x - 11} ${y + 12} ${x - 6} ${y + 12}H${x + 17}Q${x + 23} ${y + 12} ${x + 21} ${y + 5}Q${x + 17} ${y - 2} ${x + 6} ${y - 3}Z`, GC.shoe, GC.shoeOl);
    G.raw(`<path d="M${x - 1} ${y - 2}L${x + 9} ${y + 3}" stroke="${GC.shoeOl}" stroke-width="2.2" stroke-linecap="round"/><path d="M${x + 12} ${y + 3}q4 -1 6 2" fill="none" stroke="#c4584a" stroke-width="1.6" stroke-linecap="round"/>`);
    G.close();
  }
  function girlLeg(G, S, L, far, ph) {
    const fill = far ? GC.tights2 : GC.tights, hip = [S.H[0] + (far ? -7 : 2), S.H[1]];
    if (S.walk) {
      // the leg swings at the hip, the shin bends at the knee (kx-gleg / kx-gknee, phase A or B)
      const k = [hip[0], hip[1] + G_LEG[0]], f = [k[0], k[1] + G_LEG[1]];
      G.open('', 'kx-gleg' + ph, hip[0], hip[1]);
      G.limb([hip, k], 15, fill, GC.tightsOl);
      G.open('', 'kx-gknee' + ph, k[0], k[1]);
      G.limb([k, f], 14, fill, GC.tightsOl);
      shoe(G, f[0], f[1], 0);
      G.close(); G.close();
      return;
    }
    if (S.skirt === 'crouch') { hip[0] += (L.k[0] - hip[0]) * 0.4; hip[1] += (L.k[1] - hip[1]) * 0.4; }   // squatting, the thigh starts under the skirt, not behind it
    if (L.dangle) {   // the shin and the shoe swing at the knee (kx-gdangle), still under a cat
      G.limb([hip, L.k], 15, fill, GC.tightsOl);
      G.open('', S.dangle ? 'kx-gdangle' + (far ? ' kx-gdangle2' : '') : '', L.k[0], L.k[1]);
      G.limb([L.k, L.f], 14.4, fill, GC.tightsOl);
      shoe(G, L.f[0], L.f[1], 6);
      G.close();
      return;
    }
    if (S.tip) {   // on tiptoe: the leg goes up with her, the shoe turns round its toe
      G.open('', 'kx-gtip'); G.limb([hip, L.k, L.f], 15, fill, GC.tightsOl); G.close();
      G.open('', 'kx-gtips', L.f[0] + 17, L.f[1] + 12); shoe(G, L.f[0], L.f[1], 0); G.close();
      return;
    }
    G.limb([hip, L.k, L.f], 15, fill, GC.tightsOl);
    shoe(G, L.f[0], L.f[1], L.s || 0);
  }
  function girlHand(G, p, kind) {
    const skin = G.winter ? GC.wool : GC.skin, skinOl = G.winter ? GC.woolOl : GC.skinOl;   // mittens in winter
    if (kind === 'cup') { G.part(ellR(p[0], p[1], 6, 9, -10), skin, skinOl); return; }
    if (kind === 'finger') {   // a fist with the forefinger up across the lips
      G.part(ellR(p[0], p[1], 6.5, 6), skin, skinOl);
      G.limb([[p[0] - 1, p[1] - 3], [p[0] - 3, p[1] - 16]], 4.2, skin, skinOl);   // its tip ends on the lips, below the nose
      return;
    }
    if (kind === 'palm') {     // offered to the cat: flat, the palm up, the thumb along its near side
      G.part(ellR(r1(p[0] + 1), r1(p[1] - 4.6), 3, 4.6, 24), skin, skinOl);
      G.part(ellR(r1(p[0] + 4), r1(p[1] + 0.6), 10, 4.8, -10), skin, skinOl);
      return;
    }
    if (kind === 'open') {     // an open palm with the thumb
      G.part(`M${p[0] - 7} ${p[1] + 6}Q${p[0] - 9} ${p[1] - 8} ${p[0] - 2} ${p[1] - 10}Q${p[0] + 6} ${p[1] - 11} ${p[0] + 7} ${p[1] - 2}Q${p[0] + 8} ${p[1] + 7} ${p[0]} ${p[1] + 8}Z`, skin, skinOl);
      G.part(ellR(p[0] + 8, p[1] + 3, 4, 2.6, -40), skin, skinOl);
      return;
    }
    G.part(ellR(p[0], p[1], 6.6, 6), skin, skinOl, !!G.winter);   // a bare hand without a seam at the wrist, else it is a ball on a stick
  }
  function girlArm(G, S, A, far, ph) {
    const sh = S.body(far ? [A.food ? 129 : 114, 114] : [121, 115]), warm = G.winter, fill = warm ? (far ? GC.coat2 : GC.coat) : far ? GC.skin2 : GC.skin, ol = warm ? GC.coatOl : GC.skinOl, fat = warm ? 2.5 : 0;
    const el = ik(sh, A.h, G_ARM[0], G_ARM[1], A.side);
    const hand = A.h;
    const swing = S.walk && !S.still && !A.food && !A.trail;
    if (swing) G.open('', 'kx-garm' + ph, sh[0], sh[1]);
    if (A.wave) {
      G.limb([sh, el], 11 + fat, fill, ol);
      G.open('', 'kx-gwave', el[0], el[1]);
      G.limb([el, hand], 10 + fat, fill, ol);
      girlHand(G, hand, 'open');
      G.close();
    } else if (A.stick) {
      G.open('', A.trail ? '' : 'kx-gsweep', sh[0], sh[1]);
      G.limb([sh, el, hand], 10.5 + fat, fill, ol);
      // the stick from the fist, the ribbon flutters from its tip in three linked pieces (kx-gfl)
      const tip = A.stick, R = S.ribbon;
      G.limb([[hand[0] - 6, hand[1] - 6], tip], 3.4, GC.stick, GC.stickOl);
      girlHand(G, hand);
      for (let i = 0; i < 3; i++) {
        const a = R[i], b = R[i + 1], m = [(a[0] + b[0]) / 2 + (i % 2 ? -6 : 6), (a[1] + b[1]) / 2];
        G.open('', A.trail ? 'kx-gtrail kx-gfl' + i : 'kx-gfl kx-gfl' + i, a[0], a[1]);
        G.raw(`<path d="M${r1(a[0])} ${r1(a[1])}Q${r1(m[0])} ${r1(m[1])} ${r1(b[0])} ${r1(b[1])}" fill="none" stroke="${GC.bowOl}" stroke-width="9.4" stroke-linecap="round"/><path d="M${r1(a[0])} ${r1(a[1])}Q${r1(m[0])} ${r1(m[1])} ${r1(b[0])} ${r1(b[1])}" fill="none" stroke="${GC.bow}" stroke-width="6" stroke-linecap="round"/>`);
      }
      for (let i = 0; i < 3; i++) G.close();
      G.close();
    } else {
      G.limb([sh, el, hand], (far ? 10 : 10.5) + fat, fill, ol);
      if (!A.food) girlHand(G, hand, A.kind);   // the hand with the food comes over her face (girl())
    }
    if (warm) {   // the fur cuff at the wrist
      if (!A.food) { const d = Math.hypot(hand[0] - el[0], hand[1] - el[1]) || 1, q = [hand[0] - (hand[0] - el[0]) / d * 7, hand[1] - (hand[1] - el[1]) / d * 7]; if (!A.wave && !A.stick) G.part(ellR(r1(q[0]), r1(q[1]), 3.6, 8, r1(Math.atan2(hand[1] - el[1], hand[0] - el[0]) * 180 / Math.PI)), GC.fur, GC.furOl); }
      if (swing) G.close();
      return;
    }
    // the puffed short sleeve over the shoulder, along the upper arm
    const ang = Math.atan2(el[1] - sh[1], el[0] - sh[0]) * 180 / Math.PI, sc = [sh[0] + (el[0] - sh[0]) * 0.16, sh[1] + (el[1] - sh[1]) * 0.16];
    G.part(ellR(r1(sc[0]), r1(sc[1]), 12, 10, r1(ang)), far ? GC.dress2 : GC.dress, GC.dressOl);
    if (swing) G.close();
  }
  // a braid: lobes along a curve, the bow near its end and a little tuft
  function braid(G, p, far) {
    const pts = sample(p, 5), n = pts.length, col = far ? GC.hair2 : GC.hair;
    for (let i = 1; i < n - 1; i++) {
      const a = pts[i - 1], b = pts[i + 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, w = 7.4 - i * 0.5;
      G.part(ellR(r1(pts[i][0]), r1(pts[i][1]), 7, r1(w), r1(ang)), col, GC.hairOl);
    }
    const e = pts[n - 1], e0 = pts[n - 2], ang = Math.atan2(e[1] - e0[1], e[0] - e0[0]);
    const tuft = [e[0] + Math.cos(ang) * 9, e[1] + Math.sin(ang) * 9];
    G.part(`M${r1(e[0] - 4)} ${r1(e[1])}L${r1(tuft[0] - 6)} ${r1(tuft[1] + 4)}Q${r1(tuft[0])} ${r1(tuft[1] + 8)} ${r1(tuft[0] + 6)} ${r1(tuft[1] + 4)}L${r1(e[0] + 4)} ${r1(e[1])}Z`, col, GC.hairOl);
    girlBow(G, e[0], e[1], ang * 180 / Math.PI + 90, far);
  }
  function girlBow(G, x, y, rotDeg, far) {
    const c = far ? GC.bow2 : GC.bow;
    G.open(`translate(${r1(x)} ${r1(y)}) rotate(${r1(rotDeg)})`);
    G.part('M0 0L-12 -8Q-15 0 -12 8Z', c, GC.bowOl); G.part('M0 0L12 -8Q15 0 12 8Z', c, GC.bowOl);
    G.part(ellR(0, 0, 3.6, 3.4), c, GC.bowOl);
    G.close();
  }
  function girlHead(G, S, o, part) {
    // in standing coordinates (the head round (126, 60)), turned by S.headTf; part 'far' = only the far braid
    G.open(S.headTf, S.walk ? '' : 'kx-gnodl', G_NECK[0], G_NECK[1]);
    if (part === 'far') { braid(G, [104, 52, 92, 56, 82, 66, 78, 86], true); G.close(); return; }
    braid(G, [106, 74, 102, 90, 96, 102, 92, 120], false);
    G.part(ellR(126, 60, 32, 31), GC.skin, GC.skinOl);
    // hair: the cap over the top and the back, the fringe, a shine
    G.part('M158 50C156 26 128 18 108 26C90 34 86 62 94 80C98 88 104 94 112 92C108 82 108 72 113 64C118 56 124 48 134 44C146 40 154 44 158 50Z', GC.hair, GC.hairOl);
    G.part('M124 40C136 28 158 32 161 52L157 56Q154 49 150 53Q146 46 141 50Q137 44 131 48Q127 43 122 46Z', GC.hair, GC.hairOl);
    G.raw(`<path d="M104 40Q114 28 130 27" fill="none" stroke="${GC.hairHi}" stroke-width="3" stroke-linecap="round"/>`);
    // the ear in front of the hair
    G.part(ellR(112, 66, 5.6, 7.6, 8), GC.skin, GC.skinOl);
    G.raw(`<path d="M113 62q-3 4 0 8" fill="none" stroke="${GC.skinOl}" stroke-width="1.4" stroke-linecap="round"/>`);
    // the face, turned three quarters to the right: two dot eyes, a small nose on the contour, rosy cheeks
    const mood = o.mood, m = S.mouth;
    let f = `<g class="kx-geyes" style="transform-origin:144px 60px"><circle cx="136" cy="60" r="3.6" fill="${GC.eye}"/><circle cx="151.5" cy="59.5" r="3" fill="${GC.eye}"/>` +
      '<circle cx="137.2" cy="58.7" r="1.1" fill="#fff"/><circle cx="152.4" cy="58.3" r=".9" fill="#fff"/></g>';
    if (m === 'chew') f = `<path d="M131.6 61Q136 55.6 140.4 61M148 60.4Q151.6 55.8 155.2 60.2" fill="none" stroke="${GC.eye}" stroke-width="2.2" stroke-linecap="round"/>`;   // eyes closed with pleasure
    if (mood === 'sad') f += `<path d="M130 50Q135 47 140 49M148 48Q152 46 156 49" fill="none" stroke="${GC.hairOl}" stroke-width="1.6" stroke-linecap="round"/>`;
    f += `<path d="M157 61Q163 65 157.5 69" fill="${GC.skin}" stroke="${GC.skinOl}" stroke-width="1.6" stroke-linecap="round"/>`;
    f += `<g fill="${GC.blush}" opacity=".55"><ellipse cx="135" cy="71" rx="6.5" ry="3.8"/><ellipse cx="156" cy="70.5" rx="2.6" ry="3"/></g>`;
    if (m === 'eat') f += `<path d="M144 72.5Q151 70.5 157 72.5Q158 82 151 83Q144 82 144 72.5Z" fill="${GC.inMouth}" stroke="${GC.mouth}" stroke-width="1.4" stroke-linejoin="round"/>`;
    else if (m === 'chew') f += `<g class="kx-gchew" style="transform-origin:146px 70px"><path d="M133 68Q137 62.6 143.6 65.6Q148 69 145.6 75.4Q142 80.6 136 78.4Q131 74.6 133 68Z" fill="${GC.skin}"/><path d="M133.4 76.6Q139 81.6 144.6 77" fill="none" stroke="${GC.skinOl}" stroke-width="1.2" stroke-linecap="round" opacity=".7"/><ellipse cx="138.6" cy="71.4" rx="6.4" ry="4.4" fill="${GC.blush}" opacity=".6"/><path d="M146.6 77.4Q150.4 80 154.6 76.4" fill="none" stroke="${GC.mouth}" stroke-width="1.9" stroke-linecap="round"/></g>`;
    else if (m === 'call') f += `<ellipse cx="150" cy="77" rx="3.6" ry="4.6" fill="${GC.mouth}" stroke="${GC.mouth}" stroke-width="1"/>`;
    else if (m === 'whisper') f += `<path d="M146 77q3 -2.4 6 0" fill="none" stroke="${GC.mouth}" stroke-width="1.8" stroke-linecap="round"/>`;
    else if (mood === 'happy') f += `<path d="M142.5 74Q149 76 155 73Q153 82 148 81.5Q143.5 81 142.5 74Z" fill="${GC.inMouth}" stroke="${GC.mouth}" stroke-width="1.4" stroke-linejoin="round"/><path d="M143.5 74.6Q149 76.4 154.4 73.8L154 75.4Q149 77.6 144 76Z" fill="#fff"/>`;
    else if (mood === 'sad') f += `<path d="M143 79Q148.5 74.5 154 78.5" fill="none" stroke="${GC.mouth}" stroke-width="1.8" stroke-linecap="round"/>`;
    else f += `<path d="M143 75Q149 79.5 154.5 74.5" fill="none" stroke="${GC.mouth}" stroke-width="1.8" stroke-linecap="round"/>`;
    G.raw(f);
    if (G.winter) {   // the knitted hat over the hair, the fringe looking out
      G.part('M94 47C90 20 108 5 128 6C150 8 163 25 161 41Z', GC.wool, GC.woolOl);
      G.raw(`<path d="M106 40Q105 22 116 10M124 36Q122 18 127 7M142 35Q143 20 137 9" fill="none" stroke="${GC.wool2}" stroke-width="2.2" stroke-linecap="round"/>`);
      G.part('M90 45Q124 27 162 37Q166 43 162 48Q126 38 93 57Q87 52 90 45Z', GC.fur, GC.furOl);
      G.part(ellR(125, 4, 10, 9.4), GC.fur, GC.furOl);
      G.raw(`<path d="M119 1l3 3M127 -2l-1 4M131 5l-4 1M121 9l3 -3" stroke="${GC.furOl}" stroke-width="1.2" stroke-linecap="round" opacity=".6"/>`);
    }
    G.close();
  }
  // what she eats in her far hand, round (0, 0) with the bitten side to the left (towards her mouth); bite 0–2
  const BITES = {
    bun: { fill: '#c98238', ol: '#6a3a14', in: '#f6dfa8',
      d: ['M-12 4Q-14 -9 0 -10Q14 -9 12 4Q11 8.6 7 8.6H-7Q-11 8.6 -12 4Z', 'M-4.4 -9.6Q14 -11.4 12 4Q11 8.6 7 8.6H-5Q-2 6 -4.6 3.6Q-1 .8 -4.4 -2Q-1.4 -5.4 -4.4 -9.6Z', 'M3.4 -9.6Q14 -8.6 12 4Q11 8.6 7 8.6H2.6Q5.4 6 3 3.6Q6.4 .8 3.4 -2Q6.4 -5.4 3.4 -9.6Z'],
      cut: ['', 'M-5 8.6Q-2 6 -4.6 3.6Q-1 .8 -4.4 -2Q-1.4 -5.4 -4.4 -9.6', 'M2.6 8.6Q5.4 6 3 3.6Q6.4 .8 3.4 -2Q6.4 -5.4 3.4 -9.6'],
      top: ['<path d="M-8 -5Q0 -10 8 -5" fill="none" stroke="#e9b266" stroke-width="2.6" stroke-linecap="round"/><path d="M-5 -6.6v.1M0 -8v.1M4.6 -6.4v.1M1.6 -4.6v.1M-2.4 -4.4v.1" stroke="#fffaf0" stroke-width="1.7" stroke-linecap="round"/>', '<path d="M1 -7.6Q5 -7.6 8 -5" fill="none" stroke="#e9b266" stroke-width="2.4" stroke-linecap="round"/><path d="M3 -6.4v.1M6.4 -5v.1" stroke="#fffaf0" stroke-width="1.7" stroke-linecap="round"/><ellipse cx="0" cy="1.6" rx="2.6" ry="3" fill="#4a2030"/>', '<ellipse cx="7" cy="2" rx="2" ry="2.8" fill="#4a2030"/>'] },
    braid: { fill: '#c98238', ol: '#6a3a14', in: '#f6dfa8',
      d: ['M-20 4Q-22 -3 -15 -4.6Q-13 -10 -7 -8.4Q-3 -12.6 2 -9.6Q7 -12.4 11 -8Q17 -8.6 18 -3.6Q23 -1 20 4.6Q18 8.6 13 8.6H-14Q-19 8.6 -20 4Z', 'M-9 -8.6Q-3 -12.6 2 -9.6Q7 -12.4 11 -8Q17 -8.6 18 -3.6Q23 -1 20 4.6Q18 8.6 13 8.6H-9.4Q-6 6 -9 3.4Q-5 .4 -8.6 -2.4Q-5.4 -5 -9 -8.6Z', 'M3 -10Q7 -12.4 11 -8Q17 -8.6 18 -3.6Q23 -1 20 4.6Q18 8.6 13 8.6H2.6Q6 6 3 3.4Q7 .4 3.4 -2.4Q6.6 -5.6 3 -10Z'],
      cut: ['', 'M-9.4 8.6Q-6 6 -9 3.4Q-5 .4 -8.6 -2.4Q-5.4 -5 -9 -8.6', 'M2.6 8.6Q6 6 3 3.4Q7 .4 3.4 -2.4Q6.6 -5.6 3 -10'],
      top: ['<path d="M-15 -4Q-13 3 -6 6M-7 -8Q-11 -1 -14 6M-7 -8Q-4 1 3 6M2 -9.4Q-3 -2 -5.6 6M2 -9.4Q5 0 12 6M11 -7.6Q6 -1 3.6 6M11 -7.6Q14 -1 18.6 3" fill="none" stroke="#8a4e1c" stroke-width="1.4" stroke-linecap="round"/>', '<path d="M2 -9.4Q-3 -2 -4.6 5M2 -9.4Q5 0 12 6M11 -7.6Q6 -1 3.6 6M11 -7.6Q14 -1 18.6 3" fill="none" stroke="#8a4e1c" stroke-width="1.4" stroke-linecap="round"/>', '<path d="M11 -7.6Q9 -1 12 6M11 -7.6Q14 -1 18.6 3" fill="none" stroke="#8a4e1c" stroke-width="1.4" stroke-linecap="round"/>'].map((q, i) => q +
        '<g fill="#f8e6bc" stroke="#a87c3c" stroke-width=".6">' + [[-11, -2, 24], [-2, -5, -20], [7, -4.4, 24], [14, -2.6, -16]].slice(i).map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="2.7" ry="1.3" transform="rotate(${a} ${x} ${y})"/>`).join('') + '</g>') },
  };
  function girlFood(G, S, o) {
    const h = S.arms[S.eats].h, F = BITES[o.food === 'braid' ? 'braid' : 'bun'], b = Math.max(0, Math.min(3, Math.round(+o.bite || 0)));
    G.flush();
    if (b < 3) {
      const x = r1(h[0] + (o.food === 'braid' ? 3 : 1)), y = r1(h[1] - 7);
      G.open(`translate(${x} ${y}) rotate(-8) scale(1.22)`);
      G.part(F.d[b], F.fill, F.ol);
      G.raw((F.cut[b] ? `<path d="${F.cut[b]}" transform="translate(1.2 0)" fill="none" stroke="${F.in}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : '') + F.top[b]);
      G.close();
      G.flush();
    } else G.raw(`<g fill="${F.fill}"><circle cx="${r1(h[0] - 9)}" cy="${r1(h[1] - 10)}" r="1.5"/><circle cx="${r1(h[0] - 3)}" cy="${r1(h[1] - 14)}" r="1.2"/><circle cx="${r1(h[0] - 13)}" cy="${r1(h[1] - 3)}" r="1.1"/></g>`);
    girlHand(G, h);
    G.flush();
  }
  // the dress: the bodice (turned with the torso) and the skirt for the pose, both with white dots; a sash bow at the back
  function girlDress(G, S, dotsId) {
    const warm = G.winter, fill = warm ? GC.coat : `url(#${dotsId})`, ol = warm ? GC.coatOl : GC.dressOl;
    const furHem = p => { const q = p.map(v => v.join(' ')); G.raw(`<path d="M${q[0]}Q${q[1]} ${q[2]}" fill="none" stroke="${GC.furOl}" stroke-width="11" stroke-linecap="round"/><path d="M${q[0]}Q${q[1]} ${q[2]}" fill="none" stroke="${GC.fur}" stroke-width="8" stroke-linecap="round"/>`); };
    G.open(S.bodyTf);
    G.part('M117 86H129V106H117Z', GC.skin, GC.skinOl);   // the neck
    G.close();
    const B = S.body;
    const wb = B([104, 160]), wf = B([140, 160]);
    if (S.skirt === 'stand') { G.part('M104 158L140 158Q150 194 162 230Q126 241 86 232Q96 196 104 158Z', fill, ol); if (warm) furHem([[88, 231], [126, 241], [160, 229]]); }
    else {
      // crouching or sitting: over the bottom and along the thigh (t of its length: the knees and shins show), the
      // hem hanging a little below the thigh; on the floor it rests on the floor
      const H = S.H, k = S.legs.near.k, t = { crouch: 0.72, sit: 0.86, floor: 0.7, bend: 0.74 }[S.skirt];
      const L = Math.hypot(k[0] - H[0], k[1] - H[1]), u = [(k[0] - H[0]) / L, (k[1] - H[1]) / L], n = [u[1], -u[0]];   // n = the thigh's top side
      const at = (a, b) => [H[0] + u[0] * a + n[0] * b, H[1] + u[1] * a + n[1] * b], fy = q => S.skirt === 'floor' ? [q[0], Math.min(q[1], 330)] : q;
      const back = fy(at(-12, -16)), under = fy(at(t * L * 0.5, -17)), hemB = fy(at(t * L, -13)), hemT = at(t * L + 3, 12), top = at(t * L * 0.45, 14);
      const c1 = at(-24, 6), q = v => r1(v[0]) + ' ' + r1(v[1]);
      G.part(`M${q(wb)}Q${q(c1)} ${q(back)}Q${q(at(t * L * 0.2, -20))} ${q(under)}Q${q(at(t * L * 0.8, -18))} ${q(hemB)}Q${q(at(t * L + 9, 0))} ${q(hemT)}Q${q(top)} ${q(wf)}Z`, fill, ol);
      if (warm) furHem([hemB, at(t * L + 7, 0), hemT].map(v => v.map(r1)));
    }
    G.open(S.bodyTf);
    G.part('M106 104Q122 95 136 103Q145 128 142 166L104 166Q101 136 106 104Z', fill, ol);
    if (warm) {   // the belt, the buttons, the scarf with its end over the back
      G.part('M103 157H142V165H103Z', GC.coat2, GC.coatOl);
      G.raw(`<path d="M133 118V152" stroke="${GC.coatOl}" stroke-width="1.3"/><g fill="#e6bf5a" stroke="${GC.coatOl}" stroke-width="1.2"><circle cx="137.4" cy="128" r="2.7"/><circle cx="138.6" cy="141" r="2.7"/><circle cx="134" cy="161" r="3"/></g>`);
      G.part('M108 100L95 126L108 131L119 106Z', GC.wool2, GC.woolOl);
      G.raw(`<path d="M97.6 121L110.6 126M95.6 126.4l-2 5M100 128l-1.6 5M104.6 129.8l-1.4 5" stroke="${GC.fur}" stroke-width="2" stroke-linecap="round"/>`);
      G.part('M104 95Q124 105 142 93Q147 101 141 109Q124 117 105 109Q100 101 104 95Z', GC.wool, GC.woolOl);
      G.raw(`<path d="M113 99.6l-1.6 10M123 101.4v11M133 99.6l1.6 10" stroke="${GC.fur}" stroke-width="2" stroke-linecap="round"/>`);
      G.close();
      return;
    }
    G.part('M120 100Q130 108 141 103Q141 113 131 115Q122 114 120 100Z', GC.collar, GC.collarOl);   // the round collar
    G.part('M103 158H142V167H103Z', GC.dress2, GC.dressOl);                                           // the sash
    G.part('M104 162L90 152Q86 162 90 172Z', GC.dress2, GC.dressOl); G.part('M100 164L88 180L96 182L104 166Z', GC.dress2, GC.dressOl);
    G.part(ellR(104, 162, 4.4, 4.6), GC.dress2, GC.dressOl);
    G.close();
  }
  // seen from behind (pose 'back'): legs, dress, hands clasped behind her, the hair with its parting and the two braids
  // lying on her back; drawn round x = 120
  function girlBack(G, S, dotsId, cls) {
    const warm = G.winter, fill = warm ? GC.coat : `url(#${dotsId})`, ol = warm ? GC.coatOl : GC.dressOl;
    for (const [L, x0] of [[S.legs.far, 113], [S.legs.near, 127]]) {
      const [x, y] = L.f;
      G.part(ellR(x, y + 7, 9.6, 5), warm ? GC.boot : GC.shoe, warm ? GC.bootOl : GC.shoeOl);          // the toe stays down
      G.open('', cls);
      G.limb([[x0, 210], L.k, L.f], 15, GC.tights, GC.tightsOl);
      if (warm) {
        G.part(`M${x - 9} ${y - 17}L${x - 10} ${y + 6}Q${x - 9} ${y + 12} ${x} ${y + 12}Q${x + 9} ${y + 12} ${x + 10} ${y + 6}L${x + 9} ${y - 17}Z`, GC.boot, GC.bootOl);
        G.part(`M${x - 11} ${y - 21}Q${x} ${y - 24} ${x + 11} ${y - 21}Q${x + 13} ${y - 17} ${x + 11} ${y - 13}Q${x} ${y - 10} ${x - 11} ${y - 13}Q${x - 13} ${y - 17} ${x - 11} ${y - 21}Z`, GC.fur, GC.furOl);
      } else {
        G.part(`M${x - 9} ${y - 3}Q${x} ${y - 7} ${x + 9} ${y - 3}L${x + 10} ${y + 6}Q${x + 9} ${y + 12} ${x} ${y + 12}Q${x - 9} ${y + 12} ${x - 10} ${y + 6}Z`, GC.shoe, GC.shoeOl);
        G.raw(`<path d="M${x - 9} ${y + 7}Q${x} ${y + 10} ${x + 9} ${y + 7}" fill="none" stroke="${GC.shoeOl}" stroke-width="1.6" opacity=".7"/>`);
      }
      G.close();
    }
    G.flush();
    G.open('', cls);
    G.part('M114 86H126V106H114Z', GC.skin, GC.skinOl);
    G.part('M102 158L138 158Q149 194 160 230Q120 242 80 230Q91 196 102 158Z', fill, ol);
    if (warm) G.raw(`<path d="M82 229.5Q120 241 158 229.5" fill="none" stroke="${GC.furOl}" stroke-width="11" stroke-linecap="round"/><path d="M82 229.5Q120 241 158 229.5" fill="none" stroke="${GC.fur}" stroke-width="8" stroke-linecap="round"/>`);
    G.part('M100 104Q120 95 140 104Q144 132 139 166L101 166Q96 132 100 104Z', fill, ol);
    if (warm) {
      G.part('M101 157H139V165H101Z', GC.coat2, GC.coatOl);
      G.part('M112 104L108 136L122 138L126 104Z', GC.wool2, GC.woolOl);
      G.raw(`<path d="M109.4 130L122.4 132M109.6 136.6l-.8 5M114 137.4l-.4 5M118.6 137.8l.2 5" stroke="${GC.fur}" stroke-width="2" stroke-linecap="round"/>`);
      G.part('M100 95Q120 88 140 95Q145 102 139 109Q120 116 101 109Q95 102 100 95Z', GC.wool, GC.woolOl);
    } else {
      G.part('M106 100Q120 97 134 100Q134 111 120 110Q106 111 106 100Z', GC.collar, GC.collarOl);
      G.part('M101 157H139V166H101Z', GC.dress2, GC.dressOl);
      G.part('M117 164L107 190L117 192L121 167Z', GC.dress2, GC.dressOl); G.part('M123 164L133 190L123 192L119 167Z', GC.dress2, GC.dressOl);
      G.part('M120 161L101 150Q96 161 101 172Z', GC.dress2, GC.dressOl); G.part('M120 161L139 150Q144 161 139 172Z', GC.dress2, GC.dressOl);
      G.part(ellR(120, 161, 5, 5.4), GC.dress2, GC.dressOl);
    }
    G.close(); G.flush();
    // the arms from the shoulders, the elbows a little out, one hand in the other
    G.open('', cls);
    for (const [sx, d, A] of [[137, 1, S.arms.near], [103, -1, S.arms.far]]) {
      const sh = [sx, 114], el = ik(sh, A.h, G_ARM[0], G_ARM[1], A.side), fat = warm ? 2.5 : 0;
      G.limb([sh, el, A.h], 10.5 + fat, warm ? GC.coat : GC.skin, warm ? GC.coatOl : GC.skinOl);
      if (!warm) G.part(ellR(sx + d, 117, 10, 11.4, d * -14), GC.dress, GC.dressOl);
      else { const q = Math.atan2(A.h[1] - el[1], A.h[0] - el[0]); G.part(ellR(r1(A.h[0] - Math.cos(q) * 7), r1(A.h[1] - Math.sin(q) * 7), 3.6, 8, r1(q * 180 / Math.PI)), GC.fur, GC.furOl); }
    }
    girlHand(G, S.arms.far.h); girlHand(G, S.arms.near.h);
    G.close(); G.flush();
    G.open('', cls);
    G.open(S.headTf, 'kx-gnodl', 120, G_NECK[1]);
    for (const d of [-1, 1]) G.part(ellR(120 + d * 30.5, 66, 4.4, 7, d * -6), GC.skin, GC.skinOl);
    G.part('M120 27C98 27 87 42 87.6 62C88 78 96 90 108 94Q120 97 132 94C144 90 152 78 152.4 62C153 42 142 27 120 27Z', GC.hair, GC.hairOl);
    G.raw(`<path d="M120 28Q118.6 60 120 95" fill="none" stroke="${GC.hairOl}" stroke-width="1.8" stroke-linecap="round"/><path d="M99 42Q105 34 113 32" fill="none" stroke="${GC.hairHi}" stroke-width="3" stroke-linecap="round"/><path d="M116 50Q108 72 100 82M124 50Q132 72 140 82" fill="none" stroke="${GC.hair2}" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>`);
    braid(G, [101, 84, 97, 96, 98, 110, 103, 126], false);
    braid(G, [139, 84, 143, 96, 142, 110, 137, 126], false);
    if (warm) {
      G.part('M87 50C84 20 104 7 120 7C136 7 156 20 153 50Z', GC.wool, GC.woolOl);
      G.raw(`<path d="M102 44Q100 24 110 11M120 44V9M138 44Q140 24 130 11" fill="none" stroke="${GC.wool2}" stroke-width="2.2" stroke-linecap="round"/>`);
      G.part('M86 45Q120 36 154 45Q158 51 154 57Q120 48 86 57Q82 51 86 45Z', GC.fur, GC.furOl);
      G.part(ellR(120, 4, 10, 9.4), GC.fur, GC.furOl);
    }
    G.close(); G.close(); G.flush();
  }
  // facing the player (pose 'front'): the moment she turns round, above all with Koxa in her arms: Koxa hangs before her
  // middle, below her face, the arms reach round from behind and only the hands (layer 'arm') lie over her sides
  function girlFront(G, S, o, dotsId) {
    const warm = G.winter, fill = warm ? GC.coat : `url(#${dotsId})`, ol = warm ? GC.coatOl : GC.dressOl;
    G.open(S.headTf, 'kx-gnodl', 120, G_NECK[1]);
    braid(G, [99, 80, 92, 92, 90, 106, 91, 120], true);
    braid(G, [141, 80, 148, 92, 150, 106, 149, 120], true);
    G.close(); G.flush();
    for (const [L, x0] of [[S.legs.far, 113], [S.legs.near, 127]]) {
      const [x, y] = L.f;
      G.limb([[x0, 210], L.k, L.f], 15, GC.tights, GC.tightsOl);
      if (warm) {
        G.part(`M${x - 9} ${y - 17}L${x - 11} ${y + 5}Q${x - 11} ${y + 13} ${x} ${y + 13}Q${x + 11} ${y + 13} ${x + 11} ${y + 5}L${x + 9} ${y - 17}Z`, GC.boot, GC.bootOl);
        G.part(`M${x - 11} ${y - 21}Q${x} ${y - 24} ${x + 11} ${y - 21}Q${x + 13} ${y - 17} ${x + 11} ${y - 13}Q${x} ${y - 10} ${x - 11} ${y - 13}Q${x - 13} ${y - 17} ${x - 11} ${y - 21}Z`, GC.fur, GC.furOl);
      } else {
        G.part(`M${x - 8} ${y - 2}Q${x - 12} ${y + 13} ${x} ${y + 13}Q${x + 12} ${y + 13} ${x + 8} ${y - 2}Q${x} ${y + 2} ${x - 8} ${y - 2}Z`, GC.shoe, GC.shoeOl);
        G.raw(`<path d="M${x - 5} ${y + 8}Q${x} ${y + 4.6} ${x + 5} ${y + 8}" fill="none" stroke="#c4584a" stroke-width="1.6" stroke-linecap="round"/>`);
      }
    }
    G.flush();
    G.part('M114 86H126V106H114Z', GC.skin, GC.skinOl);
    G.part('M102 158L138 158Q149 194 160 230Q120 242 80 230Q91 196 102 158Z', fill, ol);
    if (warm) G.raw(`<path d="M82 229.5Q120 241 158 229.5" fill="none" stroke="${GC.furOl}" stroke-width="11" stroke-linecap="round"/><path d="M82 229.5Q120 241 158 229.5" fill="none" stroke="${GC.fur}" stroke-width="8" stroke-linecap="round"/>`);
    G.part('M100 104Q120 95 140 104Q144 132 139 166L101 166Q96 132 100 104Z', fill, ol);
    if (warm) {
      G.part('M101 157H139V165H101Z', GC.coat2, GC.coatOl);
      G.raw(`<path d="M120 112V228" stroke="${GC.coatOl}" stroke-width="1.3"/><g fill="#e6bf5a" stroke="${GC.coatOl}" stroke-width="1.2"><circle cx="125" cy="128" r="2.7"/><circle cx="125" cy="143" r="2.7"/><circle cx="125" cy="161" r="3"/></g>`);
      G.part('M100 95Q120 104 140 95Q145 102 139 109Q120 118 101 109Q95 102 100 95Z', GC.wool, GC.woolOl);
    } else {
      G.part('M120 101Q111 97 104 100Q103 112 112 113Q119 112 120 101Z', GC.collar, GC.collarOl); G.part('M120 101Q129 97 136 100Q137 112 128 113Q121 112 120 101Z', GC.collar, GC.collarOl);
      G.part('M101 157H139V166H101Z', GC.dress2, GC.dressOl);
    }
    G.flush();
    for (const [sx, d, A] of [[137, 1, S.arms.near], [103, -1, S.arms.far]]) {
      const sh = [sx, 114], el = ik(sh, A.h, G_ARM[0], G_ARM[1], A.side);
      G.limb([sh, el, A.h], warm ? 13 : 10.5, warm ? GC.coat : GC.skin, warm ? GC.coatOl : GC.skinOl);
      girlHand(G, A.h);
      if (warm) { const q = Math.atan2(A.h[1] - el[1], A.h[0] - el[0]); G.part(ellR(r1(A.h[0] - Math.cos(q) * 7), r1(A.h[1] - Math.sin(q) * 7), 3.6, 8, r1(q * 180 / Math.PI)), GC.fur, GC.furOl); }
      else G.part(ellR(sx + d, 117, 10, 11.4, d * -14), GC.dress, GC.dressOl);
    }
    G.flush();
    G.open(S.headTf, 'kx-gnodl', 120, G_NECK[1]);
    for (const d of [-1, 1]) G.part(ellR(120 + d * 31, 66, 5, 7.4, d * -6), GC.skin, GC.skinOl);
    G.part(ellR(120, 60, 32, 31.5), GC.skin, GC.skinOl);
    G.part('M88 66C84 40 98 27 120 27C142 27 156 40 152 66C151 72 150 76 147.6 79C149 66 146 56 140 48Q134 53 128 47Q121 53 114 47Q107 53 100 48C94 56 91 66 92.4 79C90 76 89 72 88 66Z', GC.hair, GC.hairOl);
    G.raw(`<path d="M99 41Q105 33 114 31.6" fill="none" stroke="${GC.hairHi}" stroke-width="3" stroke-linecap="round"/>`);
    const mood = o.mood;
    let f = `<g class="kx-geyes" style="transform-origin:120px 62px"><circle cx="109" cy="62" r="3.6" fill="${GC.eye}"/><circle cx="131" cy="62" r="3.6" fill="${GC.eye}"/><circle cx="110.2" cy="60.7" r="1.1" fill="#fff"/><circle cx="132.2" cy="60.7" r="1.1" fill="#fff"/></g>`;
    if (mood === 'sad') f += `<path d="M103 53Q107 49.6 112 50M137 53Q133 49.6 128 50" fill="none" stroke="${GC.hairOl}" stroke-width="1.6" stroke-linecap="round"/>`;
    f += `<path d="M117.6 69Q120 71.4 122.4 69" fill="none" stroke="${GC.skinOl}" stroke-width="1.6" stroke-linecap="round"/><g fill="${GC.blush}" opacity=".55"><ellipse cx="102.5" cy="72.5" rx="6" ry="3.8"/><ellipse cx="137.5" cy="72.5" rx="6" ry="3.8"/></g>`;
    if (mood === 'happy') f += `<path d="M113 75.4Q120 77.6 127 75.4Q126 84 120 84Q114 84 113 75.4Z" fill="${GC.inMouth}" stroke="${GC.mouth}" stroke-width="1.4" stroke-linejoin="round"/><path d="M114 76Q120 78 126 76L125.4 77.8Q120 79.6 114.6 77.8Z" fill="#fff"/>`;
    else f += `<path d="${mood === 'sad' ? 'M114.6 80.6Q120 76 125.4 80.6' : 'M114 77Q120 81.6 126 77'}" fill="none" stroke="${GC.mouth}" stroke-width="1.8" stroke-linecap="round"/>`;
    G.raw(f);
    if (warm) {
      G.part('M87 47C84 20 104 7 120 7C136 7 156 20 153 47Z', GC.wool, GC.woolOl);
      G.raw(`<path d="M102 41Q100 24 110 11M120 40V9M138 41Q140 24 130 11" fill="none" stroke="${GC.wool2}" stroke-width="2.2" stroke-linecap="round"/>`);
      G.part('M86 41Q120 32 154 41Q158 47 154 53Q120 43 86 53Q82 47 86 41Z', GC.fur, GC.furOl);
      G.part(ellR(120, 4, 10, 9.4), GC.fur, GC.furOl);
    }
    G.close(); G.flush();
  }
  function girl(pose, x) {
    const o = typeof x === 'string' ? { mood: x } : Object.assign({}, x);
    if (!['happy', 'calm', 'sad'].includes(o.mood)) o.mood = 'calm';
    if (!GIRL_POSES.includes(pose)) pose = 'stand';
    if (pose === 'back' || pose === 'front') o.food = null;
    const S = girlSpec(pose, o), G = GRig(), dots = nid();
    G.winter = !!o.winter;
    G.defs.push(`<pattern id="${dots}" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="${GC.dress}"/><circle cx="3.5" cy="3.5" r="2" fill="${GC.dot}"/><circle cx="10.5" cy="10.5" r="2" fill="${GC.dot}"/></pattern>`);
    S.dangle = !!o.chair && !o.lapCat && !o.hug;
    const body = o.layer !== 'arm', arm = o.layer !== 'body', bob = S.walk && !S.still ? 'kx-gbob' : S.tip ? 'kx-gtip' : '';
    if (body && pose === 'stand' && S.ribbon) {   // the end of the ribbon peeks out behind her
      G.limb(S.ribbon, 6, GC.bow, GC.bowOl); G.flush();
    }
    if (pose === 'back') { if (body) girlBack(G, S, dots, bob); }
    else if (pose === 'front') { if (body) girlFront(G, S, o, dots); if (arm && o.hug) for (const A of [S.arms.far, S.arms.near]) girlHand(G, A.h); }
    else if (body) {
      if (S.tip) G.open('', bob);
      girlArm(G, S, S.arms.far, true, ' kx-gB');
      if (S.tip) G.close();
      G.flush();
      G.open('', bob, 120, 330); girlHead(G, S, o, 'far'); G.close(); G.flush();
      girlLeg(G, S, S.legs.far, true, ' kx-gB'); G.flush();
      girlLeg(G, S, S.legs.near, false, ''); G.flush();
      G.open('', bob, 120, 330); girlDress(G, S, dots); G.close(); G.flush();
      G.open('', bob, 120, 330); girlHead(G, S, o); G.close(); G.flush();
    }
    if (arm && pose !== 'back' && pose !== 'front') { G.open('', bob, 120, 330); girlArm(G, S, S.arms.near, false, ''); G.close(); }
    if (o.food && (S.eats === 'near' || S.hold ? arm : body)) girlFood(G, S, o);   // over the head of a cat in her arms
    let inner = G.svg();
    if (S.idle && inner) inner = `<g class="kx-gidle" style="transform-origin:120px 330px">${inner}</g>`;
    if (body && (pose !== 'sit' || o.floor)) inner = `<ellipse cx="${pose === 'crouch' || pose === 'whisper' ? 126 : 120}" cy="331" rx="${pose === 'sit' ? 62 : 40}" ry="5" fill="#000" opacity=".18"/>` + inner;
    if (o.flip) inner = `<g transform="translate(240 0) scale(-1 1)">${inner}</g>`;
    const cls = ['kx-girl', 'kx-g-' + pose, 'kx-gm-' + o.mood, S.walk ? 'kx-gwalk' : ''].filter(Boolean).join(' ');
    return `<svg class="${cls}" viewBox="0 0 240 340" aria-hidden="true"><defs>${G.defs.join('')}</defs>${inner}</svg>`;
  }
  function girlPoints(pose, x) {
    const o = typeof x === 'string' ? { mood: x } : Object.assign({}, x);
    if (!GIRL_POSES.includes(pose)) pose = 'stand';
    const S = girlSpec(pose, o), f = o.flip ? p => ({ x: r1(240 - p[0]), y: r1(p[1]) }) : p => ({ x: r1(p[0]), y: r1(p[1]) });
    const near = S.arms.near;
    return { anchor: f(S.anchor), head: f(S.head([pose === 'back' || pose === 'front' ? 120 : 126, 60])), mouth: pose === 'back' ? null : f(S.mouthPt), hand: f(near.h),
      lap: S.lap ? f(S.lap) : null, hold: S.hold ? f(S.hold) : null, ribbon: S.ribbon ? f(S.ribbon[3]) : null };
  }

  /* ---------- the player's own eyelids over the scene, and what shows through them ---------- */
  // Dreamy, never anatomy (user's wish: nothing that disgusts): a dusky plum dark with a soft edge, no lash, crease or skin colour.
  // Two rigid layers as large as the scene; the UI only moves them by translateY (lidPose), no path is ever redrawn. The
  // upper edge is an arch, the lower one a bowl, so the opening is an almond that closes to a slit in its middle.
  const LID_SHUT = 0.9;   // from this closure on the middles of both edges touch (at yM), then the lids overlap
  function lids({ w: W, h: H }) {
    const sagU = r1(H * 0.14), sagL = r1(H * 0.07), lash = r1(Math.min(W, H) * 0.11), yM = r1(H * 0.6);
    const geo = { W, H, sagU, sagL, lash, yM, u0: r1(-(sagU + lash + 10)), l0: r1(H + sagL + lash + 4) };   // u0, l0: wholly outside
    const X0 = -20, X1 = W + 20, top = r1(H + sagU + 40), bot = r1(H + sagL + 40);
    const svg = (y0, h, id, y1, y2, stops, inner) => `<svg width="${W}" height="${r1(h)}" viewBox="0 ${r1(y0)} ${W} ${r1(h)}" overflow="visible" aria-hidden="true"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${r1(y1)}" x2="0" y2="${r1(y2)}">` +
      stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('') + `</linearGradient></defs>${inner}</svg>`;
    const eU = `${sagU}Q${W / 2} ${-sagU} `, eL = `${-sagL}Q${W / 2} ${sagL} `;
    // the soft edge: the lid's own colour in ever wider, fainter strokes (lash = how far it reaches)
    const soft = (d, c) => Array.from({ length: 14 }, (_, i) => `<path d="${d}" fill="none" stroke="${c}" stroke-opacity=".09" stroke-width="${r1(lash * (2 - i * 0.14))}"/>`).join('');
    const upper = svg(-top, top + sagU + lash + 4, 'kxLidU', -H, sagU, [[0, '#17131f'], [0.62, '#221c30'], [1, '#332a45']],
      soft(`M${X0} ${eU}${X1} ${sagU}`, '#332a45') + `<path d="M${X0} ${-top}H${X1}V${eU}${X0} ${sagU}Z" fill="url(#kxLidU)"/>`);
    const lower = svg(-sagL - lash, bot + sagL + lash, 'kxLidL', -sagL, H * 0.5, [[0, '#332a45'], [0.5, '#221c30'], [1, '#17131f']],
      soft(`M${X0} ${eL}${X1} ${-sagL}`, '#332a45') + `<path d="M${X0} ${bot}H${X1}V${eL}${X0} ${-sagL}Z" fill="url(#kxLidL)"/>`);
    return { upper, lower, top, lashTop: r1(sagL + lash), geo };
  }
  function lidPose(g, c) {
    const k = c / LID_SHUT;
    return { u: r1(g.u0 + (g.yM - g.u0) * k), l: r1(g.l0 + (g.yM - g.l0) * k), dim: r2(0.42 * Math.min(1, c)), inside: c >= LID_SHUT ? 1 : 0 };
  }
  // The light through shut lids, in % of the room box. A glow lies lower and is taller than its source: on a short
  // screen the top third of the room is cut off, and the warmth must still be seen.
  const LID_WIN = { living: [130, 215], kitchen: [116, 215], hall: [180, 235] }, LID_LAMP = { living: [232, 225], kitchen: [300, 225], hall: [186, 225] };
  const LID_COL = { morning: ['255,178,104', '#ffc98a', '#ff9f7a', '#ffe0a8'], day: ['255,190,100', '#ffd98a', '#ffb066', '#fff0c0'],
    evening: ['255,150,62', '#ffc45c', '#ff9a4a', '#ffdc92'], night: ['120,146,226', '#a9bdf6', '#8ea2e0', '#c6d2ff'] };
  function lidInside(o) {
    const id = PLACES[o.id] ? o.id : 'living', ph = LID_COL[o.phase] ? o.phase : 'day', out = id === 'garden';
    const [glow, ...cols] = LID_COL[ph], late = ph === 'evening' || ph === 'night', lamp = !out && late && o.lamp && Number.isFinite(o.lamp.x) && Number.isFinite(o.lamp.y) ? o.lamp : null;
    const I = (cls, x, y, rx, ry, bg, more = '') => `<i class="${cls}" style="left:${r1((x - rx) / 4)}%;top:${r1((y - ry) / 6)}%;width:${r1(rx / 2)}%;height:${r1(ry / 3)}%;background:${bg}${more}"></i>`;
    const G = (x, y, rx, ry, c, a) => I('kx-lg', x, y, rx, ry, `radial-gradient(closest-side,rgba(${c},${a}),rgba(${c},${r2(a * 0.42)}) 48%,rgba(${c},0))`);
    let s;
    if (out) s = G(200, 230, 330, 330, ph === 'day' && o.season === 'winter' ? '255,206,150' : glow, ph === 'night' ? 0.44 : 0.62);
    else {
      const [x, y] = ph === 'evening' ? LID_LAMP[id] : LID_WIN[id];
      s = ph === 'evening' && lamp ? '' : G(x, y, 215, 260, glow, ph === 'night' ? 0.44 : 0.58);
      if (lamp) s += G(lamp.x, Math.max(230, lamp.y), 200, 240, LID_COL.evening[0], 0.56);
    }
    // the lights of the Christmas tree where they hang, else motes in the glow's colours
    const pts = o.tree && id === 'living' ? [1, 3, 4, 7, 9, 11].map((i, k) => [TREE.x + (TREE_LIGHTS[i][0] - 41) * TREE.k, TREE.y + (TREE_LIGHTS[i][1] - 402) * TREE.k, [17, 14, 16][k % 3], ['#ffd98a', '#ff8a6a', '#9fe08a', '#8ab8ff'][k % 4]])
      : [[92, 330, 17], [306, 368, 13], [148, 428, 11], [262, 296, 10], [334, 470, 15]].map((q, k) => q.concat(cols[k % 3]));
    pts.forEach(([x, y, r, c], k) => { s += I('kx-ls', x, y, r, r, `radial-gradient(closest-side,${c},${c}66 40%,${c}00)`, `;animation-delay:-${r1(k * 0.9)}s`); });
    return s;
  }

  /* ---------- a great tit at the window (viewBox 0 0 40 40, standing on (20, 36), facing left) ---------- */
  const TIT = (() => {
    const L = ` stroke="${INK}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"`, BLACK = '#1b191c';
    const legs = `<path d="M18.4 31V35.6M22.6 31V35.6M15.8 35.8H19.6M20 35.8H23.8" fill="none" stroke="#4a4f5c" stroke-width="1.7" stroke-linecap="round"/>`;
    const tail = `<path d="M28 23L39.4 25.2L38.6 29L27 28.4Z" fill="#51677a"${L}/>`;
    const body = `<path d="M10 17C9 25 12.5 32.4 20.4 32.4C28 32.4 32 27.6 31 22.4C30 17 25 11.6 18 10Z" fill="#f6cf2f"${L}/>`;
    const stripe = `<path d="M10.4 16.6Q10.6 26 16.4 32.2L19.6 32.4Q14.8 25.6 15.4 17Z" fill="${BLACK}"/>`;
    const back = `<path d="M16 9.6C25 11.4 31 17 31.6 23.4Q25.6 19.6 19.4 18.6Z" fill="#7f9a45"${L}/>`;
    const wing = `<path d="M19 18.4C26 17.6 31.6 21 35 27C28.6 28.8 21 27.4 19 18.4Z" fill="#7592a8"${L}/><path d="M21.2 23.2Q25 23.4 27.4 20.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>`;
    const beak = `<path d="M6.4 10.4L1.6 12.8L6.6 14Z" fill="#4a4f5c"${L}/>`;
    const head = `<circle cx="13" cy="11.4" r="7.6" fill="${BLACK}"${L}/><path d="M8.2 13.4C9.4 10.8 15.8 10.2 18.4 12.4C18.8 16 14.4 17.6 11 16.6Q8.6 15.6 8.2 13.4Z" fill="#fff"/><circle cx="9.6" cy="8.8" r="1.3" fill="#fff"/>`;
    const face = `<circle cx="14.4" cy="11.4" r="8" fill="${BLACK}"${L}/><path d="M7.6 11.6C9.2 10.4 11.4 11.2 12 13.4C12.2 15.8 11 17.2 10 17.2Q7.6 15.4 7.6 11.6ZM21.2 11.6C19.6 10.4 17.4 11.2 16.8 13.4C16.6 15.8 17.8 17.2 18.8 17.2Q21.2 15.4 21.2 11.6Z" fill="#fff"/>` +
      `<circle cx="11" cy="8.6" r="1.3" fill="#fff"/><circle cx="17.8" cy="8.6" r="1.3" fill="#fff"/><path d="M12.8 11.2H16L14.4 15Z" fill="#7d8696" stroke="${INK}" stroke-width=".9" stroke-linejoin="round"/>`;
    const trunk = tail + body + stripe + back + wing;
    return {
      sit: () => legs + trunk + beak + head,
      look: () => legs + trunk + face,
      peck: () => legs + `<g transform="rotate(-52 21 28)">${trunk}${beak}${head}</g>`,
      fly: () => `<g transform="rotate(-6 20 22)">${tail}${body}${stripe}${back}${beak}${head}<g class="kx-titA"><path d="M18 19C17 9 23 2 33 0C34 8 31 16 26.4 20.6Z" fill="#7592a8"${L}/><path d="M22 14Q26 13.6 29.6 9.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g>` +
        `<g class="kx-titB"><path d="M18 19C18 28 24 36 33 38C35 31 32 23 26.4 18.6Z" fill="#7592a8"${L}/><path d="M22.4 25Q27 25 30.4 29.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g></g>`,
    };
  })();
  const tit = o => `<svg class="kx-tit" viewBox="0 0 40 40" aria-hidden="true">${TIT[o && has(TIT, o.pose) ? o.pose : 'sit']()}</svg>`;
  // its size and places in room units: the sill (the foot of the glass), the window's crossbar, away (out of sight)
  const titSize = 32, titSpots = { living: { sill: { x: 165, y: 262 }, bar: { x: 170, y: 172 }, away: { x: 262, y: 30 } } };

  /* ---------- motion ---------- */
  // chattering: five soft beats (.18 s each), then still for the rest of the 2.2 s round
  const JAWS = Array.from({ length: 5 }, (_, i) => `${r2(i * 8.18 + 4.09)}%{transform:translateY(-2.4px)}${r2(i * 8.18 + 8)}%{transform:none}`).join('');
  const SHIVER = Array.from({ length: 5 }, (_, i) => `${r2(i * 8.18 + 2.05)}%{transform:translateY(-.4px)}${r2(i * 8.18 + 6.13)}%{transform:translateY(.4px)}`).join('');
  const css = `
.koxa{display:block;width:100%;height:100%;overflow:visible}
.kx-room,.kx-item{display:block;width:100%;height:100%}
.koxa .kx-eyes{animation:kx-blink 5.2s var(--kx-sync,0s) infinite}
.koxa .kx-earR{animation:kx-twitch 7s calc(var(--kx-sync,0s) + 2s) infinite}
.koxa .kx-tail{animation:kx-sway 3.2s ease-in-out var(--kx-sync,0s) infinite}
.kx-m-happy .kx-tail{animation-duration:2.2s}
.kx-m-grumpy .kx-tail{animation:kx-lash .6s ease-in-out var(--kx-sync,0s) infinite}
.kx-m-sad .kx-tail{animation:none}
.koxa.kx-asleep .kx-tail{animation:kx-sway 9s ease-in-out var(--kx-sync,0s) infinite}
.kx-breathe{animation:kx-breathe 3.8s ease-in-out var(--kx-sync,0s) infinite}
.kx-bxbreath{animation:kx-bxbreath 3.8s ease-in-out infinite}
.kx-flapL{animation:kx-flapL 3.8s ease-in-out infinite}
.kx-flapR{animation:kx-flapR 3.8s ease-in-out infinite}
.kx-bxwob{animation:kx-bxwob 13s ease-in-out 4s infinite}
.koxa.kx-p-boxSleep .kx-tail{animation:kx-sway 4.6s ease-in-out var(--kx-sync,0s) infinite}
.koxa.kx-p-boxSleep .kx-ear:not(.kx-earR){animation:kx-twitchL 9s infinite 5s}
.kx-peekO{opacity:0;animation:kx-peekO 11s infinite 3s}
.kx-peekC{animation:kx-peekC 11s infinite 3s}
.kx-purr{animation:kx-purr .12s linear infinite}
.kx-sneeze{animation:kx-sneeze 5s ease-in-out infinite}
.kx-wrig{animation:kx-wrig .34s ease-in-out infinite}
.kx-swing{animation:kx-swing 2.8s ease-in-out infinite}
.kx-gait .kx-leg{animation:kx-stride var(--kx-step,.8s) linear infinite}
.kx-gait .kx-knee{animation:kx-bend var(--kx-step,.8s) linear infinite}
.kx-gait .kx-phB{animation-delay:calc(var(--kx-step,.8s) * -.5)}
.kx-gait .kx-bobber{animation:kx-bob calc(var(--kx-step,.8s) / 2) ease-in-out infinite alternate}
.kx-trot .kx-leg{animation:kx-stride2 var(--kx-step,.42s) linear infinite}
.kx-trot .kx-knee{animation:kx-bend2 var(--kx-step,.42s) linear infinite}
.kx-trot .kx-phB{animation-delay:calc(var(--kx-step,.42s) * -.5)}
.kx-trot .kx-bobber{animation:kx-bob2 calc(var(--kx-step,.42s) / 2) ease-in-out infinite alternate}
.kx-run .kx-leg{animation:kx-stride3 var(--kx-step,.34s) linear infinite}
.kx-run .kx-knee{animation:kx-bend3 var(--kx-step,.34s) linear infinite}
.kx-run .kx-phC{animation-delay:calc(var(--kx-step,.34s) * -.1)}
.kx-run .kx-phD{animation-delay:calc(var(--kx-step,.34s) * -.5)}
.kx-run .kx-phE{animation-delay:calc(var(--kx-step,.34s) * -.6)}
.kx-run .kx-rocker{animation:kx-rock var(--kx-step,.34s) ease-in-out infinite}
.koxa .kx-tail.kx-tw{animation:kx-tw .32s ease-in-out var(--kx-sync,0s) infinite}
.koxa .kx-tail.kx-quiver{animation:kx-quiver .09s linear infinite}
.kx-rub{animation:kx-rub 2.4s ease-in-out infinite}
.kx-nuzzle{animation:kx-nuzzle 2.4s ease-in-out infinite}
.kx-shakep{animation:kx-shakep .28s ease-in-out infinite}
.kx-flash{animation:kx-blinkon .5s steps(2) infinite}
.kx-drip path{animation:kx-drip 1.6s ease-in infinite}
.kx-rain{animation:kx-rain .5s linear infinite}
.kx-snow{animation:kx-snow 4s linear infinite}
.kx-storm{animation:kx-rain .3s linear infinite}
.kx-bolt{animation:kx-bolt 9s linear -3s infinite}
.kx-shimmer{animation:kx-shimmer 2.4s ease-in-out infinite alternate}
.kx-flies>g{animation:kx-fly 2.6s ease-in-out infinite}
.kx-spin{animation:kx-spin 1.6s ease-in-out infinite}
.koxa .kx-spinS{animation:kx-spinS 1.6s linear infinite}
.koxa .kx-spinF,.koxa .kx-spinB{opacity:0;animation:kx-spinF 1.6s linear infinite}
.koxa .kx-spinB{animation-name:kx-spinB}
.kx-tumble{animation:kx-tumble 2.2s ease-in-out infinite}
.kx-bat{animation:kx-bat .46s ease-in-out infinite alternate}
.kx-card{display:block;width:100%;height:auto}
.kx-z{opacity:0;animation:kx-z 3s linear infinite}
.kx-fleas circle{animation:kx-hop 1.3s ease-in-out infinite}
.kx-laser{animation:kx-glow 1s ease-in-out infinite}
.kx-icon{display:inline-block;width:24px;height:24px;vertical-align:middle;flex:none}
.kx-fx{display:block;width:100%;height:100%;overflow:visible}
.kx-fx-float{animation:kx-float 1.6s ease-out forwards}
.koxa .kx-warn{animation:kx-warn .35s ease-in-out infinite}
.koxa .kx-warn.kx-tip{animation:kx-tip .6s ease-in-out infinite}
.koxa .kx-twitch{animation:kx-ripple .9s ease-in-out infinite}
.koxa .kx-tread{animation:kx-tread .6s ease-in-out infinite}
.koxa .kx-treadB{animation-delay:-.3s}
.koxa .kx-kick{animation:kx-kick .4s ease-in-out infinite}
.koxa .kx-kickB{animation-delay:-.2s}
.kx-shake{animation:kx-shake .4s ease-in-out 3}
.kx-drops path{transform-box:fill-box;transform-origin:50% 50%;animation:kx-drops .9s ease-out 1 both}
.koxa .kx-achoo{animation:kx-achoo .5s ease-out 1}
.kx-dream .kx-dpaw{animation:kx-dpaw 4.6s ease-in-out infinite}
.kx-dream .kx-dpawB{animation-duration:5.9s;animation-delay:-2.3s}
.kx-dream .kx-whisk{animation:kx-whisk 3.7s ease-in-out infinite}
.kx-dream .kx-whiskR{animation-delay:-1.6s}
.kx-bubble,.kx-print{display:block;width:100%;height:100%;overflow:visible}
.kx-bubble .kx-dpic{animation:kx-dbob 3.4s ease-in-out infinite}
.kx-burst>g{transform-box:fill-box;transform-origin:50% 50%;animation:kx-burst 1.3s ease-out 1 both}
.koxa .kx-shakeHead{animation:kx-shakeHead .6s ease-in-out 1}
.koxa .kx-yawn{animation:kx-yawn 1.7s ease-in-out 1}
.koxa .kx-yawnM{animation:kx-yawnM 1.7s ease-in-out 1 both}
.koxa .kx-yawnUp{animation:kx-yawnUp 1.7s ease-in-out 1 both}
.koxa .kx-nose{animation:kx-nose .5s ease-in-out 1}
.koxa .kx-lick{animation:kx-lick .33s ease-in-out infinite}
.koxa .kx-lickT{animation:kx-lickT .33s ease-in-out infinite}
.koxa .kx-wipe{animation:kx-wipe .5s ease-in-out infinite}
.koxa .kx-knead{animation:kx-knead .7s ease-in-out infinite}
.koxa .kx-kneadB{animation-delay:-.35s}
.koxa .kx-claw{animation:kx-claw .6s ease-in-out infinite}
.koxa .kx-clawB{animation-delay:-.3s}
.kx-land .koxa .kx-tailW,.koxa.kx-land .kx-tailW{animation:kx-tailLand .45s ease-out .12s 1 both}
.kx-item .kx-eyes{animation:kx-blink 4.1s infinite}
.kx-item .kx-tail{animation:kx-sway 2.4s ease-in-out infinite}
.kx-pic{transition:transform .35s cubic-bezier(.3,1.6,.5,1)}
.kx-on-pic .kx-pic{transform:rotate(-7deg)}
.kx-shoe{transition:transform .3s ease-in}
.kx-on-shoe .kx-shoe{transform:rotate(-84deg)}
.kx-on-curtR .kx-curtR{animation:kx-curt 1.2s ease-out 1}
.kx-on-curtL .kx-curtL{animation:kx-curtB 1.2s ease-out 1}
.kx-on-tree .kx-tree{animation:kx-treeSway 1.2s ease-out 1}
.kx-rug{transition:transform .4s}
.kx-on-ruff .kx-rug{transform:scaleX(.95)}
.kx-rugFolds{transition:opacity .3s}
.kx-on-ruff .kx-rugFolds{opacity:1}
.kx-fx .kx-ring{animation:kx-ring .9s ease-out 1 both}
.kx-fx .kx-ringB{animation-delay:.16s}
.kx-flick .koxa .kx-earR,.koxa.kx-flick .kx-earR{animation:kx-earflick .4s ease-out 1}
.koxa .kx-sbU{transform:translateY(12px);animation:kx-sblink 1.7s ease-in-out 1 both}
.koxa .kx-sbL{animation:kx-sblinkL 1.7s linear 1 both}
.koxa .kx-sbS{animation:kx-sbline 1.7s ease-out 1 both}
.koxa .kx-sbnod{animation:kx-sbnod 1.7s ease-in-out 1}
.koxa .kx-chatter{animation:kx-chatter 2.2s ease-in-out infinite}
.koxa .kx-jaw{animation:kx-jaw 2.2s ease-in-out infinite}
.kx-stone .koxa,.kx-stone .koxa *{animation:none!important}
@media (prefers-reduced-motion:no-preference){
.kx-stone .koxa .kx-warn.kx-tip{animation:kx-tip .6s ease-in-out infinite!important}
.kx-stone .koxa .kx-sbU{animation:kx-sblink 1.7s ease-in-out 1 both!important}
.kx-stone .koxa .kx-sbL{animation:kx-sblinkL 1.7s linear 1 both!important}
.kx-stone .koxa .kx-sbS{animation:kx-sbline 1.7s ease-out 1 both!important}
.kx-stone .koxa .kx-sbnod{animation:kx-sbnod 1.7s ease-in-out 1!important}
.kx-stone .koxa .kx-nose{animation:kx-nose .5s ease-in-out 1!important}
.kx-stone .koxa .kx-chatter{animation:kx-chatter 2.2s ease-in-out infinite!important}
.kx-stone .koxa .kx-jaw{animation:kx-jaw 2.2s ease-in-out infinite!important}
.kx-stone .kx-flick .koxa .kx-earR,.kx-stone.kx-flick .koxa .kx-earR,.kx-stone .koxa.kx-flick .kx-earR{animation:kx-earflick .4s ease-out 1!important}
}
.kx-lg,.kx-ls{position:absolute;display:block;border-radius:50%}
.kx-lg{animation:kx-lidglow 2.8s ease-in-out infinite}
.kx-ls{opacity:.6;animation:kx-lidspot 3.4s ease-in-out infinite}
.kx-lg.kx-swell{animation:kx-lidswell .7s ease-out 1}
.kx-tit{display:block;width:100%;height:100%;overflow:visible}
.kx-tit.kx-hop{animation:kx-tithop .25s ease-out 1}
.kx-tit .kx-titB{opacity:0}
.kx-tit .kx-titA{animation:kx-titflap .1s steps(1) infinite}
.kx-tit .kx-titB{animation:kx-titflap .1s steps(1) -.05s infinite}
@keyframes kx-sblink{0%,12%{transform:translateY(0)}25%,76%{transform:translateY(12px)}91%,100%{transform:translateY(0)}}
@keyframes kx-sblinkL{0%,25%{opacity:0}25.1%,76%{opacity:1}76.1%,100%{opacity:0}}
@keyframes kx-sbline{0%,25%{transform:translateY(-3.5px)}34%,69%{transform:translateY(0)}76%,100%{transform:translateY(-3px)}}
@keyframes kx-sbnod{0%,12%,100%{transform:none}45%,73%{transform:translateY(1.6px) rotate(-1.6deg)}}
@keyframes kx-jaw{0%{transform:none}${JAWS}41%,100%{transform:none}}
@keyframes kx-chatter{0%{transform:none}${SHIVER}41%,100%{transform:none}}
@keyframes kx-lidglow{0%,100%{opacity:.8}50%{opacity:1}}
@keyframes kx-lidspot{0%,100%{opacity:.25;transform:translate(0,0)}50%{opacity:.8;transform:translate(6px,-9px)}}
@keyframes kx-lidswell{0%{opacity:.8;transform:scale(1)}35%{opacity:1;transform:scale(1.12)}100%{opacity:.8;transform:scale(1)}}
@keyframes kx-tithop{0%,100%{transform:none}50%{transform:translateY(-10%)}}
@keyframes kx-titflap{0%{opacity:1}50%,100%{opacity:0}}
@keyframes kx-blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}
@keyframes kx-twitch{0%,86%,100%{transform:rotate(0)}89%{transform:rotate(16deg)}92%{transform:rotate(-4deg)}95%{transform:rotate(8deg)}}
@keyframes kx-sway{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}
@keyframes kx-lash{0%,100%{transform:rotate(-13deg)}50%{transform:rotate(11deg)}}
@keyframes kx-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,1.04)}}
@keyframes kx-bxbreath{0%,100%{transform:translate(0,0)}50%{transform:translate(0,-1.6px)}}
@keyframes kx-flapL{0%,100%{transform:rotate(0)}50%{transform:rotate(4deg)}}
@keyframes kx-flapR{0%,100%{transform:rotate(0)}50%{transform:rotate(-4deg)}}
@keyframes kx-bxwob{0%,84%,100%{transform:none}87%{transform:rotate(-1.6deg)}90%{transform:rotate(1.3deg)}93%{transform:rotate(-.7deg)}96%{transform:rotate(.3deg)}}
@keyframes kx-twitchL{0%,86%,100%{transform:rotate(0)}89%{transform:rotate(-16deg)}92%{transform:rotate(4deg)}95%{transform:rotate(-8deg)}}
@keyframes kx-peekO{0%,62%,90%,100%{opacity:0}66%,86%{opacity:1}}
@keyframes kx-peekC{0%,62%,90%,100%{opacity:1}66%,86%{opacity:0}}
@keyframes kx-purr{0%,100%{transform:translate(0,0)}25%{transform:translate(.5px,-.4px)}75%{transform:translate(-.5px,.4px)}}
@keyframes kx-sneeze{0%,82%,100%{transform:none}87%{transform:translate(0,-2px) rotate(-6deg)}91%{transform:translate(0,4px) rotate(4deg) scale(1.04)}96%{transform:none}}
@keyframes kx-wrig{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
@keyframes kx-bob{0%{transform:translate(0,0)}100%{transform:translate(0,-2px)}}
@keyframes kx-bob2{0%{transform:translate(0,0)}100%{transform:translate(0,-4px)}}
@keyframes kx-stride{0%{transform:rotate(18deg)}60%{transform:rotate(-18deg)}80%{transform:rotate(0deg)}100%{transform:rotate(18deg)}}
@keyframes kx-bend{0%,58%{transform:rotate(0deg)}75%{transform:rotate(-50deg)}95%,100%{transform:rotate(0deg)}}
@keyframes kx-stride2{0%{transform:rotate(28deg)}50%{transform:rotate(-28deg)}70%{transform:rotate(0deg)}100%{transform:rotate(28deg)}}
@keyframes kx-bend2{0%,48%{transform:rotate(0deg)}65%{transform:rotate(-70deg)}95%,100%{transform:rotate(0deg)}}
@keyframes kx-stride3{0%{transform:rotate(42deg)}45%{transform:rotate(-36deg)}65%{transform:rotate(0deg)}100%{transform:rotate(42deg)}}
@keyframes kx-bend3{0%,42%{transform:rotate(0deg)}60%{transform:rotate(-85deg)}90%,100%{transform:rotate(0deg)}}
@keyframes kx-rock{0%,100%{transform:rotate(3deg)}50%{transform:rotate(-3deg) translate(0,-3px)}}
@keyframes kx-spin{0%,26%,50%,74%,100%{transform:translate(0,0) scaleX(1)}14%,38%,62%,86%{transform:translate(0,-7px) scaleX(.8)}}
@keyframes kx-spinS{0%,14%{opacity:1;transform:scaleX(1)}14.1%,37.9%{opacity:0;transform:scaleX(1)}38%,62%{opacity:1;transform:scaleX(-1)}62.1%,85.9%{opacity:0;transform:scaleX(1)}86%,100%{opacity:1;transform:scaleX(1)}}
@keyframes kx-spinF{0%,14%{opacity:0}14.1%,37.9%{opacity:1}38%,100%{opacity:0}}
@keyframes kx-spinB{0%,62%{opacity:0}62.1%,85.9%{opacity:1}86%,100%{opacity:0}}
@keyframes kx-tumble{0%,45%{transform:none}55%{transform:translate(-3px,-16px) rotate(-90deg)}68%{transform:translate(-6px,-20px) rotate(-200deg)}82%{transform:translate(-3px,-6px) rotate(-320deg)}90%{transform:translate(0,1px) rotate(-360deg) scale(1.04,.94)}96%,100%{transform:rotate(-360deg)}}
@keyframes kx-bat{0%{transform:rotate(10deg)}100%{transform:rotate(-14deg)}}
@keyframes kx-rub{0%,100%{transform:rotate(0)}50%{transform:rotate(-2deg)}}
@keyframes kx-nuzzle{0%,100%{transform:rotate(3deg)}50%{transform:rotate(-5deg)}}
@keyframes kx-tw{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(4deg)}}
@keyframes kx-shakep{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(10deg)}}
@keyframes kx-drip{0%{opacity:0;transform:translate(0,0)}20%{opacity:1}100%{opacity:0;transform:translate(0,18px)}}
@keyframes kx-rain{to{transform:translate(0,60px)}}
@keyframes kx-snow{to{transform:translate(0,80px)}}
@keyframes kx-bolt{0%,88%{opacity:0}89%{opacity:1}90.5%{opacity:.12}92%{opacity:.85}94.5%,100%{opacity:0}}
@keyframes kx-shimmer{from{transform:translate(-6px,0);opacity:.2}to{transform:translate(6px,-2px);opacity:.45}}
@keyframes kx-fly{0%,100%{opacity:.25;transform:translate(0,0)}50%{opacity:1;transform:translate(4px,-6px)}}
@keyframes kx-float{0%{opacity:0;transform:translateY(6px) scale(.7)}15%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-34px) scale(1.1)}}
@keyframes kx-swing{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes kx-z{0%{opacity:0;transform:translate(0,0)}15%{opacity:1}100%{opacity:0;transform:translate(10px,-26px)}}
@keyframes kx-hop{0%,46%,100%{transform:translate(0,0)}22%{transform:translate(4px,-10px)}68%{transform:translate(-4px,-8px)}}
@keyframes kx-blinkon{0%{opacity:1}100%{opacity:0}}
@keyframes kx-warn{0%,100%{transform:rotate(-28deg)}50%{transform:rotate(28deg)}}
@keyframes kx-ripple{0%,100%{transform:none}20%{transform:translate(2px,-1px) scaleY(1.5)}40%{transform:translate(-2px,0) scaleY(.6)}60%{transform:translate(1px,-1px) scaleY(1.2)}}
@keyframes kx-tread{0%,100%{transform:none}50%{transform:rotate(11deg)}}
@keyframes kx-kick{0%,100%{transform:rotate(0)}50%{transform:rotate(-20deg)}}
@keyframes kx-shake{0%,100%{transform:none}20%{transform:rotate(-5deg) skewX(7deg)}45%{transform:rotate(5deg) skewX(-7deg)}70%{transform:rotate(-3deg) skewX(4deg)}}
@keyframes kx-drops{0%{opacity:0;transform:translate(calc(var(--dx,0px) * -2),calc(var(--dy,0px) * -2)) scale(.5)}20%{opacity:1}70%{opacity:1;transform:none}100%{opacity:0;transform:translate(var(--dx,0px),var(--dy,0px))}}
@keyframes kx-achoo{0%{transform:none}25%{transform:translate(1px,-3px) rotate(6deg) scale(1.04)}45%{transform:translate(-4px,7px) rotate(-8deg) scale(.96,1.04)}70%{transform:translate(-1px,2px) rotate(-2deg)}100%{transform:none}}
@keyframes kx-shakeHead{0%,100%{transform:none}15%{transform:rotate(-14deg)}35%{transform:rotate(13deg)}55%{transform:rotate(-11deg)}75%{transform:rotate(8deg)}90%{transform:rotate(-3deg)}}
@keyframes kx-tip{0%,100%{transform:none}30%{transform:rotate(16deg)}70%{transform:rotate(-12deg)}}
@keyframes kx-quiver{0%,100%{transform:rotate(-2.5deg)}50%{transform:rotate(2.5deg)}}
@keyframes kx-yawn{0%,100%{transform:none}30%,75%{transform:translate(0,-1px) rotate(-5deg)}}
@keyframes kx-yawnM{0%,100%{transform:scaleY(.15)}30%,75%{transform:none}}
@keyframes kx-yawnUp{0%,100%{transform:translate(0,32px)}30%,75%{transform:none}}
@keyframes kx-nose{0%,100%{transform:none}45%{transform:translate(0,3px) scale(1.05)}}
@keyframes kx-lick{0%,100%{transform:none}50%{transform:rotate(3deg)}}
@keyframes kx-lickT{0%,100%{transform:none}50%{transform:scaleY(.85)}}
@keyframes kx-wipe{0%,100%{transform:none}50%{transform:rotate(-14deg)}}
@keyframes kx-knead{0%,60%,100%{transform:translate(0,-5px)}28%{transform:translate(0,3px) scale(1.08,.94)}}
@keyframes kx-claw{0%,100%{transform:rotate(4deg)}75%{transform:rotate(-4.2deg)}}
@keyframes kx-tailLand{0%{transform:rotate(10deg)}60%{transform:rotate(-4deg)}100%{transform:none}}
@keyframes kx-curt{0%,100%{transform:none}18%{transform:rotate(8deg)}46%{transform:rotate(-5deg)}74%{transform:rotate(2deg)}}
@keyframes kx-treeSway{0%,100%{transform:none}18%{transform:rotate(2.2deg)}46%{transform:rotate(-1.4deg)}74%{transform:rotate(.6deg)}}
@keyframes kx-curtB{0%,100%{transform:none}18%{transform:rotate(-8deg)}46%{transform:rotate(5deg)}74%{transform:rotate(-2deg)}}
@keyframes kx-ring{0%{opacity:0;transform:scale(.2)}20%{opacity:1}100%{opacity:0;transform:scale(1.15)}}
@keyframes kx-earflick{0%,100%{transform:none}25%{transform:rotate(24deg)}50%{transform:rotate(-6deg)}75%{transform:rotate(10deg)}}
@keyframes kx-dpaw{0%,68%,100%{transform:none}71%{transform:translate(-1.5px,-1px) rotate(-9deg)}74%{transform:none}77%{transform:translate(-1px,-.6px) rotate(-6deg)}81%{transform:none}}
@keyframes kx-whisk{0%,78%,100%{transform:none}82%{transform:rotate(-8deg)}86%{transform:rotate(4deg)}90%{transform:none}}
@keyframes kx-dbob{0%,100%{transform:translate(0,0)}50%{transform:translate(0,-2px)}}
@keyframes kx-burst{0%{opacity:1;transform:translate(var(--bx,0px),var(--by,0px)) rotate(0deg) scale(.6)}40%{opacity:1;transform:none}100%{opacity:0;transform:translate(0,14px) rotate(var(--br,90deg))}}
@keyframes kx-glow{0%,100%{transform:scale(1)}50%{transform:scale(1.15)}}
.kx-girl{display:block;width:100%;height:100%;overflow:visible}
.kx-girl .kx-geyes{animation:kx-blink 4.6s infinite 1.3s}
.kx-gwalk .kx-gleg{animation:kx-gstride var(--kx-step,1.2s) linear infinite}
.kx-gwalk .kx-gknee{animation:kx-gbend var(--kx-step,1.2s) linear infinite}
.kx-gwalk .kx-garm{animation:kx-garm var(--kx-step,1.2s) ease-in-out infinite}
.kx-gwalk .kx-gB{animation-delay:calc(var(--kx-step,1.2s) * -.5)}
.kx-gwalk .kx-gbob{animation:kx-gbob calc(var(--kx-step,1.2s) / 2) ease-in-out infinite alternate}
.kx-girl .kx-gidle{animation:kx-gidle 5.2s ease-in-out var(--kx-sync,0s) infinite}
.kx-g-hold .kx-gidle,.kx-g-front .kx-gidle{animation-name:kx-gidleh}
.kx-girl .kx-gnodl{animation:kx-gnodl 6.3s ease-in-out var(--kx-sync,0s) infinite}
.kx-girl .kx-gdangle{animation:kx-gdangle 2.4s ease-in-out infinite}
.kx-girl .kx-gdangle2{animation-delay:-1.2s}
.kx-girl .kx-gtip{animation:kx-gtip 1.6s ease-in-out .3s 1}
.kx-girl .kx-gtips{animation:kx-gtips 1.6s ease-in-out .3s 1}
.kx-g-back .kx-gtip{animation-name:kx-gtipb}
.kx-girl .kx-gchew{animation:kx-gchew .5s ease-in-out infinite}
.kx-girl .kx-gwave{animation:kx-gwave .9s ease-in-out infinite}
.kx-girl .kx-gsweep{animation:kx-gsweep 1.8s ease-in-out infinite}
.kx-girl .kx-gfl{animation:kx-gfl .9s ease-in-out infinite}
.kx-girl .kx-gtrail{animation:kx-gtrail 1.2s ease-in-out infinite}
.kx-girl .kx-gfl1{animation-delay:-.2s}
.kx-girl .kx-gfl2{animation-delay:-.4s}
@keyframes kx-gstride{0%{transform:rotate(-20deg)}60%{transform:rotate(20deg)}80%{transform:rotate(0deg)}100%{transform:rotate(-20deg)}}
@keyframes kx-gbend{0%,58%{transform:rotate(0deg)}75%{transform:rotate(55deg)}95%,100%{transform:rotate(0deg)}}
@keyframes kx-garm{0%,100%{transform:rotate(14deg)}60%{transform:rotate(-14deg)}}
@keyframes kx-gbob{0%{transform:translate(0,0)}100%{transform:translate(0,-3px)}}
@keyframes kx-gtrail{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes kx-gidle{0%,50%,100%{transform:none}25%{transform:rotate(.7deg)}75%{transform:rotate(-.7deg)}}
@keyframes kx-gidleh{0%,50%,100%{transform:none}25%{transform:rotate(.35deg)}75%{transform:rotate(-.35deg)}}
@keyframes kx-gnodl{0%,46%,100%{transform:none}23%{transform:rotate(1.5deg)}73%{transform:rotate(-1.5deg)}}
@keyframes kx-gdangle{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes kx-gtip{0%,100%{transform:none}30%,70%{transform:translate(4.5px,-5px)}}
@keyframes kx-gtips{0%,100%{transform:none}30%,70%{transform:rotate(18deg)}}
@keyframes kx-gtipb{0%,100%{transform:none}30%,70%{transform:translate(0,-6px)}}
@keyframes kx-gchew{0%,100%{transform:none}50%{transform:translate(.8px,1.4px) scale(1.05,.95)}}
@keyframes kx-gwave{0%,100%{transform:rotate(-16deg)}50%{transform:rotate(14deg)}}
@keyframes kx-gsweep{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(9deg)}}
@keyframes kx-gfl{0%,100%{transform:rotate(-18deg)}50%{transform:rotate(18deg)}}
@media (prefers-reduced-motion:reduce){.koxa,.koxa *,.kx-girl *,.kx-item *,.kx-room *,.kx-bubble *,.kx-fx *,.kx-fx-float,.kx-lg,.kx-ls,.kx-tit,.kx-tit *{animation:none!important}.kx-room *{transition:none!important}.koxa .kx-z{opacity:.9}}
`;

  return { css, cat, poses: Object.keys(POSES), regions, kitScale, kitAnchor, room, bedSpots, spots: spotsAt, item, items: Object.keys(ITEMS), face,
    mouth, headPoint, lapPaw, posePoints: POSE_POINTS, itemHeld, sunPatch, rooms, lap, lapSpot, crop, crops: CROPS, cropSlot, anchors: ANCHORS, itemSize, itemPoints, mouseHole, mousePeek, treeUp, treeAt: TREE, fish, fishes: Object.keys(FISH), marker,
    shop, shopSpots, postcardFrame, postcardHole, photoFrame, photoHole, neighbour, neighbours, girl, girlPoses: GIRL_POSES.slice(), girlBox: GIRL_BOX,
    girlPoints, girlStride: GIRL_STRIDE, girlLapCat: GIRL_LAP_CAT, icon, icons: Object.keys(ICONS), fx, fxs: Object.keys(FX), vet, vetSpots,
    hides: HIDES, outfit, dream, dreams: DREAMS, pawPrint, lids, lidPose, LID_SHUT, lidInside, tit, titSize, titSpots };
}
