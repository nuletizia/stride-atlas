'use client';

import { useMemo, useState } from 'react';
import { useTweaks, useData, useFilteredRuns } from '@/lib/shared';
import DateRangePicker from './DateRangePicker';

// The time range as pills, plus "Custom" with its date picker. The dashboard's
// first screen, the open panels and Settings all use it. Dates outside the
// athlete's history can't be picked.
export default function TimeRangeControl({ className = 'range-control' }) {
  const { timeRange, setTimeRange, customRange, setCustomRange } = useTweaks();
  const data = useData();
  const inRange = useFilteredRuns();
  // Only a tap on Custom opens the calendar, not a saved custom range.
  const [justPicked, setJustPicked] = useState(false);

  const bounds = useMemo(() => {
    if (!data || !data.runs || !data.runs.length) {
      const today = new Date().toISOString().slice(0, 10);
      return { min: today, max: today };
    }
    let min = data.runs[0].date, max = data.runs[0].date;
    for (const r of data.runs) {
      if (r.date < min) min = r.date;
      if (r.date > max) max = r.date;
    }
    return { min, max };
  }, [data]);

  const activeRange = {
    from: customRange?.from || bounds.min,
    to: customRange?.to || bounds.max,
  };

  const selectPreset = (id) => {
    if (id === 'custom' && !customRange) {
      // Start from the window on screen, so nothing jumps.
      const dates = inRange.map((r) => r.date).sort();
      setCustomRange({ from: dates[0] ?? bounds.min, to: dates[dates.length - 1] ?? bounds.max });
    }
    setJustPicked(id === 'custom');
    setTimeRange(id);
  };

  const handleRangeChange = (next) => {
    setCustomRange(next);
    if (timeRange !== 'custom') setTimeRange('custom');
  };

  return (
    <div className={className}>
      <div className="ranges" role="group" aria-label="Time range">
        {['1m', '3m', '6m', '1y', 'all', 'custom'].map((r) => (
          <button key={r} type="button" aria-pressed={timeRange === r} onClick={() => selectPreset(r)}>
            {{ custom: 'Custom', all: 'All' }[r] || r.toUpperCase()}
          </button>
        ))}
      </div>
      {timeRange === 'custom' && (
        <DateRangePicker bounds={bounds} value={activeRange} onChange={handleRangeChange} startOpen={justPicked} />
      )}
    </div>
  );
}
