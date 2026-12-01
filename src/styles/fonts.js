import { Poppins, Open_Sans } from 'next/font/google'

// Let the brand font replace fallback text on first visits, including 404s.
export const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  style: ['normal'],
  display: 'swap',
})

// Keep supporting copy stable if its font is slow to load.
export const openSans = Open_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '600', '700'],
  style: ['normal'],
  display: 'optional',
})
