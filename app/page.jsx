import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession, isLoggedIn } from '@/lib/session';
import { SiteHeader, SiteFooter, StravaButton } from '@/components/SiteChrome';
import { LandingBib, LandingFacts, LandingPace, LandingSeason } from '@/components/overview/LandingCharts';
import { retype } from '@/lib/ingest-runtime';
import demo from '@/data/runs.json';

// Only what the four pictures need, so the page stays light.
const runs = demo.runs.map((r) => ({
  id: r.id, date: r.date, distance: r.distance, pace: r.pace, hr: r.hr, type: retype(r, demo.hrMax ?? 190),
}));

export default async function LandingPage() {
  const session = await getSession();
  // Authed users skip the landing and go straight to the dashboard.
  if (isLoggedIn(session)) redirect('/app');

  return (
    <div className="landing">
      <div className="hero">
        <SiteHeader>
          <nav><Link href="/demo">Demo</Link><Link href="/support">Support</Link></nav>
        </SiteHeader>
        <section className="hero-grid">
          <div>
            <h1>What do all your runs add up to?</h1>
            <p>One page that turns your Strava history into an answer: faster, fitter, or time to rest.</p>
            <div className="cta"><StravaButton /><Link href="/demo">Open the demo</Link></div>
          </div>
          <LandingBib runs={runs} />
        </section>
      </div>
      <main>
        <section className="band band-ink">
          <h2>Your number, explained</h2>
          <LandingFacts runs={runs} />
        </section>
        <section className="band band-white two">
          <div><h2>Watch yourself get faster</h2><p>Not one good day. The rolling average across every run you log.</p></div>
          <LandingPace runs={runs} />
        </section>
        <section className="band band-white two flip">
          <div><h2>See this year chase the last one</h2><p>Your running total, day by day, against the same day last year.</p></div>
          <LandingSeason runs={runs} />
        </section>
        <section className="band band-yellow">
          <h2>Pick up your bib</h2>
          <p>Free, and only you can see your data.</p>
          <StravaButton />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
