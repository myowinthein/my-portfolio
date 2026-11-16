/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [{
      source: '/assets/nyo/:file([a-z]+\\.[a-f0-9]{12}\\.webp)',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    }];
  },
  async redirects() {
    return [
      { source: '/home-dark', destination: '/', permanent: true },
      ...['privacy-policy', 'terms', 'cookie-policy'].map(policy => ({
        source: `/legal/${policy}/index.html`,
        destination: `/legal/${policy}`,
        permanent: true,
      })),
      ...['/', '/work'].map(source => ({
        source,
        has: [{ type: 'query', key: 'project', value: '(?<project>[a-z0-9-]+)' }],
        destination: '/work/:project',
        permanent: true,
      })),
    ];
  },
  async rewrites() {
    return [
      {
        source: '/legal/privacy-policy',
        destination: '/legal/privacy-policy/index.html',
      },
      {
        source: '/legal/terms',
        destination: '/legal/terms/index.html',
      },
      {
        source: '/legal/cookie-policy',
        destination: '/legal/cookie-policy/index.html',
      },
    ];
  },
}

module.exports = nextConfig
