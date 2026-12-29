import LegalPage from '@/components/LegalPage';

export const metadata = {
  title: 'What the numbers mean',
  description: 'How Stride Atlas defines pace, distance, heart rate, efficiency and stamina, what each one is good for and what it leaves out.',
};

// Keep in sync with efOf / stamOf / STAMINA_EXP (lib/shared.jsx) and the duel
// rules (lib/fitnessDuel.js).
export default function MetricsPage() {
  return (
    <LegalPage
      title="What the numbers mean"
      lede="Five numbers describe a run here. Three come straight from your recording. Efficiency and stamina are worked out from them. Use them to compare yourself with yourself, not with other runners."
    >
      <h2 id="stamina">Stamina</h2>
      <p>
        <b>Your efficiency, with a bonus for longer runs.</b> It puts speed, heart rate and distance
        into one number. It goes up when you run faster at the same heart rate, run the same pace at a
        lower heart rate, or do either of those over a longer distance.
      </p>
      <p>
        <b>Why it matters.</b> Most training for distance running aims at exactly that: going further
        and faster for the same effort. Pace alone can’t show it, because a fast run may only mean
        you pushed harder.
      </p>
      <p>
        <b>How we work it out.</b> Efficiency × distance in kilometres to the power of 0.1. At the
        same efficiency, a 10 km run scores about 7% more than a 5 km run, and a half marathon about
        15% more.
      </p>
      <p><b>What to keep in mind:</b></p>
      <ul>
        <li>It is our own measure, not a standard one. We chose the size of the distance bonus.</li>
        <li>It uses the averages of the whole run. It can’t tell whether you faded near the end.</li>
        <li>If your runs get longer, your stamina trend rises even at the same efficiency. If they get shorter, it falls.</li>
        <li>In Fitness duel only runs of similar distance meet, so the bonus hardly counts and stamina gives almost the same result as efficiency.</li>
      </ul>

      <h2 id="efficiency">Efficiency</h2>
      <p>
        <b>How much speed you get for your heart rate.</b> Your speed in metres per minute, divided by
        your average heart rate. At 5:00 /km you cover 200 metres a minute. At 150 bpm, that is 200 ÷
        150 = 1.33.
      </p>
      <p>
        Pick it if you want the same pace to feel easier. It compares best between similar runs: easy
        runs with easy runs, intervals with intervals.
      </p>

      <h2 id="pace">Pace</h2>
      <p>
        <b>Your average time per kilometre or mile, counting moving time only.</b> It is the easiest
        number to read, but it says nothing about effort. In Fitness duel, times are first adjusted to
        the same distance, so a slightly longer run isn’t punished.
      </p>

      <h2 id="distance">Distance</h2>
      <p>
        <b>How far you ran.</b> Pick it if you are building up to a longer race. Longer runs aren’t
        a sign of fitness on their own.
      </p>

      <h2 id="hr">Heart rate</h2>
      <p>
        <b>Your average heart rate over the run.</b> Lower is only better at the same pace, otherwise
        your slowest jog would always win. That is why it isn’t a Focus choice in Settings:
        efficiency covers the same goal fairly. In Fitness duel, heart rate only compares runs of
        similar distance and pace.
      </p>

      <h2 id="limits">What none of them know</h2>
      <p>
        Heat, hills, wind, tiredness and a badly fitted heart rate sensor all change these numbers, and
        we don’t correct for any of them. One odd run means little. Look at the direction over
        weeks and months. Runs without heart rate have no efficiency or stamina, so we show pace when
        there is nothing else to go on.
      </p>

      <h2 id="focus">Choosing your focus</h2>
      <p>
        Open <b>Settings</b> on your dashboard and pick a <b>Focus</b>. It sets what your trend, fitness
        duel and strongest runs show first. Automatic uses pace for the trend and stamina for the other
        two. Inside each full panel you can still look at any of the five.
      </p>
    </LegalPage>
  );
}
