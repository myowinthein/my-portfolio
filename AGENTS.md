# AGENTS.md

## Project Identity

Personal portfolio for Myo Win Thein (Martin), Senior Full-Stack Engineer in Bangkok, at `https://myowin.dev`. Based on the commercial Tunis template from ib-themes.

Next.js 13.5 Pages Router, React 18, JavaScript/JSX and global SCSS. Bootstrap supplies CSS and AOS handles reveal animations. External services include Medium RSS, EmailJS, Google reCAPTCHA and Vercel Analytics.

## Project Config

- ship-method: direct
- git-auto-commit: true
- git-merge-strategy: squash
- readme-style: custom

## Dev Commands

- `npm ci`: install the locked dependencies.
- `npm run dev`: start Next's development server; use the URL it prints.
- `npm run lint`: run Next's ESLint checks with `next/core-web-vitals`.
- `npm test`: run Vitest once; `npm run test:watch` starts watch mode.
- `npm run build`: build Next and generate sitemap/robots files through `postbuild`.
- `npm run start`: serve an existing production build.

The lockfile's jsdom version requires Node `^22.22.2 || ^24.15.0 || >=26.0.0`; no Node version file is pinned. There is no configured TypeScript check, formatter, Git hook or repository CI workflow. Local checks are the available verification gate.

## Architecture Pointers

- `src/pages/index.jsx` re-exports the shared `home-dark.jsx` layout. `[section].jsx` statically generates `/work`, `/profile`, `/writing` and `/contact`; `work/[project].jsx` generates every case study with its dialog content in the initial HTML. `src/config/sections.js` owns section paths and metadata. Navigation uses real links with active-page styling and arrow-key support; `404.jsx` supplies noindex error metadata.
- `_app.jsx` sets the font CSS variables and installs AOS, the client-only cursor, the Writing feed provider, Back to Top and Vercel Analytics.
- `src/components/sections.jsx` lazily loads Work, Profile, Writing and Contact with SSR enabled. Shared config/navigation use the lightweight `projectSlugs.js` registry; full case-study/media data stays in the Work bundle. Project routes pass small SEO metadata through static props. The desktop hero uses responsive `next/image` delivery with top-aligned cover fitting.
- `src/config/profile.cjs` is the shared public identity source: names, separate public/legal emails, location, role, account names, resume and canonical site URL. It derives full names, address and account URLs. `src/config.js` re-exports these values and owns navigation, summaries, service identifiers and SEO values. Hero and other sections consume those exports.
- `src/components/about/` composes personal information, achievements, experience, education and skills. Career and education arrays live in their components; skill categories live in `skillsData.js`.
- `src/hooks/useExpandableList.js` supplies expansion state for experience and skills. Their initial visible counts are three companies and four skill groups; `core: true` adds a skill crown badge.
- `src/components/portfolio/portfolioData.js` owns project categories. A project contains `company`, `industry`, `product`, `productType`, `role`, `description[]`, `banner`, `media[]` and `preview[]`; imported image objects and video URL strings coexist.
- `Portfolio.jsx` prefetches adjacent case studies and prepares their first media. All category panels render so project links remain crawlable. The dialog frame stays mounted across case studies and skips height and content transitions with reduced motion. Direct project routes render the dialog in static HTML and close to `/work` with focus on the card. Grid visits close using browser history. The legacy query-based dialog portals to `document.body`.
- Previous and next project links change case studies. Left/Right browses media in either gallery view. Native controls and zoomed image panning retain their keys. `PortfolioModal.jsx` moves focus off an outgoing slide before it unmounts and queues the latest deliberate arrow press during a transition.
- `src/pages/api/writing.js` fetches Medium RSS directly and shares in-flight refreshes. `utils/writing-cache.js` defines six hours of freshness and up to 24 further hours of stale fallback. The CDN receives only the remaining freshness. `AllBlogData.js` normalizes the feed on Writing, aborts requests on exit and revalidates stale data on visible-page checks, focus and reconnect. `ContextProvider.jsx` keeps feed data across navigation. Failed refreshes preserve loaded articles and dialogs.
- `src/layout/wrapper.jsx` hosts toast notifications. `Contact.jsx` validates and snapshots form values, applies a session-scoped 30-second send cooldown and submits explicit parameters through EmailJS. `InvisibleRecaptcha.jsx` loads the script on Contact entry and portals the widget outside animated containers.
- `utils/theme.js` supplies the pre-content initializer in `_document.jsx` and the generated `public/theme.js` used on standalone legal pages. It follows the system until an explicit choice, migrates `theme-color` to `myowin-dev-theme`, synchronizes tabs and dispatches `theme-change`. `SwitchDark.jsx` uses the shared controller. Blocked storage falls back to page memory. After controller changes, run `npm run generate:theme` and use `npm run check:theme` for a read-only check.
- `src/styles/index.scss` imports vendor styles, `public/assets/scss/main.scss` and `nyo.scss`. Main SCSS loads the template partials. Accent is `#2CB1BC`, dark background `#021B1D`; the light theme uses the body's `.light` class.
- `src/config/pageMotion.js` and `src/styles/page-motion.scss` define the vertical page entrance. Keep the Home portrait outside the animated copy and preserve its responsive preload and blur fallback. `src/styles/motion.scss` reveals AOS content with reduced motion, and `useReducedMotion.js` handles live changes for gallery video playback and article-dialog closing. Shortened gallery transitions still need to emit their completion events.
- `src/styles/fonts.js` uses `next/font/google` for Poppins and Open Sans with `display: optional` to avoid late swaps. Font Awesome ships as static subsets in `public/assets/fonts/`. When adding a Font Awesome glyph, update `scripts/build-icon-fonts.mjs` and regenerate with `node scripts/build-icon-fonts.mjs` (`hb-subset` required).
- `scripts/generate-site-content.cjs` renders README, the favicon, legal HTML and the bug-report URL from `src/content/templates/` and the shared public profile. Edit those templates for static wording; generated output is replaced by `npm run generate:content`, which also runs before dev/build. `npm run check:content` is read-only. Legal wording and review dates remain explicit reviewed content; GitHub About is managed separately.

