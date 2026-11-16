# AGENTS.md

## Project Identity

Personal portfolio for Myo Win Thein (Martin), Senior Full-Stack Engineer in Bangkok, at `https://myowin.dev`. Based on the commercial Tunis template from ib-themes.

Next.js 13.5 Pages Router, React 18, JavaScript/JSX and global SCSS. Bootstrap supplies CSS; AOS handles reveal animations. External services include Medium via rss2json, EmailJS, Google reCAPTCHA and Vercel Analytics.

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
- `_app.jsx` installs AOS, the client-only animated cursor, the blog Context provider and Vercel Analytics. The feed fetch/timers are enabled only on Writing; cached articles survive navigation and refresh on stale returns. `_document.jsx` applies the font variables on `<html>`.
- `src/components/sections.jsx` lazily loads Work, Profile, Writing and Contact with SSR enabled. Shared config/navigation use the lightweight `projectSlugs.js` registry; full case-study/media data stays in the Work bundle. Project routes pass small SEO metadata through static props. The desktop hero uses responsive `next/image` delivery with top-aligned cover fitting.
- `src/config.js` owns personal details, navigation labels, role tags, summaries, service identifiers and SEO values. Hero and other sections consume these exports.
- `src/components/about/` composes personal information, achievements, experience, education and skills. Career and education arrays live in their components; skill categories live in `skillsData.js`.
- `src/hooks/useExpandableList.js` supplies expansion state for experience and skills. Their initial visible counts are three companies and four skill groups; `core: true` adds a skill crown badge.
- `src/components/portfolio/portfolioData.js` owns project categories. A project contains `company`, `industry`, `product`, `productType`, `role`, `description[]`, `banner`, `media[]` and `preview[]`; imported image objects and video URL strings coexist.
- `Portfolio.jsx` selects projects and keys `PortfolioModal` by product name. All category panels render with inactive panels hidden so their project links are crawlable. Project pages render the modal inline for static HTML; legacy client-only dialogs portal to `document.body`. The modal manages focus/media and uses `useBodyScrollLock`. Closing a direct project link returns to `/work` and focuses its card; grid visits use browser history.
- `src/pages/api/writing.js` caches Medium RSS in memory and gives the CDN only its remaining freshness. `utils/writing-cache.js` shares the 30-minute freshness and 24-hour stale fallback policy. `src/hooks/AllBlogData.js` normalizes the feed and revalidates stale data on visible-page checks, focus and reconnect, preserving articles/dialogs during refresh failures and aborting on unmount. `ContextProvider.jsx` shares its state; `useData.js` consumes it. `Blog.jsx` renders cards and the article modal.
- `src/layout/wrapper.jsx` hosts toast notifications. `Contact.jsx` validates and snapshots form values, applies a session-scoped 30-second send cooldown and submits explicit parameters through EmailJS. `InvisibleRecaptcha.jsx` loads the script on Contact entry and portals the widget outside animated containers.
- `utils/theme.js` initializes before page content in `_document.jsx`, follows the system until an explicit choice, and persists `myowin-dev-theme` (migrating legacy `theme-color`). It synchronizes tabs, updates body classes and root `color-scheme`, and dispatches `theme-change`. `SwitchDark.jsx` reflects the shared controller; blocked storage falls back to page memory.
- `src/styles/index.scss` imports vendor styles, `public/assets/scss/main.scss` and `nyo.scss`. Main SCSS loads the template partials. Accent is `#2CB1BC`, dark background `#021B1D`; the light theme uses the body's `.light` class.
- `src/styles/motion.scss` overrides vendor motion for reduced-motion preferences and reveals AOS content immediately. `useReducedMotion.js` follows live preference changes for project video autoplay and article-dialog closing; short gallery transitions preserve completion events.
- `src/styles/fonts.js` uses `next/font/google` for Poppins and Open Sans, with normal-style weights, CSS variables and `display: swap`. Font Awesome is a static asset under `public/assets/fonts/`.
- `public/legal/` contains static privacy, terms and cookie pages. No legal-page generator is present in the inspected repository.

### Nyo companion

- `src/components/nyo/Nyo.jsx` owns browser lifecycle, sprite loading, animation frames and portal layers; `world.js` measures DOM surfaces; `interactions.js` handles selection geometry and protects underlying controls.
- `utils/nyo.js` owns physics and sprite metadata; `utils/nyo-behavior.js` owns routes, energy and transient intentions. State stays in memory, without an AI service or pet-preference persistence.
- World discovery includes rendered text and selected component borders. `data-nyo-platform` adds landing surfaces; `data-nyo-solid` adds tops and walls. Mark actual visible elements when adding explicit geometry.
- Nyo roams on desktop fine pointers, stays idle on mobile and uses a fixed frame with reduced motion. Dialog detection places all pet layers beneath overlays and disables the pet hitbox. Theme reactions listen for `theme-change`.
- `assets.js` decodes core first at low priority, then warms optional desktop sheets after page load during idle time; mobile/reduced-motion sheets are demand-loaded. Retries include decode failures and online recovery. Original artwork lives in `assets/nyo-source/`; the offline builder generates content-hashed runtime WebP files and matching frame/anchor metadata.
- Desktop mouse movement of at least 6px on Nyo starts pointer-captured carrying. Drops inside a visible component use its top; gaps fall in the same column. Hitbox click-through protects controls separately, and landing pauses roaming for 15 seconds. Scene changes reset manual placement, and interrupted drags release capture.

## Domain Rules

