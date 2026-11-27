import Aos from 'aos';
import { useEffect } from 'react';
import '../styles/index.scss';
import dynamic from 'next/dynamic'
import ContextProvider from '../context/ContextProvider';
import { Analytics } from '@vercel/analytics/react';
import BackToTop from '../components/BackToTop';
import { pageMotion } from '../config/pageMotion';
import { openSans, poppins } from '../styles/fonts';

const fontVariables = `:root {
  --font-poppins: ${poppins.style.fontFamily};
  --font-open-sans: ${openSans.style.fontFamily};
}`;

const SiteCursor = dynamic(() => import('../components/cursor/SiteCursor'), {
  ssr: false,
});

function MyApp({ Component, pageProps }) {
  useEffect(() => {
    Aos.init({
      duration: pageMotion.duration,
      easing: pageMotion.easing,
    });
  }, []);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: fontVariables }} />
      <SiteCursor />

      <ContextProvider enabled={pageProps.initialSection === 'writing'}>
        <Component {...pageProps} />
      </ContextProvider>

      <BackToTop />
      <Analytics />
    </>
  )
}

export default MyApp