## Domain Rules

- The site's terms describe its source as reference-only, with no permission for reuse, redistribution or derivative works. Third-party portfolio media remains owned by its rights holders.
- `summary[0]` is also `metaDescription`; changing hero copy there changes SEO snippets.
- `totalDeliveredProjects` is derived from the lightweight project-slug registry and displayed as the selected-project count. `Portfolio.test.jsx` checks registry/data parity and the count so shared config avoids loading gallery media metadata.
- Experience years use `experienceYears(careerSince, 1)`. The gap-year deduction is intentional.
- Technologies mentioned in case studies and skill lists describe showcased work, not necessarily this repository's stack.

## Hard Safety Rules

- Pushing `main` deploys the live portfolio on Vercel. Obtain explicit user approval before every push; never force-push `main`.
- Never commit `.env.production` or reproduce credential/client-key values from `src/config.js` in chat, logs or documentation.
- Generate `public/robots.txt`, `public/sitemap.xml` and `public/sitemap-0.xml` through `npm run build`; do not edit these derived files manually.
- Contact-form submissions send real email through EmailJS. Use mocks for automated checks; do not send a live message without explicit user authorization.

## Known Traps

- Page tests belong in `src/__tests__/pages/`, outside `src/pages/`: the Pages Router treats files in its page directory as routes. Other component tests are colocated.
- Vitest uses jsdom. `vitest.setup.jsx` mocks `next/image` and media playback and creates the `#__next` shell. `Seo.test.jsx` mocks `next/head` locally. Real font loading needs Next's build pipeline.
- `useBodyScrollLock` counts overlapping consumers and restores the original overflow only after the last unlock. Both blog and portfolio modals use it.
- The first portfolio video retries playback after 600 ms because iOS Safari can refuse playback during AwesomeSlider's entrance. Changing slides pauses outgoing videos and restores their saved playback state when revisited, including a manual pause.
- Blog modal content mounts after its parent's effect. Its callback ref handles tracking-image cleanup on first open; the effect handles later post changes.
- `utils/sanitizeHtml.js` strips several common injection vectors with regular expressions. It is not a general sanitizer for arbitrary untrusted HTML.
- Blog images use an identity loader on `next/image` for external URLs. `next.config.js` handles standalone legal routes and one-year immutable caching for hashed Nyo atlases.
- reCAPTCHA uses explicit rendering with a 15-second initialization deadline and a two-minute verification deadline. Cancellation and unmount reject pending verification. Duplicate callbacks are ignored, and cooldown starts only when EmailJS sending is attempted.
- `NEXT_PUBLIC_SITE_URL` supplies app metadata and `SITE_URL` supplies next-sitemap; both fall back to the public domain. `/home-dark` redirects permanently to `/`; legacy `?project=slug` links redirect to `/work/slug`. Sitemap URLs cover all static section/project pages and omit automatic build-time lastmod values. SEO uses per-page canonicals and matching social titles, ProfilePage/Person structured data for Home/Profile and WebPage for other routes.
- The favicon is a single SVG, `public/favicon.svg`, referenced in `Seo.jsx`. Bootstrap JavaScript is not loaded.

## Rules

- Read and follow [Nyo companion rules](.claude/rules/nyo.md) when changing Nyo or its assets.
- Read and follow [project content and media review rules](.claude/rules/project-content.md) when adding or reviewing portfolio projects.

Read and follow these existing project rule files before work:

- `.claude/rules/git.md`
- `.claude/rules/safety.md`
- `.claude/rules/writing.md`
- `.claude/rules/design.md`
- `.claude/rules/interaction.md`

<!-- last-reviewed: fa291367e73353735759ca9dde620ebc322c23cf -->
