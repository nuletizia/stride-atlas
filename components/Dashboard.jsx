'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DataProvider, TooltipProvider, LinkProvider, TweakProvider, HrMaxProvider, ExclusionProvider,
  useTweaks, useAnalysisRuns, useComparisonWindow, useLink, useTooltip,
} from '@/lib/shared';
import { computeStrideSignals, comparisonLead, classifyTraining, trendFacts } from '@/lib/signals';
import { SiteHeader, SiteFooter, StravaButton } from './SiteChrome';
import Overview from './overview/Overview';
import Bib from './overview/Bib';
import Facts from './overview/Facts';
import SettingsPanel from './SettingsPanel';
import TimeRangeControl from './TimeRangeControl';
import TouchDismissHandler from './TouchDismissHandler';
import PanelErrorBoundary from './PanelErrorBoundary';
import Showdown from './Showdown';
import RunAtlas from './RunAtlas';
import PaceRibbon from './PaceRibbon';
import AerobicEfficiency from './AerobicEfficiency';
import DistancePaceCurve from './DistancePaceCurve';
import RunCards from './RunCards';
import PersonalRecords from './PersonalRecords';
import FitnessDuel from './FitnessDuel';
import WeekComparator from './WeekComparator';
import SeasonArc from './SeasonArc';

// The full panel behind each block of the first screen. The open one lives in
// the URL hash (#pace), so the browser's Back button returns to the overview.
const VIEWS = {
  duel: ['Fitness duel', FitnessDuel],
  pace: ['Pace trend', PaceRibbon],
  atlas: ['Run atlas', RunAtlas],
  records: ['Personal records', PersonalRecords],
  efficiency: ['Aerobic efficiency', AerobicEfficiency],
  durability: ['Aerobic durability', DistancePaceCurve],
  week: ['Week comparison', WeekComparator],
  season: ['Season arc', SeasonArc],
  runs: ['Your runs', RunCards],
};
const readView = () => {
  const id = window.location.hash.slice(1);
  return Object.hasOwn(VIEWS, id) ? id : null;
};

function useView() {
  const [view, setView] = useState(null);
  const homeScroll = useRef(0);
  // Panels opened since the overview, and whether the overview is under them
  // in the browser history (it isn't after arriving on a link to a panel).
  const trail = useRef([]);
  const rooted = useRef(true);
  const shown = useRef(null);

  useEffect(() => {
    if (readView()) rooted.current = false;
    const sync = () => {
      const id = readView();
      if (!id) { trail.current = []; rooted.current = true; }
      else {
        const at = trail.current.indexOf(id);
        trail.current = at >= 0 ? trail.current.slice(0, at + 1) : [...trail.current, id];
      }
      setView(id);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const open = useCallback((id) => {
    if (readView() === id) return;
    if (!readView()) homeScroll.current = window.scrollY;
    window.location.hash = id;
  }, []);
  const back = useCallback(() => {
    if (rooted.current || trail.current.length > 1) { window.history.back(); return; }
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    trail.current = [];
    rooted.current = true;
    setView(null);
  }, []);

  useEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    window.scrollTo({ top: view ? 0 : homeScroll.current, behavior: 'instant' });
  }, [view]);
  return { view, open, back };
}

const RANGES = [['3m', '3M'], ['6m', '6M'], ['1y', '1Y'], ['all', 'All']];

// The first screen's only control. A range picked elsewhere (1 month, custom
// dates) shows up as a fifth pill, so the active one is always visible.
function RangePills() {
  const { timeRange, setTimeRange, setOpen } = useTweaks();
  const extra = { '1m': '1M', custom: 'Custom' }[timeRange];
  return (
    <div className="ranges" role="group" aria-label="Time range">
      {extra && <button type="button" aria-pressed="true" onClick={() => setOpen(true)}>{extra}</button>}
      {RANGES.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={timeRange === id} onClick={() => setTimeRange(id)}>{label}</button>
      ))}
    </div>
  );
}

function SettingsButton() {
  const { setOpen } = useTweaks();
  return <button type="button" className="plain-btn" onClick={() => setOpen(true)}>Settings</button>;
}

