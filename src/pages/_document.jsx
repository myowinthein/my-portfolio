import { Html, Head, Main, NextScript } from 'next/document';
import { themeInitScript } from '../../utils/theme';
import { pageMotion } from '../config/pageMotion';

export default function Document() {
  return (
    <Html lang="en" style={{
      '--page-motion-rise': `${pageMotion.distance}px`,
      '--page-motion-duration': `${pageMotion.duration}ms`,
      '--page-motion-easing': pageMotion.easing,
    }}>
      <Head>
        <link rel="preload" as="font" type="font/ttf" crossOrigin="anonymous"
          href="/assets/fonts/font-awesome/webfonts/fa-solid-subset.ttf" />
        {/* Use the same public asset URL for the font preload and its stylesheet. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/assets/fonts/font-awesome/css/portfolio-icons.css" />
      </Head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
