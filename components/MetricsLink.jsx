import Link from 'next/link';

const NAMES = { pace: 'pace', distance: 'distance', hr: 'heart rate', efficiency: 'efficiency', stamina: 'stamina' };

// From a panel's metric picker to its explanation.
export default function MetricsLink({ metric }) {
  return <Link className="metrics-link" href={`/metrics#${metric}`}>What {NAMES[metric]} means here</Link>;
}
