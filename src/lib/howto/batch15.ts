import type { HowTo } from './types.ts';

/** Fifteenth batch: industrial machines, test benches and monitoring. Verified by tests/howto.test.ts. */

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

export const HOW_TOS_BATCH_15: HowTo[] = [
  {
    slug: 'dust-collector-pulse-jet-filter-cleaning',
    title: 'Dust collector pulse-jet cleaning: fire the valves row by row on high ΔP',
    description: 'Clean bag filters with compressed-air pulses, one valve row after another, only while the filter pressure drop is high. Sequencer logic with a counter.',
    answer:
      'Measure the pressure drop across the filter bags. When it rises above the upper limit, start cleaning: every interval, fire a short compressed-air pulse into the next row of bags, cycling through the rows, until the pressure drop is back below the lower limit.',
    level: 'intermediate',
    explanation: `- **Cleaning demand**: hysteresis on the filter ΔP, on at **1500 Pa**, off at **1000 Pa** (on-demand cleaning saves compressed air and bag life).
- **Clean** = fan running AND demand.
- **Pulse clock**: 0.2 s pulse every second in the demo (typically 100 ms every 10–30 s).
- A **counter** counts the pulses: pulse 1 goes to row 1, pulse 2 to row 2, pulse 3 to row 3, then the counter resets after the third pulse and the sequence starts again.

Firing one row at a time keeps the compressed-air demand low and leaves most bags filtering. Many collectors also do an "off-line clean" for a few minutes after the fan stops.`,
    circuit: `circuit "Pulse-jet cleaning" version 1 {
  fan: INPUT(label="Fan running")
  dp: ANALOG_INPUT(label="Filter ΔP (Pa)", value=800)
  demand: ANALOG_DIFFERENTIAL(label="Clean: on 1500 / off 1000", onThreshold=1500, offThreshold=1000)
  clean: AND(label="Cleaning")
  clock: CLOCK(label="Pulse interval", onTime=200, offTime=800)
  pulse: AND(label="Pulse")
  rowCount: COUNTER(label="Row", limit=3)
  notPulse: NOT(label="Between pulses")
  wrapLogic: AND(label="After the last row")
  wrap: SCAN_DELAY(label="Restart at row 1")
  one: ANALOG_CONSTANT(label="Row 1", value=1)
  two: ANALOG_CONSTANT(label="Row 2", value=2)
  three: ANALOG_CONSTANT(label="Row 3", value=3)
  isRow1: ANALOG_COMPARATOR(label="Row = 1", operation="eq")
  isRow2: ANALOG_COMPARATOR(label="Row = 2", operation="eq")
  isRow3: ANALOG_COMPARATOR(label="Row = 3", operation="eq")
  fire1: AND(label="Fire row 1")
  fire2: AND(label="Fire row 2")
  fire3: AND(label="Fire row 3")
  valve1: OUTPUT(label="Valve row 1")
  valve2: OUTPUT(label="Valve row 2")
  valve3: OUTPUT(label="Valve row 3")
  cleaning: OUTPUT(label="Cleaning active")
  dp.Q -> demand.A
  fan.Q -> clean.A
  demand.Q -> clean.B
  clean.Q -> pulse.A
  clock.Q -> pulse.B
  pulse.Q -> rowCount.CU
  pulse.Q -> notPulse.A
  rowCount.Q -> wrapLogic.A
  notPulse.Q -> wrapLogic.B
  wrapLogic.Q -> wrap.A
  wrap.Q -> rowCount.R
  rowCount.CV -> isRow1.A
  one.Q -> isRow1.B
  rowCount.CV -> isRow2.A
  two.Q -> isRow2.B
  rowCount.CV -> isRow3.A
  three.Q -> isRow3.B
  pulse.Q -> fire1.A
  isRow1.Q -> fire1.B
  pulse.Q -> fire2.A
  isRow2.Q -> fire2.B
  pulse.Q -> fire3.A
  isRow3.Q -> fire3.B
  fire1.Q -> valve1.A
  fire2.Q -> valve2.A
  fire3.Q -> valve3.A
  clean.Q -> cleaning.A
}`,
    inputs: [
      { id: 'fan', type: 'INPUT', label: 'Fan running', device: 'Fan motor feedback' },
      { id: 'dp', type: 'ANALOG_INPUT', label: 'Filter ΔP (Pa)', device: 'Differential pressure transmitter across the bags' },
    ],
    outputs: [
      { id: 'valve1', type: 'OUTPUT', label: 'Valve row 1', device: 'Diaphragm pulse valve' },
      { id: 'valve2', type: 'OUTPUT', label: 'Valve row 2', device: 'Diaphragm pulse valve' },
      { id: 'valve3', type: 'OUTPUT', label: 'Valve row 3', device: 'Diaphragm pulse valve' },
      { id: 'cleaning', type: 'OUTPUT', label: 'Cleaning active', device: 'Indicator' },
    ],
    tryIt: ['Press Run, switch Fan running ON and set ΔP to 1600 Pa.', 'Watch the three valves fire one after another.', 'Lower ΔP to 900 Pa: cleaning stops.'],
    steps: [
      { title: 'Clean on demand', text: 'Hysteresis on the filter ΔP.' },
      { title: 'Pulse clock', text: 'Short pulse every interval.' },
      { title: 'Count the rows', text: 'Counter value selects the valve.' },
      { title: 'Wrap around', text: 'Reset after the last row.' },
    ],
    mistakes: [
      'Cleaning continuously on a timer: wastes air and wears the bags.',
      'Firing all rows at once: the air header pressure collapses and cleaning is weak.',
      'Pulses that are too long; 50–150 ms is typical, longer only wastes air.',
    ],
    faq: [
      { q: 'What ΔP values are typical?', a: 'Often 800–1500 Pa for bag filters; the manufacturer gives the range. A ΔP that stays high after cleaning means blinded bags.' },
      { q: 'How do I scale to 20 rows?', a: 'Same counter pattern with a higher limit, or a sequencer card. Many collectors use a dedicated sequencer timer board.' },
    ],
    blocks: ['COUNTER', 'CLOCK', 'ANALOG_DIFFERENTIAL', 'ANALOG_COMPARATOR', 'SCAN_DELAY', 'AND'],
    challenges: ['flashing-beacon', 'batch-counter'],
    never: [
      { when: { valve1: true, valve2: true }, message: 'Two rows fired together' },
      { when: { valve2: true, valve3: true }, message: 'Two rows fired together' },
      { when: { valve1: true, valve3: true }, message: 'Two rows fired together' },
    ],
    scenarios: [
      {
        name: 'Clean on demand',
        steps: [
          { action: 'Fan running, clean filter', set: { fan: true, dp: 800 }, waitMs: 3000, expect: { cleaning: false }, during: [{ id: 'valve1', onShare: [0, 0] }] },
          {
            action: 'ΔP 1600 Pa for 9 s',
            set: { dp: 1600 },
            waitMs: 9000,
            expect: { cleaning: true },
            during: [
              { id: 'valve1', onShare: [0.05, 0.12], minChanges: 4 },
              { id: 'valve2', onShare: [0.05, 0.12], minChanges: 4 },
              { id: 'valve3', onShare: [0.05, 0.12], minChanges: 4 },
            ],
          },
          { action: 'ΔP 1200 Pa: keep cleaning', set: { dp: 1200 }, waitMs: 3000, expect: { cleaning: true } },
          { action: 'ΔP 900 Pa: stop', set: { dp: 900 }, waitMs: 3000, expect: { cleaning: false }, during: [{ id: 'valve2', onShare: [0, 0.1] }] },
          { action: 'Fan stopped with high ΔP', set: { fan: false, dp: 1600 }, waitMs: 3000, expect: { cleaning: false, valve1: false, valve2: false, valve3: false } },
        ],
      },
    ],
  },
  {
    slug: 'palletizer-layer-and-pallet-counter',
    title: 'Palletizer logic: count bags per layer and layers per pallet',
    description: 'Two cascaded counters: 5 bags make a layer (push the layer), 4 layers make a full pallet (stop the infeed until it is removed). PLC logic you can run.',
    answer:
      'Count bags with a first counter; when it reaches the bags per layer, push the layer onto the pallet, count one layer on a second counter and reset the bag counter. When the layer counter reaches the layers per pallet, stop the infeed until the full pallet has been taken away.',
    level: 'beginner',
    explanation: `- **Bag counter** (limit 5): its done bit gives a **layer push** pulse and counts one layer; it resets itself on the next scan.
- **Layer counter** (limit 4): its done bit is **pallet full**, which stops the **infeed conveyor**.
- **Pallet removed** resets the layer counter.

Cascading counters (the done bit of one is the count input of the next) is the standard way to count in groups: items per box, boxes per layer, layers per pallet.`,
    circuit: `circuit "Palletizer counters" version 1 {
  bag: INPUT(label="Bag sensor")
  removed: INPUT(label="Pallet removed")
  bags: COUNTER(label="Bags in layer", limit=5)
  clearBags: SCAN_DELAY(label="Next layer")
  layers: COUNTER(label="Layers on pallet", limit=4)
  push: PULSE_TIMER(label="Layer push", duration=1000)
  notFull: NOT(label="Room on pallet")
  pusher: OUTPUT(label="Layer pusher")
  infeed: OUTPUT(label="Infeed conveyor")
  full: OUTPUT(label="Pallet full")
  bagCount: ANALOG_OUTPUT(label="Bags in layer")
  layerCount: ANALOG_OUTPUT(label="Layers")
  bag.Q -> bags.CU
  bags.Q -> clearBags.A
  clearBags.Q -> bags.R
  bags.Q -> layers.CU
  removed.Q -> layers.R
  bags.Q -> push.A
  layers.Q -> notFull.A
  push.Q -> pusher.A
  notFull.Q -> infeed.A
  layers.Q -> full.A
  bags.CV -> bagCount.A
  layers.CV -> layerCount.A
}`,
    inputs: [
      { id: 'bag', type: 'INPUT', label: 'Bag sensor', device: 'Photo-eye on the infeed' },
      { id: 'removed', type: 'INPUT', label: 'Pallet removed', device: 'Forklift pickup / pallet sensor clear' },
    ],
    outputs: [
      { id: 'pusher', type: 'OUTPUT', label: 'Layer pusher', device: 'Layer push cylinder' },
      { id: 'infeed', type: 'OUTPUT', label: 'Infeed conveyor', device: 'Conveyor motor' },
      { id: 'full', type: 'OUTPUT', label: 'Pallet full', device: 'Lamp / signal to the forklift' },
      { id: 'bagCount', type: 'ANALOG_OUTPUT', label: 'Bags in layer', device: 'HMI' },
      { id: 'layerCount', type: 'ANALOG_OUTPUT', label: 'Layers', device: 'HMI' },
    ],
    tryIt: ['Switch to "Function blocks" and pulse the bag sensor 5 times: the layer is pushed.', 'Repeat until 4 layers: the infeed stops.', 'Pulse Pallet removed.'],
    steps: [
      { title: 'Count bags', text: 'Limit = bags per layer.' },
      { title: 'Cascade', text: 'The layer done bit counts a layer and resets the bag counter.' },
      { title: 'Stop when full', text: 'Layer limit stops the infeed.' },
    ],
    mistakes: [
      'Resetting the bag counter in the same scan as its done bit is used, so the layer is never counted.',
      'Counting a bag twice because the sensor flickers (debounce it).',
      'No way to correct the count after a jam; give the operator a reset or manual adjust.',
    ],
    faq: [
      { q: 'How do I change the pattern per layer?', a: 'Many palletizers alternate layer patterns (rotated bags) to interlock the stack; use the layer count (odd/even) to choose the pattern.' },
      { q: 'What about partial pallets at the end of an order?', a: 'Add an "end of order" button that pushes the incomplete layer and signals pallet full.' },
    ],
    blocks: ['COUNTER', 'PULSE_TIMER', 'SCAN_DELAY', 'NOT'],
    challenges: ['batch-counter'],
    scenarios: [
      {
        name: 'Fill a pallet',
        steps: [
          { action: 'Empty', waitMs: 200, expect: { infeed: true, full: false, layerCount: 0 } },
          ...pulses('bag', 4, 'Bag'),
          { action: 'Four bags', waitMs: 100, expect: { bagCount: 4, pusher: false, layerCount: 0 } },
          ...pulses('bag', 1, 'Bag'),
          { action: 'Layer 1 complete', waitMs: 100, expect: { pusher: true, bagCount: 0, layerCount: 1 } },
          { action: 'Push over', waitMs: 1000, expect: { pusher: false } },
          ...pulses('bag', 15, 'Bag'),
          { action: 'Pallet full', waitMs: 100, expect: { layerCount: 4, full: true, infeed: false } },
          { action: 'Pallet removed', set: { removed: true }, waitMs: 200, expect: { layerCount: 0, full: false, infeed: true } },
          { action: 'Next pallet', set: { removed: false }, waitMs: 100 },
          ...pulses('bag', 5, 'Bag'),
          { action: 'First layer of the next pallet', waitMs: 100, expect: { layerCount: 1 } },
        ],
      },
    ],
  },
  {
    slug: 'spray-booth-airflow-interlock-purge',
    title: 'Spray booth interlock: no spraying until airflow is proven and purged',
    description: 'Paint booth safety logic: the spray gun air is enabled only after the exhaust fan has proven airflow for a purge time, and cut instantly if airflow fails.',
    answer:
      'Start the exhaust fan and wait for the airflow switch to prove flow. Only after flow has been proven continuously for a purge time is the spray gun air enabled. If airflow is lost at any time, cut the spray air immediately, raise an alarm if it stays lost, and start the purge again when flow returns.',
    level: 'beginner',
    explanation: `- **Purge** = on-delay of **5 s** on (fan AND airflow proven). In practice the purge clears several booth volumes of solvent vapour.
- **Spray enable** = purge complete. Because the purge timer's input includes the airflow, losing airflow drops the enable at once and restarts the purge.
- **Airflow fault** = fan on AND no airflow for **3 s**.

This permissive pattern (proven condition held for a time before allowing a hazardous action) is the same as in burner purges and fume cupboards. Real booths follow fire codes (for example NFPA 33) and use certified interlocks.`,
    circuit: `circuit "Spray booth interlock" version 1 {
  fanSwitch: INPUT(label="Exhaust fan ON")
  airflow: INPUT(label="Airflow proven")
  flowing: AND(label="Fan with airflow")
  purge: TON(label="Purge time", duration=5000)
  noFlow: NOT(label="No airflow")
  flowLost: AND(label="Fan without airflow")
  faultDelay: TON(label="Airflow fault delay", duration=3000)
  fan: OUTPUT(label="Exhaust fan")
  sprayAir: OUTPUT(label="Spray gun air")
  fault: OUTPUT(label="Airflow fault")
  fanSwitch.Q -> flowing.A
  airflow.Q -> flowing.B
  flowing.Q -> purge.A
  airflow.Q -> noFlow.A
  fanSwitch.Q -> flowLost.A
  noFlow.Q -> flowLost.B
  flowLost.Q -> faultDelay.A
  fanSwitch.Q -> fan.A
  purge.Q -> sprayAir.A
  faultDelay.Q -> fault.A
}`,
    inputs: [
      { id: 'fanSwitch', type: 'INPUT', label: 'Exhaust fan ON', device: 'Booth control switch' },
      { id: 'airflow', type: 'INPUT', label: 'Airflow proven', device: 'Differential pressure or airflow switch in the exhaust' },
    ],
    outputs: [
      { id: 'fan', type: 'OUTPUT', label: 'Exhaust fan', device: 'Fan contactor' },
      { id: 'sprayAir', type: 'OUTPUT', label: 'Spray gun air', device: 'Solenoid valve on the gun air supply' },
      { id: 'fault', type: 'OUTPUT', label: 'Airflow fault', device: 'Alarm' },
    ],
    tryIt: ['Switch the fan ON and Airflow proven ON: spray air after 5 s.', 'Switch Airflow proven OFF: spray air cuts at once, fault after 3 s.'],
    steps: [
      { title: 'Prove airflow', text: 'From a real flow or pressure switch, not the fan contactor.' },
      { title: 'Purge', text: 'Airflow held for a time.' },
      { title: 'Enable spraying', text: 'Drop instantly on airflow loss.' },
    ],
    mistakes: [
      'Using the fan contactor as proof of airflow (a broken belt still shows the motor running).',
      'A latching enable that stays on after airflow loss.',
      'No purge after airflow returns.',
    ],
    faq: [
      { q: 'What does the purge achieve?', a: 'It clears flammable vapour from the booth and ductwork before an ignition source (or more vapour) is introduced.' },
      { q: 'Should the fan run on after spraying?', a: 'Yes, many codes require the exhaust to keep running for a period after spraying stops; add an off-delay on the fan.' },
    ],
    blocks: ['TON', 'AND', 'NOT'],
    challenges: ['star-delta'],
    scenarios: [
      {
        name: 'Purge and airflow loss',
        steps: [
          { action: 'Fan on, proving', set: { fanSwitch: true, airflow: false }, waitMs: 1000, expect: { fan: true, sprayAir: false, fault: false } },
          { action: 'Airflow proven, purging', set: { airflow: true }, waitMs: 3000, expect: { sprayAir: false } },
          { action: 'Purge complete', waitMs: 2500, expect: { sprayAir: true } },
          { action: 'Airflow lost', set: { airflow: false }, waitMs: 200, expect: { sprayAir: false, fault: false } },
          { action: 'Still lost', waitMs: 3000, expect: { fault: true } },
          { action: 'Airflow back: purge again', set: { airflow: true }, waitMs: 3000, expect: { sprayAir: false, fault: false } },
          { action: 'Purged', waitMs: 2500, expect: { sprayAir: true } },
          { action: 'Fan off', set: { fanSwitch: false }, waitMs: 3500, expect: { sprayAir: false, fan: false, fault: false } },
        ],
      },
    ],
  },
  {
    slug: 'cut-to-length-encoder-counting',
    title: 'Cut-to-length machine: count encoder pulses, stop, cut, repeat',
    description: 'Feed material while counting encoder pulses; at the set length stop the feed, fire the knife, reset and feed again, and stop after the batch quantity.',
    answer:
      'Count the encoder pulses from the feed roll: each pulse is a fixed length. When the count reaches the length setpoint, stop the feed and fire the knife for a set time; when the knife returns, reset the length counter, count one piece and feed again until the batch is complete.',
    level: 'intermediate',
    explanation: `- **Length counter** counts encoder pulses (here 10 mm each, limit 10 pulses = **100 mm**).
- **Feed** = run AND NOT at length AND NOT batch done.
- **Knife**: a 1 s pulse when the length is reached; its falling edge resets the length counter (through a one-scan delay).
- **Piece counter** (limit 3) counts the cuts and stops the machine at the batch quantity; **Reset batch** clears it.

Real machines decelerate before the target to stop exactly, and use high-speed counter inputs because encoder pulses are far too fast for the normal scan.`,
    circuit: `circuit "Cut to length" version 1 {
  run: INPUT(label="Run")
  encoder: INPUT(label="Encoder pulse")
  resetBatch: INPUT(label="Reset batch")
  length: COUNTER(label="Length (pulses)", limit=10)
  knifeTime: PULSE_TIMER(label="Knife stroke", duration=1000)
  knifeBack: F_TRIG(label="Knife returned")
  nextPiece: SCAN_DELAY(label="Next piece")
  pieces: COUNTER(label="Pieces", limit=3)
  notAtLength: NOT(label="Not at length")
  notDone: NOT(label="Batch not done")
  feedOk: AND(label="Running, batch not done")
  feedLogic: AND(label="Feed")
  mm: MATH_EXPRESSION(label="Length in mm", expr="A * 10")
  feed: OUTPUT(label="Feed rolls")
  knife: OUTPUT(label="Knife")
  done: OUTPUT(label="Batch complete")
  lengthMm: ANALOG_OUTPUT(label="Length (mm)")
  pieceCount: ANALOG_OUTPUT(label="Pieces cut")
  encoder.Q -> length.CU
  nextPiece.Q -> length.R
  length.Q -> knifeTime.A
  knifeTime.Q -> knifeBack.A
  knifeBack.Q -> nextPiece.A
  knifeBack.Q -> pieces.CU
  resetBatch.Q -> pieces.R
  length.Q -> notAtLength.A
  pieces.Q -> notDone.A
  run.Q -> feedOk.A
  notDone.Q -> feedOk.B
  feedOk.Q -> feedLogic.A
  notAtLength.Q -> feedLogic.B
  length.CV -> mm.A
  feedLogic.Q -> feed.A
  knifeTime.Q -> knife.A
  pieces.Q -> done.A
  mm.Q -> lengthMm.A
  pieces.CV -> pieceCount.A
}`,
    inputs: [
      { id: 'run', type: 'INPUT', label: 'Run', device: 'Run switch' },
      { id: 'encoder', type: 'INPUT', label: 'Encoder pulse', device: 'Measuring wheel encoder (high-speed input)' },
      { id: 'resetBatch', type: 'INPUT', label: 'Reset batch', device: 'HMI button' },
    ],
    outputs: [
      { id: 'feed', type: 'OUTPUT', label: 'Feed rolls', device: 'Feed motor' },
      { id: 'knife', type: 'OUTPUT', label: 'Knife', device: 'Shear or flying knife valve' },
      { id: 'done', type: 'OUTPUT', label: 'Batch complete', device: 'Lamp' },
      { id: 'lengthMm', type: 'ANALOG_OUTPUT', label: 'Length (mm)', device: 'HMI' },
      { id: 'pieceCount', type: 'ANALOG_OUTPUT', label: 'Pieces cut', device: 'HMI' },
    ],
    tryIt: ['Switch to "Function blocks", switch Run ON and pulse Encoder 10 times: the feed stops and the knife fires.', 'After the knife returns, the length resets and the feed restarts.', 'After 3 pieces the batch is complete.'],
    steps: [
      { title: 'Count length', text: 'Encoder pulses × distance per pulse.' },
      { title: 'Stop and cut', text: 'At the setpoint, feed off and knife pulse.' },
      { title: 'Reset after the cut', text: 'On the knife\'s return.' },
      { title: 'Count pieces', text: 'Stop at the batch quantity.' },
    ],
    mistakes: [
      'Counting encoder pulses on a normal input that is slower than the pulses.',
      'Resetting the length before the knife has finished, so the feed restarts into the knife.',
      'Ignoring overrun: the material keeps moving a little after the feed stops; compensate or slow down first.',
    ],
    faq: [
      { q: 'How do I get the distance per pulse?', a: 'Wheel circumference ÷ pulses per revolution, for example 200 mm ÷ 1000 = 0.2 mm per pulse; calibrate by cutting and measuring.' },
      { q: 'What is a flying cut?', a: 'Cutting without stopping: the knife carriage synchronises with the material speed, cuts and returns. That needs motion control (cam or gear functions).' },
    ],
    blocks: ['COUNTER', 'PULSE_TIMER', 'F_TRIG', 'SCAN_DELAY', 'MATH_EXPRESSION', 'AND', 'NOT'],
    challenges: ['batch-counter'],
    never: [{ when: { feed: true, knife: true }, message: 'Feeding into the knife' }],
    scenarios: [
      {
        name: 'Three pieces',
        steps: [
          { action: 'Run', set: { run: true }, waitMs: 200, expect: { feed: true, lengthMm: 0 } },
          ...pulses('encoder', 5, 'Pulse'),
          { action: 'Half length', waitMs: 100, expect: { lengthMm: 50, feed: true } },
          ...pulses('encoder', 5, 'Pulse'),
          { action: 'At length: cut', waitMs: 300, expect: { feed: false, knife: true } },
          { action: 'Knife returned', waitMs: 900, expect: { knife: false, feed: true, lengthMm: 0, pieceCount: 1 } },
          ...pulses('encoder', 10, 'Pulse'),
          { action: 'Second cut', waitMs: 1300, expect: { pieceCount: 2, feed: true } },
          ...pulses('encoder', 10, 'Pulse'),
          { action: 'Third cut', waitMs: 1300, expect: { pieceCount: 3, done: true, feed: false } },
          { action: 'Reset batch', set: { resetBatch: true }, waitMs: 200, expect: { done: false, pieceCount: 0, feed: true } },
        ],
      },
    ],
  },
  {
    slug: 'hydraulic-power-unit-oil-temperature-filter-alarm',
    title: 'Hydraulic power unit control: oil heater, cooler fan, low level and filter alarm',
    description: 'HPU logic: no pump start with cold oil or low level, heater and cooler bands, and a clogged-filter alarm suppressed while the oil is cold. Live example.',
    answer:
      'Block the pump when the oil level is low or the oil is too cold to pump. Keep the oil in its working range with a heater band and a cooler fan band. Only alarm on the filter differential switch when the pump runs with warm oil, because cold, thick oil trips it falsely.',
    level: 'intermediate',
    explanation: `- **Pump** = request AND oil level OK AND oil ≥ **10 °C**.
- **Heater** on at ≤ **20 °C**, off at ≥ **25 °C**, never with low level (an exposed heater element overheats).
- **Cooler fan** on at ≥ **50 °C**, off at ≤ **45 °C**.
- **Filter clogged alarm** = filter switch AND pump running AND oil ≥ **30 °C**, for 3 s.`,
    circuit: `circuit "Hydraulic power unit" version 1 {
  request: INPUT(label="Pump request")
  lowLevel: INPUT(label="Oil level low")
  filterSw: INPUT(label="Filter ΔP switch")
  temp: ANALOG_INPUT(label="Oil °C", value=30)
  levelOk: NOT(label="Level OK")
  minTemp: ANALOG_CONSTANT(label="10 °C", value=10)
  warmEnough: ANALOG_COMPARATOR(label="At least 10 °C", operation="gte")
  permit: AND(label="Level and temperature OK")
  pumpLogic: AND(label="Pump")
  heatBand: ANALOG_DIFFERENTIAL(label="Heat: on 20 / off 25", onThreshold=20, offThreshold=25)
  heatLogic: AND(label="Heater")
  coolBand: ANALOG_DIFFERENTIAL(label="Cool: on 50 / off 45", onThreshold=50, offThreshold=45)
  filterTemp: ANALOG_CONSTANT(label="30 °C", value=30)
  oilWarm: ANALOG_COMPARATOR(label="At least 30 °C", operation="gte")
  runWarm: AND(label="Running with warm oil")
  filterLogic: AND(label="Filter clogged while running warm")
  filterDelay: TON(label="Filter alarm delay", duration=3000)
  pump: OUTPUT(label="Pump motor")
  heater: OUTPUT(label="Oil heater")
  cooler: OUTPUT(label="Cooler fan")
  filterAlarm: OUTPUT(label="Filter clogged")
  lowLevel.Q -> levelOk.A
  temp.Q -> warmEnough.A
  minTemp.Q -> warmEnough.B
  levelOk.Q -> permit.A
  warmEnough.Q -> permit.B
  request.Q -> pumpLogic.A
  permit.Q -> pumpLogic.B
  temp.Q -> heatBand.A
  heatBand.Q -> heatLogic.A
  levelOk.Q -> heatLogic.B
  temp.Q -> coolBand.A
  temp.Q -> oilWarm.A
  filterTemp.Q -> oilWarm.B
  pumpLogic.Q -> runWarm.A
  oilWarm.Q -> runWarm.B
  filterSw.Q -> filterLogic.A
  runWarm.Q -> filterLogic.B
  filterLogic.Q -> filterDelay.A
  pumpLogic.Q -> pump.A
  heatLogic.Q -> heater.A
  coolBand.Q -> cooler.A
  filterDelay.Q -> filterAlarm.A
}`,
    inputs: [
      { id: 'request', type: 'INPUT', label: 'Pump request', device: 'Machine demand' },
      { id: 'lowLevel', type: 'INPUT', label: 'Oil level low', device: 'Float switch in the reservoir' },
      { id: 'filterSw', type: 'INPUT', label: 'Filter ΔP switch', device: 'Clogging indicator on the return filter' },
      { id: 'temp', type: 'ANALOG_INPUT', label: 'Oil °C', device: 'Temperature transmitter in the reservoir' },
    ],
    outputs: [
      { id: 'pump', type: 'OUTPUT', label: 'Pump motor', device: 'Pump contactor' },
      { id: 'heater', type: 'OUTPUT', label: 'Oil heater', device: 'Immersion heater' },
      { id: 'cooler', type: 'OUTPUT', label: 'Cooler fan', device: 'Air-oil cooler fan' },
      { id: 'filterAlarm', type: 'OUTPUT', label: 'Filter clogged', device: 'Maintenance alarm' },
    ],
    tryIt: ['Press Run at 5 °C and request the pump: blocked, heater on.', 'Raise the temperature step by step and watch heater, pump and cooler.', 'Switch the filter switch ON below and above 30 °C.'],
    steps: [
      { title: 'Permissives', text: 'Level and minimum temperature.' },
      { title: 'Temperature bands', text: 'Heater and cooler with hysteresis.' },
      { title: 'Smart filter alarm', text: 'Only when running warm.' },
    ],
    mistakes: [
      'Filter alarms at every cold start, so operators learn to ignore them.',
      'Running the heater with a low level.',
      'Overlapping heater and cooler bands.',
    ],
    faq: [
      { q: 'Why is cold oil a problem?', a: 'High viscosity causes cavitation at the pump inlet, sluggish valves and high pressure drop through filters.' },
      { q: 'What is a good working temperature?', a: 'Typically 40–55 °C for mineral oil; check the oil and component data.' },
    ],
    blocks: ['ANALOG_DIFFERENTIAL', 'ANALOG_COMPARATOR', 'TON', 'AND', 'NOT'],
    challenges: ['tank-level'],
    never: [{ when: { heater: true, cooler: true }, message: 'Heating and cooling together' }],
    scenarios: [
      {
        name: 'Warm-up and running',
        steps: [
          { action: 'Cold oil, pump requested', set: { request: true, temp: 5 }, waitMs: 300, expect: { pump: false, heater: true } },
          { action: '15 °C', set: { temp: 15 }, waitMs: 300, expect: { pump: true, heater: true } },
          { action: 'Filter switch with cold oil', set: { filterSw: true, temp: 22 }, waitMs: 4000, expect: { filterAlarm: false, heater: true } },
          { action: '25 °C', set: { temp: 25 }, waitMs: 300, expect: { heater: false } },
          { action: 'Warm oil, filter still clogged', set: { temp: 35 }, waitMs: 3500, expect: { filterAlarm: true } },
          { action: 'Pump request off', set: { request: false }, waitMs: 300, expect: { filterAlarm: false } },
          { action: 'Hot: 52 °C', set: { request: true, filterSw: false, temp: 52 }, waitMs: 300, expect: { cooler: true } },
          { action: '47 °C', set: { temp: 47 }, waitMs: 300, expect: { cooler: true } },
          { action: '45 °C', set: { temp: 45 }, waitMs: 300, expect: { cooler: false } },
          { action: 'Low level at 18 °C', set: { lowLevel: true, temp: 18 }, waitMs: 300, expect: { pump: false, heater: false } },
        ],
      },
    ],
  },
  {
    slug: 'plc-heartbeat-watchdog-communication',
    title: 'How to detect lost communication with a heartbeat (watchdog) signal',
    description: 'Watch a toggling heartbeat bit from another PLC or SCADA; if it stops changing for 3 s, raise a comms fault and drop remote commands to a safe state.',
    answer:
      'Have the other system toggle a bit every second. In your PLC, restart a timer every time that bit changes. If the timer runs out without a change, the link (or the other system) is dead: raise a communication fault and stop acting on its last commands, because a frozen value looks exactly like a valid one.',
    level: 'intermediate',
    explanation: `- **Change detection**: XOR of the heartbeat with its value from the previous scan is true for one scan at every change, rising or falling.
- **Alive** = a retriggerable pulse of **3 s** started by every change.
- **Comms fault** = NOT alive (it is also true at power-up until the first change arrives).
- **Remote command** is used only while alive: a dead link stops the pump.
- Your PLC sends its own heartbeat back (1 s on, 1 s off) so the other side can do the same check.

Watching for change, not for a value, is the key: a broken link freezes the last received value, which may be TRUE for ever.`,
    circuit: `circuit "Heartbeat watchdog" version 1 {
  heartbeat: INPUT(label="Heartbeat from SCADA")
  remoteRun: INPUT(label="Remote run command")
  last: SCAN_DELAY(label="Heartbeat last scan")
  changed: XOR(label="Heartbeat changed")
  alive: EDGE_PULSE_TIMER(label="Alive for 3 s", duration=3000)
  dead: NOT(label="No heartbeat")
  runLogic: AND(label="Run while alive")
  myBeat: CLOCK(label="Own heartbeat", onTime=1000, offTime=1000)
  commsFault: OUTPUT(label="Comms fault")
  pump: OUTPUT(label="Pump")
  beatOut: OUTPUT(label="Heartbeat to SCADA")
  heartbeat.Q -> last.A
  heartbeat.Q -> changed.A
  last.Q -> changed.B
  changed.Q -> alive.A
  alive.Q -> dead.A
  remoteRun.Q -> runLogic.A
  alive.Q -> runLogic.B
  dead.Q -> commsFault.A
  runLogic.Q -> pump.A
  myBeat.Q -> beatOut.A
}`,
    inputs: [
      { id: 'heartbeat', type: 'INPUT', label: 'Heartbeat from SCADA', device: 'Bit received over the network' },
      { id: 'remoteRun', type: 'INPUT', label: 'Remote run command', device: 'Bit received over the network' },
    ],
    outputs: [
      { id: 'commsFault', type: 'OUTPUT', label: 'Comms fault', device: 'Alarm' },
      { id: 'pump', type: 'OUTPUT', label: 'Pump', device: 'Remotely commanded equipment' },
      { id: 'beatOut', type: 'OUTPUT', label: 'Heartbeat to SCADA', device: 'Bit sent over the network' },
    ],
    tryIt: ['Press Run and toggle the heartbeat every second: no fault.', 'Switch Remote run ON: the pump runs.', 'Stop toggling: after 3 s, comms fault and the pump stops.'],
    steps: [
      { title: 'Toggle on the sender', text: 'Every second or so.' },
      { title: 'Detect any change', text: 'XOR with the previous scan.' },
      { title: 'Retriggerable timer', text: 'Every change restarts it.' },
      { title: 'Safe state', text: 'Ignore remote commands when the link is dead.' },
    ],
    mistakes: [
      'Checking that the heartbeat is TRUE instead of changing.',
      'A timeout shorter than the network\'s worst-case update time, giving nuisance faults.',
      'Raising the fault but still acting on frozen remote commands.',
    ],
    faq: [
      { q: 'Can I use a counter instead of a bit?', a: 'Yes, a value that increments every second works the same way: alarm if it has not changed within the timeout.' },
      { q: 'What should the safe state be?', a: 'It depends on the process: stop, hold the last value, or switch to local control. Decide it per signal during design.' },
    ],
    blocks: ['XOR', 'SCAN_DELAY', 'EDGE_PULSE_TIMER', 'CLOCK', 'AND', 'NOT'],
    challenges: ['flashing-beacon'],
    scenarios: [
      {
        name: 'Link alive, then lost',
        steps: [
          { action: 'Heartbeat high, command on', set: { heartbeat: true, remoteRun: true }, waitMs: 1000, expect: { commsFault: false, pump: true } },
          { action: 'Heartbeat low', set: { heartbeat: false }, waitMs: 1000, expect: { commsFault: false } },
          { action: 'Heartbeat high', set: { heartbeat: true }, waitMs: 1000, expect: { commsFault: false } },
          { action: 'Heartbeat low', set: { heartbeat: false }, waitMs: 1000, expect: { commsFault: false, pump: true } },
          { action: 'Heartbeat high, then frozen', set: { heartbeat: true }, waitMs: 3500, expect: { commsFault: true, pump: false }, during: [{ id: 'beatOut', onShare: [0.3, 0.7], minChanges: 2 }] },
          { action: 'Link restored', set: { heartbeat: false }, waitMs: 500, expect: { commsFault: false, pump: true } },
          { action: 'Frozen low', waitMs: 3500, expect: { commsFault: true, pump: false } },
        ],
      },
    ],
  },
  {
    slug: 'conveyor-pull-cord-belt-sway-switch',
    title: 'Conveyor pull-cord and belt sway switches: trip, lock out, reset, restart',
    description: 'Long belt conveyor protection: a pull-cord trips at once, belt misalignment trips after a delay, both latch until reset, and restart needs a new Start.',
    answer:
      'Wire the pull-cord (rope) switches and belt sway switches into trip latches. A pulled cord stops the belt immediately; belt misalignment stops it after a short delay to ride through brief wander. Each trip latches with its own lamp, can be reset only after the switch is back in its normal position, and the belt never restarts on its own.',
    level: 'beginner',
    explanation: `- **Pull-cord trip**: set at once by the rope switch, reset only when the switch is released AND Reset is pressed.
- **Sway trip**: set after **2 s** of misalignment, reset the same way.
- **Run** latch: Start (with no trips) sets it; Stop or any trip resets it. A reset of the trips does not restart the belt.

Pull-cord switches are emergency stop devices along a conveyor; they latch mechanically and are reset at the switch. The control logic must still require a deliberate restart. For the safety function itself, the switches are wired into a safety relay or safety PLC.`,
    circuit: `circuit "Pull-cord and sway" version 1 {
  start: INPUT(label="Start")
  stop: INPUT(label="Stop")
  cord: INPUT(label="Pull-cord pulled")
  sway: INPUT(label="Belt misaligned")
  reset: INPUT(label="Reset")
  cordClear: NOT(label="Cord released")
  cordReset: AND(label="Cord reset allowed")
  cordTrip: RS_LATCH(label="Pull-cord trip")
  swayTime: TON(label="Sway delay", duration=2000)
  swayClear: NOT(label="Belt aligned")
  swayReset: AND(label="Sway reset allowed")
  swayTrip: RS_LATCH(label="Sway trip")
  tripped: OR(label="Any trip")
  stopOrTrip: OR(label="Stop or trip")
  run: RS_LATCH(label="Belt running")
  motor: OUTPUT(label="Belt motor")
  cordLamp: OUTPUT(label="Pull-cord lamp")
  swayLamp: OUTPUT(label="Sway lamp")
  cord.Q -> cordClear.A
  reset.Q -> cordReset.A
  cordClear.Q -> cordReset.B
  cord.Q -> cordTrip.S
  cordReset.Q -> cordTrip.R
  sway.Q -> swayTime.A
  sway.Q -> swayClear.A
  reset.Q -> swayReset.A
  swayClear.Q -> swayReset.B
  swayTime.Q -> swayTrip.S
  swayReset.Q -> swayTrip.R
  cordTrip.Q -> tripped.A
  swayTrip.Q -> tripped.B
  stop.Q -> stopOrTrip.A
  tripped.Q -> stopOrTrip.B
  start.Q -> run.S
  stopOrTrip.Q -> run.R
  run.Q -> motor.A
  cordTrip.Q -> cordLamp.A
  swayTrip.Q -> swayLamp.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start', device: 'Push button' },
      { id: 'stop', type: 'INPUT', label: 'Stop', device: 'Push button' },
      { id: 'cord', type: 'INPUT', label: 'Pull-cord pulled', device: 'Rope pull switch along the belt' },
      { id: 'sway', type: 'INPUT', label: 'Belt misaligned', device: 'Belt sway (drift) switch' },
      { id: 'reset', type: 'INPUT', label: 'Reset', device: 'Push button' },
    ],
    outputs: [
      { id: 'motor', type: 'OUTPUT', label: 'Belt motor', device: 'Drive contactor' },
      { id: 'cordLamp', type: 'OUTPUT', label: 'Pull-cord lamp', device: 'Indicator' },
      { id: 'swayLamp', type: 'OUTPUT', label: 'Sway lamp', device: 'Indicator' },
    ],
    tryIt: ['Press Start, then switch the pull-cord ON: the belt stops.', 'Press Reset while it is still pulled: nothing. Release, then Reset.', 'Start again and switch Belt misaligned ON for 2 s.'],
    steps: [
      { title: 'Latch each trip', text: 'With its own indication.' },
      { title: 'Reset only when clear', text: 'Switch back to normal plus Reset.' },
      { title: 'No automatic restart', text: 'A new Start is required.' },
    ],
    mistakes: [
      'Restarting the belt automatically when the cord is reset.',
      'No delay on sway switches, so normal belt wander trips the conveyor.',
      'One common lamp for all trips on a 500 m conveyor: say which switch tripped.',
    ],
    faq: [
      { q: 'Do sway switches always stop the belt?', a: 'Often a first stage only alarms and a second stage (further misalignment) stops the belt.' },
      { q: 'How do I find which pull-cord was pulled?', a: 'Use one input per switch, or switches with addressable modules on a bus.' },
    ],
    blocks: ['RS_LATCH', 'TON', 'AND', 'OR', 'NOT'],
    challenges: ['start-stop'],
    scenarios: [
      {
        name: 'Trips and restart',
        steps: [
          { action: 'Start', set: { start: true }, waitMs: 200, expect: { motor: true } },
          { action: 'Release Start', set: { start: false }, waitMs: 200, expect: { motor: true } },
          { action: 'Pull-cord', set: { cord: true }, waitMs: 200, expect: { motor: false, cordLamp: true } },
          { action: 'Reset while pulled', set: { reset: true }, waitMs: 200, expect: { cordLamp: true } },
          { action: 'Cord released', set: { reset: false, cord: false }, waitMs: 200, expect: { cordLamp: true } },
          { action: 'Reset', set: { reset: true }, waitMs: 200, expect: { cordLamp: false, motor: false } },
          { action: 'Start', set: { reset: false, start: true }, waitMs: 200, expect: { motor: true } },
          { action: 'Belt wanders 1 s', set: { start: false, sway: true }, waitMs: 1000, expect: { motor: true } },
          { action: 'Back in line', set: { sway: false }, waitMs: 500, expect: { motor: true } },
          { action: 'Misaligned 2.5 s', set: { sway: true }, waitMs: 2500, expect: { motor: false, swayLamp: true } },
          { action: 'Reset while misaligned', set: { reset: true }, waitMs: 200, expect: { swayLamp: true } },
          { action: 'Aligned and reset', set: { sway: false }, waitMs: 200, expect: { swayLamp: false } },
          { action: 'Start', set: { reset: false, start: true }, waitMs: 200, expect: { motor: true } },
          { action: 'Stop', set: { start: false, stop: true }, waitMs: 200, expect: { motor: false } },
        ],
      },
    ],
  },
  {
    slug: 'autoclave-pressure-door-interlock',
    title: 'Autoclave / pressure vessel door interlock (no opening under pressure)',
    description: 'Lock the door of an autoclave during the cycle and while any pressure remains, plus a delay after depressurising. Start only with the door closed. Live.',
    answer:
      'Lock the door whenever a cycle is running or the vessel is still pressurised, and keep it locked for a few seconds after the pressure has fallen. Start a cycle only when the door is closed, and never admit steam unless the door is locked.',
    level: 'beginner',
    explanation: `- **Cycle**: Start (door closed) sets it; the end of the sterilising time (**10 s** in the demo) resets it.
- **Pressurised** = pressure > **0.1 bar**.
- **Door lock** = cycle OR pressurised, held **5 s** after the pressure has gone (off-delay).
- **Steam valve** = cycle AND door closed.
- **Door may open** lamp = NOT locked.

Opening a door under even a small pressure is dangerous: the force on a large door is enormous (0.5 bar on a 0.5 m² door is 2.5 tonnes). Pressure equipment rules (for example the EU PED and EN 285 for sterilisers) require such interlocks, usually with a mechanical lock that is held by pressure as well.`,
    circuit: `circuit "Autoclave door interlock" version 1 {
  start: INPUT(label="Start cycle")
  doorClosed: INPUT(label="Door closed", value=true)
  pressure: ANALOG_INPUT(label="Chamber pressure (bar g)", value=0)
  canStart: AND(label="Start with door closed")
  endCycle: SCAN_DELAY(label="Cycle finished")
  cycle: RS_LATCH(label="Cycle running")
  sterilise: TON(label="Sterilising time", duration=10000)
  limit: ANALOG_CONSTANT(label="0.1 bar", value=0.1)
  pressurised: ANALOG_COMPARATOR(label="Above 0.1 bar", operation="gt")
  lockNeed: OR(label="Cycle or pressure")
  lockHold: TOF(label="Hold after depressurising", duration=5000)
  steamLogic: AND(label="Steam")
  unlocked: NOT(label="Door may open")
  lock: OUTPUT(label="Door lock")
  steam: OUTPUT(label="Steam valve")
  mayOpen: OUTPUT(label="Door may open lamp")
  start.Q -> canStart.A
  doorClosed.Q -> canStart.B
  sterilise.Q -> endCycle.A
  canStart.Q -> cycle.S
  endCycle.Q -> cycle.R
  cycle.Q -> sterilise.A
  pressure.Q -> pressurised.A
  limit.Q -> pressurised.B
  cycle.Q -> lockNeed.A
  pressurised.Q -> lockNeed.B
  lockNeed.Q -> lockHold.A
  cycle.Q -> steamLogic.A
  doorClosed.Q -> steamLogic.B
  lockHold.Q -> unlocked.A
  lockHold.Q -> lock.A
  steamLogic.Q -> steam.A
  unlocked.Q -> mayOpen.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start cycle', device: 'Push button' },
      { id: 'doorClosed', type: 'INPUT', label: 'Door closed', device: 'Door position switch' },
      { id: 'pressure', type: 'ANALOG_INPUT', label: 'Chamber pressure (bar g)', device: 'Pressure transmitter' },
    ],
    outputs: [
      { id: 'lock', type: 'OUTPUT', label: 'Door lock', device: 'Door locking pin solenoid' },
      { id: 'steam', type: 'OUTPUT', label: 'Steam valve', device: 'Steam inlet valve' },
      { id: 'mayOpen', type: 'OUTPUT', label: 'Door may open lamp', device: 'Indicator' },
    ],
    tryIt: ['Press Start: the door locks and steam is admitted. Set the pressure to 2 bar.', 'After 10 s the cycle ends but the door stays locked.', 'Set the pressure to 0: the door unlocks 5 s later.'],
    steps: [
      { title: 'Start only closed', text: 'Door switch in the start condition.' },
      { title: 'Lock on cycle or pressure', text: 'Either one keeps it locked.' },
      { title: 'Hold after venting', text: 'Off-delay before unlocking.' },
    ],
    mistakes: [
      'Unlocking at the end of the cycle while the chamber is still under pressure.',
      'Using the pressure switch alone with no delay: residual steam or a slow gauge can still be dangerous.',
      'A lock that is only software: real vessels use pressure-held mechanical locks as well.',
    ],
    faq: [
      { q: 'Why also check temperature?', a: 'Loads can still be boiling hot; many sterilisers also keep the door locked until the chamber is below a safe temperature (for example 80 °C for liquids).' },
      { q: 'What if the pressure transmitter fails?', a: 'Use two independent pressure measurements (or a transmitter plus a switch) and keep the door locked if they disagree.' },
    ],
    blocks: ['RS_LATCH', 'TON', 'TOF', 'ANALOG_COMPARATOR', 'SCAN_DELAY', 'AND', 'OR', 'NOT'],
    challenges: ['door-alarm'],
    never: [{ when: { steam: true, lock: false }, message: 'Steam admitted with the door unlocked' }],
    scenarios: [
      {
        name: 'Cycle',
        steps: [
          { action: 'Idle', set: { doorClosed: true, pressure: 0 }, waitMs: 300, expect: { lock: false, mayOpen: true } },
          { action: 'Start', set: { start: true }, waitMs: 200, expect: { lock: true, steam: true, mayOpen: false } },
          { action: 'Pressurised', set: { start: false, pressure: 2 }, waitMs: 5000, expect: { steam: true } },
          { action: 'Cycle over, still under pressure', waitMs: 7000, expect: { steam: false, lock: true } },
          { action: 'Vented', set: { pressure: 0.05 }, waitMs: 3000, expect: { lock: true } },
          { action: 'Hold time over', waitMs: 2500, expect: { lock: false, mayOpen: true } },
        ],
      },
      {
        name: 'Door open',
        steps: [{ action: 'Start with the door open', set: { doorClosed: false, start: true }, waitMs: 300, expect: { lock: false, steam: false } }],
      },
    ],
  },
  {
    slug: 'injection-moulding-machine-cycle-plc',
    title: 'PLC program for an injection moulding machine cycle',
    description: 'Clamp close, inject, hold, cool, open, eject: the moulding cycle as PLC logic with a safety gate and position sensors. A classic sequence you can run.',
    answer:
      'With the safety gate closed and the mould open, Start closes the clamp until the mould-closed sensor. Then inject for a set time, hold pressure, cool, open the clamp until the mould-open sensor, and eject the part. Opening the gate at any point aborts the cycle.',
    level: 'advanced',
    explanation: `| Step | Action | Ends when |
|---|---|---|
| Close | Clamp closes | Mould closed sensor |
| Inject | Screw forward | 2 s |
| Hold | Holding pressure | 1 s |
| Cool | Wait | 3 s |
| Open | Clamp opens | Mould open sensor |
| Eject | Ejector forward | 0.5 s |

- Each sensor-ended step uses a **latch** (closed, opened) so the sequence does not depend on the sensor staying on.
- Timed steps are **chained on-delays**.
- **Gate open** resets the cycle at once.

The real machine has many more interlocks (hydraulic pressure, heater zones at temperature, mould protection during close), but the skeleton is the same.`,
    circuit: `circuit "Injection moulding cycle" version 1 {
  start: INPUT(label="Cycle start")
  gate: INPUT(label="Safety gate closed", value=true)
  mouldClosed: INPUT(label="Mould closed sensor")
  mouldOpen: INPUT(label="Mould open sensor", value=true)
  ready: AND(label="Gate closed, mould open")
  canStart: AND(label="Start allowed")
  gateOpen: NOT(label="Gate open")
  done: SCAN_DELAY(label="Cycle done")
  abort: OR(label="Done or gate opened")
  cycle: RS_LATCH(label="Cycle")
  idle: NOT(label="No cycle")
  reachClosed: AND(label="Closed during cycle")
  closed: RS_LATCH(label="Mould closed")
  notClosed: NOT(label="Not closed yet")
  closeLogic: AND(label="Close")
  injectT: TON(label="Inject time", duration=2000)
  holdT: TON(label="Hold time", duration=1000)
  coolT: TON(label="Cool time", duration=3000)
  notInjected: NOT(label="Injecting")
  notHeld: NOT(label="Holding")
  notCooled: NOT(label="Cooling")
  injectLogic: AND(label="Inject")
  holdLogic: AND(label="Hold")
  coolLogic: AND(label="Cool")
  reachOpen: AND(label="Open after cooling")
  opened: RS_LATCH(label="Mould opened")
  notOpened: NOT(label="Not open yet")
  openLogic: AND(label="Open")
  ejectT: TON(label="Eject time", duration=500)
  notEjected: NOT(label="Ejecting")
  ejectLogic: AND(label="Eject")
  clampClose: OUTPUT(label="Clamp close")
  inject: OUTPUT(label="Inject")
  hold: OUTPUT(label="Hold pressure")
  cooling: OUTPUT(label="Cooling")
  clampOpen: OUTPUT(label="Clamp open")
  eject: OUTPUT(label="Ejector")
  gate.Q -> ready.A
  mouldOpen.Q -> ready.B
  start.Q -> canStart.A
  ready.Q -> canStart.B
  gate.Q -> gateOpen.A
  ejectT.Q -> done.A
  done.Q -> abort.A
  gateOpen.Q -> abort.B
  canStart.Q -> cycle.S
  abort.Q -> cycle.R
  cycle.Q -> idle.A
  cycle.Q -> reachClosed.A
  mouldClosed.Q -> reachClosed.B
  reachClosed.Q -> closed.S
  idle.Q -> closed.R
  closed.Q -> notClosed.A
  cycle.Q -> closeLogic.A
  notClosed.Q -> closeLogic.B
  closed.Q -> injectT.A
  injectT.Q -> holdT.A
  holdT.Q -> coolT.A
  injectT.Q -> notInjected.A
  holdT.Q -> notHeld.A
  coolT.Q -> notCooled.A
  closed.Q -> injectLogic.A
  notInjected.Q -> injectLogic.B
  injectT.Q -> holdLogic.A
  notHeld.Q -> holdLogic.B
  holdT.Q -> coolLogic.A
  notCooled.Q -> coolLogic.B
  coolT.Q -> reachOpen.A
  mouldOpen.Q -> reachOpen.B
  reachOpen.Q -> opened.S
  idle.Q -> opened.R
  opened.Q -> notOpened.A
  coolT.Q -> openLogic.A
  notOpened.Q -> openLogic.B
  opened.Q -> ejectT.A
  ejectT.Q -> notEjected.A
  opened.Q -> ejectLogic.A
  notEjected.Q -> ejectLogic.B
  closeLogic.Q -> clampClose.A
  injectLogic.Q -> inject.A
  holdLogic.Q -> hold.A
  coolLogic.Q -> cooling.A
  openLogic.Q -> clampOpen.A
  ejectLogic.Q -> eject.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Cycle start', device: 'Push button or auto-cycle' },
      { id: 'gate', type: 'INPUT', label: 'Safety gate closed', device: 'Interlocked guard switch' },
      { id: 'mouldClosed', type: 'INPUT', label: 'Mould closed sensor', device: 'Clamp position sensor' },
      { id: 'mouldOpen', type: 'INPUT', label: 'Mould open sensor', device: 'Clamp position sensor' },
    ],
    outputs: [
      { id: 'clampClose', type: 'OUTPUT', label: 'Clamp close', device: 'Hydraulic valve' },
      { id: 'inject', type: 'OUTPUT', label: 'Inject', device: 'Injection valve' },
      { id: 'hold', type: 'OUTPUT', label: 'Hold pressure', device: 'Pressure valve' },
      { id: 'cooling', type: 'OUTPUT', label: 'Cooling', device: 'Step indication' },
      { id: 'clampOpen', type: 'OUTPUT', label: 'Clamp open', device: 'Hydraulic valve' },
      { id: 'eject', type: 'OUTPUT', label: 'Ejector', device: 'Ejector cylinder' },
    ],
    tryIt: ['Press Run and pulse Cycle start: the clamp closes.', 'Switch Mould open OFF and Mould closed ON: inject, hold, cool.', 'Switch Mould closed OFF and Mould open ON: the part is ejected.'],
    steps: [
      { title: 'Start conditions', text: 'Gate closed and mould open.' },
      { title: 'Sensor steps', text: 'Latch when the position is reached.' },
      { title: 'Timed steps', text: 'Chained on-delays.' },
      { title: 'Abort', text: 'Gate open resets everything.' },
    ],
    mistakes: [
      'Injecting before the mould is confirmed closed.',
      'Using the position sensor directly as the step condition, so a sensor flicker repeats a step.',
      'Letting the cycle continue after the gate is opened.',
    ],
    faq: [
      { q: 'What is mould protection?', a: 'The last part of the closing stroke runs at low pressure, and if the mould is not closed in time (a part stuck in it) the close is aborted to avoid damage.' },
      { q: 'How do I make it cycle automatically?', a: 'In semi-automatic mode the operator opens and closes the gate to start the next cycle; in automatic mode the end of the cycle starts the next one if the part was detected falling.' },
    ],
    blocks: ['RS_LATCH', 'TON', 'SCAN_DELAY', 'AND', 'OR', 'NOT'],
    challenges: ['star-delta'],
    never: [
      { when: { clampClose: true, clampOpen: true }, message: 'Clamp closing and opening together' },
      { when: { inject: true, clampOpen: true }, message: 'Injecting into an opening mould' },
    ],
    scenarios: [
      {
        name: 'One cycle',
        steps: [
          { action: 'Start', set: { gate: true, mouldOpen: true, start: true }, waitMs: 200, expect: { clampClose: true } },
          { action: 'Closing', set: { start: false, mouldOpen: false }, waitMs: 500, expect: { clampClose: true, inject: false } },
          { action: 'Mould closed', set: { mouldClosed: true }, waitMs: 500, expect: { clampClose: false, inject: true } },
          { action: 'Hold', waitMs: 1800, expect: { inject: false, hold: true } },
          { action: 'Cool', waitMs: 1000, expect: { hold: false, cooling: true } },
          { action: 'Open', waitMs: 3000, expect: { cooling: false, clampOpen: true } },
          { action: 'Opening', set: { mouldClosed: false }, waitMs: 500, expect: { clampOpen: true } },
          { action: 'Mould open: eject', set: { mouldOpen: true }, waitMs: 300, expect: { clampOpen: false, eject: true } },
          { action: 'Cycle done', waitMs: 600, expect: { eject: false, clampClose: false } },
          { action: 'Next cycle', set: { start: true }, waitMs: 200, expect: { clampClose: true, eject: false } },
        ],
      },
      {
        name: 'Gate opened mid-cycle',
        steps: [
          { action: 'Start', set: { gate: true, mouldOpen: true, start: true }, waitMs: 200, expect: { clampClose: true } },
          { action: 'Closed', set: { start: false, mouldOpen: false, mouldClosed: true }, waitMs: 500, expect: { inject: true } },
          { action: 'Gate opened', set: { gate: false }, waitMs: 300, expect: { inject: false, hold: false, clampClose: false } },
          { action: 'Gate closed again: no restart', set: { gate: true }, waitMs: 2000, expect: { inject: false, hold: false, cooling: false } },
          { action: 'Start refused: mould not open', set: { start: true }, waitMs: 300, expect: { clampClose: false } },
        ],
      },
    ],
  },
  {
    slug: 'pressure-decay-leak-test',
    title: 'Pressure decay leak test: fill, stabilise, measure, pass/fail',
    description: 'Automatic leak test station: fill a part with air, let it settle, store the pressure, measure the drop over a test time and latch pass or fail. Live logic.',
    answer:
      'Fill the part to test pressure, close the fill valve and wait for the pressure to stabilise. Then store the pressure (sample and hold) and measure how far it drops during the test time. If the drop is below the limit the part passes, otherwise it fails; the result stays displayed until the next test.',
    level: 'advanced',
    explanation: `- **Fill** 3 s, **stabilise** 2 s, **measure** 5 s: three chained on-delays.
- **Sample and hold**: a multiplexer passes the live pressure through until stabilising is over, then feeds back its own previous value (one-scan delay), freezing the start pressure.
- **Decay** = held pressure − live pressure.
- At the end of the measure time: **Pass** if the decay ≤ **0.05 bar**, otherwise **Fail**. Results latch and clear at the next Start.

Pressure decay testing is used for castings, valves, radiators, medical devices and packaging. The stabilise time matters: air heats up when compressed and the pressure drops while it cools, which looks like a leak.`,
    circuit: `circuit "Pressure decay leak test" version 1 {
  start: INPUT(label="Start test")
  pressure: ANALOG_INPUT(label="Part pressure (bar)", value=0)
  finished: SCAN_DELAY(label="Test finished")
  test: RS_LATCH(label="Testing")
  fillT: TON(label="Fill time", duration=3000)
  stabT: TON(label="Stabilise time", duration=2000)
  measT: TON(label="Measure time", duration=5000)
  notFilled: NOT(label="Filling")
  fillLogic: AND(label="Fill")
  held: ANALOG_MUX(label="Hold start pressure")
  previous: ANALOG_SCAN_DELAY(label="Held value")
  decay: MATH_EXPRESSION(label="Pressure drop", expr="A - B")
  limit: ANALOG_CONSTANT(label="0.05 bar", value=0.05)
  tooMuch: ANALOG_COMPARATOR(label="Drop above limit", operation="gt")
  okDrop: NOT(label="Drop within limit")
  passSet: AND(label="Pass at the end")
  failSet: AND(label="Fail at the end")
  passed: RS_LATCH(label="Pass")
  failed: RS_LATCH(label="Fail")
  fill: OUTPUT(label="Fill valve")
  testing: OUTPUT(label="Testing lamp")
  pass: OUTPUT(label="PASS")
  fail: OUTPUT(label="FAIL")
  decayOut: ANALOG_OUTPUT(label="Pressure drop (bar)")
  measT.Q -> finished.A
  start.Q -> test.S
  finished.Q -> test.R
  test.Q -> fillT.A
  fillT.Q -> stabT.A
  stabT.Q -> measT.A
  fillT.Q -> notFilled.A
  test.Q -> fillLogic.A
  notFilled.Q -> fillLogic.B
  pressure.Q -> held.A
  previous.Q -> held.B
  stabT.Q -> held.S
  held.Q -> previous.A
  held.Q -> decay.A
  pressure.Q -> decay.B
  decay.Q -> tooMuch.A
  limit.Q -> tooMuch.B
  tooMuch.Q -> okDrop.A
  measT.Q -> passSet.A
  okDrop.Q -> passSet.B
  measT.Q -> failSet.A
  tooMuch.Q -> failSet.B
  passSet.Q -> passed.S
  start.Q -> passed.R
  failSet.Q -> failed.S
  start.Q -> failed.R
  fillLogic.Q -> fill.A
  test.Q -> testing.A
  passed.Q -> pass.A
  failed.Q -> fail.A
  decay.Q -> decayOut.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start test', device: 'Two-hand start or fixture closed' },
      { id: 'pressure', type: 'ANALOG_INPUT', label: 'Part pressure (bar)', device: 'High-resolution pressure transducer' },
    ],
    outputs: [
      { id: 'fill', type: 'OUTPUT', label: 'Fill valve', device: 'Test air valve' },
      { id: 'testing', type: 'OUTPUT', label: 'Testing lamp', device: 'Indicator' },
      { id: 'pass', type: 'OUTPUT', label: 'PASS', device: 'Green lamp / marking' },
      { id: 'fail', type: 'OUTPUT', label: 'FAIL', device: 'Red lamp / reject' },
      { id: 'decayOut', type: 'ANALOG_OUTPUT', label: 'Pressure drop (bar)', device: 'HMI value' },
    ],
    tryIt: ['Switch to "Function blocks", pulse Start and set the pressure to 6 bar.', 'After 5 s set it to 5.98: the drop is 0.02 bar and the part passes.', 'Test again and drop to 5.9 bar: fail.'],
    steps: [
      { title: 'Fill', text: 'To test pressure.' },
      { title: 'Stabilise', text: 'Let temperature effects settle.' },
      { title: 'Hold and measure', text: 'Store the start pressure, watch the drop.' },
      { title: 'Judge and latch', text: 'Pass or fail at the end.' },
    ],
    mistakes: [
      'No stabilise time: thermal effects make good parts fail.',
      'Judging continuously instead of at the end, so the result flickers.',
      'Not checking that the test pressure was reached (a huge leak or a missing part can look like no drop at zero pressure).',
    ],
    faq: [
      { q: 'How small a leak can this find?', a: 'It depends on part volume, test time and transducer resolution; a leak rate in cm³/min ≈ volume × ΔP ÷ (test time × atmospheric pressure).' },
      { q: 'What is a differential pressure test?', a: 'The part is compared with a sealed reference volume using a differential transducer, which is far more sensitive than measuring absolute pressure.' },
    ],
    blocks: ['TON', 'RS_LATCH', 'ANALOG_MUX', 'ANALOG_SCAN_DELAY', 'MATH_EXPRESSION', 'ANALOG_COMPARATOR', 'SCAN_DELAY'],
    challenges: ['sensor-scaling'],
    never: [{ when: { pass: true, fail: true }, message: 'Pass and fail together' }],
    scenarios: [
      {
        name: 'Good part, then leaking part',
        steps: [
          { action: 'Start', set: { start: true }, waitMs: 200, expect: { fill: true, testing: true } },
          { action: 'Filling', set: { start: false, pressure: 6 }, waitMs: 2000, expect: { fill: true } },
          { action: 'Stabilising', waitMs: 1500, expect: { fill: false, testing: true } },
          { action: 'Measuring', waitMs: 1800, expect: { decayOut: 0 } },
          { action: 'Small drop', set: { pressure: 5.98 }, waitMs: 2000, expect: { decayOut: 0.02, pass: false, fail: false } },
          { action: 'Result', waitMs: 3000, expect: { pass: true, fail: false, testing: false } },
          { action: 'Next part', set: { start: true, pressure: 0 }, waitMs: 200, expect: { pass: false, fail: false, testing: true } },
          { action: 'Filling', set: { start: false, pressure: 6 }, waitMs: 3500 },
          { action: 'Stabilising', waitMs: 2000 },
          { action: 'Measuring, large drop', set: { pressure: 5.9 }, waitMs: 5000, expect: { fail: true, pass: false } },
          { action: 'Next part clears the result', set: { start: true, pressure: 0 }, waitMs: 200, expect: { fail: false, testing: true } },
        ],
      },
    ],
  },
];
