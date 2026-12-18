// What decides how a pool is shown, the same for the page and the LED panel (native/pool.config.mjs): both run one engine.
/** How often a rare guest comes by, and that in minutes. */
export const GUEST_TIMES = [['never', 'Never'], ['10min', 'Every 10 minutes'], ['1h', 'Every hour'], ['3h', 'Every 3 hours'], ['1d', 'Every day'], ['3d', 'Every 3 days'], ['1w', 'Every week']];
export const guestMinutes = k => ({ never: 0, '10min': 10, '1h': 60, '3h': 180, '1d': 1440, '3d': 4320, '1w': 10080 })[k] ?? 4320;
/** How often one animal is outlined with its name below, and that in seconds. */
export const NAME_TIMES = [['never', 'Never'], ['30s', 'Every 30 seconds'], ['1min', 'Every minute'], ['5min', 'Every 5 minutes'], ['15min', 'Every 15 minutes'], ['1h', 'Every hour']];
export const nameSeconds = k => ({ never: 0, '30s': 30, '1min': 60, '5min': 300, '15min': 900, '1h': 3600 })[k] ?? 300;
/** The humidity at which plants in the page are this tall (growthAt in src/engine/climate.js, the other way round). */
export const humidityFor = growth => Math.round(15 + 45 * growth);
