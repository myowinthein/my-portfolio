import { Html, Head, Main, NextScript } from 'next/document';
import { poppins, openSans } from '../styles/fonts';
import { themeInitScript } from '../../utils/theme';
import { pageMotion } from '../config/pageMotion';

export default function Document() {
  return (
    <Html lang="en" className={`${poppins.variable} ${openSans.variable}`} style={{ '--page-motion-rise': `${pageMotion.distance}px` }}>
      <Head />
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
