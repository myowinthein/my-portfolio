# Nyo companion: agent guide

Read before changing Nyo. Keep this as the single Nyo guide, with only its entry pointer in `AGENTS.md`; update affected sections when behaviour changes. Runtime code/configuration owns executable values: read it for exact timings, probabilities, thresholds and energy rates rather than duplicating them here.

## Source map

| File | Responsibility |
| --- | --- |
| [Nyo.jsx](../../src/components/nyo/Nyo.jsx) | Browser lifecycle, scene/session state, frame scheduling, carrying and portal layers |
| [world.js](../../src/components/nyo/world.js) | DOM surfaces, stable identities and moving supports |
| [interactions.js](../../src/components/nyo/interactions.js) | Selection geometry, drop surfaces and control protection |
| [assets.js](../../src/components/nyo/assets.js) | Media preferences, decoding, retries and idle warming |
| [nyo-config.js](../../utils/nyo-config.js) | Shared `NYO_SIZE`, `NYO_PALETTE`, `NYO_RULES`, `NYO_CLIPS`, `NYO_ENERGY` and `NYO_EMOTES` |
| [nyo.js](../../utils/nyo.js) | Physics, animation selection, sleep progression and memory |
| [nyo-behavior.js](../../utils/nyo-behavior.js) | Routes, weighted decisions and interaction intentions |
| [nyo-emotes.js](../../utils/nyo-emotes.js) | Posture checks, symbol selection, history and cooldowns |
| [nyo-art.js](../../utils/nyo-art.js) | Frame metrics, palette, shared drawing and grip anchors |
| [nyo-art-data.json](../../utils/nyo-art-data.json) | Generated URLs, frame crops and calibration |
| [nyo.scss](../../src/styles/nyo.scss) | Sprite, reaction, hitbox and parachute styling |
| [build-nyo-assets.mjs](../../scripts/build-nyo-assets.mjs) | Offline packing, pixel verification and hashed outputs |

## Artwork and size

- Preserve the original bold cartoon-plush character: saturated navy fur, cyan ears/tail rings, cream face markings, amber eyes and yellow bandana. Keep proportions, complete silhouettes, transparency and neutral lighting; avoid fluffy realism or pale sunlight colours. Performance work must not regenerate or restyle artwork.
- Apply `NYO_PALETTE` through the shared renderer to every pose, including carrying and sleep blends. Contrast precedes brightness; core/extra stay neutral, actions/special match them, and carrying has its own row correction. Keep colour constant across frames/themes; apply focus outlines after correction.
- Use `NYO_SIZE` everywhere, including mobile and Contact. Source cell dimensions are not physical body dimensions. Cap bodies/gaze/fallbacks with one scale per animation to avoid pulsing; do not enlarge smaller poses. Carrying matches standing top-to-paw height: its dangling tail may extend below the shared height without shrinking the body. Natural crouching/stretching changes silhouette.
- Source art lives in `assets/nyo-source/`. For deliberate artwork changes, use the original core/extra as identity references. Action/special source sheets use six columns, with eight/five rows respectively; packed runtime sheets do not follow that grid. Keep camera, scale, paw baseline and pose progression consistent, with transparent margins around every limb/tail. No props, text or shadows baked into Nyo.

| Atlas rows, in order | Required body language |
| --- | --- |
| Actions: prepare, land | Front-facing crouch/coiled hold/push-off; feet-first contact, absorb impact, recover balance |
| Actions: sit, sleepy, stretch | Lower haunches naturally; head nod/yawn/curl into sleep; wake into a grounded animal stretch |
| Actions: investigate, pet, theme | Interested sniff/head tilt; contented nuzzle; mild lighting surprise returning to calm |
| Special: proud, reach | Grounded chest/chin lift with satisfied expression; planted seated stance with one playful paw bat |
| Special: carried | Passive scruff-supported weight, relaxed ears, dangling limbs/heavy tail, patient expression and tiny breathing/blink |
| Special: run, parachute | Distinct side-facing gallop with spine/leg changes; front-facing suspended body, both paws gripping lines at steady coordinates |