- The site's terms describe its source as reference-only, with no permission for reuse, redistribution or derivative works. Third-party portfolio media remains owned by its rights holders.
- `summary[0]` is also `metaDescription`; changing hero copy there changes SEO snippets.
- `totalDeliveredProjects` is derived from the lightweight project-slug registry and displayed as the selected-project count. `Portfolio.test.jsx` checks registry/data parity and the count so shared config avoids loading gallery media metadata.
- Experience years are computed at build time by `experienceYears(careerSince, 1)`; the gap-year deduction is intentional.
- Technologies mentioned in case studies and skill lists describe showcased work, not necessarily this repository's stack.

## Project content and media reviews (Part A / Part B)

- Review projects in gallery order, completing Part A and Part B together for one project before moving to the next. Establish source availability, development status and the user's contribution from their facts. Distinguish the user's last working version from later product changes.
- For Part A, read available source and existing portfolio content, and research official company/product information online even when source exists. Verify website, mobile/desktop store and official social links as potential previews. Review Type and Industry. Keep the Overview and My contribution paragraphs balanced and reasonably consistent in length across projects.
- For Part B, explore the available features and existing media, including distinctive workflows in the original screenshots. Gather potential video sources from official public channels. Run available projects locally through their existing run/archive workflow when needed, and select views that demonstrate distinct features and user journeys.
- Obtain approval before changing displayed portfolio wording, including accessibility labels. Prepare demo data and screenshot corrections within the authorized media review.
- Keep public institution/product information real and source-backed. For StudyMe, university names, descriptions, logos and campus imagery are public; students, university account users, agency accounts, conversations, documents, offers and private analytics must use synthetic data.
- Populate varied, believable demo records and conversations with enough breadth to show a working product. Preserve useful public catalogue depth instead of replacing everything with a few fictional entries. Never present synthetic activity as measured client results.
- Prepare screenshots in an isolated local copy with mocked business services. Keep temporary fixtures and visual repairs out of the original project checkout; avoid exposing credentials or triggering real messages, payments or analytics.
- Retake media at consistent aspect ratios and sufficient pixel density for the expanded viewer and zoom. Check text at actual zoom, image fitting, transparent asset backgrounds, contrast, loading failures and warnings. Avoid lossy re-encoding that harms text; include as many distinct, useful feature views as warranted, with no fixed screenshot-count cap.
- Delete superseded screenshot media after verifying it is unused by project data, imports and other site references.
- When switching projects, stop the former project's owned containers, development servers and mock APIs to release resources. Verify ownership before stopping a runtime, preserve project data, and keep the portfolio preview and shared services available for their active tasks.
- For StudyMe, the supplied checkout is the user's final version before leaving the company. Current product activity is unconfirmed. The user excludes ELSA and VTest from their contribution.
- For Wellspring, both supplied checkouts are the user's final versions before leaving. The original Laravel/Blade portal was the primary production system then. The separate Laravel API and React/TypeScript rebuild was under development and nearly complete.

## Hard Safety Rules

- Pushing `main` deploys the live portfolio on Vercel. Obtain explicit user approval before every push; never force-push `main`.
- Never commit `.env.production` or reproduce credential/client-key values from `src/config.js` in chat, logs or documentation.
- Generate `public/robots.txt`, `public/sitemap.xml` and `public/sitemap-0.xml` through `npm run build`; do not edit these derived files manually.
- Contact-form submissions send real email through EmailJS. Use mocks for automated checks; do not send a live message without explicit user authorization.

## Known Traps

- Page tests belong in `src/__tests__/pages/`, outside `src/pages/`: the Pages Router treats files in its page directory as routes. Other component tests are colocated.
- Vitest uses jsdom and `vitest.setup.jsx`, which mocks `next/image`, media playback and the `#__next` shell. `Seo.test.jsx` mocks `next/head` locally. `_document.jsx` is not rendered in tests because `next/font` needs Next's build pipeline.
- `useBodyScrollLock` counts overlapping consumers and restores the original overflow only after the last unlock. Both blog and portfolio modals use it.
- The first portfolio video retries playback after 600 ms because iOS Safari can refuse playback during AwesomeSlider's entrance animation. Inactive videos pause and rewind.
- Blog modal content mounts after its parent's effect. Its callback ref handles tracking-image cleanup on first open; the effect handles later post changes.
- `utils/sanitizeHtml.js` strips several common injection vectors with regular expressions. It is not a general sanitizer for arbitrary untrusted HTML.
- Blog images use an identity loader on `next/image` for external URLs. The Next configuration contains only `reactStrictMode`.
- reCAPTCHA uses explicit rendering with a 15-second initialization deadline and a two-minute verification deadline. Cancellation and unmount reject pending verification. Duplicate callbacks are ignored, and cooldown starts only when EmailJS sending is attempted.
- `NEXT_PUBLIC_SITE_URL` supplies app metadata and `SITE_URL` supplies next-sitemap; both fall back to the public domain. `/home-dark` redirects permanently to `/`; legacy `?project=slug` links redirect to `/work/slug`. Sitemap URLs cover all static section/project pages and omit automatic build-time lastmod values. SEO uses per-page canonicals and matching social titles, ProfilePage/Person structured data for Home/Profile and WebPage for other routes.
- The favicon is a single SVG, `public/favicon.svg`, referenced in `Seo.jsx`. Bootstrap JavaScript is not loaded.

## Rules

- Read and follow [Nyo companion rules](.claude/rules/nyo.md) when changing Nyo or its assets.
- Follow [.github/links.md](.github/links.md) when editing references, documentation or interface links.

Read and follow these existing project rule files before work:

- `.claude/rules/git.md`
- `.claude/rules/safety.md`

<!-- last-reviewed: 6b74485a0b1aad9c564700c8fcc85f43b3ffed80 -->
