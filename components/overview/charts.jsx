'use client';

import { useEffect, useRef, useState } from 'react';
import { fmtPaceUnit, paceUnit, fmtDistance, distUnit, fmtDate, kmToDisplay, mean, hasValidHr } from '@/lib/shared';
import { TYPE_META } from '@/lib/ingest-runtime';
import { byDate, toTime, weeksEnding, weeksSpanned, rollingMean, yearTotal } from '@/lib/overview';
import { FOCUS_METRICS, fmtFocus } from '@/lib/focus';

// The simple charts on the dashboard's first screen and on the landing page.
// Each one says a single thing; the full panels hold the detail. All take
// plain props (no contexts) so the landing page can use them too. Colors come
// from CSS (app/bib.css, "Simple charts").

const PHONE = 560;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthYear = (t) => { const d = new Date(t); return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const scale = (a, b, c, d) => (v) => (b === a ? (c + d) / 2 : c + ((v - a) / (b - a)) * (d - c));
const line = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');

function runTip(r, units) {
  const hr = hasValidHr(r) ? `, ${Math.round(r.hr)} bpm` : '';
  return `${fmtDate(r.date, { year: true })}. ${TYPE_META[r.type].label}, ${fmtDistance(r.distance, units)} ${distUnit(units)} at ${fmtPaceUnit(r.pace, units)}${paceUnit(units)}${hr}`;
}

// Draws at the real pixel size of its box, so text never scales. Any mark with
// `data-tip` shows that text under a mouse pointer; a tap goes to the panel.
function Chart({ label, height, className = '', children }) {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  const [tip, setTip] = useState(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const onMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const text = e.target.getAttribute('data-tip');
    setTip(text ? { text, x: e.clientX, y: e.clientY } : null);
  };
  return (
    <div ref={ref} className={`chart ${className}`} style={{ height }} onPointerMove={onMove} onPointerLeave={() => setTip(null)}>
      {w > 0 && <svg width={w} height={height} role="img" aria-label={label}>{children(w, height)}</svg>}
      {tip && <div className="chart-tip" style={{ left: Math.max(120, Math.min(window.innerWidth - 120, tip.x)), top: tip.y }}>{tip.text}</div>}
    </div>
  );
}

// Every run as a bar, oldest first; a wider bar is a longer run.
export function Barcode({ runs }) {
  const sorted = byDate(runs);
  const max = Math.max(...sorted.map((r) => r.distance));
  return (
    <svg className="barcode" viewBox={`0 0 ${sorted.length} 1`} preserveAspectRatio="none" aria-hidden="true">
      {sorted.map((r, i) => <rect key={r.id} x={i} width={0.18 + (0.68 * r.distance) / max} height={1} />)}
    </svg>
  );
}

// Up is always better: pace is drawn with the fastest on top.
export function TrendLine({ runs, metric = 'pace', units, height = 220 }) {
  const { label: name, value, higherIsBetter } = FOCUS_METRICS[metric];
  const { size, points } = rollingMean(runs, value);
  const fmt = (v) => fmtFocus(metric, v, units);
  if (points.length < 2) return <p className="chart-empty">Two runs or more in this range draw the line.</p>;
  const first = points[0], last = points[points.length - 1];
  const vals = points.map((p) => p.v), lo = Math.min(...vals), hi = Math.max(...vals);
  return (
    <Chart label={`Rolling ${name.toLowerCase()}, from ${fmt(first.v)} to ${fmt(last.v)}`} height={height}>
      {(w, h) => {
        const x = scale(first.t, last.t, 0, w - 8), y = scale(higherIsBetter ? hi : lo, higherIsBetter ? lo : hi, 32, h - 40);
        const pts = points.map((p) => [x(p.t), y(p.v)]), end = pts[pts.length - 1];
        // Lift the end label clear of any peak in the last stretch of line.
        const labelY = Math.max(14, Math.min(...pts.filter((p) => p[0] > w - 84).map((p) => p[1])) - 12);
        return (
          <>
            <line x1={0} x2={w} y1={h - 22} y2={h - 22} className="c-grid" />
            <path d={`${line(pts)}L${end[0]} ${h - 22}L0 ${h - 22}Z`} className="c-wash" />
            <path d={line(pts)} className="c-line" />
            <circle cx={end[0]} cy={end[1]} r={6} className="c-end" />
            <text x={w} y={labelY} textAnchor="end" className="c-strong">{fmt(last.v)}</text>
            <text x={0} y={h - 5}>{monthYear(first.t)}, {fmt(first.v)}</text>
            <text x={w} y={h - 5} textAnchor="end">{monthYear(last.t)}</text>
            {points.map((p, i) => (
              <circle key={p.run.id} cx={pts[i][0]} cy={pts[i][1]} r={9} className="c-hit"
                data-tip={`${fmtDate(p.run.date, { year: true })}. Average of ${size === 1 ? 'this run' : `the last ${size} runs`}: ${fmt(p.v)}`} />
            ))}
          </>
        );
      }}
    </Chart>
  );
}

// Earlier runs against recent ones, with an arrow between the two averages.
// `by` is 'hr' or 'distance'; `cmp` comes from pickComparison.
export function ShiftChart({ cmp, by, units, height = 220 }) {
  if (!cmp.enough) return <p className="chart-empty">Not enough runs in this range to compare yet.</p>;
  const isHr = by === 'hr';
  const f = (r) => (isHr ? r.hr : r.distance);
  const all = [...cmp.earlier, ...cmp.recent];
  const xs = all.map(f), ys = all.map((r) => r.pace).sort((a, b) => a - b);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  // The slowest 2% sit on the bottom edge instead of squashing everyone else.
  const top = ys[0], bottom = ys[Math.floor((ys.length - 1) * 0.98)];
  const end = (v) => (isHr ? Math.round(v) : Math.round(kmToDisplay(v, units)));
  return (
    <Chart label={isHr ? 'Heart rate against pace, earlier and recent runs' : 'Distance against pace, earlier and recent runs'} height={height}>
      {(w, h) => {
        const x = scale(x0, x1, 40, w - 10), yy = scale(top, bottom, 24, h - 40), y = (v) => Math.min(h - 34, yy(v));
        const at = (set) => [x(mean(set.map(f))), y(mean(set.map((r) => r.pace)))];
        const A = at(cmp.earlier), B = at(cmp.recent), angle = Math.atan2(B[1] - A[1], B[0] - A[0]);
        const arrow = `M${A[0]} ${A[1]}` + [2.6, -2.6].map((d) => `L${B[0]} ${B[1]}L${B[0] + 13 * Math.cos(angle + d)} ${B[1] + 13 * Math.sin(angle + d)}`).join('');
        return (
          <>
            <line x1={34} x2={w} y1={h - 24} y2={h - 24} className="c-grid" />
            <text x={0} y={10}>{fmtPaceUnit(top, units)}{paceUnit(units)}</text>
            <text x={0} y={h - 30}>{fmtPaceUnit(bottom, units)}</text>
            <text x={40} y={h - 6}>{end(x0)}</text>
            <text x={w} y={h - 6} textAnchor="end">{end(x1)} {isHr ? 'bpm' : distUnit(units)}</text>
            {[['c-was', cmp.earlier], ['c-now', cmp.recent]].map(([cls, set]) => set.map((r) => (
              <circle key={cls + r.id} cx={x(f(r))} cy={y(r.pace)} r={4.5} className={cls} data-tip={runTip(r, units)} />
            )))}
            <path d={arrow} className="c-arrow-bg" />
            <path d={arrow} className="c-arrow" />
            <circle cx={A[0]} cy={A[1]} r={5} className="c-arrow-dot" />
          </>
        );
      }}
    </Chart>
  );
}

// Share of duels won per period. `periods` are the solid ones only.
export function DuelLine({ periods, height = 150 }) {
  const first = periods[0], last = periods[periods.length - 1];
  return (
    <Chart label="Share of duels won, period by period" height={height}>
      {(w, h) => {
        const x = scale(first.key, last.key, 6, w - 8), y = scale(0, 1, h - 26, 8);
        return (
          <>
            <line x1={0} x2={w} y1={y(0.5)} y2={y(0.5)} className="c-grid" />
            <text x={0} y={y(0.5) - 7}>your average</text>
            <path d={line(periods.map((p) => [x(p.key), y(p.score)]))} className="c-line" />
            {periods.map((p) => (
              <circle key={p.key} cx={x(p.key)} cy={y(p.score)} r={p === last ? 7 : 4} className={p === last ? 'c-end' : 'c-point'}
                data-tip={`${p.long}: won ${Math.round(p.score * 100)}% of its duels`} />
            ))}
            <text x={0} y={h - 5}>{first.long}</text>
            <text x={w} y={h - 5} textAnchor="end">{last.long}</text>
          </>
        );
      }}
    </Chart>
  );
}

// Running total by day of year, the latest year against the one before.
export function SeasonTotals({ runs, units, height = 220 }) {
  const lastRun = byDate(runs)[runs.length - 1];
  const year = +lastRun.date.slice(0, 4);
  const now = yearTotal(runs, year), before = yearTotal(runs, year - 1);
  const km = (v) => `${Math.round(kmToDisplay(v, units))} ${distUnit(units)}`;
  return (
    <Chart label={`${year}: ${km(now.km)}. ${year - 1}: ${km(before.km)}`} height={height}>
      {(w, h) => {
        const x = scale(0, 365, 0, w - 4), y = scale(0, Math.max(now.km, before.km), h - 24, 24);
        const cur = now.steps.map(([d, v]) => [x(d), y(v)]), end = cur[cur.length - 1], left = end[0] > 130;
        return (
          <>
            <line x1={0} x2={w} y1={h - 23} y2={h - 23} className="c-grid" />
            {before.km > 0 && <path d={line([...before.steps, [365, before.km]].map(([d, v]) => [x(d), y(v)]))} className="c-line c-quiet" />}
            <path d={`${line(cur)}L${end[0]} ${h - 24}L0 ${h - 24}Z`} className="c-wash" />
            <path d={line(cur)} className="c-line" />
            <circle cx={end[0]} cy={end[1]} r={6} className="c-end" />
            <text x={end[0] + (left ? -12 : 12)} y={end[1] + 4} textAnchor={left ? 'end' : 'start'} className="c-strong">{year}: {km(now.km)}</text>
            {before.km > 0 && <text x={w} y={h - 34} textAnchor="end" className="c-halo">{year - 1}: {km(before.km)}</text>}
            {['Jan', 'Apr', 'Jul', 'Oct'].map((m, i) => <text key={m} x={x(i * 91.25)} y={h - 5}>{m}</text>)}
          </>
        );
      }}
    </Chart>
  );
}

// A column per week, a row per weekday. Taller = longer, darker = harder.
export function RunCalendar({ runs, units, height = 190 }) {
  const lastIso = byDate(runs)[runs.length - 1].date;
  const max = Math.max(...runs.map((r) => r.distance));
  const span = weeksSpanned(runs);
  return (
    <Chart label={`Calendar of ${runs.length} runs`} height={height}>
      {(w, h) => {
        const cols = Math.max(12, Math.min(w < PHONE ? 26 : 52, span)), left = 34;
        const cw = (w - left) / cols, rh = (h - 22) / 7;
        let month = -1, labelX = -99;
        return (
          <>
            {[['Mon', 0], ['Wed', 2], ['Fri', 4], ['Sun', 6]].map(([d, i]) => <text key={d} x={0} y={rh * (i + 0.5) + 4}>{d}</text>)}
            {weeksEnding(runs, lastIso, cols).map((week, i) => {
              const x = left + i * cw, m = new Date(week.t).getMonth();
              const label = m !== month && x - labelX > 34 && x < w - 24;
              month = m;
              if (label) labelX = x;
              return (
                <g key={week.t}>
                  {label && <text x={x} y={h - 4}>{MONTHS[m]}</text>}
                  {Array.from({ length: 7 }, (_, d) => <rect key={d} x={x + 1} y={rh * d + 1} width={cw - 2} height={rh - 2} className="c-void" />)}
                  {week.runs.map((r) => {
                    const d = (new Date(toTime(r.date)).getDay() + 6) % 7, bar = (rh - 2) * Math.max(0.2, r.distance / max);
                    return <rect key={r.id} x={x + 1} y={rh * (d + 1) - 1 - bar} width={cw - 2} height={bar} className={`e-${r.type}`} data-tip={runTip(r, units)} />;
                  })}
                </g>
              );
            })}
          </>
        );
      }}
    </Chart>
  );
}
