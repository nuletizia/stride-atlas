'use client';

import { useEffect, useRef, useState } from 'react';
import {
  useTweaks, useData, useHrMax, useExclusions, hasValidHr, isInterrupted,
  STOPPED_RATIO_MIN, STOPPED_RATIO_MAX,
} from '@/lib/shared';
import { stravaAthleteUrl } from '@/lib/site';
import { FOCUS_OPTIONS, enoughHr } from '@/lib/focus';
import Link from 'next/link';
import TimeRangeControl from './TimeRangeControl';

// Everything adjustable, in one place: opened from the Settings button in the
// header. All choices persist in this browser.
export default function SettingsPanel({ mode, athleteName, athleteId }) {
  const { open, setOpen, units, setUnits, tempUnits, setTempUnits } = useTweaks();
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const back = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); back?.focus?.({ preventScroll: true }); };
  }, [open, setOpen]);

  if (!open) return null;
  return (
    <div className="settings-backdrop" onClick={() => setOpen(false)}>
      <div className="settings" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Settings" onClick={(e) => e.stopPropagation()}>
        <div className="settings-head">
          <h2>Settings</h2>
          <button type="button" className="plain-btn" onClick={() => setOpen(false)}>Close</button>
        </div>
        <Focus />
        <section>
          <h3>Units</h3>
          <Choice label="Distance unit" value={units} onChange={setUnits} options={[['km', 'Kilometres'], ['mi', 'Miles']]} />
          <Choice label="Temperature unit" value={tempUnits} onChange={setTempUnits} options={[['c', '°C'], ['f', '°F']]} />
        </section>
        <section>
          <h3>Time range</h3>
          <TimeRangeControl />
        </section>
        <HrMax />
        <Exclusions />
        {mode !== 'demo' && (
          <section>
            <h3>Account</h3>
            <p>Signed in as <b>{athleteName || 'Runner'}</b>.{' '}
              {athleteId && <a className="view-on-strava" href={stravaAthleteUrl(athleteId)} target="_blank" rel="noreferrer">View on Strava</a>}
            </p>
            <form action="/api/auth/logout" method="POST"><button type="submit" className="line-btn">Disconnect</button></form>
            <p>Disconnecting removes our access to Strava and deletes your data from our side.</p>
          </section>
        )}
      </div>
    </div>
  );
}

function Choice({ label, value, onChange, options }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" className={value === id ? 'on' : ''} aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>
      ))}
    </div>
  );
}

function Focus() {
  const data = useData();
  const { focus, setFocus } = useTweaks();
  const hasHr = enoughHr(data.runs);
  const now = FOCUS_OPTIONS.find((o) => o.id === focus) || FOCUS_OPTIONS[0];
  return (
    <section>
      <h3>Focus</h3>
      <p>What your trend, fitness duel and strongest runs show first.</p>
      <div className="chip-row" role="group" aria-label="Focus">
        {FOCUS_OPTIONS.map((o) => (
          <button key={o.id} type="button" className={`chip ${now.id === o.id ? 'active' : ''}`} aria-pressed={now.id === o.id}
            disabled={o.needsHr && !hasHr} onClick={() => setFocus(o.id)}>{o.label}</button>
        ))}
      </div>
      <p>{!hasHr && (now.id === 'auto' || now.needsHr)
        ? 'Your runs have no heart rate, so pace is shown instead of efficiency and stamina.'
        : now.about}{' '}
        <Link href="/metrics">What these numbers mean</Link></p>
    </section>
  );
}

function HrMax() {
  const data = useData();
  const { override, effective, setOverride } = useHrMax();
  const [draft, setDraft] = useState(String(effective));
  useEffect(() => { setDraft(String(effective)); }, [effective]);
  const n = Number(draft), valid = Number.isFinite(n) && n >= 140 && n <= 230;
  const commit = () => { if (valid && n !== effective) setOverride(n); else setDraft(String(effective)); };

  // Offline data (/demo) stores each run's average HR but not its peak.
  const observed = data.hrMaxObserved || null;
  const topAverage = observed ? null : data.runs.reduce((top, r) => (hasValidHr(r) ? Math.max(top, Math.round(r.hr)) : top), 0) || null;
  // Z5 ends at HR max: the 1.10 in zonePct is an internal cap, not a bound.
  const pct = data.zonePct || [0.5, 0.6, 0.7, 0.8, 0.9];
  const from = (i) => Math.round(effective * pct[i]);
  const zones = ['Recovery', 'Easy', 'Moderate', 'Threshold', 'Hard'].map((name, i) => [`Z${i + 1} ${name}`, from(i), i < 4 ? from(i + 1) - 1 : effective]);

  return (
    <section>
      <h3><label htmlFor="hr-max">Maximum heart rate</label></h3>
      <div className="settings-line">
        <input id="hr-max" type="number" inputMode="numeric" min={140} max={230} value={draft}
          onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
        <span>bpm</span>
        {override != null && <button type="button" className="line-btn" onClick={() => setOverride(null)}>Use estimate</button>}
      </div>
      {!valid && <p role="alert">Enter a number from 140 to 230.</p>}
      <p>
        Decides which runs count as easy, moderate or hard.
        {observed ? ` Highest recorded: ${observed} bpm.` : topAverage ? ` Highest run average: ${topAverage} bpm.` : ''}
      </p>
      <details>
        <summary>See your zones</summary>
        <dl>{zones.map(([name, lo, hi]) => <div key={name}><dt>{name}</dt><dd>{lo} to {hi}</dd></div>)}</dl>
      </details>
    </section>
  );
}

function Exclusions() {
  const data = useData();
  const { stoppedThreshold, setStoppedThreshold } = useTweaks();
  const { count, clear, isExcluded, addMany } = useExclusions();
  const pct = Math.round(stoppedThreshold * 100);
  const stopped = data.runs.filter((r) => isInterrupted(r, stoppedThreshold) && !isExcluded(r.id));
  return (
    <section>
      <h3>Excluded runs</h3>
      <p>{count ? `${count} ${count === 1 ? 'run is' : 'runs are'} left out of your stats.` : 'All your runs count.'} Exclude a single run from its run card.</p>
      <div className="settings-line">
        <label htmlFor="stopped">Runs stopped for at least</label>
        <input id="stopped" type="number" inputMode="numeric" min={Math.round(STOPPED_RATIO_MIN * 100)} max={Math.round(STOPPED_RATIO_MAX * 100)}
          value={pct} onChange={(e) => setStoppedThreshold(Number(e.target.value) / 100)} />
        <span>% of the time</span>
      </div>
      <div className="settings-line">
        <button type="button" className="line-btn" disabled={!stopped.length} onClick={() => addMany(stopped.map((r) => r.id))}>
          {stopped.length ? `Exclude ${stopped.length} stopped ${stopped.length === 1 ? 'run' : 'runs'}` : 'No stopped runs to exclude'}
        </button>
        {count > 0 && <button type="button" className="line-btn" onClick={clear}>Include all again</button>}
      </div>
      <p>Long pauses at lights or for photos make a run look faster than it felt, because pace only counts moving time.</p>
    </section>
  );
}
