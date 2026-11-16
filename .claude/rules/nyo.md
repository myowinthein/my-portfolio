# Nyo companion: agent guide

Read this file before changing Nyo's controller, behaviour, geometry, sprites, reactions, asset builder or styling. This is the single Nyo maintenance reference for agents. Keep Nyo knowledge here; do not create separate Nyo documentation files or duplicate these details in `AGENTS.md`. Update the relevant sections when implementation or approved behaviour changes. Runtime configuration and code remain authoritative for executable values; investigate and reconcile discrepancies instead of copying stale numbers into code.

## Source map

| File | Responsibility |
| --- | --- |
| [Nyo.jsx](../../src/components/nyo/Nyo.jsx) | Browser lifecycle, scene/session state, animation scheduling, carrying and portal layers |
| [world.js](../../src/components/nyo/world.js) | DOM surface discovery, stable identities and moving-support measurements |
| [interactions.js](../../src/components/nyo/interactions.js) | Selection geometry, drop surfaces and control protection |
| [assets.js](../../src/components/nyo/assets.js) | Media preferences, low-priority image loading, decode/retry and idle warming |
| [nyo-config.js](../../utils/nyo-config.js) | `NYO_SIZE`, `NYO_PALETTE`, `NYO_RULES`, `NYO_CLIPS`, `NYO_ENERGY` and `NYO_EMOTES` |
| [nyo.js](../../utils/nyo.js) | Physics, animation selection, resting/sleep progression and pet memory |
| [nyo-behavior.js](../../utils/nyo-behavior.js) | Route planning, weighted decisions and interaction intentions |
| [nyo-emotes.js](../../utils/nyo-emotes.js) | Posture-compatible reaction selection, history and cooldowns |
| [nyo-art.js](../../utils/nyo-art.js) | Frame metrics, palette application, shared drawing and paw/grip anchors |
| [nyo-art-data.json](../../utils/nyo-art-data.json) | Generated runtime URLs, frame crops and calibration |
| [nyo.scss](../../src/styles/nyo.scss) | Sprite, bubble, hitbox and parachute presentation; imported by `src/styles/index.scss` |
| [build-nyo-assets.mjs](../../scripts/build-nyo-assets.mjs) | Offline packing, lossless verification and content-hashed asset generation |

## Character and visual invariants

- Keep the original bold dark navy/cyan character, cream markings and yellow bandana, with transparency and consistent lighting. Dedicated poses reference the original core/extra atlases. Do not regenerate or restyle artwork as a performance fix. The action/special PNGs remain unchanged ImageGen source outputs; the website serves generated WebP atlases.
- Use `NYO_PALETTE` through the shared renderer for every pose, including carrying and sleep blends. Contrast runs before brightness. Original core/extra artwork stays neutral; generated actions/special match its navy and cream. Carrying has a row-specific correction. Keep each animation's correction constant across frames and both themes. Keyboard focus adds its outline after colour correction.
- `NYO_SIZE` is the single physical-size configuration: currently 84×91 CSS pixels at scale 1 on desktop, mobile and Contact perches. Source cell dimensions are not physical character dimensions. Cap bodies, including gaze and loading fallbacks, at the shared height with one constant scale per animation to prevent pulsing. Do not enlarge smaller poses.
- Carrying matches the original standing body's top-to-paw height. Its hanging tail may extend below the normal height without shrinking the body to fit it. Crouching, stretching, curling and tail extension naturally change the silhouette.
- Use dedicated preparation, landing, sitting, sleeping, waking/stretching, investigation, petting, lighting-change, proud, reaching, carried, running and parachute body language. The parachute load belongs at the paws. Keep landing on feet facing the viewer, carried limbs passive and running a distinct gallop rather than sped-up walking. The original prompts below preserve the intended anatomy and expressions.

## Behaviour and session state

