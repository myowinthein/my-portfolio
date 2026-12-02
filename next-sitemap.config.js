const { defaultSiteURL } = require('./src/config/profile.cjs');

/** @type {import('next-sitemap').IConfig} */
module.exports = {
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || defaultSiteURL,
    generateRobotsTxt: true,
    exclude: ['/home-dark'],
    autoLastmod: false,
    changefreq: 'monthly',
    priority: 0.7,
}
