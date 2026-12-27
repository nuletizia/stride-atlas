'use client';

import { kmToDisplay } from '@/lib/shared';
import { byDate, toTime } from '@/lib/overview';
import { Barcode, monthYear } from './charts';

// The race bib: total distance as the runner's number, every run as a bar.
export default function Bib({ name, runs, units }) {
  const sorted = byDate(runs);
  const total = String(Math.round(kmToDisplay(runs.reduce((t, r) => t + r.distance, 0), units)));
  const from = monthYear(toTime(sorted[0].date)), to = monthYear(toTime(sorted[sorted.length - 1].date));
  return (
    <div className="bibcard">
      <i /><i /><i /><i />
      <div className="bib-row"><b>{name}</b><span>{from === to ? to : `${from} to ${to}`}</span></div>
      <div className="bib-no" style={{ fontSize: `${Math.min(42, 138 / total.length)}cqw` }}>{total}</div>
      <div className="bib-row"><b>{units === 'mi' ? 'miles' : 'kilometres'} in {runs.length} {runs.length === 1 ? 'run' : 'runs'}</b></div>
      <Barcode runs={runs} />
    </div>
  );
}
