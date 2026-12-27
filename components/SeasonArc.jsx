'use client';

import { useMemo } from 'react';
import { useChartWidth } from '@/lib/useChartWidth';
import {
  useData, useTweaks, useExclusions,
  fmtDistance, kmToDisplay, distUnit,
  Highlight, HlNum,
} from '@/lib/shared';

export default function SeasonArc() {
  const data = useData();
  const { units } = useTweaks();
  const { excluded } = useExclusions();
  const all = useMemo(
    () => (excluded.size ? data.runs.filter((r) => !excluded.has(String(r.id))) : data.runs),
    [data.runs, excluded],
  );

  const years = useMemo(() => {
    const o = {};
    all.forEach((r) => {
      const date = new Date(r.date + 'T00:00:00');
      const y = date.getFullYear();
      const start = new Date(y, 0, 1);
      const woy = Math.floor(((date - start) / 86400000 + start.getDay()) / 7);
      if (!o[y]) o[y] = {};
      if (!o[y][woy]) o[y][woy] = { distance: 0, runs: 0 };
      o[y][woy].distance += r.distance;
      o[y][woy].runs += 1;
    });
    return o;
  }, [all]);

  const yearList = Object.keys(years).sort();
  const [boxRef, W] = useChartWidth();
  const H = Math.round(Math.min(340, Math.max(220, W * 0.3)));
  const LEFT = 0;
  const RIGHT = 4;
  const PLOT_W = W - LEFT - RIGHT;
  const PLOT_H = H - 30;

  const maxDist = useMemo(() => {
    let m = 0;
    Object.values(years).forEach((y) => {
      Object.values(y).forEach((w) => { if (w.distance > m) m = w.distance; });
    });
    return m || 1;
  }, [years]);

  function makePath(y) {
    const dataY = years[y];
    const pts = [];
    // The latest year stops at its last run instead of dropping to zero.
    const end = y === yearList[yearList.length - 1] ? Math.max(...Object.keys(dataY).map(Number)) : 52;
    for (let w = 0; w <= end; w++) {
      const x = LEFT + (w / 52) * PLOT_W;
      const d = dataY[w]?.distance || 0;
      const yv = PLOT_H - (d / maxDist) * PLOT_H + 10;
      pts.push({ x, y: yv });
    }
    const path = pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
    const area = path + ` L ${pts[pts.length - 1].x} ${PLOT_H + 10} L ${pts[0].x} ${PLOT_H + 10} Z`;
    return { path, area };
  }

  const colorOf = (y) => (y === yearList[yearList.length - 1] ? 'var(--ink)' : 'var(--quiet)');

  const totals = yearList.map((y) => ({
    year: y,
    distance: Object.values(years[y]).reduce((a, w) => a + w.distance, 0),
    runs: Object.values(years[y]).reduce((a, w) => a + w.runs, 0),
  }));

  if (!yearList.length) return null;

  return (
    <div className="panel" style={{ padding: '20px 22px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14, gap: 24, flexWrap: 'wrap' }}>
        <div>
          <div className="stat-label panel-title" style={{ marginBottom: 4 }}>Season Arc · Year over Year</div>
          <div style={{ fontSize: 16, color: 'var(--inkSoft)', maxWidth: 420 }}>
            Weekly distance, each season stacked. Your future self is the one climbing higher.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 18 }}>
          {totals.map((t) => (
            <div key={t.year} className="stat" style={{ alignItems: 'flex-start' }}>
              <div className="stat-label">{t.year}</div>
              <div className="stat-value" style={{ fontSize: 20 }}>{fmtDistance(t.distance, units, 0)}<span className="unit">{distUnit(units)}</span></div>
              <div className="mono muted" style={{ fontSize: 13 }}>{t.runs} runs</div>
            </div>
          ))}
        </div>
      </div>

      <div ref={boxRef}>
      <svg viewBox={`0 0 ${W} ${H + 20}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, i) => {
          const x = LEFT + (i / 12) * PLOT_W;
          return (
            <g key={m}>
              <line x1={x} x2={x} y1={10} y2={PLOT_H + 10} stroke="var(--ruleSoft)" />
              {(W > 560 || i % 3 === 0) && <text x={x + 3} y={H + 12} style={{ fontFamily: 'var(--mono)', fontSize: 13, fill: 'var(--inkMuted)' }}>
                {m}
              </text>}
            </g>
          );
        })}

        {yearList.map((y) => {
          const { path, area } = makePath(y);
          const col = colorOf(y);
          const isLatest = y === yearList[yearList.length - 1];
          return (
            <g key={y}>
              <path d={area} fill={col} opacity={isLatest ? 0.1 : 0.08} />
              <path d={path} fill="none" stroke={col} strokeWidth={isLatest ? 2.5 : 1.8} strokeLinejoin="round" />
            </g>
          );
        })}
      </svg>
      </div>

      {(() => {
        if (totals.length < 2) {
          return <Highlight tone="muted">First season logged. Next year we&rsquo;ll start comparing your arc.</Highlight>;
        }
        const latest = totals[totals.length - 1];
        const prev = totals[totals.length - 2];
        const latestYear = Number(latest.year);
        const currentCalYear = new Date().getFullYear();
        const isInProgress = latestYear === currentCalYear;

        let projected = latest.distance;
        let inProgress = false;
        if (isInProgress) {
          const today = new Date();
          const start = new Date(latestYear, 0, 1);
          const dayOfYear = Math.floor((today - start) / 86400000) + 1;
          const isLeap = (latestYear % 4 === 0 && latestYear % 100 !== 0) || latestYear % 400 === 0;
          const daysInYear = isLeap ? 366 : 365;
          const fraction = Math.min(1, dayOfYear / daysInYear);
          if (fraction > 0 && fraction < 0.97) {
            projected = latest.distance / fraction;
            inProgress = true;
          }
        }

        if (prev.distance <= 0) {
          return <Highlight tone="muted">No distance logged in {prev.year}. Next year we&rsquo;ll have a year-on-year read.</Highlight>;
        }
        const deltaPct = ((projected - prev.distance) / prev.distance) * 100;
        const verb = inProgress ? 'is on pace for' : 'totalled';
        const u = distUnit(units);
        const projLabel = `${Math.round(kmToDisplay(projected, units)).toLocaleString()} ${u}`;
        const prevLabel = `${Math.round(kmToDisplay(prev.distance, units)).toLocaleString()} ${u}`;

        if (deltaPct > 3) {
          return (
            <Highlight>
              <HlNum>{latest.year}</HlNum> {verb} <HlNum>{projLabel}</HlNum>, that&rsquo;s{' '}
              <HlNum>+{deltaPct.toFixed(0)}%</HlNum> vs. {prev.year} (<HlNum>{prevLabel}</HlNum>). Your arc keeps climbing.
            </Highlight>
          );
        }
        if (deltaPct < -3) {
          return (
            <Highlight tone="muted">
              <HlNum>{latest.year}</HlNum> is currently tracking <HlNum>−{Math.abs(deltaPct).toFixed(0)}%</HlNum> vs. {prev.year} (<HlNum>{prevLabel}</HlNum>). A lighter stretch, or room to push.
            </Highlight>
          );
        }
        return (
          <Highlight>
            <HlNum>{latest.year}</HlNum> is tracking almost exactly with {prev.year} (<HlNum>~{prevLabel}</HlNum> pace). Steady base.
          </Highlight>
        );
      })()}
    </div>
  );
}
