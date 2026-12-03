import type { HowTo } from './types.ts';

/** Fourteenth batch: everyday machines, building and home automation. Verified by tests/howto.test.ts. */
export const HOW_TOS_BATCH_14: HowTo[] = [
  {
    slug: 'plc-program-vending-machine',
    title: 'PLC program for a vending machine (coins, credit, dispense, refund)',
    description: 'Classic exercise: count coins into credit, dispense when the price is reached and a product is selected, and refund on request. Live PLC logic.',
    answer:
      'Count coin pulses with a counter whose limit is the price. When the credit reaches the price and the customer presses Select, give one dispense pulse and clear the credit. Refund returns the coins and also clears the credit.',
    level: 'intermediate',
    explanation: `- **Credit** counter: each coin pulse adds one unit; the counter limit (3) is the price.
- **Ready** lamp = credit ≥ price.
- **Vend** = rising edge of (Select AND ready) → 1 s **dispense** pulse.
- **Refund** = refund button while there is credit → 1 s **coin return** pulse.
- The credit is cleared after a vend or a refund (through a one-scan delay, because the decision depends on the credit itself).

This is a favourite exam exercise because it combines counting, comparison, edges and pulses. Real machines also handle several prices, change and sold-out sensors.`,
    circuit: `circuit "Vending machine" version 1 {
  coin: INPUT(label="Coin inserted")
  select: INPUT(label="Select product")
  refund: INPUT(label="Refund button")
  credit: COUNTER(label="Credit (coins)", limit=3)
  wantVend: AND(label="Selected with enough credit")
  vend: R_TRIG(label="Vend")
  dispenseTimer: PULSE_TIMER(label="Dispense time", duration=1000)
  zero: ANALOG_CONSTANT(label="0", value=0)
  hasCredit: ANALOG_COMPARATOR(label="Credit above 0", operation="gt")
  wantRefund: AND(label="Refund with credit")
  refundEdge: R_TRIG(label="Refund")
  refundTimer: PULSE_TIMER(label="Coin return time", duration=1000)
  clearNow: OR(label="Vend or refund")
  clear: SCAN_DELAY(label="Clear credit")
  dispense: OUTPUT(label="Dispense motor")
  coinReturn: OUTPUT(label="Coin return")
  ready: OUTPUT(label="Ready lamp")
  creditOut: ANALOG_OUTPUT(label="Credit")
  coin.Q -> credit.CU
  clear.Q -> credit.R
  select.Q -> wantVend.A
  credit.Q -> wantVend.B
  wantVend.Q -> vend.A
  vend.Q -> dispenseTimer.A
  credit.CV -> hasCredit.A
  zero.Q -> hasCredit.B
  refund.Q -> wantRefund.A
  hasCredit.Q -> wantRefund.B
  wantRefund.Q -> refundEdge.A
  refundEdge.Q -> refundTimer.A
  vend.Q -> clearNow.A
  refundEdge.Q -> clearNow.B
  clearNow.Q -> clear.A
  dispenseTimer.Q -> dispense.A
  refundTimer.Q -> coinReturn.A
  credit.Q -> ready.A
  credit.CV -> creditOut.A
}`,
    inputs: [
      { id: 'coin', type: 'INPUT', label: 'Coin inserted', device: 'Coin validator pulse' },
      { id: 'select', type: 'INPUT', label: 'Select product', device: 'Push button' },
      { id: 'refund', type: 'INPUT', label: 'Refund button', device: 'Push button' },
    ],
    outputs: [
      { id: 'dispense', type: 'OUTPUT', label: 'Dispense motor', device: 'Spiral or drop motor' },
      { id: 'coinReturn', type: 'OUTPUT', label: 'Coin return', device: 'Coin escrow release' },
      { id: 'ready', type: 'OUTPUT', label: 'Ready lamp', device: 'Lamp "make your selection"' },
      { id: 'creditOut', type: 'ANALOG_OUTPUT', label: 'Credit', device: 'Display' },
    ],
    tryIt: ['Switch to "Function blocks". Pulse Coin three times: Ready lights.', 'Pulse Select: the product is dispensed and the credit clears.', 'Insert one coin and press Refund.'],
    steps: [
      { title: 'Count coins', text: 'Counter with the price as its limit.' },
      { title: 'Vend once', text: 'Edge of Select AND enough credit starts a dispense pulse.' },
      { title: 'Refund', text: 'Only with credit; returns the coins.' },
      { title: 'Clear the credit', text: 'After a vend or refund.' },
    ],
    mistakes: [
      'Vending on the Select level: holding the button dispenses repeatedly.',
      'Clearing the credit in the same scan that decides the vend, so the vend never happens.',
      'Counting the coin validator\'s level instead of its pulse edges.',
    ],
    faq: [
      { q: 'How do I handle different prices?', a: 'Use the counter value (credit) and compare it with a price per product button; subtract the price instead of clearing.' },
      { q: 'How do I give change?', a: 'After a vend, credit − price is the change; pulse a coin hopper that many times.' },
    ],
    blocks: ['COUNTER', 'R_TRIG', 'PULSE_TIMER', 'ANALOG_COMPARATOR', 'SCAN_DELAY', 'AND', 'OR'],
    challenges: ['batch-counter', 'one-shot-valve'],
    scenarios: [
      {
        name: 'Buy and refund',
        steps: [
          { action: 'Select without credit', set: { select: true }, waitMs: 300, expect: { dispense: false } },
          { action: 'Coin 1', set: { select: false, coin: true }, waitMs: 100 },
          { action: 'Gap', set: { coin: false }, waitMs: 100 },
          { action: 'Coin 2', set: { coin: true }, waitMs: 100 },
          { action: 'Gap', set: { coin: false }, waitMs: 100, expect: { ready: false, creditOut: 2 } },
          { action: 'Select with too little credit', set: { select: true }, waitMs: 300, expect: { dispense: false } },
          { action: 'Coin 3', set: { select: false, coin: true }, waitMs: 100 },
          { action: 'Gap', set: { coin: false }, waitMs: 100, expect: { ready: true, creditOut: 3 } },
          { action: 'Select', set: { select: true }, waitMs: 300, expect: { dispense: true, creditOut: 0, ready: false } },
          { action: 'Dispense over', set: { select: false }, waitMs: 1000, expect: { dispense: false } },
          { action: 'One coin', set: { coin: true }, waitMs: 100 },
          { action: 'Gap', set: { coin: false }, waitMs: 100, expect: { creditOut: 1 } },
          { action: 'Refund', set: { refund: true }, waitMs: 300, expect: { coinReturn: true, creditOut: 0 } },
          { action: 'Refund again with no credit', set: { refund: false }, waitMs: 1200, expect: { coinReturn: false } },
          { action: 'Press', set: { refund: true }, waitMs: 300, expect: { coinReturn: false } },
        ],
      },
    ],
  },
  {
    slug: 'plc-program-coffee-machine',
    title: 'PLC program for a coffee machine (heat, grind, brew)',
    description: 'Coffee machine sequence: heat the water to 90 °C, grind for 2 s, pump hot water for 5 s, with a water tank interlock. Classic sequence exercise, live.',
    answer:
      'On Start (with water in the tank), heat the water until it reaches brewing temperature, then grind the beans for a set time, then pump the water through the coffee for a set time, and finish. A "hot" latch makes sure the sequence moves on only once, even if the temperature dips while brewing.',
    level: 'intermediate',
    explanation: `- **Cycle** latch: Start (water available) sets it; the end of brewing resets it.
- **Hot** latch: set when the water reaches **90 °C** during the cycle.
- **Heater** = cycle AND NOT hot.
- **Grinder** = hot AND NOT grind time (2 s).
- **Pump** = grind done AND NOT brew time (5 s).
- **No water** lamp, and Start is refused without water.`,
    circuit: `circuit "Coffee machine" version 1 {
  start: INPUT(label="Start")
  water: INPUT(label="Water in tank", value=true)
  temp: ANALOG_INPUT(label="Water temperature °C", value=20)
  canStart: AND(label="Start with water")
  finished: SCAN_DELAY(label="Brew finished")
  cycle: RS_LATCH(label="Making coffee")
  noCycle: NOT(label="Idle")
  brewTemp: ANALOG_CONSTANT(label="90 °C", value=90)
  isHot: ANALOG_COMPARATOR(label="At 90 °C", operation="gte")
  reachHot: AND(label="Hot during cycle")
  hot: RS_LATCH(label="Water ready")
  notHot: NOT(label="Heating")
  heatLogic: AND(label="Heat")
  grindTime: TON(label="Grind time", duration=2000)
  brewTime: TON(label="Brew time", duration=5000)
  notGround: NOT(label="Grinding")
  notBrewed: NOT(label="Brewing")
  grindLogic: AND(label="Grind")
  pumpLogic: AND(label="Brew")
  noWater: NOT(label="Tank empty")
  heater: OUTPUT(label="Heater")
  grinder: OUTPUT(label="Grinder")
  pump: OUTPUT(label="Brew pump")
  waterLamp: OUTPUT(label="Fill water lamp")
  start.Q -> canStart.A
  water.Q -> canStart.B
  brewTime.Q -> finished.A
  canStart.Q -> cycle.S
  finished.Q -> cycle.R
  cycle.Q -> noCycle.A
  temp.Q -> isHot.A
  brewTemp.Q -> isHot.B
  cycle.Q -> reachHot.A
  isHot.Q -> reachHot.B
  reachHot.Q -> hot.S
  noCycle.Q -> hot.R
  hot.Q -> notHot.A
  cycle.Q -> heatLogic.A
  notHot.Q -> heatLogic.B
  hot.Q -> grindTime.A
  grindTime.Q -> brewTime.A
  grindTime.Q -> notGround.A
  brewTime.Q -> notBrewed.A
  hot.Q -> grindLogic.A
  notGround.Q -> grindLogic.B
  grindTime.Q -> pumpLogic.A
  notBrewed.Q -> pumpLogic.B
  water.Q -> noWater.A
  heatLogic.Q -> heater.A
  grindLogic.Q -> grinder.A
  pumpLogic.Q -> pump.A
  noWater.Q -> waterLamp.A
}`,
    inputs: [
      { id: 'start', type: 'INPUT', label: 'Start', device: 'Push button' },
      { id: 'water', type: 'INPUT', label: 'Water in tank', device: 'Float switch in the tank' },
      { id: 'temp', type: 'ANALOG_INPUT', label: 'Water temperature °C', device: 'NTC or PT100 on the boiler' },
    ],
    outputs: [
      { id: 'heater', type: 'OUTPUT', label: 'Heater', device: 'Boiler heater relay' },
      { id: 'grinder', type: 'OUTPUT', label: 'Grinder', device: 'Grinder motor' },
      { id: 'pump', type: 'OUTPUT', label: 'Brew pump', device: 'Pump' },
      { id: 'waterLamp', type: 'OUTPUT', label: 'Fill water lamp', device: 'LED' },
    ],
    tryIt: ['Press Run, switch Start on and off: the heater runs.', 'Set the water temperature to 90 °C: grinding 2 s, then brewing 5 s.', 'Switch Water in tank OFF: Start is refused.'],
    steps: [
      { title: 'Latch the cycle', text: 'Start only with water.' },
      { title: 'Heat', text: 'Until the brewing temperature; remember it was reached.' },
      { title: 'Grind, then brew', text: 'Two chained timers.' },
      { title: 'Finish', text: 'Brew time over resets everything.' },
    ],
    mistakes: [
      'Using the temperature directly as the step condition: a dip during brewing restarts the heating step.',
      'Running the pump with an empty tank.',
      'No overheat protection on the boiler (a thermal cut-out is required in real machines).',
    ],
    faq: [
      { q: 'How do I keep the water hot while brewing?', a: 'Add a hysteresis band (for example 88–92 °C) that drives the heater during the brew step too.' },
      { q: 'How do I offer espresso and lungo?', a: 'Two Start buttons that select different brew times, for example with a multiplexer for the duration or two brew timers.' },
    ],
    blocks: ['RS_LATCH', 'TON', 'ANALOG_COMPARATOR', 'SCAN_DELAY', 'AND', 'NOT'],
    challenges: ['star-delta'],
    never: [{ when: { grinder: true, pump: true }, message: 'Grinding and brewing together' }],
    scenarios: [
      {
        name: 'One coffee',
        steps: [
          { action: 'Start', set: { water: true, temp: 20, start: true }, waitMs: 200, expect: { heater: true, grinder: false, waterLamp: false } },
          { action: 'Heating', set: { start: false, temp: 60 }, waitMs: 1000, expect: { heater: true } },
          { action: '90 °C', set: { temp: 90 }, waitMs: 200, expect: { heater: false, grinder: true } },
          { action: 'Temperature dips', set: { temp: 85 }, waitMs: 1000, expect: { heater: false, grinder: true } },
          { action: 'Grind over', waitMs: 1000, expect: { grinder: false, pump: true } },
          { action: 'Brewing', waitMs: 4000, expect: { pump: true } },
          { action: 'Done', waitMs: 1200, expect: { pump: false, heater: false } },
          { action: 'Next coffee heats again', set: { temp: 70, start: true }, waitMs: 200, expect: { heater: true, grinder: false } },
        ],
      },
      {
        name: 'No water',
        steps: [{ action: 'Start with an empty tank', set: { water: false, start: true }, waitMs: 300, expect: { heater: false, waterLamp: true } }],
      },
    ],
  },
  {
    slug: 'railway-level-crossing-control',
    title: 'How a railway level crossing works: flashing lights, bell and barriers (PLC logic)',
    description: 'Level crossing sequence: train detected, lights flash and bell rings, barriers lower after a delay, rise after the train leaves. Live logic with interlocks.',
    answer:
      'When a train is detected approaching, start the alternating red lights and the bell at once, lower the barriers after a warning time, and keep everything down until the train has passed the exit sensor. Then raise the barriers and stop the lights once they are fully up.',
    level: 'intermediate',
    explanation: `**Note:** real level crossings are safety systems built to railway standards with fail-safe hardware; this is a teaching model.

- **Occupied** latch: set by the approach sensor, reset when the train has fully passed (falling edge of the exit sensor).
- **Warning** = occupied OR barriers not fully up. Lights keep flashing until the barriers are back up.
- **Lights** alternate left/right at 1 Hz while warning.
- **Bell** rings while warning and the barriers are not yet down.
- **Lower** after **4 s** of warning, until the down limit; **raise** when no longer occupied, until the up limit.`,
    circuit: `circuit "Level crossing" version 1 {
  approach: INPUT(label="Train approaching")
  exit: INPUT(label="Train at exit sensor")
  isUp: INPUT(label="Barriers up", value=true)
  isDown: INPUT(label="Barriers down")
  passed: F_TRIG(label="Train has passed")
  occupied: RS_LATCH(label="Crossing occupied")
  notUp: NOT(label="Barriers not up")
  warning: OR(label="Warning")
  flash: CLOCK(label="Flash 1 Hz", onTime=500, offTime=500)
  notFlash: NOT(label="Other phase")
  left: AND(label="Left light")
  right: AND(label="Right light")
  notDown: NOT(label="Barriers not down")
  bellLogic: AND(label="Bell")
  warnTime: TON(label="Warning time", duration=4000)
  lowerLogic: AND(label="Lower")
  free: NOT(label="Not occupied")
  raiseLogic: AND(label="Raise")
  lightL: OUTPUT(label="Light left")
  lightR: OUTPUT(label="Light right")
  bell: OUTPUT(label="Bell")
  lower: OUTPUT(label="Lower barriers")
  raise: OUTPUT(label="Raise barriers")
  exit.Q -> passed.A
  approach.Q -> occupied.S
  passed.Q -> occupied.R
  isUp.Q -> notUp.A
  occupied.Q -> warning.A
  notUp.Q -> warning.B
  flash.Q -> notFlash.A
  warning.Q -> left.A
  flash.Q -> left.B
  warning.Q -> right.A
  notFlash.Q -> right.B
  isDown.Q -> notDown.A
  warning.Q -> bellLogic.A
  notDown.Q -> bellLogic.B
  occupied.Q -> warnTime.A
  warnTime.Q -> lowerLogic.A
  notDown.Q -> lowerLogic.B
  occupied.Q -> free.A
  free.Q -> raiseLogic.A
  notUp.Q -> raiseLogic.B
  left.Q -> lightL.A
  right.Q -> lightR.A
  bellLogic.Q -> bell.A
  lowerLogic.Q -> lower.A
  raiseLogic.Q -> raise.A
}`,
    inputs: [
      { id: 'approach', type: 'INPUT', label: 'Train approaching', device: 'Track circuit or axle counter before the crossing' },
      { id: 'exit', type: 'INPUT', label: 'Train at exit sensor', device: 'Track circuit after the crossing' },
      { id: 'isUp', type: 'INPUT', label: 'Barriers up', device: 'Barrier position switch' },
      { id: 'isDown', type: 'INPUT', label: 'Barriers down', device: 'Barrier position switch' },
    ],
    outputs: [
      { id: 'lightL', type: 'OUTPUT', label: 'Light left', device: 'Red road light' },
      { id: 'lightR', type: 'OUTPUT', label: 'Light right', device: 'Red road light' },
      { id: 'bell', type: 'OUTPUT', label: 'Bell', device: 'Warning bell' },
      { id: 'lower', type: 'OUTPUT', label: 'Lower barriers', device: 'Barrier motors down' },
      { id: 'raise', type: 'OUTPUT', label: 'Raise barriers', device: 'Barrier motors up' },
    ],
    tryIt: ['Switch Train approaching on and off: lights and bell start.', 'After 4 s the barriers lower: switch Barriers up OFF and Barriers down ON.', 'Switch the exit sensor on and off: the barriers rise; switch them up to stop the lights.'],
    steps: [
      { title: 'Detect the train', text: 'Approach sets, passing the exit resets.' },
      { title: 'Warn first', text: 'Lights and bell before the barriers move.' },
      { title: 'Lower, then hold', text: 'Down until the train has passed.' },
      { title: 'Clear', text: 'Raise, and stop the lights only when up.' },
    ],
    mistakes: [
      'Lowering the barriers without a warning time, trapping vehicles on the crossing.',
      'Stopping the lights as soon as the train passes, while the barriers are still moving.',
      'Counting only one sensor: a second train arriving from the other side must keep the crossing closed.',
    ],
    faq: [
      { q: 'How long is the warning time in reality?', a: 'It depends on the country and crossing type; typically several seconds of lights before barriers start, and at least 20–30 s between warning start and the train arriving.' },
      { q: 'What happens on a power failure?', a: 'Real barriers fall to the closed position by gravity and the lights run from batteries: the safe state is closed.' },
    ],
    blocks: ['RS_LATCH', 'F_TRIG', 'CLOCK', 'TON', 'AND', 'OR', 'NOT'],
    challenges: ['flashing-beacon'],
    never: [
      { when: { lower: true, raise: true }, message: 'Lower and raise together' },
      { when: { lightL: true, lightR: true }, message: 'Both lights on together (they must alternate)' },
    ],
    scenarios: [
      {
        name: 'A train passes',
        steps: [
          { action: 'Idle', set: { isUp: true }, waitMs: 500, expect: { bell: false, lightL: false, lightR: false, lower: false } },
          { action: 'Train approaching', set: { approach: true }, waitMs: 2000, expect: { bell: true, lower: false }, during: [{ id: 'lightL', onShare: [0.3, 0.7], minChanges: 2 }] },
          { action: 'Warning time over', set: { approach: false }, waitMs: 2200, expect: { lower: true } },
          { action: 'Barriers down', set: { isUp: false, isDown: true }, waitMs: 300, expect: { lower: false, bell: false } },
          { action: 'Train at the exit', set: { exit: true }, waitMs: 2000, expect: { raise: false } },
          { action: 'Train gone', set: { exit: false }, waitMs: 300, expect: { raise: true } },
          { action: 'Barriers moving up: lights still flash', set: { isDown: false }, waitMs: 2000, during: [{ id: 'lightR', onShare: [0.3, 0.7], minChanges: 2 }] },
          { action: 'Barriers up', set: { isUp: true }, waitMs: 300, expect: { raise: false, lightL: false, lightR: false } },
        ],
      },
    ],
  },
  {
    slug: 'thermostat-window-open-detection',
    title: 'How to turn heating off when a window is open (with frost protection)',
    description: 'Room heating that pauses when a window contact reports open for more than a few seconds, but still protects against frost. Building automation logic.',
    answer:
      'Block the room heating when the window contact has been open for a short delay, so a quick open-and-close for a moment does not matter but airing does not heat the street. Keep a frost protection override that heats anyway below a few degrees.',
    level: 'beginner',
    explanation: `- **Comfort heating**: hysteresis on room temperature, on at **20 °C**, off at **21 °C** (low trigger).
- **Window open** confirmed after **5 s** (typically 30–60 s).
- **Frost protection**: at **5 °C** or below the heating runs regardless.
- **Heating** = (comfort AND NOT window open) OR frost.`,
    circuit: `circuit "Window-open heating stop" version 1 {
  temp: ANALOG_INPUT(label="Room °C", value=19)
  window: INPUT(label="Window open")
  comfort: ANALOG_DIFFERENTIAL(label="On 20 / off 21 °C", onThreshold=20, offThreshold=21)
  confirmed: TON(label="Window open delay", duration=5000)
  closed: NOT(label="Window not open")
  frostLimit: ANALOG_CONSTANT(label="5 °C", value=5)
  frost: ANALOG_COMPARATOR(label="At or below 5 °C", operation="lte")
  normalHeat: AND(label="Heat, window closed")
  heatLogic: OR(label="Heat")
  heating: OUTPUT(label="Heating valve")
  windowLamp: OUTPUT(label="Window open indication")
  temp.Q -> comfort.A
  window.Q -> confirmed.A
  confirmed.Q -> closed.A
  temp.Q -> frost.A
  frostLimit.Q -> frost.B
  comfort.Q -> normalHeat.A
  closed.Q -> normalHeat.B
  normalHeat.Q -> heatLogic.A
  frost.Q -> heatLogic.B
  heatLogic.Q -> heating.A
  confirmed.Q -> windowLamp.A
}`,
    inputs: [
      { id: 'temp', type: 'ANALOG_INPUT', label: 'Room °C', device: 'Room temperature sensor' },
      { id: 'window', type: 'INPUT', label: 'Window open', device: 'Window contact' },
    ],
    outputs: [
      { id: 'heating', type: 'OUTPUT', label: 'Heating valve', device: 'Radiator or floor heating actuator' },
      { id: 'windowLamp', type: 'OUTPUT', label: 'Window open indication', device: 'Room unit or BMS' },
    ],
    tryIt: ['Press Run at 19 °C: heating on.', 'Open the window for 5 s: heating off.', 'Set 4 °C with the window open: frost protection heats.'],
    steps: [
      { title: 'Normal thermostat', text: 'Hysteresis band.' },
      { title: 'Window delay', text: 'Ignore brief openings.' },
      { title: 'Frost override', text: 'Heat below a minimum regardless.' },
    ],
    mistakes: [
      'No delay: opening a window for a second interrupts heating.',
      'No frost protection: pipes freeze while a window is left open in winter.',
      'Blocking ventilation systems the same way without checking air quality requirements.',
    ],
    faq: [
      { q: 'Can I detect an open window without a contact?', a: 'Some thermostats detect a sudden temperature drop instead (see the rate-of-change guide); a contact is more reliable.' },
      { q: 'Should cooling stop too?', a: 'Yes, the same logic applies to cooling with an open window.' },
    ],
    blocks: ['ANALOG_DIFFERENTIAL', 'ANALOG_COMPARATOR', 'TON', 'AND', 'OR', 'NOT'],
    challenges: ['tank-level'],
    scenarios: [
      {
        name: 'Window and frost',
        steps: [
          { action: '19 °C', set: { temp: 19 }, waitMs: 200, expect: { heating: true } },
          { action: 'Window open 2 s', set: { window: true }, waitMs: 2000, expect: { heating: true } },
          { action: 'Window open 5.5 s', waitMs: 3500, expect: { heating: false, windowLamp: true } },
          { action: 'Cold air: 4 °C', set: { temp: 4 }, waitMs: 200, expect: { heating: true } },
          { action: 'Window closed at 18 °C', set: { window: false, temp: 18 }, waitMs: 200, expect: { heating: true, windowLamp: false } },
          { action: '21 °C', set: { temp: 21 }, waitMs: 200, expect: { heating: false } },
        ],
      },
    ],
  },
  {
    slug: 'aquarium-controller-arduino-plc',
    title: 'Aquarium controller: lights, heater, auto top-off with timeout, feeder',
    description: 'Aquarium automation logic: light schedule, heater band, auto top-off pump that locks out if it runs too long, and a timed feeder pulse. Arduino/PLC.',
    answer:
      'Switch the lights from a day signal, hold the water temperature with a heater band, top off evaporated water with a pump that stops and locks out if it runs too long (a stuck float would otherwise flood the room), and give the feeder a short pulse at feeding time.',
    level: 'beginner',
    explanation: `- **Lights** = day signal.
- **Heater**: on at **24.5 °C** or below, off at **25.5 °C** or above.
- **Top-off pump** runs while the low-level float reports low, but a run longer than **10 s** latches a **top-off fault** and stops it until reset. That timeout is the most important line in any auto top-off.
- **Feeder**: a 2 s pulse on the rising edge of the feeding-time signal.`,
    circuit: `circuit "Aquarium controller" version 1 {
  day: INPUT(label="Day time")
  temp: ANALOG_INPUT(label="Water °C", value=25)
  low: INPUT(label="Water level low")
  feedTime: INPUT(label="Feeding time")
  reset: INPUT(label="Reset top-off fault")
  band: ANALOG_DIFFERENTIAL(label="Heat: on 24.5 / off 25.5", onThreshold=24.5, offThreshold=25.5)
  noFault: NOT(label="Top-off OK")
  topLogic: AND(label="Top off")
  runTime: TON(label="Max top-off time", duration=10000)
  fault: RS_LATCH(label="Top-off fault")
  feedEdge: R_TRIG(label="Feeding starts")
  feedPulse: PULSE_TIMER(label="Feed time", duration=2000)
  lights: OUTPUT(label="Lights")
  heater: OUTPUT(label="Heater")
  pump: OUTPUT(label="Top-off pump")
  feeder: OUTPUT(label="Feeder")
  faultLamp: OUTPUT(label="Top-off fault")
  temp.Q -> band.A
  fault.Q -> noFault.A
  low.Q -> topLogic.A
  noFault.Q -> topLogic.B
  low.Q -> runTime.A
  runTime.Q -> fault.S
  reset.Q -> fault.R
  feedTime.Q -> feedEdge.A
  feedEdge.Q -> feedPulse.A
  day.Q -> lights.A
  band.Q -> heater.A
  topLogic.Q -> pump.A
  feedPulse.Q -> feeder.A
  fault.Q -> faultLamp.A
}`,
    inputs: [
      { id: 'day', type: 'INPUT', label: 'Day time', device: 'Clock or RTC schedule' },
      { id: 'temp', type: 'ANALOG_INPUT', label: 'Water °C', device: 'DS18B20 waterproof sensor' },
      { id: 'low', type: 'INPUT', label: 'Water level low', device: 'Float or optical level switch' },
      { id: 'feedTime', type: 'INPUT', label: 'Feeding time', device: 'Clock schedule' },
      { id: 'reset', type: 'INPUT', label: 'Reset top-off fault', device: 'Button' },
    ],
    outputs: [
      { id: 'lights', type: 'OUTPUT', label: 'Lights', device: 'LED light relay' },
      { id: 'heater', type: 'OUTPUT', label: 'Heater', device: 'Heater relay' },
      { id: 'pump', type: 'OUTPUT', label: 'Top-off pump', device: 'Small pump from the reservoir' },
      { id: 'feeder', type: 'OUTPUT', label: 'Feeder', device: 'Auto feeder motor' },
      { id: 'faultLamp', type: 'OUTPUT', label: 'Top-off fault', device: 'Warning LED' },
    ],
    tryIt: ['Press Run and switch Water level low ON for 3 s: the pump tops off.', 'Leave it ON for 10 s: fault, pump off.', 'Switch Feeding time ON: a 2 s feeder pulse.'],
    steps: [
      { title: 'Lights', text: 'From a schedule.' },
      { title: 'Heater band', text: 'One degree of hysteresis.' },
      { title: 'Top-off with timeout', text: 'Latch a fault if the pump runs too long.' },
      { title: 'Feeder pulse', text: 'Edge-triggered, fixed time.' },
    ],
    mistakes: [
      'An auto top-off without a timeout or a second high-level float.',
      'A heater without a thermostat cut-out of its own.',
      'Using delay() on Arduino for the feeder, which freezes everything else.',
    ],
    faq: [
      { q: 'How do I add a sunrise effect?', a: 'Ramp a PWM dimming value up over 30 minutes with a ramp block instead of switching the lights on.' },
      { q: 'Can I use this on an Arduino?', a: 'Yes, the generated sketch on this page runs it with millis() timing; add a real-time clock module for the day and feeding signals.' },
    ],
    blocks: ['ANALOG_DIFFERENTIAL', 'TON', 'RS_LATCH', 'R_TRIG', 'PULSE_TIMER', 'AND', 'NOT'],
    challenges: ['tank-level'],
    scenarios: [
      {
        name: 'A day',
        steps: [
          { action: 'Day, 25 °C', set: { day: true, temp: 25 }, waitMs: 200, expect: { lights: true, heater: false } },
          { action: '24 °C', set: { temp: 24 }, waitMs: 200, expect: { heater: true } },
          { action: '25.5 °C', set: { temp: 25.5 }, waitMs: 200, expect: { heater: false } },
          { action: 'Low level 3 s', set: { low: true }, waitMs: 3000, expect: { pump: true } },
          { action: 'Topped off', set: { low: false }, waitMs: 200, expect: { pump: false, faultLamp: false } },
          { action: 'Feeding', set: { feedTime: true }, waitMs: 1000, expect: { feeder: true } },
          { action: 'Feed over', waitMs: 1500, expect: { feeder: false } },
          { action: 'Float stuck low', set: { feedTime: false, low: true }, waitMs: 10500, expect: { pump: false, faultLamp: true } },
          { action: 'Reset', set: { low: false, reset: true }, waitMs: 200, expect: { faultLamp: false } },
          { action: 'Night', set: { reset: false, day: false }, waitMs: 200, expect: { lights: false } },
        ],
      },
    ],
  },
  {
    slug: 'grow-light-photoperiod-timer',
    title: 'Grow light timer with photoperiod and daylight sensor',
    description: 'Run grow lights on a fixed photoperiod (e.g. 16 h on, 8 h off) and only when natural light is too weak, with a manual off. Logic you can run, sped up.',
    answer:
      'Use a cycle timer for the photoperiod: on for the light hours, off for the dark hours. Within the light period, switch the lamps on only when the daylight sensor says natural light is too weak. A manual off switch overrides everything.',
    level: 'beginner',
    explanation: `- **Photoperiod**: a pulse generator, **8 s off then 16 s on** in the demo (8 h dark, 16 h light in reality).
- **Supplement only when needed**: lamps on only when the daylight sensor reports "bright enough" OFF.
- **Manual off** for working in the room or harvest.

Many plants flower depending on the photoperiod, so a reliable dark period matters as much as the light period: the lamps must never come on during the dark hours.`,
    circuit: `circuit "Grow light timer" version 1 {
  bright: INPUT(label="Daylight bright enough")
  manualOff: INPUT(label="Manual off")
  period: CLOCK(label="Photoperiod 16 on / 8 off", onTime=16000, offTime=8000)
  dim: NOT(label="Needs light")
  allowed: NOT(label="Not switched off")
  need: AND(label="Light period and dim")
  lampLogic: AND(label="Lamps")
  lamps: OUTPUT(label="Grow lights")
  lightPeriod: OUTPUT(label="Light period active")
  bright.Q -> dim.A
  manualOff.Q -> allowed.A
  period.Q -> need.A
  dim.Q -> need.B
  need.Q -> lampLogic.A
  allowed.Q -> lampLogic.B
  lampLogic.Q -> lamps.A
  period.Q -> lightPeriod.A
}`,
    inputs: [
      { id: 'bright', type: 'INPUT', label: 'Daylight bright enough', device: 'Light sensor with threshold' },
      { id: 'manualOff', type: 'INPUT', label: 'Manual off', device: 'Switch' },
    ],
    outputs: [
      { id: 'lamps', type: 'OUTPUT', label: 'Grow lights', device: 'Lighting contactor' },
      { id: 'lightPeriod', type: 'OUTPUT', label: 'Light period active', device: 'Indicator' },
    ],
    tryIt: ['Press Run: the first 8 s are the dark period.', 'Then 16 s of light period: the lamps follow the daylight sensor.'],
    steps: [
      { title: 'Photoperiod', text: 'A cycle timer for light and dark hours.' },
      { title: 'Supplement', text: 'Only when natural light is weak.' },
      { title: 'Override', text: 'Manual off.' },
    ],
    mistakes: [
      'Lamps coming on during the dark period (for example a manual "on" that is forgotten).',
      'A daylight sensor that sees the grow lights themselves.',
      'Losing the schedule at a power cut; use a real-time clock instead of a free-running timer in real installations.',
    ],
    faq: [
      { q: 'Why does the demo start dark?', a: 'The pulse generator starts with its off time. With a real-time clock you define the start of the light period instead.' },
      { q: 'How do I dim instead of switching?', a: 'Use a PWM or 0–10 V dimming output and scale it from the measured daylight.' },
    ],
    blocks: ['CLOCK', 'AND', 'NOT'],
    challenges: ['flashing-beacon'],
    scenarios: [
      {
        name: 'Dark and light periods',
        steps: [
          { action: 'Dark period, dim daylight', set: { bright: false }, waitMs: 7500, expect: { lamps: false, lightPeriod: false }, during: [{ id: 'lamps', onShare: [0, 0] }] },
          { action: 'Light period', waitMs: 3000, expect: { lamps: true, lightPeriod: true } },
          { action: 'Sun comes out', set: { bright: true }, waitMs: 2000, expect: { lamps: false, lightPeriod: true } },
          { action: 'Cloudy again', set: { bright: false }, waitMs: 2000, expect: { lamps: true } },
          { action: 'Manual off', set: { manualOff: true }, waitMs: 500, expect: { lamps: false } },
        ],
      },
    ],
  },
  {
    slug: 'security-alarm-entry-exit-delay',
    title: 'How to program a security alarm with exit delay, entry delay and siren timeout',
    description: 'Intruder alarm logic: arm with an exit delay, entry delay on the door, instant alarm from inside sensors, siren that stops after a set time. Live.',
    answer:
      'After arming, wait an exit delay so you can leave. Once armed, opening the entry door starts an entry delay (beeping) during which the code must be entered; inside motion sensors trigger at once. The siren then sounds for a limited time while the strobe keeps flashing until the system is disarmed.',
    level: 'intermediate',
    explanation: `- **Armed** comes from the keypad (here a switch).
- **Active** after an **exit delay** of 10 s.
- **Entry** latch: door opened while active. It starts the **entry delay** (5 s) and an entry beeper.
- **Alarm** latch: entry delay expired, or motion while active. Cleared only by disarming.
- **Siren** = alarm for at most **10 s** (local rules often limit it to a few minutes); **strobe** = alarm until disarmed.`,
    circuit: `circuit "Security alarm" version 1 {
  armed: INPUT(label="Armed (keypad)")
  door: INPUT(label="Entry door open")
  motion: INPUT(label="Motion inside")
  exitDelay: TON(label="Exit delay", duration=10000)
  disarmed: NOT(label="Disarmed")
  doorOpened: AND(label="Door while active")
  entry: RS_LATCH(label="Entry in progress")
  entryDelay: TON(label="Entry delay", duration=5000)
  intruder: AND(label="Motion while active")
  trigger: OR(label="Alarm trigger")
  alarm: RS_LATCH(label="Alarm")
  sirenTime: TON(label="Siren time limit", duration=10000)
  sirenOff: NOT(label="Siren time left")
  sirenLogic: AND(label="Siren")
  noAlarm: NOT(label="No alarm yet")
  beepLogic: AND(label="Entry beep")
  siren: OUTPUT(label="Siren")
  strobe: OUTPUT(label="Strobe")
  beeper: OUTPUT(label="Entry beeper")
  armedLamp: OUTPUT(label="Armed lamp")
  armed.Q -> exitDelay.A
  armed.Q -> disarmed.A
  exitDelay.Q -> doorOpened.A
  door.Q -> doorOpened.B
  doorOpened.Q -> entry.S
  disarmed.Q -> entry.R
  entry.Q -> entryDelay.A
  exitDelay.Q -> intruder.A
  motion.Q -> intruder.B
  entryDelay.Q -> trigger.A
  intruder.Q -> trigger.B
  trigger.Q -> alarm.S
  disarmed.Q -> alarm.R
  alarm.Q -> sirenTime.A
  sirenTime.Q -> sirenOff.A
  alarm.Q -> sirenLogic.A
  sirenOff.Q -> sirenLogic.B
  alarm.Q -> noAlarm.A
  entry.Q -> beepLogic.A
  noAlarm.Q -> beepLogic.B
  sirenLogic.Q -> siren.A
  alarm.Q -> strobe.A
  beepLogic.Q -> beeper.A
  exitDelay.Q -> armedLamp.A
}`,
    inputs: [
      { id: 'armed', type: 'INPUT', label: 'Armed (keypad)', device: 'Keypad or key switch' },
      { id: 'door', type: 'INPUT', label: 'Entry door open', device: 'Door contact' },
      { id: 'motion', type: 'INPUT', label: 'Motion inside', device: 'PIR detector' },
    ],
    outputs: [
      { id: 'siren', type: 'OUTPUT', label: 'Siren', device: 'External siren' },
      { id: 'strobe', type: 'OUTPUT', label: 'Strobe', device: 'Strobe light' },
      { id: 'beeper', type: 'OUTPUT', label: 'Entry beeper', device: 'Keypad buzzer' },
      { id: 'armedLamp', type: 'OUTPUT', label: 'Armed lamp', device: 'Keypad LED' },
    ],
    tryIt: ['Switch Armed ON: 10 s exit delay, then the armed lamp.', 'Open the door: the beeper sounds; switch Armed OFF within 5 s.', 'Arm again and trigger motion: instant alarm, siren 10 s, strobe until disarmed.'],
    steps: [
      { title: 'Exit delay', text: 'Time to leave after arming.' },
      { title: 'Entry delay', text: 'Door opening starts a countdown to disarm.' },
      { title: 'Instant zones', text: 'Inside sensors trigger at once.' },
      { title: 'Limit the siren', text: 'Siren time-limited, strobe until disarmed.' },
    ],
    mistakes: [
      'No exit delay, so the owner triggers the alarm leaving.',
      'An entry delay on every sensor, giving an intruder time to disable the panel.',
      'A siren that sounds for ever; most regions limit external sirens to a few minutes.',
    ],
    faq: [
      { q: 'What is a "follow" zone?', a: 'A sensor on the entry route (for example a hall PIR) that is instant normally but follows the entry delay once the door has been opened.' },
      { q: 'Is a PLC suitable for a real alarm system?', a: 'For learning and integration, yes. Certified intruder alarm panels add tamper detection, battery backup, monitored communication and grading to EN 50131.' },
    ],
    blocks: ['TON', 'RS_LATCH', 'AND', 'OR', 'NOT'],
    challenges: ['door-alarm'],
    scenarios: [
      {
        name: 'Arm, enter, disarm',
        steps: [
          { action: 'Arm', set: { armed: true }, waitMs: 2000, expect: { armedLamp: false } },
          { action: 'Leave through the door during the exit delay', set: { door: true }, waitMs: 1000, expect: { beeper: false } },
          { action: 'Door closed', set: { door: false }, waitMs: 8000, expect: { armedLamp: true, siren: false } },
          { action: 'Owner returns', set: { door: true }, waitMs: 1000, expect: { beeper: true, siren: false } },
          { action: 'Disarm within the entry delay', set: { door: false, armed: false }, waitMs: 6000, expect: { siren: false, beeper: false, strobe: false } },
        ],
      },
      {
        name: 'Intruder',
        steps: [
          { action: 'Arm, wait for the exit delay', set: { armed: true }, waitMs: 10500, expect: { armedLamp: true } },
          { action: 'Door opened, not disarmed', set: { door: true }, waitMs: 5500, expect: { siren: true, strobe: true, beeper: false } },
          { action: 'Siren time over', set: { door: false }, waitMs: 10000, expect: { siren: false, strobe: true } },
          { action: 'Disarm', set: { armed: false }, waitMs: 200, expect: { strobe: false } },
          { action: 'Arm again, motion', set: { armed: true }, waitMs: 10500 },
          { action: 'Motion', set: { motion: true }, waitMs: 200, expect: { siren: true } },
        ],
      },
    ],
  },
  {
    slug: 'parking-bay-guidance-free-spaces',
    title: 'Parking guidance: per-bay red lamps and a free-space counter',
    description: 'Each parking bay sensor drives a red lamp, the free spaces are counted from the sensors, and a FULL sign lights at zero. Car park guidance logic, live.',
    answer:
      'Give every bay a sensor that lights its red lamp when occupied. Count the free bays directly from the sensors (total bays minus occupied ones) rather than counting cars in and out, so the number can never drift; light FULL when it reaches zero.',
    level: 'beginner',
    explanation: `- **Bay lamp** = bay sensor (red when occupied; a green lamp would be NOT sensor).
- Each sensor becomes 0 or 1 with a multiplexer, and **free** = 4 − (sum of occupied).
- **FULL** sign when free = 0.

Counting from the bay sensors is self-correcting: a missed car at an entry counter makes the count wrong for ever, a bay sensor just reports the truth. Large car parks combine both: bay sensors on levels, entry/exit counting for the total.`,
    circuit: `circuit "Parking bay guidance" version 1 {
  bay1: INPUT(label="Bay 1 occupied")
  bay2: INPUT(label="Bay 2 occupied")
  bay3: INPUT(label="Bay 3 occupied")
  bay4: INPUT(label="Bay 4 occupied")
  zero: ANALOG_CONSTANT(label="0", value=0)
  one: ANALOG_CONSTANT(label="1", value=1)
  n1: ANALOG_MUX(label="Bay 1 as 0/1")
  n2: ANALOG_MUX(label="Bay 2 as 0/1")
  n3: ANALOG_MUX(label="Bay 3 as 0/1")
  n4: ANALOG_MUX(label="Bay 4 as 0/1")
  part: MATH_EXPRESSION(label="Bays 1-3 occupied", expr="A + B + C")
  free: MATH_EXPRESSION(label="Free bays", expr="4 - A - B")
  isFull: MATH_EXPRESSION(label="Full?", expr="A <= 0")
  lamp1: OUTPUT(label="Bay 1 red lamp")
  lamp2: OUTPUT(label="Bay 2 red lamp")
  lamp3: OUTPUT(label="Bay 3 red lamp")
  lamp4: OUTPUT(label="Bay 4 red lamp")
  freeOut: ANALOG_OUTPUT(label="Free spaces")
  full: ANALOG_OUTPUT(label="FULL (1 = yes)")
  zero.Q -> n1.A
  one.Q -> n1.B
  bay1.Q -> n1.S
  zero.Q -> n2.A
  one.Q -> n2.B
  bay2.Q -> n2.S
  zero.Q -> n3.A
  one.Q -> n3.B
  bay3.Q -> n3.S
  zero.Q -> n4.A
  one.Q -> n4.B
  bay4.Q -> n4.S
  n1.Q -> part.A
  n2.Q -> part.B
  n3.Q -> part.C
  part.Q -> free.A
  n4.Q -> free.B
  free.Q -> isFull.A
  bay1.Q -> lamp1.A
  bay2.Q -> lamp2.A
  bay3.Q -> lamp3.A
  bay4.Q -> lamp4.A
  free.Q -> freeOut.A
  isFull.Q -> full.A
}`,
    inputs: [
      { id: 'bay1', type: 'INPUT', label: 'Bay 1 occupied', device: 'Ultrasonic or magnetic bay sensor' },
      { id: 'bay2', type: 'INPUT', label: 'Bay 2 occupied', device: 'Bay sensor' },
      { id: 'bay3', type: 'INPUT', label: 'Bay 3 occupied', device: 'Bay sensor' },
      { id: 'bay4', type: 'INPUT', label: 'Bay 4 occupied', device: 'Bay sensor' },
    ],
    outputs: [
      { id: 'lamp1', type: 'OUTPUT', label: 'Bay 1 red lamp', device: 'LED above the bay' },
      { id: 'lamp2', type: 'OUTPUT', label: 'Bay 2 red lamp', device: 'LED above the bay' },
      { id: 'lamp3', type: 'OUTPUT', label: 'Bay 3 red lamp', device: 'LED above the bay' },
      { id: 'lamp4', type: 'OUTPUT', label: 'Bay 4 red lamp', device: 'LED above the bay' },
      { id: 'freeOut', type: 'ANALOG_OUTPUT', label: 'Free spaces', device: 'Guidance display' },
      { id: 'full', type: 'ANALOG_OUTPUT', label: 'FULL (1 = yes)', device: 'FULL sign' },
    ],
    tryIt: ['Switch to "Function blocks" and occupy bays one by one.', 'The free count drops and FULL lights at zero.'],
    steps: [
      { title: 'One sensor per bay', text: 'Drives the bay lamp.' },
      { title: 'Convert to numbers', text: '0 or 1 per bay.' },
      { title: 'Count free bays', text: 'Total minus occupied.' },
      { title: 'FULL sign', text: 'At zero free.' },
    ],
    mistakes: [
      'Counting cars in and out when bay sensors are available: the count drifts.',
      'Sensors that see adjacent bays or people walking by; filter with a short on-delay.',
      'Not handling a failed sensor; treat an offline sensor as occupied or flag it.',
    ],
    faq: [
      { q: 'How do I scale to hundreds of bays?', a: 'Bay sensors usually report over a bus to zone controllers that do the counting; the PLC or guidance server sums the zones.' },
      { q: 'Green and red lamps?', a: 'Use NOT occupied for the green lamp, or one RGB light per bay.' },
    ],
    blocks: ['ANALOG_MUX', 'MATH_EXPRESSION', 'ANALOG_CONSTANT'],
    challenges: ['batch-counter'],
    scenarios: [
      {
        name: 'Filling up',
        steps: [
          { action: 'Empty', waitMs: 200, expect: { freeOut: 4, full: 0, lamp1: false } },
          { action: 'Bay 1', set: { bay1: true }, waitMs: 200, expect: { freeOut: 3, lamp1: true } },
          { action: 'Bay 2', set: { bay2: true }, waitMs: 200, expect: { freeOut: 2, lamp2: true } },
          { action: 'Bay 3', set: { bay3: true }, waitMs: 200, expect: { freeOut: 1, lamp3: true } },
          { action: 'Bay 4', set: { bay4: true }, waitMs: 200, expect: { freeOut: 0, full: 1, lamp4: true } },
          { action: 'Bay 2 leaves', set: { bay2: false }, waitMs: 200, expect: { freeOut: 1, full: 0, lamp2: false } },
        ],
      },
    ],
  },
  {
    slug: 'escalator-energy-saving-presence',
    title: 'Escalator energy saving: full speed with people, creep when idle, stop on standby',
    description: 'Run an escalator at normal speed when someone steps on, drop to creep speed after a quiet period, and stop after longer. Presence-based logic, live.',
    answer:
      'Detect passengers at the entry. Keep normal speed for a set time after the last detection (enough to carry a passenger to the end), then run at a slow creep speed, and after a longer quiet period stop completely. The next passenger restarts it.',
    level: 'beginner',
    explanation: `- **Normal speed** = off-delay of **10 s** on the entry sensor (in reality at least the time to travel the whole escalator plus a margin).
- **Creep** = off-delay of **40 s** on the entry sensor AND NOT normal speed.
- After 40 s without anyone, both are off: **standby**.

Two off-delays on the same signal give a three-stage behaviour without any latch. Escalators and moving walks often spend most of their time empty, so this saves a large share of their energy.`,
    circuit: `circuit "Escalator energy saving" version 1 {
  person: INPUT(label="Passenger at entry")
  normalHold: TOF(label="Normal speed hold", duration=10000)
  awakeHold: TOF(label="Awake hold", duration=40000)
  notNormal: NOT(label="Not at normal speed")
  creepLogic: AND(label="Creep")
  normal: OUTPUT(label="Normal speed")
  creep: OUTPUT(label="Creep speed")
  person.Q -> normalHold.A
  person.Q -> awakeHold.A
  normalHold.Q -> notNormal.A
  awakeHold.Q -> creepLogic.A
  notNormal.Q -> creepLogic.B
  normalHold.Q -> normal.A
  creepLogic.Q -> creep.A
}`,
    inputs: [{ id: 'person', type: 'INPUT', label: 'Passenger at entry', device: 'Light barrier or radar at the landing' }],
    outputs: [
      { id: 'normal', type: 'OUTPUT', label: 'Normal speed', device: 'Drive: normal speed' },
      { id: 'creep', type: 'OUTPUT', label: 'Creep speed', device: 'Drive: slow speed' },
    ],
    tryIt: ['Switch Passenger at entry on and off: normal speed.', 'Wait 10 s: creep. Wait 30 s more: stopped.', 'A new passenger restarts normal speed.'],
    steps: [
      { title: 'Detect passengers', text: 'At every entry landing.' },
      { title: 'Two off-delays', text: 'Short for normal speed, long for creep.' },
      { title: 'Decode', text: 'Creep only when not at normal speed.' },
    ],
    mistakes: [
      'A normal-speed hold shorter than the travel time: a passenger is still on it when it slows down.',
      'Detecting only one end of a reversible escalator.',
      'Starting from standby too abruptly; real drives ramp up smoothly and the standard (EN 115) sets limits.',
    ],
    faq: [
      { q: 'Is stopping allowed?', a: 'Many installations use creep only; full stop with automatic restart requires the safety measures of EN 115 (detection well before the comb plate, direction indication).' },
      { q: 'What about stairs lighting and fans?', a: 'The same presence signal can drive lighting with an off-delay.' },
    ],
    blocks: ['TOF', 'AND', 'NOT'],
    challenges: ['stairwell-light'],
    never: [{ when: { normal: true, creep: true }, message: 'Normal and creep speed together' }],
    scenarios: [
      {
        name: 'Busy, quiet, standby',
        steps: [
          { action: 'Standby', waitMs: 500, expect: { normal: false, creep: false } },
          { action: 'Passenger', set: { person: true }, waitMs: 500, expect: { normal: true } },
          { action: 'Passenger gone, 8 s', set: { person: false }, waitMs: 8000, expect: { normal: true } },
          { action: '11 s quiet', waitMs: 3000, expect: { normal: false, creep: true } },
          { action: '35 s quiet', waitMs: 24000, expect: { creep: true } },
          { action: '41 s quiet', waitMs: 6000, expect: { creep: false, normal: false } },
          { action: 'Next passenger', set: { person: true }, waitMs: 300, expect: { normal: true, creep: false } },
        ],
      },
    ],
  },
  {
    slug: 'seat-belt-warning-logic',
    title: 'Seat belt reminder logic: lamp, chime and escalation',
    description: 'Vehicle seat belt reminder: lamp when unbuckled with ignition on, chime above 10 km/h, faster chime after 10 s. A fun logic exercise you can run live.',
    answer:
      'Light the reminder lamp whenever the ignition is on and the belt is not buckled. Once the car moves faster than 10 km/h, add a chime; if the belt is still not buckled after 10 s, switch the chime to a faster, more urgent rhythm.',
    level: 'beginner',
    explanation: `- **Lamp** = ignition AND NOT buckled.
- **Moving** = speed > 10 km/h.
- **Warning** = lamp AND moving.
- **Urgent** = warning for more than **10 s**.
- **Chime** = warning AND (slow clock when not urgent, fast clock when urgent).

The pattern (condition, then a timed escalation) is the same one used for machine alarms that get louder when ignored.`,
    circuit: `circuit "Seat belt reminder" version 1 {
  ignition: INPUT(label="Ignition on")
  buckled: INPUT(label="Belt buckled")
  speed: ANALOG_INPUT(label="Speed km/h", value=0)
  unbuckled: NOT(label="Not buckled")
  lampLogic: AND(label="Reminder")
  limit: ANALOG_CONSTANT(label="10 km/h", value=10)
  moving: ANALOG_COMPARATOR(label="Above 10 km/h", operation="gt")
  warning: AND(label="Warning")
  escalate: TON(label="Escalation time", duration=10000)
  calm: NOT(label="Not urgent")
  slow: CLOCK(label="Slow chime", onTime=500, offTime=1500)
  fast: CLOCK(label="Fast chime", onTime=200, offTime=200)
  slowPart: AND(label="Slow phase")
  fastPart: AND(label="Fast phase")
  pattern: OR(label="Chime pattern")
  chimeLogic: AND(label="Chime")
  lamp: OUTPUT(label="Belt lamp")
  chime: OUTPUT(label="Chime")
  buckled.Q -> unbuckled.A
  ignition.Q -> lampLogic.A
  unbuckled.Q -> lampLogic.B
  speed.Q -> moving.A
  limit.Q -> moving.B
  lampLogic.Q -> warning.A
  moving.Q -> warning.B
  warning.Q -> escalate.A
  escalate.Q -> calm.A
  calm.Q -> slowPart.A
  slow.Q -> slowPart.B
  escalate.Q -> fastPart.A
  fast.Q -> fastPart.B
  slowPart.Q -> pattern.A
  fastPart.Q -> pattern.B
  warning.Q -> chimeLogic.A
  pattern.Q -> chimeLogic.B
  lampLogic.Q -> lamp.A
  chimeLogic.Q -> chime.A
}`,
    inputs: [
      { id: 'ignition', type: 'INPUT', label: 'Ignition on', device: 'Ignition signal' },
      { id: 'buckled', type: 'INPUT', label: 'Belt buckled', device: 'Buckle switch' },
      { id: 'speed', type: 'ANALOG_INPUT', label: 'Speed km/h', device: 'Vehicle speed signal' },
    ],
    outputs: [
      { id: 'lamp', type: 'OUTPUT', label: 'Belt lamp', device: 'Dashboard lamp' },
      { id: 'chime', type: 'OUTPUT', label: 'Chime', device: 'Buzzer' },
    ],
    tryIt: ['Switch Ignition ON: the lamp lights.', 'Set the speed to 30 km/h: slow chime; after 10 s it gets faster.', 'Buckle up: everything stops.'],
    steps: [
      { title: 'Lamp', text: 'Ignition and unbuckled.' },
      { title: 'Chime when moving', text: 'Speed above a threshold.' },
      { title: 'Escalate', text: 'Faster pattern after a delay.' },
    ],
    mistakes: [
      'Chiming while parked, which annoys drivers into disabling it.',
      'No escalation, so the reminder is easy to ignore.',
    ],
    faq: [
      { q: 'Why stop the chime after a while in some cars?', a: 'Regulations (for example UN R16) define minimum durations; some manufacturers stop after a maximum time to avoid permanent noise.' },
      { q: 'How do I add passenger seats?', a: 'Combine the buckle switch with a seat occupancy sensor for each passenger seat.' },
    ],
    blocks: ['CLOCK', 'TON', 'ANALOG_COMPARATOR', 'AND', 'OR', 'NOT'],
    challenges: ['flashing-beacon'],
    scenarios: [
      {
        name: 'Reminder and escalation',
        steps: [
          { action: 'Ignition, parked', set: { ignition: true, speed: 0 }, waitMs: 2000, expect: { lamp: true, chime: false } },
          { action: 'Rolling at 5 km/h', set: { speed: 5 }, waitMs: 2000, expect: { lamp: true }, during: [{ id: 'chime', onShare: [0, 0] }] },
          { action: 'Driving 30 km/h', set: { speed: 30 }, waitMs: 9800, during: [{ id: 'chime', onShare: [0.15, 0.35], minChanges: 4 }] },
          { action: 'Urgent after 10 s', waitMs: 400 },
          { action: 'Urgent chime', waitMs: 4000, during: [{ id: 'chime', onShare: [0.4, 0.58], minChanges: 10 }] },
          { action: 'Buckled', set: { buckled: true }, waitMs: 500, expect: { lamp: false, chime: false } },
        ],
      },
    ],
  },
];
