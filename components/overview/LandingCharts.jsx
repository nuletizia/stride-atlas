'use client';

import { computeStrideSignals, trendFacts } from '@/lib/signals';
import Bib from './Bib';
import Facts from './Facts';
import { PaceTrend, SeasonTotals } from './charts';

// The dashboard's own pieces, fed with the demo runs, for the landing page.
export const LandingBib = ({ runs }) => <Bib name="Stride Atlas" runs={runs} units="km" />;
export const LandingPace = ({ runs }) => <PaceTrend runs={runs} units="km" height={340} />;
export const LandingSeason = ({ runs }) => <SeasonTotals runs={runs} units="km" height={340} />;
export function LandingFacts({ runs }) {
  const s = computeStrideSignals(runs, []);
  return (
    <>
      <Facts facts={trendFacts(s, 'km')} />
      <p>That is the runner in our demo: the second half of their history against the first. You are only ever compared with yourself.</p>
    </>
  );
}
