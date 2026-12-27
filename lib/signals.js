// The headline trend: how the selected window differs from the one before it.
// Same comparison, filters and thresholds as the Aerobic Efficiency and Aerobic
// Durability panels, so the numbers never contradict each other.

import {
  pickComparison, keepForDurability, keepForEfficiency, mean,
  TREND_HR_BPM, TREND_PACE_SEC_KM, TREND_DIST_PCT,
  kmToDisplay, distUnit, paceUnit, MI_PER_KM,
} from './shared';

// Returns null when neither comparison has enough runs.
export function computeStrideSignals(current, prior) {
  const dist = pickComparison(current.filter(keepForDurability), prior.filter(keepForDurability));
  const hr = pickComparison(current.filter(keepForEfficiency), prior.filter(keepForEfficiency));
  if (!dist.enough && !hr.enough) return null;

  let paceSecKm = 0, distDeltaKm = 0, distPct = 0;
  if (dist.enough) {
    const earlyDist = mean(dist.earlier.map((r) => r.distance));
    distDeltaKm = mean(dist.recent.map((r) => r.distance)) - earlyDist;
    distPct = earlyDist > 0 ? Math.abs(distDeltaKm / earlyDist) : 0;
    // + = faster
    paceSecKm = (mean(dist.earlier.map((r) => r.pace)) - mean(dist.recent.map((r) => r.pace))) * 60;
  }
  const hrPresent = hr.enough;
  // + = lower HR now
  const hrDelta = hrPresent
    ? mean(hr.earlier.map((r) => r.hr)) - mean(hr.recent.map((r) => r.hr))
    : 0;

  return {
    paceSecKm, distDeltaKm, hrDelta, hrPresent,
    // Which sets were compared, for the lead clause. When the two sets
    // disagree (one fell back to halves) the lead stays generic.
    mode: !hrPresent || !dist.enough || hr.mode === dist.mode ? (dist.enough ? dist.mode : hr.mode) : 'mixed',
    paceMeaningful: dist.enough && Math.abs(paceSecKm) >= TREND_PACE_SEC_KM,
    hrMeaningful: hrPresent && Math.abs(hrDelta) > TREND_HR_BPM,
    distMeaningful: dist.enough && distPct >= TREND_DIST_PCT,
  };
}

export function comparisonLead(s, rangeName) {
  if (s.mode === 'prior' && rangeName) return `Compared with the previous ${rangeName}`;
  if (s.mode === 'halves') return rangeName ? 'Second half of this window against the first' : 'Second half of your history against the first';
  return 'Compared with your earlier runs';
}

// The meaningful changes as [number, unit, word, metric], for the big figures.
export function trendFacts(s, units) {
  const facts = [];
  if (s?.paceMeaningful) facts.push([Math.abs(s.paceSecKm * (units === 'mi' ? 1 / MI_PER_KM : 1)).toFixed(0), `s${paceUnit(units)}`, s.paceSecKm > 0 ? 'faster' : 'slower', 'pace']);
  if (s?.hrMeaningful) facts.push([Math.abs(s.hrDelta).toFixed(1), 'bpm', s.hrDelta > 0 ? 'lower heart rate' : 'higher heart rate', 'heart']);
  if (s?.distMeaningful) facts.push([Math.abs(kmToDisplay(s.distDeltaKm, units)).toFixed(1), distUnit(units), s.distDeltaKm > 0 ? 'longer runs' : 'shorter runs', 'distance']);
  return facts;
}

// Map signed signals to a tri-state per metric, then pattern-match
// against a small set of training-block archetypes. Returns null when
// no archetype is a clean match — better to stay silent than to label
// a mixed window incorrectly.
export function classifyTraining(s) {
  if (!s) return null;
  const pace = s.paceMeaningful ? (s.paceSecKm > 0 ? 'faster' : 'slower') : 'flat';
  const hr = !s.hrPresent ? 'missing' : s.hrMeaningful ? (s.hrDelta > 0 ? 'lower' : 'higher') : 'flat';
  const dist = s.distMeaningful ? (s.distDeltaKm > 0 ? 'longer' : 'shorter') : 'flat';

  // Priority order: HR-rich archetypes first (more informative), then
  // HR-optional fallbacks. First match wins.
  if (hr === 'lower' && pace === 'slower' && (dist === 'longer' || dist === 'flat')) {
    return { name: 'aerobic base building', gloss: 'easier and longer at lower effort' };
  }
  if (hr === 'lower' && pace === 'faster') {
    return { name: 'fitness gains', gloss: 'faster at lower effort, pure fitness' };
  }
  // Pace and distance both up, no HR signal to confirm fitness. Still
  // unambiguous progress on both axes — worth labelling.
  if (pace === 'faster' && dist === 'longer' && (hr === 'flat' || hr === 'missing')) {
    return { name: 'all-around progress', gloss: 'faster pace and longer runs' };
  }
  if (hr === 'higher' && pace === 'faster') {
    return { name: 'speed focus', gloss: 'pushing pace at higher effort' };
  }
  if (hr === 'higher' && (pace === 'slower' || pace === 'flat')) {
    return { name: 'showing strain', gloss: 'working harder for the same or slower pace. Fatigue, heat or too little rest can do that' };
  }
  if (hr === 'lower' && dist === 'shorter') {
    return { name: 'easing back', gloss: 'lighter volume at lower effort, taper or recovery' };
  }
  if (dist === 'longer' && (pace === 'slower' || pace === 'flat') && (hr === 'flat' || hr === 'missing')) {
    return { name: 'building distance', gloss: 'stretching distance at familiar effort' };
  }
  if (pace === 'faster' && (dist === 'flat' || dist === 'shorter') && (hr === 'flat' || hr === 'missing')) {
    return { name: 'picking up pace', gloss: 'faster at familiar volume' };
  }
  return null;
}