Keep proud distinct from confusion and running distinct from accelerated walking. Attach parachute ropes to paws, never the head. Preserve full carried tails without contaminating neighbouring rows. Original generation and spacing-repair prompts remain in Git: `git show 2ef9207:.claude/rules/nyo.md`.

## Behaviour and memory

- Nyo uses local rules and weighted randomness. Curiosity/playfulness are numeric traits; initial values live in `createPet`. Do not introduce AI services, pet tracking or persistence incidentally.
- Energy changes by activity, plus a separate jump cost. Preserve gradual sleepy/waking transitions, minimum sleep duration and recharge to 100%; touch wakes Nyo with only the energy actually recovered.
- Running is an accelerated/decelerated burst gated by clearance, energy, playfulness and cooldown. Climbing makes one weighted decision per encounter, gated by energy, height, failures and cooldowns. Long falls may deploy a parachute with headroom; nearby cursors may invite looking, investigation or a paw reach.
- Routes require reachable jumps/accessible walls and bounded multi-hop planning. Remember recent departures and failed destinations to prevent repetitive climb or left/right loops. Clamp/damp horizontal boundary hits; ceiling contact stops ascent, releases grips and avoids immediately catching the same wall. Respawn only for invalid/off-screen recovery.
- Section changes preserve session energy, traits, clock, cooldowns, reaction history and successful-climb counts. Visited and failed surfaces are remembered per section. Clear routes, temporary reactions, selection and manual placement. Keep Nyo visible at its screen position when the new layout supports it. When support disappears, land in the same column or move visibly to the page's designated perch. Reduced motion settles immediately. Sleep, sleepy, stretch and sitting continue at the destination. A reload starts a new in-memory session.

## Motion, surfaces and interaction

- Keep short active pose changes and intentional anticipation/stretch/settled holds in `NYO_CLIPS`. Show every preparation pose, especially push-off before launch. Preserve prompt proud/pet/reach reactions and the original walking cadence; do not slow every drawing to fill the behaviour duration.
- Use elapsed-time physics and `requestAnimationFrame`, without React state updates per frame. Render movement/active gestures at display cadence, holds/idle at lighter cadence, and pause hidden tabs. Reduced motion keeps the relevant posture still, including carried release and a sleeping body matching sleep text.
- Cache metrics; write only changed frame styles and use transforms for movement. Paint grip/rotation once and restore opacity after fades. Read geometry before painting. Cache full world/control discovery, invalidating for layout, scroll, hover, focus and moving controls; track overlapping transitions independently and retain live hit-testing for thin links.
- Desktop fine pointers roam on Work/Profile/Writing/Contact. Mobile rests; reduced motion is stationary. Home uses its portrait, and heading perches serve mobile Work/Contact/Profile. Exclude decorative page titles from desktop surfaces to prevent ceiling traps.
- Discover visible text/component borders. `data-nyo-platform` supplies tops; `data-nyo-solid` supplies tops/walls. Mark actual visible elements, exclude hidden/accessibility-hidden geometry and remeasure visibility changes. Preserve occupied surface identity during deduplication.
- Ride an entering support at display cadence while pausing independent roaming; measure that attachment each frame and throttle full discovery. Sample the final transition position on end/cancellation. Reading/focus can park Nyo only with paw support; moved/removed support releases a safe fall.
- Typing, scrolling and dialogs quiet Nyo; airborne movement first reaches safety. Keep the floor and ceiling aligned with the viewport each frame while throttling DOM surface discovery. Put every pet layer below dialogs and disable the hitbox. Theme reactions listen for `theme-change`. Selection retains geometry only, never selected text for storage/transmission.
- Desktop mouse movement past the drag threshold starts pointer-captured carrying. Keep the grip under the pointer and release capture on interruptions. Inside-component drops land on its visible top; gaps fall in the release column, without sideways searches. Use viewport-wide placement with sprite-sized edge margins, then the post-landing rest.
- Keep landing and control protection independent. Valid control tops remain landable; overlapping links, fields and navigation make Nyo's hitbox click-through. Suppress the drag-release click.

