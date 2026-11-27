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
      <Head />
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