- Nyo is a local rule-based companion with weighted randomness. There is no AI service, pet-preference persistence or external pet tracking. Curiosity and playfulness are numeric traits, not separate named personalities; a fresh pet currently starts at energy 90, curiosity 0.8 and playfulness 0.65.
- Energy costs/recovery vary by activity through `NYO_ENERGY`, with a separate jump cost. Sleep lasts at least eight seconds and continues until 100%; waking by touch keeps only the energy actually recovered. Preserve gradual sleepy and waking/stretching transitions.
- Running uses short accelerated/decelerated bursts with clearance, energy and playfulness checks and a 15-second cooldown. Climbing is a once-per-encounter weighted decision gated by energy, height, failed routes and cooldowns; it is not retried randomly each frame. Long falls can deploy a paw-held parachute when there is headroom. Nearby cursors can occasionally invite a paw reach or investigation.
- Routes require reachable jumps or accessible walls, with bounded multi-hop planning. Remember recent departures and failed destinations to avoid repeated climb-down/climb-up or left/right loops. Airborne movement clamps to horizontal bounds and damps/reverses velocity; ceiling contact releases a grip, stops upward motion and enters a safe fall without immediately catching the same wall. Preserve recovery for invalid/off-screen positions without using respawns as ordinary movement.
- Section changes preserve session energy, curiosity/playfulness, clock and cooldowns. Visited and failed surfaces are remembered per section. Clear old routes, current bubbles, selection and manual drag placement, then relocate safely. Sleep, sleepy, stretch and sitting continue. Reaction history and successful-climb counts survive section changes. A full refresh starts a fresh in-memory session. Do not add persistence or network AI as an incidental animation change.

## Animation and rendering

- `NYO_CLIPS` separates active movement, about 10–12 drawings per second, from intentional anticipation, stretch/yawn and settled holds. Jump preparation currently lasts 1.2 seconds and must show all six poses, including push-off before launch. Proud settles in half a second; petting, reaching, investigation and theme reactions finish promptly. Preserve the original walking cadence.
- Advance physics with elapsed time and `requestAnimationFrame`, without React state updates per frame. Active gestures and motion render at display cadence; quiet holds/idle use lighter 12Hz scheduling. Pause when the document is hidden. Reduced motion keeps a still posture, including the carried pose's first frame at release; a sleeping body must still match its sleep text.
- Animate position with transforms. Cache frame metrics and write frame styles only when they change. Paint grip anchoring/rotation in one pass; preserve opacity restoration after scene fades. Keep geometry reads before painting.
- Cache full world/control discovery. Refresh control rectangles for layout, scroll, hover, focus, transitions and CSS animations, tracking overlapping transitions independently. Keep live hit-testing as well as cached bounds so thin links remain protected.
- Profile before adopting a different renderer or claiming CPU/GPU savings. Atlas bytes, RGBA estimates and unit tests do not measure browser frame times or guarantee smoothness on every device.

## World, controls and carrying

- Desktop fine-pointer layouts roam on Work, Profile, Writing and Contact; mobile stays resting and reduced motion stays stationary. Home retains its portrait layout. Heading perches are requested only for mobile Work, Contact and Profile. Decorative foreground/background page titles are excluded from desktop physical surfaces so they cannot trap Nyo near the ceiling.
- Discover rendered text and selected component borders. `data-nyo-platform` adds landing tops; `data-nyo-solid` adds tops and walls. Mark actual visible elements when adding explicit geometry. Exclude hidden and accessibility-hidden elements, and remeasure visibility-related layout/dialog changes.
- During a content entrance transform, pause independent roaming and ride the occupied support at display cadence. Measure only that attachment each frame while throttling page-wide discovery. Heading/portrait perches follow the same rule. Preserve occupied surface identity during deduplication, and sample the final transform at transition end/cancellation. Reading or keyboard focus can park Nyo only while his paws still have support; moved/removed supports release a safe fall.
- Typing, scrolling and dialogs quiet the companion; airborne movement first reaches a safe surface. Dialog detection places every pet layer below the overlay and disables the hitbox. Theme reactions listen for `theme-change`.
- Desktop mouse movement of at least 6px on Nyo starts pointer-captured carrying. Keep the grip under the pointer; clear interrupted drags and release capture. Releasing inside a visible component, such as a category tab or full project-card border, places paws on its top. Otherwise fall in the release column to the first visible surface below, with no sideways search for empty space. Placement uses the full viewport width with a sprite-sized edge margin. Rest for 15 seconds after landing.
- Landing geometry and control protection are separate. Make the hitbox click-through wherever it overlaps links, fields or navigation; never remove valid tops merely because they belong to controls. Suppress the release click. Selection interactions retain only geometry, never selected text for transmission or storage.

