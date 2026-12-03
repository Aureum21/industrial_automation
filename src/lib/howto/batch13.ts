import type { HowTo } from './types.ts';

/** Thirteenth batch: process control patterns and calculations. Verified by tests/howto.test.ts. */
export const HOW_TOS_BATCH_13: HowTo[] = [
  {
    slug: 'ratio-control-chemical-dosing',
    title: 'Ratio control: dose a chemical in proportion to flow (PLC)',
    description: 'Set the dosing rate as main flow × ratio, limit it to the pump capacity, and alarm when the limit is hit. Ratio control logic with exact values, live.',
    answer:
      'Multiply the measured main flow by the required ratio to get the dosing setpoint, so the dose follows the flow automatically. Limit it to what the dosing pump can deliver, and raise an alarm when the limit is reached because the ratio is then no longer met.',
    level: 'beginner',
    explanation: `- **Dosing setpoint** (L/h) = main flow (m³/h) × ratio (L per m³).
- **Limited** to the pump's maximum of **50 L/h**.
- **At limit** alarm when the unlimited value exceeds the maximum.

Ratio control is used for chlorination, coagulant dosing, blending two streams, fuel/air ratio, and adding colour or flavour in food production. The dosing pump then runs its own flow loop (or a stroke/speed setting) to deliver the setpoint.`,
    circuit: `circuit "Ratio control" version 1 {
  flow: ANALOG_INPUT(label="Main flow (m³/h)", value=10)
  ratio: ANALOG_INPUT(label="Ratio (L per m³)", value=2)
  demand: MATH_EXPRESSION(label="Flow × ratio", expr="A * B")
  limited: MATH_EXPRESSION(label="Limit to 50 L/h", expr="clamp(A, 0, 50)")
  atLimit: MATH_EXPRESSION(label="Above pump capacity?", expr="A > 50")
  setpoint: ANALOG_OUTPUT(label="Dosing setpoint (L/h)")
  limitAlarm: ANALOG_OUTPUT(label="At pump limit (1 = yes)")
  flow.Q -> demand.A
  ratio.Q -> demand.B
  demand.Q -> limited.A
  demand.Q -> atLimit.A
  limited.Q -> setpoint.A
  atLimit.Q -> limitAlarm.A
}`,
    inputs: [
      { id: 'flow', type: 'ANALOG_INPUT', label: 'Main flow (m³/h)', device: 'Flow meter on the main line' },
      { id: 'ratio', type: 'ANALOG_INPUT', label: 'Ratio (L per m³)', device: 'HMI setting' },
    ],
    outputs: [
      { id: 'setpoint', type: 'ANALOG_OUTPUT', label: 'Dosing setpoint (L/h)', device: 'Dosing pump speed or stroke' },
      { id: 'limitAlarm', type: 'ANALOG_OUTPUT', label: 'At pump limit (1 = yes)', device: 'Alarm' },
    ],
    tryIt: ['Press Run and change the main flow: the dose follows.', 'Raise the flow to 30 m³/h: the dose stops at 50 L/h and the limit alarm turns on.'],
    steps: [
      { title: 'Multiply', text: 'Setpoint = flow × ratio.' },
      { title: 'Limit', text: 'Clamp to the pump range.' },
      { title: 'Alarm', text: 'Tell the operator when the ratio cannot be met.' },
    ],
    mistakes: [
      'Dosing on a timer or fixed rate while the main flow varies.',
      'Ignoring the flow meter\'s low-flow cutoff: noise at zero flow doses chemical into a stopped line.',
      'No alarm at the pump limit, so under-dosing goes unnoticed.',
    ],
    faq: [
      { q: 'What about trim control on the result?', a: 'Many dosing systems add a slow PI loop on the measured result (for example residual chlorine) that adjusts the ratio. That is feedforward plus feedback.' },
      { q: 'What if the main flow has no meter?', a: 'Use the pump speed or a pulse-output meter; ratio control needs some measure of the main flow.' },
    ],
    blocks: ['MATH_EXPRESSION'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'Following the flow',
        steps: [
          { action: '10 m³/h × 2', set: { flow: 10, ratio: 2 }, waitMs: 200, expect: { setpoint: 20, limitAlarm: 0 } },
          { action: '20 m³/h', set: { flow: 20 }, waitMs: 200, expect: { setpoint: 40 } },
          { action: '30 m³/h: limited', set: { flow: 30 }, waitMs: 200, expect: { setpoint: 50, limitAlarm: 1 } },
          { action: 'Ratio 1.5', set: { ratio: 1.5 }, waitMs: 200, expect: { setpoint: 45, limitAlarm: 0 } },
          { action: 'No flow', set: { flow: 0 }, waitMs: 200, expect: { setpoint: 0 } },
        ],
      },
    ],
  },
  {
    slug: 'split-range-control-heating-cooling',
    title: 'Split-range control: one controller output for heating and cooling valves',
    description: 'Map a single 0-100 % controller output to a cooling valve (0-50 %) and a heating valve (50-100 %), never open together. Formulas and a live example.',
    answer:
      'Split the controller output in two: 50–100 % opens the heating valve from 0 to 100 %, and 50–0 % opens the cooling valve from 0 to 100 %. At 50 % both are closed, so heating and cooling never fight each other.',
    level: 'intermediate',
    explanation: `- **Heating valve** = clamp((output − 50) × 2, 0, 100)
- **Cooling valve** = clamp((50 − output) × 2, 0, 100)

| Controller output | Cooling | Heating |
|---|---|---|
| 0 % | 100 % | 0 % |
| 25 % | 50 % | 0 % |
| 50 % | 0 % | 0 % |
| 75 % | 0 % | 50 % |
| 100 % | 0 % | 100 % |

A small **dead band** around 50 % (for example 48–52 % with both closed) avoids switching between heating and cooling on noise. Split range is common for jacketed reactors, environmental chambers and pressure control with two valves.`,
    circuit: `circuit "Split-range control" version 1 {
  output: ANALOG_INPUT(label="Controller output %", value=50)
  heat: MATH_EXPRESSION(label="Heating: 50-100 %", expr="clamp((A - 50) * 2, 0, 100)")
  cool: MATH_EXPRESSION(label="Cooling: 50-0 %", expr="clamp((50 - A) * 2, 0, 100)")
  heating: ANALOG_OUTPUT(label="Heating valve %")
  cooling: ANALOG_OUTPUT(label="Cooling valve %")
  output.Q -> heat.A
  output.Q -> cool.A
  heat.Q -> heating.A
  cool.Q -> cooling.A
}`,
    inputs: [{ id: 'output', type: 'ANALOG_INPUT', label: 'Controller output %', device: 'PI controller output' }],
    outputs: [
      { id: 'heating', type: 'ANALOG_OUTPUT', label: 'Heating valve %', device: 'Steam or hot-water valve' },
      { id: 'cooling', type: 'ANALOG_OUTPUT', label: 'Cooling valve %', device: 'Cooling-water valve' },
    ],
    tryIt: ['Press Run and move the controller output from 0 to 100 %.', 'Watch the cooling valve close and the heating valve open.'],
    steps: [
      { title: 'One controller', text: 'Its output covers both actions.' },
      { title: 'Map each half', text: 'Scale and clamp to each valve.' },
      { title: 'Add a dead band', text: 'Optional, to avoid switching on noise.' },
    ],
    mistakes: [
      'Two separate controllers for heating and cooling that fight each other.',
      'Overlapping ranges, so both valves are open around 50 %.',
      'Very different heating and cooling gains: the loop may need gain scheduling for each half.',
    ],
    faq: [
      { q: 'Why not two controllers?', a: 'Two controllers with integral action wind up against each other. One controller with split outputs has one integral and cannot fight itself.' },
      { q: 'Can the split be uneven?', a: 'Yes, for example 0–40 % cooling and 40–100 % heating if the heating needs more resolution. Adjust the formulas accordingly.' },
    ],
    blocks: ['MATH_EXPRESSION', 'PI_CONTROLLER'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'Full range',
        steps: [
          { action: '0 %', set: { output: 0 }, waitMs: 200, expect: { cooling: 100, heating: 0 } },
          { action: '25 %', set: { output: 25 }, waitMs: 200, expect: { cooling: 50, heating: 0 } },
          { action: '50 %', set: { output: 50 }, waitMs: 200, expect: { cooling: 0, heating: 0 } },
          { action: '75 %', set: { output: 75 }, waitMs: 200, expect: { cooling: 0, heating: 50 } },
          { action: '100 %', set: { output: 100 }, waitMs: 200, expect: { cooling: 0, heating: 100 } },
          { action: 'Out of range 120 %', set: { output: 120 }, waitMs: 200, expect: { heating: 100, cooling: 0 } },
        ],
      },
    ],
  },
  {
    slug: 'override-control-low-select',
    title: 'Override (selector) control: low-select between a flow and a pressure limit',
    description: 'Two controllers share one valve: normally flow control, but a pressure-limit controller takes over by low select when pressure gets too high. Live example.',
    answer:
      'Feed both controller outputs into a low selector and send the lower one to the valve. Normally the flow controller is lower and in charge; if pressure climbs toward its limit, the pressure controller output drops below and takes over, protecting the equipment without a hard trip.',
    level: 'advanced',
    explanation: `- **Valve** = min(flow controller output, pressure limit controller output).
- **Override active** = pressure output < flow output: shown to the operator, because the flow setpoint is not being met.

High select works the same way for minimum limits (for example keeping a minimum flow). The controller that is not selected must not wind up: in practice its integral is limited by **external reset feedback** (the selected output fed back to both controllers), which DCS and many PLC PID blocks support.`,
    circuit: `circuit "Override control" version 1 {
  flowOut: ANALOG_INPUT(label="Flow controller output %", value=60)
  pressOut: ANALOG_INPUT(label="Pressure limit controller output %", value=100)
  select: MATH_EXPRESSION(label="Low select", expr="min(A, B)")
  active: MATH_EXPRESSION(label="Pressure override?", expr="B < A")
  valve: ANALOG_OUTPUT(label="Valve %")
  override: ANALOG_OUTPUT(label="Override active (1 = yes)")
  flowOut.Q -> select.A
  pressOut.Q -> select.B
  flowOut.Q -> active.A
  pressOut.Q -> active.B
  select.Q -> valve.A
  active.Q -> override.A
}`,
    inputs: [
      { id: 'flowOut', type: 'ANALOG_INPUT', label: 'Flow controller output %', device: 'Flow PI output' },
      { id: 'pressOut', type: 'ANALOG_INPUT', label: 'Pressure limit controller output %', device: 'Pressure PI output' },
    ],
    outputs: [
      { id: 'valve', type: 'ANALOG_OUTPUT', label: 'Valve %', device: 'Control valve' },
      { id: 'override', type: 'ANALOG_OUTPUT', label: 'Override active (1 = yes)', device: 'HMI indication' },
    ],
    tryIt: ['Press Run: the valve follows the flow controller.', 'Lower the pressure controller output below it: override active.'],
    steps: [
      { title: 'Two controllers', text: 'The normal one and the constraint.' },
      { title: 'Select', text: 'Low select for maximum limits, high select for minimum limits.' },
      { title: 'Show it', text: 'Tell the operator which controller is in charge.' },
      { title: 'Prevent windup', text: 'Use external reset feedback for the deselected controller.' },
    ],
    mistakes: [
      'Letting the deselected controller wind up, so it takes over too late.',
      'Using override instead of a safety trip for hazards that need one.',
      'Not showing which controller is in control.',
    ],
    faq: [
      { q: 'Where is override control used?', a: 'Compressor surge and motor load limits, boiler drum pressure, pump discharge pressure limits, furnace temperature limits.' },
      { q: 'Is this the same as cascade control?', a: 'No: cascade puts one controller\'s output into another\'s setpoint; override chooses between two controllers\' outputs.' },
    ],
    blocks: ['MATH_EXPRESSION', 'PI_CONTROLLER'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'Selection',
        steps: [
          { action: 'Normal: flow in charge', set: { flowOut: 60, pressOut: 100 }, waitMs: 200, expect: { valve: 60, override: 0 } },
          { action: 'Pressure limit closes in', set: { pressOut: 45 }, waitMs: 200, expect: { valve: 45, override: 1 } },
          { action: 'Flow demand drops below', set: { flowOut: 30 }, waitMs: 200, expect: { valve: 30, override: 0 } },
        ],
      },
    ],
  },
  {
    slug: 'rate-of-change-alarm',
    title: 'How to make a rate-of-change alarm (temperature rising too fast)',
    description: 'Calculate how fast a filtered signal changes per second and alarm when it rises too quickly, even below the absolute limit. PLC logic you can run.',
    answer:
      'Filter the measurement, subtract its value from the previous scan, and divide by the scan time to get the rate per second. Raise an alarm when the rate stays above a limit for a short time; it catches a runaway long before the absolute high alarm.',
    level: 'intermediate',
    explanation: `- **Filtered value**: low-pass filter (1 s), because differentiating raw noise gives wild rates.
- **Rate** = (filtered now − filtered previous scan) ÷ 0.1 s.
- **Alarm** = rate ≥ **2 °C/s** for 0.3 s.

Rate-of-change alarms are used for exothermic reactors (runaway), bearing temperatures, battery temperature, and tank levels that fall too fast (a leak or a burst pipe).

A step of +10 °C makes the filtered value rise at about 9 °C/s at first: alarm. A step of +1 °C peaks below 1 °C/s: no alarm.`,
    circuit: `circuit "Rate-of-change alarm" version 1 {
  temp: ANALOG_INPUT(label="Temperature °C", value=20)
  filtered: ANALOG_FILTER(label="Filter (1 s)", timeConstant=1000)
  previous: ANALOG_SCAN_DELAY(label="Previous scan")
  rate: MATH_EXPRESSION(label="Rate °C/s", expr="(A - B) / 0.1")
  limit: ANALOG_CONSTANT(label="2 °C/s", value=2)
  tooFast: ANALOG_COMPARATOR(label="Rate at or above limit", operation="gte")
  confirm: TON(label="Confirm", duration=300)
  alarm: OUTPUT(label="Rising too fast")
  rateOut: ANALOG_OUTPUT(label="Rate (°C/s)")
  temp.Q -> filtered.A
  filtered.Q -> previous.A
  filtered.Q -> rate.A
  previous.Q -> rate.B
  rate.Q -> tooFast.A
  limit.Q -> tooFast.B
  tooFast.Q -> confirm.A
  confirm.Q -> alarm.A
  rate.Q -> rateOut.A
}`,
    inputs: [{ id: 'temp', type: 'ANALOG_INPUT', label: 'Temperature °C', device: 'Temperature transmitter' }],
    outputs: [
      { id: 'alarm', type: 'OUTPUT', label: 'Rising too fast', device: 'Alarm' },
      { id: 'rateOut', type: 'ANALOG_OUTPUT', label: 'Rate (°C/s)', device: 'HMI value' },
    ],
    tryIt: ['Press Run and wait a few seconds.', 'Raise the temperature by 1 °C: no alarm. Raise it by 10 °C: alarm.'],
    steps: [
      { title: 'Filter', text: 'Smooth the signal before differentiating.' },
      { title: 'Differentiate', text: 'Difference to the previous scan ÷ scan time.' },
      { title: 'Alarm with a delay', text: 'Rate above the limit for a short time.' },
    ],
    mistakes: [
      'Differentiating the raw signal: noise produces huge rates.',
      'Using the scan-to-scan difference without dividing by the real scan time, which varies on some PLCs.',
      'A rate alarm without an absolute alarm as well.',
    ],
    faq: [
      { q: 'How do I measure over a longer window?', a: 'Compare with a value stored a fixed time ago (for example every 10 s) instead of the previous scan; it is less noisy.' },
      { q: 'What about falling too fast?', a: 'Alarm when the rate is below a negative limit, for example a level falling faster than the outflow can explain.' },
    ],
    blocks: ['ANALOG_FILTER', 'ANALOG_SCAN_DELAY', 'MATH_EXPRESSION', 'ANALOG_COMPARATOR', 'TON'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'Small and large steps',
        steps: [
          { action: 'Settle at 20 °C', set: { temp: 20 }, waitMs: 8000, expect: { alarm: false } },
          { action: '+1 °C', set: { temp: 21 }, waitMs: 3000, expect: { alarm: false }, during: [{ id: 'alarm', onShare: [0, 0] }] },
          { action: '+10 °C', set: { temp: 31 }, waitMs: 500, expect: { alarm: true } },
          { action: 'Settled at 31 °C', waitMs: 8000, expect: { alarm: false } },
        ],
      },
    ],
  },
  {
    slug: 'pipeline-leak-detection-flow-balance',
    title: 'How to detect a leak by comparing flow in and flow out (mass balance)',
    description: 'Compare the inlet and outlet flow of a pipe; if more goes in than comes out for longer than a delay, latch a leak alarm. PLC logic you can run live.',
    answer:
      'Measure the flow at both ends of a pipe or circuit and subtract. In a tight system they are equal apart from meter tolerance; if the inflow exceeds the outflow by more than a margin for longer than a short delay, something is leaking.',
    level: 'intermediate',
    explanation: `- **Imbalance** = flow in − flow out.
- **Leak suspected** = imbalance > **2 m³/h** (larger than the combined meter error).
- **Leak alarm** latches after the condition has lasted **3 s** (minutes in practice, to ride through transients when valves move). Reset clears it once the imbalance is gone.

This "mass balance" method is used on pipelines, cooling circuits and district heating. It cannot locate the leak, and small leaks hide inside the meter tolerance, so it complements rather than replaces inspection.`,
    circuit: `circuit "Leak detection" version 1 {
  flowIn: ANALOG_INPUT(label="Flow in (m³/h)", value=50)
  flowOut: ANALOG_INPUT(label="Flow out (m³/h)", value=50)
  reset: INPUT(label="Reset")
  diff: MATH_EXPRESSION(label="In minus out", expr="A - B")
  margin: ANALOG_CONSTANT(label="Margin 2 m³/h", value=2)
  suspect: ANALOG_COMPARATOR(label="Imbalance above margin", operation="gt")
  confirm: TON(label="Leak confirm time", duration=3000)
  balanced: NOT(label="Balanced")
  resetOk: AND(label="Reset allowed")
  leak: RS_LATCH(label="Leak")
  leakAlarm: OUTPUT(label="Leak alarm")
  imbalance: ANALOG_OUTPUT(label="Imbalance (m³/h)")
  flowIn.Q -> diff.A
  flowOut.Q -> diff.B
  diff.Q -> suspect.A
  margin.Q -> suspect.B
  suspect.Q -> confirm.A
  suspect.Q -> balanced.A
  reset.Q -> resetOk.A
  balanced.Q -> resetOk.B
  confirm.Q -> leak.S
  resetOk.Q -> leak.R
  leak.Q -> leakAlarm.A
  diff.Q -> imbalance.A
}`,
    inputs: [
      { id: 'flowIn', type: 'ANALOG_INPUT', label: 'Flow in (m³/h)', device: 'Flow meter at the inlet' },
      { id: 'flowOut', type: 'ANALOG_INPUT', label: 'Flow out (m³/h)', device: 'Flow meter at the outlet' },
      { id: 'reset', type: 'INPUT', label: 'Reset', device: 'Reset push button' },
    ],
    outputs: [
      { id: 'leakAlarm', type: 'OUTPUT', label: 'Leak alarm', device: 'Alarm, possibly closing an isolation valve' },
      { id: 'imbalance', type: 'ANALOG_OUTPUT', label: 'Imbalance (m³/h)', device: 'HMI value' },
    ],
    tryIt: ['Press Run and lower the outflow to 45 m³/h: after 3 s, leak alarm.', 'Restore it to 50 and press Reset.'],
    steps: [
      { title: 'Measure both ends', text: 'Same units and time base.' },
      { title: 'Compare with a margin', text: 'Larger than the meter error.' },
      { title: 'Confirm over time', text: 'Ignore short transients.' },
      { title: 'Latch', text: 'Reset only when balanced.' },
    ],
    mistakes: [
      'A margin smaller than the meter tolerance: constant false alarms.',
      'No delay: every valve movement or pump start causes an alarm.',
      'Ignoring changes in stored volume (a tank filling between the meters).',
    ],
    faq: [
      { q: 'How small a leak can this detect?', a: 'Roughly the combined uncertainty of the two meters, often 1–2 % of flow for good meters, and better when averaged over long periods.' },
      { q: 'What about leaks when nothing flows?', a: 'Use a pressure-hold test: isolate the section and watch for a pressure drop over time.' },
    ],
    blocks: ['MATH_EXPRESSION', 'ANALOG_COMPARATOR', 'TON', 'RS_LATCH'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'Leak and reset',
        steps: [
          { action: 'Balanced', set: { flowIn: 50, flowOut: 50 }, waitMs: 1000, expect: { leakAlarm: false, imbalance: 0 } },
          { action: 'Within tolerance', set: { flowOut: 49 }, waitMs: 4000, expect: { leakAlarm: false } },
          { action: 'Transient 1 s', set: { flowOut: 44 }, waitMs: 1000, expect: { leakAlarm: false } },
          { action: 'Balanced', set: { flowOut: 50 }, waitMs: 500 },
          { action: 'Leak: out 45', set: { flowOut: 45 }, waitMs: 3500, expect: { leakAlarm: true, imbalance: 5 } },
          { action: 'Reset while leaking', set: { reset: true }, waitMs: 200, expect: { leakAlarm: true } },
          { action: 'Repaired, reset', set: { flowOut: 50 }, waitMs: 200, expect: { leakAlarm: false } },
        ],
      },
    ],
  },
  {
    slug: 'tank-time-to-full-estimate',
    title: 'How to calculate time to full (or empty) for a tank',
    description: 'Estimate the minutes until a tank is full from its level and fill rate, and warn early. A simple HMI calculation in PLC logic, with exact values.',
    answer:
      'Divide the remaining space by the fill rate: minutes to full = (100 % − level) ÷ rate in % per minute. Show it to the operator and warn when it falls below a few minutes; when the rate is zero or negative, the tank is not filling and the estimate is meaningless.',
    level: 'beginner',
    explanation: `- **Minutes to full** = (100 − level) ÷ fill rate, only when the rate is positive (otherwise shown as 0).
- **Warning** when the estimate is positive and below **5 minutes**.

The fill rate can come from a flow meter (scaled to % of tank volume per minute) or from the level itself (difference over a minute). Operators use this to plan tank changes and to see an overfill coming before the high alarm.

For time to empty, use level ÷ emptying rate.`,
    circuit: `circuit "Time to full" version 1 {
  level: ANALOG_INPUT(label="Level %", value=50)
  rate: ANALOG_INPUT(label="Fill rate (% per minute)", value=5)
  minutes: MATH_EXPRESSION(label="Minutes to full", expr="B > 0 ? (100 - A) / B : 0")
  soon: MATH_EXPRESSION(label="Full within 5 min?", expr="A > 0 && A < 5")
  toFull: ANALOG_OUTPUT(label="Minutes to full")
  warning: ANALOG_OUTPUT(label="Full soon (1 = yes)")
  level.Q -> minutes.A
  rate.Q -> minutes.B
  minutes.Q -> soon.A
  minutes.Q -> toFull.A
  soon.Q -> warning.A
}`,
    inputs: [
      { id: 'level', type: 'ANALOG_INPUT', label: 'Level %', device: 'Level transmitter' },
      { id: 'rate', type: 'ANALOG_INPUT', label: 'Fill rate (% per minute)', device: 'Flow meter scaled to tank % per minute' },
    ],
    outputs: [
      { id: 'toFull', type: 'ANALOG_OUTPUT', label: 'Minutes to full', device: 'HMI value' },
      { id: 'warning', type: 'ANALOG_OUTPUT', label: 'Full soon (1 = yes)', device: 'HMI warning' },
    ],
    tryIt: ['Press Run and set level 50 %, rate 5 %/min: 10 minutes.', 'Set level 80 %: 4 minutes and a warning.', 'Set the rate to 0: no estimate.'],
    steps: [
      { title: 'Remaining space', text: '100 − level.' },
      { title: 'Divide by the rate', text: 'Only when filling.' },
      { title: 'Warn', text: 'Below a few minutes.' },
    ],
    mistakes: [
      'Dividing by zero when the rate is zero.',
      'Using a noisy instantaneous rate: filter it or average over a minute.',
      'Forgetting that 100 % may not be the usable maximum (use the high alarm level instead).',
    ],
    faq: [
      { q: 'How do I get the rate from the level?', a: 'Store the level once a minute and subtract: rate = level now − level a minute ago (% per minute).' },
      { q: 'Can I show a clock time?', a: 'Add the minutes to the current time from the PLC clock.' },
    ],
    blocks: ['MATH_EXPRESSION'],
    challenges: ['tank-level'],
    scenarios: [
      {
        name: 'Estimates',
        steps: [
          { action: '50 %, 5 %/min', set: { level: 50, rate: 5 }, waitMs: 200, expect: { toFull: 10, warning: 0 } },
          { action: '80 %', set: { level: 80 }, waitMs: 200, expect: { toFull: 4, warning: 1 } },
          { action: 'Rate 2 %/min', set: { rate: 2 }, waitMs: 200, expect: { toFull: 10, warning: 0 } },
          { action: 'Not filling', set: { rate: 0 }, waitMs: 200, expect: { toFull: 0, warning: 0 } },
          { action: 'Emptying', set: { rate: -3 }, waitMs: 200, expect: { toFull: 0, warning: 0 } },
        ],
      },
    ],
  },
  {
    slug: 'pump-minimum-flow-bypass-valve',
    title: 'How to protect a pump with a minimum-flow bypass (recirculation) valve',
    description: 'Open a recirculation valve when pump flow falls below its minimum and close it once flow has recovered, with hysteresis. Pump protection logic, live.',
    answer:
      'Centrifugal pumps overheat and cavitate when they run with too little flow. Open a bypass line back to the suction tank whenever the running pump\'s flow falls below its minimum, and close it again once the flow is comfortably above, using two thresholds so the valve does not hunt.',
    level: 'beginner',
    explanation: `- **Bypass demand**: hysteresis on flow, on at **20 m³/h** or below, off at **30 m³/h** or above (low trigger).
- **Bypass valve** = pump running AND bypass demand.
- **Low-flow alarm** if the flow stays below 10 m³/h for 5 s even with the bypass open, which points to a closed suction valve or a lost prime.

The minimum flow comes from the pump curve (often 10–30 % of best-efficiency flow).`,
    circuit: `circuit "Minimum flow bypass" version 1 {
  running: INPUT(label="Pump running")
  flow: ANALOG_INPUT(label="Pump flow (m³/h)", value=50)
  demand: ANALOG_DIFFERENTIAL(label="Bypass: on 20 / off 30", onThreshold=20, offThreshold=30)
  bypassLogic: AND(label="Open bypass")
  lowLimit: ANALOG_CONSTANT(label="10 m³/h", value=10)
  veryLow: ANALOG_COMPARATOR(label="Below 10 m³/h", operation="lt")
  lowRun: AND(label="Running at very low flow")
  lowTime: TON(label="Low flow time", duration=5000)
  bypass: OUTPUT(label="Bypass valve")
  alarm: OUTPUT(label="Low flow alarm")
  flow.Q -> demand.A
  running.Q -> bypassLogic.A
  demand.Q -> bypassLogic.B
  flow.Q -> veryLow.A
  lowLimit.Q -> veryLow.B
  running.Q -> lowRun.A
  veryLow.Q -> lowRun.B
  lowRun.Q -> lowTime.A
  bypassLogic.Q -> bypass.A
  lowTime.Q -> alarm.A
}`,
    inputs: [
      { id: 'running', type: 'INPUT', label: 'Pump running', device: 'Motor running feedback' },
      { id: 'flow', type: 'ANALOG_INPUT', label: 'Pump flow (m³/h)', device: 'Flow meter on the discharge' },
    ],
    outputs: [
      { id: 'bypass', type: 'OUTPUT', label: 'Bypass valve', device: 'Recirculation valve to the suction tank' },
      { id: 'alarm', type: 'OUTPUT', label: 'Low flow alarm', device: 'Alarm' },
    ],
    tryIt: ['Press Run, switch Pump running ON and set the flow to 15: bypass opens.', 'Raise to 25: stays open. 30: closes.', 'Set 5 m³/h for 5 s: low flow alarm.'],
    steps: [
      { title: 'Know the minimum', text: 'From the pump curve.' },
      { title: 'Hysteresis', text: 'Open below the minimum, close well above.' },
      { title: 'Only when running', text: 'AND with the running feedback.' },
    ],
    mistakes: [
      'No hysteresis: the valve hunts around the minimum.',
      'Bypass sized too small to protect the pump.',
      'Opening the bypass with the pump stopped, which drains the line backwards in some layouts.',
    ],
    faq: [
      { q: 'Can a VFD replace the bypass?', a: 'Slowing the pump reduces the minimum flow too, but at very low demand a bypass or a stop/sleep mode is still needed.' },
      { q: 'Are there self-acting valves for this?', a: 'Yes: automatic recirculation (ARC) valves open mechanically at low flow without any control system.' },
    ],
    blocks: ['ANALOG_DIFFERENTIAL', 'ANALOG_COMPARATOR', 'TON', 'AND'],
    challenges: ['tank-level'],
    scenarios: [
      {
        name: 'Low flow',
        steps: [
          { action: 'Running at 50 for 6 s', set: { running: true, flow: 50 }, waitMs: 6000, expect: { bypass: false, alarm: false } },
          { action: '15', set: { flow: 15 }, waitMs: 200, expect: { bypass: true } },
          { action: '25', set: { flow: 25 }, waitMs: 200, expect: { bypass: true } },
          { action: '30', set: { flow: 30 }, waitMs: 200, expect: { bypass: false } },
          { action: '5 for 5.5 s', set: { flow: 5 }, waitMs: 5500, expect: { bypass: true, alarm: true } },
          { action: 'Pump stopped', set: { running: false }, waitMs: 200, expect: { bypass: false, alarm: false } },
        ],
      },
    ],
  },
  {
    slug: 'dew-point-calculation-condensation-alarm',
    title: 'How to calculate dew point from temperature and humidity (condensation alarm)',
    description: 'Calculate the dew point with the Magnus formula in a PLC math block and alarm when a surface is within 2 °C of it, before condensation forms.',
    answer:
      'Use the Magnus formula: γ = ln(RH/100) + 17.62·T/(243.12 + T), dew point = 243.12·γ/(17.62 − γ). Compare it with the coldest surface temperature: if the surface is less than about 2 °C above the dew point, condensation is about to form.',
    level: 'intermediate',
    explanation: `The **dew point** is the temperature at which the air's moisture starts to condense. Any surface colder than it gets wet.

- **Dew point** (Magnus–Tetens, accurate to about ±0.4 °C between −45 and 60 °C) from air temperature and relative humidity.
- **Condensation risk** = surface temperature ≤ dew point + 2 °C.

At 20 °C and 50 % RH the dew point is about 9.3 °C. At 100 % RH it equals the air temperature.

Used for cold-water pipes and chilled ceilings, electrical cabinets (switch on the anti-condensation heater), paint shops and storage of moisture-sensitive goods.`,
    circuit: `circuit "Dew point" version 1 {
  air: ANALOG_INPUT(label="Air temperature °C", value=20)
  rh: ANALOG_INPUT(label="Relative humidity %", value=50)
  surface: ANALOG_INPUT(label="Surface temperature °C", value=15)
  dew: MATH_EXPRESSION(label="Dew point (Magnus)", expr="243.12 * (log(B / 100) + 17.62 * A / (243.12 + A)) / (17.62 - (log(B / 100) + 17.62 * A / (243.12 + A)))")
  risk: MATH_EXPRESSION(label="Surface within 2 °C of dew point?", expr="A <= B + 2")
  dewOut: ANALOG_OUTPUT(label="Dew point °C")
  alarm: ANALOG_OUTPUT(label="Condensation risk (1 = yes)")
  air.Q -> dew.A
  rh.Q -> dew.B
  surface.Q -> risk.A
  dew.Q -> risk.B
  dew.Q -> dewOut.A
  risk.Q -> alarm.A
}`,
    inputs: [
      { id: 'air', type: 'ANALOG_INPUT', label: 'Air temperature °C', device: 'Temperature sensor' },
      { id: 'rh', type: 'ANALOG_INPUT', label: 'Relative humidity %', device: 'Humidity sensor' },
      { id: 'surface', type: 'ANALOG_INPUT', label: 'Surface temperature °C', device: 'Contact sensor on the coldest surface' },
    ],
    outputs: [
      { id: 'dewOut', type: 'ANALOG_OUTPUT', label: 'Dew point °C', device: 'HMI value' },
      { id: 'alarm', type: 'ANALOG_OUTPUT', label: 'Condensation risk (1 = yes)', device: 'Alarm or heater enable' },
    ],
    tryIt: ['Press Run: 20 °C and 50 % give a dew point of about 9.3 °C.', 'Set the surface to 10 °C: condensation risk.', 'Raise the humidity to 80 % and watch the dew point climb.'],
    steps: [
      { title: 'Measure', text: 'Air temperature, humidity and the coldest surface.' },
      { title: 'Calculate', text: 'Magnus formula in a math block.' },
      { title: 'Compare with a margin', text: 'Alarm within about 2 °C.' },
    ],
    mistakes: [
      'Using log10 instead of the natural logarithm.',
      'A humidity of 0 % (sensor fault): the logarithm is undefined; check the sensor range first.',
      'Measuring air near a heat source instead of near the cold surface.',
    ],
    faq: [
      { q: 'How accurate is the Magnus formula?', a: 'About ±0.4 °C from −45 to 60 °C with these constants (17.62 and 243.12 °C), which is far better than most humidity sensors.' },
      { q: 'How do I use it to control a cabinet heater?', a: 'Switch the heater on when the cabinet temperature is within a few degrees of the dew point, with hysteresis.' },
    ],
    blocks: ['MATH_EXPRESSION'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'Dew point values',
        steps: [
          { action: '20 °C, 50 %', set: { air: 20, rh: 50, surface: 15 }, waitMs: 200, expect: { dewOut: 9.255174598981256, alarm: 0 } },
          { action: 'Surface 11 °C', set: { surface: 11 }, waitMs: 200, expect: { alarm: 1 } },
          { action: '25 °C, 80 %', set: { air: 25, rh: 80, surface: 24 }, waitMs: 200, expect: { dewOut: 21.306887199560098, alarm: 0 } },
          { action: '10 °C, 100 %', set: { air: 10, rh: 100, surface: 30 }, waitMs: 200, expect: { dewOut: 10, alarm: 0 } },
        ],
      },
    ],
  },
  {
    slug: 'energy-meter-integrate-power-kwh',
    title: 'How to calculate energy (kWh) from power in a PLC (integration)',
    description: 'Integrate a power measurement into energy by adding power × scan time every scan, with a reset. Includes a sped-up demo where one second counts as one hour.',
    answer:
      'Energy is power integrated over time: every scan, add power × scan time to a running total. In kW and hours that is kWh += kW × Δt (h). Keep the total in a retentive, high-precision variable and reset it only deliberately.',
    level: 'intermediate',
    explanation: `- **Energy** = previous energy + power × Δt. The previous value comes from a one-scan delay, which turns the math block into an integrator.
- **Demo scale**: to see something happen, **one second counts as one hour** (Δt = 0.1 h per 100 ms scan). 10 kW for 10 seconds therefore gives 100 kWh.
- **Reset** sets the total to zero.

On a real PLC the real Δt is tiny (0.1 s = 0.0000278 h), so use a 64-bit floating-point (LREAL) total or accumulate in Wh/Ws and carry over, otherwise small increments are lost to rounding. Better still, read the energy register of a power meter, which also handles power factor and phases correctly.`,
    circuit: `circuit "Energy integration" version 1 {
  power: ANALOG_INPUT(label="Power (kW)", value=0)
  reset: INPUT(label="Reset total")
  previous: ANALOG_SCAN_DELAY(label="Total (last scan)")
  add: MATH_EXPRESSION(label="Add power × 0.1 h", expr="A + B * 0.1")
  zero: ANALOG_CONSTANT(label="0", value=0)
  total: ANALOG_MUX(label="Reset to zero")
  energy: ANALOG_OUTPUT(label="Energy (kWh, 1 s = 1 h)")
  total.Q -> previous.A
  previous.Q -> add.A
  power.Q -> add.B
  add.Q -> total.A
  zero.Q -> total.B
  reset.Q -> total.S
  total.Q -> energy.A
}`,
    inputs: [
      { id: 'power', type: 'ANALOG_INPUT', label: 'Power (kW)', device: 'Power meter or transducer' },
      { id: 'reset', type: 'INPUT', label: 'Reset total', device: 'HMI button (protected)' },
    ],
    outputs: [{ id: 'energy', type: 'ANALOG_OUTPUT', label: 'Energy (kWh, 1 s = 1 h)', device: 'HMI value / report' }],
    tryIt: ['Switch to "Function blocks", press Run and set 10 kW: the total grows by 10 kWh per second.', 'Set 0 kW: it stops growing. Reset clears it.'],
    steps: [
      { title: 'Store the total', text: 'One-scan delay feeding back into an adder.' },
      { title: 'Add power × Δt', text: 'Every scan, in consistent units.' },
      { title: 'Reset deliberately', text: 'A protected reset, and keep the total retentive.' },
    ],
    mistakes: [
      'Single-precision totals that stop increasing once they are large (rounding).',
      'Assuming a fixed scan time when the PLC\'s scan varies; measure Δt each scan or use a fixed-time task.',
      'Integrating apparent power (kVA) instead of active power (kW).',
    ],
    faq: [
      { q: 'Why not count meter pulses?', a: 'That is often better: an energy meter with a pulse output (for example 1 pulse per kWh) is accurate and certified; see the flow totaliser guide for the counting.' },
      { q: 'How do I get daily totals?', a: 'At midnight, copy the total to a "yesterday" value and subtract the stored start value, or reset a second daily total.' },
    ],
    blocks: ['ANALOG_SCAN_DELAY', 'MATH_EXPRESSION', 'ANALOG_MUX'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'Integrate and reset',
        steps: [
          { action: 'No power', set: { power: 0 }, waitMs: 500, expect: { energy: 0 } },
          { action: '10 kW for 10 s', set: { power: 10 }, waitMs: 10000, expect: { energy: 100 } },
          { action: '0 kW', set: { power: 0 }, waitMs: 2000, expect: { energy: 100 } },
          { action: '5 kW for 2 s', set: { power: 5 }, waitMs: 2000, expect: { energy: 110 } },
          { action: 'Reset', set: { power: 0, reset: true }, waitMs: 200, expect: { energy: 0 } },
        ],
      },
    ],
  },
  {
    slug: 'pt100-resistance-to-temperature',
    title: 'How to convert PT100 resistance to temperature (formula and fault detection)',
    description: 'Convert a PT100 resistance to °C with the linear approximation, and flag open and shorted sensors from impossible resistance values. Live math example.',
    answer:
      'A PT100 has 100 Ω at 0 °C and gains about 0.385 Ω per °C, so temperature ≈ (R − 100) ÷ 0.385. A resistance far above the range means a broken wire; one far below means a short. RTD input cards do this for you, but the formula helps when you only get ohms.',
    level: 'beginner',
    explanation: `- **Temperature** ≈ (R − 100 Ω) ÷ 0.385 Ω/°C. This linear approximation is within about 0.5 °C between 0 and 100 °C; for wider ranges use the Callendar–Van Dusen equation or the card's built-in conversion.
- **Sensor fault** = R > 400 Ω (open circuit, about 850 °C) or R < 18 Ω (short, below −200 °C).

| R (Ω) | T (°C) |
|---|---|
| 80.75 | −50 |
| 100 | 0 |
| 119.25 | 50 |
| 138.5 | 100 |

A PT1000 works the same way with 1000 Ω at 0 °C and 3.85 Ω/°C.`,
    circuit: `circuit "PT100 conversion" version 1 {
  ohms: ANALOG_INPUT(label="Resistance (Ω)", value=100)
  temp: MATH_EXPRESSION(label="(R − 100) / 0.385", expr="(A - 100) / 0.385")
  fault: MATH_EXPRESSION(label="Open or shorted?", expr="A > 400 || A < 18")
  tempOut: ANALOG_OUTPUT(label="Temperature °C")
  faultOut: ANALOG_OUTPUT(label="Sensor fault (1 = yes)")
  ohms.Q -> temp.A
  ohms.Q -> fault.A
  temp.Q -> tempOut.A
  fault.Q -> faultOut.A
}`,
    inputs: [{ id: 'ohms', type: 'ANALOG_INPUT', label: 'Resistance (Ω)', device: 'PT100 measured by a resistance input' }],
    outputs: [
      { id: 'tempOut', type: 'ANALOG_OUTPUT', label: 'Temperature °C', device: 'Process value' },
      { id: 'faultOut', type: 'ANALOG_OUTPUT', label: 'Sensor fault (1 = yes)', device: 'Alarm' },
    ],
    tryIt: ['Press Run and set 138.5 Ω: 100 °C.', 'Set 1000 Ω (broken wire): sensor fault.'],
    steps: [
      { title: 'Subtract R0', text: '100 Ω at 0 °C.' },
      { title: 'Divide by the slope', text: '0.385 Ω per °C.' },
      { title: 'Check the range', text: 'Impossible values mean a wiring fault.' },
    ],
    mistakes: [
      'Two-wire connection over long cables: the lead resistance adds to the reading (0.4 Ω ≈ 1 °C). Use 3- or 4-wire.',
      'Using the linear formula far outside 0–100 °C.',
      'Treating an open sensor as a very high temperature in control.',
    ],
    faq: [
      { q: 'What is the exact formula?', a: 'Callendar–Van Dusen: R = R0 (1 + A·T + B·T²) above 0 °C with A = 3.9083e-3 and B = −5.775e-7; solve the quadratic for T.' },
      { q: 'PT100 or thermocouple?', a: 'PT100 is more accurate and stable up to about 600 °C; thermocouples reach higher temperatures and respond faster.' },
    ],
    blocks: ['MATH_EXPRESSION'],
    challenges: ['sensor-scaling'],
    scenarios: [
      {
        name: 'Conversion and faults',
        steps: [
          { action: '100 Ω', set: { ohms: 100 }, waitMs: 200, expect: { tempOut: 0, faultOut: 0 } },
          { action: '138.5 Ω', set: { ohms: 138.5 }, waitMs: 200, expect: { tempOut: 100 } },
          { action: '119.25 Ω', set: { ohms: 119.25 }, waitMs: 200, expect: { tempOut: 50 } },
          { action: '80.75 Ω', set: { ohms: 80.75 }, waitMs: 200, expect: { tempOut: -50 } },
          { action: 'Open circuit', set: { ohms: 1000 }, waitMs: 200, expect: { faultOut: 1 } },
          { action: 'Short', set: { ohms: 2 }, waitMs: 200, expect: { faultOut: 1 } },
        ],
      },
    ],
  },
];
