# Myo Win Thein’s Portfolio

Personal portfolio of Myo Win Thein (Martin), Senior Full-Stack Engineer.

[Visit the portfolio](https://myowin.dev)

## About this portfolio

A selection of full-stack engineering work across education, e-commerce, insurance, and public services. The projects cover backend APIs, platform architecture, integrations, and cloud infrastructure.

The site also includes my experience, technical skills, articles from Medium, and a way to get in touch.

Built with Next.js, React, and SCSS, based on the Tunis template by ib-themes.

## Updating shared details

Edit [src/config/profile.cjs](src/config/profile.cjs) for shared public details: names, contact emails, location, job title, resume, account names and the canonical site URL. Full names, location text, repository links and Medium URLs are derived from those values. The contact section uses `email`; legal pages use `legalContactEmail`.

React components consume these values through [src/config.js](src/config.js). That file also owns navigation, summaries, SEO and public service settings. Job history, education and project-specific facts retain their own data sources.

Run `npm run generate:content` to refresh README, the favicon, legal HTML and the bug-report URL. This also runs before `npm run dev` and `npm run build`. Run `npm run check:content` to check for stale output without writing files.

Edit static wording in [src/content/templates](src/content/templates), then regenerate; direct edits to generated output will be replaced. Legal policy wording and review dates remain explicit, reviewed content. GitHub About is managed separately and is not updated by this command.

`defaultSiteURL` supplies the canonical domain for generated content and the shared fallback. `NEXT_PUBLIC_SITE_URL` can override application metadata; `SITE_URL` can override sitemap generation. Changing shared values takes effect on the live site after rebuilding and deploying.

## Contributing

This is my personal portfolio of full-stack engineering work. If something doesn’t work or you have a suggestion, [open an issue](https://github.com/myowinthein/my-portfolio/issues/new/choose). Pull requests aren’t expected.

## License

All rights reserved. No project-wide reuse license is provided. © Myo Win Thein.

<!-- last-reviewed: 22df05f184fc0b73262e43e6b854e497dbdab5b3 -->
