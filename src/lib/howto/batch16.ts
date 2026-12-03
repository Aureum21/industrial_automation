import type { HowTo } from './types.ts';

/** Sixteenth batch: sequences, measurement and protection patterns. Verified by tests/howto.test.ts. */

type Step = HowTo['scenarios'][number]['steps'][number];

/** n short pulses on a digital input (100 ms on, 100 ms off). */
function pulses(id: string, n: number, label: string): Step[] {
  const steps: Step[] = [];
  for (let i = 1; i <= n; i++) {
    steps.push({ action: `${label} ${i}`, set: { [id]: true }, waitMs: 100 });
    steps.push({ action: 'Gap', set: { [id]: false }, waitMs: 100 });
  }
  return steps;
}

export const HOW_TOS_BATCH_16: HowTo[] = [
  {
    slug: 'pneumatic-sequence-a-plus-b-plus-a-minus-b-minus',
    title: 'Pneumatic sequence A+ B+ A− B− with limit switches (PLC program)',
    description: 'The classic two-cylinder exercise: A extends, then B, then A retracts, then B, each step started by the previous limit switch. Two latches, run it live.',
    answer:
      'Use one latch per cylinder valve. A+ is set by Start with both cylinders home; B+ is set when A reaches its extended limit; A− happens when B reaches its extended limit (reset A); B− happens when A is back home (reset B). Each movement is triggered by the limit switch that proves the previous one finished.',
    level: 'intermediate',
    explanation: `| Step | Movement | Started by |
|---|---|---|
| 1 | A+ | Start, with a0 and b0 (both home) |
| 2 | B+ | a1 (A extended) |
| 3 | A− | b1 (B extended) |
| 4 | B− | a0 (A home again) |

- **A valve** latch: set by the start edge with both home, reset by **b1**.
- **B valve** latch: set by **a1** while A is on, reset by **a0** (A home again). a0 is also true at the start, but B is not being set then.

With single-solenoid (spring-return) valves the latch output is the valve. A+ B+ A− B− is the textbook sequence because it has no signal conflicts; sequences like A+ B+ B− A− need memory (a cascade or step flags) because the same limit switch is needed twice.`,
    circuit: `circuit "A+ B+ A- B-" version 1 {
  start: INPUT(label="Start")
  a0: INPUT(label="a0: A retracted", value=true)
  a1: INPUT(label="a1: A extended")
  b0: INPUT(label="b0: B retracted", value=true)
  b1: INPUT(label="b1: B extended")
  startEdge: R_TRIG(label="Start pressed")
  home: AND(label="Both home")
  go: AND(label="Start A+")
  aValve: RS_LATCH(label="A valve")
  bSet: AND(label="A extended")
  bValve: RS_LATCH(label="B valve")
  busy: OR(label="Cycle busy")
  cylA: OUTPUT(label="Cylinder A (extend)")
  cylB: OUTPUT(label="Cylinder B (extend)")
  busyLamp: OUTPUT(label="Cycle running")
  start.Q -> startEdge.A
  a0.Q -> home.A
  b0.Q -> home.B
  startEdge.Q -> go.A
  home.Q -> go.B
  go.Q -> aValve.S
  b1.Q -> aValve.R
  a1.Q -> bSet.A
  aValve.Q -> bSet.B
  bSet.Q -> bValve.S
  a0.Q -> bValve.R
  aValve.Q -> busy.A
  bValve.Q -> busy.B
  aValve.Q -> cylA.A
  bValve.Q -> cylB.A
  busy.Q -> busyLamp.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start', device: 'Push button' },
      { id: 'a0', type: 'INPUT', label: 'a0: A retracted', device: 'Reed switch on cylinder A' },
      { id: 'a1', type: 'INPUT', label: 'a1: A extended', device: 'Reed switch on cylinder A' },
      { id: 'b0', type: 'INPUT', label: 'b0: B retracted', device: 'Reed switch on cylinder B' },
      { id: 'b1', type: 'INPUT', label: 'b1: B extended', device: 'Reed switch on cylinder B' },
    ],
    outputs: [
      { id: 'cylA', type: 'OUTPUT', label: 'Cylinder A (extend)', device: '5/2 single-solenoid valve' },
      { id: 'cylB', type: 'OUTPUT', label: 'Cylinder B (extend)', device: '5/2 single-solenoid valve' },
      { id: 'busyLamp', type: 'OUTPUT', label: 'Cycle running', device: 'Indicator' },
    ],
    tryIt: ['Press Run and pulse Start: A extends.', 'Move the switches like the cylinders would: a0 off, a1 on → B extends; b0 off, b1 on → A retracts.', 'a1 off, a0 on → B retracts.'],
    steps: [
      { title: 'Write the sequence', text: 'A+ B+ A− B− with the switch that ends each step.' },
      { title: 'One latch per valve', text: 'Set and reset by limit switches.' },
      { title: 'Start only from home', text: 'Both retracted switches in the start condition.' },
    ],
    mistakes: [
      'Starting with a level instead of an edge, so holding Start repeats the cycle.',
      'Mixing up which switch ends which step; write the table first.',
      'Trusting timers instead of limit switches for cylinder positions.',
    ],
    faq: [
      { q: 'What about A+ B+ B− A−?', a: 'Then b1 must reset B and later a different condition must reset A, and the switches conflict. Use step flags (one latch per step) or a pneumatic cascade.' },
      { q: 'Should I add a timeout?', a: 'Yes, in a real machine: if a limit switch is not reached within a few seconds, stop and alarm (see the fail-to-start feedback guide).' },
    ],
    blocks: ['RS_LATCH', 'R_TRIG', 'AND', 'OR', 'NOT'],
    challenges: ['start-stop'],
    scenarios: [
      {
        name: 'One cycle',
        steps: [
          { action: 'Start', set: { a0: true, b0: true, start: true }, waitMs: 200, expect: { cylA: true, cylB: false, busyLamp: true } },
          { action: 'A leaves home', set: { start: false, a0: false }, waitMs: 300, expect: { cylA: true, cylB: false } },
          { action: 'a1: A extended', set: { a1: true }, waitMs: 200, expect: { cylB: true, cylA: true } },
          { action: 'B leaves home', set: { b0: false }, waitMs: 300, expect: { cylB: true } },
          { action: 'b1: B extended', set: { b1: true }, waitMs: 200, expect: { cylA: false, cylB: true } },
          { action: 'A retracting', set: { a1: false }, waitMs: 300, expect: { cylB: true, busyLamp: true } },
          { action: 'a0: A home', set: { a0: true }, waitMs: 200, expect: { cylB: false, cylA: false } },
          { action: 'B retracting', set: { b1: false }, waitMs: 300, expect: { busyLamp: false } },
          { action: 'b0: B home', set: { b0: true }, waitMs: 200, expect: { cylA: false, cylB: false } },
        ],
      },
      {
        name: 'Not home',
        steps: [{ action: 'Start with B not home', set: { a0: true, b0: false, start: true }, waitMs: 300, expect: { cylA: false } }],
      },
    ],
  },
  {
    slug: 'compressor-anti-short-cycle-timer',
    title: 'Compressor anti-short-cycle protection: minimum on time and minimum off time',
    description: 'Protect a refrigeration or heat pump compressor: once stopped it waits 5 s before restarting, once started it runs at least 3 s. PLC logic you can run.',
    answer:
      'Add two timers around the thermostat demand. A minimum off timer blocks a restart until the compressor has been off long enough for pressures to equalise; a minimum on timer keeps it running for a minimum time once started, so oil returns and the motor cools properly between starts.',
    level: 'intermediate',
    explanation: `- **Run** latch: set by demand when the minimum off time has passed; reset when the demand has gone and the minimum on time has passed.
- **Minimum off**: on-delay of **5 s** (typically 3–5 min) on "not running".
- **Minimum on**: on-delay of **3 s** (typically 1–3 min) on "running".
- The timers are fed from the run state of the previous scan (a one-scan delay), because they decide the latch that feeds them.

Because the off timer starts at power-up, the compressor also waits after a power cut: a free restart-delay.`,
    circuit: `circuit "Anti-short-cycle" version 1 {
  demand: INPUT(label="Thermostat demand")
  prev: SCAN_DELAY(label="Was running")
  stopped: NOT(label="Was stopped")
  minOff: TON(label="Minimum off time", duration=5000)
  minOn: TON(label="Minimum on time", duration=3000)
  noDemand: NOT(label="No demand")
  startLogic: AND(label="Start allowed")
  stopLogic: AND(label="Stop allowed")
  run: RS_LATCH(label="Compressor running")
  notRun: NOT(label="Not running")
  waitLogic: AND(label="Demand, waiting")
  compressor: OUTPUT(label="Compressor")
  waiting: OUTPUT(label="Restart delay active")
  run.Q -> prev.A
  prev.Q -> stopped.A
  stopped.Q -> minOff.A
  prev.Q -> minOn.A
  demand.Q -> noDemand.A
  demand.Q -> startLogic.A
  minOff.Q -> startLogic.B
  noDemand.Q -> stopLogic.A
  minOn.Q -> stopLogic.B
  startLogic.Q -> run.S
  stopLogic.Q -> run.R
  run.Q -> notRun.A
  demand.Q -> waitLogic.A
  notRun.Q -> waitLogic.B
  run.Q -> compressor.A
  waitLogic.Q -> waiting.A
}`,
    inputs: [{ id: 'demand', type: 'INPUT', label: 'Thermostat demand', device: 'Room or cold-room thermostat' }],
    outputs: [
      { id: 'compressor', type: 'OUTPUT', label: 'Compressor', device: 'Compressor contactor' },
      { id: 'waiting', type: 'OUTPUT', label: 'Restart delay active', device: 'Indicator' },
    ],
    tryIt: ['Press Run and switch the demand ON: the compressor waits 5 s (power-up delay).', 'Switch the demand OFF after 1 s of running: it keeps running until 3 s.', 'Switch it ON again at once: another 5 s wait.'],
    steps: [
      { title: 'Latch the run state', text: 'Start and stop conditions.' },
      { title: 'Minimum off', text: 'Blocks the start.' },
      { title: 'Minimum on', text: 'Blocks the stop.' },
      { title: 'Break the loop', text: 'Feed the timers from the previous scan.' },
    ],
    mistakes: [
      'No minimum off time: a compressor restarted against high head pressure can stall and trip.',
      'Letting a safety trip wait for the minimum on time; trips must stop the compressor at once.',
      'Short-cycling caused by a thermostat band that is too narrow; the timers are protection, not a cure.',
    ],
    faq: [
      { q: 'Why does short cycling damage compressors?', a: 'Each start draws high current and heats the motor windings, and very short runs do not return oil to the compressor.' },
      { q: 'What about a maximum starts per hour?', a: 'That is another common limit; see the starts-per-hour guide.' },
    ],
    blocks: ['RS_LATCH', 'TON', 'SCAN_DELAY', 'AND', 'NOT'],
    challenges: ['delayed-fan'],
    scenarios: [
      {
        name: 'Short demands',
        steps: [
          { action: 'Demand at power-up', set: { demand: true }, waitMs: 4000, expect: { compressor: false, waiting: true } },
          { action: 'Delay over', waitMs: 1500, expect: { compressor: true, waiting: false } },
          { action: 'Demand off after 1 s', set: { demand: false }, waitMs: 1000, expect: { compressor: true } },
          { action: 'Minimum on reached', waitMs: 1500, expect: { compressor: false } },
          { action: 'Demand again at once', set: { demand: true }, waitMs: 3000, expect: { compressor: false, waiting: true } },
          { action: 'Restart after 5 s off', waitMs: 2500, expect: { compressor: true } },
          { action: 'Long run', waitMs: 4000, expect: { compressor: true } },
          { action: 'Demand off', set: { demand: false }, waitMs: 300, expect: { compressor: false } },
        ],
      },
    ],
  },
  {
    slug: 'measure-rpm-proximity-sensor-pulses',
    title: 'How to measure RPM with a proximity sensor (pulse counting in a time window)',
    description: 'Count the pulses of a shaft sensor for one second, store the count, convert it to RPM and alarm on underspeed. Gate-time measurement shown live.',
    answer:
      'Count the sensor pulses during a fixed gate time (for example one second). At the end of each gate, store the count and reset the counter. RPM = pulses per second × 60 ÷ pulses per revolution. Compare the result with a minimum speed to detect slipping belts or stalled shafts.',
    level: 'intermediate',
    explanation: `- In the demo the shaft is simulated: **5 pulses per second** normally (300 RPM with one target), **2 per second** under heavy load (120 RPM).
- **Gate**: a pulse every second. On its rising edge the counter value is stored (sample and hold) and the counter is reset on the next scan.
- **RPM** = stored count × 60 (one pulse per revolution).
- **Underspeed** = running AND RPM < **200** for 2 s (ignoring the start-up second when the value is still 0).

Gate-time counting is accurate at high speeds. At low speeds (few pulses per gate) measure the time between pulses instead, or use more targets per revolution.`,
    circuit: `circuit "RPM measurement" version 1 {
  running: INPUT(label="Shaft running")
  heavy: INPUT(label="Heavy load (shaft slows)")
  fastClock: CLOCK(label="Shaft at 300 RPM", onTime=100, offTime=100)
  slowClock: CLOCK(label="Shaft at 120 RPM", onTime=200, offTime=300)
  light: NOT(label="Normal load")
  fastPart: AND(label="Fast pulses")
  slowPart: AND(label="Slow pulses")
  anyPulse: OR(label="Sensor pulse")
  pulse: AND(label="Pulse while running")
  gate: CLOCK(label="Gate 1 s", onTime=500, offTime=500)
  sample: R_TRIG(label="End of gate")
  clear: SCAN_DELAY(label="Reset counter")
  count: COUNTER(label="Pulses in gate", limit=1000)
  previous: ANALOG_SCAN_DELAY(label="Stored count")
  held: ANALOG_MUX(label="Store count")
  rpm: MATH_EXPRESSION(label="RPM = count × 60", expr="A * 60")
  minRpm: ANALOG_CONSTANT(label="200 RPM", value=200)
  slow: ANALOG_COMPARATOR(label="Below 200 RPM", operation="lt")
  under: AND(label="Running too slowly")
  underTime: TON(label="Underspeed delay", duration=2000)
  sensor: OUTPUT(label="Sensor LED")
  alarm: OUTPUT(label="Underspeed alarm")
  rpmOut: ANALOG_OUTPUT(label="Speed (RPM)")
  heavy.Q -> light.A
  light.Q -> fastPart.A
  fastClock.Q -> fastPart.B
  heavy.Q -> slowPart.A
  slowClock.Q -> slowPart.B
  fastPart.Q -> anyPulse.A
  slowPart.Q -> anyPulse.B
  running.Q -> pulse.A
  anyPulse.Q -> pulse.B
  pulse.Q -> count.CU
  gate.Q -> sample.A
  sample.Q -> clear.A
  clear.Q -> count.R
  held.Q -> previous.A
  previous.Q -> held.A
  count.CV -> held.B
  sample.Q -> held.S
  held.Q -> rpm.A
  rpm.Q -> slow.A
  minRpm.Q -> slow.B
  running.Q -> under.A
  slow.Q -> under.B
  under.Q -> underTime.A
  pulse.Q -> sensor.A
  underTime.Q -> alarm.A
  rpm.Q -> rpmOut.A
}`,
    inputs: [
      { id: 'running', type: 'INPUT', label: 'Shaft running', device: 'Motor running (simulates the shaft)' },
      { id: 'heavy', type: 'INPUT', label: 'Heavy load (shaft slows)', device: 'Simulation switch' },
    ],
    outputs: [
      { id: 'sensor', type: 'OUTPUT', label: 'Sensor LED', device: 'Inductive proximity sensor on a shaft target' },
      { id: 'alarm', type: 'OUTPUT', label: 'Underspeed alarm', device: 'Alarm / stop feeding' },
      { id: 'rpmOut', type: 'ANALOG_OUTPUT', label: 'Speed (RPM)', device: 'HMI' },
    ],
    tryIt: ['Switch to "Function blocks", press Run and switch Shaft running ON: 300 RPM.', 'Switch Heavy load ON: 120 RPM and, after 2 s, underspeed.'],
    steps: [
      { title: 'Count in a gate', text: 'Pulses during a fixed time.' },
      { title: 'Store and reset', text: 'Sample the count at the end of the gate.' },
      { title: 'Convert', text: '× 60 ÷ pulses per revolution.' },
      { title: 'Alarm with a delay', text: 'Ignore the start-up.' },
    ],
    mistakes: [
      'Pulses faster than the PLC scan: use a high-speed counter input.',
      'A short gate at low speed: 2 pulses per gate gives a 50 % jump for one pulse more or less.',
      'Underspeed alarm during start-up because no delay or start bypass was used.',
    ],
    faq: [
      { q: 'How fast can a standard input count?', a: 'Roughly up to half the scan rate; a 10 ms scan reliably sees about 50 Hz at most. Use high-speed counter inputs (kHz) for more.' },
      { q: 'Is there a block for this?', a: 'Many PLCs have frequency-measuring modes on their high-speed counters that do the gate counting in hardware.' },
    ],
    blocks: ['COUNTER', 'CLOCK', 'R_TRIG', 'ANALOG_MUX', 'ANALOG_SCAN_DELAY', 'MATH_EXPRESSION', 'ANALOG_COMPARATOR', 'TON'],
    challenges: ['batch-counter'],
    scenarios: [
      {
        name: 'Speed and underspeed',
        steps: [
          { action: 'Stopped', waitMs: 2000, expect: { rpmOut: 0, alarm: false } },
          { action: 'Running', set: { running: true }, waitMs: 3000, expect: { rpmOut: 300, alarm: false }, during: [{ id: 'sensor', onShare: [0.3, 0.7], minChanges: 10 }] },
          { action: 'Heavy load', set: { heavy: true }, waitMs: 1500, expect: { rpmOut: 120 } },
          { action: 'Underspeed confirmed', waitMs: 2000, expect: { alarm: true } },
          { action: 'Load removed', set: { heavy: false }, waitMs: 2000, expect: { rpmOut: 300, alarm: false } },
          { action: 'Stopped', set: { running: false }, waitMs: 2000, expect: { rpmOut: 0, alarm: false } },
        ],
      },
    ],
  },
  {
    slug: 'peak-hold-press-force-monitoring',
    title: 'Peak hold: record the maximum press force of each stroke and judge the part',
    description: 'Track the highest force during a press stroke, hold it afterwards, and latch OK or NOK when the peak is inside or outside the 40-60 kN window. Live logic.',
    answer:
      'At the start of each stroke reset the peak to zero. During the stroke, keep the larger of the stored peak and the live force. When the stroke ends, hold the value and compare it with the allowed window: inside means the part is good (a bearing pressed in correctly), outside means reject.',
    level: 'intermediate',
    explanation: `- **Peak** = max(stored peak, live force) during the stroke, held when the stroke is over. The stored peak is the result of the previous scan (one-scan delay); at the start of a stroke a multiplexer substitutes 0.
- **Window**: 40 kN ≤ peak ≤ 60 kN.
- At the end of the stroke: **OK** or **NOK** latches, cleared at the next stroke start.

Peak hold is used for press-fit monitoring, crimping, torque checks, maximum temperature during a cycle and pressure spikes. The same structure with min() gives a valley (minimum) hold.`,
    circuit: `circuit "Peak hold" version 1 {
  stroke: INPUT(label="Press stroke active")
  force: ANALOG_INPUT(label="Force (kN)", value=0)
  startEdge: R_TRIG(label="Stroke starts")
  endEdge: F_TRIG(label="Stroke ends")
  previous: ANALOG_SCAN_DELAY(label="Stored peak")
  zero: ANALOG_CONSTANT(label="0", value=0)
  base: ANALOG_MUX(label="Restart at 0")
  bigger: MATH_EXPRESSION(label="Larger value", expr="max(A, B)")
  peak: ANALOG_MUX(label="Track during stroke")
  lowLimit: ANALOG_CONSTANT(label="40 kN", value=40)
  highLimit: ANALOG_CONSTANT(label="60 kN", value=60)
  aboveMin: ANALOG_COMPARATOR(label="At least 40", operation="gte")
  belowMax: ANALOG_COMPARATOR(label="At most 60", operation="lte")
  inWindow: AND(label="In window")
  outside: NOT(label="Outside window")
  okSet: AND(label="Good at the end")
  nokSet: AND(label="Bad at the end")
  okLatch: RS_LATCH(label="OK")
  nokLatch: RS_LATCH(label="NOK")
  peakOut: ANALOG_OUTPUT(label="Peak force (kN)")
  ok: OUTPUT(label="Part OK")
  nok: OUTPUT(label="Part NOK")
  stroke.Q -> startEdge.A
  stroke.Q -> endEdge.A
  peak.Q -> previous.A
  previous.Q -> base.A
  zero.Q -> base.B
  startEdge.Q -> base.S
  base.Q -> bigger.A
  force.Q -> bigger.B
  previous.Q -> peak.A
  bigger.Q -> peak.B
  stroke.Q -> peak.S
  peak.Q -> aboveMin.A
  lowLimit.Q -> aboveMin.B
  peak.Q -> belowMax.A
  highLimit.Q -> belowMax.B
  aboveMin.Q -> inWindow.A
  belowMax.Q -> inWindow.B
  inWindow.Q -> outside.A
  endEdge.Q -> okSet.A
  inWindow.Q -> okSet.B
  endEdge.Q -> nokSet.A
  outside.Q -> nokSet.B
  okSet.Q -> okLatch.S
  startEdge.Q -> okLatch.R
  nokSet.Q -> nokLatch.S
  startEdge.Q -> nokLatch.R
  peak.Q -> peakOut.A
  okLatch.Q -> ok.A
  nokLatch.Q -> nok.A
}`,
    inputs: [
      { id: 'stroke', type: 'INPUT', label: 'Press stroke active', device: 'Press cycle signal' },
      { id: 'force', type: 'ANALOG_INPUT', label: 'Force (kN)', device: 'Load cell amplifier' },
    ],
    outputs: [
      { id: 'peakOut', type: 'ANALOG_OUTPUT', label: 'Peak force (kN)', device: 'HMI / quality record' },
      { id: 'ok', type: 'OUTPUT', label: 'Part OK', device: 'Green lamp' },
      { id: 'nok', type: 'OUTPUT', label: 'Part NOK', device: 'Reject' },
    ],
    tryIt: ['Switch to "Function blocks", switch the stroke ON and move the force 20 → 50 → 30 kN.', 'The peak stays at 50; end the stroke: OK.', 'Start a new stroke and go to 70 kN: NOK.'],
    steps: [
      { title: 'Reset at the start', text: 'Peak back to zero on the stroke edge.' },
      { title: 'Track the maximum', text: 'max(stored, live) every scan.' },
      { title: 'Hold and judge', text: 'At the end of the stroke.' },
    ],
    mistakes: [
      'Judging the live force at the end of the stroke instead of the peak.',
      'Not resetting the peak, so one high stroke makes every later part look the same.',
      'A slow scan missing the actual peak: sample fast or use a measuring module with built-in peak detection.',
    ],
    faq: [
      { q: 'How do I check the force at a position?', a: 'Combine with a position transducer: judge force windows at defined positions (force/displacement monitoring), as press-fit monitors do.' },
      { q: 'Is there a block for this?', a: 'Some PLCs have a MIN/MAX block; the math version shows how it works.' },
    ],
    blocks: ['ANALOG_MUX', 'ANALOG_SCAN_DELAY', 'MATH_EXPRESSION', 'ANALOG_COMPARATOR', 'R_TRIG', 'F_TRIG', 'RS_LATCH'],
    challenges: ['sensor-scaling'],
    never: [{ when: { ok: true, nok: true }, message: 'OK and NOK together' }],
    scenarios: [
      {
        name: 'Good and bad parts',
        steps: [
          { action: 'Stroke starts', set: { stroke: true, force: 20 }, waitMs: 300, expect: { peakOut: 20, ok: false, nok: false } },
          { action: '50 kN', set: { force: 50 }, waitMs: 300, expect: { peakOut: 50 } },
          { action: 'Falls to 30', set: { force: 30 }, waitMs: 300, expect: { peakOut: 50 } },
          { action: 'Stroke ends', set: { stroke: false, force: 0 }, waitMs: 300, expect: { peakOut: 50, ok: true, nok: false } },
          { action: 'Next stroke', set: { stroke: true, force: 10 }, waitMs: 300, expect: { peakOut: 10, ok: false } },
          { action: '70 kN', set: { force: 70 }, waitMs: 300, expect: { peakOut: 70 } },
          { action: 'Stroke ends', set: { stroke: false, force: 0 }, waitMs: 300, expect: { nok: true, ok: false } },
          { action: 'Next stroke clears NOK', set: { stroke: true, force: 35 }, waitMs: 300, expect: { nok: false } },
          { action: 'Too low, ends', set: { stroke: false, force: 0 }, waitMs: 300, expect: { nok: true, peakOut: 35 } },
        ],
      },
    ],
  },
  {
    slug: 'crane-anti-collision-distance-slowdown',
    title: 'Crane anti-collision: slow down and stop by distance to the other crane',
    description: 'Two cranes on one runway: below 10 m travel towards the other crane is slowed, below 3 m it is blocked, but moving away is always allowed. Live logic.',
    answer:
      'Measure the distance between the cranes (laser or radar). Below a warning distance, travel towards the other crane runs at slow speed only; below the stop distance, travel towards it is blocked completely while travel away stays possible, so the operator can always separate the cranes.',
    level: 'beginner',
    explanation: `- **Slow zone**: distance < **10 m**: warning lamp and slow speed when travelling towards.
- **Stop zone**: on at ≤ **3 m**, off at ≥ **4 m** (hysteresis so the crane does not jerk at the limit): travel towards is blocked.
- **Away** is never blocked.
- Towards and away are interlocked with each other.

The same logic protects cranes from end stops, trolleys from each other and AGVs from obstacles.`,
    circuit: `circuit "Crane anti-collision" version 1 {
  toward: INPUT(label="Travel towards other crane")
  away: INPUT(label="Travel away")
  distance: ANALOG_INPUT(label="Distance (m)", value=30)
  slowLimit: ANALOG_CONSTANT(label="10 m", value=10)
  inSlow: ANALOG_COMPARATOR(label="Below 10 m", operation="lt")
  stopZone: ANALOG_DIFFERENTIAL(label="Stop: on 3 / off 4 m", onThreshold=3, offThreshold=4)
  notStop: NOT(label="Not in stop zone")
  notAway: NOT(label="Not travelling away")
  notToward: NOT(label="Not travelling towards")
  towardOk: AND(label="Towards allowed")
  towardLogic: AND(label="Travel towards")
  awayLogic: AND(label="Travel away")
  slowLogic: AND(label="Slow towards")
  travelToward: OUTPUT(label="Drive towards")
  travelAway: OUTPUT(label="Drive away")
  slow: OUTPUT(label="Slow speed")
  warning: OUTPUT(label="Proximity warning")
  distance.Q -> inSlow.A
  slowLimit.Q -> inSlow.B
  distance.Q -> stopZone.A
  stopZone.Q -> notStop.A
  away.Q -> notAway.A
  toward.Q -> notToward.A
  toward.Q -> towardOk.A
  notAway.Q -> towardOk.B
  towardOk.Q -> towardLogic.A
  notStop.Q -> towardLogic.B
  away.Q -> awayLogic.A
  notToward.Q -> awayLogic.B
  towardLogic.Q -> slowLogic.A
  inSlow.Q -> slowLogic.B
  towardLogic.Q -> travelToward.A
  awayLogic.Q -> travelAway.A
  slowLogic.Q -> slow.A
  inSlow.Q -> warning.A
}`,
    inputs: [
      { id: 'toward', type: 'INPUT', label: 'Travel towards other crane', device: 'Pendant or radio button' },
      { id: 'away', type: 'INPUT', label: 'Travel away', device: 'Pendant or radio button' },
      { id: 'distance', type: 'ANALOG_INPUT', label: 'Distance (m)', device: 'Laser distance sensor and reflector' },
    ],
    outputs: [
      { id: 'travelToward', type: 'OUTPUT', label: 'Drive towards', device: 'Long-travel drive direction' },
      { id: 'travelAway', type: 'OUTPUT', label: 'Drive away', device: 'Long-travel drive direction' },
      { id: 'slow', type: 'OUTPUT', label: 'Slow speed', device: 'Drive preset speed' },
      { id: 'warning', type: 'OUTPUT', label: 'Proximity warning', device: 'Lamp / horn' },
    ],
    tryIt: ['Press Run, hold Travel towards and lower the distance to 8 m: slow speed.', 'Lower it to 3 m: blocked. Travel away still works.'],
    steps: [
      { title: 'Measure the distance', text: 'Between the cranes.' },
      { title: 'Slow zone', text: 'Slow speed towards.' },
      { title: 'Stop zone', text: 'Block towards, with hysteresis.' },
      { title: 'Always allow away', text: 'So the cranes can be separated.' },
    ],
    mistakes: [
      'Blocking both directions in the stop zone, trapping the cranes together.',
      'No hysteresis at the stop limit: the crane jerks back and forth.',
      'Stop distance shorter than the braking distance at full speed.',
    ],
    faq: [
      { q: 'How do I choose the distances?', a: 'Stop distance ≥ braking distance at slow speed plus margin; slow-down distance ≥ braking distance from full to slow speed plus the stop distance.' },
      { q: 'What if the sensor fails?', a: 'Monitor the sensor (signal valid, value plausible) and allow only slow speed or stop when it is faulty.' },
    ],
    blocks: ['ANALOG_COMPARATOR', 'ANALOG_DIFFERENTIAL', 'AND', 'NOT'],
    challenges: ['tank-level'],
    never: [{ when: { travelToward: true, travelAway: true }, message: 'Both directions at once' }],
    scenarios: [
      {
        name: 'Approach and separate',
        steps: [
          { action: 'Both buttons far apart', set: { distance: 30, toward: true, away: true }, waitMs: 200, expect: { travelToward: false, travelAway: false } },
          { action: 'Far apart, travelling towards', set: { away: false }, waitMs: 200, expect: { travelToward: true, slow: false, warning: false } },
          { action: '8 m', set: { distance: 8 }, waitMs: 200, expect: { travelToward: true, slow: true, warning: true } },
          { action: '3 m', set: { distance: 3 }, waitMs: 200, expect: { travelToward: false } },
          { action: '3.5 m still blocked', set: { distance: 3.5 }, waitMs: 200, expect: { travelToward: false } },
          { action: 'Both buttons', set: { away: true }, waitMs: 200, expect: { travelToward: false, travelAway: false } },
          { action: 'Away only', set: { toward: false }, waitMs: 200, expect: { travelAway: true, slow: false } },
          { action: '4 m, towards allowed again', set: { away: false, toward: true, distance: 4 }, waitMs: 200, expect: { travelToward: true, slow: true } },
        ],
      },
    ],
  },
  {
    slug: 'cold-room-defrost-cycle',
    title: 'Cold room defrost control: timed start, end on coil temperature, drip and fan delay',
    description: 'Refrigeration defrost logic: start defrost on an interval, end it when the coil is warm or a maximum time expires, then drip and delay the fans. Live example.',
    answer:
      'Start a defrost at fixed intervals: stop the compressor and switch on the coil heaters. End the defrost as soon as the coil temperature shows the ice has melted, or after a maximum time as a backstop. Then wait a drip time before cooling restarts, and keep the evaporator fans off until the coil is cold again so they do not blow warm, wet air into the room.',
    level: 'advanced',
    explanation: `- **Cooling**: compressor on at room ≥ **4 °C**, off at ≤ **2 °C**.
- **Defrost start**: every 20 s in the demo (typically every 6–8 h).
- **Defrost end**: coil ≥ **10 °C**, or **6 s** maximum (typically 30–45 min). The end condition resets the defrost latch on the next scan.
- **Drip**: 2 s after the defrost (compressor still blocked).
- **Fans**: off during defrost and drip, and until the coil is below **0 °C** again.`,
    circuit: `circuit "Cold room defrost" version 1 {
  room: ANALOG_INPUT(label="Room °C", value=5)
  coil: ANALOG_INPUT(label="Coil °C", value=-10)
  cool: ANALOG_DIFFERENTIAL(label="Cool: on 4 / off 2 °C", onThreshold=4, offThreshold=2)
  interval: CLOCK(label="Defrost interval", onTime=200, offTime=20000)
  warmLimit: ANALOG_CONSTANT(label="10 °C", value=10)
  coilWarm: ANALOG_COMPARATOR(label="Coil at 10 °C", operation="gte")
  maxTime: TON(label="Maximum defrost time", duration=6000)
  endNow: OR(label="Defrost complete")
  end: SCAN_DELAY(label="End defrost")
  defrost: RS_LATCH(label="Defrosting")
  drip: TOF(label="Drip time", duration=2000)
  noDrip: NOT(label="Not defrosting or dripping")
  compLogic: AND(label="Compressor")
  coldLimit: ANALOG_CONSTANT(label="0 °C", value=0)
  coilCold: ANALOG_COMPARATOR(label="Coil below 0 °C", operation="lt")
  fanLogic: AND(label="Fans")
  compressor: OUTPUT(label="Compressor")
  heater: OUTPUT(label="Defrost heater")
  fans: OUTPUT(label="Evaporator fans")
  room.Q -> cool.A
  coil.Q -> coilWarm.A
  warmLimit.Q -> coilWarm.B
  defrost.Q -> maxTime.A
  coilWarm.Q -> endNow.A
  maxTime.Q -> endNow.B
  endNow.Q -> end.A
  interval.Q -> defrost.S
  end.Q -> defrost.R
  defrost.Q -> drip.A
  drip.Q -> noDrip.A
  cool.Q -> compLogic.A
  noDrip.Q -> compLogic.B
  coil.Q -> coilCold.A
  coldLimit.Q -> coilCold.B
  noDrip.Q -> fanLogic.A
  coilCold.Q -> fanLogic.B
  compLogic.Q -> compressor.A
  defrost.Q -> heater.A
  fanLogic.Q -> fans.A
}`,
    inputs: [
      { id: 'room', type: 'ANALOG_INPUT', label: 'Room °C', device: 'Room sensor' },
      { id: 'coil', type: 'ANALOG_INPUT', label: 'Coil °C', device: 'Evaporator coil sensor' },
    ],
    outputs: [
      { id: 'compressor', type: 'OUTPUT', label: 'Compressor', device: 'Compressor or liquid solenoid' },
      { id: 'heater', type: 'OUTPUT', label: 'Defrost heater', device: 'Coil heaters' },
      { id: 'fans', type: 'OUTPUT', label: 'Evaporator fans', device: 'Fan contactor' },
    ],
    tryIt: ['Press Run: cooling with fans.', 'After 20 s a defrost starts. Set the coil to 12 °C: it ends, then 2 s of drip.', 'Fans wait until the coil is below 0 °C again.'],
    steps: [
      { title: 'Start on interval', text: 'Clock or real-time schedule.' },
      { title: 'End on temperature', text: 'With a maximum time as a backstop.' },
      { title: 'Drip', text: 'Let the water run off before cooling.' },
      { title: 'Fan delay', text: 'Until the coil is cold.' },
    ],
    mistakes: [
      'Ending defrost on time only: too long wastes energy and warms the room, too short leaves ice.',
      'Starting the fans with a wet, warm coil, which throws water and warm air into the room.',
      'No drain heater in freezers, so the melt water refreezes in the drain.',
    ],
    faq: [
      { q: 'What is demand defrost?', a: 'Starting a defrost only when needed, detected from the coil-to-air temperature difference or airflow, instead of on a fixed interval.' },
      { q: 'Hot gas or electric defrost?', a: 'Hot gas uses compressor discharge gas through the coil and is faster; the control sequence is similar with valves instead of heaters.' },
    ],
    blocks: ['CLOCK', 'RS_LATCH', 'TON', 'TOF', 'ANALOG_DIFFERENTIAL', 'ANALOG_COMPARATOR', 'SCAN_DELAY'],
    challenges: ['tank-level'],
    never: [{ when: { compressor: true, heater: true }, message: 'Compressor during defrost' }],
    scenarios: [
      {
        name: 'Defrost cycles',
        steps: [
          { action: 'Cooling', set: { room: 5, coil: -10 }, waitMs: 19500, expect: { compressor: true, fans: true, heater: false } },
          { action: 'Defrost starts', waitMs: 1500, expect: { heater: true, compressor: false, fans: false } },
          { action: 'Coil warm: defrost ends', set: { coil: 12 }, waitMs: 300, expect: { heater: false, compressor: false } },
          { action: 'Drip over', waitMs: 2000, expect: { compressor: true, fans: false } },
          { action: 'Coil cold again', set: { coil: -2 }, waitMs: 300, expect: { fans: true } },
          { action: 'Next defrost', waitMs: 17500, expect: { heater: true } },
          { action: 'Coil 5 °C: ice still melting', set: { coil: 5 }, waitMs: 1000, expect: { heater: true } },
          { action: 'Maximum time ends it', waitMs: 4500, expect: { heater: false, compressor: false } },
          { action: 'Room cold, coil cold', set: { room: 1.5, coil: -2 }, waitMs: 2500, expect: { compressor: false, fans: true } },
        ],
      },
    ],
  },
  {
    slug: 'fire-suppression-double-knock-release',
    title: 'Fire suppression release logic: double knock, countdown, abort and manual release',
    description: 'Gas suppression control: one detector gives a pre-alarm, two detectors start a countdown to release, an abort switch holds it, manual release bypasses all.',
    answer:
      'Require two independent detectors ("double knock") before releasing an extinguishing agent, so one faulty detector cannot discharge it. One detector sounds a pre-alarm; the second starts the evacuation alarm and a countdown. Holding the abort switch stops the countdown; when it expires the agent is released. A manual release button bypasses everything.',
    level: 'intermediate',
    explanation: `**Note:** real suppression systems use certified control panels (EN 12094, NFPA 2001). This is a model of their logic.

- **Detector 1 / 2** latch (fire alarms latch until reset).
- **Pre-alarm bell** = either detector.
- **Evacuate** (horn and strobe) = both detectors.
- **Countdown** = on-delay of **10 s** (typically 30 s) on (both AND NOT abort). Holding abort restarts the countdown.
- **Release** latch: countdown complete OR manual release; cleared only by reset.`,
    circuit: `circuit "Double-knock release" version 1 {
  det1: INPUT(label="Detector 1")
  det2: INPUT(label="Detector 2")
  abort: INPUT(label="Abort (hold)")
  manual: INPUT(label="Manual release")
  reset: INPUT(label="Reset")
  zone1: RS_LATCH(label="Zone 1 alarm")
  zone2: RS_LATCH(label="Zone 2 alarm")
  either: OR(label="Pre-alarm")
  both: AND(label="Confirmed fire")
  notAbort: NOT(label="Not aborted")
  countLogic: AND(label="Counting down")
  countdown: TON(label="Countdown", duration=10000)
  fire: OR(label="Release demand")
  released: RS_LATCH(label="Agent released")
  bell: OUTPUT(label="Pre-alarm bell")
  evacuate: OUTPUT(label="Evacuate horn/strobe")
  release: OUTPUT(label="Release solenoid")
  det1.Q -> zone1.S
  reset.Q -> zone1.R
  det2.Q -> zone2.S
  reset.Q -> zone2.R
  zone1.Q -> either.A
  zone2.Q -> either.B
  zone1.Q -> both.A
  zone2.Q -> both.B
  abort.Q -> notAbort.A
  both.Q -> countLogic.A
  notAbort.Q -> countLogic.B
  countLogic.Q -> countdown.A
  countdown.Q -> fire.A
  manual.Q -> fire.B
  fire.Q -> released.S
  reset.Q -> released.R
  either.Q -> bell.A
  both.Q -> evacuate.A
  released.Q -> release.A
}`,
    inputs: [
      { id: 'det1', type: 'INPUT', label: 'Detector 1', device: 'Smoke detector, zone 1' },
      { id: 'det2', type: 'INPUT', label: 'Detector 2', device: 'Smoke detector, zone 2' },
      { id: 'abort', type: 'INPUT', label: 'Abort (hold)', device: 'Hold-to-abort switch at the exit' },
      { id: 'manual', type: 'INPUT', label: 'Manual release', device: 'Break-glass release station' },
      { id: 'reset', type: 'INPUT', label: 'Reset', device: 'Key switch on the panel' },
    ],
    outputs: [
      { id: 'bell', type: 'OUTPUT', label: 'Pre-alarm bell', device: 'Bell' },
      { id: 'evacuate', type: 'OUTPUT', label: 'Evacuate horn/strobe', device: 'Horn and strobe' },
      { id: 'release', type: 'OUTPUT', label: 'Release solenoid', device: 'Agent cylinder actuator' },
    ],
    tryIt: ['Pulse Detector 1: pre-alarm only.', 'Pulse Detector 2: evacuate and a 10 s countdown.', 'Hold Abort to stop the countdown; release it and the countdown starts again.'],
    steps: [
      { title: 'Latch detectors', text: 'One alarm per zone.' },
      { title: 'Double knock', text: 'Both zones before the countdown.' },
      { title: 'Countdown with abort', text: 'Time to evacuate.' },
      { title: 'Manual release', text: 'Bypasses detectors and abort.' },
    ],
    mistakes: [
      'Releasing on a single detector: one faulty head empties the cylinders.',
      'An abort that latches, so the system never releases.',
      'No time for people to leave before release.',
    ],
    faq: [
      { q: 'Why two zones and not two detectors anywhere?', a: 'Cross-zoned detectors (each zone covering the whole room) make it very unlikely that two independent faults happen together.' },
      { q: 'What does abort do in real panels?', a: 'It depends on the region: hold-to-abort, restart the countdown on release, or extend it; local codes decide.' },
    ],
    blocks: ['RS_LATCH', 'TON', 'AND', 'OR', 'NOT'],
    challenges: ['door-alarm'],
    scenarios: [
      {
        name: 'Double knock with abort',
        steps: [
          { action: 'Detector 1', set: { det1: true }, waitMs: 200, expect: { bell: true, evacuate: false } },
          { action: 'Detector 1 clears', set: { det1: false }, waitMs: 5000, expect: { bell: true, release: false } },
          { action: 'Detector 2', set: { det2: true }, waitMs: 200, expect: { evacuate: true } },
          { action: 'Countdown 5 s', set: { det2: false }, waitMs: 5000, expect: { release: false } },
          { action: 'Abort held', set: { abort: true }, waitMs: 8000, expect: { release: false, evacuate: true } },
          { action: 'Abort released: countdown restarts', set: { abort: false }, waitMs: 8000, expect: { release: false } },
          { action: 'Released', waitMs: 2500, expect: { release: true } },
          { action: 'Reset', set: { reset: true }, waitMs: 200, expect: { release: false, bell: false, evacuate: false } },
          { action: 'Detector 2 alone', set: { reset: false, det2: true }, waitMs: 200, expect: { bell: true, evacuate: false } },
        ],
      },
      {
        name: 'Manual release',
        steps: [{ action: 'Break glass', set: { reset: false, abort: true, manual: true }, waitMs: 200, expect: { release: true } }],
      },
    ],
  },
  {
    slug: 'intermittent-windscreen-wiper-logic',
    title: 'Intermittent windscreen wiper logic with washer after-wipe',
    description: 'Wiper control as a logic exercise: intermittent mode wipes once every few seconds, continuous mode wipes non-stop, and the washer adds wipes after spraying.',
    answer:
      'In intermittent mode, a cycle timer runs the wiper for one sweep and then pauses. In continuous mode the wiper runs all the time. Pressing the washer sprays fluid and runs the wiper, and an off-delay keeps the wiper going for a few seconds after release to clear the screen.',
    level: 'beginner',
    explanation: `- **Intermittent**: a pulse generator with **1 s on** (one sweep) and **4 s off** (the pause).
- **Continuous**: wiper always on.
- **Washer**: pump while the button is held; wiper during and for **3 s** after (off-delay).
- **Wiper** = continuous OR (intermittent AND pulse) OR washer after-wipe.

Real wiper motors have a **park switch** that keeps the motor running until the blades reach their rest position, whatever the control says; it is a seal-in through a cam contact.`,
    circuit: `circuit "Intermittent wiper" version 1 {
  intMode: INPUT(label="Intermittent")
  contMode: INPUT(label="Continuous")
  washer: INPUT(label="Washer button")
  interval: CLOCK(label="Sweep 1 s, pause 4 s", onTime=1000, offTime=4000)
  intLogic: AND(label="Intermittent sweep")
  afterWipe: TOF(label="After-wipe", duration=3000)
  sweep: OR(label="Mode sweeps")
  wiperLogic: OR(label="Wiper")
  wiper: OUTPUT(label="Wiper motor")
  pump: OUTPUT(label="Washer pump")
  intMode.Q -> intLogic.A
  interval.Q -> intLogic.B
  washer.Q -> afterWipe.A
  contMode.Q -> sweep.A
  intLogic.Q -> sweep.B
  sweep.Q -> wiperLogic.A
  afterWipe.Q -> wiperLogic.B
  wiperLogic.Q -> wiper.A
  washer.Q -> pump.A
}`,
    inputs: [
      { id: 'intMode', type: 'INPUT', label: 'Intermittent', device: 'Stalk position' },
      { id: 'contMode', type: 'INPUT', label: 'Continuous', device: 'Stalk position' },
      { id: 'washer', type: 'INPUT', label: 'Washer button', device: 'Stalk push' },
    ],
    outputs: [
      { id: 'wiper', type: 'OUTPUT', label: 'Wiper motor', device: 'Wiper motor relay' },
      { id: 'pump', type: 'OUTPUT', label: 'Washer pump', device: 'Washer pump' },
    ],
    tryIt: ['Press Run and switch Intermittent ON: a sweep every 5 s.', 'Press and release the washer: three more seconds of wiping.', 'Switch Continuous ON.'],
    steps: [
      { title: 'Intermittent', text: 'Pulse generator: sweep, pause.' },
      { title: 'Continuous', text: 'Direct.' },
      { title: 'Washer', text: 'Pump while held, wipe after with an off-delay.' },
    ],
    mistakes: [
      'Cutting the motor mid-sweep: the blades stop in the driver\'s view (use a park switch).',
      'Spraying without wiping.',
    ],
    faq: [
      { q: 'How is the interval adjusted?', a: 'With a potentiometer that sets the pause time, or automatically by a rain sensor.' },
      { q: 'How does the park switch work?', a: 'A cam contact on the motor closes everywhere except at the rest position; it keeps the motor powered until the blades are parked.' },
    ],
    blocks: ['CLOCK', 'TOF', 'AND', 'OR'],
    challenges: ['flashing-beacon', 'delayed-fan'],
    scenarios: [
      {
        name: 'Modes and washer',
        steps: [
          { action: 'Off', waitMs: 1000, expect: { wiper: false } },
          { action: 'Intermittent', set: { intMode: true }, waitMs: 15000, during: [{ id: 'wiper', onShare: [0.1, 0.3], minChanges: 4 }] },
          { action: 'Wash during intermittent', set: { intMode: false, washer: true }, waitMs: 1000, expect: { wiper: true, pump: true } },
          { action: 'Released: after-wipe', set: { washer: false }, waitMs: 2500, expect: { wiper: true, pump: false } },
          { action: 'After-wipe over', waitMs: 1000, expect: { wiper: false } },
          { action: 'Continuous', set: { contMode: true }, waitMs: 6000, during: [{ id: 'wiper', onShare: [1, 1] }] },
        ],
      },
    ],
  },
  {
    slug: 'hotel-key-card-energy-saver',
    title: 'Hotel key card energy saver: room power with a delay, AC off when the window opens',
    description: 'Room control logic: the key card switches lights and sockets, power stays on 10 s after the card is removed, AC stops with an open window. Building automation.',
    answer:
      'Use the key card holder as an occupancy signal. Inserting the card switches on the room circuits; removing it starts an off-delay before they switch off, giving the guest time to leave. Air conditioning runs only with the card present and the balcony door closed, and switches to a setback mode otherwise.',
    level: 'beginner',
    explanation: `- **Room power** (lights, sockets) = off-delay of **10 s** on the card (typically 15–60 s).
- **Welcome light**: the entrance light comes on with the card.
- **AC comfort** = room power AND window closed; otherwise **AC setback** (temperature held in a wide band so the room does not get too hot or too cold).
- Minibar fridge and one socket for charging are usually not switched.

The weakness is cheap "any card" tricks; card holders that read the room card, or room occupancy sensors (PIR or radar), close that gap.`,
    circuit: `circuit "Key card energy saver" version 1 {
  card: INPUT(label="Key card inserted")
  window: INPUT(label="Balcony door open")
  roomOn: TOF(label="Power off delay", duration=10000)
  closed: NOT(label="Door closed")
  comfortLogic: AND(label="AC comfort")
  notComfort: NOT(label="Not comfort")
  power: OUTPUT(label="Room power")
  comfort: OUTPUT(label="AC comfort mode")
  setback: OUTPUT(label="AC setback mode")
  card.Q -> roomOn.A
  window.Q -> closed.A
  roomOn.Q -> comfortLogic.A
  closed.Q -> comfortLogic.B
  comfortLogic.Q -> notComfort.A
  roomOn.Q -> power.A
  comfortLogic.Q -> comfort.A
  notComfort.Q -> setback.A
}`,
    inputs: [
      { id: 'card', type: 'INPUT', label: 'Key card inserted', device: 'Card holder switch' },
      { id: 'window', type: 'INPUT', label: 'Balcony door open', device: 'Door contact' },
    ],
    outputs: [
      { id: 'power', type: 'OUTPUT', label: 'Room power', device: 'Lighting and socket contactor' },
      { id: 'comfort', type: 'OUTPUT', label: 'AC comfort mode', device: 'Fan coil controller' },
      { id: 'setback', type: 'OUTPUT', label: 'AC setback mode', device: 'Fan coil controller' },
    ],
    tryIt: ['Press Run and insert the card: power and AC comfort.', 'Open the balcony door: AC to setback.', 'Remove the card: power stays 10 s.'],
    steps: [
      { title: 'Card = occupied', text: 'Switches the room circuits.' },
      { title: 'Off-delay', text: 'Time to leave the room.' },
      { title: 'AC interlock', text: 'Setback when unoccupied or the door is open.' },
    ],
    mistakes: [
      'Switching off every socket, so guests cannot charge phones while out.',
      'No delay: the room goes dark while the guest is still picking up bags.',
      'Turning AC fully off instead of setback in hot climates, which causes humidity and mould.',
    ],
    faq: [
      { q: 'Can I detect occupancy without a card?', a: 'Yes, with PIR or radar sensors combined with the door contact ("door closed and motion seen since" means someone is inside).' },
      { q: 'Should the delay be longer?', a: 'Often 15–60 s; long enough to leave, short enough to save energy.' },
    ],
    blocks: ['TOF', 'AND', 'NOT'],
    challenges: ['stairwell-light'],
    never: [{ when: { comfort: true, setback: true }, message: 'Comfort and setback together' }],
    scenarios: [
      {
        name: 'Guest stay',
        steps: [
          { action: 'Empty room', waitMs: 500, expect: { power: false, setback: true, comfort: false } },
          { action: 'Card in', set: { card: true }, waitMs: 300, expect: { power: true, comfort: true, setback: false } },
          { action: 'Balcony door open', set: { window: true }, waitMs: 300, expect: { comfort: false, setback: true, power: true } },
          { action: 'Door closed', set: { window: false }, waitMs: 300, expect: { comfort: true } },
          { action: 'Card out, 8 s', set: { card: false }, waitMs: 8000, expect: { power: true } },
          { action: '11 s', waitMs: 3000, expect: { power: false, setback: true } },
        ],
      },
    ],
  },
  {
    slug: 'pallet-stretch-wrapper-sequence',
    title: 'Pallet stretch wrapper sequence: bottom wraps, carriage up, top wraps, down',
    description: 'Turntable stretch wrapper logic: count turntable revolutions at the bottom, raise the film carriage to the top of the load, wrap again, lower and cut.',
    answer:
      'Rotate the turntable and count revolutions with a sensor. After the bottom wraps, drive the film carriage up until its photo-eye no longer sees the load (top reached), count the top wraps, then drive the carriage down to the bottom while still rotating, and finish with a film cut.',
    level: 'advanced',
    explanation: `| Phase | Action | Ends when |
|---|---|---|
| Bottom | Rotate | 2 revolutions |
| Up | Rotate, carriage up | Photo-eye above the load |
| Top | Rotate | 2 more revolutions |
| Down | Rotate, carriage down | Carriage at bottom |
| Cut | Film cut pulse | 1 s |

- Two counters count the turntable sensor: one from the start (bottom wraps), one only after the top has been reached.
- The **top reached** latch remembers the photo-eye, because the eye sees the load again as soon as the carriage comes down.`,
    circuit: `circuit "Stretch wrapper" version 1 {
  start: INPUT(label="Start")
  pallet: INPUT(label="Pallet on turntable", value=true)
  turn: INPUT(label="Turntable revolution sensor")
  aboveLoad: INPUT(label="Carriage above load")
  bottom: INPUT(label="Carriage at bottom", value=true)
  ready: AND(label="Pallet, carriage down")
  canStart: AND(label="Start allowed")
  finish: SCAN_DELAY(label="Wrap finished")
  cycle: RS_LATCH(label="Wrapping")
  idle: NOT(label="Not wrapping")
  bottomWraps: COUNTER(label="Bottom wraps", limit=2)
  reachTop: AND(label="Top reached")
  atTop: RS_LATCH(label="Top reached (memory)")
  notTop: NOT(label="Top not reached")
  upLogic: AND(label="Carriage up")
  topTurn: AND(label="Revolution at top")
  topWraps: COUNTER(label="Top wraps", limit=2)
  notBottom: NOT(label="Not at bottom")
  downLogic: AND(label="Carriage down")
  doneLogic: AND(label="Down after top wraps")
  cutPulse: PULSE_TIMER(label="Film cut", duration=1000)
  turntable: OUTPUT(label="Turntable")
  up: OUTPUT(label="Carriage up")
  down: OUTPUT(label="Carriage down")
  cut: OUTPUT(label="Film cut")
  pallet.Q -> ready.A
  bottom.Q -> ready.B
  start.Q -> canStart.A
  ready.Q -> canStart.B
  doneLogic.Q -> finish.A
  canStart.Q -> cycle.S
  finish.Q -> cycle.R
  cycle.Q -> idle.A
  turn.Q -> bottomWraps.CU
  idle.Q -> bottomWraps.R
  bottomWraps.Q -> reachTop.A
  aboveLoad.Q -> reachTop.B
  reachTop.Q -> atTop.S
  idle.Q -> atTop.R
  atTop.Q -> notTop.A
  bottomWraps.Q -> upLogic.A
  notTop.Q -> upLogic.B
  turn.Q -> topTurn.A
  atTop.Q -> topTurn.B
  topTurn.Q -> topWraps.CU
  idle.Q -> topWraps.R
  bottom.Q -> notBottom.A
  topWraps.Q -> downLogic.A
  notBottom.Q -> downLogic.B
  topWraps.Q -> doneLogic.A
  bottom.Q -> doneLogic.B
  doneLogic.Q -> cutPulse.A
  cycle.Q -> turntable.A
  upLogic.Q -> up.A
  downLogic.Q -> down.A
  cutPulse.Q -> cut.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start', device: 'Push button or pallet arrival' },
      { id: 'pallet', type: 'INPUT', label: 'Pallet on turntable', device: 'Photo-eye' },
      { id: 'turn', type: 'INPUT', label: 'Turntable revolution sensor', device: 'Proximity sensor, one pulse per turn' },
      { id: 'aboveLoad', type: 'INPUT', label: 'Carriage above load', device: 'Photo-eye on the film carriage' },
      { id: 'bottom', type: 'INPUT', label: 'Carriage at bottom', device: 'Limit switch' },
    ],
    outputs: [
      { id: 'turntable', type: 'OUTPUT', label: 'Turntable', device: 'Turntable motor' },
      { id: 'up', type: 'OUTPUT', label: 'Carriage up', device: 'Carriage motor up' },
      { id: 'down', type: 'OUTPUT', label: 'Carriage down', device: 'Carriage motor down' },
      { id: 'cut', type: 'OUTPUT', label: 'Film cut', device: 'Cut and clamp' },
    ],
    tryIt: ['Switch to "Function blocks", pulse Start, then pulse the revolution sensor twice: the carriage rises.', 'Switch Carriage at bottom OFF and Carriage above load ON: the carriage stops; pulse two more revolutions.', 'It drives down; switch Carriage at bottom ON: cut.'],
    steps: [
      { title: 'Bottom wraps', text: 'Count revolutions.' },
      { title: 'Find the top', text: 'Carriage up until the eye clears the load; remember it.' },
      { title: 'Top wraps', text: 'A second counter.' },
      { title: 'Down and cut', text: 'Then end the cycle.' },
    ],
    mistakes: [
      'Using the photo-eye directly as the "at top" condition: it changes as soon as the carriage moves down.',
      'Stopping the turntable at a random position, so the film tail is in the wrong place (real machines stop at a home position).',
      'No pallet check, so the wrapper spins film around nothing.',
    ],
    faq: [
      { q: 'How is film tension controlled?', a: 'A powered pre-stretch unit stretches the film 150–300 % between two rollers at different speeds; the carriage speed sets the overlap of the spiral.' },
      { q: 'Can the carriage travel speed set the overlap?', a: 'Yes: overlap depends on carriage speed relative to turntable speed; both are usually set on drives.' },
    ],
    blocks: ['COUNTER', 'RS_LATCH', 'PULSE_TIMER', 'SCAN_DELAY', 'AND', 'NOT'],
    challenges: ['batch-counter'],
    never: [{ when: { up: true, down: true }, message: 'Carriage up and down together' }],
    scenarios: [
      {
        name: 'Wrap a pallet',
        steps: [
          { action: 'Start', set: { pallet: true, bottom: true, start: true }, waitMs: 200, expect: { turntable: true, up: false } },
          { action: 'Release Start', set: { start: false }, waitMs: 100 },
          ...pulses('turn', 1, 'Revolution'),
          { action: 'One bottom wrap', waitMs: 100, expect: { up: false } },
          ...pulses('turn', 1, 'Revolution'),
          { action: 'Two bottom wraps: carriage up', waitMs: 100, expect: { up: true } },
          { action: 'Carriage leaves the bottom', set: { bottom: false }, waitMs: 500, expect: { up: true, down: false } },
          { action: 'Above the load', set: { aboveLoad: true }, waitMs: 200, expect: { up: false } },
          ...pulses('turn', 1, 'Revolution'),
          { action: 'One top wrap', waitMs: 100, expect: { down: false } },
          ...pulses('turn', 1, 'Revolution'),
          { action: 'Two top wraps: down', waitMs: 100, expect: { down: true, turntable: true } },
          { action: 'Eye sees the load again', set: { aboveLoad: false }, waitMs: 500, expect: { down: true, up: false } },
          { action: 'At bottom: cut and stop', set: { bottom: true }, waitMs: 300, expect: { down: false, cut: true, turntable: false } },
          { action: 'Cut over', waitMs: 1000, expect: { cut: false } },
          { action: 'Next pallet starts from the beginning', set: { start: true }, waitMs: 200, expect: { turntable: true, up: false } },
          { action: 'Release Start', set: { start: false }, waitMs: 100 },
          ...pulses('turn', 2, 'Revolution'),
          { action: 'Bottom wraps again: carriage up', waitMs: 100, expect: { up: true, down: false } },
        ],
      },
      {
        name: 'No pallet',
        steps: [{ action: 'Start without a pallet', set: { pallet: false, start: true }, waitMs: 300, expect: { turntable: false } }],
      },
    ],
  },
];
