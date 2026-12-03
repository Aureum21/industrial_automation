/** Groups for the how-to index. tests/howto.test.ts checks that every guide is in exactly one. */
export const HOW_TO_CATEGORIES: { title: string; blurb: string; slugs: string[] }[] = [
  {
    title: 'PLC fundamentals',
    blurb: 'Start here: how ladder logic, the scan cycle and contacts work.',
    slugs: ['what-is-ladder-logic-basics', 'plc-scan-cycle-explained', 'normally-open-vs-normally-closed-plc-inputs', 'plc-first-scan-bit-initialization', 'plc-step-sequencer-counter'],
  },
  {
    title: 'Motor control',
    blurb: 'Start/stop, reversing, starters and selector switches.',
    slugs: ['start-stop-motor-control-seal-in', 'motor-forward-reverse-interlock', 'star-delta-starter-plc-program', 'jog-and-run-motor-control', 'hand-off-auto-hoa-switch-plc', 'motor-fail-to-start-feedback-alarm', 'emergency-stop-reset-plc-program', 'lube-oil-pump-permissive-motor', 'two-hand-control-anti-tie-down', 'motor-thermistor-ptc-protection', 'soft-starter-bypass-contactor', 'vfd-preset-speeds-selector', 'two-speed-dahlander-motor-control', 'staggered-restart-after-power-failure', 'limit-motor-starts-per-hour', 'auto-reversing-mixer-motor', 'compressor-anti-short-cycle-timer', 'motor-current-overload-underload-monitoring', 'undervoltage-trip-automatic-restart'],
  },
  {
    title: 'Machines and sequences',
    blurb: 'The classic PLC exercises: timed and step sequences.',
    slugs: ['plc-program-traffic-light', 'four-way-traffic-light-intersection-plc', 'plc-program-drilling-machine', 'plc-program-hydraulic-press', 'punch-press-single-cycle-anti-repeat', 'plc-program-pedestrian-crossing', 'plc-program-car-wash', 'plc-program-washing-machine', 'plc-program-garage-door', 'automatic-sliding-door-plc', 'plc-program-two-floor-elevator', 'pneumatic-cylinder-extend-retract-plc', 'airlock-door-interlock-plc', 'parking-boom-barrier-plc', 'rotary-indexing-table-plc', 'plc-program-microwave-oven', 'plc-program-vending-machine', 'plc-program-coffee-machine', 'railway-level-crossing-control', 'escalator-energy-saving-presence', 'seat-belt-warning-logic', 'cut-to-length-encoder-counting', 'injection-moulding-machine-cycle-plc', 'pressure-decay-leak-test', 'dust-collector-pulse-jet-filter-cleaning', 'pneumatic-sequence-a-plus-b-plus-a-minus-b-minus', 'pallet-stretch-wrapper-sequence', 'crane-anti-collision-distance-slowdown', 'intermittent-windscreen-wiper-logic'],
  },
  {
    title: 'Conveyors and packaging',
    blurb: 'Filling, sorting, counting and line control.',
    slugs: ['plc-program-bottle-filling', 'plc-program-conveyor-sorting-boxes', 'plc-program-packaging-counter', 'sequential-conveyor-start-stop', 'conveyor-jam-detection-plc', 'parking-lot-counter-plc', 'shift-register-reject-conveyor', 'belt-slip-underspeed-detection', 'production-counter-reject-rate', 'conveyor-pre-start-warning-horn', 'flow-meter-pulse-totalizer-batch', 'zero-pressure-accumulation-conveyor-zones', 'crane-hoist-up-down-limits-overload', 'conveyor-two-speed-by-backlog', 'delayed-pulse-glue-dispenser-conveyor', 'parking-bay-guidance-free-spaces', 'palletizer-layer-and-pallet-counter', 'conveyor-pull-cord-belt-sway-switch'],
  },
  {
    title: 'Tanks, pumps and process',
    blurb: 'Levels, pumps, compressors, heating and analog signals.',
    slugs: ['tank-level-control-pump-hysteresis', 'pump-control-two-float-switches', 'water-level-indicator-plc', 'duty-standby-pump-alternation', 'sump-pump-lead-lag-high-level', 'plc-program-mixing-tank-batch', 'air-compressor-control-plc', 'heater-thermostat-high-limit-plc', '4-20ma-scaling-plc', 'automatic-transfer-switch-ats-plc', 'greenhouse-control-plc', 'two-speed-dosing-by-weight', 'valve-before-pump-start-sequence', 'fire-pump-jockey-pump-control', 'solar-water-heater-differential-controller', 'fan-staging-by-temperature', 'filter-backwash-sequence-plc', 'generator-load-shedding-plc', 'batch-reactor-heat-hold-cool', 'cip-clean-in-place-sequence', 'tanker-loading-permissives-interlock', 'pump-dry-run-protection-auto-retry', 'hydraulic-power-unit-oil-temperature-filter-alarm', 'autoclave-pressure-door-interlock', 'cold-room-defrost-cycle', 'valve-slow-closing-ramp-water-hammer', 'proportional-dosing-water-meter-pulses', 'silo-discharge-vibrator-no-flow'],
  },
  {
    title: 'Control loops and analog signals',
    blurb: 'PID control, ramps, scaling, filtering and calculations.',
    slugs: ['pi-temperature-control-explained', 'p-vs-pi-control-steady-state-error', 'kiln-temperature-ramp-soak-controller', 'pump-pressure-control-pid-vfd', 'plc-analog-output-scaling-4-20ma', 'median-select-redundant-transmitters', 'horizontal-tank-volume-from-level', 'square-root-extraction-dp-flow', 'moving-average-vs-low-pass-filter', 'ratio-control-chemical-dosing', 'split-range-control-heating-cooling', 'override-control-low-select', 'rate-of-change-alarm', 'pipeline-leak-detection-flow-balance', 'tank-time-to-full-estimate', 'pump-minimum-flow-bypass-valve', 'dew-point-calculation-condensation-alarm', 'energy-meter-integrate-power-kwh', 'pt100-resistance-to-temperature', 'measure-rpm-proximity-sensor-pulses', 'peak-hold-press-force-monitoring', 'ultrasonic-level-sensor-distance-to-level'],
  },
  {
    title: 'Alarms, safety and indication',
    blurb: 'Alarm handling, voting, stack lights and monitoring.',
    slugs: ['alarm-horn-acknowledge-flashing-light', 'machine-stack-light-tower-plc', '2oo3-voting-logic-plc', 'plc-run-hour-meter-maintenance', 'analog-alarm-delay-deadband', 'street-light-automatic-dusk-dawn', 'burner-management-purge-ignition-sequence', 'first-out-alarm-trip-indication', 'lamp-test-indicator-lights-plc', 'security-alarm-entry-exit-delay', 'spray-booth-airflow-interlock-purge', 'plc-heartbeat-watchdog-communication', 'fire-suppression-double-knock-release'],
  },
  {
    title: 'Basic techniques',
    blurb: 'Small patterns you will use in every program.',
    slugs: ['one-push-button-on-off-toggle', 'blinking-light-two-timers-plc', 'debounce-noisy-input-plc', 'motion-sensor-light-timer-plc', 'set-reset-latch-ladder-logic', 'ton-tof-tp-timer-difference', 'two-way-three-way-switching-xor', 'count-every-nth-item-plc'],
  },
  {
    title: 'Home, garden and building',
    blurb: 'Projects for Arduino and building automation.',
    slugs: ['egg-incubator-controller-arduino-plc', 'automatic-irrigation-soil-moisture', 'bathroom-exhaust-fan-humidity-timer', 'day-night-thermostat-setback', 'automatic-soap-dispenser-sensor', 'co2-demand-controlled-ventilation', 'awning-wind-sun-automation', 'swimming-pool-pump-chlorinator-control', 'quiz-buzzer-first-to-press-plc', 'people-counter-direction-two-sensors', 'thermostat-window-open-detection', 'aquarium-controller-arduino-plc', 'grow-light-photoperiod-timer', 'hotel-key-card-energy-saver', 'refrigerator-door-open-alarm', 'roof-gutter-de-icing-heating-control', 'automatic-urinal-flush-sensor', 'chicken-coop-door-automatic-light'],
  },
];
