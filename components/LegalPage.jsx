import Link from 'next/link';
import { SiteHeader, SiteFooter } from './SiteChrome';

// Shared chrome for the plain text pages (privacy, terms, support,
// disconnected). Server component: no hooks, no client state.
export default function LegalPage({ title, updated, lede, children }) {
  return (
    <>
      <div className="page-head">
        <SiteHeader>
          <nav><Link href="/demo">Demo</Link><Link href="/app">Dashboard</Link></nav>
        </SiteHeader>
      </div>
      <main className="page-body">
        <article className="privacy">
          <h1>{title}</h1>
          {lede && <p className="privacy-lede">{lede}</p>}
          {updated && <div className="privacy-meta">Last updated: <b>{updated}</b></div>}
          {children}
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
