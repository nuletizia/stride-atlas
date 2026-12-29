'use client';

import {
  useAnalysisRuns, useComparisonWindow, useData, useExclusions, useTweaks,
  pickComparison, keepForDurability, keepForEfficiency, mean,
  fmtDate, fmtDistance, fmtDuration, fmtPaceUnit, distUnit, paceUnit,
  TREND_HR_BPM, TREND_PACE_SEC_KM, TREND_DIST_PCT,
} from '@/lib/shared';
import { TYPE_META } from '@/lib/ingest-runtime';
import { byDate, kmByDay, weeksEnding, weeksSpanned, yearTotal } from '@/lib/overview';
import { useFitnessDuel, groupNoun } from '../FitnessDuel';
import { FOCUS_METRICS, fmtFocus, useFocusMetric, withHrFallback } from '@/lib/focus';
import PanelErrorBoundary from '../PanelErrorBoundary';
import { DuelLine, TrendLine, RunCalendar, SeasonTotals, ShiftChart } from './charts';

// The first screen: nine blocks, one finding and one picture each. Tapping a
// block opens its full panel (see VIEWS in Dashboard.jsx).

const TYPES = ['recovery', 'easy', 'long', 'tempo', 'intervals', 'race'];

function Block({ id, title, finding, onOpen, children }) {
  return (
    // The heading's button is the accessible control; the rest of the card is
    // a bigger target for the same action.
    <section className={`block block-${id}`} onClick={() => onOpen(id)}>
      <header>
        <h2><button type="button" onClick={(e) => { e.stopPropagation(); onOpen(id); }}>{title}</button></h2>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2.5 10.5 8 5 13.5" /></svg>
        {finding && <p>{finding}</p>}
      </header>
      {children}
    </section>
  );
}

// A run inside a block: opens that run's card instead of the block's panel.
function RunButton({ run, onOpenRun, children }) {
  return (
    <button type="button" className="run-row" onClick={(e) => { e.stopPropagation(); onOpenRun(run.id); }}>
      {children}
    </button>
  );
}

function PairLegend({ cmp }) {
  if (!cmp.enough) return null;
  const prior = cmp.mode === 'prior';
  return (
    <div className="swatches">
      <span><i className="c-was" />{prior ? 'Previous window' : 'Earlier half'}</span>
      <span><i className="c-now" />{prior ? 'This window' : 'Recent half'}</span>
    </div>
  );
}

export default function Overview({ onOpen, onOpenRun }) {
  const runs = useAnalysisRuns();
  const each = { runs, onOpen, onOpenRun };
  const guard = (name, el) => <PanelErrorBoundary name={name}>{el}</PanelErrorBoundary>;
  if (!runs.length) return <p className="overview-empty">No runs in this range. Pick a longer one.</p>;
  return (
    <div className="bento">
      {guard('Fitness Duel', <Duel {...each} />)}
      {guard('Trend', <Trend {...each} />)}
      {guard('Run Atlas', <Atlas {...each} />)}
      {guard('Personal Records', <Records {...each} />)}
      {guard('Aerobic Efficiency', <Efficiency {...each} />)}
      {guard('Aerobic Durability', <Durability {...each} />)}
      {guard('Latest Week', <Week {...each} />)}
      {guard('Season Arc', <Season {...each} />)}
      {guard('Latest Runs', <Latest {...each} />)}
    </div>
  );
}

function Duel({ onOpen }) {
  const { result, whole, groupId } = useFitnessDuel(useFocusMetric('duel'));
  const { solid, peak, latest, metric } = result;
  const noun = groupNoun(groupId);
  if (solid.length < 2) return <Block id="duel" title="Fitness duel" finding={`Your runs from two or more ${noun}s race each other here. ${whole ? 'Keep logging.' : 'Try a longer range.'}`} onOpen={onOpen} />;
  return (
    <Block id="duel" title="Fitness duel" onOpen={onOpen}
      finding={latest.key === peak.key ? metric.words.yet(noun, whole) : `${metric.words.best(noun)}: ${peak.long}.`}>
      <div className="big">{Math.round(latest.score * 100)}%<span>of duels won in {latest.long}</span></div>
      <DuelLine periods={solid} />
    </Block>
  );
}

function Trend({ runs, onOpen }) {
  const { units } = useTweaks();
  const wanted = useFocusMetric('trend');
  const id = withHrFallback(wanted, runs);
  const { label, needsHr, words } = FOCUS_METRICS[id];
  const which = id !== wanted ? 'No heart rate in this range, so this is pace.'
    : `Rolling average of ${needsHr ? 'runs with heart rate' : 'all runs'}.`;
  return (
    <Block id="pace" title={`${label} trend`} finding={`${which} ${words.trend}`} onOpen={onOpen}>
      <TrendLine runs={runs} metric={id} units={units} />
    </Block>
  );
}

