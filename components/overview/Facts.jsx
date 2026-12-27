// The headline changes as big figures. `facts` comes from lib/signals.js.
export default function Facts({ facts, enough = true }) {
  return (
    <div className="facts">
      {facts.map(([n, unit, word]) => <div key={word}><b>{n}<small>{unit}</small></b><span>{word}</span></div>)}
      {!facts.length && <div><b>{enough ? 'Steady' : 'Too early'}</b><span>{enough ? 'no clear change in this range' : 'more runs will show a trend'}</span></div>}
    </div>
  );
}