## Asset generation and delivery

Keep original artwork and source calibration in `assets/nyo-source/`, outside `public`. Generate runtime WebP files and `utils/nyo-art-data.json` together:

```sh
node scripts/build-nyo-assets.mjs
node scripts/build-nyo-assets.mjs --check
```

- Regeneration requires local `ffmpeg` and `cwebp`. Normal tests and deployment use committed outputs without these tools; do not add the builder to deployment/prebuild. `--check` rebuilds in a temporary directory and verifies committed bytes and metadata.
- Pack complete existing frame crops without resampling or changing pose identities. Preserve exact RGBA pixels, colour profiles, crop sizes, units, sole/head/neck/grip anchors and scale calibration. The builder verifies exact packed RGBA after decoding, uses two-pixel edge-extruded gutters against neighbouring-frame bleed and retains original coordinates in `sourceRect` for anchors such as the climbing paw.
- Keep an existing compressed source when lossless re-encoding would increase its transfer size. Core/extra retain their original WebP bytes/grid; actions/special use packed lossless WebP. Keep source art intact when changing delivery assets.
- Use the generated manifest as the single runtime URL source, with content-hashed filenames. Commit the manifest and matching outputs together. `next.config.js` gives only these Nyo WebP URLs a one-year immutable cache policy; never apply it to unversioned assets. Changing pixels must change the filename/reference. No service worker or local-storage image cache is involved.
- Request core immediately at low priority with asynchronous decoding. Publish a sheet only after successful decode. Decode/network failures keep the working fallback and retry with exponential backoff capped at 30 seconds and online recovery. Deduplicate requests, reject stale/disposed callbacks and clean up image callbacks, listeners, timers and idle callbacks.
- Warm optional desktop sheets only after page load during idle time. Mobile/reduced-motion layouts load optional sheets on demand for interactions. Respond to live pointer/reduced-motion preferences. Original-art fallbacks remain usable while optional sheets are unavailable.

The packing baseline below records the November 2026 asset change; recalculate when assets change. RGBA estimates use width × height × 4, not measured browser/GPU memory. Across all four atlases, transfer fell about 24% and RGBA pixels about 20%. Mobile/reduced-motion idle initially requests core only, about 376 KiB.

| Atlas | Previous transfer | Current transfer | Previous RGBA estimate | Current RGBA estimate |
| --- | ---: | ---: | ---: | ---: |
| Core | 384,684 B | 384,684 B | 6.09 MiB | 6.09 MiB |
| Extra | 579,176 B | 579,176 B | 9.75 MiB | 9.75 MiB |
| Actions | 1,963,976 B | 1,458,446 B | 6.00 MiB | 4.15 MiB |
| Special | 1,292,367 B | 766,584 B | 6.00 MiB | 2.24 MiB |
| Total | 4,220,203 B | 3,188,890 B | 27.84 MiB | 22.23 MiB |