function Atlas({ runs, onOpen }) {
  const { units } = useTweaks();
  const present = TYPES.filter((t) => runs.some((r) => r.type === t));
  return (
    <Block id="atlas" title="Run atlas" onOpen={onOpen}
      finding={`${runs.length} ${runs.length === 1 ? 'run' : 'runs'}, ${(runs.length / weeksSpanned(runs)).toFixed(1)} a week. Taller marks are longer runs.`}>
      <RunCalendar runs={runs} units={units} />
      <div className="swatches">{present.map((t) => <span key={t}><i className={`e-${t}`} />{TYPE_META[t].label}</span>)}
        {weeksSpanned(runs) > 26 && <span className={weeksSpanned(runs) > 52 ? undefined : 'phone-only'}>Latest weeks shown</span>}
      </div>
    </Block>
  );
}

const SPLITS = [['1', '1K', 1], ['5', '5K', 5], ['10', '10K', 10], ['21.0975', 'Half', 21.0975], ['42.195', 'Marathon', 42.195]];

// Best splits need per-second streams, which Strava logins don't load. Those
// runners see their best and worst runs by the Focus metric, all-time, like in the
// full panel.
function Records({ onOpen, onOpenRun }) {
  const data = useData();
  const { units } = useTweaks();
  const { isExcluded } = useExclusions();
  const all = data.runs.filter((r) => !isExcluded(r.id));
  const metricId = withHrFallback(useFocusMetric('records'), all);

  if (data.streamsSynced === false) {
    const { value, higherIsBetter, words } = FOCUS_METRICS[metricId];
    const ranked = all.filter((r) => value(r) != null).sort((a, b) => (value(b) - value(a)) * (higherIsBetter ? 1 : -1));
    const best = ranked.slice(0, 3), worst = ranked.slice(3).slice(-3).reverse();
    const list = (label, rows) => rows.length > 0 && (
      <div>
        <h3>{label}</h3>
        {rows.map((r) => (
          <RunButton key={r.id} run={r} onOpenRun={onOpenRun}>
            <span>{fmtDate(r.date, { year: true })}</span><b>{metricId === 'pace' ? fmtFocus('pace', r.pace, units) : fmtFocus('distance', r.distance, units)}</b>
          </RunButton>
        ))}
      </div>
    );
    return (
      <Block id="records" title={words.title} finding={words.finding} onOpen={onOpen}>
        <div className="ranks">{list(words.top, best)}{list(words.bottom, worst)}</div>
      </Block>
    );
  }

  const splits = SPLITS.map(([key, label, km]) => {
    const run = all.reduce((m, r) => (r.bestSplits?.[key] != null && (!m || r.bestSplits[key] < m.bestSplits[key]) ? r : m), null);
    return run && { label, km, run, time: run.bestSplits[key] };
  }).filter(Boolean);
  return (
    <Block id="records" title="Personal records" finding={splits.length ? 'All-time best splits.' : 'No standard distances covered yet.'} onOpen={onOpen}>
      <ol className="splits">
        {splits.map((s) => (
          <li key={s.label}>
            <span>{s.label}</span><b>{clock(s.time)}</b>
            <small>{fmtPaceUnit(s.time / s.km, units)}{paceUnit(units)}, {fmtDate(s.run.date, { year: true }).replace(/ \d+,/, '')}</small>
          </li>
        ))}
      </ol>
    </Block>
  );
}
function clock(min) {
  const s = Math.round(min * 60), h = Math.floor(s / 3600), two = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

function useComparison(keep) {
  const { current, prior } = useComparisonWindow();
  return pickComparison(current.filter(keep), prior.filter(keep));
}
const change = (cmp, f) => mean(cmp.recent.map(f)) - mean(cmp.earlier.map(f));

function Efficiency({ onOpen }) {
  const { units } = useTweaks();
  const cmp = useComparison(keepForEfficiency);
  let finding = 'Heart rate against pace. Up and left is fitter.';
  if (cmp.enough) {
    const bpm = change(cmp, (r) => r.hr), sec = change(cmp, (r) => r.pace) * 60;
    const heart = Math.abs(bpm) > TREND_HR_BPM ? `Heart rate ${bpm < 0 ? 'down' : 'up'} ${Math.abs(bpm).toFixed(1)} bpm` : 'Heart rate level';
    // No pace figure: only runs with heart rate count here, so it would differ
    // a little from the headline one.
    const pace = Math.abs(sec) >= TREND_PACE_SEC_KM
      ? `at a ${sec < 0 ? 'quicker' : 'slower'} pace` : 'at the same pace';
    finding = `${heart}, ${pace}.`;
  }
  return (
    <Block id="efficiency" title="Aerobic efficiency" finding={finding} onOpen={onOpen}>
      <ShiftChart cmp={cmp} by="hr" units={units} />
      <PairLegend cmp={cmp} />
    </Block>
  );
}

function Durability({ onOpen }) {
  const { units } = useTweaks();
  const cmp = useComparison(keepForDurability);
  let finding = 'Distance against pace. Up and right is stronger.';
  if (cmp.enough) {
    const km = change(cmp, (r) => r.distance);
    finding = Math.abs(km) / mean(cmp.earlier.map((r) => r.distance)) >= TREND_DIST_PCT
      ? `Your average run is ${fmtDistance(Math.abs(km), units)} ${distUnit(units)} ${km > 0 ? 'longer' : 'shorter'}.`
      : 'Your average run is about as long as before.';
  }
  return (
    <Block id="durability" title="Aerobic durability" finding={finding} onOpen={onOpen}>
      <ShiftChart cmp={cmp} by="distance" units={units} />
      <PairLegend cmp={cmp} />
    </Block>
  );
}

function Week({ runs, onOpen }) {
  const { units } = useTweaks();
  const weeks = weeksEnding(runs, byDate(runs)[runs.length - 1].date, weeksSpanned(runs));
  const last = weeks[weeks.length - 1], best = weeks.reduce((a, b) => (b.km > a.km ? b : a));
  const day = new Date(best.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const rows = [
    ['Distance', last.km, best.km, (v) => `${fmtDistance(v, units)} ${distUnit(units)}`],
    ['Runs', last.runs.length, best.runs.length, String],
    ['Time', last.min, best.min, fmtDuration],
  ];
  return (
    <Block id="week" title="Latest week" finding={last === best ? 'Your best week in this range.' : `Against your best, the week of ${day}.`} onOpen={onOpen}>
      <div className="bars">
        {rows.map(([label, now, max, fmt]) => (
          <div key={label}>
            <span>{label}</span><b>{fmt(now)}</b><small>{last === best ? '' : `of ${fmt(max)}`}</small>
            <i style={{ '--p': `${Math.min(100, (now / max) * 100)}%` }} />
          </div>
        ))}
      </div>
    </Block>
  );
}

function Season({ onOpen }) {
  const data = useData();
  const { units } = useTweaks();
  const { isExcluded } = useExclusions();
  // Whole history, like the full panel: a year needs all of its runs.
  const all = data.runs.filter((r) => !isExcluded(r.id));
  const year = +byDate(all)[all.length - 1].date.slice(0, 4);
  const now = yearTotal(all, year), before = yearTotal(all, year - 1);
  const gap = now.km - kmByDay(before.steps, now.steps[now.steps.length - 1][0]);
  const finding = !before.km ? `Your running total for ${year}.`
    : now.km > before.km ? `${year} has already passed all of ${year - 1}.`
    : `${fmtDistance(Math.abs(gap), units, 0)} ${distUnit(units)} ${gap >= 0 ? 'ahead of' : 'behind'} the same day in ${year - 1}.`;
  return (
    <Block id="season" title="Season arc" finding={finding} onOpen={onOpen}>
      <SeasonTotals runs={all} units={units} />
    </Block>
  );
}

function Latest({ runs, onOpen, onOpenRun }) {
  const { units } = useTweaks();
  const km = (types) => runs.filter((r) => types.includes(r.type)).reduce((t, r) => t + r.distance, 0);
  const total = km(TYPES);
  return (
    <Block id="runs" title="Latest runs" finding={`${Math.round((km(['tempo', 'intervals', 'race']) / total) * 100)}% of your distance was moderate or harder.`} onOpen={onOpen}>
      <div className="mix" aria-hidden="true">{TYPES.map((t) => km([t]) > 0 && <i key={t} className={`e-${t}`} style={{ flexGrow: km([t]) }} />)}</div>
      {byDate(runs).slice(-5).reverse().map((r) => (
        <RunButton key={r.id} run={r} onOpenRun={onOpenRun}>
          <span>{fmtDate(r.date)}</span><span>{TYPE_META[r.type].label}</span>
          <b>{fmtDistance(r.distance, units)} {distUnit(units)}</b><b>{fmtPaceUnit(r.pace, units)}{paceUnit(units)}</b>
        </RunButton>
      ))}
    </Block>
  );
}
