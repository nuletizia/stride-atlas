// The Focus setting: which metric the trend, Fitness Duel and strongest runs
// show first. "auto" gives each block the metric that suits it: stamina in the
// trend would mostly repeat the duel, or move because runs got longer.
// Heart rate is not offered: on its own the lowest values are slow jogs, and
// efficiency is the fair version of the same goal.

import { useEffect, useState } from 'react';
import {
  useTweaks, hasValidHr,
  fmtPaceUnit, paceUnit, fmtDistance, distUnit,
} from './shared';
import { SHOWDOWN_METRICS } from './showdown';

const AUTO = { trend: 'pace', duel: 'stamina', records: 'stamina' };

export const FOCUS_OPTIONS = [
  { id: 'auto', label: 'Automatic', about: 'Pace for the trend, stamina for the duel and your strongest runs.' },
  { id: 'pace', label: 'Pace', about: 'How fast you run.' },
  { id: 'distance', label: 'Distance', about: 'How far you run.' },
  { id: 'efficiency', label: 'Efficiency', needsHr: true, about: 'Speed for your heart rate. Pick it if you want the same pace to feel easier.' },
  { id: 'stamina', label: 'Stamina', needsHr: true, about: 'Efficiency, with a bonus for longer runs.' },
];

// How the first screen words each metric. `top` / `bottom` are the two ends of
// the strongest runs block.
const WORDS = {
  pace: { trend: 'Higher is faster.', title: 'Fastest runs', top: 'Fastest', bottom: 'Slowest', finding: 'Your best average paces.' },
  distance: { trend: 'Higher is longer.', title: 'Longest runs', top: 'Longest', bottom: 'Shortest', finding: 'Your runs ranked by distance.' },
  efficiency: { trend: 'Higher is more efficient.', title: 'Most efficient runs', top: 'Most', bottom: 'Least', finding: 'Speed for your heart rate.' },
  stamina: { trend: 'Higher is more stamina.', title: 'Strongest runs', top: 'Strongest', bottom: 'Weakest', finding: 'Speed for your heart rate, with a bonus for distance.' },
};

export const FOCUS_METRICS = Object.fromEntries(
  SHOWDOWN_METRICS.filter((m) => WORDS[m.id]).map((m) => [m.id, { ...m, words: WORDS[m.id] }]),
);

export function fmtFocus(id, v, units) {
  if (id === 'pace') return `${fmtPaceUnit(v, units)}${paceUnit(units)}`;
  if (id === 'distance') return `${fmtDistance(v, units)} ${distUnit(units)}`;
  return v.toFixed(2);
}

const needsHr = (id) => SHOWDOWN_METRICS.some((m) => m.id === id && m.needsHr);

// One run with heart rate can't make a trend, a duel or a ranking.
export const enoughHr = (runs) => runs.filter(hasValidHr).length >= 2;

// `id`, or pace when it needs heart rate and these runs have none.
export const withHrFallback = (id, runs) => (needsHr(id) && !enoughHr(runs) ? 'pace' : id);

// The metric a block ('trend' | 'duel' | 'records') starts from.
export function useFocusMetric(block) {
  const { focus } = useTweaks();
  return FOCUS_METRICS[focus] ? focus : AUTO[block];
}

// Same, for a full panel with its own picker. A pick there only lasts while
// the panel is open; changing Focus in Settings replaces it.
export function usePanelMetric(block) {
  const { focus } = useTweaks();
  const start = useFocusMetric(block);
  const [picked, setPicked] = useState(null);
  useEffect(() => { setPicked(null); }, [focus]);
  return [picked ?? start, setPicked];
}
