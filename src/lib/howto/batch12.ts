import type { HowTo } from './types.ts';

/** Twelfth batch: motors, drives and machine patterns. Verified by tests/howto.test.ts. */
export const HOW_TOS_BATCH_12: HowTo[] = [
  {
    slug: 'motor-thermistor-ptc-protection',
    title: 'How to use motor thermistor (PTC) protection with a cool-down reset',
    description: 'Trip a motor when its PTC thermistor relay reports overheating, and allow a reset only after the winding has cooled for a while. PLC logic, live.',
    answer:
      'Wire the thermistor relay to an input that turns on when the winding is too hot. Latch a trip that stops the motor, and accept a reset only when the thermistor has reported normal temperature for a cool-down time; then the operator must start the motor again.',
    level: 'beginner',
    explanation: `PTC thermistors are embedded in the motor windings. A **thermistor relay** turns their resistance into a contact: it opens when the windings are too hot.

- **Trip** latch: set when the thermistor reports overheating. It stops the motor at once.
- **Reset** works only after the thermistor has reported normal for **5 s** (minutes in practice), so the motor is not restarted into a hot winding.
- **Run** latch: Start sets it; Stop or the trip resets it, so the motor never restarts on its own after a reset.

Thermistors catch what an overload relay cannot see: blocked cooling, high ambient temperature, too many starts.`,
    circuit: `circuit "Thermistor protection" version 1 {
  start: INPUT(label="Start")
  stop: INPUT(label="Stop")
  hot: INPUT(label="Thermistor: overheated")
  reset: INPUT(label="Reset")
  normal: NOT(label="Temperature normal")
  cooled: TON(label="Cool-down time", duration=5000)
  resetOk: AND(label="Reset allowed")
  trip: RS_LATCH(label="Thermistor trip")
  stopOrTrip: OR(label="Stop or trip")
  run: RS_LATCH(label="Run")
  motor: OUTPUT(label="Motor")
  tripLamp: OUTPUT(label="Overtemperature lamp")
  hot.Q -> normal.A
  normal.Q -> cooled.A
  reset.Q -> resetOk.A
  cooled.Q -> resetOk.B
  hot.Q -> trip.S
  resetOk.Q -> trip.R
  stop.Q -> stopOrTrip.A
  trip.Q -> stopOrTrip.B
  start.Q -> run.S
  stopOrTrip.Q -> run.R
  run.Q -> motor.A
  trip.Q -> tripLamp.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start', device: 'Push button' },
      { id: 'stop', type: 'INPUT', label: 'Stop', device: 'Stop push button; ON means pressed' },
      { id: 'hot', type: 'INPUT', label: 'Thermistor: overheated', device: 'Thermistor relay output (inverted: ON = too hot)' },
      { id: 'reset', type: 'INPUT', label: 'Reset', device: 'Reset push button' },
    ],
    outputs: [
      { id: 'motor', type: 'OUTPUT', label: 'Motor', device: 'Motor contactor' },
      { id: 'tripLamp', type: 'OUTPUT', label: 'Overtemperature lamp', device: 'Alarm lamp' },
    ],
    tryIt: ['Start the motor, then switch Thermistor: overheated ON: it trips.', 'Switch it OFF and press Reset at once: refused. Wait 5 s and reset.', 'Start again.'],
    steps: [
      { title: 'Latch the trip', text: 'Set by the thermistor relay.' },
      { title: 'Delay the reset', text: 'Only after the thermistor has been normal for a cool-down time.' },
      { title: 'Require a new Start', text: 'The trip also resets the run latch.' },
    ],
    mistakes: [
      'Auto-resetting when the thermistor cools: the motor cycles hot.',
      'Connecting thermistors straight to a PLC input; they need a thermistor relay (or a drive input) that also detects broken and shorted sensor wiring.',
      'Using thermistors instead of an overload relay: they protect against heat, not against a locked rotor in the first seconds.',
    ],
    faq: [
      { q: 'What is the difference between PTC and PT100 in motors?', a: 'A PTC switches sharply at its rated temperature and is used for tripping. A PT100 measures the temperature continuously and is used for alarms and trends on large motors.' },
      { q: 'Can a VFD read the thermistor?', a: 'Most drives have a thermistor input and trip themselves; the PLC then reads the drive fault.' },
    ],
    blocks: ['RS_LATCH', 'TON', 'AND', 'OR', 'NOT'],
    challenges: ['start-stop'],
    scenarios: [
      {
        name: 'Trip and cool-down',
        steps: [
          { action: 'Running normally for 6 s', set: { start: true }, waitMs: 6000, expect: { motor: true } },
          { action: 'Overheated', set: { start: false, hot: true }, waitMs: 200, expect: { motor: false, tripLamp: true } },
          { action: 'Cooled, reset at once', set: { hot: false, reset: true }, waitMs: 1000, expect: { tripLamp: true } },
          { action: 'Reset after 5 s', set: { reset: false }, waitMs: 4500 },
          { action: 'Reset', set: { reset: true }, waitMs: 200, expect: { tripLamp: false, motor: false } },
          { action: 'Start', set: { reset: false, start: true }, waitMs: 200, expect: { motor: true } },
          { action: 'Stop', set: { start: false, stop: true }, waitMs: 200, expect: { motor: false } },
        ],
      },
    ],
  },
  {
    slug: 'soft-starter-bypass-contactor',
    title: 'How to control a soft starter with a bypass contactor',
    description: 'Ramp the motor up with the soft starter, close the bypass contactor once it reports top of ramp, and trip if the ramp never finishes. PLC logic.',
    answer:
      'Start the soft starter, wait for its top-of-ramp (at speed) signal, then close the bypass contactor so the motor runs straight from the supply and the starter\'s thyristors stay cool. If the starter does not reach top of ramp in time, stop and raise a fault.',
    level: 'intermediate',
    explanation: `- **Run** latch: Start / Stop, and a ramp fault (through a one-scan delay).
- **Soft starter run** = run.
- **Bypass** = run AND top-of-ramp confirmed for 0.5 s.
- **Ramp fault**: run AND no top-of-ramp for 5 s latches a fault; Reset clears it.

Many soft starters have a built-in bypass and handle this internally; with an external bypass contactor the PLC (or the starter's relay output) does it.`,
    circuit: `circuit "Soft starter with bypass" version 1 {
  start: INPUT(label="Start")
  stop: INPUT(label="Stop")
  topOfRamp: INPUT(label="Top of ramp")
  reset: INPUT(label="Fault reset")
  faultPrev: SCAN_DELAY(label="Fault (last scan)")
  stopOrFault: OR(label="Stop or fault")
  run: RS_LATCH(label="Run")
  settled: TON(label="At speed confirm", duration=500)
  bypassLogic: AND(label="Bypass")
  notTop: NOT(label="Still ramping")
  ramping: AND(label="Ramping")
  rampTime: TON(label="Ramp time limit", duration=5000)
  fault: RS_LATCH(label="Ramp fault")
  softStart: OUTPUT(label="Soft starter run")
  bypass: OUTPUT(label="Bypass contactor")
  faultLamp: OUTPUT(label="Fault lamp")
  fault.Q -> faultPrev.A
  stop.Q -> stopOrFault.A
  faultPrev.Q -> stopOrFault.B
  start.Q -> run.S
  stopOrFault.Q -> run.R
  topOfRamp.Q -> settled.A
  run.Q -> bypassLogic.A
  settled.Q -> bypassLogic.B
  topOfRamp.Q -> notTop.A
  run.Q -> ramping.A
  notTop.Q -> ramping.B
  ramping.Q -> rampTime.A
  rampTime.Q -> fault.S
  reset.Q -> fault.R
  run.Q -> softStart.A
  bypassLogic.Q -> bypass.A
  fault.Q -> faultLamp.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start', device: 'Push button' },
      { id: 'stop', type: 'INPUT', label: 'Stop', device: 'Stop push button; ON means pressed' },
      { id: 'topOfRamp', type: 'INPUT', label: 'Top of ramp', device: 'Soft starter "at speed" relay output' },
      { id: 'reset', type: 'INPUT', label: 'Fault reset', device: 'Reset push button' },
    ],
    outputs: [
      { id: 'softStart', type: 'OUTPUT', label: 'Soft starter run', device: 'Run input of the soft starter' },
      { id: 'bypass', type: 'OUTPUT', label: 'Bypass contactor', device: 'Contactor across the soft starter' },
      { id: 'faultLamp', type: 'OUTPUT', label: 'Fault lamp', device: 'Alarm lamp' },
    ],
    tryIt: ['Switch Start on and off: the soft starter runs.', 'Switch Top of ramp ON: half a second later the bypass closes.', 'Restart without Top of ramp: after 5 s, ramp fault.'],
    steps: [
      { title: 'Start the ramp', text: 'Run latch drives the soft starter.' },
      { title: 'Bypass at speed', text: 'Close the bypass once top of ramp is confirmed.' },
      { title: 'Supervise the ramp', text: 'Fault if it takes too long.' },
    ],
    mistakes: [
      'Closing the bypass on a timer without checking that the motor is at speed.',
      'Opening the bypass while running under load, which can damage the starter.',
      'Forgetting that the motor overload must still be monitored while bypassed (in the starter or a separate relay).',
    ],
    faq: [
      { q: 'Why bypass a soft starter?', a: 'Thyristors have losses and produce heat while conducting. Bypassing them after the ramp saves energy and allows a smaller enclosure.' },
      { q: 'How do I do a soft stop?', a: 'Open the bypass first so the starter takes over, then remove its run command so it ramps down.' },
    ],
    blocks: ['TON', 'RS_LATCH', 'SCAN_DELAY', 'AND', 'OR', 'NOT'],
    challenges: ['star-delta'],
    never: [{ when: { bypass: true, softStart: false }, message: 'Bypass closed without a run command' }],
    scenarios: [
      {
        name: 'Normal start and ramp fault',
        steps: [
          { action: 'Start', set: { start: true }, waitMs: 200, expect: { softStart: true, bypass: false } },
          { action: 'Ramping 2 s', set: { start: false }, waitMs: 2000, expect: { bypass: false } },
          { action: 'Top of ramp', set: { topOfRamp: true }, waitMs: 700, expect: { bypass: true, faultLamp: false } },
          { action: 'Running 6 s', waitMs: 6000, expect: { bypass: true, faultLamp: false } },
          { action: 'Stop', set: { stop: true }, waitMs: 200, expect: { softStart: false, bypass: false } },
          { action: 'Start, never at speed', set: { stop: false, topOfRamp: false, start: true }, waitMs: 200 },
          { action: '5 s later', set: { start: false }, waitMs: 5200, expect: { faultLamp: true, softStart: false } },
          { action: 'Reset', set: { reset: true }, waitMs: 200, expect: { faultLamp: false } },
        ],
      },
    ],
  },
  {
    slug: 'vfd-preset-speeds-selector',
    title: 'How to select VFD preset speeds from switches (speed reference with multiplexers)',
    description: 'Choose one of four motor speeds with two selector inputs and send it as the drive speed reference, zero when stopped. PLC logic you can run live.',
    answer:
      'Treat the two selector inputs as a 2-bit number and use multiplexers to pick one of four speed values (25, 50, 75 or 100 %). Send the result to the drive as the analog speed reference, and force it to zero whenever the run command is off.',
    level: 'beginner',
    explanation: `| Select 2 | Select 1 | Speed |
|---|---|---|
| OFF | OFF | 25 % |
| OFF | ON | 50 % |
| ON | OFF | 75 % |
| ON | ON | 100 % |

- Two multiplexers choose between 25/50 and 75/100 with **Select 1**.
- A third chooses between those two results with **Select 2**.
- A last multiplexer outputs **0 %** unless **Run** is on.

Many drives can do this themselves with "preset speeds" on digital inputs; doing it in the PLC keeps the speeds visible and adjustable from the HMI.`,
    circuit: `circuit "VFD preset speeds" version 1 {
  run: INPUT(label="Run")
  sel1: INPUT(label="Select 1")
  sel2: INPUT(label="Select 2")
  s25: ANALOG_CONSTANT(label="25 %", value=25)
  s50: ANALOG_CONSTANT(label="50 %", value=50)
  s75: ANALOG_CONSTANT(label="75 %", value=75)
  s100: ANALOG_CONSTANT(label="100 %", value=100)
  zero: ANALOG_CONSTANT(label="0 %", value=0)
  low: ANALOG_MUX(label="25 or 50")
  high: ANALOG_MUX(label="75 or 100")
  pick: ANALOG_MUX(label="Low or high pair")
  gate: ANALOG_MUX(label="Zero unless running")
  speed: ANALOG_OUTPUT(label="Speed reference %")
  runCmd: OUTPUT(label="Drive run command")
  s25.Q -> low.A
  s50.Q -> low.B
  sel1.Q -> low.S
  s75.Q -> high.A
  s100.Q -> high.B
  sel1.Q -> high.S
  low.Q -> pick.A
  high.Q -> pick.B
  sel2.Q -> pick.S
  zero.Q -> gate.A
  pick.Q -> gate.B
  run.Q -> gate.S
  gate.Q -> speed.A
  run.Q -> runCmd.A
}`,
    inputs: [
      { id: 'run', type: 'INPUT', label: 'Run', device: 'Run command' },
      { id: 'sel1', type: 'INPUT', label: 'Select 1', device: 'Selector switch contact' },
      { id: 'sel2', type: 'INPUT', label: 'Select 2', device: 'Selector switch contact' },
    ],
    outputs: [
      { id: 'speed', type: 'ANALOG_OUTPUT', label: 'Speed reference %', device: 'Analog output to the drive (0-10 V or 4-20 mA)' },
      { id: 'runCmd', type: 'OUTPUT', label: 'Drive run command', device: 'Drive run input' },
    ],
    tryIt: ['Switch to "Function blocks". Switch Run ON: 25 %.', 'Try the four combinations of Select 1 and Select 2.', 'Switch Run OFF: 0 %.'],
    steps: [
      { title: 'Define the speeds', text: 'Four constants (or HMI values).' },
      { title: 'Decode the selection', text: 'Multiplexers driven by the two select bits.' },
      { title: 'Gate with run', text: 'Zero reference when stopped.' },
    ],
    mistakes: [
      'Changing speed abruptly on a large load: let the drive ramp, or add a ramp block.',
      'Sending a speed reference without a run command (or the other way round) and wondering why the motor does nothing.',
      'Selector contacts that make before break, giving a wrong speed for a moment.',
    ],
    faq: [
      { q: 'How do I get more speeds?', a: 'Three select bits give eight speeds with seven multiplexers, or use an HMI value directly.' },
      { q: 'Should I use the drive\'s preset speeds instead?', a: 'Either works. The drive\'s presets need no analog output; PLC presets are easier to change and to show on the HMI.' },
    ],
    blocks: ['ANALOG_MUX', 'ANALOG_CONSTANT'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'All combinations',
        steps: [
          { action: 'Stopped', waitMs: 200, expect: { speed: 0, runCmd: false } },
          { action: 'Run, 00', set: { run: true }, waitMs: 200, expect: { speed: 25, runCmd: true } },
          { action: '01', set: { sel1: true }, waitMs: 200, expect: { speed: 50 } },
          { action: '11', set: { sel2: true }, waitMs: 200, expect: { speed: 100 } },
          { action: '10', set: { sel1: false }, waitMs: 200, expect: { speed: 75 } },
          { action: 'Stop', set: { run: false }, waitMs: 200, expect: { speed: 0 } },
        ],
      },
    ],
  },
  {
    slug: 'two-speed-dahlander-motor-control',
    title: 'How to control a two-speed (Dahlander) motor with a change-over pause',
    description: 'Low and high speed contactors for a two-speed motor: interlocked, with a pause when changing from low to high, and Stop needed to go back. PLC logic.',
    answer:
      'Use one latch for each speed. Pressing High drops low speed at once and closes the high-speed contactors after a short pause, so the windings are never connected both ways. Going back from high to low needs Stop first.',
    level: 'intermediate',
    explanation: `A Dahlander motor has one winding connected two ways: delta for low speed and double star for high speed. The low and high contactors must never be closed together.

- **Low** latch: Low button sets it; Stop resets it.
- **High** request latch: High button sets it; Stop resets it.
- **Low speed** = low latch AND NOT high request.
- **High speed** = high request AND 0.5 s change-over delay done.

The pause lets the low-speed contactor open fully and the motor field decay before high speed is connected.`,
    circuit: `circuit "Dahlander motor" version 1 {
  lowBtn: INPUT(label="Low speed")
  highBtn: INPUT(label="High speed")
  stop: INPUT(label="Stop")
  lowL: RS_LATCH(label="Low requested")
  highL: RS_LATCH(label="High requested")
  notHigh: NOT(label="No high request")
  lowLogic: AND(label="Low speed")
  pause: TON(label="Change-over pause", duration=500)
  highLogic: AND(label="High speed")
  low: OUTPUT(label="Low-speed contactor")
  high: OUTPUT(label="High-speed contactors")
  lowBtn.Q -> lowL.S
  stop.Q -> lowL.R
  highBtn.Q -> highL.S
  stop.Q -> highL.R
  highL.Q -> notHigh.A
  lowL.Q -> lowLogic.A
  notHigh.Q -> lowLogic.B
  highL.Q -> pause.A
  highL.Q -> highLogic.A
  pause.Q -> highLogic.B
  lowLogic.Q -> low.A
  highLogic.Q -> high.A
}`,
    inputs: [
      { id: 'lowBtn', type: 'INPUT', label: 'Low speed', device: 'Push button' },
      { id: 'highBtn', type: 'INPUT', label: 'High speed', device: 'Push button' },
      { id: 'stop', type: 'INPUT', label: 'Stop', device: 'Stop push button; ON means pressed' },
    ],
    outputs: [
      { id: 'low', type: 'OUTPUT', label: 'Low-speed contactor', device: 'K1 (delta)' },
      { id: 'high', type: 'OUTPUT', label: 'High-speed contactors', device: 'K2 + K3 (double star)' },
    ],
    tryIt: ['Switch Low on and off: low speed.', 'Switch High on and off: low drops, high closes 0.5 s later.', 'Switch Low: nothing; press Stop first.'],
    steps: [
      { title: 'Latch each speed', text: 'Separate latches for low and high.' },
      { title: 'Interlock', text: 'High request blocks low speed.' },
      { title: 'Pause', text: 'Delay before closing high speed.' },
    ],
    mistakes: [
      'No pause: the high contactors close while the low contactor is still opening.',
      'Allowing high to low directly at full speed, which brakes the motor violently (regenerative braking).',
      'No electrical interlock between the contactors.',
    ],
    faq: [
      { q: 'Can I start directly in high speed?', a: 'Many applications do, but starting in low first reduces the starting current. Add a rule that High only works after a few seconds in low if needed.' },
      { q: 'Dahlander or two separate windings?', a: 'Dahlander gives a 2:1 speed ratio (e.g. 1500/3000 rpm); separate windings allow other ratios. The control logic is the same.' },
    ],
    blocks: ['RS_LATCH', 'TON', 'AND', 'OR', 'NOT'],
    challenges: ['star-delta'],
    never: [{ when: { low: true, high: true }, message: 'Low and high contactors closed together' }],
    scenarios: [
      {
        name: 'Low, high, stop',
        steps: [
          { action: 'Low', set: { lowBtn: true }, waitMs: 200, expect: { low: true, high: false } },
          { action: 'Release, then High', set: { lowBtn: false, highBtn: true }, waitMs: 200, expect: { low: false, high: false } },
          { action: 'After the pause', set: { highBtn: false }, waitMs: 500, expect: { high: true, low: false } },
          { action: 'Low while high', set: { lowBtn: true }, waitMs: 300, expect: { high: true, low: false } },
          { action: 'Stop', set: { lowBtn: false, stop: true }, waitMs: 200, expect: { high: false, low: false } },
          { action: 'Low again', set: { stop: false, lowBtn: true }, waitMs: 200, expect: { low: true } },
          { action: 'Stop from low', set: { lowBtn: false, stop: true }, waitMs: 200, expect: { low: false } },
        ],
      },
    ],
  },
  {
    slug: 'staggered-restart-after-power-failure',
    title: 'How to restart motors one by one after a power failure (staggered restart)',
    description: 'After the power returns, restart the motors that were running one at a time with increasing delays, so their starting currents do not add up.',
    answer:
      'When the supply comes back, wait a few seconds for it to stabilise, then restart only the motors that were running before, each with its own longer delay. Spreading the starts avoids a huge combined inrush current that would trip the supply again.',
    level: 'intermediate',
    explanation: `- **Power OK** comes from a voltage monitoring relay.
- Each motor has a **was running** memory (a retentive bit set while it runs; here an input so you can try it).
- **Auto restart enabled** is a deliberate setting: automatic restart is only acceptable where it is safe (pumps, fans, compressors), never on machines where people work.
- Motor 1 restarts 2 s after power returns, motor 2 after 4 s, motor 3 after 6 s.

Each motor's start current is typically 6–8 times its running current. Three motors starting together can trip a generator or a weak supply; staggering them keeps the peak at one motor's worth.`,
    circuit: `circuit "Staggered restart" version 1 {
  power: INPUT(label="Power OK", value=true)
  enable: INPUT(label="Auto restart enabled", value=true)
  was1: INPUT(label="Motor 1 was running")
  was2: INPUT(label="Motor 2 was running")
  was3: INPUT(label="Motor 3 was running")
  ready: AND(label="Power OK and enabled")
  d1: TON(label="Delay 1", duration=2000)
  d2: TON(label="Delay 2", duration=4000)
  d3: TON(label="Delay 3", duration=6000)
  m1Logic: AND(label="Restart 1")
  m2Logic: AND(label="Restart 2")
  m3Logic: AND(label="Restart 3")
  m1: OUTPUT(label="Motor 1")
  m2: OUTPUT(label="Motor 2")
  m3: OUTPUT(label="Motor 3")
  power.Q -> ready.A
  enable.Q -> ready.B
  ready.Q -> d1.A
  ready.Q -> d2.A
  ready.Q -> d3.A
  was1.Q -> m1Logic.A
  d1.Q -> m1Logic.B
  was2.Q -> m2Logic.A
  d2.Q -> m2Logic.B
  was3.Q -> m3Logic.A
  d3.Q -> m3Logic.B
  m1Logic.Q -> m1.A
  m2Logic.Q -> m2.A
  m3Logic.Q -> m3.A
}`,
    inputs: [
      { id: 'power', type: 'INPUT', label: 'Power OK', device: 'Voltage/phase monitoring relay' },
      { id: 'enable', type: 'INPUT', label: 'Auto restart enabled', device: 'Key switch or HMI setting' },
      { id: 'was1', type: 'INPUT', label: 'Motor 1 was running', device: 'Retentive run memory (simulated)' },
      { id: 'was2', type: 'INPUT', label: 'Motor 2 was running', device: 'Retentive run memory (simulated)' },
      { id: 'was3', type: 'INPUT', label: 'Motor 3 was running', device: 'Retentive run memory (simulated)' },
    ],
    outputs: [
      { id: 'm1', type: 'OUTPUT', label: 'Motor 1', device: 'Contactor' },
      { id: 'm2', type: 'OUTPUT', label: 'Motor 2', device: 'Contactor' },
      { id: 'm3', type: 'OUTPUT', label: 'Motor 3', device: 'Contactor' },
    ],
    tryIt: ['Switch all three "was running" inputs ON.', 'Switch Power OK OFF and ON again: the motors restart at 2, 4 and 6 s.', 'Switch Auto restart OFF to disable it.'],
    steps: [
      { title: 'Remember what ran', text: 'A retentive bit per motor.' },
      { title: 'Wait for stable power', text: 'Timers start when power is back.' },
      { title: 'Stagger', text: 'Increasing delays per motor.' },
    ],
    mistakes: [
      'Auto restart on machinery where someone may be working: they must stay stopped until restarted deliberately.',
      'Restarting all motors at once.',
      'Delays shorter than the start time of the previous motor.',
    ],
    faq: [
      { q: 'How do I remember which motors were running?', a: 'Set a retentive bit while each motor runs and clear it only on a deliberate stop, not when the power fails.' },
      { q: 'What about pumps that would cause water hammer?', a: 'Restart them with soft starters or drives, and stagger them as here.' },
    ],
    blocks: ['TON', 'AND'],
    challenges: ['delayed-fan'],
    scenarios: [
      {
        name: 'Power return',
        steps: [
          { action: 'Power off', set: { was1: true, was2: true, was3: true, power: false }, waitMs: 500, expect: { m1: false, m2: false, m3: false } },
          { action: 'Power back, 1.5 s', set: { power: true }, waitMs: 1500, expect: { m1: false } },
          { action: '3 s', waitMs: 1500, expect: { m1: true, m2: false } },
          { action: '5 s', waitMs: 2000, expect: { m2: true, m3: false } },
          { action: '7 s', waitMs: 2000, expect: { m3: true } },
          { action: 'Motor 2 was not running', set: { was2: false, power: false }, waitMs: 200 },
          { action: 'Power back, 7 s', set: { power: true }, waitMs: 7000, expect: { m1: true, m2: false, m3: true } },
          { action: 'Auto restart disabled', set: { enable: false }, waitMs: 200, expect: { m1: false, m3: false } },
        ],
      },
    ],
  },
  {
    slug: 'limit-motor-starts-per-hour',
    title: 'How to limit the number of motor starts per hour',
    description: 'Count starts in a time window and block further starts once the limit is reached, protecting large motors from overheating. PLC logic you can run.',
    answer:
      'Count each start with a counter, reset the counter at the end of every time window, and refuse new starts once the count has reached the maximum. The operator sees a lockout lamp until the window ends.',
    level: 'intermediate',
    explanation: `Every start heats a motor far more than running does. Motor data sheets give a maximum number of starts per hour (for example 3 cold or 2 hot starts for large motors).

- **Counter** (limit 3) counts rising edges of the run latch, i.e. starts. It reads the run state through a one-scan delay, because the start permission depends on the count.
- A **window pulse** every 20 s (one hour in practice) resets the counter.
- **Start** only sets the run latch while the limit is not reached.
- **Lockout lamp** = limit reached.

This is a fixed window. A rolling window (for example "the last 60 minutes at any moment") needs the time of each start, which is usually done with a small FIFO of timestamps.`,
    circuit: `circuit "Starts per hour limit" version 1 {
  start: INPUT(label="Start")
  stop: INPUT(label="Stop")
  window: CLOCK(label="Window reset (20 s)", onTime=100, offTime=19900)
  runPrev: SCAN_DELAY(label="Run (last scan)")
  starts: COUNTER(label="Starts in window", limit=3)
  allowed: NOT(label="Starts left")
  canStart: AND(label="Start allowed")
  run: RS_LATCH(label="Run")
  motor: OUTPUT(label="Motor")
  lockout: OUTPUT(label="Start limit reached")
  count: ANALOG_OUTPUT(label="Starts used")
  window.Q -> starts.R
  run.Q -> runPrev.A
  runPrev.Q -> starts.CU
  starts.Q -> allowed.A
  start.Q -> canStart.A
  allowed.Q -> canStart.B
  canStart.Q -> run.S
  stop.Q -> run.R
  run.Q -> motor.A
  starts.Q -> lockout.A
  starts.CV -> count.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start', device: 'Push button' },
      { id: 'stop', type: 'INPUT', label: 'Stop', device: 'Stop push button; ON means pressed' },
    ],
    outputs: [
      { id: 'motor', type: 'OUTPUT', label: 'Motor', device: 'Motor starter' },
      { id: 'lockout', type: 'OUTPUT', label: 'Start limit reached', device: 'Indicator' },
      { id: 'count', type: 'ANALOG_OUTPUT', label: 'Starts used', device: 'HMI value' },
    ],
    tryIt: ['Start and stop the motor three times.', 'The fourth Start is refused and the lamp lights.', 'After the 20 s window it works again.'],
    steps: [
      { title: 'Count starts', text: 'Rising edges of the run state.' },
      { title: 'Reset per window', text: 'A periodic pulse clears the count.' },
      { title: 'Block starts', text: 'Start only below the limit.' },
    ],
    mistakes: [
      'Counting start button presses instead of real starts.',
      'Blocking a stop: the limit must only ever prevent starting.',
      'Forgetting automatic starts (level controls, schedules) in the count.',
    ],
    faq: [
      { q: 'What limit should I use?', a: 'The motor manufacturer\'s value, which depends on motor size, load inertia and whether the motor is cold or hot.' },
      { q: 'Is there a better way for pumps?', a: 'Make the control band wider so the pump starts less often, or use a drive so it rarely needs to stop.' },
    ],
    blocks: ['COUNTER', 'CLOCK', 'RS_LATCH', 'AND', 'NOT'],
    challenges: ['batch-counter'],
    scenarios: [
      {
        name: 'Three starts then lockout',
        steps: [
          { action: 'Start 1', set: { start: true }, waitMs: 200, expect: { motor: true, count: 1 } },
          { action: 'Stop', set: { start: false, stop: true }, waitMs: 200 },
          { action: 'Start 2', set: { stop: false, start: true }, waitMs: 200, expect: { count: 2 } },
          { action: 'Stop', set: { start: false, stop: true }, waitMs: 200 },
          { action: 'Start 3', set: { stop: false, start: true }, waitMs: 200, expect: { count: 3, lockout: true } },
          { action: 'Stop', set: { start: false, stop: true }, waitMs: 200, expect: { motor: false } },
          { action: 'Start 4 refused', set: { stop: false, start: true }, waitMs: 300, expect: { motor: false, lockout: true } },
          { action: 'Window ends', set: { start: false }, waitMs: 19000, expect: { lockout: false, count: 0 } },
          { action: 'Start allowed again', set: { start: true }, waitMs: 200, expect: { motor: true } },
        ],
      },
    ],
  },
  {
    slug: 'auto-reversing-mixer-motor',
    title: 'How to make a motor reverse automatically every few seconds (mixer or agitator)',
    description: 'Run a mixer forward, pause, reverse, pause, and repeat, with interlocked contactors. Cyclic auto-reversing logic with four chained timers.',
    answer:
      'Chain four timers: forward time, pause, reverse time, pause. Forward is on during the first, reverse during the third, and the last timer restarts the cycle. The pauses let the motor stop before it changes direction.',
    level: 'beginner',
    explanation: `| Timer | Time | Phase |
|---|---|---|
| T1 | 4 s | forward |
| T2 | 1 s | pause |
| T3 | 4 s | reverse |
| T4 | 1 s | pause |

- **Forward** = enabled AND NOT T1.
- **Reverse** = T2 AND NOT T3.
- T4 done restarts the cycle through a one-scan delay.

Used for mixers, washing drums, tumble dryers and agitators that must not wind material around the shaft in one direction.`,
    circuit: `circuit "Auto-reversing mixer" version 1 {
  run: INPUT(label="Run")
  endPrev: SCAN_DELAY(label="Cycle finished")
  notEnd: NOT(label="Not finished")
  enable: AND(label="Cycle enabled")
  t1: TON(label="Forward time", duration=4000)
  t2: TON(label="Pause 1", duration=1000)
  t3: TON(label="Reverse time", duration=4000)
  t4: TON(label="Pause 2", duration=1000)
  n1: NOT(label="Forward running")
  n3: NOT(label="Reverse running")
  fwdLogic: AND(label="Forward")
  revLogic: AND(label="Reverse")
  forward: OUTPUT(label="Forward contactor")
  reverse: OUTPUT(label="Reverse contactor")
  t4.Q -> endPrev.A
  endPrev.Q -> notEnd.A
  run.Q -> enable.A
  notEnd.Q -> enable.B
  enable.Q -> t1.A
  t1.Q -> t2.A
  t2.Q -> t3.A
  t3.Q -> t4.A
  t1.Q -> n1.A
  t3.Q -> n3.A
  enable.Q -> fwdLogic.A
  n1.Q -> fwdLogic.B
  t2.Q -> revLogic.A
  n3.Q -> revLogic.B
  fwdLogic.Q -> forward.A
  revLogic.Q -> reverse.A
}`,
    inputs: [{ id: 'run', type: 'INPUT', label: 'Run', device: 'Selector switch' }],
    outputs: [
      { id: 'forward', type: 'OUTPUT', label: 'Forward contactor', device: 'K1' },
      { id: 'reverse', type: 'OUTPUT', label: 'Reverse contactor', device: 'K2' },
    ],
    tryIt: ['Switch Run ON and press Run in the toolbar.', 'Watch forward 4 s, pause, reverse 4 s, pause, repeat.'],
    steps: [
      { title: 'Chain four timers', text: 'Forward, pause, reverse, pause.' },
      { title: 'Decode the directions', text: 'Forward during T1, reverse during T3.' },
      { title: 'Repeat', text: 'T4 restarts the chain.' },
    ],
    mistakes: [
      'No pause: the motor is plugged from full speed in one direction to the other.',
      'Relying only on the PLC for the interlock; add an electrical interlock between the contactors.',
    ],
    faq: [
      { q: 'How do I count reversals?', a: 'Count the rising edges of the reverse output with a counter.' },
      { q: 'Can a VFD do this?', a: 'Yes: toggle the drive direction input; the drive ramps down and up and needs no pause logic.' },
    ],
    blocks: ['TON', 'SCAN_DELAY', 'AND', 'NOT'],
    challenges: ['flashing-beacon'],
    never: [{ when: { forward: true, reverse: true }, message: 'Forward and reverse together' }],
    scenarios: [
      {
        name: 'Cycle',
        steps: [
          { action: 'Off', waitMs: 300, expect: { forward: false, reverse: false } },
          { action: 'Run, 2 s', set: { run: true }, waitMs: 2000, expect: { forward: true, reverse: false } },
          { action: '4.5 s (pause)', waitMs: 2500, expect: { forward: false, reverse: false } },
          { action: '7 s', waitMs: 2500, expect: { reverse: true } },
          { action: '9.5 s (pause)', waitMs: 2500, expect: { reverse: false, forward: false } },
          { action: '11 s: forward again', waitMs: 1500, expect: { forward: true } },
          { action: 'Run off', set: { run: false }, waitMs: 200, expect: { forward: false, reverse: false } },
        ],
      },
    ],
  },
  {
    slug: 'conveyor-two-speed-by-backlog',
    title: 'How to speed up a conveyor when products back up (two-speed by backlog sensor)',
    description: 'Run a conveyor fast while a backlog sensor stays blocked and slow when it clears, with delays so it does not hunt. PLC logic with a speed reference.',
    answer:
      'Put a sensor where products start to queue. If it stays blocked for a couple of seconds, there is a backlog: switch to high speed. When it has been clear for longer, return to normal speed. An on/off delay on the sensor keeps single products from toggling the speed.',
    level: 'beginner',
    explanation: `- **Backlog** = on/off-delay on the queue sensor: ON after **2 s** blocked, OFF after **5 s** clear.
- **Speed** = 100 % with a backlog, 60 % otherwise (multiplexer), 0 % when stopped.

The asymmetric delays (fast to speed up, slow to slow down) clear a queue completely before returning to normal speed and avoid hunting between speeds.`,
    circuit: `circuit "Backlog speed control" version 1 {
  run: INPUT(label="Conveyor running")
  queue: INPUT(label="Queue sensor blocked")
  backlog: ON_OFF_DELAY(label="Backlog detect", onDelay=2000, offDelay=5000)
  normal: ANALOG_CONSTANT(label="Normal 60 %", value=60)
  fast: ANALOG_CONSTANT(label="Fast 100 %", value=100)
  zero: ANALOG_CONSTANT(label="0 %", value=0)
  pick: ANALOG_MUX(label="Normal or fast")
  gate: ANALOG_MUX(label="Zero when stopped")
  speed: ANALOG_OUTPUT(label="Speed reference %")
  fastLamp: OUTPUT(label="High speed active")
  queue.Q -> backlog.A
  normal.Q -> pick.A
  fast.Q -> pick.B
  backlog.Q -> pick.S
  zero.Q -> gate.A
  pick.Q -> gate.B
  run.Q -> gate.S
  gate.Q -> speed.A
  backlog.Q -> fastLamp.A
}`,
    inputs: [
      { id: 'run', type: 'INPUT', label: 'Conveyor running', device: 'Run command' },
      { id: 'queue', type: 'INPUT', label: 'Queue sensor blocked', device: 'Photo-eye where products queue' },
    ],
    outputs: [
      { id: 'speed', type: 'ANALOG_OUTPUT', label: 'Speed reference %', device: 'Drive speed reference' },
      { id: 'fastLamp', type: 'OUTPUT', label: 'High speed active', device: 'Indicator' },
    ],
    tryIt: ['Switch to "Function blocks". Switch Running ON: 60 %.', 'Hold the queue sensor ON for 2 s: 100 %.', 'Clear it: back to 60 % after 5 s.'],
    steps: [
      { title: 'Detect the backlog', text: 'Sensor blocked for a while, not a single product.' },
      { title: 'Choose the speed', text: 'Multiplexer between normal and fast.' },
      { title: 'Hold it', text: 'Longer off-delay so the queue clears fully.' },
    ],
    mistakes: [
      'No delays: every product passing the sensor changes the speed.',
      'Speeding up the conveyor that feeds a full downstream machine; check downstream capacity first.',
    ],
    faq: [
      { q: 'Can I make the speed proportional to the backlog?', a: 'Yes: with several queue sensors (or a distance sensor), step or scale the speed with the queue length.' },
      { q: 'Why 60 % normal speed?', a: 'Running below maximum leaves headroom to catch up, which is the whole point of the fast mode.' },
    ],
    blocks: ['ON_OFF_DELAY', 'ANALOG_MUX', 'ANALOG_CONSTANT'],
    challenges: ['delayed-fan'],
    scenarios: [
      {
        name: 'Backlog builds and clears',
        steps: [
          { action: 'Running', set: { run: true }, waitMs: 300, expect: { speed: 60 } },
          { action: 'A product passes (1 s)', set: { queue: true }, waitMs: 1000, expect: { speed: 60 } },
          { action: 'Clear', set: { queue: false }, waitMs: 500 },
          { action: 'Queue blocked 2.5 s', set: { queue: true }, waitMs: 2500, expect: { speed: 100, fastLamp: true } },
          { action: 'Clear for 3 s', set: { queue: false }, waitMs: 3000, expect: { speed: 100 } },
          { action: 'Clear for 5.5 s', waitMs: 2500, expect: { speed: 60, fastLamp: false } },
          { action: 'Stopped', set: { run: false }, waitMs: 200, expect: { speed: 0 } },
        ],
      },
    ],
  },
  {
    slug: 'punch-press-single-cycle-anti-repeat',
    title: 'How to make a single-cycle press with anti-repeat (one stroke per press)',
    description: 'One press of the button gives exactly one stroke: down to the bottom, back to the top, stop. Holding the button does not repeat. PLC logic with an edge.',
    answer:
      'Start the cycle on the rising edge of the start button, only with the ram at the top. Drive down to the bottom limit, back up to the top, and end. Because the edge happens only once per press, holding the button cannot start a second stroke; it must be released first.',
    level: 'intermediate',
    explanation: `**Anti-repeat** is a safety requirement on presses: a stroke must never start again on its own, even if the start device stays actuated.

- **Cycle** latch: Set = rising edge of Start AND ram at top. Reset = done.
- **Bottom reached** latch remembers the turning point.
- **Down** = cycle AND NOT bottom reached; **Up** = cycle AND bottom reached.
- **Done** = bottom reached AND top → ends the cycle (one-scan delay).

In a real press the start comes from a two-hand control or a safety-rated foot switch, and the anti-repeat is part of the safety function.`,
    circuit: `circuit "Single-cycle press" version 1 {
  start: INPUT(label="Start")
  top: INPUT(label="Ram at top", value=true)
  bottom: INPUT(label="Ram at bottom")
  press: R_TRIG(label="Start pressed")
  canStart: AND(label="Start at top")
  done: SCAN_DELAY(label="Stroke done")
  cycle: RS_LATCH(label="Stroke")
  noCycle: NOT(label="No stroke")
  hit: AND(label="Bottom in stroke")
  turned: RS_LATCH(label="Bottom reached")
  notTurned: NOT(label="Going down")
  downLogic: AND(label="Down")
  upLogic: AND(label="Up")
  doneLogic: AND(label="Back at top")
  down: OUTPUT(label="Ram down")
  up: OUTPUT(label="Ram up")
  start.Q -> press.A
  press.Q -> canStart.A
  top.Q -> canStart.B
  doneLogic.Q -> done.A
  canStart.Q -> cycle.S
  done.Q -> cycle.R
  cycle.Q -> noCycle.A
  cycle.Q -> hit.A
  bottom.Q -> hit.B
  hit.Q -> turned.S
  noCycle.Q -> turned.R
  turned.Q -> notTurned.A
  cycle.Q -> downLogic.A
  notTurned.Q -> downLogic.B
  cycle.Q -> upLogic.A
  turned.Q -> upLogic.B
  turned.Q -> doneLogic.A
  top.Q -> doneLogic.B
  downLogic.Q -> down.A
  upLogic.Q -> up.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start', device: 'Two-hand control or foot switch (via safety relay)' },
      { id: 'top', type: 'INPUT', label: 'Ram at top', device: 'Limit switch' },
      { id: 'bottom', type: 'INPUT', label: 'Ram at bottom', device: 'Limit switch' },
    ],
    outputs: [
      { id: 'down', type: 'OUTPUT', label: 'Ram down', device: 'Down valve' },
      { id: 'up', type: 'OUTPUT', label: 'Ram up', device: 'Up valve' },
    ],
    tryIt: ['Switch Start ON and keep it on.', 'Simulate the stroke: Top OFF, Bottom ON, Bottom OFF, Top ON.', 'With Start still held, nothing more happens; release and press again.'],
    steps: [
      { title: 'Use the edge', text: 'One stroke per press, never on a held button.' },
      { title: 'Start only at top', text: 'AND with the top limit.' },
      { title: 'Down then up', text: 'A latch remembers the bottom was reached.' },
    ],
    mistakes: [
      'Starting on the button level: a held button repeats strokes.',
      'Accepting a start while the ram is not at the top.',
      'Press safety functions (two-hand, guards, anti-repeat) must be safety-rated; this page explains the logic.',
    ],
    faq: [
      { q: 'What is the difference between single-cycle and continuous mode?', a: 'Continuous mode keeps stroking while enabled; single-cycle does exactly one stroke per start. Mode changes must be protected by a key switch.' },
      { q: 'How do I add a top-dead-centre stop on release?', a: 'If the start device is released during the down stroke, return the ram to the top; that is "inching" or hold-to-run behaviour and depends on the press type.' },
    ],
    blocks: ['R_TRIG', 'RS_LATCH', 'SCAN_DELAY', 'AND', 'NOT'],
    challenges: ['two-hand-start', 'one-shot-valve'],
    never: [{ when: { down: true, up: true }, message: 'Down and up together' }],
    scenarios: [
      {
        name: 'One stroke with the button held',
        steps: [
          { action: 'Press and hold Start', set: { top: true, start: true }, waitMs: 200, expect: { down: true } },
          { action: 'Ram leaves the top', set: { top: false }, waitMs: 500, expect: { down: true } },
          { action: 'Bottom', set: { bottom: true }, waitMs: 200, expect: { down: false, up: true } },
          { action: 'Leaves the bottom', set: { bottom: false }, waitMs: 500, expect: { up: true } },
          { action: 'Top, Start still held', set: { top: true }, waitMs: 1000, expect: { up: false, down: false } },
          { action: 'Release and press again', set: { start: false }, waitMs: 200 },
          { action: 'Press', set: { start: true }, waitMs: 200, expect: { down: true } },
        ],
      },
      {
        name: 'Not at top',
        steps: [{ action: 'Press with the ram below the top', set: { top: false, start: true }, waitMs: 300, expect: { down: false } }],
      },
    ],
  },
  {
    slug: 'delayed-pulse-glue-dispenser-conveyor',
    title: 'How to fire an output a set time after a sensor (delayed pulse, e.g. glue gun)',
    description: 'A product passes a sensor; the glue gun downstream must fire 1 s later for 0.3 s. Delayed pulse with two pulse timers, live PLC logic.',
    answer:
      'Start a pulse timer for the delay on the rising edge of the sensor, and when it ends (falling edge) start a second pulse timer for the output duration. The product travels from the sensor to the gun during the delay.',
    level: 'intermediate',
    explanation: `- **Delay** = pulse timer (1 s) started on the rising edge of the product sensor, only while the conveyor runs.
- **Fire** = pulse timer (0.3 s) started on the falling edge of the delay.

delay = distance from the sensor to the gun ÷ belt speed. If the belt speed changes, the delay must change with it (or use an encoder and count pulses instead of time).

This handles one product in the delay window at a time. Products closer together than the delay need a FIFO of trigger times, or encoder-based tracking with a shift register.`,
    circuit: `circuit "Delayed pulse" version 1 {
  running: INPUT(label="Conveyor running", value=true)
  sensor: INPUT(label="Product sensor")
  arrive: AND(label="Product while running")
  delay: PULSE_TIMER(label="Travel delay", duration=1000)
  delayEnd: F_TRIG(label="Delay over")
  fire: PULSE_TIMER(label="Glue time", duration=300)
  glue: OUTPUT(label="Glue gun")
  sensor.Q -> arrive.A
  running.Q -> arrive.B
  arrive.Q -> delay.A
  delay.Q -> delayEnd.A
  delayEnd.Q -> fire.A
  fire.Q -> glue.A
}`,
    inputs: [
      { id: 'running', type: 'INPUT', label: 'Conveyor running', device: 'Conveyor status' },
      { id: 'sensor', type: 'INPUT', label: 'Product sensor', device: 'Photo-eye upstream of the gun' },
    ],
    outputs: [{ id: 'glue', type: 'OUTPUT', label: 'Glue gun', device: 'Glue valve' }],
    tryIt: ['Switch Product sensor on and off quickly.', '1 s later the glue gun fires for 0.3 s.'],
    steps: [
      { title: 'Measure the delay', text: 'Distance ÷ belt speed.' },
      { title: 'Delay timer', text: 'Pulse timer on the sensor edge.' },
      { title: 'Output pulse', text: 'Second pulse timer on the end of the delay.' },
    ],
    mistakes: [
      'Using an on-delay: the sensor is not blocked for the whole delay, so it never finishes.',
      'Fixed time with a variable belt speed: the glue lands in the wrong place.',
      'Products closer than the delay: the second trigger is ignored.',
    ],
    faq: [
      { q: 'How do I handle several products in the window?', a: 'Use an encoder and a shift register (see the reject tracking guide), or store trigger times in a FIFO.' },
      { q: 'How precise is it?', a: 'To within one scan time plus the valve response; for fast lines use a high-speed output or a dedicated glue controller.' },
    ],
    blocks: ['PULSE_TIMER', 'F_TRIG', 'AND'],
    challenges: ['one-shot-valve'],
    scenarios: [
      {
        name: 'Two products',
        steps: [
          { action: 'Product passes', set: { running: true, sensor: true }, waitMs: 300, expect: { glue: false } },
          { action: 'Gone', set: { sensor: false }, waitMs: 500, expect: { glue: false } },
          { action: '1.1 s after arrival', waitMs: 300, expect: { glue: true } },
          { action: 'Glue over', waitMs: 400, expect: { glue: false } },
          { action: 'Next product', set: { sensor: true }, waitMs: 200 },
          { action: 'Gone', set: { sensor: false }, waitMs: 900, expect: { glue: true } },
          { action: 'Conveyor stopped: no glue', set: { running: false, sensor: true }, waitMs: 1500, expect: { glue: false } },
        ],
      },
    ],
  },
];
