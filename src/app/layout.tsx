import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { Boot, Notes, Toaster } from '@/components/site/Boot';
import { Footer } from '@/components/site/Footer';
import { Header } from '@/components/site/Header';
import { PageDock } from '@/components/site/PageDock';
import { Bi } from '@/components/ui/Bi';
import { Palette } from '@/components/ui/Palette';
import { Host } from '@/components/v2/Host';
import { UI } from '@/lib/i18n/ui';
import { CLUB, NAME, SITE, UNIVERSITY } from '@/lib/site';
import './globals.css';

const sans = localFont({ src: '../fonts/recursive-sans.woff2', weight: '400 900', variable: '--font-sans', display: 'swap', adjustFontFallback: false, fallback: ['stand-in', 'stand-in droid'] });
const mono = localFont({ src: '../fonts/recursive-mono.woff2', weight: '400 800', variable: '--font-mono', display: 'swap', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  applicationName: NAME,
  authors: [{ name: `${CLUB}, ${UNIVERSITY}`, url: `${SITE}/ukm` }],
  creator: `${CLUB}, ${UNIVERSITY}`,
  category: 'education',
  formatDetection: { telephone: false },
};
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f3efe6' }, { media: '(prefers-color-scheme: dark)', color: '#0d131a' }],
};

/** Sets language, theme and the side panel before the first paint: saved choice, then the browser, then the time zone. Also marks an address that asks for a device, see `.ribbon`. */
const EARLY = `(function(){var d=document.documentElement,w={},c={},l,t;try{w=JSON.parse(localStorage.getItem('voltcraft:v1'))||{};c=JSON.parse(localStorage.getItem('voltcraft:choices'))||{}}catch(e){}if(c.rail===false)d.dataset.rail='shut';l=w.lang;t=w.theme;if(l!=='id'&&l!=='en'){var z='';try{z=Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){}l=/^(id|in|ms-ID)\\b/i.test(navigator.language)||/^Asia\\/(Jakarta|Pontianak|Makassar|Jayapura)$/.test(z)?'id':'en'}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.dataset.lang=l;d.lang=l;d.dataset.theme=t;if(w.pcb)d.dataset.pcb=w.pcb;if(typeof w.wobble==='number'){d.style.setProperty('--k',w.wobble/100);d.style.setProperty('--casl',Math.round(w.wobble/5)/20)}if(location.pathname==='/'&&/[?&]fig=/.test(location.search))d.dataset.wait=''})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-lang="en" data-theme="light" data-pcb="blue" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: EARLY }} /></head>
      <body>
        <Palette />
        <a className="skip" href="#main"><Bi t={UI.skip} /></a>
        <Header />
        {children}
        <Footer />
        <PageDock />
        <Toaster />
        <Notes />
        <Boot />
        <Host />
      </body>
    </html>
  );
}
