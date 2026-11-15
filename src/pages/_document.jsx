import { Html, Head, Main, NextScript } from 'next/document';
import { poppins, openSans } from '../styles/fonts';
import { themeInitScript } from '../../utils/theme';

export default function Document() {
  return (
    <Html lang="en" className={`${poppins.variable} ${openSans.variable}`}>
      <Head>
        <link rel="preconnect" href="https://api.rss2json.com" crossOrigin="anonymous" />
      </Head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
