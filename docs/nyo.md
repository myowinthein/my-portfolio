# Nyo artwork and behaviour

Nyo uses the original dark blue/cyan character and yellow bandana. New dedicated poses reference the original core and extra atlases. The two generated PNGs remain unchanged source outputs from the built-in ImageGen tool in `assets/nyo-source/`, with transparency preserved. The website serves generated WebP atlases. Runtime frame rectangles and pose calibration are in `utils/nyo-art-data.json`; rendering and grip anchors are in `utils/nyo-art.js`.

`NYO_PALETTE` in `utils/nyo-config.js` matches the generated action and special atlases to the original navy and cream tones using contrast followed by brightness. The original core/extra artwork keeps neutral colour settings. Carrying has a row-specific correction because its source lighting differs from the other special poses. Each animation keeps the same correction across its frames and both themes; the shared renderer also applies it to carrying and sleep blends. Keyboard focus adds its outline after the colour correction.

`utils/nyo-config.js` is the single character-size and behaviour configuration. The base is 84×91 CSS pixels at scale 1 on desktop, mobile and Contact perches. Animation bodies, including loading fallbacks and gaze poses, are capped at the shared height using one constant scale per animation. Carrying matches the original standing body's top-to-paw height; its hanging tail extends below the paws without shrinking the body. Smaller poses are not enlarged. Crouching, stretching, curling and an extended tail still change the silhouette naturally. Source image cell dimensions are not physical character dimensions.

Energy costs vary by activity. Sleep lasts at least eight seconds and continues until 100%; waking by touch keeps the energy actually recovered. Running is a short accelerated gallop with clearance checks and a 15-second cooldown. Climbing is a once-per-encounter weighted decision with energy, height, failure and cooldown gates. Long falls can deploy a paw-held parachute when there is headroom. Nearby cursors can occasionally invite a paw reach. Typing, scrolling and dialogs quiet the companion; airborne movement first reaches a safe surface.

`NYO_CLIPS` separates short active movements (about 10–12 drawings per second) from intentional anticipation, stretch/yawn and settled holds. Jump preparation still lasts 1.2 seconds and shows all six poses, including the push-off before flight. Proud settles in half a second; petting, reaching, investigation and theme reactions finish their movements promptly. Active gestures render at display cadence, with lighter 12Hz scheduling during holds and idle periods. Reduced motion keeps a fixed pose. The original walking cadence is unchanged.

Desktop fine-pointer layouts can roam on Work, Profile, Writing and Contact. Page-title foreground and background text are excluded from physical surfaces so they cannot trap the character near the ceiling. Heading perches are requested only for mobile Work, Contact and Profile; Home retains its portrait layout and reduced motion remains stationary.

Hidden and accessibility-hidden elements are excluded from world surfaces. Layout and dialog changes are remeasured when visibility-related attributes change. Reading or keyboard focus can park Nyo only while his paws still have support; a moved or removed surface releases him into a safe fall. Reduced motion keeps the carried artwork on its first frame, including at release.

During a content entrance transform, Nyo rides his supporting element at display cadence and pauses independent roaming. Only that attachment is measured each frame; page-wide surface discovery remains throttled. Heading and portrait perches follow the same rule, and the final transform is sampled when the transition ends or is cancelled. An occupied surface keeps its identity when overlapping geometry is deduplicated.

Manual drops use the final pointer position. Releasing inside a visible component, such as a category tab or the full project-card border, places Nyo on its top; otherwise he falls in the same column to the first visible surface below the release. There is no sideways search for empty floor space. Placement uses the full viewport width with a sprite-sized edge margin. Link and form protection remains separate: Nyo's hitbox becomes click-through wherever it overlaps a control, and the release click is suppressed. After landing, he rests for 15 seconds before roaming resumes.

Section changes preserve energy, personality, time and cooldowns. Visited and failed surfaces are remembered per section. Old routes, selection and drag placement are cleared; Nyo relocates safely. Sleep, sleepy, stretch and sitting continue. A full refresh starts a fresh in-memory session; no AI service or persistent pet tracking is involved.

Automated coverage includes all atlas rows and posture fallbacks, all eight optional-atlas loading combinations, interrupted carrying, reduced motion, dialogs, moving surfaces and seeded one-minute movement scenarios at 520/1000/1440px and 30/60/120fps. Timing checks cover every active clip at 30/60/120fps, the complete anticipation/push-off/launch sequence and the renderer's active/hold scheduling. These checks cover geometry and state transitions; they cannot guarantee every visual or browser-specific scenario.