## Emoji policy

`NYO_EMOTES` defines symbols, chance, milestone count, duration, cooldown, priority and compatible posture. These are project choices. Preserve these meanings:

| Event | Symbols / posture |
| --- | --- |
| No route | `?` with confused face |
| Missed landing / ceiling hit | 😮 with startled face |
| Direct pet while awake/grounded | `♥`, `♡` with pet/nuzzle posture |
| Eligible spontaneous wave | 👋 with wave posture |
| Successful-climb milestone | ✨, ⭐ with proud posture after gentle landing |
| Sleep | `Zzz` while asleep |

Select once per event, avoid the previous choice within multi-symbol families, and never cycle visible bubbles or run idle emoji roulette. Compatible posture ending hides a temporary bubble. Body-language reactions may still run when bubbles are throttled. Investigation, reaching, lighting changes, waking and sadness need no extra emoji.

Only completing the climbed wall and landing gently advances the climb counter; ordinary jumps, missed tops, manual drops and hard landings do not. Enforce per-event and shared ambient cooldowns plus priority. Suppress automatic reactions during reading/typing/dialogs and decorative reactions under reduced motion; discard suppressed events instead of queuing them. Direct pets may get a static heart; sleep text remains state-driven. Reaction text is decorative, non-interactive and hidden from assistive technology. Native emoji appearance varies by platform; no emoji library/service is required.

## Assets and performance

Generate committed runtime WebP files and matching metadata together:

```sh
node scripts/build-nyo-assets.mjs
node scripts/build-nyo-assets.mjs --check
```

- Regeneration needs local `ffmpeg`/`cwebp`; tests/deployment use committed outputs. Keep this out of deployment/prebuild. `--check` rebuilds temporarily and compares pixels, output bytes and manifest.
- Preserve source artwork, exact RGBA pixels, colour profiles, crop sizes, units, scale and sole/head/neck/grip calibration. Pack without resampling, retain original coordinates in `sourceRect`, and edge-extrude gutters against frame bleed. Keep existing compressed bytes/grid when lossless re-encoding increases transfer size. Actions/special use packed lossless WebP.
- Use the manifest as the only runtime URL source. Commit matching content-hashed files/metadata; changed pixels change filenames. Only hashed Nyo URLs get one-year immutable caching in `next.config.js`. Source art stays outside `public`; no service worker/local-storage image cache.
- Request core immediately at low priority; publish sheets only after successful decode. Decode/network failures retain fallbacks and retry with capped exponential backoff/online recovery. Deduplicate requests, ignore stale/disposed callbacks and clean up image callbacks, listeners, timers and idle callbacks.
- Warm optional desktop sheets after page load during idle time. Mobile and reduced-motion layouts request them on demand, as do connections that report data saving or low bandwidth. Follow live media and connection preferences and keep original-art fallbacks usable while sheets are unavailable.
- Profile before changing renderer or claiming CPU/GPU improvements. Transfer bytes and width × height × 4 estimates do not measure browser memory/frame times. Follow [image decoding](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode), [fetch priority](https://web.dev/articles/fetch-priority), [read-before-write layout](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing) and [versioned caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching) guidance.

## Verification

For runtime/assets, run affected tests, full `npm test` and production `npm run build` under project safety rules; run asset `--check` when artwork, metadata or packing changes. Avoid generators over unrelated pending content.

Preserve coverage for atlas/posture fallbacks, all optional-sheet combinations, decode failures/retries/disposal, size/palette/grips, interrupted drags, drops, moving supports, controls/dialogs, hidden tabs and reduced motion. Seeded movement and timing checks span viewport sizes and frame rates, including anticipation/push-off/launch. Report checks and limits; tests cannot certify every visual/device scenario.

Documentation-only changes need consistency/link checks, not runtime tests/builds. Keep one guide; do not recreate the temporary HTML review page. The user allows computer use for investigation but does not want Chrome takeover merely to verify implementation.
