# Nyo companion

Read this rule when changing Nyo's controller, behaviour, geometry, sprites, asset builder or styling. [Nyo documentation](../../docs/nyo.md) records current behaviour, asset provenance, build commands and verification limits.

## Artwork and delivery

- Keep the original bold navy/cyan character, yellow bandana, transparency and consistent lighting. Preserve the palette corrections in `NYO_PALETTE`; use the shared renderer for every pose, including carrying and sleep blends. Do not regenerate or restyle artwork as a performance fix.
- Keep editable originals and their calibration in `assets/nyo-source/`, outside `public`. Generate runtime WebP files and `utils/nyo-art-data.json` together with `node scripts/build-nyo-assets.mjs`; verify with `node scripts/build-nyo-assets.mjs --check`. Regeneration requires local `ffmpeg` and `cwebp`; normal tests and deployment use committed outputs without those tools.
- Pack without resampling or changing pose identities. Preserve exact RGBA pixels, colour profiles, crop sizes, units, sole/head/neck/grip anchors and scale calibration. Keep original coordinates in `sourceRect` when packing and edge-extrude gutters against neighbouring-frame bleed. Keep an existing compressed source when re-encoding would increase its transfer size.
- Use the generated manifest as the single runtime URL source. Use content-hashed filenames for long-lived immutable caching; never give unversioned assets that policy. Commit the manifest and matching outputs together.
- Keep one character-size configuration. Use a constant scale per animation to avoid frame-to-frame pulsing. Carrying matches standing body height to the paws; the dangling tail may extend below the normal height. Do not shrink the body to fit the tail.

## Loading and rendering

- Request core at low priority, and publish sheets only after successful decoding. A decode rejection must retain the working fallback and retry with backoff/online recovery. Ignore stale attempts and disposed callbacks; clean up images, listeners, timers and idle callbacks.
- Defer optional desktop sheets until page load and idle time. Mobile and reduced-motion layouts load optional sheets on demand. Deduplicate requests and respond to live pointer/reduced-motion preferences.
- Advance physics using elapsed time with `requestAnimationFrame`, without React state updates per frame. Preserve hidden-tab pausing, lighter scheduling during quiet holds and a still reduced-motion pose. Short active gestures use the configured drawing cadence and natural holds; jump preparation must show its push-off before launch.
- Animate position with transforms. Write frame styles only when they change; keep geometry reads before paint. Cache full world/control discovery, invalidating for layout, scroll, hover, focus and moving controls. Track overlapping transitions independently. Profile before adopting a different renderer; atlas bytes and unit tests alone do not prove browser CPU/GPU savings.

## Interaction and regression checks

- Keep Nyo's hitbox click-through over links, fields and navigation. Recheck live hit-testing as well as cached control bounds. Dialogs put every pet layer below the overlay and disable the hitbox.
- Measure the occupied moving support at display cadence while throttling full world discovery. Preserve support identity and sample the final transition position. Hidden elements and decorative page headings are not desktop physical surfaces.
- Dragging keeps the grip under the pointer. A drop inside a component places paws on its top; a gap drops in the release column. Protect underlying controls independently of landing geometry. Preserve interrupted-drag cleanup, reduced-motion release and the post-drop rest.
- Section changes keep session energy/personality/cooldowns but clear old routes and manual placement; refresh starts a new in-memory session. Do not add persistence or network AI as an incidental animation change.
- Run affected loader, renderer, geometry, interaction and movement tests, then the full suite and production build. Cover fallback-sheet combinations, decode failures/cancellation, body/palette consistency, carrying, drops, moving surfaces, dialogs, reduced motion and seeded movement where affected. Do not recreate the removed temporary review page.
