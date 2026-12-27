import Link from 'next/link';
import { REPO_URL } from '@/lib/site';

// Header and footer pieces shared by the landing page, the dashboard and the
// text pages. No hooks, so server components can use them.

export function StravaButton() {
  return (
    <a href="/api/auth/strava" className="connect-strava-btn">
      <img
        src="/strava-logos/connect-with-strava-orange.svg"
        srcSet="/strava-logos/connect-with-strava-orange.svg 1x, /strava-logos/connect-with-strava-orange-x2.svg 2x"
        alt="Connect with Strava"
        width={237}
        height={48}
      />
    </a>
  );
}

export function SiteHeader({ home = '/', children }) {
  return (
    <header className="site-head">
      <Link className="site-name" href={home}>Stride Atlas</Link>
      {children}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-foot">
      <span className="site-name">Stride Atlas</span>
      <nav>
        <Link href="/support">Support</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a>
      </nav>
      <img src="/strava-logos/powered-by-strava-horiz-black.svg" alt="Powered by Strava" height={22} style={{ height: 22, width: 'auto' }} />
    </footer>
  );
}
