// One picture per metric, so the figures read before the words do.
const ICONS = {
  pace: <><circle cx="12" cy="13.6" r="7.6" /><path d="M12 13.6 15 10M9.4 2.4h5.2M12 2.6v3.2M18.4 6.2l1.4 1.4" /></>,
  heart: <path className="solid" d="M12 20.4C5.2 15.8 2.6 12.4 2.6 8.8c0-3 2.2-5.2 4.9-5.2 1.9 0 3.5 1 4.5 2.8 1-1.8 2.6-2.8 4.5-2.8 2.7 0 4.9 2.2 4.9 5.2 0 3.6-2.6 7-9.4 11.6Z" />,
  distance: <><circle cx="5" cy="18.6" r="2.6" /><circle cx="19" cy="5.4" r="2.6" /><path d="M7.6 18.6h8.2a3.3 3.3 0 0 0 0-6.6H8.2a3.3 3.3 0 0 1 0-6.6h8.2" /></>,
};

// The headline changes as big figures. `facts` comes from lib/signals.js.
export default function Facts({ facts, enough = true }) {
  return (
    <div className="facts">
      {facts.map(([n, unit, word, metric]) => (
        <div key={metric}>
          <svg className={`fact-icon fact-${metric}`} viewBox="0 0 24 24" aria-hidden="true">{ICONS[metric]}</svg>
          <p><b>{n}<small>{unit}</small></b><span>{word}</span></p>
        </div>
      ))}
      {!facts.length && <div><p><b>{enough ? 'Steady' : 'Too early'}</b><span>{enough ? 'no clear change in this range' : 'more runs will show a trend'}</span></p></div>}
    </div>
  );
}
