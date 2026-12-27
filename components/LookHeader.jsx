'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTweaks, useAnalysisRuns, useData, useExclusions, kmToDisplay, distUnit, paceUnit, MI_PER_KM } from '@/lib/shared';
import { LOOKS } from '@/lib/theme';

// Header art for the redesign looks: the summary sentence's numbers set large,
// beside one picture drawn from the athlete's own runs. Renders nothing for
// the older styles. Same signals as the summary, so the two always agree.

const DAY = 86400000;
const time = (r) => new Date(r.date + 'T00:00:00').getTime();
const monthYear = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const path = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');

function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export default function LookHeader({ signals, lead }) {
  const { style, units } = useTweaks();
  const runs = useAnalysisRuns();
  const data = useData();
  const { excluded } = useExclusions();
  const all = useMemo(() => data.runs.filter((r) => !excluded.has(String(r.id))).sort((a, b) => a.date.localeCompare(b.date)), [data.runs, excluded]);
  if (!LOOKS.includes(style) || !runs.length) return null;
  const s = signals;
  const facts = [];
  if (s?.paceMeaningful) facts.push([Math.abs(s.paceSecKm * (units === 'mi' ? 1 / MI_PER_KM : 1)).toFixed(0), `s${paceUnit(units)}`, s.paceSecKm > 0 ? 'faster' : 'slower']);
  if (s?.hrMeaningful) facts.push([Math.abs(s.hrDelta).toFixed(1), 'bpm', s.hrDelta > 0 ? 'lower heart rate' : 'higher heart rate']);
  if (s?.distMeaningful) facts.push([Math.abs(kmToDisplay(s.distDeltaKm, units)).toFixed(1), distUnit(units), s.distDeltaKm > 0 ? 'longer runs' : 'shorter runs']);

  return (
    <div className={`look-head look-${style}`}>
      {style === 'bib' && <Bib runs={runs} units={units} />}
      <div className="look-say">
        {facts.length > 0 && <p>{lead.trim().replace(/,$/, '')}</p>}
        <div className="look-facts">
          {facts.map(([n, unit, word]) => <div key={word}><b>{n}<small>{unit}</small></b><span>{word}</span></div>)}
          {!facts.length && <div><b>{s ? 'Steady' : 'Too early'}</b><span>{s ? 'no clear change in this window' : 'try a longer range'}</span></div>}
        </div>
      </div>
      {style === 'lanes' && <Track runs={all} units={units} />}
      {style === 'terrain' && <Terrain runs={all} />}
    </div>
  );
}

function Bib({ runs, units }) {
  const sorted = [...runs].sort((a, b) => a.date.localeCompare(b.date));
  const max = Math.max(...runs.map((r) => r.distance));
  const total = kmToDisplay(runs.reduce((a, r) => a + r.distance, 0), units);
  return (
    <div className="look-bib">
      <i /><i /><i /><i />
      <div className="look-bib-row"><b>Stride Atlas</b><span>{monthYear(time(sorted[0]))} to {monthYear(time(sorted[sorted.length - 1]))}</span></div>
      <div className="look-bib-no">{Math.floor(total)}</div>
      <div className="look-bib-row"><b>{units === 'mi' ? 'miles' : 'kilometres'} in {runs.length} {runs.length === 1 ? 'run' : 'runs'}</b></div>
      <svg viewBox={`0 0 ${sorted.length} 1`} preserveAspectRatio="none" aria-hidden="true">
        {sorted.map((r, i) => <rect key={r.id} x={i} y={0} width={0.18 + (0.68 * r.distance) / max} height={1} />)}
      </svg>
    </div>
  );
}

// One lane per month, painted length = distance that month.
function Track({ runs, units }) {
  const [ref, w] = useWidth();
  const months = useMemo(() => {
    const last = new Date(runs[runs.length - 1].date + 'T00:00:00');
    return Array.from({ length: 8 }, (_, i) => {
      const d = new Date(last.getFullYear(), last.getMonth() - 7 + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return { key, label: d.toLocaleDateString('en-US', { month: 'short' }), km: runs.filter((r) => r.date.startsWith(key)).reduce((a, r) => a + r.distance, 0) };
    });
  }, [runs]);
  const L = w < 500 ? 18 : 19, H = 8 * L * 2 + 40, max = Math.max(...months.map((m) => m.km)) || 1;
  const lane = (o) => { const R = H / 2 - o, x = w - H / 2 - 2; return { d: `M0 ${o + 2}H${x}A${R} ${R} 0 0 1 ${x} ${H - o + 2}H0`, len: 2 * x + Math.PI * R }; };
  const scale = w ? (lane(7.5 * L).len * 0.97) / max : 0;
  return (
    <div ref={ref} className="look-track">
      {w > 0 && (
        <svg width={w} height={H + 4} role="img" aria-label="Distance per month, last eight months">
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={lane(i * L).d} className="look-chalk" />)}
          {months.map((m, i) => {
            const o = (7 - i + 0.5) * L;
            return (
              <g key={m.key} className={m.km === max ? 'look-best' : undefined}>
                <path d={lane(o).d} className="look-lane" strokeWidth={L - 5} strokeDasharray={`${m.km * scale} 9999`} />
                <text x={12} y={o + 7}>{m.label} {Math.round(kmToDisplay(m.km, units))} {distUnit(units)}</text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

// Five ridges of 100 days each, newest in front. Height = distance per week.
function Terrain({ runs }) {
  const [ref, w] = useWidth();
  const rows = useMemo(() => {
    const last = time(runs[runs.length - 1]), pts = runs.map((r) => [time(r), r.distance]), sig = 4.2;
    const at = (t) => { let s = 0; for (const [rt, km] of pts) { const d = (t - rt) / DAY; if (Math.abs(d) < 14) s += km * Math.exp((-d * d) / (2 * sig * sig)); } return s; };
    return Array.from({ length: 5 }, (_, k) => Array.from({ length: 141 }, (_, i) => at(last - (5 - k) * 100 * DAY + (i / 140) * 100 * DAY)));
  }, [runs]);
  const H = 520, max = Math.max(...rows.flat()) || 1;
  return (
    <div ref={ref} className="look-land" aria-hidden="true">
      {w > 0 && (
        <svg width={w} height={H}>
          <circle cx={w * (w < 900 ? 0.8 : 0.6)} cy={H * (w < 900 ? 0.5 : 0.36)} r={Math.min(110, w * 0.15)} className="look-sun" />
          {rows.map((v, k) => <path key={k} className={`look-r${k}`} d={`${path(v.map((q, i) => [(i / 140) * w, H * (0.6 + k * 0.095) - (q / max) * H * 0.24]))}L${w} ${H}L0 ${H}Z`} />)}
        </svg>
      )}
    </div>
  );
}