Delivery/rendering references: [successful image decoding](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode), [fetch priority](https://web.dev/articles/fetch-priority), [read-before-write layout guidance](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing) and [versioned-resource caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching).

## Emoji and reaction policy

The palette, durations, cooldowns and climb threshold live in `NYO_EMOTES` in the shared configuration. The reaction controller selects a symbol once per event and checks the current posture before rendering it. These are local character-design choices, rather than a claim that a UX standard prescribes a particular emoji or threshold.

| Situation | Allowed symbols | Posture and timing |
| --- | --- | --- |
| No route to a destination | `?` | Confused face, 1.2 seconds; four-second bubble cooldown |
| Missed intended landing | 😮 | Startled face, 1.5 seconds; four-second bubble cooldown |
| Upward ceiling contact | 😮 | Startled face, 1.2 seconds; four-second bubble cooldown |
| Petted while awake and grounded | `♥`, `♡` | Dedicated pet/nuzzle posture; two-second bubble with a three-second bubble cooldown |
| Spontaneous greeting | 👋 | Wave posture only; 40% chance per spontaneous wave, 1.3 seconds, 90-second cooldown |
| Every third successful climb | ✨, ⭐ | Proud posture after landing recovery; 1.4 seconds, 60-second cooldown |
| Sleep | `Zzz` | Remains while asleep; disappears when waking |

There are eight distinct symbols. Fixed meanings stay fixed. Affection and achievement select from their own small families, excluding the previous selection when another choice exists. A visible bubble never cycles through symbols. Repeated petting can still animate the body at the existing 1.5-second pet cooldown without producing another bubble before its own cooldown expires.

A successful climb means reaching the top of the wall actually climbed, with a gentle landing. Ordinary jumps, missed tops, manual drops and hard landings do not advance the counter. The third, sixth and subsequent multiples of three are eligible for a celebration, subject to cooldowns and visitor context. Counts, symbol history and cooldowns survive section changes; current bubbles and old routes clear. A full refresh starts a fresh session.

Automatic greeting and achievement bubbles are separated by at least 20 seconds. Automatic reactions are suppressed during scrolling/reading, typing and dialogs; decorative greeting and achievement bubbles also respect reduced motion. A direct pet can still receive a static heart acknowledgement. Sleep text stays calm and state-driven. Suppressed events are discarded instead of queued for later, and no timed idle-emoji roulette runs in the background.

Confusion and surprise always retain their body-language response even if a repeated text bubble is throttled. Other movements can communicate through their artwork: investigation, paw reaching, theme reactions, waking and sad poses do not need another emoji. Temporary bubbles hide immediately when their compatible posture ends. All pet layers remain under dialogs, and reaction text is decorative, hidden from assistive technology and non-interactive.

### Reaction design references

The restrained frequency and short durations follow the general principle of purposeful, unobtrusive feedback described in [NN/g's discussion of animation and motion](https://www.nngroup.com/articles/animation-purpose-ux/). Nyo's palette and milestone count are project-specific judgments.

Decorative reactions retain the site's reduced-motion behaviour, informed by [W3C's explanation of animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions). Static acknowledgement is distinct from adding a moving or bouncing bubble.

Native emoji artwork varies between platforms, as explained in [Unicode's emoji FAQ](https://www.unicode.org/faq/emoji_dingbats.html). The small palette limits visual variety; the implementation adds no emoji library, image request or external runtime service. Text hearts, the question mark and sleep text use the site's existing reaction styling.

## Verification and maintenance

- For runtime or asset changes, run affected loader, renderer, geometry, interaction and movement tests, then the full `npm test` suite and production `npm run build` under the project safety rules. Run the asset builder's `--check` when changing source artwork, frame metadata, packing or generated outputs. Keep unrelated working changes out of the commit and avoid running generators over unrelated pending content.
- Cover every atlas row/posture fallback, all eight optional-sheet availability combinations, decode failure/retry/cancellation, body size/palette continuity, interrupted carrying, grip/drop accuracy, moving supports, click-through controls, dialogs, hidden tabs and reduced motion. Existing seeded one-minute movement scenarios cover 520/1000/1440px and 30/60/120fps; timing checks cover active clips at those frame rates and the full anticipation/push-off/launch sequence. Geometry/state tests cannot certify every visual or browser-specific scenario; report actual checks and limits.
- For documentation-only edits, check consistency, links and references without rerunning runtime tests/builds. Keep this file as the sole Nyo guide and `AGENTS.md` as its entry pointer. Do not recreate the removed temporary HTML review page. The user allows computer use for investigation but has asked not to take over Chrome just to verify implementation.

## Artwork provenance and original prompts

These prompts record the source artwork's generation and spacing repair. Preserve them as provenance when maintaining the atlases. Their equal-cell grid instructions describe the source sheets, not the packed runtime atlas layout. Regeneration remains a deliberate artwork change, not part of normal packing or performance work.

### Actions atlas

Source artwork: [spritesheet-actions.png](../../assets/nyo-source/spritesheet-actions.png).

```text
Use case: identity-preserve. Create ONE transparent animation sprite atlas matching the ORIGINAL Nyo character in the supplied original sprite sheets. These are the authoritative design references. Preserve the ORIGINAL bolder cartoon-plush look: deep saturated navy fur, strong cyan ear interiors and tail rings, cream cheek stripes/muzzle/eyebrows, amber eyes, mustard yellow bandana, bold clean silhouettes, short controlled fur texture, consistent neutral studio lighting and contrast. Do NOT drift into fluffy photoreal fur, pale blue daylight highlights or soft desaturated watercolor shading. Nyo's face and head proportions must remain exactly the original. Intended tiny-screen game sprites.
Layout: exactly 6 equal square columns by 8 equal square rows, 48 complete individual frames, 3:4 overall aspect ratio, transparent background. Keep the camera, character scale and paw baseline consistent in every cell. At least 15% transparent margin on EVERY side of each cell; no tail, face, ears or limbs may cross a cell boundary. No text, grid lines, props, shadows or labels. Each row is a six-frame progression left to right, not six unrelated expressions. Front-facing toward the viewer throughout, with slight 3/4 body volume only. Keep the same face and lighting across all 48 frames.
Row 1: PREPARE TO JUMP. Front-facing attentive stance, look at landing, lower hindquarters and bend legs with forepaws planted, deeper centered crouch, hold coiled hind legs and paws, extend the legs to push upward. Gaze toward viewer. Weight stays over paws.
Row 2: LAND ON PAWS FACING VIEWER. Begin airborne upright with all four paws reaching downward and face toward user, first paw contact, flex legs into low balanced crouch with paws still planted, absorb and hold impact, straighten gently, stable neutral front-facing stance. The feet/paws must support body, never land on belly or bottom. Not a cheering leap, no waving, no broad body scale change.
Row 3: SIT DOWN. Front-facing standing/neutral, bend hind legs, lower haunches, seated bottom with straight supporting front legs, settle ringed tail beside haunches, calm seated hold. This is a dedicated posture change, not squashing an upright drawing.
Row 4: FALL ASLEEP. Front-facing seated heavy eyelids, slow head nod, yawn with one forepaw over mouth, lower chest onto forepaws, tuck legs and wrap tail, fully curled with closed eyes and nose resting on paws. Last pose matches the original sleeping sheet. Calm and tired, no sadness or tears.
Row 5: WAKE AND STRETCH. Curled asleep matching row 4 end, open eyes and lift head, raise shoulders, extend forelegs with hindquarters up in a natural animal back stretch, hold long low stretch with tiny yawn, relaxed front-facing seated return. No waving.
Row 6: INVESTIGATE. Front-facing attentive, notice a point on the lower right with ear perk, lean nose slightly toward it, small sniff with an interested forepaw, thoughtful gentle head tilt, attentive neutral hold. No lost traveler expression, no emoji.
Row 7: BE PETTED. Notice touch, lean head toward touch, close eyes contentedly, nuzzle gently, settle tail, front-facing calm return. No hand wave, no kiss, no extra human hand.
Row 8: LIGHTING CHANGE. Neutral front-facing, ears perk and eyes widen, tiny round-o mouth with mild surprise, pause looking slightly upward at the new light, eyes soften and ears relax, neutral return. Never angry fists, confused traveler or emoji. Preserve original saturated bold cartoon design, fixed scale and complete transparent padding for every frame.
```

### Special atlas

Source artwork: [spritesheet-special.png](../../assets/nyo-source/spritesheet-special.png).

```text
Use case: identity-preserve. Create ONE transparent game sprite atlas for the EXACT ORIGINAL Nyo character from the references. Preserve the original bolder cartoon-plush style and proportions: saturated deep navy fur, vivid cyan ear interiors and tail rings, cream cheek stripes/muzzle/eyebrows, amber eyes, mustard yellow neck bandana, strong contrast and clean short-fur silhouette. Neutral consistent lighting. Do not use pale daylight colors, fluffy photoreal fur, a different face, longer limbs, new outfit, or a redesigned character.
Exact layout: SIX equal square columns and FIVE equal square rows (30 complete frames), 6:5 overall aspect ratio. Uniform character scale, complete character including tail in each cell, at least 15% empty transparent margin on every side, no overlaps or clipped cells, no grid, labels or text. A six-frame animation progresses left to right on each row. Baseline fixed within every row except intentionally airborne run poses. Intended to render as a roughly 85px tall character, so make body language clear.
ROW 1 PROUD AFTER LANDING: front-facing at user, paws grounded, settle balance, chest lifted slightly, chin up a little, ears forward, modest satisfied smile, relaxed confident hold. A quiet 'I did it' expression. Never looking lost, unsure or scanning for directions; no wandering head tilts, pointing, shoulder shrugging or walking. Small progression and a gentle blink at end.
ROW 2 PLAYFULLY REACH FOR CURSOR: front-facing seated and stable, eyes notice a point to the upper right, lift the right forepaw, extend that paw toward the point with visible paw pads and toes slightly open, one gentle playful air-bat without grabbing any real object, retract forepaw, calm grounded return. Body stays planted, never a human wave. This will sometimes replace looking at the cursor.
ROW 3 BEING CARRIED BY THE SCRUFF: same original Nyo, front-facing, upright but completely PASSIVE, weight hanging downward from the back of the neck/upper shoulders as if a gentle invisible hand is holding the scruff. Head slightly tucked, ears relaxed slightly back, forelegs and hind legs dangling loosely downward, heavy ringed tail hanging down. Mild patiently resigned facial expression, closed mouth, no smile of excitement. Six nearly still frames with tiny breathing and one blink only. No jumping, flying, kicking, locomotion, jetpack, flared limbs, clawing or waving; no drawn human hand, no actual rope/collar/clip. Keep his normal anatomy and body size, not rubber stretching.
ROW 4 REAL RUNNING GALLOP: side view facing right; dedicated animal gallop with lowered forward body and determined playful focused eyes, reaching forelegs and extending hind legs, full forward reach airborne, forepaws touch and take weight as spine flexes, hind legs gather under body, spring off hind legs with forelegs tucking, return toward full extension. Clearly different gait, spine/body/face from walking; a running red panda/dog-like bounding gallop, not sped-up walk frames. Keep Nyo's original face/design. No vertical giant hops, no flying expression, feet cycle naturally.
ROW 5 HOLDING PARACHUTE ROPES: front-facing at viewer, airborne with hind paws hanging slightly below body, TWO forepaws raised at shoulder/head height and closed around two invisible suspension lines. The load is clearly borne through his hands, NOT his head, ears or neck. Both hands stay at identical coordinates across all six frames. Small relaxed leg sway and a calm alert face, one blink. Draw only Nyo; do NOT draw canopy, actual ropes or knots, since those will be vector overlays connected exactly to these paw positions. Keep hand contact points clear and unobscured. Transparent throughout, match the original bold cartoon look in all 30 frames.
```

### Special atlas spacing correction

Source artwork: [spritesheet-special.png](../../assets/nyo-source/spritesheet-special.png).

```text
Edit this exact Nyo animation atlas ONLY to fix its layout, preserving all original character design, saturated navy/cyan/yellow colors, bold cartoon-plush style, faces, poses, row ordering and transparency. It is 6 columns by 5 rows, each equally sized square cell. The hanging carried poses in row 3 currently extend their tails across the bottom cell border and contaminate the running row below. Separate every character cleanly into its OWN cell, with at least 20% transparent margin on all sides, and at least 15% margin below every tail and above every ear. Reduce each complete character uniformly within its own cell by about 25%, keeping intended pose shapes and head proportions, and keep scale consistent within each row. No pixels from any character may enter a neighboring cell. Keep all 30 frames, six columns, five rows, transparent background. Row 1 quiet proud grounded front-facing. Row 2 playful paw reach. Row 3 passive scruff-carried with dangling paws and tail, not flying. Row 4 real right-facing gallop with distinct leg extension and gathering, all body parts contained. Row 5 two forepaws gripping invisible parachute lines, front-facing, hand contact points steady. No text, labels, grids, new props or backgrounds. Fix cropped muzzle at rightmost running frames too.
```
