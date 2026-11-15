import dynamic from 'next/dynamic';

// Keep SSR enabled: each route still delivers its content in the initial HTML.
export const AboutMain = dynamic(() => import('./about'));
export const Portfolio = dynamic(() => import('./portfolio/Portfolio'));
export const Contact = dynamic(() => import('./Contact'));
export const Blog = dynamic(() => import('./blog/Blog'));
