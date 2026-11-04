# Myo Win Thein's Portfolio _(my-portfolio)_

Personal portfolio of Myo Win Thein (Martin), Senior Full-Stack Engineer in Bangkok.

[Visit myowin.dev](https://myowin.dev) to explore selected projects, experience, skills and writing, or get in touch.

The site uses Next.js 13.5 with the Pages Router, React 18 and SCSS. It is based on the commercial Tunis template by ib-themes; the npm package name `tunis` reflects that origin, while the repository is named `my-portfolio`.

## Table of Contents

- [Install](#install)
- [Usage](#usage)
- [Configuration](#configuration)
- [Development](#development)
- [Maintainer](#maintainer)
- [Contributing](#contributing)
- [License](#license)

## Install

For local inspection, use npm and a Node.js version supported by the locked test dependencies: 22.22.2+ within 22.x, 24.15.0+ within 24.x, or 26+.

```sh
git clone https://github.com/myowinthein/my-portfolio.git
cd my-portfolio
npm ci
```

## Usage

Start the development server:

```sh
npm run dev
```

Open the local URL printed in the terminal. The site presents Home, Work, Profile, Writing and Contact as tabs. Project cards open media galleries; writing is fetched from Medium through rss2json. The theme switch persists the visitor's preference, and Nyo, an animated companion, reacts to the page and visitor interactions with reduced-motion support.

To build and serve a production version locally:

```sh
npm run build
npm run start
```

The build also generates sitemap and robots files. Pushing `main` deploys the live site on Vercel.

## Configuration

Personal details, navigation labels, summary text, social links and service identifiers live in [src/config.js](src/config.js). Project entries live in [portfolioData.js](src/components/portfolio/portfolioData.js); skill groups live in [skillsData.js](src/components/about/skillsData.js).

`NEXT_PUBLIC_SITE_URL` controls app metadata; `SITE_URL` controls sitemap generation. Both default to `https://myowin.dev`. For another local test domain, set both variables in an ignored `.env.local` file:

```dotenv
NEXT_PUBLIC_SITE_URL=https://example.com
SITE_URL=https://example.com
```

Contact delivery depends on the configured EmailJS service/template and invisible reCAPTCHA v2. Blog loading depends on Medium and rss2json. Service configuration and allowed domains must match the environment; local rendering alone does not verify those integrations. Automated contact tests mock delivery rather than sending real messages.

## Development

```sh
npm run lint
npm test
npm run test:watch
```

Vitest covers utilities, hooks, context, components and pages through jsdom and React Testing Library. Page tests live in `src/__tests__/pages/`, outside Next's route directory.

The main tabbed page is [home-dark.jsx](src/pages/home-dark.jsx), re-exported by [index.jsx](src/pages/index.jsx). Global styling starts at [src/styles/index.scss](src/styles/index.scss). Nyo's controller and DOM interactions live in [src/components/nyo/](src/components/nyo/), with physics and behavior helpers in `utils/`.

## Maintainer

[Myo Win Thein (Martin)](https://github.com/myowinthein) · [mwt.creative@gmail.com](mailto:mwt.creative@gmail.com)

## Contributing

This is a personal portfolio; issues and pull requests are not accepted. For questions or bug reports, contact the maintainer above or use the contact form on the live site.

## License

UNLICENSED. Copyright Myo Win Thein. All rights reserved.

This source is published for reference and transparency only. It is not licensed for reuse, redistribution or derivative works. Third-party template assets, logos and portfolio media remain subject to their respective owners' rights. See the site's [Terms of Service](https://myowin.dev/legal/terms/) for the published intellectual-property policy.

<!-- last-reviewed: 22df05f184fc0b73262e43e6b854e497dbdab5b3 -->
