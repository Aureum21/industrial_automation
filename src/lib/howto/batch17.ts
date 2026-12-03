import type { HowTo } from './types.ts';

/** Seventeenth batch: monitoring, protection and small automation projects. Verified by tests/howto.test.ts. */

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

export const HOW_TOS_BATCH_17: HowTo[] = [
  {
    slug: 'refrigerator-door-open-alarm',
    title: 'Fridge door-open alarm with mute and re-alarm (logic you can run)',
    description: 'Beep when a fridge or freezer door has been open for 5 s, let the user mute it, and beep again if the door is still open 10 s later. Live logic.',
    answer:
      'Start an on-delay when the door opens. When it expires, beep in a pattern. A mute button silences the beep, but only for a limited time: if the door is still open after that, the beeping resumes. Closing the door clears everything.',
    level: 'beginner',
    explanation: `- **Door ajar** = door open for **5 s** (on-delay).
- **Beep** = ajar AND beep pattern (0.3 s on, 0.7 s off) AND NOT muted.
- **Muted** latch: set by the mute button while ajar; reset when the door closes or after **10 s** of muting (through a one-scan delay, because the mute timer is fed by the latch).
- **Interior light** = door open.

A mute that never expires is how freezers get left open overnight.`,
    circuit: `circuit "Fridge door alarm" version 1 {
  door: INPUT(label="Door open")
  mute: INPUT(label="Mute button")
  ajar: TON(label="Door ajar delay", duration=5000)
  pattern: CLOCK(label="Beep pattern", onTime=300, offTime=700)
  muteSet: AND(label="Mute while ajar")
  muteTime: TON(label="Mute time", duration=10000)
  muteOver: SCAN_DELAY(label="Mute expired")
  closed: NOT(label="Door closed")
  unmute: OR(label="Closed or mute expired")
  muted: RS_LATCH(label="Muted")
  notMuted: NOT(label="Not muted")
  beepAllowed: AND(label="Ajar, not muted")
  beepLogic: AND(label="Beep")
  light: OUTPUT(label="Interior light")
  beeper: OUTPUT(label="Beeper")
  door.Q -> ajar.A
  mute.Q -> muteSet.A
  ajar.Q -> muteSet.B
  muted.Q -> muteTime.A
  muteTime.Q -> muteOver.A
  door.Q -> closed.A
  closed.Q -> unmute.A
  muteOver.Q -> unmute.B
  muteSet.Q -> muted.S
  unmute.Q -> muted.R
  muted.Q -> notMuted.A
  ajar.Q -> beepAllowed.A
  notMuted.Q -> beepAllowed.B
  beepAllowed.Q -> beepLogic.A
  pattern.Q -> beepLogic.B
  door.Q -> light.A
  beepLogic.Q -> beeper.A
}`,
    inputs: [
      { id: 'door', type: 'INPUT', label: 'Door open', device: 'Door switch (or reed switch)' },
      { id: 'mute', type: 'INPUT', label: 'Mute button', device: 'Touch button on the display' },
    ],
    outputs: [
      { id: 'light', type: 'OUTPUT', label: 'Interior light', device: 'LED strip' },
      { id: 'beeper', type: 'OUTPUT', label: 'Beeper', device: 'Piezo buzzer' },
    ],
    tryIt: ['Press Run and open the door: the light is on, the beeping starts after 5 s.', 'Press Mute: quiet for 10 s, then it beeps again.', 'Close the door.'],
    steps: [
      { title: 'Delay', text: 'Ignore normal short openings.' },
      { title: 'Beep pattern', text: 'Clock gated by the alarm.' },
      { title: 'Timed mute', text: 'Latch that expires.' },
    ],
    mistakes: [
      'A mute that lasts until the door is closed, so the alarm is silenced for ever.',
      'Beeping immediately on every opening.',
    ],
    faq: [
      { q: 'Can I add a temperature alarm?', a: 'Yes: alarm when the cabinet temperature stays above a limit for a few minutes, independent of the door.' },
      { q: 'Does this work on an Arduino?', a: 'Yes: the sketch generated on this page runs as is with a door switch and a buzzer.' },
    ],
    blocks: ['TON', 'CLOCK', 'RS_LATCH', 'SCAN_DELAY', 'AND', 'OR', 'NOT'],
    challenges: ['door-alarm'],
    scenarios: [
      {
        name: 'Door left open',
        steps: [
          { action: 'Door open 4 s', set: { door: true }, waitMs: 4000, expect: { light: true }, during: [{ id: 'beeper', onShare: [0, 0] }] },
          { action: 'Ajar: beeping', waitMs: 4000, during: [{ id: 'beeper', onShare: [0.15, 0.45], minChanges: 4 }] },
          { action: 'Mute', set: { mute: true }, waitMs: 300 },
          { action: 'Muted', set: { mute: false }, waitMs: 8000, during: [{ id: 'beeper', onShare: [0, 0] }] },
          { action: 'Mute expired: beeping again', waitMs: 4000, during: [{ id: 'beeper', onShare: [0.15, 0.45], minChanges: 4 }] },
          { action: 'Door closed', set: { door: false }, waitMs: 2000, expect: { light: false, beeper: false } },
          { action: 'Opened briefly', set: { door: true }, waitMs: 3000, during: [{ id: 'beeper', onShare: [0, 0] }] },
          { action: 'Left open again', waitMs: 3000 },
          { action: 'Mute', set: { mute: true }, waitMs: 300 },
          { action: 'Close the door', set: { mute: false, door: false }, waitMs: 700 },
          { action: 'Open again: the mute was cleared', set: { door: true }, waitMs: 5500 },
          { action: 'Beeping', waitMs: 3000, during: [{ id: 'beeper', onShare: [0.15, 0.45], minChanges: 2 }] },
        ],
      },
    ],
  },
  {
    slug: 'roof-gutter-de-icing-heating-control',
    title: 'Roof and gutter de-icing control: heat only when cold and wet',
    description: 'Switch gutter heating cables on only between −10 and +3 °C with moisture present, and keep them on for a run-on time to dry. Saves most of the energy.',
    answer:
      'Ice only forms when it is both cold and wet, and below about −10 °C snow is dry and heating it achieves little. Switch the heating on when the temperature is inside the window and the moisture sensor is wet, and keep it running for a while after the moisture is gone so the melt water drains away instead of refreezing.',
    level: 'beginner',
    explanation: `- **Temperature window**: −10 °C ≤ T ≤ +3 °C.
- **Demand** = window AND moisture.
- **Run-on**: off-delay of **5 s** (typically 1–2 hours) after the moisture sensor dries.
- **Heater** = run-on AND still inside the window.

A thermostat alone (on below +3 °C) heats all winter even when dry, which is why combined temperature and moisture controllers are standard for de-icing and ramp heating.`,
    circuit: `circuit "Gutter de-icing" version 1 {
  temp: ANALOG_INPUT(label="Outdoor °C", value=0)
  wet: INPUT(label="Moisture sensor wet")
  maxT: ANALOG_CONSTANT(label="+3 °C", value=3)
  minT: ANALOG_CONSTANT(label="-10 °C", value=-10)
  notWarm: ANALOG_COMPARATOR(label="At most +3", operation="lte")
  notTooCold: ANALOG_COMPARATOR(label="At least -10", operation="gte")
  window: AND(label="In icing window")
  demand: AND(label="Cold and wet")
  runOn: TOF(label="Run-on", duration=5000)
  heatLogic: AND(label="Heat")
  heater: OUTPUT(label="Heating cables")
  temp.Q -> notWarm.A
  maxT.Q -> notWarm.B
  temp.Q -> notTooCold.A
  minT.Q -> notTooCold.B
  notWarm.Q -> window.A
  notTooCold.Q -> window.B
  window.Q -> demand.A
  wet.Q -> demand.B
  demand.Q -> runOn.A
  runOn.Q -> heatLogic.A
  window.Q -> heatLogic.B
  heatLogic.Q -> heater.A
}`,
    inputs: [
      { id: 'temp', type: 'ANALOG_INPUT', label: 'Outdoor °C', device: 'Outdoor temperature sensor' },
      { id: 'wet', type: 'INPUT', label: 'Moisture sensor wet', device: 'Gutter or ground moisture sensor' },
    ],
    outputs: [{ id: 'heater', type: 'OUTPUT', label: 'Heating cables', device: 'Heating cable contactor' }],
    tryIt: ['Press Run at 0 °C and switch Moisture ON: heating.', 'Switch it OFF: 5 s run-on.', 'Try −15 °C and +5 °C with moisture: no heating.'],
    steps: [
      { title: 'Temperature window', text: 'Two comparisons ANDed.' },
      { title: 'Moisture', text: 'Wet AND in window.' },
      { title: 'Run-on', text: 'Dry the gutter before stopping.' },
    ],
    mistakes: [
      'Heating on temperature alone, all winter.',
      'No run-on: melt water refreezes in the downpipe.',
      'Heating only the gutter but not the downpipe, which then blocks with ice.',
    ],
    faq: [
      { q: 'Why stop below −10 °C?', a: 'At very low temperatures the snow is dry, ice forms less, and the cables often cannot keep up anyway; the energy is better saved.' },
      { q: 'Is a residual current device needed?', a: 'Yes, heating cable circuits require RCD protection (typically 30 mA).' },
    ],
    blocks: ['ANALOG_COMPARATOR', 'TOF', 'AND'],
    challenges: ['delayed-fan'],
    scenarios: [
      {
        name: 'Weather',
        steps: [
          { action: '0 °C, dry', set: { temp: 0, wet: false }, waitMs: 300, expect: { heater: false } },
          { action: '0 °C, wet', set: { wet: true }, waitMs: 300, expect: { heater: true } },
          { action: 'Dry, 4 s', set: { wet: false }, waitMs: 4000, expect: { heater: true } },
          { action: 'Run-on over', waitMs: 1500, expect: { heater: false } },
          { action: '-15 °C, wet', set: { temp: -15, wet: true }, waitMs: 300, expect: { heater: false } },
          { action: '-10 °C, wet', set: { temp: -10 }, waitMs: 300, expect: { heater: true } },
          { action: '+5 °C, wet', set: { temp: 5 }, waitMs: 300, expect: { heater: false } },
          { action: '+3 °C, wet', set: { temp: 3 }, waitMs: 300, expect: { heater: true } },
        ],
      },
    ],
  },
  {
    slug: 'automatic-urinal-flush-sensor',
    title: 'Automatic urinal flush: flush after use, plus a hygiene flush',
    description: 'Flush only after someone has stood in front of the sensor for at least 3 s and walked away, and flush automatically if unused for a long time. Live logic.',
    answer:
      'Count a visit only if the presence sensor sees someone for a minimum time (3 s), so passers-by do not trigger it. Flush when the user walks away. Separately, if nothing has flushed for a long period, do a hygiene flush to keep the trap seal full.',
    level: 'beginner',
    explanation: `- **Used** latch: set after **3 s** of presence; cleared by the flush.
- **Flush after use** = user leaves (falling edge of presence) AND used.
- **Hygiene flush** after **30 s** without a flush (typically every 24 h).
- **Flush valve**: a **2 s** pulse from either trigger.

Two loops (the used latch cleared by the flush it causes, and the hygiene timer restarted by the flush it causes) go through one-scan delays.`,
    circuit: `circuit "Urinal flush" version 1 {
  presence: INPUT(label="Person in front")
  visit: TON(label="Minimum use time", duration=3000)
  left: F_TRIG(label="Person leaves")
  flushed: SCAN_DELAY(label="Flushed last scan")
  used: RS_LATCH(label="Used")
  afterUse: AND(label="Left after use")
  idle: NOT(label="Not flushing")
  hygiene: TON(label="Hygiene interval", duration=30000)
  trigger: OR(label="Flush demand")
  flush: PULSE_TIMER(label="Flush time", duration=2000)
  valve: OUTPUT(label="Flush valve")
  presence.Q -> visit.A
  presence.Q -> left.A
  flush.Q -> flushed.A
  visit.Q -> used.S
  flushed.Q -> used.R
  left.Q -> afterUse.A
  used.Q -> afterUse.B
  flushed.Q -> idle.A
  idle.Q -> hygiene.A
  afterUse.Q -> trigger.A
  hygiene.Q -> trigger.B
  trigger.Q -> flush.A
  flush.Q -> valve.A
}`,
    inputs: [{ id: 'presence', type: 'INPUT', label: 'Person in front', device: 'Infrared presence sensor' }],
    outputs: [{ id: 'valve', type: 'OUTPUT', label: 'Flush valve', device: 'Solenoid flush valve' }],
    tryIt: ['Press Run, switch presence on for 1 s and off: no flush.', 'On for 4 s and off: a 2 s flush.', 'Wait 30 s: hygiene flush.'],
    steps: [
      { title: 'Minimum visit', text: 'Presence for a few seconds.' },
      { title: 'Flush on leaving', text: 'Falling edge after a real visit.' },
      { title: 'Hygiene flush', text: 'After a long idle time.' },
    ],
    mistakes: [
      'Flushing on every detection, wasting water when people walk past.',
      'No hygiene flush: the trap dries out and smells.',
      'Flushing while the person is still there.',
    ],
    faq: [
      { q: 'How much water does this save?', a: 'Compared with timed flushing of all urinals every few minutes, presence-based flushing typically saves well over half.' },
      { q: 'What about toilets?', a: 'The same logic with a longer minimum time can distinguish short and long visits for a small or full flush.' },
    ],
    blocks: ['TON', 'F_TRIG', 'RS_LATCH', 'PULSE_TIMER', 'SCAN_DELAY', 'AND', 'OR', 'NOT'],
    challenges: ['stairwell-light'],
    scenarios: [
      {
        name: 'Visits',
        steps: [
          { action: 'Passer-by 1 s', set: { presence: true }, waitMs: 1000 },
          { action: 'Gone', set: { presence: false }, waitMs: 2000, expect: { valve: false }, during: [{ id: 'valve', onShare: [0, 0] }] },
          { action: 'User 4 s', set: { presence: true }, waitMs: 4000, expect: { valve: false } },
          { action: 'User leaves', set: { presence: false }, waitMs: 1000, expect: { valve: true } },
          { action: 'Flush over', waitMs: 1500, expect: { valve: false } },
          { action: 'Passer-by after the flush', set: { presence: true }, waitMs: 500 },
          { action: 'Gone', set: { presence: false }, waitMs: 2000, during: [{ id: 'valve', onShare: [0, 0] }] },
          { action: 'Idle for 25 s', waitMs: 25000, expect: { valve: false } },
          { action: 'Hygiene flush', waitMs: 2500, expect: { valve: true } },
        ],
      },
    ],
  },
  {
    slug: 'valve-slow-closing-ramp-water-hammer',
    title: 'How to avoid water hammer: ramp the valve closed slowly, then stop the pump',
    description: 'Open a control valve at 20 %/s, close it at only 5 %/s, and keep the pump running until the valve is fully closed. Ramp logic you can run live.',
    answer:
      'Water hammer comes from stopping a moving water column suddenly. Close valves slowly with a ramp (much slower than they open), and on shutdown keep the pump running until the valve is closed, so the flow decreases gradually instead of stopping at once.',
    level: 'intermediate',
    explanation: `- **Start**: the pump starts with the open command and the valve starts opening **2 s** later, once the pump is up to pressure.
- **Target** = 100 % after that delay, 0 % when the command is off.
- **Ramp**: rises at **20 %/s**, falls at **5 %/s**, so a full close takes 20 s (real pipelines may need minutes; the hydraulic calculation gives the minimum closing time).
- **Pump** runs while commanded OR the valve is still above **0.5 %**.

The same ramp idea is used for VFD acceleration and deceleration of pumps, which is often the better solution: no throttling valve at all.`,
    circuit: `circuit "Valve slow close" version 1 {
  open: INPUT(label="Open command")
  closedPos: ANALOG_CONSTANT(label="0 %", value=0)
  openPos: ANALOG_CONSTANT(label="100 %", value=100)
  pumpFirst: TON(label="Pump runs 2 s first", duration=2000)
  target: ANALOG_MUX(label="Target position")
  ramp: ANALOG_RAMP(label="Open 20 %/s, close 5 %/s", riseRate=20, fallRate=5)
  nearlyShut: ANALOG_CONSTANT(label="0.5 %", value=0.5)
  stillOpen: ANALOG_COMPARATOR(label="Valve still open", operation="gt")
  pumpLogic: OR(label="Pump")
  valve: ANALOG_OUTPUT(label="Valve position %")
  pump: OUTPUT(label="Pump")
  closedPos.Q -> target.A
  openPos.Q -> target.B
  open.Q -> pumpFirst.A
  pumpFirst.Q -> target.S
  target.Q -> ramp.A
  ramp.Q -> stillOpen.A
  nearlyShut.Q -> stillOpen.B
  open.Q -> pumpLogic.A
  stillOpen.Q -> pumpLogic.B
  ramp.Q -> valve.A
  pumpLogic.Q -> pump.A
}`,
    inputs: [{ id: 'open', type: 'INPUT', label: 'Open command', device: 'Process sequence' }],
    outputs: [
      { id: 'valve', type: 'ANALOG_OUTPUT', label: 'Valve position %', device: 'Control valve 4–20 mA' },
      { id: 'pump', type: 'OUTPUT', label: 'Pump', device: 'Pump contactor' },
    ],
    tryIt: ['Switch to "Function blocks", press Run and switch Open ON: the pump starts, then the valve opens in 5 s.', 'Switch it OFF: the valve takes 20 s to close and the pump runs until it is closed.'],
    steps: [
      { title: 'Ramp the setpoint', text: 'Slower falling than rising.' },
      { title: 'Stop the pump last', text: 'Only when the valve is closed.' },
    ],
    mistakes: [
      'Fast on/off valves on long pipelines.',
      'Stopping the pump first and closing the valve afterwards: the check valve slams.',
      'Ramping linearly in % when the valve characteristic closes most of the flow in the last 10–20 %; slow down near closed.',
    ],
    faq: [
      { q: 'How slow is slow enough?', a: 'Longer than the pipe\'s reflection time 2L/a (L = length, a ≈ 1000–1400 m/s wave speed), usually several times longer.' },
      { q: 'What about pump trips (power failure)?', a: 'Then the control cannot help; surge vessels, air valves or flywheels protect against those.' },
    ],
    blocks: ['ANALOG_RAMP', 'ANALOG_MUX', 'ANALOG_COMPARATOR', 'TON', 'OR'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'Open and close',
        steps: [
          { action: 'Closed', waitMs: 500, expect: { valve: 0, pump: false } },
          { action: 'Open: pump first', set: { open: true }, waitMs: 1000, expect: { valve: 0, pump: true } },
          { action: 'Valve opened', waitMs: 6500, expect: { valve: 100, pump: true } },
          { action: 'Close: 4 s later', set: { open: false }, waitMs: 4000, expect: { pump: true } },
          { action: '12 s later', waitMs: 8000, expect: { pump: true } },
          { action: 'Closed after 20 s', waitMs: 8500, expect: { valve: 0, pump: false } },
        ],
      },
    ],
  },
  {
    slug: 'motor-current-overload-underload-monitoring',
    title: 'Motor current monitoring: overload trip and underload (dry-run / broken belt) trip',
    description: 'Use the measured motor current to trip on overload after 2 s and on underload after 3 s of running, with a start bypass for inrush. PLC logic, live.',
    answer:
      'Measure the motor current. Trip when it stays above the overload limit for a couple of seconds, ignoring the short inrush at start. Also trip when, after the start, it stays below the underload limit: a pump running dry or a fan with a broken belt draws much less current than normal. Both trips latch until reset.',
    level: 'intermediate',
    explanation: `- **Overload**: current > **12 A** for **2 s** (longer than the starting inrush).
- **Start bypass**: underload is only checked **2 s** after the run command.
- **Underload**: current < **3 A** for **3 s** after the bypass: dry running, broken coupling or belt.
- **Motor** = run AND NOT tripped; Reset clears the trips.

Current monitoring relays and many motor starters/VFDs have these functions built in; the PLC version helps when you already have the current via a transducer or the drive.`,
    circuit: `circuit "Motor current monitoring" version 1 {
  run: INPUT(label="Run command")
  current: ANALOG_INPUT(label="Motor current (A)", value=0)
  reset: INPUT(label="Reset")
  maxA: ANALOG_CONSTANT(label="12 A", value=12)
  over: ANALOG_COMPARATOR(label="Above 12 A", operation="gt")
  overTime: TON(label="Overload delay", duration=2000)
  overTrip: RS_LATCH(label="Overload trip")
  started: TON(label="Start bypass", duration=2000)
  minA: ANALOG_CONSTANT(label="3 A", value=3)
  under: ANALOG_COMPARATOR(label="Below 3 A", operation="lt")
  underRun: AND(label="Low current after start")
  underTime: TON(label="Underload delay", duration=3000)
  underTrip: RS_LATCH(label="Underload trip")
  tripped: OR(label="Tripped")
  ok: NOT(label="No trip")
  motorLogic: AND(label="Motor")
  motor: OUTPUT(label="Motor")
  overLamp: OUTPUT(label="Overload")
  underLamp: OUTPUT(label="Underload")
  current.Q -> over.A
  maxA.Q -> over.B
  over.Q -> overTime.A
  overTime.Q -> overTrip.S
  reset.Q -> overTrip.R
  run.Q -> started.A
  current.Q -> under.A
  minA.Q -> under.B
  started.Q -> underRun.A
  under.Q -> underRun.B
  underRun.Q -> underTime.A
  underTime.Q -> underTrip.S
  reset.Q -> underTrip.R
  overTrip.Q -> tripped.A
  underTrip.Q -> tripped.B
  tripped.Q -> ok.A
  run.Q -> motorLogic.A
  ok.Q -> motorLogic.B
  motorLogic.Q -> motor.A
  overTrip.Q -> overLamp.A
  underTrip.Q -> underLamp.A
}`,
    inputs: [
      { id: 'run', type: 'INPUT', label: 'Run command', device: 'Start/stop logic' },
      { id: 'current', type: 'ANALOG_INPUT', label: 'Motor current (A)', device: 'Current transducer 4–20 mA or drive feedback' },
      { id: 'reset', type: 'INPUT', label: 'Reset', device: 'Push button' },
    ],
    outputs: [
      { id: 'motor', type: 'OUTPUT', label: 'Motor', device: 'Contactor' },
      { id: 'overLamp', type: 'OUTPUT', label: 'Overload', device: 'Alarm' },
      { id: 'underLamp', type: 'OUTPUT', label: 'Underload', device: 'Alarm' },
    ],
    tryIt: ['Press Run, switch Run ON and set 40 A for 1 s (inrush), then 8 A.', 'Set 15 A for 3 s: overload trip.', 'Reset, set 1 A: underload trip after 3 s.'],
    steps: [
      { title: 'Overload', text: 'High current for longer than the inrush.' },
      { title: 'Start bypass', text: 'Ignore low current while starting.' },
      { title: 'Underload', text: 'Low current while running.' },
      { title: 'Latch', text: 'Reset by the operator.' },
    ],
    mistakes: [
      'An overload delay shorter than the start time, so every start trips.',
      'Underload limit too close to the normal no-load current.',
      'Replacing the motor\'s thermal overload protection with PLC logic; keep the certified protection device.',
    ],
    faq: [
      { q: 'How do I set the underload limit?', a: 'Measure the current at normal minimum load and at dry-run (or with the belt off); set the limit between them.' },
      { q: 'Can the drive do this?', a: 'Most VFDs have load-monitoring (underload/overload curves) and can report current over the network.' },
    ],
    blocks: ['ANALOG_COMPARATOR', 'TON', 'RS_LATCH', 'AND', 'OR', 'NOT'],
    challenges: ['start-stop'],
    scenarios: [
      {
        name: 'Overload and underload',
        steps: [
          { action: 'Start: inrush', set: { run: true, current: 40 }, waitMs: 1000, expect: { motor: true, overLamp: false } },
          { action: 'Normal load', set: { current: 8 }, waitMs: 3000, expect: { motor: true, underLamp: false } },
          { action: 'Short overload', set: { current: 15 }, waitMs: 1000, expect: { motor: true } },
          { action: 'Normal', set: { current: 8 }, waitMs: 500 },
          { action: 'Overload 2.5 s', set: { current: 15 }, waitMs: 2500, expect: { motor: false, overLamp: true } },
          { action: 'Reset', set: { current: 8, reset: true }, waitMs: 200, expect: { motor: true, overLamp: false } },
          { action: 'Dry running', set: { reset: false, current: 1 }, waitMs: 3500, expect: { motor: false, underLamp: true } },
          { action: 'Stop, reset', set: { run: false, reset: true }, waitMs: 200, expect: { underLamp: false } },
          { action: 'Restart: low current during start is ignored', set: { reset: false, run: true, current: 0 }, waitMs: 1800, expect: { motor: true } },
        ],
      },
    ],
  },
  {
    slug: 'undervoltage-trip-automatic-restart',
    title: 'Undervoltage protection with optional automatic restart',
    description: 'Stop a motor when the supply drops below 200 V, wait until it has been back above 210 V for 3 s, and restart automatically only if auto-restart is enabled.',
    answer:
      'Monitor the supply voltage with hysteresis. When it falls too low, stop the motor. When it has been healthy again for a stabilisation time, restart automatically if that is safe for the machine; otherwise require the operator to give a new start command.',
    level: 'intermediate',
    explanation: `- **Voltage OK**: on at ≥ **210 V**, off at ≤ **200 V** (hysteresis).
- **Stable** = voltage OK for **3 s**.
- **Run** latch: set by switching the run command on; reset by switching it off, or by a voltage dip when auto-restart is disabled.
- **Motor** = run latch AND stable.

Whether automatic restart is allowed is a safety decision (EN 60204-1 requires that unexpected restart cannot cause danger). Pumps and fans often restart automatically; machines with operators must not.`,
    circuit: `circuit "Undervoltage and restart" version 1 {
  voltage: ANALOG_INPUT(label="Supply voltage (V)", value=230)
  runCmd: INPUT(label="Run switch")
  autoRestart: INPUT(label="Auto-restart enabled", value=true)
  vOk: ANALOG_DIFFERENTIAL(label="OK: on 210 / off 200 V", onThreshold=210, offThreshold=200)
  stable: TON(label="Stable for 3 s", duration=3000)
  dip: NOT(label="Voltage low")
  manual: NOT(label="Auto-restart off")
  dipStop: AND(label="Dip without auto-restart")
  cmdOff: NOT(label="Run switch off")
  stopRun: OR(label="Clear run")
  startEdge: R_TRIG(label="Run switched on")
  run: RS_LATCH(label="Run")
  motorLogic: AND(label="Motor")
  motor: OUTPUT(label="Motor")
  fault: OUTPUT(label="Voltage fault")
  voltage.Q -> vOk.A
  vOk.Q -> stable.A
  vOk.Q -> dip.A
  autoRestart.Q -> manual.A
  dip.Q -> dipStop.A
  manual.Q -> dipStop.B
  runCmd.Q -> cmdOff.A
  cmdOff.Q -> stopRun.A
  dipStop.Q -> stopRun.B
  runCmd.Q -> startEdge.A
  startEdge.Q -> run.S
  stopRun.Q -> run.R
  run.Q -> motorLogic.A
  stable.Q -> motorLogic.B
  motorLogic.Q -> motor.A
  dip.Q -> fault.A
}`,
    inputs: [
      { id: 'voltage', type: 'ANALOG_INPUT', label: 'Supply voltage (V)', device: 'Voltage transducer or power meter' },
      { id: 'runCmd', type: 'INPUT', label: 'Run switch', device: 'Maintained switch' },
      { id: 'autoRestart', type: 'INPUT', label: 'Auto-restart enabled', device: 'Configuration (key switch)' },
    ],
    outputs: [
      { id: 'motor', type: 'OUTPUT', label: 'Motor', device: 'Contactor' },
      { id: 'fault', type: 'OUTPUT', label: 'Voltage fault', device: 'Alarm' },
    ],
    tryIt: ['Press Run and switch Run ON: the motor starts after 3 s of stable voltage.', 'Drop the voltage to 180 V and back to 230 V: it restarts 3 s later.', 'Disable auto-restart and repeat: it stays off until Run is switched off and on.'],
    steps: [
      { title: 'Detect the dip', text: 'Hysteresis on the voltage.' },
      { title: 'Wait for stability', text: 'On-delay on the healthy voltage.' },
      { title: 'Decide restart', text: 'Automatic only where safe; otherwise a new command.' },
    ],
    mistakes: [
      'Automatic restart of machines where people may be working.',
      'Restarting all motors at the same moment after a dip, causing a new dip (stagger them).',
      'No hysteresis, so the motor cycles on a weak supply.',
    ],
    faq: [
      { q: 'What about very short dips?', a: 'Contactors drop out within tens of milliseconds; ride-through for short dips needs delayed-dropout contactors, DC-held coils or drives with kinetic buffering.' },
      { q: 'Why a rising edge for the start?', a: 'So a run switch left on does not count as a new start after the latch has been cleared.' },
    ],
    blocks: ['ANALOG_DIFFERENTIAL', 'TON', 'RS_LATCH', 'R_TRIG', 'AND', 'OR', 'NOT'],
    challenges: ['start-stop'],
    scenarios: [
      {
        name: 'Auto-restart',
        steps: [
          { action: 'Run switched on', set: { voltage: 230, autoRestart: true, runCmd: true }, waitMs: 3500, expect: { motor: true, fault: false } },
          { action: 'Dip to 180 V', set: { voltage: 180 }, waitMs: 300, expect: { motor: false, fault: true } },
          { action: '205 V: still low', set: { voltage: 205 }, waitMs: 1000, expect: { motor: false, fault: true } },
          { action: 'Back to 230 V', set: { voltage: 230 }, waitMs: 2000, expect: { motor: false, fault: false } },
          { action: 'Stable: restart', waitMs: 1500, expect: { motor: true } },
          { action: 'Run switched off', set: { runCmd: false }, waitMs: 300, expect: { motor: false } },
        ],
      },
      {
        name: 'No auto-restart',
        steps: [
          { action: 'Running', set: { voltage: 230, autoRestart: false, runCmd: true }, waitMs: 3500, expect: { motor: true } },
          { action: 'Dip', set: { voltage: 180 }, waitMs: 300, expect: { motor: false } },
          { action: 'Voltage back for 4 s', set: { voltage: 230 }, waitMs: 4000, expect: { motor: false } },
          { action: 'Run switch off', set: { runCmd: false }, waitMs: 300, expect: { motor: false } },
          { action: 'Run switch on: new start', set: { runCmd: true }, waitMs: 300, expect: { motor: true } },
        ],
      },
    ],
  },
  {
    slug: 'ultrasonic-level-sensor-distance-to-level',
    title: 'Ultrasonic level sensor: convert distance to level and percent',
    description: 'An ultrasonic or radar sensor on top of a tank measures distance; level = mounting height − distance. Handle the blanking zone and lost echo. Live math.',
    answer:
      'Top-mounted ultrasonic and radar sensors measure the distance down to the surface, so level = sensor height above the bottom − distance. Because the sensor cannot measure very close to its face (the blanking distance), the usable maximum level is height − blanking. Flag readings inside the blanking zone or beyond the tank bottom as faults.',
    level: 'beginner',
    explanation: `- Sensor mounted **3.0 m** above the tank bottom, blanking distance **0.3 m**: usable maximum level **2.7 m**.
- **Level (m)** = 3.0 − distance.
- **Level (%)** = level ÷ 2.7 × 100, limited to 0–100.
- **Fault** = distance < 0.3 m (inside the blanking zone) or > 3.2 m (no echo or a false echo below the bottom).

| Distance | Level | % |
|---|---|---|
| 3.0 m | 0 m | 0 % |
| 1.65 m | 1.35 m | 50 % |
| 0.3 m | 2.7 m | 100 % |

Many sensors can do this conversion themselves (set the empty and full distances), outputting 4–20 mA as level directly.`,
    circuit: `circuit "Ultrasonic level" version 1 {
  distance: ANALOG_INPUT(label="Measured distance (m)", value=1.65)
  level: MATH_EXPRESSION(label="3.0 m − distance", expr="3 - A")
  percent: MATH_EXPRESSION(label="Percent of 2.7 m", expr="clamp(A / 2.7 * 100, 0, 100)")
  fault: MATH_EXPRESSION(label="Blanking or lost echo?", expr="A < 0.3 || A > 3.2")
  levelM: ANALOG_OUTPUT(label="Level (m)")
  levelPct: ANALOG_OUTPUT(label="Level (%)")
  faultOut: ANALOG_OUTPUT(label="Sensor fault (1 = yes)")
  distance.Q -> level.A
  level.Q -> percent.A
  distance.Q -> fault.A
  level.Q -> levelM.A
  percent.Q -> levelPct.A
  fault.Q -> faultOut.A
}`,
    inputs: [{ id: 'distance', type: 'ANALOG_INPUT', label: 'Measured distance (m)', device: 'Ultrasonic or radar level sensor' }],
    outputs: [
      { id: 'levelM', type: 'ANALOG_OUTPUT', label: 'Level (m)', device: 'HMI' },
      { id: 'levelPct', type: 'ANALOG_OUTPUT', label: 'Level (%)', device: 'HMI / control' },
      { id: 'faultOut', type: 'ANALOG_OUTPUT', label: 'Sensor fault (1 = yes)', device: 'Alarm' },
    ],
    tryIt: ['Press Run: 1.65 m distance is 1.35 m, 50 %.', 'Set 0.3 m: full. Set 0.2 m: fault (blanking zone).'],
    steps: [
      { title: 'Subtract', text: 'Mounting height − distance.' },
      { title: 'Scale', text: 'Against the usable span.' },
      { title: 'Check plausibility', text: 'Blanking zone and lost echo.' },
    ],
    mistakes: [
      'Allowing the tank to fill into the blanking zone, where readings jump to nonsense.',
      'Forgetting that distance and level run in opposite directions when scaling the 4–20 mA signal.',
      'Mounting the sensor near the inlet stream or a ladder, causing false echoes.',
    ],
    faq: [
      { q: 'Ultrasonic or radar?', a: 'Radar is unaffected by temperature, vapour and pressure; ultrasonic is cheaper and fine for water and wastewater.' },
      { q: 'How do I get volume?', a: 'For upright cylindrical tanks multiply by the cross-section area; for horizontal tanks see the horizontal tank volume guide.' },
    ],
    blocks: ['MATH_EXPRESSION'],
    challenges: ['sensor-scaling', 'tank-level'],
    scenarios: [
      {
        name: 'Conversion and faults',
        steps: [
          { action: '1.65 m', set: { distance: 1.65 }, waitMs: 200, expect: { levelM: 1.35, levelPct: 50, faultOut: 0 } },
          { action: '3.0 m: empty', set: { distance: 3 }, waitMs: 200, expect: { levelM: 0, levelPct: 0 } },
          { action: '0.3 m: full', set: { distance: 0.3 }, waitMs: 200, expect: { levelM: 2.7, levelPct: 100, faultOut: 0 } },
          { action: '0.2 m: blanking zone', set: { distance: 0.2 }, waitMs: 200, expect: { faultOut: 1, levelPct: 100 } },
          { action: '5 m: lost echo', set: { distance: 5 }, waitMs: 200, expect: { faultOut: 1, levelPct: 0 } },
        ],
      },
    ],
  },
  {
    slug: 'proportional-dosing-water-meter-pulses',
    title: 'Proportional dosing from a contact water meter (one stroke every N litres)',
    description: 'Count the pulses of a contact water meter and give the dosing pump one stroke every 50 litres, blocked with an alarm when the chemical tank is empty.',
    answer:
      'A contact (reed) water meter gives one pulse per fixed volume, for example 10 litres. Count the pulses; every N pulses, give the dosing pump one stroke and restart the count. The dose then follows the actual water used, whatever the flow rate. Block dosing and alarm when the chemical tank is low.',
    level: 'beginner',
    explanation: `- Water meter: **1 pulse = 10 L**.
- Every **5 pulses** (50 L) → one dosing **stroke** (0.5 s pulse). The counter resets itself on the next scan.
- A second counter totals the strokes for the HMI (chemical consumption).
- **Low chemical**: no strokes, alarm.

This is how water softener brine, boiler water treatment and chlorination of wells are often dosed without any analog flow measurement.`,
    circuit: `circuit "Proportional dosing" version 1 {
  meter: INPUT(label="Water meter pulse (10 L)")
  lowChem: INPUT(label="Chemical tank low")
  litres: COUNTER(label="Pulses since last stroke", limit=5)
  restart: SCAN_DELAY(label="Restart count")
  chemOk: NOT(label="Chemical available")
  strokeDemand: AND(label="Stroke due")
  stroke: PULSE_TIMER(label="Stroke", duration=500)
  strokes: COUNTER(label="Total strokes", limit=1000000)
  pump: OUTPUT(label="Dosing pump")
  alarm: OUTPUT(label="Chemical low alarm")
  strokeCount: ANALOG_OUTPUT(label="Strokes")
  meter.Q -> litres.CU
  litres.Q -> restart.A
  restart.Q -> litres.R
  lowChem.Q -> chemOk.A
  litres.Q -> strokeDemand.A
  chemOk.Q -> strokeDemand.B
  strokeDemand.Q -> stroke.A
  strokeDemand.Q -> strokes.CU
  stroke.Q -> pump.A
  lowChem.Q -> alarm.A
  strokes.CV -> strokeCount.A
}`,
    inputs: [
      { id: 'meter', type: 'INPUT', label: 'Water meter pulse (10 L)', device: 'Contact water meter (reed switch)' },
      { id: 'lowChem', type: 'INPUT', label: 'Chemical tank low', device: 'Level switch in the chemical tank' },
    ],
    outputs: [
      { id: 'pump', type: 'OUTPUT', label: 'Dosing pump', device: 'Solenoid dosing pump (pulse input)' },
      { id: 'alarm', type: 'OUTPUT', label: 'Chemical low alarm', device: 'Alarm' },
      { id: 'strokeCount', type: 'ANALOG_OUTPUT', label: 'Strokes', device: 'HMI' },
    ],
    tryIt: ['Switch to "Function blocks", pulse the meter 5 times: one stroke.', 'Switch Chemical tank low ON and pulse 5 more: no stroke, alarm.'],
    steps: [
      { title: 'Count meter pulses', text: 'Each one a fixed volume.' },
      { title: 'Stroke every N', text: 'Counter done bit, self-reset.' },
      { title: 'Protect', text: 'Block on low chemical.' },
    ],
    mistakes: [
      'Reed contacts bounce: debounce the meter input or the count runs high.',
      'Dosing pump stroke rate limit exceeded at high flow; check the maximum strokes per minute.',
      'Dosing into a stopped line because a meter contact stuck closed.',
    ],
    faq: [
      { q: 'How do I calculate N?', a: 'N = stroke volume ÷ (dose per litre × litres per pulse). For example 1 mL per stroke, 2 mL per 100 L, 10 L per pulse: one stroke every 5 pulses.' },
      { q: 'Can the pump do this itself?', a: 'Many dosing pumps have a contact input with a built-in divider/multiplier for exactly this.' },
    ],
    blocks: ['COUNTER', 'PULSE_TIMER', 'SCAN_DELAY', 'AND', 'NOT'],
    challenges: ['batch-counter'],
    scenarios: [
      {
        name: 'Dosing',
        steps: [
          ...pulses('meter', 4, 'Meter pulse'),
          { action: '40 L: no stroke yet', waitMs: 100, expect: { pump: false, strokeCount: 0 } },
          ...pulses('meter', 1, 'Meter pulse'),
          { action: '50 L: stroke', waitMs: 100, expect: { pump: true, strokeCount: 1 } },
          ...pulses('meter', 5, 'Meter pulse'),
          { action: '100 L', waitMs: 100, expect: { strokeCount: 2 } },
          { action: 'Chemical low', set: { lowChem: true }, waitMs: 600, expect: { alarm: true, pump: false } },
          ...pulses('meter', 5, 'Meter pulse'),
          { action: 'No stroke', waitMs: 300, expect: { strokeCount: 2, pump: false } },
        ],
      },
    ],
  },
  {
    slug: 'chicken-coop-door-automatic-light',
    title: 'Automatic chicken coop door: open at dawn, close at dusk, stop at the limits',
    description: 'Open the coop door when it has been light for a while and close it after a delay at dusk, driving the motor until the limit switch. Arduino/PLC logic.',
    answer:
      'Decide day or night from a light sensor with delays in both directions, so a passing cloud or a car\'s headlights do nothing. When it becomes day, run the motor up until the open limit switch; when it becomes night (after an extra delay so late hens get in), run it down until the closed limit switch.',
    level: 'beginner',
    explanation: `- **Day** latch: set after **3 s** of light, reset after **6 s** of darkness (in reality minutes; the closing delay gives hens time to go in).
- **Open motor** = day AND NOT open limit.
- **Close motor** = night AND NOT closed limit.

A light sensor works well because chickens go to roost by light, not by the clock. A real-time clock can be added as a backup ("never open before 6:00").`,
    circuit: `circuit "Chicken coop door" version 1 {
  light: INPUT(label="Daylight")
  isOpen: INPUT(label="Door open limit")
  isClosed: INPUT(label="Door closed limit", value=true)
  dawn: TON(label="Light for 3 s", duration=3000)
  dark: NOT(label="Dark")
  dusk: TON(label="Dark for 6 s", duration=6000)
  day: RS_LATCH(label="Day")
  night: NOT(label="Night")
  notOpen: NOT(label="Not fully open")
  notClosed: NOT(label="Not fully closed")
  upLogic: AND(label="Open the door")
  downLogic: AND(label="Close the door")
  up: OUTPUT(label="Motor open")
  down: OUTPUT(label="Motor close")
  light.Q -> dawn.A
  light.Q -> dark.A
  dark.Q -> dusk.A
  dawn.Q -> day.S
  dusk.Q -> day.R
  day.Q -> night.A
  isOpen.Q -> notOpen.A
  isClosed.Q -> notClosed.A
  day.Q -> upLogic.A
  notOpen.Q -> upLogic.B
  night.Q -> downLogic.A
  notClosed.Q -> downLogic.B
  upLogic.Q -> up.A
  downLogic.Q -> down.A
}`,
    inputs: [
      { id: 'light', type: 'INPUT', label: 'Daylight', device: 'LDR with threshold or light sensor module' },
      { id: 'isOpen', type: 'INPUT', label: 'Door open limit', device: 'Reed or micro switch at the top' },
      { id: 'isClosed', type: 'INPUT', label: 'Door closed limit', device: 'Reed or micro switch at the bottom' },
    ],
    outputs: [
      { id: 'up', type: 'OUTPUT', label: 'Motor open', device: 'Motor driver direction 1' },
      { id: 'down', type: 'OUTPUT', label: 'Motor close', device: 'Motor driver direction 2' },
    ],
    tryIt: ['Press Run and switch Daylight ON: after 3 s the door opens.', 'Switch Door closed OFF and Door open ON: the motor stops.', 'Switch Daylight OFF: after 6 s it closes.'],
    steps: [
      { title: 'Day or night', text: 'Light with delays both ways.' },
      { title: 'Drive to the limit', text: 'Motor until its limit switch.' },
    ],
    mistakes: [
      'No delays, so the door chatters at dusk or with car headlights.',
      'No motor timeout: a jammed door or broken switch burns out the motor (add a maximum run time).',
      'Closing too early and locking hens out.',
    ],
    faq: [
      { q: 'What if a hen is under the door?', a: 'Use a low-force motor or a slip clutch, and a maximum run time; some doors add a light curtain.' },
      { q: 'How do I run it on an Arduino?', a: 'The generated sketch works with an LDR module, two limit switches and an L298N or relay pair for the motor.' },
    ],
    blocks: ['TON', 'RS_LATCH', 'AND', 'NOT'],
    challenges: ['stairwell-light'],
    never: [{ when: { up: true, down: true }, message: 'Motor in both directions' }],
    scenarios: [
      {
        name: 'A day',
        steps: [
          { action: 'Night, door closed', set: { light: false, isClosed: true }, waitMs: 1000, expect: { up: false, down: false } },
          { action: 'Car headlights 2 s', set: { light: true }, waitMs: 2000, expect: { up: false } },
          { action: 'Dark', set: { light: false }, waitMs: 1000 },
          { action: 'Dawn', set: { light: true }, waitMs: 3500, expect: { up: true } },
          { action: 'Door rising', set: { isClosed: false }, waitMs: 1000, expect: { up: true } },
          { action: 'Fully open', set: { isOpen: true }, waitMs: 200, expect: { up: false } },
          { action: 'Cloud 4 s', set: { light: false }, waitMs: 4000, expect: { down: false } },
          { action: 'Sun again', set: { light: true }, waitMs: 1000 },
          { action: 'Dusk', set: { light: false }, waitMs: 6500, expect: { down: true } },
          { action: 'Door lowering', set: { isOpen: false }, waitMs: 1000, expect: { down: true } },
          { action: 'Closed', set: { isClosed: true }, waitMs: 200, expect: { down: false, up: false } },
        ],
      },
    ],
  },
  {
    slug: 'silo-discharge-vibrator-no-flow',
    title: 'Silo discharge: pulse a vibrator when material stops flowing (bridging)',
    description: 'When the feeder runs but the flow sensor sees no material, pulse the bin vibrator; if flow does not return within 15 s, alarm and stop the feeder.',
    answer:
      'Powders bridge or rat-hole above the silo outlet, so the feeder runs empty. Watch a flow sensor at the outlet: if there is no flow for a short time while the feeder runs, pulse a vibrator or air cannon to break the bridge. If flow has not returned after a longer time, the silo is empty or badly bridged: stop the feeder and alarm.',
    level: 'beginner',
    explanation: `- **No flow** = feeder requested AND NOT flow for **2 s**.
- **Vibrator** pulses **1 s on / 2 s off** while no flow (continuous vibration compacts the material and makes it worse).
- **Silo alarm** after **15 s** of no flow: latched, stops the feeder and the vibrator until reset.`,
    circuit: `circuit "Silo vibrator" version 1 {
  request: INPUT(label="Feeder requested")
  flow: INPUT(label="Material flowing")
  reset: INPUT(label="Reset")
  noFlowSig: NOT(label="No flow")
  noFlowRun: AND(label="Running without flow")
  shortWait: TON(label="No flow 2 s", duration=2000)
  longWait: TON(label="No flow 15 s", duration=15000)
  alarmLatch: RS_LATCH(label="Silo empty / bridged")
  ok: NOT(label="No alarm")
  pattern: CLOCK(label="Vibrator 1 s on, 2 s off", onTime=1000, offTime=2000)
  vibWant: AND(label="Vibrate")
  vibLogic: AND(label="Vibrator")
  feedLogic: AND(label="Feeder")
  feeder: OUTPUT(label="Feeder")
  vibrator: OUTPUT(label="Vibrator")
  alarm: OUTPUT(label="Silo alarm")
  flow.Q -> noFlowSig.A
  request.Q -> noFlowRun.A
  noFlowSig.Q -> noFlowRun.B
  noFlowRun.Q -> shortWait.A
  noFlowRun.Q -> longWait.A
  longWait.Q -> alarmLatch.S
  reset.Q -> alarmLatch.R
  alarmLatch.Q -> ok.A
  shortWait.Q -> vibWant.A
  pattern.Q -> vibWant.B
  vibWant.Q -> vibLogic.A
  ok.Q -> vibLogic.B
  request.Q -> feedLogic.A
  ok.Q -> feedLogic.B
  feedLogic.Q -> feeder.A
  vibLogic.Q -> vibrator.A
  alarmLatch.Q -> alarm.A
}`,
    inputs: [
      { id: 'request', type: 'INPUT', label: 'Feeder requested', device: 'Process demand' },
      { id: 'flow', type: 'INPUT', label: 'Material flowing', device: 'Microwave flow detector or level probe in the chute' },
      { id: 'reset', type: 'INPUT', label: 'Reset', device: 'Push button' },
    ],
    outputs: [
      { id: 'feeder', type: 'OUTPUT', label: 'Feeder', device: 'Rotary valve or screw feeder' },
      { id: 'vibrator', type: 'OUTPUT', label: 'Vibrator', device: 'Bin vibrator or air cannon valve' },
      { id: 'alarm', type: 'OUTPUT', label: 'Silo alarm', device: 'Alarm' },
    ],
    tryIt: ['Press Run, switch Feeder requested and Material flowing ON.', 'Switch Material flowing OFF: after 2 s the vibrator pulses.', 'Leave it off for 15 s: alarm, feeder stopped.'],
    steps: [
      { title: 'Detect no flow', text: 'While the feeder runs.' },
      { title: 'Pulse the vibrator', text: 'Short bursts, not continuous.' },
      { title: 'Give up and alarm', text: 'After a longer time.' },
    ],
    mistakes: [
      'Vibrating continuously or while the outlet is closed, which compacts the material.',
      'No alarm, so the vibrator hammers an empty silo for hours.',
      'Using the feeder motor current as the flow signal on light powders (too little difference).',
    ],
    faq: [
      { q: 'Vibrator or air cannon?', a: 'Vibrators suit smaller bins and free-flowing material; air cannons (blasters) break larger, cohesive bridges.' },
      { q: 'How do I prevent bridging?', a: 'Steeper cones, larger outlets, flow aids such as aeration pads, and avoiding long storage of moist material.' },
    ],
    blocks: ['TON', 'CLOCK', 'RS_LATCH', 'AND', 'NOT'],
    challenges: ['empty-hopper'],
    scenarios: [
      {
        name: 'Bridging',
        steps: [
          { action: 'Flowing', set: { request: true, flow: true }, waitMs: 3000, expect: { feeder: true }, during: [{ id: 'vibrator', onShare: [0, 0] }] },
          { action: 'No flow 1.5 s', set: { flow: false }, waitMs: 1500, expect: { vibrator: false } },
          { action: 'Vibrating', waitMs: 6000, during: [{ id: 'vibrator', onShare: [0.2, 0.5], minChanges: 2 }] },
          { action: 'Flow returns', set: { flow: true }, waitMs: 3000, expect: { vibrator: false, alarm: false }, during: [{ id: 'vibrator', onShare: [0, 0.4] }] },
          { action: 'Silo empty', set: { flow: false }, waitMs: 15500, expect: { alarm: true, feeder: false, vibrator: false } },
          { action: 'Refilled, reset', set: { flow: true, reset: true }, waitMs: 300, expect: { alarm: false, feeder: true } },
        ],
      },
    ],
  },
];
