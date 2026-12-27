import './globals.css';
import './bib.css';
import { SITE_URL } from '@/lib/site';
import { Analytics } from '@vercel/analytics/next';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Stride Atlas · See your running progress',
    template: '%s · Stride Atlas',
  },
  description: 'Connect Strava and see months of running on one page, so you know if you are getting faster, fitter, or due a rest.',
  openGraph: {
    title: 'Stride Atlas · See your running progress',
    description: 'Connect Strava and see months of running on one page, so you know if you are getting faster, fitter, or due a rest.',
    type: 'website',
    siteName: 'Stride Atlas',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Stride Atlas · See your running progress',
    description: 'Connect Strava and see months of running on one page, so you know if you are getting faster, fitter, or due a rest.',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..125,400..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
