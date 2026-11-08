/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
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
