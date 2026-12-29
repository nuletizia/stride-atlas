// Numbers behind the simple dashboard and the landing page. Pure: runs in,
// plain objects out. Distances stay in km, paces in min/km.

const DAY = 86400000;
export const toTime = (iso) => new Date(iso + 'T00:00:00').getTime();
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
export const byDate = (runs) => [...runs].sort((a, b) => a.date.localeCompare(b.date));

function monday(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

// `count` calendar weeks (Monday first) ending with the week of `endIso`.
export function weeksEnding(runs, endIso, count) {
  const end = new Date(monday(toTime(endIso)));
  const weeks = Array.from({ length: count }, (_, i) => {
    const d = new Date(end);
    d.setDate(d.getDate() - 7 * (count - 1 - i));
    return { t: d.getTime(), km: 0, min: 0, runs: [] };
  });
  for (const r of runs) {
    // Rounded, so a daylight-saving hour never shifts a run by a week.
    const i = count - 1 - Math.round((end.getTime() - monday(toTime(r.date))) / (7 * DAY));
    const w = weeks[i];
    if (!w) continue;
    w.km += r.distance;
    w.min += r.duration;
    w.runs.push(r);
  }
  return weeks;
}

export function weeksSpanned(runs) {
  if (!runs.length) return 0;
  const s = byDate(runs);
  return Math.round((monday(toTime(s[s.length - 1].date)) - monday(toTime(s[0].date))) / (7 * DAY)) + 1;
}

// Average of `value` over the last `size` runs, one point per run. Runs without
// the value (no heart rate) are left out.
export function rollingMean(runs, value) {
  const s = byDate(runs).filter((r) => value(r) != null);
  const size = Math.min(8, Math.ceil(s.length / 5));
  const points = s.slice(size - 1).map((r, i) => {
    const group = s.slice(i, i + size);
    return { run: r, t: toTime(r.date), v: sum(group, value) / size };
  });
  return { size, points };
}

// Running total by day of year, as steps: [dayIndex, km].
export function yearTotal(runs, year) {
  const start = new Date(year, 0, 1).getTime();
  const steps = [[0, 0]];
  let km = 0;
  for (const r of byDate(runs)) {
    if (+r.date.slice(0, 4) !== year) continue;
    const day = Math.round((toTime(r.date) - start) / DAY);
    steps.push([day, km]);
    km += r.distance;
    steps.push([day, km]);
  }
  return { steps, km };
}

// Last year's total on the same day of the year, to compare like with like.
export function kmByDay(steps, day) {
  let km = 0;
  for (const [d, v] of steps) { if (d > day) break; km = v; }
  return km;
}
