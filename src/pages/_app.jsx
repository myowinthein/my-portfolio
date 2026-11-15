import Aos from 'aos';
import { useEffect } from 'react';
import '../styles/index.scss';
import dynamic from 'next/dynamic'
import ContextProvider from '../context/ContextProvider';
import { Analytics } from '@vercel/analytics/react';
import BackToTop from '../components/BackToTop';

const SiteCursor = dynamic(() => import('../components/cursor/SiteCursor'), {
  ssr: false,
});

function MyApp({ Component, pageProps }) {
  useEffect(() => {
    Aos.init({
      duration: 1200,
    });
  }, []);
  return (
    <>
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
