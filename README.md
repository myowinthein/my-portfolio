# Myo Win Thein’s Portfolio

Personal portfolio of Myo Win Thein (Martin), Senior Full-Stack Engineer.

[Visit the portfolio](https://myowin.dev)

## About this portfolio

The portfolio presents full-stack engineering work in education, e-commerce, insurance, and public services, along with developer tools and hackathon projects. The case studies cover backend APIs, platform architecture, integrations, and cloud infrastructure.

The site also includes my experience, technical skills, articles from Medium, and a way to get in touch.

Built with Next.js, React, and SCSS, based on the Tunis template by ib-themes.

## Run locally

From the repository root, run the following with Node.js 24.15.0 or later in the 24.x series.

```bash
npm ci
npm run dev
```

Open the local URL printed by Next.js. Run `npm test` for the test suite or `npm run build` for a production build.

To test the contact form, copy `.env.example` to `.env.local` and enter a reCAPTCHA v2 Invisible site key for `localhost`. With `npm run dev`, the form validates input, runs reCAPTCHA, and simulates delivery.

For production, set the three EmailJS values and the reCAPTCHA site key for the deployed domain. In the EmailJS contact template, enable reCAPTCHA v2 verification with the matching production secret.

## Contributing

If something doesn’t work or you have a suggestion, [open an issue](https://github.com/myowinthein/my-portfolio/issues/new/choose). Pull requests aren’t expected.

## License

All rights reserved. No project-wide reuse license is provided. © Myo Win Thein.

<!-- last-reviewed: 860fdc8c1271e531d9c881765fe0251de3e4f67f -->