## Asset delivery and performance

The [Nyo companion rules](../.claude/rules/nyo.md) preserve these conventions for future changes. Original artwork and frame calibration live outside the public directory in `assets/nyo-source/`. The offline builder creates content-hashed WebP files plus matching runtime metadata:

```sh
node scripts/build-nyo-assets.mjs
node scripts/build-nyo-assets.mjs --check
```

Regeneration needs `ffmpeg` and `cwebp` on the developer machine; deployment uses committed outputs and does not run the builder. `--check` rebuilds in a temporary directory and verifies the committed bytes and manifest. The builder packs complete existing frame crops with two-pixel edge-extruded gutters, preserves calibration/colour profiles and verifies the packed output's exact RGBA pixels after decoding. It does not resample the character. `sourceRect` retains original coordinates for anchors such as the climbing paw. Existing compressed core/extra WebP files remain byte-identical because their lossless re-encoding would increase the download. Actions/special use lossless WebP.

| Atlas | Previous transfer | Current transfer | Previous RGBA estimate | Current RGBA estimate |
| --- | ---: | ---: | ---: | ---: |
| Core | 384,684 B | 384,684 B | 6.09 MiB | 6.09 MiB |
| Extra | 579,176 B | 579,176 B | 9.75 MiB | 9.75 MiB |
| Actions | 1,963,976 B | 1,458,446 B | 6.00 MiB | 4.15 MiB |
| Special | 1,292,367 B | 766,584 B | 6.00 MiB | 2.24 MiB |
| Total | 4,220,203 B | 3,188,890 B | 27.84 MiB | 22.23 MiB |

That is about 24% fewer transfer bytes and 20% fewer RGBA pixels across all four atlases. RGBA estimates use width × height × 4; they are not measured browser/GPU memory. Mobile and reduced-motion idle layouts initially request core only, about 376 KiB. These asset checks and automated tests do not measure device frame times or CPU usage.

`assets.js` uses low-priority asynchronous image loading. Core must decode successfully before Nyo appears. Optional desktop sheets warm only after page load during idle time; mobile/reduced-motion layouts request a sheet for interactions instead. Repeated requests are deduplicated, pointer/preference changes can enable warming, decode/network failures retry with capped exponential backoff and online recovery, and stale callbacks cannot publish after disposal. Original-art fallbacks stay usable while optional sheets are unavailable. See [image decoding](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode) and [fetch priority guidance](https://web.dev/articles/fetch-priority).

The frame renderer caches metrics and writes only changed frame styles. Motion uses transforms; grip anchoring and rotation are painted in one pass. Control rectangles are read before painting and reused while stable, with refreshes for layout, scroll, hover, focus, transitions and CSS animations; live hit-testing still protects controls. Full world discovery stays throttled while an occupied moving support is sampled at display cadence. This follows [browser layout guidance](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing).

`next.config.js` gives only content-hashed Nyo WebP URLs a one-year immutable cache policy. Changing pixels changes the filename and manifest reference. Unversioned source art is not public, and no service worker or local-storage image cache is added. This uses [versioned-resource caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching).

## Generated assets and prompts

### Actions atlas

Final asset: [spritesheet-actions.png](../assets/nyo-source/spritesheet-actions.png).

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

Final asset: [spritesheet-special.png](../assets/nyo-source/spritesheet-special.png).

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

Final asset: [spritesheet-special.png](../assets/nyo-source/spritesheet-special.png).

```text
Edit this exact Nyo animation atlas ONLY to fix its layout, preserving all original character design, saturated navy/cyan/yellow colors, bold cartoon-plush style, faces, poses, row ordering and transparency. It is 6 columns by 5 rows, each equally sized square cell. The hanging carried poses in row 3 currently extend their tails across the bottom cell border and contaminate the running row below. Separate every character cleanly into its OWN cell, with at least 20% transparent margin on all sides, and at least 15% margin below every tail and above every ear. Reduce each complete character uniformly within its own cell by about 25%, keeping intended pose shapes and head proportions, and keep scale consistent within each row. No pixels from any character may enter a neighboring cell. Keep all 30 frames, six columns, five rows, transparent background. Row 1 quiet proud grounded front-facing. Row 2 playful paw reach. Row 3 passive scruff-carried with dangling paws and tail, not flying. Row 4 real right-facing gallop with distinct leg extension and gathering, all body parts contained. Row 5 two forepaws gripping invisible parachute lines, front-facing, hand contact points steady. No text, labels, grids, new props or backgrounds. Fix cropped muzzle at rightmost running frames too.
```