function Score({ name }) {
  const { units } = useTweaks();
  const runs = useAnalysisRuns();
  const { prior, rangeName } = useComparisonWindow();
  if (!runs.length) return null;
  const signals = computeStrideSignals(runs, prior);
  const facts = trendFacts(signals, units);
  const pattern = classifyTraining(signals);
  return (
    <section className="score">
      <Bib name={name} runs={runs} units={units} />
      <div className="say">
        {signals && <p>{comparisonLead(signals, rangeName)}</p>}
        <Facts facts={facts} enough={!!signals} />
        {pattern && <p className="pattern">Looks like <b>{pattern.name}</b>: {pattern.gloss}.</p>}
      </div>
    </section>
  );
}

function DashboardBody({ mode, thin, athleteName, athleteId, runCount }) {
  const { view, open, back } = useView();
  const { hide } = useTooltip();
  const { focusRequest, setFocusRequest, setHovered, setLatestRunId } = useLink();
  const filteredRuns = useAnalysisRuns();

  // Default ring target for cross-panel highlighting: the most recent run in
  // the window. RunCards overrides it with the card the user opened.
  const latestRunId = useMemo(
    () => filteredRuns.reduce((best, r) => (!best || r.date > best.date ? r : best), null)?.id ?? null,
    [filteredRuns],
  );
  useEffect(() => { setLatestRunId(latestRunId); }, [latestRunId, setLatestRunId]);

  // Any panel can ask for a run's card. RunCards picks the request up once it
  // is on screen.
  useEffect(() => { if (focusRequest) open('runs'); }, [focusRequest, open]);
  useEffect(() => { hide(); setHovered(null); }, [view, hide, setHovered]);

  // On a phone the full calendar scrolls sideways: start at the newest weeks.
  useEffect(() => {
    if (view === 'atlas') document.querySelectorAll('.detail .mobile-scroll-fade').forEach((el) => { el.scrollLeft = el.scrollWidth; });
  }, [view]);

  const [title, Panel] = view ? VIEWS[view] : [];
  return (
    <div className="dash">
      {mode === 'demo' && !view && (
        <div className="strip"><span>You&rsquo;re looking at sample data. Connect Strava to see your own runs.</span><StravaButton /></div>
      )}
      {thin && !view && (
        <div className="strip"><span>You have {runCount} {runCount === 1 ? 'run' : 'runs'} so far. Trends get reliable from about 20.</span></div>
      )}
      {view ? (
        <>
          <div className="detail-head">
            <button type="button" className="plain-btn" onClick={back}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 2.5 5 8l5.5 5.5" /></svg>Back
            </button>
            <h1>{title}</h1>
            <SettingsButton />
          </div>
          <main className="app detail">
            <div className="detail-range"><TimeRangeControl /></div>
            <PanelErrorBoundary name={title}><Panel /></PanelErrorBoundary>
          </main>
        </>
      ) : (
        <>
          <div className="dash-top">
            <SiteHeader><RangePills /><SettingsButton /></SiteHeader>
            <Score name={mode === 'demo' ? 'Demo runner' : athleteName || 'Runner'} />
          </div>
          <main><h1 className="sr-only">Your running progress</h1><Overview onOpen={open} onOpenRun={setFocusRequest} /></main>
        </>
      )}
      <SiteFooter />
      <SettingsPanel mode={mode} athleteName={athleteName} athleteId={athleteId} />
      <PanelErrorBoundary name="Showdown"><Showdown /></PanelErrorBoundary>
    </div>
  );
}

// Below this many runs the trends are mostly noise, so we say so.
const THIN_THRESHOLD = 10;

export default function Dashboard({ data, mode = 'demo', athleteName = null, athleteId = null }) {
  const runCount = data?.runs?.length ?? 0;
  return (
    <HrMaxProvider baseHrMax={data?.hrMax ?? 190}>
      <DataProvider data={data}>
        <TweakProvider>
          <ExclusionProvider>
            <TooltipProvider>
              <LinkProvider>
                <TouchDismissHandler />
                <DashboardBody
                  mode={mode}
                  thin={mode === 'user' && runCount < THIN_THRESHOLD}
                  athleteName={athleteName}
                  athleteId={athleteId}
                  runCount={runCount}
                />
              </LinkProvider>
            </TooltipProvider>
          </ExclusionProvider>
        </TweakProvider>
      </DataProvider>
    </HrMaxProvider>
  );
}
